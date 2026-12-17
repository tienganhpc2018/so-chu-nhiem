// Động cơ chuẩn hóa học sinh, chọn ngẫu nhiên công bằng theo student_id và ánh xạ ma trận Rubik 2x2x2 / 3x3x3

import { RUBIK_FACES } from '../config/rubikConfig.js';

/**
 * Chuẩn hóa danh sách học sinh từ LMS, lấy student_id làm định danh duy nhất.
 * KHÔNG gộp hai học sinh trùng họ tên nhưng khác student_id.
 */
export function normalizeRubikStudents(rawStudents = [], attendanceMap = {}) {
  const seenIds = new Set();
  const base = [];

  for (let i = 0; i < rawStudents.length; i++) {
    const s = rawStudents[i];
    if (!s) continue;
    const id = String(s.id ?? s.student_id ?? `row-${i + 1}`);
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const fullName = String(
      s.full_name || s.name || s.student_name || s.displayName || `Học sinh ${i + 1}`
    ).trim();
    const parts = fullName.split(/\s+/).filter(Boolean);
    const lastName = parts[parts.length - 1] || fullName;
    const lastTwo = parts.length >= 2 ? parts.slice(-2).join(' ') : fullName;

    const rawAtt = attendanceMap[id] ?? s.attendance_status ?? s.attendanceStatus ?? 'present';
    const isAbsent =
      rawAtt === 'absent' ||
      rawAtt === 'absent_p' ||
      rawAtt === 'absent_kp' ||
      rawAtt === 'V';

    base.push({
      id,
      fullName,
      lastName,
      lastTwo,
      avatar: s.avatar || s.avatar_url || null,
      teamGroup: Number(s.team_group ?? s.teamGroup ?? 0) || null,
      plusPoints: Number(s.plus_points ?? s.total_stars ?? 0) || 0,
      attendanceStatus: isAbsent ? 'absent' : 'present',
      isAbsent,
      raw: s,
    });
  }

  // Tạo nhãn ngắn phân biệt khi trùng tên (nhưng vẫn phân biệt theo ID nếu trùng cả họ tên)
  const lastNameCount = new Map();
  const fullNameCount = new Map();
  base.forEach((st) => {
    lastNameCount.set(st.lastName, (lastNameCount.get(st.lastName) || 0) + 1);
    fullNameCount.set(st.fullName, (fullNameCount.get(st.fullName) || 0) + 1);
  });

  const fullNameSeen = new Map();
  return base.map((st) => {
    let displayName = (lastNameCount.get(st.lastName) || 0) > 1 ? st.lastTwo : st.lastName;
    if ((fullNameCount.get(st.fullName) || 0) > 1) {
      const ord = (fullNameSeen.get(st.fullName) || 0) + 1;
      fullNameSeen.set(st.fullName, ord);
      displayName = `${st.lastTwo} (#${ord})`;
    }
    return { ...st, displayName };
  });
}

/**
 * Xác định kích thước Rubik chuẩn theo sĩ số hiển thị:
 * - 1..24 HS -> 2x2x2 (24 sticker)
 * - 25..54 HS -> 3x3x3 (54 sticker)
 * - > 54 HS -> 3x3x3 (54 sticker) với cơ chế phân nhóm/cửa sổ công bằng
 */
export function resolveRubikDimension(studentCount) {
  const n = Math.max(0, Number(studentCount) || 0);
  if (n <= 24) {
    return { size: 2, totalStickers: 24, overflow: false };
  }
  return { size: 3, totalStickers: 54, overflow: n > 54 };
}

/**
 * Lọc danh sách học sinh đủ điều kiện gọi tên theo chế độ đã chọn.
 */
export function getEligibleStudents({
  students = [],
  mode = 'no_repeat',
  calledIds = [],
  absentIds = [],
  excludedIds = [],
  selectedTeam = null,
}) {
  const calledSet = new Set(calledIds.map(String));
  const absentSet = new Set(absentIds.map(String));
  const excludedSet = new Set(excludedIds.map(String));

  return students.filter((st) => {
    const id = String(st.id);
    if (excludedSet.has(id)) return false;
    if (absentSet.has(id)) return false;
    if (mode === 'present_only' && st.isAbsent) return false;
    if (mode === 'by_team' && selectedTeam != null && Number(st.teamGroup) !== Number(selectedTeam)) {
      return false;
    }
    if (mode === 'no_repeat' && calledSet.has(id)) return false;
    return true;
  });
}

/**
 * Chọn ngẫu nhiên 1 học sinh CÔNG BẰNG 100% từ danh sách ứng viên (theo student_id, không theo số sticker).
 */
export function pickFairRandomStudent(eligibleStudents = [], rng = Math.random) {
  if (!Array.isArray(eligibleStudents) || eligibleStudents.length === 0) return null;
  let r;
  if (rng === Math.random && typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    r = buf[0] / 4294967296;
  } else {
    r = rng();
  }
  const idx = Math.min(eligibleStudents.length - 1, Math.floor(r * eligibleStudents.length));
  return eligibleStudents[idx];
}

/**
 * Xây dựng 24 (2x2x2) hoặc 54 (3x3x3) sticker cho 6 mặt Rubik.
 * - Nếu số HS <= totalStickers: điền đủ mọi HS, lặp vòng lấp đầy các ô còn lại cho đẹp.
 * - Nếu số HS > 54: lấy tối đa 54 HS ưu tiên chứa `guaranteedStudentId` + 53 HS khác trong cùng nhóm.
 * - Không bao giờ chọn ô trống (khi lớp có >= 1 HS).
 */
export function buildRubikStickerMatrix(students = [], guaranteedStudentId = null) {
  const { size, totalStickers, overflow } = resolveRubikDimension(students.length);
  const perFace = size * size;
  const slots = [];

  if (students.length === 0) {
    for (let f = 0; f < 6; f++) {
      for (let i = 0; i < perFace; i++) {
        slots.push({
          index: f * perFace + i,
          faceIndex: f,
          face: RUBIK_FACES[f],
          row: Math.floor(i / size),
          col: i % size,
          student: null,
        });
      }
    }
    return { size, totalStickers, overflow, slots };
  }

  let pool = students;
  if (overflow) {
    const guaranteed = guaranteedStudentId
      ? students.find((s) => String(s.id) === String(guaranteedStudentId))
      : null;
    const others = guaranteed
      ? students.filter((s) => String(s.id) !== String(guaranteed.id))
      : [...students];
    // Lấy 53 (hoặc 54) bạn phân bố đều từ danh sách
    pool = guaranteed ? [guaranteed, ...others.slice(0, totalStickers - 1)] : others.slice(0, totalStickers);
  }

  for (let idx = 0; idx < totalStickers; idx++) {
    const faceIndex = Math.floor(idx / perFace);
    const localIdx = idx % perFace;
    const student = pool[idx % pool.length];
    slots.push({
      index: idx,
      faceIndex,
      face: RUBIK_FACES[faceIndex],
      row: Math.floor(localIdx / size),
      col: localIdx % size,
      student,
    });
  }

  return { size, totalStickers, overflow, slots };
}

/**
 * Tìm một vị trí sticker cụ thể thuộc về `winnerStudentId` trên ma trận Rubik.
 */
export function findWinnerStickerSlot(slots = [], winnerStudentId) {
  const matches = slots.filter((sl) => sl.student && String(sl.student.id) === String(winnerStudentId));
  if (matches.length === 0) return null;
  return matches[0];
}

/**
 * Sinh mã giao dịch duy nhất chống cộng điểm trùng khi nhấn nhanh / mạng chậm / gửi lại.
 */
export function createRubikTxId(classId, studentId, roundId, actionTag) {
  const rand = Math.random().toString(36).slice(2, 8);
  return `rubik_${String(classId || 'cls')}_${String(studentId || 'st')}_${String(roundId || Date.now())}_${String(actionTag || 'pts')}_${rand}`;
}
