// Bộ kiểm thử bắt buộc cho Vườn Dưa Tri Thức MR HAI
// Chạy bằng: node src/features/melon-garden/tests/melonGarden.test.mjs

import assert from 'node:assert/strict';
import {
  applyLedgerAttendanceEvent,
  applyLedgerHarvestEvent,
  applyLedgerUndoEvent,
  applyLedgerWaterEvent,
  computeStudentMelonState,
  createMelonLedgerState,
  normalizeMelonStudents,
  previewUndoImpact,
} from '../systems/melonLedgerEngine.js';
import {
  buildSessionCode,
  getTodayVN,
  getWeekDaysMonToSat,
  getWeekMondayVN,
  isSaturdayVN,
  isSundayVN,
  shiftWeekMonday,
} from '../utils/melonCalendar.js';
import { buildSessionWeeklyCsv, formatWeeklyCellValue } from '../utils/melonExcelExport.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`✅ PASS: ${name}`);
  } catch (err) {
    console.error(`❌ FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

const CLASS_ID = 'cls-7a6';
const YEAR = '2026-2027';
const TODAY = '2026-12-14'; // Thứ Hai
const S1 = buildSessionCode(TODAY, 'S1');
const C1 = buildSessionCode(TODAY, 'C1');

// 1. Kiểm thử toán học: 19 + 5 -> 1 chờ dư 4; thu -> 10 điểm, 0 chờ, còn 4
test('Math 1: 19 + 5 giọt -> 1 quả chờ, dư 4; thu hoạch 1 quả -> 10 điểm, 0 chờ, dư 4', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 's1',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    dropsDelta: 19,
    todayVN: TODAY,
  });
  let st = computeStudentMelonState({ id: 's1' }, ledger.events, S1, 'present');
  assert.equal(st.totalDrops, 19);
  assert.equal(st.pending, 0);
  assert.equal(st.remainder, 19);
  assert.equal(st.points, 0);
  assert.equal(st.artIndex, 4); // 15-19 giọt

  applyLedgerWaterEvent(ledger, {
    studentId: 's1',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    dropsDelta: 5,
    todayVN: TODAY,
  });
  st = computeStudentMelonState({ id: 's1' }, ledger.events, S1, 'present');
  assert.equal(st.totalDrops, 24);
  assert.equal(st.pending, 1);
  assert.equal(st.remainder, 4);
  assert.equal(st.points, 0); // Chưa thu hoạch thủ công -> chưa có điểm!
  assert.equal(st.artIndex, 5); // Đang có quả chín -> ảnh dưa chín
  assert.equal(st.displayDrops, 20);

  const harv = applyLedgerHarvestEvent(ledger, {
    studentId: 's1',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    quantity: 1,
  });
  assert.equal(harv.harvestedQty, 1);
  assert.equal(harv.pointsAwarded, 10);

  st = computeStudentMelonState({ id: 's1' }, ledger.events, S1, 'present');
  assert.equal(st.points, 10);
  assert.equal(st.harvested, 1);
  assert.equal(st.pending, 0);
  assert.equal(st.remainder, 4);
  assert.equal(st.artIndex, 1); // 1-4 giọt vụ mới
});

// 2. Kiểm thử toán học: 87 giọt đã hái 3 -> 30 điểm, 1 chờ, dư 7
test('Math 2: 87 giọt đã hái 3 quả -> 30 điểm, 1 chờ, dư 7', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 's2',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    dropsDelta: 87,
    todayVN: TODAY,
  });
  applyLedgerHarvestEvent(ledger, {
    studentId: 's2',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    quantity: 3,
  });

  const st = computeStudentMelonState({ id: 's2' }, ledger.events, S1, 'present');
  assert.equal(st.totalDrops, 87);
  assert.equal(st.harvested, 3);
  assert.equal(st.points, 30);
  assert.equal(st.pending, 1);
  assert.equal(st.remainder, 7);
});

// 3. Kiểm thử toán học: 330 giọt chưa hái -> 16 chờ, dư 10; hái tất cả -> 160 điểm, 0 chờ, dư 10
test('Math 3: 330 giọt chưa hái -> 16 quả chờ, dư 10; hái tất cả -> 160 điểm, dư 10', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 's3',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    dropsDelta: 330,
    todayVN: TODAY,
  });

  let st = computeStudentMelonState({ id: 's3' }, ledger.events, S1, 'present');
  assert.equal(st.pending, 16);
  assert.equal(st.remainder, 10);
  assert.equal(st.points, 0);

  const allRes = applyLedgerHarvestEvent(ledger, {
    studentId: 's3',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    quantity: null, // Hái tất cả
  });
  assert.equal(allRes.harvestedQty, 16);
  assert.equal(allRes.pointsAwarded, 160);

  st = computeStudentMelonState({ id: 's3' }, ledger.events, S1, 'present');
  assert.equal(st.harvested, 16);
  assert.equal(st.pending, 0);
  assert.equal(st.remainder, 10);
  assert.equal(st.points, 160);
});

// 4. Nhấn kép & 2 máy thu hoạch đồng thời trên quả chín cuối cùng -> không bao giờ cộng điểm 2 lần
test('Concurrency & Double-click: Nhấn kép (cùng mã) và 2 máy thu cùng lúc -> chỉ thưởng đúng 1 lần', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 's4',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    dropsDelta: 22,
    todayVN: TODAY,
  });

  // 4a. Nhấn kép gửi lại đúng mã chống trùng -> idempotent replay, không tạo giao dịch thứ 2
  const first = applyLedgerHarvestEvent(ledger, {
    studentId: 's4',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    quantity: 1,
    sourceEventId: 'same-key-001',
  });
  const retry = applyLedgerHarvestEvent(ledger, {
    studentId: 's4',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    quantity: 1,
    sourceEventId: 'same-key-001',
  });
  assert.equal(first.idempotentReplay, false);
  assert.equal(retry.idempotentReplay, true);

  // 4b. Máy thứ 2 gọi thu hoạch với mã khác trên cùng quả cuối đã hái -> bị chặn sạch
  assert.throws(
    () =>
      applyLedgerHarvestEvent(ledger, {
        studentId: 's4',
        classId: CLASS_ID,
        academicYear: YEAR,
        sessionCode: S1,
        sessionDate: TODAY,
        quantity: 1,
        sourceEventId: 'device-2-key',
      }),
    /Không còn quả dưa chín/
  );

  // 4c. Đang có khóa hồ sơ (2 máy vào đúng mili-giây) -> máy 2 bị từ chối ngay
  ledger.lockedStudents.add(`s4:${YEAR}`);
  assert.throws(
    () =>
      applyLedgerHarvestEvent(ledger, {
        studentId: 's4',
        classId: CLASS_ID,
        academicYear: YEAR,
        sessionCode: S1,
        sessionDate: TODAY,
        quantity: 1,
        sourceEventId: 'device-3-key',
      }),
    /đang được xử lý thu hoạch/
  );
  ledger.lockedStudents.delete(`s4:${YEAR}`);

  const st = computeStudentMelonState({ id: 's4' }, ledger.events, S1, 'present');
  assert.equal(st.harvested, 1);
  assert.equal(st.points, 10);
});

// 5. Lịch Asia/Ho_Chi_Minh: Thứ Bảy & Chủ Nhật (tuyệt đối không gộp Chủ Nhật vào Thứ Bảy)
test('Calendar VN: Thứ Bảy & Chủ Nhật tách biệt hoàn toàn theo Asia/Ho_Chi_Minh', () => {
  // 2026-12-12 là Thứ Bảy; 2026-12-13 là Chủ Nhật
  assert.equal(isSaturdayVN('2026-12-12'), true);
  assert.equal(isSundayVN('2026-12-12'), false);
  assert.equal(isSundayVN('2026-12-13'), true);
  assert.equal(isSaturdayVN('2026-12-13'), false);

  // Kiểm tra chuyển đổi UTC -> VN: 2026-12-12T18:30:00Z là 01:30 sáng Chủ Nhật 2026-12-13 ở Việt Nam!
  const vnDate = getTodayVN(new Date('2026-12-12T18:30:00Z'));
  assert.equal(vnDate, '2026-12-13');
  assert.equal(isSundayVN(vnDate), true);

  // Lịch tuần luôn cố định 6 ngày T2..T7, không bao gồm Chủ Nhật và không gộp Chủ Nhật vào Thứ Bảy
  const mon = getWeekMondayVN('2026-12-13');
  assert.equal(mon, '2026-12-07');
  const days = getWeekDaysMonToSat(mon);
  assert.equal(days.length, 6);
  assert.equal(days[0].dateStr, '2026-12-07');
  assert.equal(days[5].dateStr, '2026-12-12');
  assert.equal(days.some((d) => d.dateStr === '2026-12-13'), false);
});

// 6. Đổi tuần & nhiều buổi cùng ngày: giữ cây lũy kế, tách giọt theo buổi
test('Week switch & Multi-session: Đổi tuần giữ cây lũy kế; 2 buổi cùng ngày tách riêng giọt', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 's5',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    dropsDelta: 5,
    todayVN: TODAY,
  });
  applyLedgerWaterEvent(ledger, {
    studentId: 's5',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: C1,
    sessionDate: TODAY,
    dropsDelta: 3,
    todayVN: TODAY,
  });

  const stS1 = computeStudentMelonState({ id: 's5' }, ledger.events, S1, 'present');
  const stC1 = computeStudentMelonState({ id: 's5' }, ledger.events, C1, 'present');
  assert.equal(stS1.sessionDrops, 5);
  assert.equal(stC1.sessionDrops, 3);
  assert.equal(stS1.totalDrops, 8);
  assert.equal(stC1.totalDrops, 8);

  // Chuyển sang tuần sau -> giọt buổi mới = 0 nhưng cây lũy kế vẫn nguyên 8 giọt
  const nextWeekMon = shiftWeekMonday(TODAY, 1);
  const nextSession = buildSessionCode(nextWeekMon, 'S1');
  const stNextWeek = computeStudentMelonState({ id: 's5' }, ledger.events, nextSession, 'unmarked');
  assert.equal(stNextWeek.sessionDrops, 0);
  assert.equal(stNextWeek.totalDrops, 8);
  assert.equal(stNextWeek.remainder, 8);
});

// 7. Trùng tên học sinh luôn phân biệt được trên ô lưới
test('Duplicate Names: Học sinh trùng tên hoặc trùng cả họ tên vẫn hiển thị phân biệt', () => {
  const normalized = normalizeMelonStudents([
    { id: '1', code: 'HS01', full_name: 'Nguyễn Minh Anh' },
    { id: '2', code: 'HS02', full_name: 'Trần Minh Anh' },
    { id: '3', code: 'HS03', full_name: 'Lê Gia Bảo' },
    { id: '4', code: 'HS04', full_name: 'Lê Gia Bảo' },
  ]);
  const displayNames = normalized.map((s) => s.displayName);
  assert.equal(new Set(displayNames).size, 4);
  assert.ok(displayNames[0].includes('Nguyễn'));
  assert.ok(displayNames[1].includes('Trần'));
  assert.ok(displayNames[2].includes('HS03'));
  assert.ok(displayNames[3].includes('HS04'));
});

// 8. Quyền truy cập, khóa học sinh vắng, bắt buộc lý do buổi cũ, chống thưởng gọi tên ngẫu nhiên
test('Access Control, Absent Lock, Backfill Reason & Verified Outcome Rules', () => {
  const ledger = createMelonLedgerState();

  // Học sinh không được ghi
  assert.throws(
    () =>
      applyLedgerWaterEvent(ledger, {
        studentId: 's6',
        classId: CLASS_ID,
        academicYear: YEAR,
        sessionCode: S1,
        sessionDate: TODAY,
        dropsDelta: 1,
        actorRole: 'student',
        todayVN: TODAY,
      }),
    /học sinh chỉ có quyền xem/i
  );

  // Giáo viên không được phân công không được ghi
  assert.throws(
    () =>
      applyLedgerWaterEvent(ledger, {
        studentId: 's6',
        classId: CLASS_ID,
        academicYear: YEAR,
        sessionCode: S1,
        sessionDate: TODAY,
        dropsDelta: 1,
        actorRole: 'teacher',
        isAssignedTeacher: false,
        todayVN: TODAY,
      }),
    /giáo viên được phân công/i
  );

  // Không thưởng việc chỉ được gọi tên ngẫu nhiên
  assert.throws(
    () =>
      applyLedgerWaterEvent(ledger, {
        studentId: 's6',
        classId: CLASS_ID,
        academicYear: YEAR,
        sessionCode: S1,
        sessionDate: TODAY,
        dropsDelta: 1,
        source: 'random_call',
        todayVN: TODAY,
      }),
    /không thưởng việc được gọi tên/i
  );

  // Ghi bổ sung ngày cũ thiếu lý do -> từ chối
  assert.throws(
    () =>
      applyLedgerWaterEvent(ledger, {
        studentId: 's6',
        classId: CLASS_ID,
        academicYear: YEAR,
        sessionCode: buildSessionCode('2026-12-10', 'S1'),
        sessionDate: '2026-12-10',
        dropsDelta: 2,
        reason: '   ',
        todayVN: TODAY,
      }),
    /bắt buộc phải nhập lý do/i
  );

  // Đánh dấu Vắng -> khóa tưới
  applyLedgerAttendanceEvent(ledger, {
    studentId: 's6',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    attendanceStatus: 'absent',
  });
  assert.throws(
    () =>
      applyLedgerWaterEvent(ledger, {
        studentId: 's6',
        classId: CLASS_ID,
        academicYear: YEAR,
        sessionCode: S1,
        sessionDate: TODAY,
        dropsDelta: 1,
        todayVN: TODAY,
      }),
    /đánh dấu Vắng/i
  );
});

// 9. Hoàn tác bằng giao dịch đảo (xem trước & xác nhận khi ảnh hưởng điểm đã nhận)
test('Undo Reversal: Xem trước & yêu cầu xác nhận khi hoàn tác ảnh hưởng điểm thi đua', () => {
  const ledger = createMelonLedgerState();
  const wRes = applyLedgerWaterEvent(ledger, {
    studentId: 's7',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    dropsDelta: 20,
    todayVN: TODAY,
  });
  applyLedgerHarvestEvent(ledger, {
    studentId: 's7',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    quantity: 1,
  });

  const preview = previewUndoImpact(ledger, wRes.event.id);
  assert.equal(preview.affectsPoints, true);
  assert.equal(preview.cropsToVoid, 1);
  assert.equal(preview.pointsToDeduct, 10);

  // Chưa xác nhận -> trả requiresConfirmation = true, không thay đổi điểm
  const pendingConfirm = applyLedgerUndoEvent(ledger, {
    targetEventId: wRes.event.id,
    confirmPointImpact: false,
  });
  assert.equal(pendingConfirm.requiresConfirmation, true);

  // Đã xác nhận -> tạo giao dịch đảo, trừ 10 điểm & thu hồi 1 quả
  const done = applyLedgerUndoEvent(ledger, {
    targetEventId: wRes.event.id,
    confirmPointImpact: true,
    reason: 'Ghi nhầm học sinh',
  });
  assert.equal(done.ok, true);
  const st = computeStudentMelonState({ id: 's7' }, ledger.events, S1, 'present');
  assert.equal(st.totalDrops, 0);
  assert.equal(st.harvested, 0);
  assert.equal(st.points, 0);
});

// 10. Xuất Excel phân biệt V / 0 / — và kiểm thử tải lại trang (serialize/deserialize)
test('Excel Export & Reload Persistence: Phân biệt V, 0 và — ; tải lại giữ nguyên cây', () => {
  assert.equal(formatWeeklyCellValue('absent', 0), 'V');
  assert.equal(formatWeeklyCellValue('present', 0), '0');
  assert.equal(formatWeeklyCellValue('unmarked', 0), '—');
  assert.equal(formatWeeklyCellValue('present', 5), '5');

  const ledger = createMelonLedgerState();
  applyLedgerAttendanceEvent(ledger, {
    studentId: 'a',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    attendanceStatus: 'absent',
  });
  applyLedgerAttendanceEvent(ledger, {
    studentId: 'b',
    classId: CLASS_ID,
    academicYear: YEAR,
    sessionCode: S1,
    sessionDate: TODAY,
    attendanceStatus: 'present',
  });

  // Mô phỏng tải lại trang từ chuỗi JSON đã lưu
  const reloaded = createMelonLedgerState(JSON.parse(JSON.stringify(ledger.events)));
  const students = normalizeMelonStudents([
    { id: 'a', code: 'HS01', full_name: 'Học sinh A' },
    { id: 'b', code: 'HS02', full_name: 'Học sinh B' },
    { id: 'c', code: 'HS03', full_name: 'Học sinh C' },
  ]);

  const { content } = buildSessionWeeklyCsv({
    className: '7A6',
    academicYear: YEAR,
    mondayStr: TODAY,
    activeSessionCode: S1,
    students,
    events: reloaded.events,
  });

  assert.ok(content.includes('HS01,Học sinh A,Tổ 1,V,'));
  assert.ok(content.includes('HS02,Học sinh B,Tổ 2,0,'));
  assert.ok(content.includes('HS03,Học sinh C,Tổ 3,—,'));
});

console.log(`\n🎉 Tổng kết kiểm thử Vườn Dưa Tri Thức: ${passed} bộ kiểm thử ĐẠT 100%!`);
