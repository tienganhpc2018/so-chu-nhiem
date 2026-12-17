// Lõi tính toán sổ cái Vườn Dưa Tri Thức MR HAI (V2.0 — Pure, Deterministic, Không phụ thuộc DOM)
// Mọi chỉ số (tổng giọt, quả đã hái, quả chờ, giọt dư vụ mới, điểm thi đua, giai đoạn 1..10) tính từ sổ sự kiện!

import {
  DROPS_PER_MELON,
  POINTS_PER_MELON,
  getGrowthStageInfo,
  getMelonArtIndex,
} from '../config/melonConfig.js';
import { isPastDateVN } from '../utils/melonCalendar.js';

/**
 * Chuẩn hóa danh sách học sinh thật từ LMS và tự động tạo nhãn tên phân biệt được
 * kể cả khi lớp có nhiều học sinh trùng tên chính hoặc trùng cả họ tên.
 */
export function normalizeMelonStudents(rawStudents = []) {
  if (!Array.isArray(rawStudents) || rawStudents.length === 0) return [];

  const cleaned = rawStudents.map((st, idx) => {
    const id = String(st?.id ?? st?.student_id ?? `student-${idx + 1}`);
    const fullName = String(
      st?.full_name || st?.name || st?.student_name || st?.displayName || st?.code || `Học sinh ${idx + 1}`
    ).trim();
    const parts = fullName.split(/\s+/).filter(Boolean);
    const givenName = parts[parts.length - 1] || fullName;
    const middleAndGiven = parts.length >= 2 ? parts.slice(-2).join(' ') : fullName;

    return {
      id,
      code: String(st?.code || `HS${String(idx + 1).padStart(2, '0')}`),
      fullName,
      givenName,
      middleAndGiven,
      teamGroup: Number(st?.team_group || st?.teamGroup || (idx % 4) + 1),
      avatar: st?.avatar || st?.avatar_url || null,
      rawStatus: st?.status || null,
      orderIndex: idx + 1,
    };
  });

  const givenCount = new Map();
  const midGivenCount = new Map();
  const fullNameCount = new Map();

  for (const st of cleaned) {
    const gKey = st.givenName.toLowerCase();
    const mKey = st.middleAndGiven.toLowerCase();
    const fKey = st.fullName.toLowerCase();
    givenCount.set(gKey, (givenCount.get(gKey) || 0) + 1);
    midGivenCount.set(mKey, (midGivenCount.get(mKey) || 0) + 1);
    fullNameCount.set(fKey, (fullNameCount.get(fKey) || 0) + 1);
  }

  const seenFullName = new Map();

  return cleaned.map((st) => {
    const mKey = st.middleAndGiven.toLowerCase();
    const fKey = st.fullName.toLowerCase();

    let displayName = st.middleAndGiven;
    if ((fullNameCount.get(fKey) || 0) > 1) {
      const dupIndex = (seenFullName.get(fKey) || 0) + 1;
      seenFullName.set(fKey, dupIndex);
      displayName = `${st.fullName} (${st.code || `#${dupIndex}`})`;
    } else if ((midGivenCount.get(mKey) || 0) > 1) {
      const surname = st.fullName.split(/\s+/)[0] || '';
      displayName = `${surname} ${st.middleAndGiven}`.trim();
    }

    return {
      ...st,
      displayName,
    };
  });
}

export function mapAttendanceStatus(rawStatus) {
  if (!rawStatus) return 'unmarked';
  const normalized = String(rawStatus).toLowerCase();
  if (normalized === 'absent' || normalized === 'absent_perm' || normalized === 'absent_noperm' || normalized === 'v') {
    return 'absent';
  }
  if (normalized === 'present' || normalized === 'late' || normalized === 'co_mat') {
    return 'present';
  }
  return 'unmarked';
}

export function createIdempotencyKey(prefix = 'mln') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Tạo mã chống trùng xác định cho kết quả xác minh từ Game Center
 * theo: Loại game · Mã phiên · Mã lượt · Mã câu hỏi/lần trả lời · Mã học sinh
 */
export function buildVerifiedGameSourceEventId({
  gameType,
  sessionId = 'default',
  roundId = 'r1',
  questionOrAttemptId = 'q1',
  studentId,
}) {
  const clean = (v) => String(v ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `game_${clean(gameType)}__s_${clean(sessionId)}__r_${clean(roundId)}__q_${clean(questionOrAttemptId)}__u_${clean(studentId)}`;
}

export function computeStudentMelonState(
  student,
  allEvents = [],
  activeSessionCode = '',
  sessionAttendanceOverride = undefined
) {
  const sid = String(student.id);
  const studentEvents = allEvents.filter((ev) => String(ev.student_id) === sid);

  const reversedIds = new Set();
  for (const ev of studentEvents) {
    if (ev.event_type === 'undo' && ev.reversed_event_id) {
      reversedIds.add(String(ev.reversed_event_id));
    }
  }

  let totalDrops = 0;
  let harvested = 0;
  let points = 0;
  let sessionDrops = 0;
  let sessionHarvested = 0;
  let latestSessionAttendance = null;

  for (const ev of studentEvents) {
    const dDelta = Number(ev.drops_delta) || 0;
    const hDelta = Number(ev.harvest_delta) || 0;
    const pDelta = Number(ev.points_delta) || 0;

    totalDrops += dDelta;
    harvested += hDelta;
    points += pDelta;

    if (activeSessionCode && ev.session_code === activeSessionCode) {
      sessionDrops += dDelta;
      sessionHarvested += hDelta;
      if (ev.event_type === 'attendance' && ev.attendance_status && !reversedIds.has(String(ev.id))) {
        latestSessionAttendance = ev.attendance_status;
      }
    }
  }

  totalDrops = Math.max(0, totalDrops);
  harvested = Math.max(0, harvested);
  points = Math.max(0, points);
  sessionDrops = Math.max(0, sessionDrops);
  sessionHarvested = Math.max(0, sessionHarvested);

  const totalEarnedMelons = Math.floor(totalDrops / DROPS_PER_MELON);
  const pending = Math.max(0, totalEarnedMelons - harvested);
  const remainder = totalDrops % DROPS_PER_MELON;
  const stageInfo = getGrowthStageInfo(remainder, pending);
  const artIndex = getMelonArtIndex(remainder, pending);

  const attendanceStatus =
    latestSessionAttendance ||
    (sessionAttendanceOverride !== undefined ? mapAttendanceStatus(sessionAttendanceOverride) : 'unmarked');

  const isAbsent = attendanceStatus === 'absent';
  const hasSessionActivity = sessionDrops > 0 || sessionHarvested > 0;

  return {
    studentId: sid,
    totalDrops,
    harvested,
    pending,
    remainder,
    dropsNeededToRipe: pending > 0 ? 0 : DROPS_PER_MELON - remainder,
    points,
    sessionDrops,
    sessionHarvested,
    attendanceStatus,
    isAbsent,
    isPresent: attendanceStatus === 'present',
    isUnmarked: attendanceStatus === 'unmarked',
    hasSessionActivity,
    canSwitchToAbsent: !hasSessionActivity,
    artIndex,
    stageNumber: stageInfo.stageNumber,
    stageName: stageInfo.name,
    isFlowering: stageInfo.isFlowering,
    displayDrops: pending > 0 ? DROPS_PER_MELON : remainder,
    progressPercent: pending > 0 ? 100 : Math.round((remainder / DROPS_PER_MELON) * 100),
    nextCropPercent: Math.round((remainder / DROPS_PER_MELON) * 100),
    reversedIds,
    events: studentEvents,
  };
}

export function computeStudentDaySummary(studentId, allEvents = [], dateStr, fallbackAttendance = 'unmarked') {
  const sid = String(studentId);
  const dayEvents = allEvents.filter((ev) => String(ev.student_id) === sid && ev.session_date === dateStr);
  const reversedIds = new Set(
    dayEvents
      .filter((ev) => ev.event_type === 'undo' && ev.reversed_event_id)
      .map((ev) => String(ev.reversed_event_id))
  );

  let dayDrops = 0;
  let latestAttendance = null;

  for (const ev of dayEvents) {
    dayDrops += Number(ev.drops_delta) || 0;
    if (ev.event_type === 'attendance' && ev.attendance_status && !reversedIds.has(String(ev.id))) {
      latestAttendance = ev.attendance_status;
    }
  }

  dayDrops = Math.max(0, dayDrops);
  let attendanceStatus = latestAttendance || mapAttendanceStatus(fallbackAttendance);
  if (attendanceStatus === 'unmarked' && dayDrops > 0) {
    attendanceStatus = 'present';
  }

  return {
    attendanceStatus,
    dayDrops,
  };
}

export function computeStudentSessionSummary(studentId, allEvents = [], sessionCode, fallbackAttendance = 'unmarked') {
  const sid = String(studentId);
  const sEvents = allEvents.filter((ev) => String(ev.student_id) === sid && ev.session_code === sessionCode);
  const reversedIds = new Set(
    sEvents
      .filter((ev) => ev.event_type === 'undo' && ev.reversed_event_id)
      .map((ev) => String(ev.reversed_event_id))
  );

  let sessionDrops = 0;
  let latestAttendance = null;

  for (const ev of sEvents) {
    sessionDrops += Number(ev.drops_delta) || 0;
    if (ev.event_type === 'attendance' && ev.attendance_status && !reversedIds.has(String(ev.id))) {
      latestAttendance = ev.attendance_status;
    }
  }

  sessionDrops = Math.max(0, sessionDrops);
  let attendanceStatus = latestAttendance || mapAttendanceStatus(fallbackAttendance);
  if (attendanceStatus === 'unmarked' && sessionDrops > 0) {
    attendanceStatus = 'present';
  }

  return { attendanceStatus, sessionDrops };
}

/**
 * Tổng hợp đầy đủ 10 chỉ số của 1 buổi học (phục vụ màn hình Chốt buổi học)
 */
export function computeSessionSummary(students = [], allEvents = [], sessionCode = '', attendanceMapForDate = {}) {
  const sessionEvents = allEvents.filter((ev) => ev.session_code === sessionCode);
  const reversedIds = new Set(
    sessionEvents
      .filter((ev) => ev.event_type === 'undo' && ev.reversed_event_id)
      .map((ev) => String(ev.reversed_event_id))
  );

  let presentCount = 0;
  let absentCount = 0;
  let recordedStudentCount = 0;
  let unrecordedStudentCount = 0;
  let totalSessionDrops = 0;
  let totalPendingMelons = 0;
  let sessionHarvestedMelons = 0;
  let sessionPointsAwarded = 0;

  for (const st of students) {
    const fallback = attendanceMapForDate[String(st.id)] ?? st.rawStatus;
    const stState = computeStudentMelonState(st, allEvents, sessionCode, fallback);
    if (stState.isAbsent) absentCount += 1;
    else if (stState.isPresent || stState.sessionDrops > 0) presentCount += 1;

    if (!stState.isAbsent) {
      if (stState.sessionDrops > 0) recordedStudentCount += 1;
      else unrecordedStudentCount += 1;
    }

    totalSessionDrops += stState.sessionDrops;
    totalPendingMelons += stState.pending;
    sessionHarvestedMelons += stState.sessionHarvested;
  }

  let totalActivityCount = 0;
  for (const ev of sessionEvents) {
    if (ev.event_type === 'water' && !reversedIds.has(String(ev.id))) {
      totalActivityCount += 1;
    }
    sessionPointsAwarded += Number(ev.points_delta) || 0;
  }

  return {
    totalStudents: students.length,
    presentCount,
    absentCount,
    recordedStudentCount,
    unrecordedStudentCount,
    totalSessionDrops,
    totalActivityCount,
    totalPendingMelons,
    sessionHarvestedMelons,
    sessionPointsAwarded: Math.max(0, sessionPointsAwarded),
  };
}

/**
 * Thống kê chi tiết cho Hồ sơ thi đua cá nhân (tính 100% từ dữ liệu sự kiện thật)
 */
export function computeStudentDetailedProfile(student, allEvents = [], sessions = [], attendanceMapByDate = {}) {
  const sid = String(student.id);
  const base = computeStudentMelonState(student, allEvents, '');
  const activeWaterEvents = base.events.filter(
    (ev) => ev.event_type === 'water' && !base.reversedIds.has(String(ev.id))
  );
  const harvestEvents = base.events.filter(
    (ev) => ev.event_type === 'harvest' || (ev.event_type === 'undo' && (Number(ev.harvest_delta) || 0) !== 0)
  );

  // Đếm từng loại hoạt động
  let speakCount = 0;
  let correctCount = 0;
  let selfFixCount = 0;
  let presentCountAct = 0;
  let speakingCount = 0;
  let homeworkCount = 0;

  const activeSessionCodes = new Set();
  for (const ev of activeWaterEvents) {
    activeSessionCodes.add(ev.session_code);
    const code = String(ev.activity_code || '');
    if (code === 'speak') speakCount += 1;
    else if (code === 'correct' || code === 'hard_question') correctCount += 1;
    else if (code === 'self_fix') selfFixCount += 1;
    else if (code === 'present') presentCountAct += 1;
    else if (code === 'speaking') speakingCount += 1;
    else if (code === 'homework') homeworkCount += 1;
  }

  // Đếm số buổi có mặt thực tế dựa trên danh sách buổi đã có
  const allSessionCodes = new Set(sessions.map((s) => s.session_code));
  base.events.forEach((ev) => {
    if (ev.session_code) allSessionCodes.add(ev.session_code);
  });

  let presentSessionCount = 0;
  for (const code of allSessionCodes) {
    const dateStr = String(code).split('__')[0] || '';
    const fallback = attendanceMapByDate[dateStr]?.[sid] || 'unmarked';
    const sum = computeStudentSessionSummary(sid, allEvents, code, fallback);
    if (sum.attendanceStatus === 'present') {
      presentSessionCount += 1;
    }
  }

  // Biểu đồ tiến bộ theo ngày học (lũy kế giọt & giọt từng ngày — hoàn toàn từ dữ liệu thật)
  const dropsByDate = new Map();
  for (const ev of base.events) {
    if (!ev.session_date) continue;
    const d = Number(ev.drops_delta) || 0;
    if (d === 0) continue;
    dropsByDate.set(ev.session_date, (dropsByDate.get(ev.session_date) || 0) + d);
  }
  const sortedDates = Array.from(dropsByDate.keys()).sort();
  let runningTotal = 0;
  const progressChart = sortedDates.map((dateStr) => {
    const dayDrops = Math.max(0, dropsByDate.get(dateStr) || 0);
    runningTotal += dayDrops;
    return {
      dateStr,
      dayDrops,
      cumulativeDrops: runningTotal,
    };
  });

  return {
    ...base,
    presentSessionCount,
    activeSessionCount: activeSessionCodes.size,
    speakCount,
    correctCount,
    selfFixCount,
    presentActivityCount: presentCountAct,
    speakingCount,
    homeworkCount,
    waterEvents: activeWaterEvents,
    harvestEvents,
    progressChart,
  };
}

/**
 * Khởi tạo trạng thái sổ cái bộ nhớ (hỗ trợ khóa buổi đã chốt `is_closed` và theo dõi từng quả `crops`
 * theo `harvest_event_id` + `voided_by_event_id` — khớp 100% logic SQL V2.2 chống âm điểm khi đảo liên tiếp!)
 */
export function createMelonLedgerState(initialEvents = [], initialSessions = []) {
  const events = Array.isArray(initialEvents) ? [...initialEvents] : [];
  const sessions = Array.isArray(initialSessions) ? initialSessions.map((s) => ({ ...s })) : [];
  const sessionAuditLogs = [];
  const sourceIds = new Set(events.map((e) => e.source_event_id).filter(Boolean));
  const reversedIds = new Set(events.map((e) => e.reversed_event_id).filter(Boolean));
  const crops = []; // { id, student_id, academic_year, crop_number, harvest_event_id, voided_by_event_id }
  const cropKeys = new Set();

  for (const ev of events) {
    if (ev.event_type === 'harvest' && (Number(ev.harvest_delta) || 0) > 0) {
      const k = `${ev.student_id}:${ev.academic_year}`;
      const activeForStudent = crops.filter(
        (c) => c.student_id === String(ev.student_id) && c.academic_year === ev.academic_year && !c.voided_by_event_id
      );
      const maxNum = activeForStudent.reduce((m, c) => Math.max(m, c.crop_number), 0);
      for (let i = 1; i <= ev.harvest_delta; i += 1) {
        const cropNumber = maxNum + i;
        crops.push({
          id: `${ev.id}_c${cropNumber}`,
          student_id: String(ev.student_id),
          academic_year: ev.academic_year,
          crop_number: cropNumber,
          harvest_event_id: String(ev.id),
          voided_by_event_id: null,
        });
        cropKeys.add(`${k}:${cropNumber}`);
      }
    } else if (ev.event_type === 'undo' && (Number(ev.harvest_delta) || 0) < 0) {
      const k = `${ev.student_id}:${ev.academic_year}`;
      const voidQty = Math.abs(ev.harvest_delta);
      const targetEv = events.find((x) => String(x.id) === String(ev.reversed_event_id));
      let candidates = crops
        .filter(
          (c) =>
            c.student_id === String(ev.student_id) &&
            c.academic_year === ev.academic_year &&
            !c.voided_by_event_id &&
            (targetEv?.event_type === 'harvest' ? c.harvest_event_id === String(targetEv.id) : true)
        )
        .sort((a, b) => b.crop_number - a.crop_number)
        .slice(0, voidQty);
      for (const c of candidates) {
        c.voided_by_event_id = String(ev.id);
        cropKeys.delete(`${k}:${c.crop_number}`);
      }
    }
  }

  return {
    events,
    sessions,
    sessionAuditLogs,
    sourceIds,
    reversedIds,
    crops,
    cropKeys,
    lockedStudents: new Set(),
  };
}

export function isSessionClosedInLedger(ledger, sessionCode) {
  if (!ledger || !Array.isArray(ledger.sessions)) return false;
  const found = ledger.sessions.find((s) => s.session_code === sessionCode);
  return Boolean(found?.is_closed);
}

export function assertCanWriteMelon({ actorRole = 'teacher', isAssignedTeacher = true }) {
  const role = String(actorRole || '').toLowerCase();
  if (role === 'student') {
    throw new Error('Tài khoản học sinh chỉ có quyền xem cây dưa của mình, không được phép ghi nhận.');
  }
  if (role !== 'admin' && !isAssignedTeacher) {
    throw new Error('Chỉ giáo viên được phân công lớp này mới có quyền ghi nhận Vườn dưa.');
  }
}

export function assertSessionOpenInLedger(ledger, sessionCode) {
  if (isSessionClosedInLedger(ledger, sessionCode)) {
    throw new Error(`Buổi học (${sessionCode}) đã chốt sổ. Vui lòng mở lại buổi có lý do trước khi chỉnh sửa.`);
  }
}

export function closeLedgerSession(ledger, params) {
  const {
    sessionCode,
    sessionDate,
    sessionSlot = 'S1',
    label = 'Buổi chính',
    teacherNote = '',
    summarySnapshot = {},
    recordedBy = 'teacher',
    actorRole = 'teacher',
    isAssignedTeacher = true,
  } = params;

  assertCanWriteMelon({ actorRole, isAssignedTeacher });

  const nowIso = new Date().toISOString();
  let session = ledger.sessions.find((s) => s.session_code === sessionCode);
  if (!session) {
    session = {
      session_code: sessionCode,
      session_date: sessionDate,
      session_slot: sessionSlot,
      label,
      is_closed: true,
      closed_at: nowIso,
      closed_by: recordedBy,
      teacher_note: teacherNote || null,
    };
    ledger.sessions.push(session);
  } else {
    session.is_closed = true;
    session.closed_at = nowIso;
    session.closed_by = recordedBy;
    session.teacher_note = teacherNote || session.teacher_note || null;
  }

  const audit = {
    id: createIdempotencyKey('saudit'),
    session_code: sessionCode,
    action: 'close',
    reason: teacherNote || 'Chốt buổi học',
    summary_snapshot: summarySnapshot,
    actor_id: recordedBy,
    created_at: nowIso,
  };
  ledger.sessionAuditLogs.push(audit);

  return { ok: true, session, audit };
}

export function reopenLedgerSession(ledger, params) {
  const {
    sessionCode,
    reason = '',
    recordedBy = 'teacher',
    actorRole = 'teacher',
    isAssignedTeacher = true,
  } = params;

  assertCanWriteMelon({ actorRole, isAssignedTeacher });

  if (!String(reason || '').trim()) {
    throw new Error('Mở lại buổi học đã chốt bắt buộc phải nhập lý do.');
  }

  const session = ledger.sessions.find((s) => s.session_code === sessionCode);
  if (!session) {
    throw new Error(`Không tìm thấy buổi học (${sessionCode}) để mở lại.`);
  }

  const nowIso = new Date().toISOString();
  session.is_closed = false;
  session.reopened_at = nowIso;
  session.reopened_by = recordedBy;
  session.reopen_reason = String(reason).trim();

  const audit = {
    id: createIdempotencyKey('saudit'),
    session_code: sessionCode,
    action: 'reopen',
    reason: String(reason).trim(),
    summary_snapshot: {},
    actor_id: recordedBy,
    created_at: nowIso,
  };
  ledger.sessionAuditLogs.push(audit);

  return { ok: true, session, audit };
}

export function applyLedgerWaterEvent(ledger, params) {
  const {
    studentId,
    classId,
    academicYear,
    sessionCode,
    sessionDate,
    activityCode = 'speak',
    label = '+1 Phát biểu',
    dropsDelta = 1,
    source = 'manual',
    sourceEventId = createIdempotencyKey('water'),
    reason = '',
    recordedBy = 'teacher',
    actorRole = 'teacher',
    isAssignedTeacher = true,
    todayVN,
    sessionAttendanceOverride,
    verifiedLearningOutcome = true,
  } = params;

  assertCanWriteMelon({ actorRole, isAssignedTeacher });
  assertSessionOpenInLedger(ledger, sessionCode);

  if (
    source === 'random_call' ||
    ((source === 'game_verified' || source === 'assignment_verified') && !verifiedLearningOutcome)
  ) {
    throw new Error('Chỉ thưởng giọt nước cho kết quả học tập đã xác minh, không thưởng việc được gọi tên ngẫu nhiên.');
  }

  if (!Number.isInteger(dropsDelta) || dropsDelta <= 0) {
    throw new Error('Số giọt nước cộng phải là số nguyên dương.');
  }

  if (ledger.sourceIds.has(sourceEventId)) {
    const existing = ledger.events.find((e) => e.source_event_id === sourceEventId);
    return { ok: true, idempotentReplay: true, event: existing };
  }

  if (todayVN && isPastDateVN(sessionDate, todayVN) && !String(reason || '').trim()) {
    throw new Error(`Ghi bổ sung cho ngày cũ (${sessionDate}) bắt buộc phải nhập lý do.`);
  }

  const currentState = computeStudentMelonState(
    { id: studentId },
    ledger.events,
    sessionCode,
    sessionAttendanceOverride
  );

  if (currentState.isAbsent) {
    throw new Error('Học sinh đang được đánh dấu Vắng ở buổi này, không thể tưới nước.');
  }

  const event = {
    id: createIdempotencyKey('ev'),
    class_id: classId,
    student_id: String(studentId),
    academic_year: academicYear,
    session_code: sessionCode,
    session_date: sessionDate,
    event_type: 'water',
    activity_code: activityCode,
    label,
    drops_delta: dropsDelta,
    harvest_delta: 0,
    points_delta: 0,
    attendance_status: null,
    source,
    source_event_id: sourceEventId,
    reversed_event_id: null,
    reason: String(reason || '').trim() || null,
    recorded_by: recordedBy,
    created_at: new Date().toISOString(),
  };

  ledger.events.push(event);
  ledger.sourceIds.add(sourceEventId);

  return {
    ok: true,
    idempotentReplay: false,
    event,
    state: computeStudentMelonState({ id: studentId }, ledger.events, sessionCode, sessionAttendanceOverride),
  };
}

export function applyLedgerHarvestEvent(ledger, params) {
  const {
    studentId,
    classId,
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
  } = params;

  assertCanWriteMelon({ actorRole, isAssignedTeacher });
  assertSessionOpenInLedger(ledger, sessionCode);

  if (ledger.sourceIds.has(sourceEventId)) {
    const existing = ledger.events.find((e) => e.source_event_id === sourceEventId);
    return {
      ok: true,
      idempotentReplay: true,
      harvestedQty: existing?.harvest_delta || 0,
      pointsAwarded: existing?.points_delta || 0,
      event: existing,
    };
  }

  const lockKey = `${studentId}:${academicYear}`;
  if (ledger.lockedStudents.has(lockKey)) {
    throw new Error('Hồ sơ cây dưa đang được xử lý thu hoạch ở một yêu cầu khác, vui lòng thử lại.');
  }

  ledger.lockedStudents.add(lockKey);
  try {
    const currentState = computeStudentMelonState(
      { id: studentId },
      ledger.events,
      sessionCode,
      sessionAttendanceOverride
    );

    if (currentState.isAbsent) {
      throw new Error('Học sinh đang Vắng ở buổi này, không thể thu hoạch.');
    }

    if (currentState.pending <= 0) {
      throw new Error('Không còn quả dưa chín chờ thu hoạch.');
    }

    const harvestQty =
      quantity === null || quantity === undefined || quantity <= 0
        ? currentState.pending
        : Math.min(quantity, currentState.pending);

    const activeCrops = (ledger.crops || []).filter(
      (c) => c.student_id === String(studentId) && c.academic_year === academicYear && !c.voided_by_event_id
    );
    const startCrop = activeCrops.reduce((m, c) => Math.max(m, c.crop_number), 0);
    const newCropNumbers = [];
    const newCropKeys = [];
    for (let i = 1; i <= harvestQty; i += 1) {
      const cropNum = startCrop + i;
      const cropKey = `${studentId}:${academicYear}:${cropNum}`;
      if (ledger.cropKeys.has(cropKey)) {
        throw new Error(`Mã vụ #${cropNum} đã được thưởng điểm trước đó.`);
      }
      newCropNumbers.push(cropNum);
      newCropKeys.push(cropKey);
    }

    const pointsAwarded = harvestQty * POINTS_PER_MELON;
    const event = {
      id: createIdempotencyKey('ev'),
      class_id: classId,
      student_id: String(studentId),
      academic_year: academicYear,
      session_code: sessionCode,
      session_date: sessionDate,
      event_type: 'harvest',
      activity_code: 'harvest',
      label: `Thu hoạch ${harvestQty} quả (+${pointsAwarded} điểm thi đua)`,
      drops_delta: 0,
      harvest_delta: harvestQty,
      points_delta: pointsAwarded,
      attendance_status: null,
      source: 'manual',
      source_event_id: sourceEventId,
      reversed_event_id: null,
      reason,
      recorded_by: recordedBy,
      created_at: new Date().toISOString(),
    };

    newCropKeys.forEach((k) => ledger.cropKeys.add(k));
    newCropNumbers.forEach((cropNum) => {
      ledger.crops.push({
        id: `${event.id}_c${cropNum}`,
        student_id: String(studentId),
        academic_year: academicYear,
        crop_number: cropNum,
        harvest_event_id: String(event.id),
        voided_by_event_id: null,
      });
    });
    ledger.events.push(event);
    ledger.sourceIds.add(sourceEventId);

    return {
      ok: true,
      idempotentReplay: false,
      harvestedQty: harvestQty,
      pointsAwarded,
      event,
      state: computeStudentMelonState({ id: studentId }, ledger.events, sessionCode, sessionAttendanceOverride),
    };
  } finally {
    ledger.lockedStudents.delete(lockKey);
  }
}

export function applyLedgerAttendanceEvent(ledger, params) {
  const {
    studentId,
    classId,
    academicYear,
    sessionCode,
    sessionDate,
    attendanceStatus,
    sourceEventId = createIdempotencyKey('att'),
    recordedBy = 'teacher',
    actorRole = 'teacher',
    isAssignedTeacher = true,
    sessionAttendanceOverride,
  } = params;

  assertCanWriteMelon({ actorRole, isAssignedTeacher });
  assertSessionOpenInLedger(ledger, sessionCode);

  const normalized = mapAttendanceStatus(attendanceStatus);
  const currentState = computeStudentMelonState(
    { id: studentId },
    ledger.events,
    sessionCode,
    sessionAttendanceOverride
  );

  if (normalized === 'absent' && currentState.hasSessionActivity) {
    throw new Error('Buổi này đã ghi hoạt động cho học sinh. Hãy hoàn tác các lần ghi của buổi đó trước khi đánh dấu Vắng.');
  }

  const labelMap = {
    present: 'Điểm danh: Có mặt',
    absent: 'Điểm danh: Vắng mặt',
    unmarked: 'Đặt lại: Chưa điểm danh',
  };

  const event = {
    id: createIdempotencyKey('ev'),
    class_id: classId,
    student_id: String(studentId),
    academic_year: academicYear,
    session_code: sessionCode,
    session_date: sessionDate,
    event_type: 'attendance',
    activity_code: 'attendance',
    label: labelMap[normalized] || 'Cập nhật điểm danh',
    drops_delta: 0,
    harvest_delta: 0,
    points_delta: 0,
    attendance_status: normalized,
    source: 'attendance_sync',
    source_event_id: sourceEventId,
    reversed_event_id: null,
    reason: null,
    recorded_by: recordedBy,
    created_at: new Date().toISOString(),
  };

  ledger.events.push(event);
  ledger.sourceIds.add(sourceEventId);

  return {
    ok: true,
    event,
    state: computeStudentMelonState({ id: studentId }, ledger.events, sessionCode, sessionAttendanceOverride),
  };
}

export function previewUndoImpact(ledger, targetEventId) {
  const target = ledger.events.find((e) => String(e.id) === String(targetEventId));
  if (!target) {
    throw new Error('Không tìm thấy sự kiện cần hoàn tác.');
  }
  if (target.event_type === 'undo') {
    throw new Error('Không thể hoàn tác một giao dịch đảo.');
  }
  if (ledger.reversedIds.has(String(target.id))) {
    throw new Error('Sự kiện này đã được hoàn tác trước đó.');
  }

  const cur = computeStudentMelonState({ id: target.student_id }, ledger.events, target.session_code);
  let cropsToVoid = 0;
  let pointsToDeduct = 0;
  let cropIdsToVoid = [];

  if (target.event_type === 'harvest') {
    const activeForHarvest = (ledger.crops || [])
      .filter((c) => c.harvest_event_id === String(target.id) && !c.voided_by_event_id)
      .sort((a, b) => b.crop_number - a.crop_number);

    if (activeForHarvest.length === 0) {
      throw new Error('Lượt thu hoạch này không còn quả nào đang hiệu lực để hoàn tác (đã được thu hồi trước đó).');
    }
    cropsToVoid = activeForHarvest.length;
    pointsToDeduct = cropsToVoid * POINTS_PER_MELON;
    cropIdsToVoid = activeForHarvest.map((c) => c.id);
  } else if (target.event_type === 'water') {
    const newTotalDrops = cur.totalDrops - (Number(target.drops_delta) || 0);
    if (newTotalDrops < 0) {
      throw new Error('Không thể hoàn tác vì tổng giọt sẽ âm.');
    }
    const maxSupportedHarvest = Math.floor(newTotalDrops / DROPS_PER_MELON);
    if (cur.harvested > maxSupportedHarvest) {
      cropsToVoid = cur.harvested - maxSupportedHarvest;
      pointsToDeduct = cropsToVoid * POINTS_PER_MELON;
      const activeForStudent = (ledger.crops || [])
        .filter(
          (c) =>
            c.student_id === String(target.student_id) &&
            c.academic_year === target.academic_year &&
            !c.voided_by_event_id
        )
        .sort((a, b) => b.crop_number - a.crop_number)
        .slice(0, cropsToVoid);
      cropIdsToVoid = activeForStudent.map((c) => c.id);
    }
  }

  return {
    targetEvent: target,
    affectsPoints: pointsToDeduct > 0,
    cropsToVoid,
    pointsToDeduct,
    cropIdsToVoid,
    dropsDelta: -(Number(target.drops_delta) || 0),
  };
}

export function applyLedgerUndoEvent(ledger, params) {
  const {
    targetEventId,
    confirmPointImpact = false,
    reason = 'Hoàn tác thao tác',
    sourceEventId = createIdempotencyKey('undo'),
    recordedBy = 'teacher',
    actorRole = 'teacher',
    isAssignedTeacher = true,
  } = params;

  assertCanWriteMelon({ actorRole, isAssignedTeacher });

  if (ledger.sourceIds.has(sourceEventId)) {
    const existing = ledger.events.find((e) => e.source_event_id === sourceEventId);
    if (!existing || existing.event_type !== 'undo' || String(existing.reversed_event_id) !== String(targetEventId)) {
      throw new Error(`Mã chống trùng hoàn tác (${sourceEventId}) đã được dùng cho giao dịch khác.`);
    }
    return { ok: true, idempotentReplay: true, requiresConfirmation: false, event: existing };
  }

  const impact = previewUndoImpact(ledger, targetEventId);
  assertSessionOpenInLedger(ledger, impact.targetEvent.session_code);

  if (impact.affectsPoints && confirmPointImpact !== true) {
    return {
      ok: false,
      requiresConfirmation: true,
      impact,
    };
  }

  const target = impact.targetEvent;

  const undoEvent = {
    id: createIdempotencyKey('ev'),
    class_id: target.class_id,
    student_id: String(target.student_id),
    academic_year: target.academic_year,
    session_code: target.session_code,
    session_date: target.session_date,
    event_type: 'undo',
    activity_code: 'undo',
    label: `Hoàn tác: ${target.label}`,
    drops_delta: -(Number(target.drops_delta) || 0),
    harvest_delta: -impact.cropsToVoid,
    points_delta: -impact.pointsToDeduct,
    attendance_status: null,
    source: 'undo',
    source_event_id: sourceEventId,
    reversed_event_id: String(target.id),
    reason,
    recorded_by: recordedBy,
    created_at: new Date().toISOString(),
  };

  if (impact.cropsToVoid > 0) {
    const voidSet = new Set(impact.cropIdsToVoid || []);
    for (const c of ledger.crops || []) {
      if (voidSet.has(c.id) && !c.voided_by_event_id) {
        c.voided_by_event_id = String(undoEvent.id);
        ledger.cropKeys.delete(`${c.student_id}:${c.academic_year}:${c.crop_number}`);
      }
    }
  }

  ledger.events.push(undoEvent);
  ledger.sourceIds.add(sourceEventId);
  ledger.reversedIds.add(String(target.id));

  return {
    ok: true,
    idempotentReplay: false,
    requiresConfirmation: false,
    impact,
    event: undoEvent,
    state: computeStudentMelonState({ id: target.student_id }, ledger.events, target.session_code),
  };
}
