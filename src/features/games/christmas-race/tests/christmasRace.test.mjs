// Bộ kiểm thử tự động cho GAME MODULE 02 – CUỘC ĐUA ÔNG GIÀ NOEL (CHRISTMAS RACE V1.0)
// Chạy bằng: node src/features/games/christmas-race/tests/christmasRace.test.mjs

import assert from 'node:assert/strict';
import {
  CountdownEngine,
  formatHHMMSS,
  clampDurationSeconds,
} from '../../shared/countdownEngine.js';
import {
  createFairRaceOutcome,
  detectStudentGender,
  getEligibleParticipants,
  normalizeParticipantsWithShortNames,
} from '../../shared/selectionEngine.js';
import { ChristmasRaceSimulation } from '../systems/raceSimulation.js';
import { buildHistoryCsv } from '../systems/christmasHistoryStore.js';
import { parseQuickTeacherQuestions } from '../config/englishQuestionBank.js';
import {
  buildTeacherQuestionsExport,
  extractGradePrefix,
  parseImportedTeacherQuestionsFile,
} from '../systems/teacherQuestionSync.js';

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`✅ PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`❌ FAIL: ${name}\n   -> ${err.message}`);
  }
}

function makeStudents(count) {
  const surnames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Võ', 'Đặng', 'Bùi'];
  const middles = ['Minh', 'Gia', 'Bảo', 'Ngọc', 'Phương', 'Thanh', 'Đức', 'Quỳnh'];
  const givens = ['Anh', 'Huy', 'Khang', 'Linh', 'Ngọc', 'Thảo', 'Vy', 'Long', 'Nhi', 'Phúc'];
  return Array.from({ length: count }, (_, i) => ({
    id: `st-${i + 1}`,
    full_name: `${surnames[i % surnames.length]} ${middles[(i * 3) % middles.length]} ${givens[(i * 7) % givens.length]}`,
    status: 'Present',
    team_group: (i % 4) + 1,
  }));
}

// 1. Countdown Engine: 5s, 10s, 30s, 60s, 300s (0 sai lệch tích lũy)
runTest('CountdownEngine: chính xác cho 5s, 10s, 30s, 60s, 300s và không drift', () => {
  for (const sec of [5, 10, 30, 60, 300]) {
    let clock = 1000;
    const engine = new CountdownEngine(sec, () => clock);
    assert.equal(formatHHMMSS(engine.remainingMs), formatHHMMSS(sec * 1000));
    engine.start();

    // Giả lập FPS chập chờn (nhảy bước không đều) trong toàn thời gian
    clock += Math.floor((sec * 1000) / 3);
    const mid = engine.tick();
    assert.equal(mid.remainingMs, sec * 1000 - Math.floor((sec * 1000) / 3));

    clock = 1000 + sec * 1000;
    const end = engine.tick();
    assert.equal(end.remainingMs, 0);
    assert.equal(end.status, 'FINISHED');
    assert.equal(end.formatted, '00:00:00');
  }
});

// 2. Countdown Engine: Pause, Resume, Restore sau F5, Clamp biên 1s..3600s
runTest('CountdownEngine: Pause/Resume/Restore chính xác & clamp 1s..3600s', () => {
  assert.equal(clampDurationSeconds(0), 1);
  assert.equal(clampDurationSeconds(99999), 3600);

  let clock = 5000;
  const engine = new CountdownEngine(20, () => clock);
  engine.start();
  clock += 6000; // còn 14s
  engine.pause();
  assert.equal(engine.tick().remainingMs, 14000);

  clock += 50000; // dừng 50 giây không làm trôi đồng hồ
  assert.equal(engine.tick().remainingMs, 14000);

  engine.resume();
  clock += 4000; // còn 10s
  assert.equal(engine.tick().remainingMs, 10000);

  // Restore từ snapshot sau F5
  const restored = new CountdownEngine(20, () => clock);
  restored.restore({ durationMs: 20000, remainingMs: 10000, status: 'PAUSED' });
  assert.equal(restored.status, 'PAUSED');
  assert.equal(restored.tick().remainingMs, 10000);
});

// 3. Selection Engine: Không chọn học sinh vắng & chống trùng (riêng + xuyên game)
runTest('SelectionEngine: loại HS vắng, chống trùng phiên & chống trùng xuyên game', () => {
  const list = [
    { id: '1', full_name: 'Nguyễn An', status: 'Present' },
    { id: '2', full_name: 'Trần Bình', status: 'Absent_NoPerm' },
    { id: '3', full_name: 'Lê Chi', status: 'Absent_Perm' },
    { id: '4', full_name: 'Phạm Dũng', status: 'Present' },
    { id: '5', full_name: 'Hoàng Em', status: 'Present' },
  ];
  const eligible = getEligibleParticipants({
    participants: list,
    calledIds: ['4'],
    removeWinner: true,
    crossGameCalledIds: ['5'],
    useCrossGameAntiRepeat: true,
  });
  assert.deepEqual(
    eligible.map((x) => x.id),
    ['1']
  );
});

// 4. Selection Engine: Multiple Winners (Top 3, Top 5, Top 10) không trùng người + danh sách rỗng
runTest('SelectionEngine: Multiple Winners không trùng & xử lý danh sách rỗng an toàn', () => {
  const empty = createFairRaceOutcome({ eligibleParticipants: [], winnerCount: 3 });
  assert.equal(empty.winners.length, 0);

  const list = makeStudents(13);
  const top5 = createFairRaceOutcome({ eligibleParticipants: list, winnerCount: 5 });
  assert.equal(top5.winners.length, 5);
  assert.equal(new Set(top5.winnerIds).size, 5);
  assert.deepEqual(top5.winnerIds, top5.rankingIds.slice(0, 5));

  // Yêu cầu Top 20 khi chỉ có 13 HS -> tự kẹp về 13
  const capped = createFairRaceOutcome({ eligibleParticipants: list, winnerCount: 20 });
  assert.equal(capped.winners.length, 13);
});

// 5. Selection Engine: Kiểm tra phân phối ngẫu nhiên đều qua 2000 lượt mô phỏng
runTest('SelectionEngine: phân phối ngẫu nhiên đồng đều trên 2.000 lượt (10 HS)', () => {
  const list = makeStudents(10);
  const counts = new Map(list.map((s) => [s.id, 0]));
  const trials = 2000;
  for (let i = 0; i < trials; i++) {
    const out = createFairRaceOutcome({ eligibleParticipants: list, winnerCount: 1 });
    const wid = out.winnerIds[0];
    counts.set(wid, (counts.get(wid) || 0) + 1);
  }
  const expected = trials / list.length; // 200
  for (const [id, c] of counts.entries()) {
    assert.ok(
      c >= expected * 0.65 && c <= expected * 1.35,
      `Phân phối lệch bất thường cho ${id}: ${c}/${expected}`
    );
  }
});

// 6. Xử lý tên tiếng Việt trùng tên chính & trùng cả tên đệm + xuất CSV UTF-8 BOM
runTest('Vietnamese Names & CSV: xử lý trùng tên và bảo toàn dấu tiếng Việt', () => {
  const dupes = [
    { id: 'a', full_name: 'Nguyễn Đức Anh' },
    { id: 'b', full_name: 'Trần Minh Anh' },
    { id: 'c', full_name: 'Phạm Đức Anh' },
    { id: 'd', full_name: 'Lê Bảo Ngọc' },
  ];
  const norm = normalizeParticipantsWithShortNames(dupes);
  assert.equal(norm[1].shortName, 'Minh Anh');
  assert.equal(norm[3].shortName, 'Ngọc');
  assert.notEqual(norm[0].shortName, norm[2].shortName);

  const csv = buildHistoryCsv([
    {
      completedAt: new Date().toISOString(),
      className: '7A6',
      modeLabel: 'Gọi tên ngẫu nhiên',
      durationSeconds: 10,
      participantCount: 4,
      winnerNames: ['Nguyễn Đức Anh'],
      top3Names: ['Nguyễn Đức Anh', 'Trần Minh Anh', 'Lê Bảo Ngọc'],
    },
  ]);
  assert.ok(csv.startsWith('\uFEFF'), 'CSV phải có UTF-8 BOM để mở Excel không lỗi dấu');
  assert.ok(csv.includes('Nguyễn Đức Anh'));
});

// 7. RaceSimulation: Kiểm thử 1, 5, 13, 20, 40, 60, 100 HS -> tiến 100%, người thắng về nhất đúng 00:00:00
runTest('RaceSimulation: 1, 5, 13, 20, 40, 60, 100 HS đều hợp lệ, 0 chạy lùi, đúng thứ hạng', () => {
  for (const count of [1, 5, 13, 20, 40, 60, 100]) {
    let clock = 0;
    const pool = normalizeParticipantsWithShortNames(makeStudents(count));
    const outcome = createFairRaceOutcome({ eligibleParticipants: pool, winnerCount: Math.min(3, count) });
    const sim = new ChristmasRaceSimulation({
      outcome,
      durationSeconds: 10,
      showIntro321: false,
      nowFn: () => clock,
    });
    sim.start();

    const prevX = new Map(sim.runners.map((r) => [r.id, r.x]));
    // Bước qua 100 frame từ 0s đến 10s
    for (let step = 1; step <= 100; step++) {
      clock = step * 100;
      sim.update(0.1, 1280, 720);
      for (const r of sim.runners) {
        assert.ok(
          r.x >= prevX.get(r.id) - 0.001,
          `Runner ${r.id} chạy lùi tại count=${count}, step=${step}`
        );
        prevX.set(r.id, r.x);
      }
    }

    assert.ok(sim.state === 'FINISHED' || sim.state === 'WINNER_REVEAL');
    const finalRank = sim.getLiveRanking();
    assert.equal(finalRank[0].id, outcome.winnerIds[0], `Top 1 không khớp ở count=${count}`);
    assert.equal(finalRank.length, count);
  }
});

// 8. Skip to Result, Pause/Resume & Restore sau F5 KHÔNG làm đổi người thắng
runTest('RaceSimulation: Pause/Resume, Tua nhanh & F5 Restore giữ nguyên người thắng', () => {
  let clock = 1000;
  const pool = normalizeParticipantsWithShortNames(makeStudents(25));
  const outcome = createFairRaceOutcome({ eligibleParticipants: pool, winnerCount: 1 });
  const sim = new ChristmasRaceSimulation({
    outcome,
    durationSeconds: 15,
    showIntro321: false,
    nowFn: () => clock,
  });
  sim.start();
  clock += 5000;
  sim.update(0.05, 1280, 720);
  sim.pause();
  const snap = sim.getSnapshot();

  // Giả lập F5 khôi phục trên instance mới
  const simRestored = new ChristmasRaceSimulation({
    outcome,
    durationSeconds: 15,
    showIntro321: false,
    nowFn: () => clock,
  });
  simRestored.restoreFromSnapshot(snap);
  assert.equal(simRestored.state, 'PAUSED');
  simRestored.skipToResult();
  assert.equal(simRestored.getLiveRanking()[0].id, outcome.winnerIds[0]);
});

// 9. Kiểm thử 20 lượt liên tiếp với chế độ Remove Winner trên lớp 20 HS (mỗi bạn gọi đúng 1 lần)
runTest('20 lượt chơi liên tiếp với Remove Winner gọi đủ 20/20 HS không trùng ai', () => {
  const list = normalizeParticipantsWithShortNames(makeStudents(20));
  const called = [];
  for (let r = 0; r < 20; r++) {
    const eligible = getEligibleParticipants({
      participants: list,
      calledIds: called,
      removeWinner: true,
    });
    assert.equal(eligible.length, 20 - r);
    const out = createFairRaceOutcome({ eligibleParticipants: eligible, winnerCount: 1 });
    called.push(out.winnerIds[0]);
  }
  assert.equal(new Set(called).size, 20);
  const afterAll = getEligibleParticipants({
    participants: list,
    calledIds: called,
    removeWinner: true,
  });
  assert.equal(afterAll.length, 0);
});

// 10. Phân biệt giới tính Nam/Nữ chính xác & phân tích nhanh câu hỏi của Thầy
runTest('Phân biệt HS Nam/Nữ (Ông Già Noel / Cô Bé Noel) & parse câu hỏi dán nhanh của Thầy', () => {
  assert.equal(detectStudentGender({ full_name: 'Nguyễn Thị Bảo Ngọc' }), 'female');
  assert.equal(detectStudentGender({ full_name: 'Trần Phương Thảo' }), 'female');
  assert.equal(detectStudentGender({ full_name: 'Phạm Minh Khang' }), 'male');
  assert.equal(detectStudentGender({ full_name: 'Lê Gia Huy', gender: 'Nữ' }), 'female');

  const parsed = parseQuickTeacherQuestions(
    'She ___ English well. | speak | speaks | speaking | spoke | B | Ngôi thứ 3 số ít\nWe ___ at home yesterday. | was | were | are | be | 2'
  );
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].correctIndex, 1);
  assert.equal(parsed[0].explanation, 'Ngôi thứ 3 số ít');
  assert.equal(parsed[1].correctIndex, 1);
});

// 11. Săn Quà Đường Đua: nhân vật nhặt quà + bật nhảy + giữ nguyên Top 1 công bằng ở vạch đích
runTest('Gift Hunt trên đường đua: nhặt được quà thưởng phụ mà không làm đổi người thắng', () => {
  let clock = 0;
  const pool = normalizeParticipantsWithShortNames(makeStudents(20));
  const outcome = createFairRaceOutcome({ eligibleParticipants: pool, winnerCount: 1 });
  let pickupCalls = 0;
  const sim = new ChristmasRaceSimulation({
    outcome,
    durationSeconds: 20,
    showIntro321: false,
    giftHuntEnabled: true,
    nowFn: () => clock,
    callbacks: {
      onGiftPickup: () => {
        pickupCalls += 1;
      },
    },
  });
  assert.ok(sim.trackGifts.length >= 8);
  sim.start();
  for (let step = 1; step <= 200; step++) {
    clock = step * 100;
    sim.update(0.1, 1280, 720);
  }
  assert.ok(pickupCalls > 0, 'Phải có ít nhất 1 nhân vật nhặt được hộp quà trên đường đua');
  assert.ok(sim.getGiftHuntLeaders().length > 0, 'Phải có Vua Săn Quà');
  assert.equal(sim.getLiveRanking()[0].id, outcome.winnerIds[0], 'Săn quà không được đổi Top 1');
});

// 12. Xuất / Nhập bộ câu hỏi của Thầy (.json và .txt) bảo toàn 100% tiếng Việt & đáp án
runTest('Teacher Question Export/Import (.json & .txt) bảo toàn dữ liệu 100%', () => {
  const sample = [
    {
      id: 'q-1',
      question: 'She usually ___ to school.',
      options: ['go', 'goes', 'going', 'went'],
      correctIndex: 1,
      explanation: 'Thì Hiện tại đơn ngôi 3 số ít',
      skill: 'Grammar',
      unit: 'Unit 1',
    },
  ];
  const jsonStr = buildTeacherQuestionsExport(sample, 'json');
  const fromJson = parseImportedTeacherQuestionsFile(jsonStr);
  assert.equal(fromJson.length, 1);
  assert.equal(fromJson[0].correctIndex, 1);
  assert.equal(fromJson[0].explanation, 'Thì Hiện tại đơn ngôi 3 số ít');

  const txtStr = buildTeacherQuestionsExport(sample, 'txt');
  const fromTxt = parseImportedTeacherQuestionsFile(txtStr);
  assert.equal(fromTxt.length, 1);
  assert.equal(fromTxt[0].correctIndex, 1);
  assert.equal(fromTxt[0].options[1], 'goes');
});

// 13. Trích khối lớp (7A6 -> 7, Lớp 8B2 -> 8), Picture Vocabulary imageUrl & bong bóng thoại hài hước
runTest('Trích khối lớp cùng khối, Picture Vocabulary imageUrl & Speech Bubbles đường đua', () => {
  assert.equal(extractGradePrefix('7A6'), '7');
  assert.equal(extractGradePrefix('Lớp 8B2'), '8');
  assert.equal(extractGradePrefix('9/1'), '9');

  const withImg = [
    {
      id: 'q-img',
      question: 'What is this animal?',
      options: ['Reindeer', 'Bear', 'Fox', 'Owl'],
      correctIndex: 0,
      imageUrl: 'https://example.com/reindeer.jpg',
    },
  ];
  const parsed = parseImportedTeacherQuestionsFile(buildTeacherQuestionsExport(withImg, 'json'));
  assert.equal(parsed[0].imageUrl, 'https://example.com/reindeer.jpg');
  assert.equal(parsed[0].type, 'Picture Vocabulary');
});

console.log(`\n=== KẾT QUẢ KIỂM THỬ CHRISTMAS RACE: ${passed} PASS / ${failed} FAIL ===`);
if (failed > 0) process.exit(1);
