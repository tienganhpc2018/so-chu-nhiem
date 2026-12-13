// Lớp lưu trữ & đồng bộ cho Vườn Dưa Tri Thức MR HAI
// - Ưu tiên giao dịch trên Supabase RPC (migration 004) khi lớp có UUID thật + bảng đã khởi tạo
// - Báo lỗi rõ khi mất mạng & giữ nguyên source_event_id để thử lại không ghi trùng
// - Không bao giờ báo "Đã lưu lên máy chủ" khi server chưa xác nhận!
// - Hỗ trợ chế độ xem thử cục bộ minh bạch khi chưa chạy SQL migration 004

import { supabase } from '../../../lib/supabase';
import {
  applyLedgerAttendanceEvent,
  applyLedgerHarvestEvent,
  applyLedgerUndoEvent,
  applyLedgerWaterEvent,
  createIdempotencyKey,
  createMelonLedgerState,
  mapAttendanceStatus,
  previewUndoImpact,
} from './melonLedgerEngine.js';
import { DEFAULT_SESSION_SLOTS } from '../config/melonConfig.js';
import { buildSessionCode } from '../utils/melonCalendar.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(val) {
  return UUID_REGEX.test(String(val || ''));
}

function getLocalLedgerKey(classId, academicYear) {
  return `mrhai_melon_garden_ledger_v1_${classId}_${academicYear}`;
}

function getLocalSessionsKey(classId, academicYear) {
  return `mrhai_melon_garden_sessions_v1_${classId}_${academicYear}`;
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

/**
 * Tải danh sách sự kiện & buổi học của lớp theo năm học.
 * Tự kiểm tra xem bảng melon_events đã có trên Supabase hay chưa để báo đúng trạng thái đồng bộ.
 */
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

  // Tải điểm danh ngày hiện tại từ bảng attendance chung của LMS (nếu có)
  const attendanceMapByDate = {};

  if (!isValidUuid(classId)) {
    return {
      mode: 'local_preview',
      modeReason: 'Lớp hiện tại đang dùng mã cục bộ (chưa có UUID Supabase).',
      events: localEvents,
      sessions: localSessions.length > 0 ? localSessions : defaultSessions,
      attendanceMapByDate,
    };
  }

  try {
    const [eventsRes, sessionsRes, attendanceRes] = await Promise.all([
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
    ]);

    if (!attendanceRes.error && Array.isArray(attendanceRes.data)) {
      for (const row of attendanceRes.data) {
        if (!attendanceMapByDate[row.date]) attendanceMapByDate[row.date] = {};
        attendanceMapByDate[row.date][String(row.student_id)] = mapAttendanceStatus(row.status);
      }
    }

    if (eventsRes.error) {
      const code = eventsRes.error.code || '';
      const isMissingTable = code === '42P01' || code === 'PGRST205' || /melon_events/i.test(eventsRes.error.message || '');
      if (isMissingTable) {
        return {
          mode: 'local_preview',
          modeReason: 'Chưa chạy migration 004 trên Supabase — đang lưu sổ cái xem thử cục bộ trên máy này.',
          events: localEvents,
          sessions: localSessions.length > 0 ? localSessions : defaultSessions,
          attendanceMapByDate,
        };
      }
      throw eventsRes.error;
    }

    return {
      mode: 'supabase_server',
      modeReason: 'Đã kết nối giao dịch trực tiếp với Supabase (RLS + khóa hồ sơ).',
      events: Array.isArray(eventsRes.data) ? eventsRes.data : [],
      sessions: Array.isArray(sessionsRes.data) && sessionsRes.data.length > 0 ? sessionsRes.data : defaultSessions,
      attendanceMapByDate,
    };
  } catch (err) {
    return {
      mode: 'offline_error',
      modeReason: `Không thể kết nối máy chủ Supabase (${err?.message || 'Mất mạng'}). Dữ liệu tạm thời hiển thị từ bản lưu gần nhất.`,
      error: err?.message || 'Lỗi kết nối mạng',
      events: localEvents,
      sessions: localSessions.length > 0 ? localSessions : defaultSessions,
      attendanceMapByDate,
    };
  }
}

/**
 * Lưu thêm một buổi học mới trong ngày (hỗ trợ nhiều buổi trong cùng 1 ngày)
 */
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

    if (error) {
      throw new Error(error.message || 'Không thể tạo buổi học trên Supabase.');
    }
    return data || newSession;
  }

  const existing = readLocalJson(getLocalSessionsKey(classId, academicYear), []);
  if (!existing.some((s) => s.session_code === sessionCode)) {
    writeLocalJson(getLocalSessionsKey(classId, academicYear), [...existing, newSession]);
  }
  return newSession;
}

/**
 * Ghi nhận hoạt động tưới nước (chống trùng theo sourceEventId)
 */
export async function recordMelonActivity({
  mode,
  currentEvents,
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

    return {
      confirmedByServer: true,
      idempotentReplay: Boolean(data?.idempotent_replay),
      event: insertedEvent,
      events: nextEvents,
    };
  }

  // Bản xem thử cục bộ chạy đúng lõi ledger engine
  const ledger = createMelonLedgerState(currentEvents);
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
  });

  writeLocalJson(getLocalLedgerKey(classId, academicYear), ledger.events);
  return {
    confirmedByServer: false,
    idempotentReplay: res.idempotentReplay,
    event: res.event,
    events: ledger.events,
  };
}

/**
 * Thu hoạch 1 quả hoặc tất cả quả chín (giao dịch nguyên tử, khóa hồ sơ, mỗi mã vụ thưởng 1 lần)
 */
export async function harvestMelonAction({
  mode,
  currentEvents,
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

    return {
      confirmedByServer: true,
      idempotentReplay: Boolean(data?.idempotent_replay),
      harvestedQty: Number(data?.harvested_qty) || 0,
      pointsAwarded: Number(data?.points_awarded) || 0,
      event: insertedEvent,
      events: nextEvents,
    };
  }

  const ledger = createMelonLedgerState(currentEvents);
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
  return {
    confirmedByServer: false,
    idempotentReplay: res.idempotentReplay,
    harvestedQty: res.harvestedQty,
    pointsAwarded: res.pointsAwarded,
    event: res.event,
    events: ledger.events,
  };
}

/**
 * Cập nhật điểm danh cho 1 buổi học
 */
export async function recordMelonAttendance({
  mode,
  currentEvents,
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
  // Kiểm tra điều kiện nghiệp vụ trước (không cho đổi sang Vắng khi buổi đã ghi hoạt động)
  const ledger = createMelonLedgerState(currentEvents);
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
    const { data, error } = await supabase
      .from('melon_events')
      .insert({
        class_id: classId,
        student_id: studentId,
        academic_year: academicYear,
        session_code: sessionCode,
        session_date: sessionDate,
        event_type: 'attendance',
        activity_code: 'attendance',
        label: res.event.label,
        drops_delta: 0,
        harvest_delta: 0,
        points_delta: 0,
        attendance_status: res.event.attendance_status,
        source: 'attendance_sync',
        source_event_id: sourceEventId,
      })
      .select()
      .single();

    if (error) {
      const err = new Error(error.message || 'Không thể lưu trạng thái điểm danh lên Supabase.');
      err.sourceEventId = sourceEventId;
      err.retryable = true;
      throw err;
    }

    return {
      confirmedByServer: true,
      event: data,
      events: [...currentEvents, data],
    };
  }

  writeLocalJson(getLocalLedgerKey(classId, academicYear), ledger.events);
  return {
    confirmedByServer: false,
    event: res.event,
    events: ledger.events,
  };
}

/**
 * Xem trước & thực thi hoàn tác bằng giao dịch đảo
 */
export function getUndoPreview(currentEvents, targetEventId) {
  const ledger = createMelonLedgerState(currentEvents);
  return previewUndoImpact(ledger, targetEventId);
}

export async function undoMelonEventAction({
  mode,
  currentEvents,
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
    const nextEvents = undoEv ? [...currentEvents, undoEv] : currentEvents;
    return {
      confirmedByServer: true,
      requiresConfirmation: false,
      pointsDeducted: Number(data?.points_deducted) || 0,
      cropsVoided: Number(data?.crops_voided) || 0,
      event: undoEv,
      events: nextEvents,
    };
  }

  const ledger = createMelonLedgerState(currentEvents);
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
    return {
      confirmedByServer: false,
      requiresConfirmation: true,
      impact: res.impact,
      events: currentEvents,
    };
  }

  writeLocalJson(getLocalLedgerKey(classId, academicYear), ledger.events);
  return {
    confirmedByServer: false,
    requiresConfirmation: false,
    pointsDeducted: res.impact.pointsToDeduct,
    cropsVoided: res.impact.cropsToVoid,
    event: res.event,
    events: ledger.events,
  };
}
