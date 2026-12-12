// Lưu trữ cấu hình, khôi phục lượt đua khi F5, lịch sử chơi & xuất CSV tiếng Việt đầy đủ dấu
// Tích hợp adapter Supabase an toàn với chống trùng round_id (không báo lưu DB nếu chưa xác nhận)

import { DEFAULT_PREFERENCES, DEFAULT_CHRISTMAS_GIFTS } from '../config/christmasConfig.js';

const PREFS_KEY = 'christmas_race_prefs_v1';
const ACTIVE_ROUND_KEY = 'christmas_race_active_round_v1';
const HISTORY_KEY = 'christmas_race_history_v1';
const GIFTS_KEY = 'christmas_race_gifts_v1';
const CALLED_CYCLE_PREFIX = 'christmas_race_called_';
const GENDER_OVERRIDE_PREFIX = 'christmas_race_gender_';

export function loadGenderOverrides(classId = 'default') {
  try {
    const raw = localStorage.getItem(`${GENDER_OVERRIDE_PREFIX}${classId || 'default'}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}

export function saveGenderOverrides(classId = 'default', map = {}) {
  try {
    localStorage.setItem(`${GENDER_OVERRIDE_PREFIX}${classId || 'default'}`, JSON.stringify(map));
  } catch (e) {}
}

export function loadPreferences(teacherKey = 'default') {
  try {
    const raw = localStorage.getItem(`${PREFS_KEY}_${teacherKey}`);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
  } catch (e) {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs, teacherKey = 'default') {
  try {
    localStorage.setItem(`${PREFS_KEY}_${teacherKey}`, JSON.stringify(prefs));
  } catch (e) {}
}

export function loadGiftPool() {
  try {
    const raw = localStorage.getItem(GIFTS_KEY);
    if (!raw) return DEFAULT_CHRISTMAS_GIFTS.map((g) => ({ ...g }));
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_CHRISTMAS_GIFTS.map((g) => ({ ...g }));
  } catch (e) {
    return DEFAULT_CHRISTMAS_GIFTS.map((g) => ({ ...g }));
  }
}

export function saveGiftPool(gifts) {
  try {
    localStorage.setItem(GIFTS_KEY, JSON.stringify(gifts));
  } catch (e) {}
}

export function loadClassCalledCycle(classId = 'default') {
  try {
    const raw = localStorage.getItem(`${CALLED_CYCLE_PREFIX}${classId}`);
    if (!raw) return { cycleNumber: 1, calledIds: [] };
    const parsed = JSON.parse(raw);
    return {
      cycleNumber: Number(parsed.cycleNumber) || 1,
      calledIds: Array.isArray(parsed.calledIds) ? parsed.calledIds : [],
    };
  } catch (e) {
    return { cycleNumber: 1, calledIds: [] };
  }
}

export function saveClassCalledCycle(classId = 'default', data) {
  try {
    localStorage.setItem(`${CALLED_CYCLE_PREFIX}${classId}`, JSON.stringify(data));
  } catch (e) {}
}

// Lưu trạng thái lượt đua đang chạy để khôi phục chính xác thời gian & người thắng khi F5
export function saveActiveRoundSnapshot(snapshot) {
  try {
    if (!snapshot) {
      localStorage.removeItem(ACTIVE_ROUND_KEY);
      return;
    }
    localStorage.setItem(ACTIVE_ROUND_KEY, JSON.stringify(snapshot));
  } catch (e) {}
}

export function loadActiveRoundSnapshot(classId) {
  try {
    const raw = localStorage.getItem(ACTIVE_ROUND_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (classId && String(parsed.classId) !== String(classId)) return null;
    // Chỉ khôi phục các lượt trong vòng 2 giờ gần đây
    if (Date.now() - (parsed.savedAt || 0) > 2 * 3600 * 1000) {
      localStorage.removeItem(ACTIVE_ROUND_KEY);
      return null;
    }
    return parsed;
  } catch (e) {
    return null;
  }
}

export function clearActiveRoundSnapshot() {
  try {
    localStorage.removeItem(ACTIVE_ROUND_KEY);
  } catch (e) {}
}

export function loadRaceHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

/**
 * Lưu lịch sử lượt chơi với cơ chế chống ghi trùng tuyệt đối theo roundId.
 * Trả về { savedLocal, syncedDb, duplicate, error }
 */
export async function recordRaceHistoryEntry(entry, supabaseClient = null) {
  if (!entry || !entry.roundId) {
    return { savedLocal: false, syncedDb: false, duplicate: false };
  }

  const current = loadRaceHistory();
  const existingIdx = current.findIndex((item) => item.roundId === entry.roundId);
  let nextList;

  if (existingIdx >= 0) {
    // Cập nhật bổ sung thông tin trả lời câu hỏi / quà tặng / điểm cho đúng roundId, KHÔNG tạo dòng trùng
    nextList = [...current];
    nextList[existingIdx] = { ...nextList[existingIdx], ...entry };
  } else {
    nextList = [entry, ...current].slice(0, 250);
  }

  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(nextList));
  } catch (e) {}

  // Thử đồng bộ vào bảng game_rounds nếu dự án đã chạy migration Supabase (không báo thành công giả)
  let syncedDb = false;
  let dbError = null;
  if (supabaseClient && entry.classId && /^[0-9a-f-]{36}$/i.test(String(entry.classId))) {
    try {
      const { error } = await supabaseClient.from('game_rounds').upsert(
        {
          round_id: entry.roundId,
          game_type: 'christmas_race',
          game_mode: entry.mode,
          class_id: entry.classId,
          cycle_number: entry.cycleNumber || 1,
          duration_seconds: entry.durationSeconds || 10,
          participant_ids: entry.participantIds || [],
          winner_ids: entry.winnerIds || [],
          ranking: entry.ranking || [],
          remove_winner: Boolean(entry.removeWinner),
          question_id: entry.questionId || null,
          answer_result: entry.answerResult || null,
          points_awarded: Number(entry.pointsAwarded) || 0,
          reward: entry.rewardTitle || null,
          status: entry.status || 'completed',
          started_at: entry.startedAt,
          completed_at: entry.completedAt,
        },
        { onConflict: 'round_id' }
      );
      if (!error) {
        syncedDb = true;
      } else {
        dbError = error.message;
      }
    } catch (err) {
      dbError = err?.message || 'Mất kết nối mạng';
    }
  }

  return {
    savedLocal: true,
    syncedDb,
    duplicate: existingIdx >= 0,
    error: dbError,
  };
}

/**
 * Xuất lịch sử chơi ra file CSV tiếng Việt đầy đủ dấu (UTF-8 BOM để mở đẹp bằng Excel)
 */
export function buildHistoryCsv(entries = []) {
  const escapeCell = (val) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const headers = [
    'Ngày giờ',
    'Lớp',
    'Chế độ',
    'Thời gian (giây)',
    'Số HS tham gia',
    'Người chiến thắng',
    'Top 3',
    'Câu hỏi',
    'Kết quả trả lời',
    'Điểm thưởng',
    'Phần quà Giáng sinh',
  ];

  const rows = entries.map((e) => [
    e.completedAt ? new Date(e.completedAt).toLocaleString('vi-VN') : '',
    e.className || '',
    e.modeLabel || e.mode || '',
    e.durationSeconds || 0,
    e.participantCount || 0,
    (e.winnerNames || []).join('; '),
    (e.top3Names || []).join(' > '),
    e.questionText || '',
    e.answerResult || '',
    e.pointsAwarded || 0,
    e.rewardTitle || '',
  ]);

  const lines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  return '\uFEFF' + lines.join('\r\n');
}
