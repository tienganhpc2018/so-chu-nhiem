// Cryptographic Unbiased Random Selection Engine (Fisher-Yates + Rejection Sampling)
// Dùng chung cho MR HAI - GAME CENTER: tuyệt đối không modulo bias, không trọng số theo điểm/tên/giới tính

/**
 * Sinh số nguyên ngẫu nhiên đồng đều tuyệt đối trong khoảng [0, maxExclusive - 1]
 * Sử dụng crypto.getRandomValues kèm rejection sampling để loại bỏ modulo bias.
 */
export function secureRandomInt(maxExclusive) {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 1) return 0;

  const cryptoObj =
    typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.getRandomValues
      ? globalThis.crypto
      : null;

  if (!cryptoObj) {
    return Math.floor(Math.random() * maxExclusive);
  }

  const range = 0x100000000; // 2^32
  const limit = range - (range % maxExclusive);
  const buf = new Uint32Array(1);

  let value = 0;
  do {
    cryptoObj.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);

  return value % maxExclusive;
}

/**
 * Xáo trộn Fisher-Yates công bằng tuyệt đối (không làm biến đổi mảng gốc)
 */
export function fisherYatesShuffle(items = []) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Lọc tập học sinh đủ điều kiện tham gia lượt đua:
 *   participating - absent - resting - calledInCurrentCycle
 */
export function getEligibleParticipants({
  participants = [],
  excludedIds = [],
  calledIds = [],
  removeWinner = true,
  crossGameCalledIds = [],
  useCrossGameAntiRepeat = false,
}) {
  const excludedSet = new Set(excludedIds.map(String));
  const calledSet = new Set(removeWinner ? calledIds.map(String) : []);
  if (useCrossGameAntiRepeat) {
    crossGameCalledIds.forEach((id) => calledSet.add(String(id)));
  }

  return participants.filter((p) => {
    if (!p || p.id == null) return false;
    if (p.status === 'Absent_Perm' || p.status === 'Absent_NoPerm' || p.isAbsent) {
      return false;
    }
    const sid = String(p.id);
    if (excludedSet.has(sid)) return false;
    if (calledSet.has(sid)) return false;
    return true;
  });
}

/**
 * Tạo thứ tự kết quả ngẫu nhiên cho 1 lượt đua theo roundId duy nhất.
 * - Mọi người tham gia đủ điều kiện có xác suất như nhau 1/N.
 * - Top K là K người đầu tiên trong ranking (không bao giờ trùng người).
 */
export function createFairRaceOutcome({
  eligibleParticipants = [],
  winnerCount = 1,
  roundId = null,
}) {
  if (!eligibleParticipants || eligibleParticipants.length === 0) {
    return {
      roundId: roundId || generateRoundId(),
      rankingIds: [],
      winnerIds: [],
      winners: [],
      orderedParticipants: [],
    };
  }

  const safeWinnerCount = Math.max(
    1,
    Math.min(Math.floor(Number(winnerCount) || 1), eligibleParticipants.length)
  );
  const shuffled = fisherYatesShuffle(eligibleParticipants);
  const winners = shuffled.slice(0, safeWinnerCount);

  return {
    roundId: roundId || generateRoundId(),
    rankingIds: shuffled.map((p) => p.id),
    winnerIds: winners.map((p) => p.id),
    winners,
    orderedParticipants: shuffled,
  };
}

export function generateRoundId() {
  const rand = secureRandomInt(999999).toString(36).padStart(4, '0');
  return `xmas-${Date.now().toString(36)}-${rand}`;
}

const FEMALE_NAME_HINTS = new Set([
  'thị', 'ngọc', 'thảo', 'linh', 'trâm', 'nhi', 'vy', 'chi', 'như', 'trúc',
  'hằng', 'hương', 'phương', 'quỳnh', 'mai', 'lan', 'hoa', 'thủy', 'thuỷ',
  'yến', 'ngân', 'my', 'quyên', 'trang', 'diễm', 'diệp', 'ánh', 'thư', 'tuyết',
  'hiền', 'phụng', 'uyên', 'hân', 'nhã', 'châu', 'trinh', 'tiên', 'oanh',
  'nguyệt', 'hà', 'nhung', 'dung', 'hạnh', 'hồng', 'loan', 'nga', 'nhàn',
  'phượng', 'tâm', 'vân', 'xuân', 'thu', 'khuê', 'lệ', 'thúy', 'thuý', 'mi',
]);

/**
 * Chuẩn hóa giới tính học sinh ('male' | 'female') từ dữ liệu lớp hoặc tên tiếng Việt
 */
export function detectStudentGender(student = {}) {
  const raw = String(student.gender || student.sex || '').trim().toLowerCase();
  if (raw === 'nữ' || raw === 'nu' || raw === 'female' || raw === 'f' || raw === 'girl') {
    return 'female';
  }
  if (raw === 'nam' || raw === 'male' || raw === 'm' || raw === 'boy') {
    return 'male';
  }
  const full = String(student.full_name || student.name || '').trim().toLowerCase();
  const tokens = full.split(/\s+/).filter(Boolean);
  if (tokens.includes('thị')) return 'female';
  const last = tokens[tokens.length - 1] || '';
  const middle = tokens.length >= 2 ? tokens[tokens.length - 2] : '';
  if (FEMALE_NAME_HINTS.has(last) || (last === 'anh' && FEMALE_NAME_HINTS.has(middle))) {
    return 'female';
  }
  return 'male';
}

/**
 * Tạo tên hiển thị ngắn thông minh có hỗ trợ đầy đủ dấu tiếng Việt.
 * Nếu trùng tên chính, tự ghép thêm tên đệm; nếu vẫn trùng thì thêm ký hiệu phân biệt.
 */
export function normalizeParticipantsWithShortNames(students = []) {
  const cleaned = students.map((s, idx) => {
    const rawName = String(
      s.full_name || s.name || s.student_name || s.displayName || s.code || `Học sinh ${idx + 1}`
    ).trim();
    const id = s.id != null ? s.id : `student-${idx + 1}`;
    const rawTeam = Number(s.team_group);
    const normalizedGender = detectStudentGender({ ...s, full_name: rawName });
    return {
      ...s,
      id,
      full_name: rawName,
      name: rawName,
      normalizedGender,
      seatIndex: idx + 1,
      team_group: rawTeam >= 1 && rawTeam <= 6 ? rawTeam : (idx % 4) + 1,
    };
  });

  const lastCount = {};
  cleaned.forEach((s) => {
    const parts = s.full_name.split(/\s+/).filter(Boolean);
    const last = parts[parts.length - 1] || s.full_name;
    lastCount[last] = (lastCount[last] || 0) + 1;
  });

  const shortCount = {};
  const draft = cleaned.map((s) => {
    const parts = s.full_name.split(/\s+/).filter(Boolean);
    const last = parts[parts.length - 1] || s.full_name;
    const baseShort =
      lastCount[last] > 1 && parts.length >= 2 ? `${parts[parts.length - 2]} ${last}` : last;
    shortCount[baseShort] = (shortCount[baseShort] || 0) + 1;
    return { ...s, _baseShort: baseShort };
  });

  const seenShort = {};
  return draft.map((s) => {
    const base = s._baseShort;
    let shortName = base;
    if (shortCount[base] > 1) {
      seenShort[base] = (seenShort[base] || 0) + 1;
      shortName = `${base} (${seenShort[base]})`;
    }
    const { _baseShort, ...rest } = s;
    return { ...rest, shortName };
  });
}
