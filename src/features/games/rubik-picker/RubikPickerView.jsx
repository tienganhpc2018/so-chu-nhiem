import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  RotateCw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { RUBIK_BRAND, RUBIK_DEMO_STUDENTS, pickEncouragement } from './config/rubikConfig';
import {
  buildRubikStickerMatrix,
  createRubikTxId,
  getEligibleStudents,
  normalizeRubikStudents,
  pickFairRandomStudent,
} from './systems/rubikSelectionEngine';
import { rubikAudio } from './systems/rubikAudioEngine';
import {
  createEmptyRubikSession,
  loadRubikSession,
  saveRubikSession,
} from './systems/rubikSessionStore';
import { Rubik3DStage } from './components/Rubik3DStage';
import { RubikWinnerCard } from './components/RubikWinnerCard';
import { RubikHistoryPanel } from './components/RubikHistoryPanel';

export default function RubikPickerView({
  classes = [],
  currentClass = null,
  students: rawStudents = [],
  attendanceMap = {},
  teacherProfile = null,
  isLoadingStudents = false,
  studentsLoadError = '',
  isModal = false,
  onSelectClass,
  onRetryLoadStudents,
  onMarkStudentCalled,
  onAwardStudentPoints, // async ({ studentId, classId, points, reason, txId }) => boolean
  onUndoStudentPoints, // async ({ studentId, classId, points, reason, origTxId }) => boolean
  onClose,
}) {
  const rootRef = useRef(null);
  const toastTimerRef = useRef(null);
  const pendingTxRef = useRef(new Set());

  const teacherId = teacherProfile?.id || 'teacher';
  const actorRole = String(teacherProfile?.role || 'teacher').toLowerCase();
  const isReadOnly = actorRole === 'student';
  const isAssignedTeacher =
    actorRole === 'admin' ||
    !currentClass?.teacher_id ||
    !teacherProfile?.id ||
    String(currentClass.teacher_id) === String(teacherProfile.id);

  const classId = currentClass?.id || 'default_class';
  const className = currentClass?.name || 'Chưa chọn lớp';

  const [pickMode, setPickMode] = useState('no_repeat');
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [soundOn, setSoundOn] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [fallbackStudents, setFallbackStudents] = useState(null);
  const [sessionSlot, setSessionSlot] = useState('T1');

  const [session, setSession] = useState(() =>
    loadRubikSession({ teacherId, classId, sessionSlot: 'T1' })
  );
  const [spinRequest, setSpinRequest] = useState(null);
  const [spinPhase, setSpinPhase] = useState('idle'); // 'idle' | 'phase1' | 'phase2' | 'phase3'
  const [winnerCard, setWinnerCard] = useState(null);
  const [isAwarding, setIsAwarding] = useState(false);
  const [roundAwardedPts, setRoundAwardedPts] = useState(0);
  const [roundSpoken, setRoundSpoken] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 3000);
  }, []);

  useEffect(() => {
    rubikAudio.setEnabled(soundOn);
  }, [soundOn]);

  // Chuyển lớp hoặc đổi tiết: nạp đúng phiên của lớp mới, KHÔNG lẫn dữ liệu lớp trước
  useEffect(() => {
    setSpinRequest(null);
    setSpinPhase('idle');
    setWinnerCard(null);
    setFallbackStudents(null);
    setIsDemoMode(false);
    setSelectedTeam(null);
    const loaded = loadRubikSession({ teacherId, classId, sessionSlot });
    setSession({ ...loaded, className });
  }, [teacherId, classId, className, sessionSlot]);

  // Tự lưu phiên vào localStorage mỗi khi trạng thái buổi thay đổi
  useEffect(() => {
    if (isDemoMode) return;
    saveRubikSession(session);
  }, [session, isDemoMode]);

  // Nguồn danh sách học sinh: tuyệt đối KHÔNG trộn học sinh mẫu vào lớp thật
  const normalizedStudents = useMemo(() => {
    const src = isDemoMode
      ? RUBIK_DEMO_STUDENTS
      : fallbackStudents && fallbackStudents.length > 0
      ? fallbackStudents
      : rawStudents || [];
    return normalizeRubikStudents(src, isDemoMode ? {} : attendanceMap);
  }, [isDemoMode, fallbackStudents, rawStudents, attendanceMap]);

  const teams = useMemo(() => {
    const set = new Set();
    normalizedStudents.forEach((s) => {
      if (s.teamGroup) set.add(s.teamGroup);
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [normalizedStudents]);

  useEffect(() => {
    if (pickMode === 'by_team' && teams.length > 0 && selectedTeam == null) {
      setSelectedTeam(teams[0]);
    }
  }, [pickMode, teams, selectedTeam]);

  const eligibleStudents = useMemo(
    () =>
      getEligibleStudents({
        students: normalizedStudents,
        mode: pickMode,
        calledIds: session.calledIds,
        absentIds: session.absentIds,
        excludedIds: session.excludedIds,
        selectedTeam,
      }),
    [normalizedStudents, pickMode, session.calledIds, session.absentIds, session.excludedIds, selectedTeam]
  );

  // Ma trận 2x2x2 (1-24 HS) hoặc 3x3x3 (25-54+ HS), luôn chứa chắc chắn ứng viên đã khóa khi quay
  const matrix = useMemo(() => {
    const displayPool =
      pickMode === 'by_team' && selectedTeam != null
        ? normalizedStudents.filter((s) => Number(s.teamGroup) === Number(selectedTeam))
        : normalizedStudents;
    return buildRubikStickerMatrix(displayPool, spinRequest?.winnerStudentId || null);
  }, [normalizedStudents, pickMode, selectedTeam, spinRequest?.winnerStudentId]);

  const stats = useMemo(() => {
    const total = normalizedStudents.length;
    const absentSet = new Set(session.absentIds.map(String));
    const absent = normalizedStudents.filter((s) => s.isAbsent || absentSet.has(s.id)).length;
    const present = Math.max(0, total - absent);
    const calledSet = new Set(session.calledIds.map(String));
    const called = normalizedStudents.filter((s) => calledSet.has(s.id)).length;
    const remaining = Math.max(0, total - called);
    return { total, present, absent, called, remaining, eligible: eligibleStudents.length };
  }, [normalizedStudents, session.absentIds, session.calledIds, eligibleStudents.length]);

  const isSpinning = spinPhase === 'phase1' || spinPhase === 'phase2';

  // Bắt đầu lượt quay (khóa sẵn 1 học sinh ngẫu nhiên công bằng theo student_id)
  const handleStartSpin = useCallback(() => {
    if (isSpinning) return;
    if (normalizedStudents.length === 0) {
      showToast('⚠️ Lớp chưa có học sinh. Hãy chọn lớp hoặc mở Dự phòng / Demo.');
      return;
    }
    if (eligibleStudents.length === 0) {
      showToast('🎉 Đã gọi hết tất cả học sinh trong vòng này! Bấm "Bắt đầu vòng mới" để chơi tiếp.');
      return;
    }
    const chosen = pickFairRandomStudent(eligibleStudents);
    if (!chosen) return;

    setWinnerCard(null);
    setRoundAwardedPts(0);
    setRoundSpoken(false);
    setSpinRequest({
      id: `spin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      winnerStudentId: chosen.id,
      winnerStudent: chosen,
      durationMs: 5800,
    });
  }, [isSpinning, normalizedStudents.length, eligibleStudents, showToast]);

  // Hủy lượt quay nếu giáo viên muốn dừng giữa chừng
  const handleCancelSpin = () => {
    if (!isSpinning) return;
    setSpinRequest(null);
    setSpinPhase('idle');
    showToast('⏹ Đã hủy lượt quay hiện tại.');
  };

  // Giai đoạn 3: Công bố học sinh, bắn pháo hoa, âm thanh chiến thắng & hiện thẻ chúc mừng
  const handleSpinComplete = useCallback(
    (slotData) => {
      const chosen = spinRequest?.winnerStudent || slotData?.student;
      if (!chosen) {
        setSpinPhase('idle');
        return;
      }
      const face = slotData?.face || matrix.slots[0]?.face;
      rubikAudio.playVictory();
      try {
        confetti({
          particleCount: 95,
          spread: 80,
          origin: { y: 0.58 },
          colors: ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#F8FAFC'],
        });
      } catch {}

      const nextRoundNumber = (session.calledIds?.length || 0) + 1;
      setSession((prev) => ({
        ...prev,
        calledIds: prev.calledIds.includes(chosen.id) ? prev.calledIds : [...prev.calledIds, chosen.id],
      }));
      if (!isDemoMode && !fallbackStudents) {
        onMarkStudentCalled?.(chosen.id);
      }

      setWinnerCard({
        student: chosen,
        face,
        encouragement: pickEncouragement(nextRoundNumber),
        roundNumber: nextRoundNumber,
      });
    },
    [spinRequest, matrix.slots, session.calledIds, isDemoMode, fallbackStudents, onMarkStudentCalled]
  );

  // Cộng điểm thi đua (chống cộng trùng theo txId, kiểm tra quyền GV & HS thuộc lớp)
  const handleAwardPoints = async (points, reason) => {
    if (!winnerCard?.student || isAwarding) return;
    if (isReadOnly || !isAssignedTeacher) {
      showToast('⛔ Bạn không có quyền cộng điểm cho lớp này.');
      return;
    }
    const st = winnerCard.student;
    const belongsToClass = normalizedStudents.some((item) => item.id === st.id);
    if (!belongsToClass) {
      showToast('⛔ Học sinh không thuộc danh sách lớp hiện tại.');
      return;
    }

    const txId = createRubikTxId(classId, st.id, winnerCard.roundNumber, `p${points}`);
    if (pendingTxRef.current.has(txId) || session.processedTxIds.includes(txId)) {
      return;
    }

    pendingTxRef.current.add(txId);
    setIsAwarding(true);
    try {
      const fullReason = `[${RUBIK_BRAND}] ${reason} (tx:${txId})`;
      if (!isDemoMode && !fallbackStudents && onAwardStudentPoints) {
        await onAwardStudentPoints({
          studentId: st.id,
          classId,
          points,
          reason: fullReason,
          txId,
          recordedBy: teacherId,
        });
      }

      rubikAudio.playPointAward();
      setRoundAwardedPts((prev) => prev + points);
      setSession((prev) => ({
        ...prev,
        processedTxIds: [...prev.processedTxIds, txId],
        pointLogs: [
          ...prev.pointLogs,
          {
            txId,
            studentId: st.id,
            studentName: st.fullName,
            points,
            reason,
            createdAt: new Date().toISOString(),
            undone: false,
          },
        ],
      }));
      showToast(`⭐ Đã cộng +${points} điểm cho ${st.fullName}!`);
    } catch (err) {
      showToast(`⚠️ Không thể lưu điểm: ${err?.message || 'Lỗi kết nối.'}`);
    } finally {
      pendingTxRef.current.delete(txId);
      setIsAwarding(false);
    }
  };

  // Hoàn tác lượt cộng điểm gần nhất
  const handleUndoLastPoint = async () => {
    if (isReadOnly || !isAssignedTeacher) {
      showToast('⛔ Bạn không có quyền hoàn tác điểm cho lớp này.');
      return;
    }
    const activeLogs = (session.pointLogs || []).filter((l) => !l.undone);
    const last = activeLogs[activeLogs.length - 1];
    if (!last) {
      showToast('Không có lượt cộng điểm nào để hoàn tác.');
      return;
    }
    try {
      if (!isDemoMode && !fallbackStudents && onUndoStudentPoints) {
        await onUndoStudentPoints({
          studentId: last.studentId,
          classId,
          points: last.points,
          reason: `[${RUBIK_BRAND}] Hoàn tác +${last.points}đ (${last.txId})`,
          origTxId: last.txId,
        });
      }
      setSession((prev) => ({
        ...prev,
        pointLogs: prev.pointLogs.map((item) =>
          item.txId === last.txId ? { ...item, undone: true } : item
        ),
      }));
      showToast(`↶ Đã hoàn tác -${last.points} điểm của ${last.studentName}.`);
    } catch (err) {
      showToast(`⚠️ Lỗi hoàn tác: ${err?.message || 'Không thực hiện được.'}`);
    }
  };

  const handleMarkSpoken = () => {
    if (!winnerCard?.student || roundSpoken) return;
    const st = winnerCard.student;
    setRoundSpoken(true);
    setSession((prev) => ({
      ...prev,
      spokenLogs: [
        ...prev.spokenLogs,
        {
          id: `spk_${Date.now()}`,
          studentId: st.id,
          studentName: st.fullName,
          roundNumber: winnerCard.roundNumber,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    showToast(`🎤 Đã ghi nhận ${st.fullName} phát biểu!`);
  };

  // Đánh dấu vắng tạm trong buổi gọi tên (không tự ghi đè sổ điểm danh chính thức khi chưa xác nhận API)
  const handleMarkAbsent = (st) => {
    if (!st) return;
    setSession((prev) => ({
      ...prev,
      absentIds: prev.absentIds.includes(st.id) ? prev.absentIds : [...prev.absentIds, st.id],
    }));
    setWinnerCard(null);
    setSpinPhase('idle');
    showToast(`🚫 Đã tạm loại ${st.fullName} (vắng) khỏi các lượt gọi tiếp theo của buổi này.`);
  };

  const handleResetRound = () => {
    setSession((prev) => ({
      ...prev,
      roundNumber: (prev.roundNumber || 1) + 1,
      calledIds: [],
    }));
    setWinnerCard(null);
    setSpinRequest(null);
    setSpinPhase('idle');
    showToast('🔄 Đã bắt đầu vòng gọi tên mới!');
  };

  const handleStartNewSession = () => {
    const fresh = createEmptyRubikSession({ teacherId, classId, className, sessionSlot });
    setSession(fresh);
    setWinnerCard(null);
    setSpinRequest(null);
    setSpinPhase('idle');
    showToast('✨ Đã khởi tạo buổi học mới sạch sẽ!');
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      rootRef.current?.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  return (
    <div
      ref={rootRef}
      className="relative w-full h-full min-h-[560px] flex flex-col bg-[radial-gradient(ellipse_at_top,_#142447_0%,_#070D1D_65%,_#030712_100%)] text-white overflow-hidden select-none"
    >
      {/* Thanh trên cùng tối giản — KHÔNG che khuất Rubik */}
      <header className="relative z-20 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-950/65 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold border border-white/15 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isModal ? 'Sổ Nề Nếp' : 'Quay lại'}</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-lg">🧊</span>
              <h1 className="text-sm sm:text-base font-black tracking-tight text-amber-300 truncate">
                {RUBIK_BRAND}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/25 border border-indigo-400/40 text-indigo-200 text-[10px] font-black">
                {matrix.size}×{matrix.size}×{matrix.size}
                {matrix.overflow ? ` · ${normalizedStudents.length} HS` : ''}
              </span>
              {isDemoMode && (
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                  CHẾ ĐỘ DEMO
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-300 font-semibold flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>Sĩ số: <strong>{stats.total}</strong></span>
              <span>· Có mặt: <strong className="text-emerald-300">{stats.present}</strong></span>
              {stats.absent > 0 && <span>· Vắng: <strong className="text-rose-300">{stats.absent}</strong></span>}
              <span>· Đã gọi: <strong className="text-amber-300">{stats.called}</strong></span>
              <span>· Chưa gọi: <strong className="text-sky-300">{stats.remaining}</strong></span>
            </div>
          </div>
        </div>

        {/* Bộ điều khiển gọn góc phải */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {classes.length > 0 && (
            <select
              aria-label="Chọn lớp"
              value={currentClass?.id || ''}
              onChange={(e) => {
                const found = classes.find((c) => String(c.id) === String(e.target.value));
                if (found) onSelectClass?.(found);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 text-white border border-white/20 text-xs font-extrabold outline-none"
            >
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  Lớp {cls.name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Chọn tiết học"
            value={sessionSlot}
            onChange={(e) => setSessionSlot(e.target.value)}
            className="px-2 py-1.5 rounded-xl bg-slate-900 text-amber-200 border border-white/20 text-xs font-extrabold outline-none"
          >
            <option value="T1">Tiết 1</option>
            <option value="T2">Tiết 2</option>
            <option value="T3">Tiết 3</option>
            <option value="T4">Tiết 4</option>
            <option value="T5">Tiết 5</option>
          </select>

          <button
            type="button"
            onClick={() => setShowPanel(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-extrabold"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden md:inline">Danh sách & Lịch sử</span>
          </button>

          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            title={soundOn ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-emerald-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình Tivi'}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Khu vực sân khấu 3D trung tâm */}
      <main className="relative flex-1 min-h-0 flex items-center justify-center">
        {isLoadingStudents ? (
          <div className="text-center space-y-2 p-6">
            <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-bold text-slate-200">Đang tải danh sách học sinh từ LMS...</p>
          </div>
        ) : studentsLoadError && normalizedStudents.length === 0 ? (
          <div className="text-center space-y-3 p-6 max-w-md bg-slate-900/80 border border-rose-500/40 rounded-3xl">
            <div className="text-3xl">⚠️</div>
            <p className="text-sm font-bold text-rose-200">{studentsLoadError}</p>
            <div className="flex items-center justify-center gap-2">
              {onRetryLoadStudents && (
                <button
                  type="button"
                  onClick={onRetryLoadStudents}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-black"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Thử lại</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowPanel(true)}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black"
              >
                Nhập dự phòng / Demo
              </button>
            </div>
          </div>
        ) : (
          <Rubik3DStage
            matrix={matrix}
            spinRequest={spinRequest}
            isSpinning={isSpinning}
            onQuickTapSpin={handleStartSpin}
            onPhaseChange={setSpinPhase}
            onSpinComplete={handleSpinComplete}
          />
        )}

        {/* Chỉ báo giai đoạn đang quay */}
        {isSpinning && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-slate-950/80 border border-amber-400/50 text-amber-200 text-xs sm:text-sm font-black shadow-lg">
            {spinPhase === 'phase1'
              ? '🎲 Đang xoay khối Rubik & đảo tầng ngẫu nhiên...'
              : '🎯 Đang căn chính diện & khóa tên học sinh...'}
          </div>
        )}

        {/* Gợi ý kéo xoay 360 độ */}
        {!isSpinning && !winnerCard && normalizedStudents.length > 0 && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-slate-300">
            Kéo để xoay Rubik 360° · Chạm nhanh hoặc bấm nút bên dưới để gọi tên
          </div>
        )}
      </main>

      {/* Thanh hành động đáy — Nút QUAY RUBIK lớn, nổi bật */}
      <footer className="relative z-20 px-4 py-3 flex flex-wrap items-center justify-center gap-3 bg-slate-950/65 backdrop-blur-md border-t border-white/10">
        {!isSpinning ? (
          <>
            <button
              type="button"
              onClick={handleStartSpin}
              disabled={normalizedStudents.length === 0}
              className="inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 disabled:opacity-40 text-slate-950 font-black text-base sm:text-lg shadow-[0_0_28px_rgba(251,146,60,0.45)] transition active:scale-95"
            >
              <RotateCw className="w-5 h-5" />
              <span>QUAY RUBIK GỌI TÊN ({stats.eligible} ứng viên)</span>
            </button>

            {stats.eligible === 0 && normalizedStudents.length > 0 && (
              <button
                type="button"
                onClick={handleResetRound}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Bắt đầu vòng mới</span>
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={handleCancelSpin}
            className="px-5 py-2.5 rounded-2xl bg-rose-600/85 hover:bg-rose-600 text-white font-black text-xs border border-rose-400/50"
          >
            Hủy lượt quay
          </button>
        )}
      </footer>

      {/* Toast thông báo gọn gàng (không dùng alert/confirm) */}
      {toastMsg && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[80] px-4 py-2.5 rounded-2xl bg-slate-900/95 text-amber-100 border border-amber-400/50 shadow-2xl text-xs sm:text-sm font-extrabold text-center max-w-md">
          {toastMsg}
        </div>
      )}

      {/* Thẻ chúc mừng & cộng điểm */}
      <RubikWinnerCard
        winner={winnerCard}
        className={className}
        isAwarding={isAwarding}
        awardedPoints={roundAwardedPts}
        spokenRecorded={roundSpoken}
        isReadOnly={isReadOnly || !isAssignedTeacher}
        onAwardPoints={handleAwardPoints}
        onMarkSpoken={handleMarkSpoken}
        onMarkAbsent={handleMarkAbsent}
        onSpinNext={() => {
          setWinnerCard(null);
          handleStartSpin();
        }}
        onClose={() => {
          setWinnerCard(null);
          setSpinPhase('idle');
        }}
      />

      {/* Ngăn quản lý buổi học, danh sách & lịch sử */}
      <RubikHistoryPanel
        isOpen={showPanel}
        onClose={() => setShowPanel(false)}
        students={normalizedStudents}
        teams={teams}
        pickMode={pickMode}
        selectedTeam={selectedTeam}
        session={session}
        isDemoMode={isDemoMode}
        isReadOnly={isReadOnly || !isAssignedTeacher}
        onChangePickMode={setPickMode}
        onChangeSelectedTeam={setSelectedTeam}
        onToggleExcludeStudent={(sid) =>
          setSession((prev) => ({
            ...prev,
            excludedIds: prev.excludedIds.includes(sid)
              ? prev.excludedIds.filter((id) => id !== sid)
              : [...prev.excludedIds, sid],
          }))
        }
        onSelectAllCustom={() => setSession((prev) => ({ ...prev, excludedIds: [] }))}
        onClearAllCustom={() =>
          setSession((prev) => ({ ...prev, excludedIds: normalizedStudents.map((s) => s.id) }))
        }
        onResetRound={handleResetRound}
        onStartNewSession={handleStartNewSession}
        onUndoLastPoint={handleUndoLastPoint}
        onToggleDemoMode={() => {
          setIsDemoMode((v) => !v);
          setWinnerCard(null);
          setSpinRequest(null);
          setSpinPhase('idle');
        }}
        onImportFallbackStudents={(list) => setFallbackStudents(list)}
        onClearFallbackStudents={() => setFallbackStudents(null)}
        hasFallbackStudents={Boolean(fallbackStudents && fallbackStudents.length > 0)}
        onNotify={showToast}
      />
    </div>
  );
}
