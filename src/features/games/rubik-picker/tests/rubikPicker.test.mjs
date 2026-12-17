// Bộ kiểm thử tự động MR HAI – RUBIK GỌI TÊN 3D (V1.0)
import assert from 'node:assert/strict';
import {
  buildRubikStickerMatrix,
  createRubikTxId,
  findWinnerStickerSlot,
  getEligibleStudents,
  normalizeRubikStudents,
  pickFairRandomStudent,
  resolveRubikDimension,
} from '../systems/rubikSelectionEngine.js';
import {
  createEmptyRubikSession,
  getRubikSessionKey,
  parseManualOrCsvStudentList,
} from '../systems/rubikSessionStore.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`✅ PASS: ${name}`);
  } catch (err) {
    console.error(`❌ FAIL: ${name}\n   -> ${err.message}`);
    process.exitCode = 1;
  }
}

const makeStudents = (n) =>
  Array.from({ length: n }, (_, i) => ({
    id: `st-${i + 1}`,
    full_name: `Nguyễn Văn Học Sinh Thứ ${i + 1}`,
    team_group: (i % 4) + 1,
  }));

test('RB-01 Kích thước Rubik chuẩn: 1 & 24 HS -> 2x2x2 (24 ô); 25, 38, 40, 54 HS -> 3x3x3 (54 ô); 65 HS -> 3x3x3 overflow', () => {
  assert.deepEqual(resolveRubikDimension(1), { size: 2, totalStickers: 24, overflow: false });
  assert.deepEqual(resolveRubikDimension(24), { size: 2, totalStickers: 24, overflow: false });
  assert.deepEqual(resolveRubikDimension(25), { size: 3, totalStickers: 54, overflow: false });
  assert.deepEqual(resolveRubikDimension(38), { size: 3, totalStickers: 54, overflow: false });
  assert.deepEqual(resolveRubikDimension(40), { size: 3, totalStickers: 54, overflow: false });
  assert.deepEqual(resolveRubikDimension(54), { size: 3, totalStickers: 54, overflow: false });
  assert.deepEqual(resolveRubikDimension(65), { size: 3, totalStickers: 54, overflow: true });
});

test('RB-02 Hai học sinh trùng họ tên nhưng khác student_id KHÔNG bị gộp và được gắn nhãn phân biệt', () => {
  const norm = normalizeRubikStudents([
    { id: 'uuid-a', full_name: 'Nguyễn Minh Anh' },
    { id: 'uuid-b', full_name: 'Nguyễn Minh Anh' },
  ]);
  assert.equal(norm.length, 2);
  assert.notEqual(norm[0].id, norm[1].id);
  assert.notEqual(norm[0].displayName, norm[1].displayName);
});

test('RB-03 Lớp > 54 HS (65 HS): học sinh thứ 65 vẫn có cơ hội được chọn và luôn xuất hiện trên ma trận khi khóa kết quả', () => {
  const list = normalizeRubikStudents(makeStudents(65));
  const lastStudent = list[64];
  const mat = buildRubikStickerMatrix(list, lastStudent.id);
  assert.equal(mat.size, 3);
  assert.equal(mat.slots.length, 54);
  const foundSlot = findWinnerStickerSlot(mat.slots, lastStudent.id);
  assert.ok(foundSlot, 'Học sinh thứ 65 phải có mặt trên khối Rubik khi được chọn');
  assert.equal(foundSlot.student.id, lastStudent.id);
});

test('RB-04 Không gọi trùng trong 1 vòng & không gọi học sinh bị loại trừ / vắng', () => {
  const list = normalizeRubikStudents(makeStudents(5));
  const eligible = getEligibleStudents({
    students: list,
    mode: 'no_repeat',
    calledIds: ['st-1', 'st-2'],
    absentIds: ['st-3'],
    excludedIds: ['st-4'],
  });
  assert.equal(eligible.length, 1);
  assert.equal(eligible[0].id, 'st-5');
  const winner = pickFairRandomStudent(eligible);
  assert.equal(winner.id, 'st-5');
});

test('RB-05 Phân biệt khóa phiên theo lớp học (đổi lớp không lẫn dữ liệu)', () => {
  const kA = getRubikSessionKey({ teacherId: 'gv1', classId: '7A1', dateStr: '2026-12-17', sessionSlot: 'T1' });
  const kB = getRubikSessionKey({ teacherId: 'gv1', classId: '7A6', dateStr: '2026-12-17', sessionSlot: 'T1' });
  assert.notEqual(kA, kB);
  const s = createEmptyRubikSession({ teacherId: 'gv1', classId: '7A1', className: '7A1' });
  assert.equal(s.classId, '7A1');
  assert.deepEqual(s.calledIds, []);
});

test('RB-06 Sinh mã giao dịch chống cộng trùng duy nhất & parse danh sách CSV tiếng Việt có dấu', () => {
  const tx1 = createRubikTxId('7A6', 'st-1', 1, 'p2');
  const tx2 = createRubikTxId('7A6', 'st-1', 1, 'p2');
  assert.notEqual(tx1, tx2);
  const parsed = parseManualOrCsvStudentList('STT,Họ và tên,Tổ\n1,Nguyễn Hoàng Phương Thảo,2\n2,Trần Đặng Quốc Khánh,3', '7A6');
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].full_name, 'Nguyễn Hoàng Phương Thảo');
  assert.equal(parsed[0].team_group, 2);
});

console.log(`\n🎉 Tổng kết kiểm thử MR HAI Rubik Gọi Tên 3D: ${passed}/6 bộ kiểm thử ĐẠT 100%!`);
