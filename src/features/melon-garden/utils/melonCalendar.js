// Bộ tiện ích lịch học cố định Thứ Hai – Thứ Bảy theo múi giờ Asia/Ho_Chi_Minh (UTC+7)
// Quy tắc bắt buộc: Chủ nhật mở lịch xem & cho chọn ngày, TUYỆT ĐỐI KHÔNG gộp Chủ nhật vào Thứ Bảy!

const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';
const DAY_MS = 86400000;

const WEEKDAY_NAMES_MON_TO_SAT = [
  { full: 'Thứ Hai', short: 'T2' },
  { full: 'Thứ Ba', short: 'T3' },
  { full: 'Thứ Tư', short: 'T4' },
  { full: 'Thứ Năm', short: 'T5' },
  { full: 'Thứ Sáu', short: 'T6' },
  { full: 'Thứ Bảy', short: 'T7' },
];

/**
 * Trả về ngày hiện tại dạng YYYY-MM-DD đúng theo múi giờ Asia/Ho_Chi_Minh
 */
export function getTodayVN(now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

/**
 * Chuyển YYYY-MM-DD thành timestamp UTC 00:00:00 an toàn (không lệ thuộc múi giờ máy)
 */
export function parseDateStrUTC(dateStr) {
  const match = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return Date.UTC(2026, 0, 1);
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function formatUtcTimestampToDateStr(utcMs) {
  return new Date(utcMs).toISOString().slice(0, 10);
}

export function addDaysToDateStr(dateStr, days) {
  return formatUtcTimestampToDateStr(parseDateStrUTC(dateStr) + days * DAY_MS);
}

/**
 * Trả về thứ trong tuần của ngày YYYY-MM-DD: 0 = Chủ nhật, 1 = Thứ Hai ... 6 = Thứ Bảy
 */
export function getDayOfWeekVN(dateStr) {
  return new Date(parseDateStrUTC(dateStr)).getUTCDay();
}

export function isSundayVN(dateStr) {
  return getDayOfWeekVN(dateStr) === 0;
}

export function isSaturdayVN(dateStr) {
  return getDayOfWeekVN(dateStr) === 6;
}

/**
 * Trả về ngày Thứ Hai (YYYY-MM-DD) của tuần chứa dateStr.
 * - T2..T7: lùi về Thứ Hai cùng tuần.
 * - Chủ nhật (0): thuộc tuần kết thúc bằng Chủ nhật đó (Thứ Hai = dateStr - 6 ngày),
 *   nhưng KHÔNG ép chọn Thứ Bảy!
 */
export function getWeekMondayVN(dateStr) {
  const dow = getDayOfWeekVN(dateStr); // 0..6
  const offsetFromMon = (dow + 6) % 7; // Mon=0, Tue=1, ..., Sat=5, Sun=6
  return addDaysToDateStr(dateStr, -offsetFromMon);
}

/**
 * Trả về danh sách cố định 6 ngày học Thứ Hai -> Thứ Bảy của tuần bắt đầu bằng mondayStr
 */
export function getWeekDaysMonToSat(mondayStr) {
  const normalizedMon = getWeekMondayVN(mondayStr);
  return WEEKDAY_NAMES_MON_TO_SAT.map((item, idx) => {
    const dateStr = addDaysToDateStr(normalizedMon, idx);
    return {
      index: idx,
      dateStr,
      weekdayLabel: item.full,
      shortWeekday: item.short,
      shortDate: formatShortVNDate(dateStr),
    };
  });
}

export function shiftWeekMonday(mondayStr, weekDelta) {
  return addDaysToDateStr(getWeekMondayVN(mondayStr), weekDelta * 7);
}

export function formatVNDate(dateStr) {
  const parts = String(dateStr || '').split('-');
  if (parts.length !== 3) return String(dateStr || '');
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatShortVNDate(dateStr) {
  const parts = String(dateStr || '').split('-');
  if (parts.length !== 3) return String(dateStr || '');
  return `${parts[2]}/${parts[1]}`;
}

export function getVietnameseWeekdayName(dateStr) {
  const dow = getDayOfWeekVN(dateStr);
  if (dow === 0) return 'Chủ Nhật';
  return WEEKDAY_NAMES_MON_TO_SAT[dow - 1]?.full || '';
}

/**
 * Kiểm tra dateStr có phải ngày cũ hơn hôm nay (Asia/Ho_Chi_Minh) hay không
 * Dùng để yêu cầu lý do khi ghi bổ sung buổi cũ
 */
export function isPastDateVN(dateStr, todayVN = getTodayVN()) {
  if (!dateStr) return false;
  return parseDateStrUTC(dateStr) < parseDateStrUTC(todayVN);
}

/**
 * Tạo mã buổi học duy nhất để tách nhiều buổi trong cùng 1 ngày
 * VD: 2026-12-14__S1, 2026-12-14__C1
 */
export function buildSessionCode(dateStr, slot = 'S1') {
  const safeSlot = String(slot || 'S1').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return `${dateStr}__${safeSlot || 'S1'}`;
}

export function parseSessionCode(sessionCode) {
  const [dateStr = '', slot = 'S1'] = String(sessionCode || '').split('__');
  return { dateStr, slot: slot || 'S1' };
}
