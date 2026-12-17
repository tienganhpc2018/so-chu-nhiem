// Cầu nối thưởng giọt nước đã xác minh từ MR HAI – GAME CENTER -> Vườn Dưa Tri Thức
// Quy định bắt buộc:
// - Được gọi tên ngẫu nhiên: 0 giọt (TUYỆT ĐỐI KHÔNG tự cộng!)
// - Trả lời đúng: +2 giọt
// - Trả lời câu hỏi khó / Tự sửa lỗi: +3 giọt
// - Hoàn thành nhiệm vụ xuất sắc: +5 giọt
// - Chống ghi trùng tuyệt đối bằng source_event_id theo (gameType, sessionId, roundId, questionOrAttemptId, studentId)

import { getAcademicYearFromDate } from '../config/melonConfig.js';
import { buildSessionCode, getTodayVN } from '../utils/melonCalendar.js';
import { buildVerifiedGameSourceEventId } from './melonLedgerEngine.js';
import { loadMelonGardenData, recordMelonActivity } from './melonStore.js';

export const GAME_VERIFIED_OUTCOME_DROPS = {
  random_call: 0,
  correct: 2,
  hard_question: 3,
  self_fix: 3,
  excellent_task: 5,
};

export const GAME_OUTCOME_LABELS = {
  correct: '+2 Trả lời đúng (Game)',
  hard_question: '+3 Câu hỏi khó (Game)',
  self_fix: '+3 Tự sửa lỗi (Game)',
  excellent_task: '+5 Nhiệm vụ xuất sắc (Game)',
};

export function resolveVerifiedGameDrops(outcomeType, customDrops = null) {
  if (outcomeType === 'random_call') return 0;
  if (Number.isInteger(customDrops) && customDrops > 0) return customDrops;
  return GAME_VERIFIED_OUTCOME_DROPS[outcomeType] || 0;
}

/**
 * Ghi nhận giọt nước từ kết quả học tập ĐÃ XÁC MINH của GAME 01 (Bộ Đội Hành Quân)
 * hoặc GAME 02 (Cuộc Đua Ông Già Noel).
 */
export async function awardVerifiedGameMelonDrops({
  classId,
  studentId,
  gameType, // 'army_march' | 'christmas_race'
  sessionId = 'live',
  roundId,
  questionOrAttemptId = 'q1',
  outcomeType = 'correct', // 'correct' | 'hard_question' | 'self_fix' | 'excellent_task'
  customDrops = null,
  teacherConfirmed = true,
  teacherProfile = null,
}) {
  if (!classId || !studentId) {
    return { ok: false, skipped: true, reason: 'Thiếu thông tin lớp hoặc học sinh.' };
  }

  if (!teacherConfirmed || outcomeType === 'random_call') {
    return {
      ok: false,
      skipped: true,
      drops: 0,
      reason: 'Không tự động thưởng giọt nước khi chỉ gọi tên ngẫu nhiên hoặc chưa xác minh.',
    };
  }

  const dropsDelta = resolveVerifiedGameDrops(outcomeType, customDrops);
  if (dropsDelta <= 0) {
    return { ok: false, skipped: true, drops: 0, reason: 'Số giọt thưởng hợp lệ phải > 0.' };
  }

  const todayVN = getTodayVN();
  const academicYear = getAcademicYearFromDate(todayVN);
  const sessionCode = buildSessionCode(todayVN, 'S1');
  const sourceEventId = buildVerifiedGameSourceEventId({
    gameType,
    sessionId,
    roundId: roundId || `r_${Date.now()}`,
    questionOrAttemptId,
    studentId,
  });

  const gameTitle =
    gameType === 'christmas_race'
      ? 'Cuộc Đua Ông Già Noel'
      : gameType === 'army_march'
      ? 'Bộ Đội Hành Quân'
      : 'Game Center';

  const activityCode =
    outcomeType === 'self_fix'
      ? 'self_fix'
      : outcomeType === 'excellent_task'
      ? 'present'
      : outcomeType === 'hard_question'
      ? 'hard_question'
      : 'correct';

  const label = `${GAME_OUTCOME_LABELS[outcomeType] || `+${dropsDelta} Giọt`} · ${gameTitle}`;

  const loaded = await loadMelonGardenData({ classId, academicYear, dateStr: todayVN });
  const res = await recordMelonActivity({
    mode: loaded.mode,
    currentEvents: loaded.events,
    currentSessions: loaded.sessions,
    classId,
    studentId,
    academicYear,
    sessionCode,
    sessionDate: todayVN,
    sessionSlot: 'S1',
    sessionLabel: 'Sáng · Tiết 1',
    activityCode,
    label,
    dropsDelta,
    source: 'game_verified',
    sourceEventId,
    reason: `Xác minh từ ${gameTitle} (lượt ${roundId || 'live'})`,
    recordedBy: teacherProfile?.id || 'teacher',
    actorRole: teacherProfile?.role || 'teacher',
    isAssignedTeacher: true,
    todayVN,
    verifiedLearningOutcome: true,
  });

  return {
    ok: true,
    drops: dropsDelta,
    sourceEventId,
    idempotentReplay: res.idempotentReplay,
    confirmedByServer: res.confirmedByServer,
    event: res.event,
  };
}
