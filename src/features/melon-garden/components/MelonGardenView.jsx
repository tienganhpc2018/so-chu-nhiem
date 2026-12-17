import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { RefreshCw, WifiOff, Lock } from 'lucide-react';
import '../styles/melonGarden.css';
import {
  DEFAULT_SESSION_SLOTS,
  MELON_ART_CREDIT,
  getAcademicYearFromDate,
  pickPraisePhrase,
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
  computeSessionSummary,
  computeStudentMelonState,
  createIdempotencyKey,
  normalizeMelonStudents,
} from '../systems/melonLedgerEngine';
import {
  MELON_LOCAL_ONLY_MODE,
  MELON_RT_CHANNEL_NAME,
  closeMelonSessionAction,
  ensureMelonSession,
  exportMelonBackupPayload,
  getUndoPreview,
  harvestMelonAction,
  importMelonBackupPayload,
  isValidUuid,
  loadLocalCustomStudents,
  loadMelonGardenData,
  recordMelonActivity,
  recordMelonAttendance,
  reopenMelonSessionAction,
  saveLocalCustomStudents,
  saveMelonTeacherNote,
  undoMelonEventAction,
} from '../systems/melonStore';
import { melonAudio } from '../systems/melonAudioEngine';
import {
  exportHarvestLedgerExcel,
  exportPersonalLogExcel,
  exportSessionWeeklyExcel,
} from '../utils/melonExcelExport';
import { exportMelonXlsxFile } from '../utils/melonXlsxExport';
import { supabase } from '../../../lib/supabase';
import { MelonGardenHeader } from './MelonGardenHeader';
import { MelonWeekNav } from './MelonWeekNav';
import { MelonToolbar } from './MelonToolbar';
import { MelonTile } from './MelonTile';
import { MelonStudentDrawer } from './MelonStudentDrawer';
import { MelonStudentProfileModal } from './MelonStudentProfileModal';
import { MelonReportModal } from './MelonReportModal';
import { MelonUndoPreviewModal } from './MelonUndoPreviewModal';
import { MelonSessionCloseModal } from './MelonSessionCloseModal';
import { MelonTeacherControlView } from './MelonTeacherControlView';
import { MelonTvPresentationOverlay } from './MelonTvPresentationOverlay';
import { MelonQrControlModal } from './MelonQrControlModal';

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export default function MelonGardenView({
  classes = [],
  currentClass = null,
  students: rawStudents = [],
  teacherProfile = null,
  isModal = false,
  isStandaloneTab = false,
  initialMode = 'overview', // 'overview' | 'controller' | 'tv'
  initialDate = null,
  initialSlot = null,
  onSelectClass,
  onClose,
  onPointsChanged,
}) {
  const rootRef = useRef(null);
  const busyStudentsRef = useRef(new Set());
  const toastTimerRef = useRef(null);
  const liveBannerTimerRef = useRef(null);
  const mountedAtRef = useRef(Date.now());
  const animatedEventIdsRef = useRef(new Set());

  const todayVN = useMemo(() => getTodayVN(), []);
  const [selectedDate, setSelectedDate] = useState(initialDate || todayVN);
  const [mondayStr, setMondayStr] = useState(() => getWeekMondayVN(initialDate || todayVN));
  const [academicYear, setAcademicYear] = useState(() => getAcademicYearFromDate(initialDate || todayVN));

  const [sessions, setSessions] = useState([]);
  const [sessionAuditLogs, setSessionAuditLogs] = useState([]);
  const [teacherNotesMap, setTeacherNotesMap] = useState({});
  const [activeSlot, setActiveSlot] = useState(initialSlot || 'S1');
  const [events, setEvents] = useState([]);
  const [attendanceMapByDate, setAttendanceMapByDate] = useState({});
  const [syncMode, setSyncMode] = useState('local_preview');
  const [syncReason, setSyncReason] = useState('');
  const [loading, setLoading] = useState(false);

  const [displayMode, setDisplayMode] = useState(initialMode === 'controller' ? 'controller' : 'overview');
  const [tvMode, setTvMode] = useState(initialMode === 'tv');
  const [showQrModal, setShowQrModal] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('connected'); // 'connected' | 'syncing' | 'offline' | 'saved'
  const [previewDemoStudents, setPreviewDemoStudents] = useState(null);
  const [localCustomStudents, setLocalCustomStudents] = useState([]);
  const [manualRosterText, setManualRosterText] = useState('');
  const backupFileInputRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [batchReason, setBatchReason] = useState('');

  const [activeStudentId, setActiveStudentId] = useState(null);
  const [profileStudentId, setProfileStudentId] = useState(null);
  const [showReport, setShowReport] = useState(false);
  const [showCloseSession, setShowCloseSession] = useState(false);
  const [undoPreview, setUndoPreview] = useState(null);

  const [wateringFxIds, setWateringFxIds] = useState({});
  const [highlightedIds, setHighlightedIds] = useState({});
  const [floatingDeltas, setFloatingDeltas] = useState({});
  const [flowerFxIds, setFlowerFxIds] = useState({});
  const [harvestPraise, setHarvestPraise] = useState(null);
  const [liveBanner, setLiveBanner] = useState(null);

  const [audioSettings, setAudioSettings] = useState({
    bgmEnabled: false,
    sfxEnabled: true,
    praiseEnabled: true,
    muteLocalInController: true,
  });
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

  const activeSessionCode = useMemo(() => buildSessionCode(selectedDate, activeSlot), [selectedDate, activeSlot]);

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
        is_closed: false,
      },
    ];
  }, [sessions, selectedDate, activeSlot]);

  const activeSessionObj = useMemo(
    () => dateSessions.find((s) => s.session_code === activeSessionCode) || dateSessions[0],
    [dateSessions, activeSessionCode]
  );

  const isSessionClosed = Boolean(activeSessionObj?.is_closed);

  const normalizedStudents = useMemo(() => {
    const sourceList =
      rawStudents && rawStudents.length > 0
        ? rawStudents
        : localCustomStudents.length > 0
          ? localCustomStudents
          : previewDemoStudents || [];
    const all = normalizeMelonStudents(sourceList);
    if (isReadOnly && teacherProfile?.id) {
      return all.filter((s) => String(s.id) === String(teacherProfile.id));
    }
    return all;
  }, [rawStudents, localCustomStudents, previewDemoStudents, isReadOnly, teacherProfile?.id]);

  // Đồng bộ cài đặt âm thanh & tắt khi rời khỏi module
  useEffect(() => {
    melonAudio.applySettings({
      ...audioSettings,
      muteLocalInController: displayMode === 'controller' && audioSettings.muteLocalInController,
    });
  }, [audioSettings, displayMode]);

  useEffect(() => () => melonAudio.stopAll(), []);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2800);
  }, []);

  const triggerLiveEffects = useCallback(
    (student, ev, { stageUp = false, isFlowering = false, justRipened = false } = {}) => {
      if (!student || !ev) return;
      const evKey = String(ev.source_event_id || ev.id);
      if (animatedEventIdsRef.current.has(evKey)) return;
      animatedEventIdsRef.current.add(evKey);

      const sid = student.id;
      const isHarvest = ev.event_type === 'harvest';
      const deltaText = isHarvest ? `🍉 +${ev.points_delta}đ` : `+${ev.drops_delta} 💧`;

      setHighlightedIds((p) => ({ ...p, [sid]: Date.now() }));
      setFloatingDeltas((p) => ({ ...p, [sid]: deltaText }));
      if (!isHarvest) setWateringFxIds((p) => ({ ...p, [sid]: Date.now() }));
      if (isFlowering) setFlowerFxIds((p) => ({ ...p, [sid]: Date.now() }));

      setTimeout(() => {
        setWateringFxIds((p) => { const c = { ...p }; delete c[sid]; return c; });
        setFlowerFxIds((p) => { const c = { ...p }; delete c[sid]; return c; });
      }, 900);
      setTimeout(() => {
        setFloatingDeltas((p) => { const c = { ...p }; delete c[sid]; return c; });
      }, 1500);
      setTimeout(() => {
        setHighlightedIds((p) => { const c = { ...p }; delete c[sid]; return c; });
      }, 2600);

      // Thông báo nổi trên TV Presentation Mode
      const praise = pickPraisePhrase({ isRipe: justRipened, isHarvest });
      setLiveBanner({
        studentName: student.fullName,
        dropsText: isHarvest ? `thu hoạch +${ev.points_delta} điểm thi đua!` : `+${ev.drops_delta} giọt nước`,
        reasonText: `${ev.label} · ${praise}`,
        isHarvest,
      });
      clearTimeout(liveBannerTimerRef.current);
      liveBannerTimerRef.current = setTimeout(() => setLiveBanner(null), 3200);

      if (isHarvest) {
        melonAudio.playSfx('harvest');
        melonAudio.speakPraise(`${praise} ${student.fullName} thu hoạch thành công!`);
        if (!prefersReducedMotion()) {
          confetti({ particleCount: 70, spread: 75, origin: { y: 0.62 } });
        }
      } else if (justRipened) {
        melonAudio.playSfx('ripe');
        melonAudio.speakPraise(`Dưa của ${student.fullName} đã chín rồi!`);
      } else if (isFlowering) {
        melonAudio.playSfx('flower');
        melonAudio.speakPraise(praise);
      } else if (stageUp) {
        melonAudio.playSfx('stageUp');
        melonAudio.speakPraise(praise);
      } else {
        melonAudio.playSfx('water');
      }
    },
    []
  );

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
    setSessionAuditLogs(res.sessionAuditLogs || []);
    setTeacherNotesMap(res.teacherNotesMap || {});
    setAttendanceMapByDate(res.attendanceMapByDate || {});
    setLocalCustomStudents(loadLocalCustomStudents(currentClass.id, academicYear));
    // Đánh dấu mọi sự kiện cũ đã tồn tại khi tải/kết nối lại -> KHÔNG phát lại hiệu ứng cũ!
    (res.events || []).forEach((ev) => animatedEventIdsRef.current.add(String(ev.source_event_id || ev.id)));
    setLoading(false);
  }, [currentClass?.id, academicYear, selectedDate]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Đồng bộ Realtime Điện thoại -> Tivi (Supabase Realtime + BroadcastChannel) KHÔNG cần F5 & KHÔNG phát lại hiệu ứng cũ
  useEffect(() => {
    if (!currentClass?.id) return undefined;

    const handleIncomingLiveEvent = (ev) => {
      if (!ev || String(ev.class_id) !== String(currentClass.id)) return;
      const evTime = ev.created_at ? new Date(ev.created_at).getTime() : Date.now();
      setEvents((prev) =>
        prev.some((e) => e.source_event_id === ev.source_event_id || e.id === ev.id) ? prev : [...prev, ev]
      );
      if (evTime >= mountedAtRef.current - 500 && (ev.event_type === 'water' || ev.event_type === 'harvest')) {
        const st = normalizedStudents.find((s) => s.id === String(ev.student_id));
        if (st) triggerLiveEffects(st, ev);
      }
    };

    let bc = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(MELON_RT_CHANNEL_NAME);
      bc.onmessage = (msg) => {
        if (msg?.data?.event) handleIncomingLiveEvent(msg.data.event);
      };
    }

    let channel = null;
    if (syncMode === 'supabase_server' && isValidUuid(currentClass.id)) {
      channel = supabase
        .channel(`melon_live_${currentClass.id}_${academicYear}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'melon_events', filter: `class_id=eq.${currentClass.id}` },
          (payload) => handleIncomingLiveEvent(payload?.new)
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'melon_sessions', filter: `class_id=eq.${currentClass.id}` },
          () => refreshData()
        )
        .subscribe();
    }

    return () => {
      if (bc) bc.close();
      if (channel) supabase.removeChannel(channel);
    };
  }, [syncMode, currentClass?.id, academicYear, normalizedStudents, triggerLiveEffects, refreshData]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    setAcademicYear(getAcademicYearFromDate(selectedDate));
    setSelectedIds([]);
  }, [selectedDate]);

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
    let totalHarvested = 0;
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
      totalHarvested += s.harvested;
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
      totalHarvested,
      totalPending,
      harvestablePending,
      totalPoints,
      ripeStudentCount,
      unrecordedCount,
    };
  }, [normalizedStudents, studentStateMap]);

  const sessionSummary = useMemo(
    () =>
      computeSessionSummary(
        normalizedStudents,
        events,
        activeSessionCode,
        attendanceMapByDate[selectedDate] || {}
      ),
    [normalizedStudents, events, activeSessionCode, attendanceMapByDate, selectedDate]
  );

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

  const profileStudent = useMemo(
    () => normalizedStudents.find((s) => s.id === profileStudentId) || null,
    [normalizedStudents, profileStudentId]
  );

  const executeWaterStudent = async (student, activity, reason = '', fixedSourceEventId = null) => {
    const sourceEventId = fixedSourceEventId || createIdempotencyKey('water');
    const lockId = `water:${student.id}`;
    if (busyStudentsRef.current.has(lockId)) return;

    const prevState = studentStateMap.get(student.id);
    busyStudentsRef.current.add(lockId);
    setIsBusy(true);
    setConnectionStatus('syncing');
    setFailedRetryAction(null);
    setHarvestPraise(null);

    try {
      const res = await recordMelonActivity({
        mode: syncMode,
        currentEvents: events,
        currentSessions: sessions,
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
      const nextState = computeStudentMelonState(student, res.events, activeSessionCode, prevState?.attendanceStatus);
      const stageUp = nextState.stageNumber > (prevState?.stageNumber ?? 1);
      const justRipened = nextState.pending > (prevState?.pending ?? 0);
      const isFlowering = nextState.isFlowering && !prevState?.isFlowering;

      triggerLiveEffects(student, res.event, { stageUp, isFlowering, justRipened });
      setConnectionStatus('saved');
      setTimeout(() => setConnectionStatus((cur) => (cur === 'saved' ? 'connected' : cur)), 2000);
      const savedTag = res.confirmedByServer ? ' (Supabase)' : ' (xem thử Preview)';
      showToast(
        justRipened
          ? `🍉 ${student.fullName} vừa chín thêm quả dưa mới!${savedTag}`
          : `💧 ${student.fullName}: ${activity.shortLabel}${savedTag}`
      );
    } catch (err) {
      setConnectionStatus(err?.retryable ? 'offline' : 'connected');
      if (err?.retryable) {
        setFailedRetryAction({
          label: `Tưới ${activity.shortLabel} cho ${student.fullName}`,
          error: err.message,
          retry: () => executeWaterStudent(student, activity, reason, sourceEventId),
        });
      }
      showToast(`⚠️ ${err?.message || 'Chưa thể lưu thao tác.'}`);
    } finally {
      busyStudentsRef.current.delete(lockId);
      setIsBusy(false);
    }
  };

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
        const stState = st
          ? computeStudentMelonState(st, workingEvents, activeSessionCode, studentStateMap.get(sid)?.attendanceStatus)
          : null;
        if (!st || !stState || stState.isAbsent) continue;

        const res = await recordMelonActivity({
          mode: syncMode,
          currentEvents: workingEvents,
          currentSessions: sessions,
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
        animatedEventIdsRef.current.add(String(res.event?.source_event_id || res.event?.id));
        setWateringFxIds((p) => ({ ...p, [st.id]: Date.now() }));
        setTimeout(() => setWateringFxIds((p) => { const c = { ...p }; delete c[st.id]; return c; }), 700);
      }

      setEvents(workingEvents);
      setSelectedIds([]);
      setBatchMode(false);
      melonAudio.playSfx('water');
      showToast(`💧 Đã ghi ${activity.shortLabel} cho ${successCount} học sinh có mặt!`);
    } catch (err) {
      showToast(`⚠️ ${err?.message || 'Có lỗi khi ghi nhóm.'}`);
    } finally {
      setIsBusy(false);
    }
  };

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
        currentSessions: sessions,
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
      const praise = pickPraisePhrase({ isHarvest: true });
      const praiseText = `${praise} ${student.fullName} hái ${res.harvestedQty} quả (+${res.pointsAwarded} điểm thi đua)`;
      setHarvestPraise({ qty: res.harvestedQty, points: res.pointsAwarded, message: praiseText });
      triggerLiveEffects(student, res.event);
      showToast(`🎉 ${praiseText}`);
      if (!MELON_LOCAL_ONLY_MODE) {
        onPointsChanged?.(student.id, res.pointsAwarded, `[MELON_GARDEN] ${praiseText}`);
      }
    } catch (err) {
      setConnectionStatus(err?.retryable ? 'offline' : 'connected');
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
          currentSessions: sessions,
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
        animatedEventIdsRef.current.add(String(res.event?.source_event_id || res.event?.id));
        if (!MELON_LOCAL_ONLY_MODE) {
          onPointsChanged?.(st.id, res.pointsAwarded, `[MELON_GARDEN] Thu hoạch ${res.harvestedQty} quả`);
        }
      }

      setEvents(workingEvents);
      melonAudio.playSfx('harvest');
      if (!prefersReducedMotion()) confetti({ particleCount: 95, spread: 85, origin: { y: 0.6 } });
      showToast(`🎉 Đã thu hoạch tất cả ${totalHarvested} quả chín (+${totalPts} điểm thi đua)!`);
    } catch (err) {
      showToast(`⚠️ ${err?.message || 'Lỗi khi thu hoạch đồng loạt.'}`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleSetAttendance = async (student, nextStatus) => {
    setIsBusy(true);
    try {
      const res = await recordMelonAttendance({
        mode: syncMode,
        currentEvents: events,
        currentSessions: sessions,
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

  const latestUndoableEvent = useMemo(() => {
    const reversed = new Set(
      events.filter((e) => e.event_type === 'undo' && e.reversed_event_id).map((e) => String(e.reversed_event_id))
    );
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const ev = events[i];
      if (ev.event_type !== 'undo' && !reversed.has(String(ev.id))) return ev;
    }
    return null;
  }, [events]);

  const handleRequestUndoEvent = (targetEv) => {
    if (!targetEv) return;
    try {
      const impact = getUndoPreview(events, targetEv.id);
      const st = normalizedStudents.find((s) => s.id === String(targetEv.student_id));
      setUndoPreview({ ...impact, studentName: st?.fullName || targetEv.student_id });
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
        currentSessions: sessions,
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
      melonAudio.playSfx('undo');
      if (res.pointsDeducted > 0 && !MELON_LOCAL_ONLY_MODE) {
        onPointsChanged?.(
          undoPreview.targetEvent.student_id,
          -res.pointsDeducted,
          `[MELON_GARDEN_UNDO] Hoàn tác (-${res.pointsDeducted}đ) · ${reason}`
        );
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

  const handleSaveManualRoster = () => {
    const names = manualRosterText
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*\d+[\.\)\-\s]+/, '').trim())
      .filter(Boolean);
    if (names.length === 0) {
      showToast('⚠️ Vui lòng nhập ít nhất 1 tên học sinh (mỗi dòng 1 em).');
      return;
    }
    const built = names.map((full_name, idx) => ({
      id: `local-${classId}-${idx + 1}`,
      full_name,
      team_group: (idx % 4) + 1,
    }));
    saveLocalCustomStudents(classId, academicYear, built);
    setLocalCustomStudents(built);
    setManualRosterText('');
    showToast(`✅ Đã lưu danh sách ${built.length} học sinh cục bộ cho lớp ${className}.`);
  };

  const handleExportBackupJson = () => {
    const payload = exportMelonBackupPayload({ classId, className, academicYear });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MR-HAI-Vuon-Dua-${String(className || 'lop').replace(/\s+/g, '_')}-${academicYear}-${selectedDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('💾 Đã xuất file sao lưu JSON Vườn dưa thành công.');
  };

  const handleImportBackupFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const restored = importMelonBackupPayload({ classId, academicYear, rawJsonText: text });
      setEvents(restored.events);
      if (restored.sessions.length > 0) setSessions(restored.sessions);
      setSessionAuditLogs(restored.sessionAuditLogs);
      setTeacherNotesMap(restored.teacherNotesMap);
      if (restored.customStudents.length > 0) setLocalCustomStudents(restored.customStudents);
      showToast(`✅ Đã khôi phục thành công ${restored.events.length} giao dịch từ file JSON!`);
    } catch (err) {
      showToast(`⚠️ ${err?.message || 'Không thể khôi phục file JSON.'}`);
    }
  };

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

  const handleConfirmCloseSession = async (teacherNote) => {
    setIsBusy(true);
    try {
      const res = await closeMelonSessionAction({
        mode: syncMode,
        currentSessions: sessions,
        currentAuditLogs: sessionAuditLogs,
        classId,
        academicYear,
        sessionCode: activeSessionCode,
        sessionDate: selectedDate,
        sessionSlot: activeSlot,
        label: activeSessionObj?.label || `Buổi ${activeSlot}`,
        teacherNote,
        summarySnapshot: sessionSummary,
        recordedBy: teacherProfile?.id || 'teacher',
        actorRole,
        isAssignedTeacher,
      });
      setSessions(res.sessions);
      setSessionAuditLogs(res.auditLogs);
      showToast(`🔒 Đã chốt buổi ${activeSessionObj?.label || activeSlot} và khóa chỉnh sửa.`);
    } catch (err) {
      showToast(`⚠️ ${err?.message || 'Không thể chốt buổi học.'}`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmReopenSession = async (reason) => {
    setIsBusy(true);
    try {
      const res = await reopenMelonSessionAction({
        mode: syncMode,
        currentSessions: sessions,
        currentAuditLogs: sessionAuditLogs,
        classId,
        academicYear,
        sessionCode: activeSessionCode,
        reason,
        recordedBy: teacherProfile?.id || 'teacher',
        actorRole,
        isAssignedTeacher,
      });
      setSessions(res.sessions);
      setSessionAuditLogs(res.auditLogs);
      showToast(`🔓 Đã mở lại buổi ${activeSessionObj?.label || activeSlot} (đã ghi nhật ký lý do).`);
    } catch (err) {
      showToast(`⚠️ ${err?.message || 'Không thể mở lại buổi học.'}`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddTeacherNote = async (studentId, note) => {
    const res = await saveMelonTeacherNote({
      mode: syncMode,
      currentNotesMap: teacherNotesMap,
      classId,
      studentId,
      academicYear,
      note,
      recordedBy: teacherProfile?.id || 'teacher',
    });
    setTeacherNotesMap(res.teacherNotesMap);
    showToast('✅ Đã lưu nhận xét giáo viên vào hồ sơ học sinh.');
  };

  const handleToggleFullscreen = () => {
    const el = rootRef.current || document.documentElement;
    if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };

  const handleOpenTvMode = () => {
    setTvMode(true);
    rootRef.current?.requestFullscreen?.().catch(() => {});
  };

  const handleOpenTvNewTab = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(`${window.location.origin}/vuon-dua`);
    url.searchParams.set('mode', 'tv');
    if (currentClass?.id) url.searchParams.set('classId', String(currentClass.id));
    url.searchParams.set('date', selectedDate);
    url.searchParams.set('slot', activeSlot);
    window.open(url.toString(), '_blank', 'noopener');
  };

  const handleLoadPreviewDemoClass = () => {
    const demoList = Array.from({ length: 40 }, (_, i) => ({
      id: `preview-hs-${String(i + 1).padStart(2, '0')}`,
      code: `HS${String(i + 1).padStart(2, '0')}`,
      full_name: `Học sinh thử nghiệm ${String(i + 1).padStart(2, '0')}`,
      team_group: (i % 4) + 1,
      status: 'Present',
    }));
    setPreviewDemoStudents(demoList);
    showToast('🌱 Đã nạp 40 ô thử nghiệm (chế độ Preview an toàn, không ghi dữ liệu thật).');
  };

  const handleExitTvMode = () => {
    setTvMode(false);
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  };

  const handleTileClick = (student) => {
    if (batchMode && !isReadOnly && !isSessionClosed) {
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
        isModal || isFullscreen
          ? 'melon-garden-fullscreen min-h-screen'
          : 'melon-garden-embedded rounded-none sm:rounded-2xl overflow-hidden border-y sm:border border-[#d6dfcb] shadow-sm'
      }`}
    >
      {/* A. CHẾ ĐỘ ĐIỀU KHIỂN GIÁO VIÊN (TỐI ƯU 1 TAY TRÊN ĐIỆN THOẠI) */}
      {displayMode === 'controller' && !isReadOnly ? (
        <MelonTeacherControlView
          classes={classes}
          currentClass={currentClass}
          sessions={dateSessions}
          activeSessionCode={activeSessionCode}
          selectedDate={selectedDate}
          isSessionClosed={isSessionClosed}
          isSunday={isSundaySelected}
          isPastDate={isPastSelected}
          connectionStatus={connectionStatus}
          students={normalizedStudents}
          studentStateMap={studentStateMap}
          canUndo={Boolean(latestUndoableEvent)}
          muteLocalForTv={audioSettings.muteLocalInController}
          isBusy={isBusy}
          onSelectClass={onSelectClass}
          onSelectSession={(code) => {
            const found = dateSessions.find((s) => s.session_code === code);
            if (found) setActiveSlot(found.session_slot);
          }}
          onWaterStudent={executeWaterStudent}
          onHarvestStudent={executeHarvestStudent}
          onToggleAttendance={handleSetAttendance}
          onUndoLast={() => handleRequestUndoEvent(latestUndoableEvent)}
          onOpenCloseSession={() => setShowCloseSession(true)}
          onToggleMuteLocalForTv={() =>
            setAudioSettings((p) => ({ ...p, muteLocalInController: !p.muteLocalInController }))
          }
          onSwitchToOverview={() => setDisplayMode('overview')}
          onOpenStudentProfile={(st) => setProfileStudentId(st.id)}
        />
      ) : (
        <>
          <MelonGardenHeader
            classes={classes}
            currentClass={currentClass}
            studentCount={normalizedStudents.length}
            academicYear={academicYear}
            sessions={dateSessions}
            activeSessionCode={activeSessionCode}
            isSessionClosed={isSessionClosed}
            syncMode={syncMode}
            syncReason={syncReason}
            audioSettings={audioSettings}
            isFullscreen={isFullscreen}
            canUndo={!isReadOnly && Boolean(latestUndoableEvent)}
            isModal={isModal}
            isReadOnly={isReadOnly}
            hideQrControl={MELON_LOCAL_ONLY_MODE}
            onSelectClass={(cid) => {
              const found = classes.find((c) => String(c.id) === String(cid));
              if (found) onSelectClass?.(found);
            }}
            onSelectSession={(code) => {
              const found = dateSessions.find((s) => s.session_code === code);
              if (found) setActiveSlot(found.session_slot);
            }}
            onAddSession={handleAddSessionForDay}
            onOpenCloseSession={() => setShowCloseSession(true)}
            onOpenTeacherControl={() => setDisplayMode('controller')}
            onOpenQrControl={() => setShowQrModal(true)}
            onOpenTvMode={handleOpenTvMode}
            onOpenTvNewTab={handleOpenTvNewTab}
            onOpenReport={() => setShowReport(true)}
            onExportBackupJson={handleExportBackupJson}
            onImportBackupJson={() => backupFileInputRef.current?.click()}
            onUndoLast={() => handleRequestUndoEvent(latestUndoableEvent)}
            onUpdateAudioSettings={(patch) => setAudioSettings((p) => ({ ...p, ...patch }))}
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

          {isSessionClosed && (
            <div className="mx-3 mt-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                <span>Buổi học này đã chốt sổ (khóa chỉnh sửa ở cả giao diện và máy chủ).</span>
              </div>
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => setShowCloseSession(true)}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-black"
                >
                  Xem tổng kết / Mở lại buổi
                </button>
              )}
            </div>
          )}

          {failedRetryAction && (
            <div className="mx-3 mt-1.5 px-3 py-2 rounded-xl bg-rose-100 border border-rose-300 text-rose-950 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <WifiOff className="w-4 h-4 text-rose-700 shrink-0" />
                <span>Chưa lưu được ({failedRetryAction.label}): {failedRetryAction.error}</span>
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
            isSunday={isSundaySelected || isSessionClosed}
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

          <main className="flex-1 px-2 sm:px-3 pb-2">
            {loading ? (
              <div className="py-12 text-center text-sm font-bold text-[#184837]">
                🌱 Đang tải dữ liệu Vườn dưa tri thức...
              </div>
            ) : normalizedStudents.length === 0 ? (
              <div className="my-6 p-5 rounded-2xl bg-white/90 border border-[#d6dfcb] text-center space-y-3 max-w-lg mx-auto">
                <div className="text-3xl">🍉</div>
                <h2 className="text-base font-black text-[#104735]">Lớp {className} chưa có danh sách học sinh</h2>
                <p className="text-xs font-semibold text-[#184837]/80">
                  Vườn dưa tự dùng danh sách học sinh của LMS. Nếu lớp chưa có học sinh, Thầy/Cô có thể dán nhanh danh sách bên dưới (mỗi dòng 1 em) để lưu cục bộ trên thiết bị này.
                </p>
                {!isReadOnly && (
                  <div className="space-y-2 text-left">
                    <textarea
                      rows={5}
                      value={manualRosterText}
                      onChange={(e) => setManualRosterText(e.target.value)}
                      placeholder={'Nguyễn Văn An\nTrần Thị Bình\nLê Minh Chi...'}
                      className="w-full rounded-xl border border-[#c8d8be] bg-[#fffef8] p-2.5 text-xs font-semibold text-[#184837] outline-none focus:border-[#187451]"
                    />
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveManualRoster}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#187451] hover:bg-[#125d40] text-white text-xs font-black"
                      >
                        <span>💾 Lưu danh sách học sinh</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleLoadPreviewDemoClass}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-extrabold"
                      >
                        <span>🌱 Nạp 40 ô thử nghiệm</span>
                      </button>
                    </div>
                  </div>
                )}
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
                    isHighlighted={Boolean(highlightedIds[st.id])}
                    isFlowerFx={Boolean(flowerFxIds[st.id])}
                    floatingDelta={floatingDeltas[st.id] || null}
                    onClick={handleTileClick}
                  />
                ))}
              </div>
            )}

            <footer className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold text-[#184837]/70 px-0.5">
              <span>{MELON_ART_CREDIT}</span>
              <span>10 giai đoạn · 20 giọt = 1 quả chín · Thu hoạch thủ công = +10 điểm thi đua</span>
            </footer>
          </main>
        </>
      )}

      {/* B. CHẾ ĐỘ TRÌNH CHIẾU TIVI (TOÀN MÀN HÌNH 8×5 CHỈ XEM + CẬP NHẬT REALTIME) */}
      <MelonTvPresentationOverlay
        isOpen={tvMode}
        isStandaloneTab={isStandaloneTab}
        className={className}
        academicYear={academicYear}
        selectedDate={selectedDate}
        activeSessionLabel={activeSessionObj?.label || ''}
        isSessionClosed={isSessionClosed}
        students={normalizedStudents}
        studentStateMap={studentStateMap}
        stats={stats}
        highlightedIds={highlightedIds}
        wateringFxIds={wateringFxIds}
        floatingDeltas={floatingDeltas}
        flowerFxIds={flowerFxIds}
        liveBanner={liveBanner}
        audioSettings={audioSettings}
        isFullscreen={isFullscreen}
        hideQrControl={MELON_LOCAL_ONLY_MODE}
        onUpdateAudioSettings={(patch) => setAudioSettings((p) => ({ ...p, ...patch }))}
        onToggleFullscreen={handleToggleFullscreen}
        onOpenTvNewTab={handleOpenTvNewTab}
        onOpenQrControl={() => setShowQrModal(true)}
        onExitTvMode={handleExitTvMode}
      />

      {/* Input ẩn dùng cho khôi phục sao lưu JSON */}
      <input
        ref={backupFileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleImportBackupFileChange}
      />

      {/* Hộp thoại Mã QR điều khiển bằng điện thoại (tạm ẩn trong Local Mode) */}
      {!MELON_LOCAL_ONLY_MODE && (
        <MelonQrControlModal
          isOpen={showQrModal}
          classId={currentClass?.id || 'preview-class'}
          className={className}
          selectedDate={selectedDate}
          sessionSlot={activeSlot}
          sessionLabel={activeSessionObj?.label || ''}
          onClose={() => setShowQrModal(false)}
        />
      )}

      {/* Hộp thoại tưới / thu hoạch nhanh */}
      <MelonStudentDrawer
        student={activeStudent}
        state={activeStudent ? studentStateMap.get(activeStudent.id) : null}
        className={className}
        selectedDate={selectedDate}
        activeSessionLabel={activeSessionObj?.label || ''}
        isSunday={isSundaySelected}
        isPastDate={isPastSelected}
        isSessionClosed={isSessionClosed}
        isReadOnly={isReadOnly}
        isBusy={isBusy}
        justWatered={activeStudent ? Boolean(wateringFxIds[activeStudent.id]) : false}
        harvestPraise={harvestPraise}
        onClose={() => {
          setActiveStudentId(null);
          setHarvestPraise(null);
        }}
        onOpenFullProfile={(st) => {
          setActiveStudentId(null);
          setProfileStudentId(st.id);
        }}
        onWater={executeWaterStudent}
        onHarvest={executeHarvestStudent}
        onSetAttendance={handleSetAttendance}
        onRequestUndoEvent={handleRequestUndoEvent}
        onExportPersonalCsv={(sid) =>
          exportPersonalLogExcel({ className, academicYear, students: normalizedStudents, events, studentId: sid })
        }
      />

      {/* Hồ sơ thi đua cá nhân (6 tab + Biểu đồ thật + Xuất PDF A4) */}
      <MelonStudentProfileModal
        isOpen={Boolean(profileStudent)}
        student={profileStudent}
        className={className}
        academicYear={academicYear}
        events={events}
        sessions={sessions}
        attendanceMapByDate={attendanceMapByDate}
        teacherNotes={profileStudent ? teacherNotesMap[profileStudent.id] || [] : []}
        canShowAvatar={true}
        isReadOnly={isReadOnly}
        onClose={() => setProfileStudentId(null)}
        onAddTeacherNote={handleAddTeacherNote}
        onExportPersonalCsv={(sid) =>
          exportPersonalLogExcel({ className, academicYear, students: normalizedStudents, events, studentId: sid })
        }
      />

      {/* Chốt buổi học / Mở lại buổi có lý do */}
      <MelonSessionCloseModal
        isOpen={showCloseSession}
        className={className}
        selectedDate={selectedDate}
        sessionObj={activeSessionObj}
        summary={sessionSummary}
        auditLogs={sessionAuditLogs}
        isBusy={isBusy}
        onClose={() => setShowCloseSession(false)}
        onConfirmCloseSession={handleConfirmCloseSession}
        onConfirmReopenSession={handleConfirmReopenSession}
        onNextSession={() => {
          setShowCloseSession(false);
          handleAddSessionForDay();
        }}
      />

      {/* Báo cáo ma trận nhiều buổi & Xuất Excel .xlsx (6 sheet) + CSV */}
      <MelonReportModal
        isOpen={showReport}
        className={className}
        academicYear={academicYear}
        mondayStr={mondayStr}
        activeSessionCode={activeSessionCode}
        students={normalizedStudents}
        sessions={sessions}
        events={events}
        attendanceMapByDate={attendanceMapByDate}
        teacherNotesMap={teacherNotesMap}
        onClose={() => setShowReport(false)}
        onExportXlsx={async ({ students: fStudents, sessions: fSessions, events: fEvents, dateRangeLabel }) => {
          try {
            await exportMelonXlsxFile({
              className,
              academicYear,
              dateRangeLabel,
              students: fStudents,
              sessions: fSessions,
              events: fEvents,
              attendanceMapByDate,
              teacherNotesMap,
            });
            showToast('📊 Đã xuất file Excel chuẩn (.xlsx · 6 sheet) thành công!');
          } catch (err) {
            showToast(`⚠️ Không thể xuất Excel .xlsx: ${err?.message || 'Lỗi tạo file'}`);
          }
        }}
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
          exportPersonalLogExcel({ className, academicYear, students: normalizedStudents, events })
        }
        onExportHarvestExcel={() =>
          exportHarvestLedgerExcel({ className, academicYear, students: normalizedStudents, events })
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
      {toastMsg && !tvMode && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[95] px-4 py-2.5 rounded-2xl bg-[#103e30] text-white text-xs sm:text-sm font-extrabold shadow-xl border border-emerald-400/40 pointer-events-none"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
