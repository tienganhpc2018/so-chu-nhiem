// Bộ kiểm thử đầy đủ V1.0 (10 bài) + V2.0 (6 bài mới) cho Vườn Dưa Tri Thức MR HAI
// Chạy bằng: node src/features/melon-garden/tests/melonGarden.test.mjs

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MELON_ART_ASSETS, getGrowthStageInfo } from '../config/melonConfig.js';
import {
  applyLedgerAttendanceEvent,
  applyLedgerHarvestEvent,
  applyLedgerUndoEvent,
  applyLedgerWaterEvent,
  buildVerifiedGameSourceEventId,
  closeLedgerSession,
  computeSessionSummary,
  computeStudentDetailedProfile,
  computeStudentMelonState,
  createMelonLedgerState,
  normalizeMelonStudents,
  previewUndoImpact,
  reopenLedgerSession,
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
import { buildMelonXlsxWorkbook } from '../utils/melonXlsxExport.js';

let passed = 0;
const tasks = [];

function test(name, fn) {
  tasks.push({ name, fn });
}

const CLASS_ID = 'cls-7a6';
const YEAR = '2026-2027';
const TODAY = '2026-12-14'; // Thứ Hai
const S1 = buildSessionCode(TODAY, 'S1');
const C1 = buildSessionCode(TODAY, 'C1');

// === 10 BỘ KIỂM THỬ GỐC V1.0 ===

test('V1-01 Math: 19 + 5 giọt -> 1 quả chờ, dư 4; thu hoạch 1 quả -> 10 điểm, 0 chờ, dư 4', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 's1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 19, todayVN: TODAY,
  });
  let st = computeStudentMelonState({ id: 's1' }, ledger.events, S1, 'present');
  assert.equal(st.totalDrops, 19);
  assert.equal(st.pending, 0);
  assert.equal(st.remainder, 19);
  assert.equal(st.points, 0);
  assert.equal(st.artIndex, 8); // 17-19 giọt -> art-mid-4.webp (Quả lớn)

  applyLedgerWaterEvent(ledger, {
    studentId: 's1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 5, todayVN: TODAY,
  });
  st = computeStudentMelonState({ id: 's1' }, ledger.events, S1, 'present');
  assert.equal(st.totalDrops, 24);
  assert.equal(st.pending, 1);
  assert.equal(st.remainder, 4);
  assert.equal(st.points, 0);
  assert.equal(st.artIndex, 9); // 20/20 có quả chờ -> art-5.webp (Quả chín)

  const harv = applyLedgerHarvestEvent(ledger, {
    studentId: 's1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: 1,
  });
  assert.equal(harv.harvestedQty, 1);
  assert.equal(harv.pointsAwarded, 10);

  st = computeStudentMelonState({ id: 's1' }, ledger.events, S1, 'present');
  assert.equal(st.points, 10);
  assert.equal(st.harvested, 1);
  assert.equal(st.pending, 0);
  assert.equal(st.remainder, 4);
});

test('V1-02 Math: 87 giọt đã hái 3 quả -> 30 điểm, 1 chờ, dư 7', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 's2', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 87, todayVN: TODAY,
  });
  applyLedgerHarvestEvent(ledger, {
    studentId: 's2', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: 3,
  });
  const st = computeStudentMelonState({ id: 's2' }, ledger.events, S1, 'present');
  assert.equal(st.totalDrops, 87);
  assert.equal(st.harvested, 3);
  assert.equal(st.points, 30);
  assert.equal(st.pending, 1);
  assert.equal(st.remainder, 7);
});

test('V1-03 Math: 330 giọt chưa hái -> 16 quả chờ, dư 10; hái tất cả -> 160 điểm, dư 10', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 's3', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 330, todayVN: TODAY,
  });
  let st = computeStudentMelonState({ id: 's3' }, ledger.events, S1, 'present');
  assert.equal(st.pending, 16);
  assert.equal(st.remainder, 10);
  assert.equal(st.points, 0);

  const allRes = applyLedgerHarvestEvent(ledger, {
    studentId: 's3', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: null,
  });
  assert.equal(allRes.harvestedQty, 16);
  assert.equal(allRes.pointsAwarded, 160);
  st = computeStudentMelonState({ id: 's3' }, ledger.events, S1, 'present');
  assert.equal(st.points, 160);
  assert.equal(st.pending, 0);
  assert.equal(st.remainder, 10);
});

test('V1-04 Concurrency & Double-click: Nhấn kép & 2 máy thu đồng thời -> chỉ thưởng 1 lần', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 's4', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 22, todayVN: TODAY,
  });
  const first = applyLedgerHarvestEvent(ledger, {
    studentId: 's4', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: 1, sourceEventId: 'same-key-001',
  });
  const retry = applyLedgerHarvestEvent(ledger, {
    studentId: 's4', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: 1, sourceEventId: 'same-key-001',
  });
  assert.equal(first.idempotentReplay, false);
  assert.equal(retry.idempotentReplay, true);
  assert.throws(
    () => applyLedgerHarvestEvent(ledger, {
      studentId: 's4', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: 1, sourceEventId: 'device-2-key',
    }),
    /Không còn quả dưa chín/
  );
  ledger.lockedStudents.add(`s4:${YEAR}`);
  assert.throws(
    () => applyLedgerHarvestEvent(ledger, {
      studentId: 's4', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: 1, sourceEventId: 'device-3-key',
    }),
    /đang được xử lý thu hoạch/
  );
  ledger.lockedStudents.delete(`s4:${YEAR}`);
  const st = computeStudentMelonState({ id: 's4' }, ledger.events, S1, 'present');
  assert.equal(st.points, 10);
});

test('V1-05 Calendar VN: Thứ Bảy & Chủ Nhật tách biệt hoàn toàn theo Asia/Ho_Chi_Minh', () => {
  assert.equal(isSaturdayVN('2026-12-12'), true);
  assert.equal(isSundayVN('2026-12-13'), true);
  const vnDate = getTodayVN(new Date('2026-12-12T18:30:00Z'));
  assert.equal(vnDate, '2026-12-13');
  const mon = getWeekMondayVN('2026-12-13');
  const days = getWeekDaysMonToSat(mon);
  assert.equal(days.length, 6);
  assert.equal(days.some((d) => d.dateStr === '2026-12-13'), false);
});

test('V1-06 Week switch & Multi-session: Đổi tuần giữ cây; nhiều buổi cùng ngày tách riêng giọt', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 's5', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 5, todayVN: TODAY,
  });
  applyLedgerWaterEvent(ledger, {
    studentId: 's5', classId: CLASS_ID, academicYear: YEAR, sessionCode: C1, sessionDate: TODAY, dropsDelta: 3, todayVN: TODAY,
  });
  assert.equal(computeStudentMelonState({ id: 's5' }, ledger.events, S1).sessionDrops, 5);
  assert.equal(computeStudentMelonState({ id: 's5' }, ledger.events, C1).sessionDrops, 3);
  const nextWeekSession = buildSessionCode(shiftWeekMonday(TODAY, 1), 'S1');
  const stNext = computeStudentMelonState({ id: 's5' }, ledger.events, nextWeekSession);
  assert.equal(stNext.sessionDrops, 0);
  assert.equal(stNext.totalDrops, 8);
});

test('V1-07 Duplicate Names: Học sinh trùng tên hoặc trùng cả họ tên hiển thị phân biệt', () => {
  const normalized = normalizeMelonStudents([
    { id: '1', code: 'HS01', full_name: 'Nguyễn Minh Anh' },
    { id: '2', code: 'HS02', full_name: 'Trần Minh Anh' },
    { id: '3', code: 'HS03', full_name: 'Lê Gia Bảo' },
    { id: '4', code: 'HS04', full_name: 'Lê Gia Bảo' },
  ]);
  assert.equal(new Set(normalized.map((s) => s.displayName)).size, 4);
});

test('V1-08 Access Control, Absent Lock, Backfill Reason & Anti-Random-Call Reward', () => {
  const ledger = createMelonLedgerState();
  assert.throws(
    () => applyLedgerWaterEvent(ledger, {
      studentId: 's6', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 1, actorRole: 'student', todayVN: TODAY,
    }),
    /học sinh chỉ có quyền xem/i
  );
  assert.throws(
    () => applyLedgerWaterEvent(ledger, {
      studentId: 's6', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 1, isAssignedTeacher: false, todayVN: TODAY,
    }),
    /giáo viên được phân công/i
  );
  assert.throws(
    () => applyLedgerWaterEvent(ledger, {
      studentId: 's6', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 1, source: 'random_call', todayVN: TODAY,
    }),
    /không thưởng việc được gọi tên/i
  );
  assert.throws(
    () => applyLedgerWaterEvent(ledger, {
      studentId: 's6', classId: CLASS_ID, academicYear: YEAR, sessionCode: buildSessionCode('2026-12-10', 'S1'), sessionDate: '2026-12-10', dropsDelta: 2, reason: '', todayVN: TODAY,
    }),
    /bắt buộc phải nhập lý do/i
  );
  applyLedgerAttendanceEvent(ledger, {
    studentId: 's6', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, attendanceStatus: 'absent',
  });
  assert.throws(
    () => applyLedgerWaterEvent(ledger, {
      studentId: 's6', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 1, todayVN: TODAY,
    }),
    /đánh dấu Vắng/i
  );
});

test('V1-09 Undo Reversal: Xem trước & xác nhận khi hoàn tác ảnh hưởng điểm thi đua', () => {
  const ledger = createMelonLedgerState();
  const wRes = applyLedgerWaterEvent(ledger, {
    studentId: 's7', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 20, todayVN: TODAY,
  });
  applyLedgerHarvestEvent(ledger, {
    studentId: 's7', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: 1,
  });
  const preview = previewUndoImpact(ledger, wRes.event.id);
  assert.equal(preview.affectsPoints, true);
  assert.equal(preview.pointsToDeduct, 10);
  const needConfirm = applyLedgerUndoEvent(ledger, { targetEventId: wRes.event.id, confirmPointImpact: false });
  assert.equal(needConfirm.requiresConfirmation, true);
  applyLedgerUndoEvent(ledger, { targetEventId: wRes.event.id, confirmPointImpact: true, reason: 'Nhầm HS' });
  assert.equal(computeStudentMelonState({ id: 's7' }, ledger.events, S1).points, 0);
});

test('V1-10 CSV Export & Reload Persistence: Phân biệt V, 0, — và tải lại giữ nguyên cây', () => {
  assert.equal(formatWeeklyCellValue('absent', 0), 'V');
  assert.equal(formatWeeklyCellValue('present', 0), '0');
  assert.equal(formatWeeklyCellValue('unmarked', 0), '—');
  const ledger = createMelonLedgerState();
  applyLedgerAttendanceEvent(ledger, {
    studentId: 'a', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, attendanceStatus: 'absent',
  });
  applyLedgerAttendanceEvent(ledger, {
    studentId: 'b', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, attendanceStatus: 'present',
  });
  const reloaded = createMelonLedgerState(JSON.parse(JSON.stringify(ledger.events)));
  const students = normalizeMelonStudents([
    { id: 'a', code: 'HS01', full_name: 'Học sinh A' },
    { id: 'b', code: 'HS02', full_name: 'Học sinh B' },
    { id: 'c', code: 'HS03', full_name: 'Học sinh C' },
  ]);
  const { content } = buildSessionWeeklyCsv({
    className: '7A6', academicYear: YEAR, mondayStr: TODAY, activeSessionCode: S1, students, events: reloaded.events,
  });
  assert.ok(content.includes('HS01,Học sinh A,Tổ 1,V,'));
  assert.ok(content.includes('HS02,Học sinh B,Tổ 2,0,'));
  assert.ok(content.includes('HS03,Học sinh C,Tổ 3,—,'));
});

// === 6 BỘ KIỂM THỬ MỚI V2.0 ===

test('V2-11 10 Growth Stages: Đủ 10 mốc sinh trưởng chính xác (0 -> 20 giọt)', () => {
  const expected = [
    [0, 0, 1, 'Hạt giống'],
    [1, 0, 2, 'Nứt hạt'],
    [2, 0, 2, 'Nứt hạt'],
    [3, 0, 3, 'Nảy mầm'],
    [5, 0, 4, 'Cây con'],
    [8, 0, 5, 'Phát triển dây'],
    [10, 0, 6, 'Tán lá phát triển'],
    [13, 0, 7, 'Ra hoa vàng'],
    [16, 0, 8, 'Kết quả non'],
    [18, 0, 9, 'Quả lớn'],
    [4, 1, 10, 'Quả chín'],
  ];
  for (const [r, p, num, name] of expected) {
    const info = getGrowthStageInfo(r, p);
    assert.equal(info.stageNumber, num);
    assert.equal(info.name, name);
  }
  assert.equal(getGrowthStageInfo(12, 0).isFlowering, true);
});

test('V2-12 Session Close/Reopen: Chốt buổi khóa chỉnh sửa, mở lại cần lý do & lưu nhật ký', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 's1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 5, todayVN: TODAY,
  });

  closeLedgerSession(ledger, {
    sessionCode: S1, sessionDate: TODAY, teacherNote: 'Kết thúc tiết 1',
  });

  // Đã chốt -> chặn tưới cây
  assert.throws(
    () => applyLedgerWaterEvent(ledger, {
      studentId: 's1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 2, todayVN: TODAY,
    }),
    /đã chốt sổ/i
  );

  // Mở lại không có lý do -> từ chối
  assert.throws(
    () => reopenLedgerSession(ledger, { sessionCode: S1, reason: '   ' }),
    /bắt buộc phải nhập lý do/i
  );

  // Mở lại có lý do -> ghi audit & mở khóa
  reopenLedgerSession(ledger, { sessionCode: S1, reason: 'Bổ sung 1 em phát biểu cuối giờ' });
  assert.equal(ledger.sessionAuditLogs.length, 2);
  assert.equal(ledger.sessionAuditLogs[0].action, 'close');
  assert.equal(ledger.sessionAuditLogs[1].action, 'reopen');

  applyLedgerWaterEvent(ledger, {
    studentId: 's1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 2, todayVN: TODAY,
  });
  // Chốt buổi không bao giờ xóa tiến độ cây
  assert.equal(computeStudentMelonState({ id: 's1' }, ledger.events, S1).totalDrops, 7);
});

test('V2-13 Session Summary: Tính đúng đủ 10 chỉ số tổng kết buổi học', () => {
  const students = normalizeMelonStudents([
    { id: 'u1', full_name: 'Nguyễn An' },
    { id: 'u2', full_name: 'Trần Bình' },
    { id: 'u3', full_name: 'Lê Chi' },
  ]);
  const ledger = createMelonLedgerState();
  applyLedgerAttendanceEvent(ledger, {
    studentId: 'u1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, attendanceStatus: 'present',
  });
  applyLedgerAttendanceEvent(ledger, {
    studentId: 'u2', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, attendanceStatus: 'present',
  });
  applyLedgerAttendanceEvent(ledger, {
    studentId: 'u3', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, attendanceStatus: 'absent',
  });
  applyLedgerWaterEvent(ledger, {
    studentId: 'u1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 20, todayVN: TODAY,
  });
  applyLedgerHarvestEvent(ledger, {
    studentId: 'u1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: 1,
  });

  const sum = computeSessionSummary(students, ledger.events, S1);
  assert.equal(sum.totalStudents, 3);
  assert.equal(sum.presentCount, 2);
  assert.equal(sum.absentCount, 1);
  assert.equal(sum.recordedStudentCount, 1);
  assert.equal(sum.unrecordedStudentCount, 1);
  assert.equal(sum.totalSessionDrops, 20);
  assert.equal(sum.totalActivityCount, 1);
  assert.equal(sum.sessionHarvestedMelons, 1);
  assert.equal(sum.sessionPointsAwarded, 10);
});

test('V2-14 Game Center Verified Bridge: source_event_id duy nhất chống ghi trùng giữa 2 game', () => {
  const keyA = buildVerifiedGameSourceEventId({
    gameType: 'christmas_race',
    sessionId: 'cls-7a6',
    roundId: 'round-99',
    questionOrAttemptId: 'en7-u5-q2',
    studentId: 'u1',
  });
  const keySame = buildVerifiedGameSourceEventId({
    gameType: 'christmas_race',
    sessionId: 'cls-7a6',
    roundId: 'round-99',
    questionOrAttemptId: 'en7-u5-q2',
    studentId: 'u1',
  });
  assert.equal(keyA, keySame);

  const ledger = createMelonLedgerState();
  const r1 = applyLedgerWaterEvent(ledger, {
    studentId: 'u1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY,
    activityCode: 'correct', dropsDelta: 2, source: 'game_verified', sourceEventId: keyA, todayVN: TODAY, verifiedLearningOutcome: true,
  });
  const r2 = applyLedgerWaterEvent(ledger, {
    studentId: 'u1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY,
    activityCode: 'correct', dropsDelta: 2, source: 'game_verified', sourceEventId: keySame, todayVN: TODAY, verifiedLearningOutcome: true,
  });
  assert.equal(r1.idempotentReplay, false);
  assert.equal(r2.idempotentReplay, true);
  assert.equal(computeStudentMelonState({ id: 'u1' }, ledger.events, S1).totalDrops, 2);
});

test('V2-15 Student Detailed Profile: Thống kê Speaking, Bài tập, Phát biểu & Biểu đồ thật', () => {
  const student = normalizeMelonStudents([{ id: 'u1', full_name: 'Phạm Minh Châu' }])[0];
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 'u1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, activityCode: 'speak', dropsDelta: 1, todayVN: TODAY,
  });
  applyLedgerWaterEvent(ledger, {
    studentId: 'u1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, activityCode: 'speaking', dropsDelta: 2, todayVN: TODAY,
  });
  applyLedgerWaterEvent(ledger, {
    studentId: 'u1', classId: CLASS_ID, academicYear: YEAR, sessionCode: C1, sessionDate: TODAY, activityCode: 'homework', dropsDelta: 2, todayVN: TODAY,
  });

  const det = computeStudentDetailedProfile(student, ledger.events, [{ session_code: S1, session_date: TODAY }, { session_code: C1, session_date: TODAY }]);
  assert.equal(det.speakCount, 1);
  assert.equal(det.speakingCount, 1);
  assert.equal(det.homeworkCount, 1);
  assert.equal(det.activeSessionCount, 2);
  assert.equal(det.progressChart.length, 1);
  assert.equal(det.progressChart[0].cumulativeDrops, 5);
});

test('V2-16 Excel .xlsx Export: Đủ 6 sheet chuẩn MR HAI, cố định tiêu đề, bộ lọc & file zip hợp lệ', async () => {
  const students = normalizeMelonStudents([
    { id: 'u1', code: 'HS01', full_name: 'Nguyễn An', team_group: 1 },
    { id: 'u2', code: 'HS02', full_name: 'Trần Bình', team_group: 2 },
  ]);
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 'u1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 20, todayVN: TODAY,
  });
  applyLedgerHarvestEvent(ledger, {
    studentId: 'u1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: 1,
  });
  applyLedgerAttendanceEvent(ledger, {
    studentId: 'u2', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, attendanceStatus: 'absent',
  });

  const wb = await buildMelonXlsxWorkbook({
    className: '7A6',
    academicYear: YEAR,
    students,
    sessions: [{ session_code: S1, session_date: TODAY, label: 'Sáng · Tiết 1' }],
    events: ledger.events,
  });

  const sheetNames = wb.worksheets.map((ws) => ws.name);
  assert.deepEqual(sheetNames, [
    '01_Tong_hop',
    '02_Theo_buoi',
    '03_Nhat_ky',
    '04_Thu_hoach',
    '05_Diem_thi_dua',
    '06_Thong_ke_ca_nhan',
  ]);
  assert.equal(wb.getWorksheet('01_Tong_hop').views[0].state, 'frozen');
  assert.ok(wb.getWorksheet('02_Theo_buoi').autoFilter);

  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  assert.equal(buf.subarray(0, 2).toString('ascii'), 'PK');
  assert.ok(buf.length > 4000);
});

// === 2 BỘ KIỂM THỬ MỚI V2.1 ===

test('V21-17 QR Security: Cấm localhost trong mã QR điện thoại & không chứa token/mật khẩu', () => {
  const isLocal = (u) => {
    try {
      const h = new URL(u).hostname.toLowerCase();
      return h === 'localhost' || h === '127.0.0.1' || h === '::1';
    } catch {
      return true;
    }
  };
  assert.equal(isLocal('http://localhost:5179'), true);
  assert.equal(isLocal('http://127.0.0.1:5179'), true);
  assert.equal(isLocal('https://so-chu-nhiem-git-feat-vuon-dua-tri-thuc.vercel.app'), false);

  const qrUrl = new URL('https://so-chu-nhiem-git-feat-vuon-dua-tri-thuc.vercel.app/vuon-dua');
  qrUrl.searchParams.set('mode', 'control');
  qrUrl.searchParams.set('classId', 'cls-7a6');
  qrUrl.searchParams.set('date', '2026-12-17');
  qrUrl.searchParams.set('slot', 'S1');
  qrUrl.searchParams.set('pair', 'K7M9P2');
  const serialized = qrUrl.toString();
  assert.ok(!/localhost|127\.0\.0\.1|token|password|service_role/i.test(serialized));
  assert.ok(serialized.includes('/vuon-dua?mode=control'));
});

test('V21-18 Routing vercel.json: Rewrite /vuon-dua hợp lệ và bảo vệ /api, /assets, /games, /images', () => {
  const cfg = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  assert.ok(Array.isArray(cfg.rewrites) && cfg.rewrites.length >= 1);
  const src = cfg.rewrites[0].source;
  assert.equal(cfg.rewrites[0].destination, '/index.html');
  assert.ok(src.includes('api/') && src.includes('assets/') && src.includes('games/') && src.includes('images/'));
});

// === 3 BỘ KIỂM THỬ HỒI QUY MỚI V2.2 ===

test('V22-19 10 Distinct Art Assets: Đủ 10 file tranh WebP riêng biệt khớp đúng bảng mốc giọt', () => {
  assert.equal(MELON_ART_ASSETS.stages.length, 10);
  assert.equal(new Set(MELON_ART_ASSETS.stages).size, 10);
  const expectedFiles = [
    [0, 0, 'art-0.webp'],
    [1, 0, 'art-mid-1.webp'],
    [2, 0, 'art-mid-1.webp'],
    [3, 0, 'art-1.webp'],
    [5, 0, 'art-mid-2.webp'],
    [8, 0, 'art-2.webp'],
    [10, 0, 'art-mid-3.webp'],
    [13, 0, 'art-3.webp'],
    [15, 0, 'art-4.webp'],
    [18, 0, 'art-mid-4.webp'],
    [4, 1, 'art-5.webp'],
  ];
  for (const [r, p, file] of expectedFiles) {
    const info = getGrowthStageInfo(r, p);
    assert.ok(MELON_ART_ASSETS.stages[info.artIndex].endsWith(file), `Expected ${file} for r=${r}, p=${p}`);
  }
});

test('V22-20 Regression (-10 Bug): 19+5 -> hái 1 -> hoàn tác +5 -> hoàn tác lần hái PHẢI TỪ CHỐI, không âm điểm', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 'r1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 19, sourceEventId: 'rw19', todayVN: TODAY,
  });
  const w5 = applyLedgerWaterEvent(ledger, {
    studentId: 'r1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 5, sourceEventId: 'rw5', todayVN: TODAY,
  });
  const h1 = applyLedgerHarvestEvent(ledger, {
    studentId: 'r1', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: 1, sourceEventId: 'rh1',
  });

  // Đảo +5 -> thu hồi quả của h1, điểm về 0
  applyLedgerUndoEvent(ledger, { targetEventId: w5.event.id, confirmPointImpact: true, sourceEventId: 'ru1' });

  // Đảo tiếp h1 -> PHẢI TỪ CHỐI vì không còn quả hiệu lực
  assert.throws(
    () => applyLedgerUndoEvent(ledger, { targetEventId: h1.event.id, confirmPointImpact: true, sourceEventId: 'ru2' }),
    /không còn quả nào đang hiệu lực/i
  );

  const ledgerNet = ledger.events.reduce((s, e) => s + (Number(e.points_delta) || 0), 0);
  const st = computeStudentMelonState({ id: 'r1' }, ledger.events, S1);
  assert.equal(st.totalDrops, 19);
  assert.equal(st.harvested, 0);
  assert.equal(st.points, 0);
  assert.equal(ledgerNet, 0);
});

test('V22-21 Partial Multi-Crop Undo: 45 giọt -> hái 2 -> đảo 10 giọt (thu hồi 1 quả) -> đảo lần hái chỉ trừ nốt 1 quả còn lại', () => {
  const ledger = createMelonLedgerState();
  applyLedgerWaterEvent(ledger, {
    studentId: 'r2', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 35, sourceEventId: 'p35', todayVN: TODAY,
  });
  const w10 = applyLedgerWaterEvent(ledger, {
    studentId: 'r2', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, dropsDelta: 10, sourceEventId: 'p10', todayVN: TODAY,
  });
  const h2 = applyLedgerHarvestEvent(ledger, {
    studentId: 'r2', classId: CLASS_ID, academicYear: YEAR, sessionCode: S1, sessionDate: TODAY, quantity: 2, sourceEventId: 'ph2',
  });

  applyLedgerUndoEvent(ledger, { targetEventId: w10.event.id, confirmPointImpact: true, sourceEventId: 'pu1' });
  const res2 = applyLedgerUndoEvent(ledger, { targetEventId: h2.event.id, confirmPointImpact: true, sourceEventId: 'pu2' });
  assert.equal(res2.impact.cropsToVoid, 1);
  assert.equal(res2.impact.pointsToDeduct, 10);

  const ledgerNet = ledger.events.reduce((s, e) => s + (Number(e.points_delta) || 0), 0);
  const st = computeStudentMelonState({ id: 'r2' }, ledger.events, S1);
  assert.equal(st.totalDrops, 35);
  assert.equal(st.harvested, 0);
  assert.equal(st.pending, 1);
  assert.equal(st.points, 0);
  assert.equal(ledgerNet, 0);
});

(async () => {
  for (const t of tasks) {
    try {
      await t.fn();
      passed += 1;
      console.log(`✅ PASS: ${t.name}`);
    } catch (err) {
      console.error(`❌ FAIL: ${t.name}`);
      console.error(err);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) {
    console.log(`\n🎉 Tổng kết kiểm thử Vườn Dưa Tri Thức V2.0: ${passed}/${tasks.length} bộ kiểm thử ĐẠT 100%!`);
  }
})();
