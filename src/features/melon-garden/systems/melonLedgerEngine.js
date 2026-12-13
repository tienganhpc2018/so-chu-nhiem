// Lõi tính toán sổ cái Vườn Dưa Tri Thức MR HAI (Pure, Deterministic, Không phụ thuộc DOM)
// Mọi chỉ số (tổng giọt, quả đã hái, quả chờ, giọt dư vụ mới, điểm thi đua) đều tính từ sổ sự kiện!

import { DROPS_PER_MELON, POINTS_PER_MELON, getMelonArtIndex } from '../config/melonConfig.js';
import { isPastDateVN } from '../utils/melonCalendar.js';

/**
 * Chuẩn hóa danh sách học sinh thật từ LMS và tự động tạo nhãn tên phân biệt được
 * kể cả khi lớp có nhiều học sinh trùng tên chính hoặc trùng cả họ tên.
 * KHÔNG chứa tên mẫu cứng.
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

  // Đếm tần suất trùng tên chính, trùng tên đệm+tên chính, và trùng toàn bộ họ tên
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
    const gKey = st.givenName.toLowerCase();
    const mKey = st.middleAndGiven.toLowerCase();
    const fKey = st.fullName.toLowerCase();

    let displayName = st.middleAndGiven;
    if ((fullNameCount.get(fKey) || 0) > 1) {
      const dupIndex = (seenFullName.get(fKey) || 0) + 1;
      seenFullName.set(fKey, dupIndex);
      displayName = `${st.fullName} (${st.code || `#${dupIndex}`})`;
    } else if ((midGivenCount.get(mKey) || 0) > 1) {
      // Nếu trùng cả tên đệm + tên chính (VD: Nguyễn Minh Anh & Trần Minh Anh) -> hiển thị Họ viết tắt + tên đệm + tên chính
      const surname = st.fullName.split(/\s+/)[0] || '';
      displayName = `${surname} ${st.middleAndGiven}`.trim();
    } else if ((givenCount.get(gKey) || 0) === 1) {
      // Tên chính không trùng vẫn hiển thị Tên đệm + Tên chính gọn đẹp dễ đọc trên ô 8x5
      displayName = st.middleAndGiven;
    }

    return {
      ...st,
      displayName,
    };
  });
}

/**
 * Chuyển đổi trạng thái điểm danh từ Sổ Nề Nếp / bảng attendance sang chuẩn Vườn Dưa
 * Trả về: 'present' | 'absent' | 'unmarked'
 */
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

/**
 * Tạo ID chống trùng duy nhất (idempotency_key / source_event_id)
 */
export function createIdempotencyKey(prefix = 'mln') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Tính trạng thái cây dưa của 1 học sinh từ toàn bộ sổ sự kiện năm học.
 * - Tách biệt giọt của buổi đang xem (sessionDrops) khỏi tổng giọt lũy kế (totalDrops).
 * - Đổi tuần, chốt buổi, nghỉ học hay tải lại KHÔNG làm mất cây.
 */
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
  const artIndex = getMelonArtIndex(remainder, pending);

  // Xác định trạng thái điểm danh của buổi đang xem:
  // Ưu tiên sự kiện điểm danh của chính buổi đó -> bản ghi đồng bộ buổi đó -> 'unmarked'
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
    displayDrops: pending > 0 ? DROPS_PER_MELON : remainder,
    progressPercent: pending > 0 ? 100 : Math.round((remainder / DROPS_PER_MELON) * 100),
    nextCropPercent: Math.round((remainder / DROPS_PER_MELON) * 100),
    reversedIds,
    events: studentEvents,
  };
}

/**
 * Tính trạng thái cho 1 ngày bất kỳ (gộp tất cả buổi trong ngày đó cho Sổ tuần / Xuất Excel)
 * Trả về: { attendanceStatus: 'present'|'absent'|'unmarked', dayDrops: number }
 */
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

/**
 * Khởi tạo trạng thái sổ cái bộ nhớ (dùng cho cả kiểm thử giao dịch lẫn bản xem thử cục bộ)
 */
export function createMelonLedgerState(initialEvents = []) {
  const events = Array.isArray(initialEvents) ? [...initialEvents] : [];
  const sourceIds = new Set(events.map((e) => e.source_event_id).filter(Boolean));
  const reversedIds = new Set(events.map((e) => e.reversed_event_id).filter(Boolean));
  const cropKeys = new Set();

  // Tái tạo tập khóa vụ đã thưởng từ lịch sử
  const harvestedCountByKey = new Map();
  for (const ev of events) {
    if (ev.event_type === 'harvest' && (Number(ev.harvest_delta) || 0) > 0) {
      const k = `${ev.student_id}:${ev.academic_year}`;
      const start = harvestedCountByKey.get(k) || 0;
      for (let i = 1; i <= ev.harvest_delta; i += 1) {
        cropKeys.add(`${k}:${start + i}`);
      }
      harvestedCountByKey.set(k, start + ev.harvest_delta);
    } else if (ev.event_type === 'undo' && (Number(ev.harvest_delta) || 0) < 0) {
      const k = `${ev.student_id}:${ev.academic_year}`;
      const cur = harvestedCountByKey.get(k) || 0;
      const voidQty = Math.abs(ev.harvest_delta);
      for (let i = 0; i < voidQty; i += 1) {
        cropKeys.delete(`${k}:${cur - i}`);
      }
      harvestedCountByKey.set(k, Math.max(0, cur - voidQty));
    }
  }

  return {
    events,
    sourceIds,
    reversedIds,
    cropKeys,
    lockedStudents: new Set(),
  };
}

/**
 * Kiểm tra quyền ghi nhận (chỉ giáo viên được phân công lớp hoặc admin)
 */
export function assertCanWriteMelon({ actorRole = 'teacher', isAssignedTeacher = true }) {
  const role = String(actorRole || '').toLowerCase();
  if (role === 'student') {
    throw new Error('Tài khoản học sinh chỉ có quyền xem cây dưa của mình, không được phép ghi nhận.');
  }
  if (role !== 'admin' && !isAssignedTeacher) {
    throw new Error('Chỉ giáo viên được phân công lớp này mới có quyền ghi nhận Vườn dưa.');
  }
}

/**
 * Ghi nhận hoạt động tưới nước (kiểm tra quyền, khóa HS vắng, chống lặp source_event_id,
 * bắt buộc lý do nếu ghi bổ sung ngày cũ, và từ chối thưởng cho việc chỉ gọi tên ngẫu nhiên).
 */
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

  // Quy tắc: chỉ thưởng kết quả học tập đã xác minh từ game/bài tập, KHÔNG thưởng việc chỉ được gọi tên
  if (source === 'random_call' || ((source === 'game_verified' || source === 'assignment_verified') && !verifiedLearningOutcome)) {
    throw new Error('Chỉ thưởng giọt nước cho kết quả học tập đã xác minh, không thưởng việc được gọi tên ngẫu nhiên.');
  }

  if (!Number.isInteger(dropsDelta) || dropsDelta <= 0) {
    throw new Error('Số giọt nước cộng phải là số nguyên dương.');
  }

  // Chống ghi lặp theo ID sự kiện nguồn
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

/**
 * Thu hoạch 1 quả hoặc tất cả quả chín trong 1 giao dịch nguyên tử có khóa hồ sơ & kiểm tra mã vụ duy nhất.
 * Giữ nguyên toàn bộ giọt dư và mọi quả chờ còn lại.
 */
export function applyLedgerHarvestEvent(ledger, params) {
  const {
    studentId,
    classId,
    academicYear,
    sessionCode,
    sessionDate,
    quantity = 1, // null hoặc <=0 nghĩa là thu tất cả quả chờ
    sourceEventId = createIdempotencyKey('harv'),
    reason = null,
    recordedBy = 'teacher',
    actorRole = 'teacher',
    isAssignedTeacher = true,
    sessionAttendanceOverride,
  } = params;

  assertCanWriteMelon({ actorRole, isAssignedTeacher });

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

    const startCrop = currentState.harvested;
    const newCropKeys = [];
    for (let i = 1; i <= harvestQty; i += 1) {
      const cropKey = `${studentId}:${academicYear}:${startCrop + i}`;
      if (ledger.cropKeys.has(cropKey)) {
        throw new Error(`Mã vụ #${startCrop + i} đã được thưởng điểm trước đó.`);
      }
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

/**
 * Ghi nhận điểm danh cho buổi đang xem.
 * Không cho đổi sang Vắng nếu buổi đó đã có hoạt động tưới/thu hoạch (phải hoàn tác trước).
 */
export function applyLedgerAttendanceEvent(ledger, params) {
  const {
    studentId,
    classId,
    academicYear,
    sessionCode,
    sessionDate,
    attendanceStatus, // 'present' | 'absent' | 'unmarked'
    sourceEventId = createIdempotencyKey('att'),
    recordedBy = 'teacher',
    actorRole = 'teacher',
    isAssignedTeacher = true,
    sessionAttendanceOverride,
  } = params;

  assertCanWriteMelon({ actorRole, isAssignedTeacher });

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

/**
 * Xem trước ảnh hưởng khi hoàn tác một sự kiện.
 * Nếu ảnh hưởng đến điểm thi đua đã nhận -> yêu cầu giáo viên xem trước và xác nhận!
 */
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

  if (target.event_type === 'harvest') {
    cropsToVoid = Number(target.harvest_delta) || 0;
    pointsToDeduct = Number(target.points_delta) || 0;
  } else if (target.event_type === 'water') {
    const newTotalDrops = Math.max(0, cur.totalDrops - (Number(target.drops_delta) || 0));
    const maxSupportedHarvest = Math.floor(newTotalDrops / DROPS_PER_MELON);
    if (cur.harvested > maxSupportedHarvest) {
      cropsToVoid = cur.harvested - maxSupportedHarvest;
      pointsToDeduct = cropsToVoid * POINTS_PER_MELON;
    }
  }

  return {
    targetEvent: target,
    affectsPoints: pointsToDeduct > 0,
    cropsToVoid,
    pointsToDeduct,
    dropsDelta: -(Number(target.drops_delta) || 0),
  };
}

/**
 * Thực thi hoàn tác bằng GIAO DỊCH ĐẢO (không xóa lịch sử cũ).
 */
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

  const impact = previewUndoImpact(ledger, targetEventId);
  if (impact.affectsPoints && !confirmPointImpact) {
    return {
      ok: false,
      requiresConfirmation: true,
      impact,
    };
  }

  const target = impact.targetEvent;
  const cur = computeStudentMelonState({ id: target.student_id }, ledger.events, target.session_code);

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
    for (let i = 0; i < impact.cropsToVoid; i += 1) {
      ledger.cropKeys.delete(`${target.student_id}:${target.academic_year}:${cur.harvested - i}`);
    }
  }

  ledger.events.push(undoEvent);
  ledger.sourceIds.add(sourceEventId);
  ledger.reversedIds.add(String(target.id));

  return {
    ok: true,
    requiresConfirmation: false,
    impact,
    event: undoEvent,
    state: computeStudentMelonState({ id: target.student_id }, ledger.events, target.session_code),
  };
}
