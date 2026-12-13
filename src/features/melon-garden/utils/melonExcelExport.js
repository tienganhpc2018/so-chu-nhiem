// Xuất báo cáo Excel (CSV UTF-8 BOM mở trực tiếp chuẩn tiếng Việt trong Excel)
// Quy tắc bắt buộc: phân biệt rõ ràng:
// - 'V'  = Vắng mặt
// - '0'  = Có mặt nhưng chưa cộng giọt nào (0 giọt)
// - '—'  = Chưa điểm danh / chưa có dữ liệu buổi đó

import {
  computeStudentDaySummary,
  computeStudentMelonState,
} from '../systems/melonLedgerEngine.js';
import { formatVNDate, getWeekDaysMonToSat } from './melonCalendar.js';

function csvEscape(val) {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvContent(headers, rows) {
  const bom = '\uFEFF';
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(','));
  }
  return bom + lines.join('\r\n');
}

function triggerDownloadCsv(filename, content) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Định dạng ô dữ liệu buổi học phân biệt rạch ròi V / 0 / —
 */
export function formatWeeklyCellValue(attendanceStatus, drops) {
  if (attendanceStatus === 'absent') return 'V';
  if (attendanceStatus === 'present') return String(drops);
  return drops > 0 ? String(drops) : '—';
}

/**
 * 1. Tạo dữ liệu & xuất Excel theo buổi / tuần (T2..T7)
 */
export function buildSessionWeeklyCsv({
  className,
  academicYear,
  mondayStr,
  activeSessionCode,
  students,
  events,
  attendanceMapByDate = {},
}) {
  const weekDays = getWeekDaysMonToSat(mondayStr);
  const headers = [
    'STT',
    'Mã HS',
    'Họ và tên',
    'Tổ',
    ...weekDays.map((d) => `${d.shortWeekday} (${d.shortDate})`),
    'Giọt buổi đang xem',
    'Tổng giọt lũy kế',
    'Quả chín chờ hái',
    'Giọt dư vụ mới',
    'Quả đã hái',
    'Điểm thi đua',
  ];

  const rows = students.map((st, idx) => {
    const state = computeStudentMelonState(st, events, activeSessionCode);
    const dayCells = weekDays.map((d) => {
      const fallback = attendanceMapByDate[d.dateStr]?.[String(st.id)] || 'unmarked';
      const summary = computeStudentDaySummary(st.id, events, d.dateStr, fallback);
      return formatWeeklyCellValue(summary.attendanceStatus, summary.dayDrops);
    });

    const activeCell = formatWeeklyCellValue(state.attendanceStatus, state.sessionDrops);

    return [
      idx + 1,
      st.code,
      st.fullName,
      `Tổ ${st.teamGroup}`,
      ...dayCells,
      activeCell,
      state.totalDrops,
      state.pending,
      state.remainder,
      state.harvested,
      state.points,
    ];
  });

  return {
    filename: `VuonDua_SoTuan_${className}_${academicYear}_${mondayStr}.csv`,
    content: buildCsvContent(headers, rows),
  };
}

/**
 * 2. Xuất Excel Nhật ký cá nhân (của 1 học sinh hoặc toàn lớp)
 */
export function buildPersonalLogCsv({ className, academicYear, students, events, studentId = null }) {
  const studentMap = new Map(students.map((s) => [String(s.id), s]));
  const filtered = studentId
    ? events.filter((e) => String(e.student_id) === String(studentId))
    : events;

  const headers = [
    'Thời điểm',
    'Ngày học',
    'Mã buổi',
    'Họ và tên',
    'Loại sự kiện',
    'Nội dung',
    'Giọt (+/-)',
    'Quả (+/-)',
    'Điểm (+/-)',
    'Nguồn',
    'Lý do / Ghi chú',
    'Mã chống trùng',
  ];

  const rows = filtered
    .slice()
    .reverse()
    .map((ev) => {
      const st = studentMap.get(String(ev.student_id));
      return [
        ev.created_at ? new Date(ev.created_at).toLocaleString('vi-VN') : '',
        formatVNDate(ev.session_date),
        ev.session_code || '',
        st?.fullName || ev.student_id,
        ev.event_type,
        ev.label || '',
        ev.drops_delta ?? 0,
        ev.harvest_delta ?? 0,
        ev.points_delta ?? 0,
        ev.source || 'manual',
        ev.reason || '',
        ev.source_event_id || '',
      ];
    });

  const targetName = studentId ? (studentMap.get(String(studentId))?.code || 'CaNhan') : 'ToanLop';
  return {
    filename: `VuonDua_NhatKy_${className}_${targetName}_${academicYear}.csv`,
    content: buildCsvContent(headers, rows),
  };
}

/**
 * 3. Xuất Excel Sổ thu hoạch & điểm thi đua
 */
export function buildHarvestLedgerCsv({ className, academicYear, students, events }) {
  const studentMap = new Map(students.map((s) => [String(s.id), s]));
  const harvestEvents = events.filter(
    (e) => e.event_type === 'harvest' || (e.event_type === 'undo' && (Number(e.harvest_delta) || 0) !== 0)
  );

  const headers = [
    'Thời điểm thu hoạch',
    'Ngày học',
    'Mã buổi',
    'Họ và tên',
    'Số quả (+/-)',
    'Điểm thi đua (+/-)',
    'Mô tả giao dịch',
    'Ghi chú',
    'Mã giao dịch',
  ];

  const rows = harvestEvents
    .slice()
    .reverse()
    .map((ev) => {
      const st = studentMap.get(String(ev.student_id));
      return [
        ev.created_at ? new Date(ev.created_at).toLocaleString('vi-VN') : '',
        formatVNDate(ev.session_date),
        ev.session_code || '',
        st?.fullName || ev.student_id,
        ev.harvest_delta ?? 0,
        ev.points_delta ?? 0,
        ev.label || '',
        ev.reason || '',
        ev.source_event_id || '',
      ];
    });

  return {
    filename: `VuonDua_ThuHoach_${className}_${academicYear}.csv`,
    content: buildCsvContent(headers, rows),
  };
}

export function exportSessionWeeklyExcel(params) {
  const { filename, content } = buildSessionWeeklyCsv(params);
  triggerDownloadCsv(filename, content);
}

export function exportPersonalLogExcel(params) {
  const { filename, content } = buildPersonalLogCsv(params);
  triggerDownloadCsv(filename, content);
}

export function exportHarvestLedgerExcel(params) {
  const { filename, content } = buildHarvestLedgerCsv(params);
  triggerDownloadCsv(filename, content);
}
