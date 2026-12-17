// Lớp lưu trữ & đồng bộ cho Vườn Dưa Tri Thức MR HAI (V2.0)
// - Hỗ trợ giao dịch Supabase RPC (tưới, thu hoạch, hoàn tác, chốt buổi, mở lại buổi)
// - Phát tín hiệu Realtime cho Tivi trình chiếu (BroadcastChannel + Supabase Realtime) chỉ sau khi xác nhận
// - Bảo lưu nguyên vẹn source_event_id khi lỗi mạng để thử lại không ghi trùng

import { supabase } from '../../../lib/supabase';
import {
  applyLedgerAttendanceEvent,
  applyLedgerHarvestEvent,
  applyLedgerUndoEvent,
  applyLedgerWaterEvent,
  closeLedgerSession,
  createIdempotencyKey,
  createMelonLedgerState,
  mapAttendanceStatus,
  previewUndoImpact,
  reopenLedgerSession,
} from './melonLedgerEngine.js';
import { DEFAULT_SESSION_SLOTS } from '../config/melonConfig.js';
import { buildSessionCode } from '../utils/melonCalendar.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MELON_RT_CHANNEL_NAME = 'mrhai_melon_garden_rt_v2';

/**
 * Chế độ LOCAL MODE chính thức (V2.2 Production Release Phase 1):
 * Cô lập hoàn toàn thao tác ghi Supabase & onPointsChanged để không ảnh hưởng Sổ Nề Nếp hiện tại.
 * Chỉ mở lại Supabase server sync khi có biến môi trường tường minh VITE_MELON_CLOUD_SYNC=true.
 */
export const MELON_LOCAL_ONLY_MODE =
  String(import.meta?.env?.VITE_MELON_CLOUD_SYNC || '').toLowerCase() !== 'true';

/**
 * Xác định chế độ Preview an toàn (không dựa vào tên miền như căn cứ duy nhất):
 * Ưu tiên biến môi trường tường minh (VITE_MELON_ENV / VITE_MELON_PREVIEW_SAFE_MODE),
 * sau đó mới kiểm tra dự phòng tên miền nhánh preview (*-git-feat-*).
 */
export function isPreviewSafeMode() {
  const envMode = String(import.meta?.env?.VITE_MELON_ENV || '').toLowerCase();
  if (envMode === 'preview' || envMode === 'demo') return true;
  if (envMode === 'production' || envMode === 'staging') return false;
  if (import.meta?.env?.VITE_MELON_PREVIEW_SAFE_MODE === 'true') return true;
  if (typeof window === 'undefined') return false;
  const host = (window.location.hostname || '').toLowerCase();
  if (host.includes('-git-feat-') || host.includes('-git-preview-')) return true;
  return false;
}

export function isValidUuid(val) {
  return UUID_REGEX.test(String(val || ''));
}

function getLocalLedgerKey(classId, academicYear) {
  return `mrhai_melon_garden_ledger_v1_${classId}_${academicYear}`;
}

function getLocalSessionsKey(classId, academicYear) {
  return `mrhai_melon_garden_sessions_v1_${classId}_${academicYear}`;
}

function getLocalAuditKey(classId, academicYear) {
  return `mrhai_melon_garden_audit_v2_${classId}_${academicYear}`;
}

function getLocalNotesKey(classId, academicYear) {
  return `mrhai_melon_garden_notes_v2_${classId}_${academicYear}`;
}

function getLocalStudentsKey(classId, academicYear) {
  return `mrhai_melon_garden_students_v2_${classId}_${academicYear}`;
}

export function loadLocalCustomStudents(classId, academicYear) {
  return readLocalJson(getLocalStudentsKey(classId, academicYear), []);
}

export function saveLocalCustomStudents(classId, academicYear, students) {
  return writeLocalJson(getLocalStudentsKey(classId, academicYear), Array.isArray(students) ? students : []);
}

export function exportMelonBackupPayload({ classId, className, academicYear }) {
  return {
    schema: 'mrhai_melon_garden_backup_v2',
    exportedAt: new Date().toISOString(),
    classId: String(classId),
    className: String(className || ''),
    academicYear: String(academicYear),
    events: readLocalJson(getLocalLedgerKey(classId, academicYear), []),
    sessions: readLocalJson(getLocalSessionsKey(classId, academicYear), []),
    sessionAuditLogs: readLocalJson(getLocalAuditKey(classId, academicYear), []),
    teacherNotesMap: readLocalJson(getLocalNotesKey(classId, academicYear), {}),
    customStudents: readLocalJson(getLocalStudentsKey(classId, academicYear), []),
  };
}

export function importMelonBackupPayload({ classId, academicYear, rawJsonText }) {
  let parsed;
  try {
    parsed = typeof rawJsonText === 'string' ? JSON.parse(rawJsonText) : rawJsonText;
  } catch {
    throw new Error('File sao lưu JSON không hợp lệ.');
  }
  if (!parsed || parsed.schema !== 'mrhai_melon_garden_backup_v2' || !Array.isArray(parsed.events)) {
    throw new Error('File không đúng định dạng sao lưu Vườn Dưa Tri Thức (mrhai_melon_garden_backup_v2).');
  }
  const events = parsed.events;
  const sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
  const auditLogs = Array.isArray(parsed.sessionAuditLogs) ? parsed.sessionAuditLogs : [];
  const notesMap = parsed.teacherNotesMap && typeof parsed.teacherNotesMap === 'object' ? parsed.teacherNotesMap : {};
  const customStudents = Array.isArray(parsed.customStudents) ? parsed.customStudents : [];

  writeLocalJson(getLocalLedgerKey(classId, academicYear), events);
  writeLocalJson(getLocalSessionsKey(classId, academicYear), sessions);
  writeLocalJson(getLocalAuditKey(classId, academicYear), auditLogs);
  writeLocalJson(getLocalNotesKey(classId, academicYear), notesMap);
  if (customStudents.length > 0) {
    writeLocalJson(getLocalStudentsKey(classId, academicYear), customStudents);
  }
  return { events, sessions, sessionAuditLogs: auditLogs, teacherNotesMap: notesMap, customStudents };
}

function readLocalJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function broadcastMelonLiveEvent(payload) {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(MELON_RT_CHANNEL_NAME);
    ch.postMessage({ ...payload, emittedAt: Date.now() });
    ch.close();
  } catch {
    // Bỏ qua trên trình duyệt không hỗ trợ BroadcastChannel
  }
}

export async function loadMelonGardenData({ classId, academicYear, dateStr }) {
  const defaultSessions = [
    {
      session_code: buildSessionCode(dateStr, 'S1'),
      session_date: dateStr,
      session_slot: 'S1',
      label: DEFAULT_SESSION_SLOTS[0].label,
      is_closed: false,
    },
  ];

  const localEvents = readLocalJson(getLocalLedgerKey(classId, academicYear), []);
  const localSessions = readLocalJson(getLocalSessionsKey(classId, academicYear), []);
  const localAudit = readLocalJson(getLocalAuditKey(classId, academicYear), []);
  const localNotes = readLocalJson(getLocalNotesKey(classId, academicYear), {});
  const attendanceMapByDate = {};

  if (MELON_LOCAL_ONLY_MODE || isPreviewSafeMode()) {
    return {
      mode: 'local_preview',
      modeReason: 'Đang lưu trên thiết bị này (Local Mode — tách biệt hoàn toàn với Sổ Nề Nếp & Supabase).',
      events: localEvents,
      sessions: localSessions.length > 0 ? localSessions : defaultSessions,
      sessionAuditLogs: localAudit,
      teacherNotesMap: localNotes,
      attendanceMapByDate,
    };
  }

  if (!isValidUuid(classId)) {
    return {
      mode: 'local_preview',
      modeReason: 'Lớp hiện tại đang dùng mã cục bộ (chưa có UUID Supabase).',
      events: localEvents,
      sessions: localSessions.length > 0 ? localSessions : defaultSessions,
      sessionAuditLogs: localAudit,
      teacherNotesMap: localNotes,
      attendanceMapByDate,
    };
  }

  try {
    const [eventsRes, sessionsRes, attendanceRes, auditRes, notesRes] = await Promise.all([
      supabase
        .from('melon_events')
        .select('*')
        .eq('class_id', classId)
        .eq('academic_year', academicYear)
        .order('created_at', { ascending: true }),
      supabase
        .from('melon_sessions')
        .select('*')
        .eq('class_id', classId)
        .eq('academic_year', academicYear)
        .order('session_date', { ascending: true }),
      supabase
        .from('attendance')
        .select('student_id, date, status')
        .eq('class_id', classId),
      supabase
        .from('melon_session_audit_logs')
        .select('*')
        .eq('class_id', classId)
        .eq('academic_year', academicYear)
        .order('created_at', { ascending: false }),
      supabase
        .from('melon_teacher_notes')
        .select('*')
        .eq('class_id', classId)
        .eq('academic_year', academicYear)
        .order('created_at', { ascending: false }),
    ]);

    if (!attendanceRes.error && Array.isArray(attendanceRes.data)) {
      for (const row of attendanceRes.data) {
        if (!attendanceMapByDate[row.date]) attendanceMapByDate[row.date] = {};
        attendanceMapByDate[row.date][String(row.student_id)] = mapAttendanceStatus(row.status);
      }
    }

    if (eventsRes.error) {
      const code = eventsRes.error.code || '';
      const isMissingTable =
        code === '42P01' || code === 'PGRST205' || /melon_events/i.test(eventsRes.error.message || '');
      if (isMissingTable) {
        return {
          mode: 'local_preview',
          modeReason: 'Chưa chạy migration 004 trên Supabase — đang lưu sổ cái xem thử cục bộ trên máy này.',
          events: localEvents,
          sessions: localSessions.length > 0 ? localSessions : defaultSessions,
          sessionAuditLogs: localAudit,
          teacherNotesMap: localNotes,
          attendanceMapByDate,
        };
      }
      throw eventsRes.error;
    }

    const teacherNotesMap = {};
    if (!notesRes.error && Array.isArray(notesRes.data)) {
      for (const n of notesRes.data) {
        const sid = String(n.student_id);
        if (!teacherNotesMap[sid]) teacherNotesMap[sid] = [];
        teacherNotesMap[sid].push(n);
      }
    }

    return {
      mode: 'supabase_server',
      modeReason: 'Đã kết nối giao dịch trực tiếp với Supabase (RLS + khóa hồ sơ + Realtime).',
      events: Array.isArray(eventsRes.data) ? eventsRes.data : [],
      sessions: Array.isArray(sessionsRes.data) && sessionsRes.data.length > 0 ? sessionsRes.data : defaultSessions,
      sessionAuditLogs: !auditRes.error && Array.isArray(auditRes.data) ? auditRes.data : [],
      teacherNotesMap,
      attendanceMapByDate,
    };
  } catch (err) {
    return {
      mode: 'offline_error',
      modeReason: `Không thể kết nối máy chủ Supabase (${err?.message || 'Mất mạng'}).`,
      error: err?.message || 'Lỗi kết nối mạng',
      events: localEvents,
      sessions: localSessions.length > 0 ? localSessions : defaultSessions,
      sessionAuditLogs: localAudit,
      teacherNotesMap: localNotes,
      attendanceMapByDate,
    };
  }
}

export async function ensureMelonSession({ mode, classId, academicYear, sessionDate, sessionSlot, label }) {
  const sessionCode = buildSessionCode(sessionDate, sessionSlot);
  const newSession = {
    session_code: sessionCode,
    session_date: sessionDate,
    session_slot: sessionSlot,
    label: label || `Buổi ${sessionSlot}`,
    is_closed: false,
  };

  if (mode === 'supabase_server' && isValidUuid(classId)) {
    const { data, error } = await supabase
      .from('melon_sessions')
      .upsert(
        {
          class_id: classId,
          academic_year: academicYear,
          session_code: sessionCode,
          session_date: sessionDate,
          session_slot: sessionSlot,
          label: newSession.label,
        },
        { onConflict: 'class_id,academic_year,session_code' }
      )
      .select()
      .single();

    if (error) throw new Error(error.message || 'Không thể tạo buổi học trên Supabase.');
    return data || newSession;
  }

  const existing = readLocalJson(getLocalSessionsKey(classId, academicYear), []);
  if (!existing.some((s) => s.session_code === sessionCode)) {
    writeLocalJson(getLocalSessionsKey(classId, academicYear), [...existing, newSession]);
  }
  return newSession;
}

export async function recordMelonActivity({
  mode,
  currentEvents,
  currentSessions = [],
  classId,
  studentId,
  academicYear,
  sessionCode,
  sessionDate,
  sessionSlot = 'S1',
  sessionLabel = 'Buổi chính',
  activityCode,
  label,
  dropsDelta,
  source = 'manual',
  sourceEventId = createIdempotencyKey('water'),
  reason = null,
  recordedBy = 'teacher',
  actorRole = 'teacher',
  isAssignedTeacher = true,
  todayVN,
  sessionAttendanceOverride,
  verifiedLearningOutcome = true,
}) {
  if (mode === 'supabase_server' && isValidUuid(classId) && isValidUuid(studentId)) {
    const { data, error } = await supabase.rpc('melon_record_activity', {
      p_class_id: classId,
      p_student_id: studentId,
      p_academic_year: academicYear,
      p_session_code: sessionCode,
      p_session_date: sessionDate,
      p_session_slot: sessionSlot,
      p_session_label: sessionLabel,
      p_activity_code: activityCode,
      p_label: label,
      p_drops_delta: dropsDelta,
      p_source: source,
      p_source_event_id: sourceEventId,
      p_reason: reason || null,
    });

    if (error) {
      const err = new Error(error.message || 'Lỗi mạng khi lưu hoạt động Vườn dưa.');
      err.sourceEventId = sourceEventId;
      err.retryable = true;
      throw err;
    }

    const insertedEvent = data?.event;
    const nextEvents =
      insertedEvent && !currentEvents.some((e) => e.source_event_id === insertedEvent.source_event_id)
        ? [...currentEvents, insertedEvent]
        : currentEvents;

    if (insertedEvent && !data?.idempotent_replay) {
      broadcastMelonLiveEvent({ classId, academicYear, event: insertedEvent });
    }

    return {
      confirmedByServer: true,
      idempotentReplay: Boolean(data?.idempotent_replay),
      event: insertedEvent,
      events: nextEvents,
    };
  }

  const ledger = createMelonLedgerState(currentEvents, currentSessions);
  const res = applyLedgerWaterEvent(ledger, {
    studentId,
    classId,
    academicYear,
    sessionCode,
    sessionDate,
    activityCode,
    label,
    dropsDelta,
    source,
    sourceEventId,
    reason,
    recordedBy,
    actorRole,
    isAssignedTeacher,
    todayVN,
    sessionAttendanceOverride,
    verifiedLearningOutcome,
  });

  writeLocalJson(getLocalLedgerKey(classId, academicYear), ledger.events);
  if (res.event && !res.idempotentReplay) {
    broadcastMelonLiveEvent({ classId, academicYear, event: res.event });
  }

  return {
    confirmedByServer: false,
    idempotentReplay: res.idempotentReplay,
    event: res.event,
    events: ledger.events,
  };
}

export async function harvestMelonAction({
  mode,
  currentEvents,
  currentSessions = [],
  classId,
  studentId,
  academicYear,
  sessionCode,
  sessionDate,
  quantity = 1,
  sourceEventId = createIdempotencyKey('harv'),
  reason = null,
  recordedBy = 'teacher',
  actorRole = 'teacher',
  isAssignedTeacher = true,
  sessionAttendanceOverride,
}) {
  if (mode === 'supabase_server' && isValidUuid(classId) && isValidUuid(studentId)) {
    const { data, error } = await supabase.rpc('melon_harvest_melons', {
      p_class_id: classId,
      p_student_id: studentId,
      p_academic_year: academicYear,
      p_session_code: sessionCode,
      p_session_date: sessionDate,
      p_quantity: quantity,
      p_source_event_id: sourceEventId,
      p_reason: reason || null,
    });

    if (error) {
      const err = new Error(error.message || 'Không thể hoàn tất thu hoạch trên máy chủ.');
      err.sourceEventId = sourceEventId;
      err.retryable = true;
      throw err;
    }

    const insertedEvent = data?.event;
    const nextEvents =
      insertedEvent && !currentEvents.some((e) => e.source_event_id === insertedEvent.source_event_id)
        ? [...currentEvents, insertedEvent]
        : currentEvents;

    if (insertedEvent && !data?.idempotent_replay) {
      broadcastMelonLiveEvent({ classId, academicYear, event: insertedEvent });
    }

    return {
      confirmedByServer: true,
      idempotentReplay: Boolean(data?.idempotent_replay),
      harvestedQty: Number(data?.harvested_qty) || 0,
      pointsAwarded: Number(data?.points_awarded) || 0,
      event: insertedEvent,
      events: nextEvents,
    };
  }

  const ledger = createMelonLedgerState(currentEvents, currentSessions);
  const res = applyLedgerHarvestEvent(ledger, {
    studentId,
    classId,
    academicYear,
    sessionCode,
    sessionDate,
    quantity,
    sourceEventId,
    reason,
    recordedBy,
    actorRole,
    isAssignedTeacher,
    sessionAttendanceOverride,
  });

  writeLocalJson(getLocalLedgerKey(classId, academicYear), ledger.events);
  if (res.event && !res.idempotentReplay) {
    broadcastMelonLiveEvent({ classId, academicYear, event: res.event });
  }

  return {
    confirmedByServer: false,
    idempotentReplay: res.idempotentReplay,
    harvestedQty: res.harvestedQty,
    pointsAwarded: res.pointsAwarded,
    event: res.event,
    events: ledger.events,
  };
}

export async function recordMelonAttendance({
  mode,
  currentEvents,
  currentSessions = [],
  classId,
  studentId,
  academicYear,
  sessionCode,
  sessionDate,
  attendanceStatus,
  sourceEventId = createIdempotencyKey('att'),
  recordedBy = 'teacher',
  actorRole = 'teacher',
  isAssignedTeacher = true,
  sessionAttendanceOverride,
}) {
  const ledger = createMelonLedgerState(currentEvents, currentSessions);
  const res = applyLedgerAttendanceEvent(ledger, {
    studentId,
    classId,
    academicYear,
    sessionCode,
    sessionDate,
    attendanceStatus,
    sourceEventId,
    recordedBy,
    actorRole,
    isAssignedTeacher,
    sessionAttendanceOverride,
  });

  if (mode === 'supabase_server' && isValidUuid(classId) && isValidUuid(studentId)) {
    const { data, error } = await supabase.rpc('melon_record_attendance', {
      p_class_id: classId,
      p_student_id: studentId,
      p_academic_year: academicYear,
      p_session_code: sessionCode,
      p_session_date: sessionDate,
      p_attendance_status: res.event.attendance_status,
      p_source_event_id: sourceEventId,
    });

    if (error) {
      const err = new Error(error.message || 'Không thể lưu trạng thái điểm danh lên Supabase.');
      err.sourceEventId = sourceEventId;
      err.retryable = true;
      throw err;
    }

    const insertedEvent = data?.event || res.event;
    broadcastMelonLiveEvent({ classId, academicYear, event: insertedEvent });
    return { confirmedByServer: true, event: insertedEvent, events: [...currentEvents, insertedEvent] };
  }

  writeLocalJson(getLocalLedgerKey(classId, academicYear), ledger.events);
  broadcastMelonLiveEvent({ classId, academicYear, event: res.event });
  return { confirmedByServer: false, event: res.event, events: ledger.events };
}

export function getUndoPreview(currentEvents, targetEventId) {
  const ledger = createMelonLedgerState(currentEvents);
  return previewUndoImpact(ledger, targetEventId);
}

export async function undoMelonEventAction({
  mode,
  currentEvents,
  currentSessions = [],
  classId,
  academicYear,
  targetEventId,
  confirmPointImpact = false,
  reason = 'Hoàn tác thao tác',
  sourceEventId = createIdempotencyKey('undo'),
  recordedBy = 'teacher',
  actorRole = 'teacher',
  isAssignedTeacher = true,
}) {
  if (mode === 'supabase_server' && isValidUuid(classId) && isValidUuid(targetEventId)) {
    const { data, error } = await supabase.rpc('melon_undo_event', {
      p_event_id: targetEventId,
      p_source_event_id: sourceEventId,
      p_confirm_point_impact: Boolean(confirmPointImpact),
      p_reason: reason,
    });

    if (error) {
      const err = new Error(error.message || 'Không thể hoàn tác giao dịch trên máy chủ.');
      err.sourceEventId = sourceEventId;
      err.retryable = true;
      throw err;
    }

    if (data?.requires_confirmation) {
      return {
        confirmedByServer: true,
        requiresConfirmation: true,
        impact: {
          affectsPoints: true,
          cropsToVoid: Number(data.crops_to_void) || 0,
          pointsToDeduct: Number(data.points_to_deduct) || 0,
          targetEvent: data.target_event,
        },
        events: currentEvents,
      };
    }

    const undoEv = data?.event;
    if (undoEv) broadcastMelonLiveEvent({ classId, academicYear, event: undoEv });
    return {
      confirmedByServer: true,
      requiresConfirmation: false,
      pointsDeducted: Number(data?.points_deducted) || 0,
      cropsVoided: Number(data?.crops_voided) || 0,
      event: undoEv,
      events: undoEv ? [...currentEvents, undoEv] : currentEvents,
    };
  }

  const ledger = createMelonLedgerState(currentEvents, currentSessions);
  const res = applyLedgerUndoEvent(ledger, {
    targetEventId,
    confirmPointImpact,
    reason,
    sourceEventId,
    recordedBy,
    actorRole,
    isAssignedTeacher,
  });

  if (res.requiresConfirmation) {
    return { confirmedByServer: false, requiresConfirmation: true, impact: res.impact, events: currentEvents };
  }

  writeLocalJson(getLocalLedgerKey(classId, academicYear), ledger.events);
  broadcastMelonLiveEvent({ classId, academicYear, event: res.event });
  return {
    confirmedByServer: false,
    requiresConfirmation: false,
    pointsDeducted: res.impact.pointsToDeduct,
    cropsVoided: res.impact.cropsToVoid,
    event: res.event,
    events: ledger.events,
  };
}

export async function closeMelonSessionAction({
  mode,
  currentSessions = [],
  currentAuditLogs = [],
  classId,
  academicYear,
  sessionCode,
  sessionDate,
  sessionSlot = 'S1',
  label = 'Buổi chính',
  teacherNote = '',
  summarySnapshot = {},
  recordedBy = 'teacher',
  actorRole = 'teacher',
  isAssignedTeacher = true,
}) {
  if (mode === 'supabase_server' && isValidUuid(classId)) {
    const { data, error } = await supabase.rpc('melon_close_session', {
      p_class_id: classId,
      p_academic_year: academicYear,
      p_session_code: sessionCode,
      p_session_date: sessionDate,
      p_session_slot: sessionSlot,
      p_session_label: label,
      p_teacher_note: teacherNote || null,
      p_summary_snapshot: summarySnapshot,
    });
    if (error) throw new Error(error.message || 'Không thể chốt buổi học trên Supabase.');
    const updatedSession = data?.session;
    const nextSessions = currentSessions.some((s) => s.session_code === sessionCode)
      ? currentSessions.map((s) => (s.session_code === sessionCode ? updatedSession : s))
      : [...currentSessions, updatedSession];
    return { confirmedByServer: true, session: updatedSession, sessions: nextSessions, auditLogs: currentAuditLogs };
  }

  const ledger = createMelonLedgerState([], currentSessions);
  const res = closeLedgerSession(ledger, {
    sessionCode,
    sessionDate,
    sessionSlot,
    label,
    teacherNote,
    summarySnapshot,
    recordedBy,
    actorRole,
    isAssignedTeacher,
  });
  const nextAudit = [res.audit, ...currentAuditLogs];
  writeLocalJson(getLocalSessionsKey(classId, academicYear), ledger.sessions);
  writeLocalJson(getLocalAuditKey(classId, academicYear), nextAudit);
  return { confirmedByServer: false, session: res.session, sessions: ledger.sessions, auditLogs: nextAudit };
}

export async function reopenMelonSessionAction({
  mode,
  currentSessions = [],
  currentAuditLogs = [],
  classId,
  academicYear,
  sessionCode,
  reason = '',
  recordedBy = 'teacher',
  actorRole = 'teacher',
  isAssignedTeacher = true,
}) {
  if (mode === 'supabase_server' && isValidUuid(classId)) {
    const { data, error } = await supabase.rpc('melon_reopen_session', {
      p_class_id: classId,
      p_academic_year: academicYear,
      p_session_code: sessionCode,
      p_reason: reason,
    });
    if (error) throw new Error(error.message || 'Không thể mở lại buổi học trên Supabase.');
    const updatedSession = data?.session;
    const nextSessions = currentSessions.map((s) => (s.session_code === sessionCode ? updatedSession : s));
    return { confirmedByServer: true, session: updatedSession, sessions: nextSessions, auditLogs: currentAuditLogs };
  }

  const ledger = createMelonLedgerState([], currentSessions);
  const res = reopenLedgerSession(ledger, {
    sessionCode,
    reason,
    recordedBy,
    actorRole,
    isAssignedTeacher,
  });
  const nextAudit = [res.audit, ...currentAuditLogs];
  writeLocalJson(getLocalSessionsKey(classId, academicYear), ledger.sessions);
  writeLocalJson(getLocalAuditKey(classId, academicYear), nextAudit);
  return { confirmedByServer: false, session: res.session, sessions: ledger.sessions, auditLogs: nextAudit };
}

export async function saveMelonTeacherNote({
  mode,
  currentNotesMap = {},
  classId,
  studentId,
  academicYear,
  note,
  recordedBy = 'teacher',
}) {
  const cleanNote = String(note || '').trim();
  if (!cleanNote) throw new Error('Vui lòng nhập nội dung nhận xét.');

  const sid = String(studentId);
  if (mode === 'supabase_server' && isValidUuid(classId) && isValidUuid(studentId)) {
    const { data, error } = await supabase
      .from('melon_teacher_notes')
      .insert({
        class_id: classId,
        student_id: studentId,
        academic_year: academicYear,
        note: cleanNote,
      })
      .select()
      .single();

    if (error) throw new Error(error.message || 'Không thể lưu nhận xét giáo viên lên Supabase.');
    const nextMap = { ...currentNotesMap, [sid]: [data, ...(currentNotesMap[sid] || [])] };
    return { confirmedByServer: true, noteRecord: data, teacherNotesMap: nextMap };
  }

  const localRecord = {
    id: createIdempotencyKey('note'),
    class_id: classId,
    student_id: sid,
    academic_year: academicYear,
    note: cleanNote,
    recorded_by: recordedBy,
    created_at: new Date().toISOString(),
  };
  const nextMap = { ...currentNotesMap, [sid]: [localRecord, ...(currentNotesMap[sid] || [])] };
  writeLocalJson(getLocalNotesKey(classId, academicYear), nextMap);
  return { confirmedByServer: false, noteRecord: localRecord, teacherNotesMap: nextMap };
}
