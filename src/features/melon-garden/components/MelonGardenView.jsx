import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import '../styles/melonGarden.css';
import {
  DEFAULT_SESSION_SLOTS,
  MELON_ART_CREDIT,
  getAcademicYearFromDate,
  playMelonSound,
} from '../config/melonConfig';
import {
  buildSessionCode,
  formatVNDate,
  getTodayVN,
  getWeekMondayVN,
  isPastDateVN,
  isSundayVN,
  shiftWeekMonday,
} from '../utils/melonCalendar';
import {
  computeStudentMelonState,
  createIdempotencyKey,
  normalizeMelonStudents,
} from '../systems/melonLedgerEngine';
import {
  ensureMelonSession,
  getUndoPreview,
  harvestMelonAction,
  isValidUuid,
  loadMelonGardenData,
  recordMelonActivity,
  recordMelonAttendance,
  undoMelonEventAction,
} from '../systems/melonStore';
import {
  exportHarvestLedgerExcel,
  exportPersonalLogExcel,
  exportSessionWeeklyExcel,
} from '../utils/melonExcelExport';
import { supabase } from '../../../lib/supabase';
import { MelonGardenHeader } from './MelonGardenHeader';
import { MelonWeekNav } from './MelonWeekNav';
import { MelonToolbar } from './MelonToolbar';
import { MelonTile } from './MelonTile';
import { MelonStudentDrawer } from './MelonStudentDrawer';
import { MelonReportModal } from './MelonReportModal';
import { MelonUndoPreviewModal } from './MelonUndoPreviewModal';

/**
 * Module thống nhất Vườn Dưa Tri Thức MR HAI:
 * - Dùng chung cho cả Sidebar (Thi đua -> Vườn dưa), Sổ Nề Nếp 4.0 và MR HAI Game Center.
 * - Mở thẳng toàn cảnh lưới 8x5 (desktop 1366x768 & 1920x1080), 5 cột tablet, 2 cột điện thoại.
 */
export default function MelonGardenView({
  classes = [],
  currentClass = null,
  students: rawStudents = [],
  teacherProfile = null,
  isModal = false,
  onSelectClass,
  onClose,
  onPointsChanged,
}) {
  const rootRef = useRef(null);
  const busyStudentsRef = useRef(new Set());
  const toastTimerRef = useRef(null);

  const todayVN = useMemo(() => getTodayVN(), []);
  const [selectedDate, setSelectedDate] = useState(todayVN);
  const [mondayStr, setMondayStr] = useState(() => getWeekMondayVN(todayVN));
  const [academicYear, setAcademicYear] = useState(() => getAcademicYearFromDate(todayVN));

  const [sessions, setSessions] = useState([]);
  const [activeSlot, setActiveSlot] = useState('S1');
  const [events, setEvents] = useState([]);
  const [attendanceMapByDate, setAttendanceMapByDate] = useState({});
  const [syncMode, setSyncMode] = useState('local_preview');
  const [syncReason, setSyncReason] = useState('');
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'ripe' | 'unrecorded'
  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [batchReason, setBatchReason] = useState('');

  const [activeStudentId, setActiveStudentId] = useState(null);
  const [wateringFxIds, setWateringFxIds] = useState({});
  const [harvestPraise, setHarvestPraise] = useState(null);
  const [showReport, setShowReport] = useState(false);
  const [undoPreview, setUndoPreview] = useState(null);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [failedRetryAction, setFailedRetryAction] = useState(null);

  const classId = currentClass?.id || 'no-class';
  const className = currentClass?.name || 'Chưa chọn lớp';
  const actorRole = String(teacherProfile?.role || 'teacher').toLowerCase();
  const isReadOnly = actorRole === 'student';
  const isAssignedTeacher =
    actorRole === 'admin' ||
    !currentClass?.teacher_id ||
    !teacherProfile?.id ||
    String(currentClass.teacher_id) === String(teacherProfile.id);

  const activeSessionCode = useMemo(
    () => buildSessionCode(selectedDate, activeSlot),
    [selectedDate, activeSlot]
  );

  const dateSessions = useMemo(() => {
    const forDay = sessions.filter((s) => s.session_date === selectedDate);
    if (forDay.length > 0) return forDay;
    const defaultSlot = DEFAULT_SESSION_SLOTS.find((s) => s.slot === activeSlot) || DEFAULT_SESSION_SLOTS[0];
    return [
      {
        session_code: buildSessionCode(selectedDate, defaultSlot.slot),
        session_date: selectedDate,
        session_slot: defaultSlot.slot,
        label: defaultSlot.label,
      },
    ];
  }, [sessions, selectedDate, activeSlot]);

  const activeSessionObj = useMemo(
    () => dateSessions.find((s) => s.session_code === activeSessionCode) || dateSessions[0],
    [dateSessions, activeSessionCode]
  );

  // Chuẩn hóa danh sách học sinh thật từ LMS (hỗ trợ lọc học sinh nếu đăng nhập vai trò student)
  const normalizedStudents = useMemo(() => {
    const all = normalizeMelonStudents(rawStudents);
    if (isReadOnly && teacherProfile?.id) {
      return all.filter((s) => String(s.id) === String(teacherProfile.id));
    }
    return all;
  }, [rawStudents, isReadOnly, teacherProfile?.id]);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2600);
  }, []);

  const refreshData = useCallback(async () => {
    if (!currentClass?.id) {
      setEvents([]);
      setSessions([]);
      return;
    }
    setLoading(true);
    const res = await loadMelonGardenData({
      classId: currentClass.id,
      academicYear,
      dateStr: selectedDate,
    });
    setSyncMode(res.mode);
    setSyncReason(res.modeReason || '');
    setEvents(res.events || []);
    setSessions(res.sessions || []);
    setAttendanceMapByDate(res.attendanceMapByDate || {});
    setLoading(false);
  }, [currentClass?.id, academicYear, selectedDate]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Đồng bộ giữa Tivi và Điện thoại sau khi server Supabase xác nhận (Realtime) hoặc tab cục bộ
  useEffect(() => {
    if (!currentClass?.id) return undefined;

    if (syncMode === 'supabase_server' && isValidUuid(currentClass.id)) {
      const channel = supabase
        .channel(`melon_events_${currentClass.id}_${academicYear}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'melon_events',
            filter: `class_id=eq.${currentClass.id}`,
          },
          () => {
            refreshData();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }

    const onStorage = (ev) => {
      if (ev.key && ev.key.includes(`mrhai_melon_garden_ledger_v1_${currentClass.id}`)) {
        refreshData();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [syncMode, currentClass?.id, academicYear, refreshData]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    setAcademicYear(getAcademicYearFromDate(selectedDate));
    setSelectedIds([]);
  }, [selectedDate]);

  // Tính trạng thái cây dưa cho từng học sinh từ sổ cái
  const studentStateMap = useMemo(() => {
    const map = new Map();
    const dayAttendance = attendanceMapByDate[selectedDate] || {};
    for (const st of normalizedStudents) {
      const fallback = dayAttendance[st.id] ?? st.rawStatus;
      map.set(st.id, computeStudentMelonState(st, events, activeSessionCode, fallback));
    }
    return map;
  }, [normalizedStudents, events, activeSessionCode, attendanceMapByDate, selectedDate]);

  const stats = useMemo(() => {
    let presentCount = 0;
    let absentCount = 0;
    let unmarkedCount = 0;
    let sessionDrops = 0;
    let totalPending = 0;
    let harvestablePending = 0;
    let totalPoints = 0;
    let ripeStudentCount = 0;
    let unrecordedCount = 0;

    for (const st of normalizedStudents) {
      const s = studentStateMap.get(st.id);
      if (!s) continue;
      if (s.isAbsent) absentCount += 1;
      else if (s.isPresent) presentCount += 1;
      else unmarkedCount += 1;

      sessionDrops += s.sessionDrops;
      totalPending += s.pending;
      if (!s.isAbsent) harvestablePending += s.pending;
      totalPoints += s.points;
      if (s.pending > 0) ripeStudentCount += 1;
      if (!s.isAbsent && s.sessionDrops === 0) unrecordedCount += 1;
    }

    return {
      total: normalizedStudents.length,
      presentCount,
      absentCount,
      unmarkedCount,
      sessionDrops,
      totalPending,
      harvestablePending,
      totalPoints,
      ripeStudentCount,
      unrecordedCount,
    };
  }, [normalizedStudents, studentStateMap]);

  const visibleStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return normalizedStudents.filter((st) => {
      if (q && !st.fullName.toLowerCase().includes(q) && !st.displayName.toLowerCase().includes(q)) {
        return false;
      }
      const s = studentStateMap.get(st.id);
      if (!s) return true;
      if (filterMode === 'ripe') return s.pending > 0;
      if (filterMode === 'unrecorded') return !s.isAbsent && s.sessionDrops === 0;
      return true;
    });
  }, [normalizedStudents, searchQuery, filterMode, studentStateMap]);

  const activeStudent = useMemo(
    () => normalizedStudents.find((s) => s.id === activeStudentId) || null,
    [normalizedStudents, activeStudentId]
  );

  const triggerWaterFx = (studentId) => {
    setWateringFxIds((prev) => ({ ...prev, [studentId]: Date.now() }));
    setTimeout(() => {
      setWateringFxIds((prev) => {
        const copy = { ...prev };
        delete copy[studentId];
        return copy;
      });
    }, 700);
  };

  // Tưới nước cho 1 học sinh (hỗ trợ retry cùng sourceEventId khi mất mạng)
  const executeWaterStudent = async (student, activity, reason = '', fixedSourceEventId = null) => {
    const sourceEventId = fixedSourceEventId || createIdempotencyKey('water');
    const lockId = `water:${student.id}`;
    if (busyStudentsRef.current.has(lockId)) return;

    const prevState = studentStateMap.get(student.id);
    busyStudentsRef.current.add(lockId);
    setIsBusy(true);
    setFailedRetryAction(null);
    setHarvestPraise(null);

    try {
      const res = await recordMelonActivity({
        mode: syncMode,
        currentEvents: events,
        classId,
        studentId: student.id,
        academicYear,
        sessionCode: activeSessionCode,
        sessionDate: selectedDate,
        sessionSlot: activeSlot,
        sessionLabel: activeSessionObj?.label || `Buổi ${activeSlot}`,
        activityCode: activity.code,
        label: activity.shortLabel,
        dropsDelta: activity.drops,
        source: 'manual',
        sourceEventId,
        reason,
        recordedBy: teacherProfile?.id || 'teacher',
        actorRole,
        isAssignedTeacher,
        todayVN,
        sessionAttendanceOverride: prevState?.attendanceStatus,
      });

      setEvents(res.events);
      triggerWaterFx(student.id);
      const nextState = computeStudentMelonState(student, res.events, activeSessionCode, prevState?.attendanceStatus);
      const stageUp = nextState.artIndex > (prevState?.artIndex ?? 0);
      playMelonSound(stageUp ? 'stageUp' : 'water', soundEnabled);

      const savedTag = res.confirmedByServer ? ' (đã xác nhận Supabase)' : ' (xem thử cục bộ)';
      showToast(
        nextState.pending > (prevState?.pending ?? 0)
          ? `🍉 ${student.fullName} vừa chín thêm quả dưa mới!${savedTag}`
          : `💧 ${student.fullName}: ${activity.shortLabel}${savedTag}`
      );
    } catch (err) {
      if (err?.retryable) {
        setFailedRetryAction({
          label: `Tưới ${activity.shortLabel} cho ${student.fullName}`,
          error: err.message,
          retry: () => executeWaterStudent(student, activity, reason, sourceEventId),
        });
      }
      showToast(`⚠️ ${err?.message || 'Chưa thể lưu thao tác. Vui lòng thử lại.'}`);
    } finally {
      busyStudentsRef.current.delete(lockId);
      setIsBusy(false);
    }
  };

  // Tưới hàng loạt cho nhiều em có mặt / theo Tổ
  const handleBatchWater = async (activity) => {
    if (selectedIds.length === 0) return;
    if (isPastDateVN(selectedDate, todayVN) && !batchReason.trim()) {
      showToast('⚠️ Ghi bổ sung ngày cũ bắt buộc nhập lý do trước khi áp dụng nhóm.');
      return;
    }

    setIsBusy(true);
    let workingEvents = events;
    let successCount = 0;

    try {
      for (const sid of selectedIds) {
        const st = normalizedStudents.find((item) => item.id === sid);
        const stState = st ? computeStudentMelonState(st, workingEvents, activeSessionCode, studentStateMap.get(sid)?.attendanceStatus) : null;
        if (!st || !stState || stState.isAbsent) continue;

        const res = await recordMelonActivity({
          mode: syncMode,
          currentEvents: workingEvents,
          classId,
          studentId: st.id,
          academicYear,
          sessionCode: activeSessionCode,
          sessionDate: selectedDate,
          sessionSlot: activeSlot,
          sessionLabel: activeSessionObj?.label || `Buổi ${activeSlot}`,
          activityCode: activity.code,
          label: `${activity.shortLabel} (Nhóm)`,
          dropsDelta: activity.drops,
          source: 'batch',
          sourceEventId: createIdempotencyKey(`batch_${st.id}`),
          reason: batchReason.trim() || null,
          recordedBy: teacherProfile?.id || 'teacher',
          actorRole,
          isAssignedTeacher,
          todayVN,
          sessionAttendanceOverride: stState.attendanceStatus,
        });
        workingEvents = res.events;
        successCount += 1;
        triggerWaterFx(st.id);
      }

      setEvents(workingEvents);
      setSelectedIds([]);
      setBatchMode(false);
      playMelonSound('water', soundEnabled);
      showToast(`💧 Đã ghi ${activity.shortLabel} cho ${successCount} học sinh có mặt!`);
    } catch (err) {
      showToast(`⚠️ ${err?.message || 'Có lỗi khi ghi nhóm.'}`);
    } finally {
      setIsBusy(false);
    }
  };

  // Thu hoạch 1 quả hoặc tất cả quả chín của 1 học sinh (có khóa chống nhấn kép)
  const executeHarvestStudent = async (student, quantity = 1, fixedSourceEventId = null) => {
    const sourceEventId = fixedSourceEventId || createIdempotencyKey('harv');
    const lockId = `harvest:${student.id}`;
    if (busyStudentsRef.current.has(lockId)) return;

    const prevState = studentStateMap.get(student.id);
    busyStudentsRef.current.add(lockId);
    setIsBusy(true);
    setFailedRetryAction(null);

    try {
      const res = await harvestMelonAction({
        mode: syncMode,
        currentEvents: events,
        classId,
        studentId: student.id,
        academicYear,
        sessionCode: activeSessionCode,
        sessionDate: selectedDate,
        quantity,
        sourceEventId,
        recordedBy: teacherProfile?.id || 'teacher',
        actorRole,
        isAssignedTeacher,
        sessionAttendanceOverride: prevState?.attendanceStatus,
      });

      setEvents(res.events);
      playMelonSound('harvest', soundEnabled);
      const praiseText = `Chúc mừng ${student.fullName}! Hái ${res.harvestedQty} quả (+${res.pointsAwarded} điểm thi đua)`;
      setHarvestPraise({ qty: res.harvestedQty, points: res.pointsAwarded, message: praiseText });
      showToast(`🎉 ${praiseText}`);
      onPointsChanged?.(student.id, res.pointsAwarded, praiseText);
    } catch (err) {
      if (err?.retryable) {
        setFailedRetryAction({
          label: `Thu hoạch cho ${student.fullName}`,
          error: err.message,
          retry: () => executeHarvestStudent(student, quantity, sourceEventId),
        });
      }
      showToast(`⚠️ ${err?.message || 'Không thể thu hoạch quả dưa.'}`);
    } finally {
      busyStudentsRef.current.delete(lockId);
      setIsBusy(false);
    }
  };

  // Thu hoạch tất cả quả chín của các học sinh có mặt
  const handleHarvestAllRipe = async () => {
    const targets = normalizedStudents.filter((st) => {
      const s = studentStateMap.get(st.id);
      return s && !s.isAbsent && s.pending > 0;
    });
    if (targets.length === 0) return;

    setIsBusy(true);
    let workingEvents = events;
    let totalHarvested = 0;
    let totalPts = 0;

    try {
      for (const st of targets) {
        const s = computeStudentMelonState(st, workingEvents, activeSessionCode, studentStateMap.get(st.id)?.attendanceStatus);
        if (s.pending <= 0 || s.isAbsent) continue;
        const res = await harvestMelonAction({
          mode: syncMode,
          currentEvents: workingEvents,
          classId,
          studentId: st.id,
          academicYear,
          sessionCode: activeSessionCode,
          sessionDate: selectedDate,
          quantity: s.pending,
          sourceEventId: createIdempotencyKey(`harvall_${st.id}`),
          recordedBy: teacherProfile?.id || 'teacher',
          actorRole,
          isAssignedTeacher,
          sessionAttendanceOverride: s.attendanceStatus,
        });
        workingEvents = res.events;
        totalHarvested += res.harvestedQty;
        totalPts += res.pointsAwarded;
        onPointsChanged?.(st.id, res.pointsAwarded, `Thu hoạch ${res.harvestedQty} quả Vườn dưa`);
      }

      setEvents(workingEvents);
      playMelonSound('harvest', soundEnabled);
      showToast(`🎉 Đã thu hoạch tất cả ${totalHarvested} quả chín (+${totalPts} điểm thi đua)!`);
    } catch (err) {
      showToast(`⚠️ ${err?.message || 'Lỗi khi thu hoạch đồng loạt.'}`);
    } finally {
      setIsBusy(false);
    }
  };

  // Điểm danh buổi đang xem
  const handleSetAttendance = async (student, nextStatus) => {
    setIsBusy(true);
    try {
      const res = await recordMelonAttendance({
        mode: syncMode,
        currentEvents: events,
        classId,
        studentId: student.id,
        academicYear,
        sessionCode: activeSessionCode,
        sessionDate: selectedDate,
        attendanceStatus: nextStatus,
        recordedBy: teacherProfile?.id || 'teacher',
        actorRole,
        isAssignedTeacher,
        sessionAttendanceOverride: studentStateMap.get(student.id)?.attendanceStatus,
      });
      setEvents(res.events);
      showToast(`✅ Đã cập nhật điểm danh cho ${student.fullName}.`);
    } catch (err) {
      showToast(`⚠️ ${err?.message || 'Không thể đổi trạng thái điểm danh.'}`);
    } finally {
      setIsBusy(false);
    }
  };

  // Tìm sự kiện gần nhất có thể hoàn tác
  const latestUndoableEvent = useMemo(() => {
    const reversed = new Set(events.filter((e) => e.event_type === 'undo' && e.reversed_event_id).map((e) => String(e.reversed_event_id)));
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const ev = events[i];
      if (ev.event_type !== 'undo' && !reversed.has(String(ev.id))) {
        return ev;
      }
    }
    return null;
  }, [events]);

  const handleRequestUndoEvent = (targetEv) => {
    if (!targetEv) return;
    try {
      const impact = getUndoPreview(events, targetEv.id);
      const st = normalizedStudents.find((s) => s.id === String(targetEv.student_id));
      setUndoPreview({
        ...impact,
        studentName: st?.fullName || targetEv.student_id,
      });
    } catch (err) {
      showToast(`⚠️ ${err?.message || 'Không thể xem trước hoàn tác.'}`);
    }
  };

  const handleConfirmUndo = async (reason) => {
    if (!undoPreview?.targetEvent) return;
    setIsBusy(true);
    try {
      const res = await undoMelonEventAction({
        mode: syncMode,
        currentEvents: events,
        classId,
        academicYear,
        targetEventId: undoPreview.targetEvent.id,
        confirmPointImpact: true,
        reason,
        recordedBy: teacherProfile?.id || 'teacher',
        actorRole,
        isAssignedTeacher,
      });
      setEvents(res.events);
      setUndoPreview(null);
      playMelonSound('undo', soundEnabled);
      if (res.pointsDeducted > 0) {
        onPointsChanged?.(undoPreview.targetEvent.student_id, -res.pointsDeducted, `Hoàn tác Vườn dưa (-${res.pointsDeducted}đ)`);
      }
      showToast(
        res.pointsDeducted > 0
          ? `↶ Đã hoàn tác và trừ -${res.pointsDeducted} điểm thi đua.`
          : '↶ Đã ghi giao dịch đảo hoàn tác thành công.'
      );
    } catch (err) {
      showToast(`⚠️ ${err?.message || 'Không thể hoàn tác thao tác.'}`);
    } finally {
      setIsBusy(false);
    }
  };

  // Thêm buổi học mới trong cùng ngày (S1 -> S2 -> S3 -> C1 -> C2)
  const handleAddSessionForDay = async () => {
    const usedSlots = new Set(dateSessions.map((s) => s.session_slot));
    const nextSlotObj = DEFAULT_SESSION_SLOTS.find((s) => !usedSlots.has(s.slot)) || {
      slot: `B${dateSessions.length + 1}`,
      label: `Buổi bổ sung #${dateSessions.length + 1}`,
    };

    try {
      const created = await ensureMelonSession({
        mode: syncMode,
        classId,
        academicYear,
        sessionDate: selectedDate,
        sessionSlot: nextSlotObj.slot,
        label: nextSlotObj.label,
      });
      setSessions((prev) =>
        prev.some((s) => s.session_code === created.session_code) ? prev : [...prev, created]
      );
      setActiveSlot(created.session_slot);
      showToast(`📅 Đã mở ${created.label} cho ngày ${formatVNDate(selectedDate)}.`);
    } catch (err) {
      showToast(`⚠️ ${err?.message || 'Không thể tạo buổi mới.'}`);
    }
  };

  const handleToggleFullscreen = () => {
    const el = rootRef.current || document.documentElement;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleTileClick = (student) => {
    if (batchMode && !isReadOnly) {
      const s = studentStateMap.get(student.id);
      if (s?.isAbsent) {
        showToast(`⚠️ ${student.fullName} đang Vắng buổi này, không thể chọn tưới.`);
        return;
      }
      setSelectedIds((prev) =>
        prev.includes(student.id) ? prev.filter((id) => id !== student.id) : [...prev, student.id]
      );
      return;
    }
    setHarvestPraise(null);
    setActiveStudentId(student.id);
  };

  const isSundaySelected = isSundayVN(selectedDate);
  const isPastSelected = !isSundaySelected && isPastDateVN(selectedDate, todayVN);

  return (
    <div
      ref={rootRef}
      className={`melon-garden-root ${
        isModal || isFullscreen ? 'melon-garden-fullscreen min-h-screen' : 'melon-garden-embedded rounded-2xl overflow-hidden border border-[#d6dfcb] shadow-sm'
      }`}
    >
      <MelonGardenHeader
        classes={classes}
        currentClass={currentClass}
        studentCount={normalizedStudents.length}
        academicYear={academicYear}
        sessions={dateSessions}
        activeSessionCode={activeSessionCode}
        syncMode={syncMode}
        syncReason={syncReason}
        soundEnabled={soundEnabled}
        isFullscreen={isFullscreen}
        canUndo={!isReadOnly && Boolean(latestUndoableEvent)}
        isModal={isModal}
        onSelectClass={(cid) => {
          const found = classes.find((c) => String(c.id) === String(cid));
          if (found) onSelectClass?.(found);
        }}
        onSelectSession={(code) => {
          const found = dateSessions.find((s) => s.session_code === code);
          if (found) setActiveSlot(found.session_slot);
        }}
        onAddSession={handleAddSessionForDay}
        onOpenReport={() => setShowReport(true)}
        onUndoLast={() => handleRequestUndoEvent(latestUndoableEvent)}
        onToggleSound={() => setSoundEnabled((v) => !v)}
        onToggleFullscreen={handleToggleFullscreen}
        onRefreshSync={refreshData}
        onClose={onClose}
      />

      <MelonWeekNav
        mondayStr={mondayStr}
        selectedDate={selectedDate}
        todayVN={todayVN}
        activeSessionLabel={activeSessionObj?.label || ''}
        onPrevWeek={() => setMondayStr((m) => shiftWeekMonday(m, -1))}
        onNextWeek={() => setMondayStr((m) => shiftWeekMonday(m, 1))}
        onSelectDate={(nextDate) => {
          setSelectedDate(nextDate);
          setMondayStr(getWeekMondayVN(nextDate));
          setActiveSlot('S1');
        }}
        onJumpToday={() => {
          setSelectedDate(todayVN);
          setMondayStr(getWeekMondayVN(todayVN));
          setActiveSlot('S1');
        }}
      />

      {/* Thanh báo lỗi mạng & nút thử lại giữ nguyên mã chống trùng */}
      {failedRetryAction && (
        <div className="mx-3 mt-1.5 px-3 py-2 rounded-xl bg-rose-100 border border-rose-300 text-rose-950 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-rose-700 shrink-0" />
            <span>
              Chưa lưu được ({failedRetryAction.label}): {failedRetryAction.error}
            </span>
          </div>
          <button
            type="button"
            onClick={failedRetryAction.retry}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-black"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Thử lại cùng mã giao dịch</span>
          </button>
        </div>
      )}

      <MelonToolbar
        stats={stats}
        searchQuery={searchQuery}
        filterMode={filterMode}
        batchMode={batchMode}
        selectedIds={selectedIds}
        isSunday={isSundaySelected}
        isReadOnly={isReadOnly}
        isPastDate={isPastSelected}
        batchReason={batchReason}
        onSearchChange={setSearchQuery}
        onFilterChange={setFilterMode}
        onToggleBatchMode={() => {
          setBatchMode((v) => !v);
          setSelectedIds([]);
        }}
        onSelectTeam={(team) => {
          const teamIds = normalizedStudents
            .filter((st) => st.teamGroup === team && !studentStateMap.get(st.id)?.isAbsent)
            .map((st) => st.id);
          setSelectedIds((prev) => Array.from(new Set([...prev, ...teamIds])));
        }}
        onSelectAllPresent={() => {
          const presentIds = normalizedStudents
            .filter((st) => !studentStateMap.get(st.id)?.isAbsent)
            .map((st) => st.id);
          setSelectedIds(presentIds);
        }}
        onClearSelection={() => setSelectedIds([])}
        onBatchReasonChange={setBatchReason}
        onBatchWater={handleBatchWater}
        onHarvestAllRipe={handleHarvestAllRipe}
      />

      {/* Lưới toàn cảnh Vườn dưa (8 cột x 5 hàng ở 1366x768 & 1920x1080) */}
      <main className="flex-1 px-3 pb-2">
        {loading ? (
          <div className="py-12 text-center text-sm font-bold text-[#184837]">
            🌱 Đang tải dữ liệu Vườn dưa tri thức...
          </div>
        ) : normalizedStudents.length === 0 ? (
          <div className="my-8 p-6 rounded-2xl bg-white/80 border border-[#d6dfcb] text-center space-y-1.5 max-w-lg mx-auto">
            <div className="text-3xl">🍉</div>
            <h2 className="text-base font-black text-[#104735]">Lớp {className} chưa có học sinh</h2>
            <p className="text-xs font-semibold text-[#184837]/80">
              Vườn dưa tri thức dùng trực tiếp danh sách học sinh thật của LMS (không chèn tên mẫu). Thầy/Cô hãy chọn lớp đã có sĩ số hoặc thêm học sinh ở mục Quản lý lớp học.
            </p>
          </div>
        ) : visibleStudents.length === 0 ? (
          <div className="my-8 p-5 rounded-2xl bg-white/80 border border-[#d6dfcb] text-center text-xs font-bold text-[#184837]">
            Không có học sinh nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <div className="melon-garden-grid" data-testid="melon-garden-grid">
            {visibleStudents.map((st) => (
              <MelonTile
                key={st.id}
                student={st}
                state={studentStateMap.get(st.id)}
                isBatchMode={batchMode}
                isSelected={selectedIds.includes(st.id)}
                isWateringFx={Boolean(wateringFxIds[st.id])}
                onClick={handleTileClick}
              />
            ))}
          </div>
        )}

        <footer className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold text-[#184837]/70 px-0.5">
          <span>{MELON_ART_CREDIT}</span>
          <span>20 giọt = 1 quả chín · Hái thủ công = +10 điểm thi đua · Đổi tuần hay tải lại luôn giữ nguyên cây</span>
        </footer>
      </main>

      {/* Hộp thoại chi tiết từng học sinh */}
      <MelonStudentDrawer
        student={activeStudent}
        state={activeStudent ? studentStateMap.get(activeStudent.id) : null}
        className={className}
        selectedDate={selectedDate}
        activeSessionLabel={activeSessionObj?.label || ''}
        isSunday={isSundaySelected}
        isPastDate={isPastSelected}
        isReadOnly={isReadOnly}
        isBusy={isBusy}
        justWatered={activeStudent ? Boolean(wateringFxIds[activeStudent.id]) : false}
        harvestPraise={harvestPraise}
        onClose={() => {
          setActiveStudentId(null);
          setHarvestPraise(null);
        }}
        onWater={executeWaterStudent}
        onHarvest={executeHarvestStudent}
        onSetAttendance={handleSetAttendance}
        onRequestUndoEvent={handleRequestUndoEvent}
        onExportPersonalCsv={(sid) =>
          exportPersonalLogExcel({
            className,
            academicYear,
            students: normalizedStudents,
            events,
            studentId: sid,
          })
        }
      />

      {/* Sổ tuần & Xuất 3 báo cáo Excel */}
      <MelonReportModal
        isOpen={showReport}
        className={className}
        academicYear={academicYear}
        mondayStr={mondayStr}
        activeSessionCode={activeSessionCode}
        students={normalizedStudents}
        events={events}
        attendanceMapByDate={attendanceMapByDate}
        onClose={() => setShowReport(false)}
        onExportWeeklyExcel={() =>
          exportSessionWeeklyExcel({
            className,
            academicYear,
            mondayStr,
            activeSessionCode,
            students: normalizedStudents,
            events,
            attendanceMapByDate,
          })
        }
        onExportPersonalLogExcel={() =>
          exportPersonalLogExcel({
            className,
            academicYear,
            students: normalizedStudents,
            events,
          })
        }
        onExportHarvestExcel={() =>
          exportHarvestLedgerExcel({
            className,
            academicYear,
            students: normalizedStudents,
            events,
          })
        }
      />

      {/* Xác nhận hoàn tác bằng giao dịch đảo */}
      <MelonUndoPreviewModal
        previewData={undoPreview}
        isBusy={isBusy}
        onCancel={() => setUndoPreview(null)}
        onConfirm={handleConfirmUndo}
      />

      {/* Toast thông báo trạng thái */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-2xl bg-[#103e30] text-white text-xs sm:text-sm font-extrabold shadow-xl border border-emerald-400/40 pointer-events-none"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
