// Xuất báo cáo Excel chuẩn định dạng .xlsx gồm đúng 6 sheet theo chuẩn MR HAI V2.0
// Lazy-load ExcelJS khi giáo viên bấm xuất để giữ gói tải ban đầu của LMS siêu nhẹ!

import {
  computeStudentDetailedProfile,
  computeStudentMelonState,
  computeStudentSessionSummary,
} from '../systems/melonLedgerEngine.js';
import { formatShortVNDate, formatVNDate } from './melonCalendar.js';
import { formatWeeklyCellValue } from './melonExcelExport.js';

function styleHeaderBanner(ws, title, subtitle, colCount) {
  const lastCol = Math.max(2, colCount);
  ws.mergeCells(1, 1, 1, lastCol);
  ws.mergeCells(2, 1, 2, lastCol);

  const r1 = ws.getCell(1, 1);
  r1.value = title;
  r1.font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF104735' } };
  r1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 26;

  const r2 = ws.getCell(2, 1);
  r2.value = subtitle;
  r2.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF184837' } };
  r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF6F4DF' } };
  r2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 20;
}

function finalizeSheet(ws, headerRowIdx, headers, colWidths = []) {
  const headerRow = ws.getRow(headerRowIdx);
  headerRow.values = headers;
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF104735' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7EFE0' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFC5D3B8' } },
      bottom: { style: 'medium', color: { argb: 'FF187451' } },
      left: { style: 'thin', color: { argb: 'FFC5D3B8' } },
      right: { style: 'thin', color: { argb: 'FFC5D3B8' } },
    };
  });

  // Cố định hàng tiêu đề + bật bộ lọc
  ws.views = [{ state: 'frozen', ySplit: headerRowIdx }];
  ws.autoFilter = {
    from: { row: headerRowIdx, column: 1 },
    to: { row: headerRowIdx, column: headers.length },
  };

  colWidths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

function styleSummaryRow(row) {
  row.height = 22;
  row.eachCell((cell) => {
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF523C09' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF1C8' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FFE4AC39' } },
      bottom: { style: 'medium', color: { argb: 'FFE4AC39' } },
      left: { style: 'thin', color: { argb: 'FFE4AC39' } },
      right: { style: 'thin', color: { argb: 'FFE4AC39' } },
    };
  });
}

/**
 * Xây dựng Excel Workbook đủ 6 sheet chuẩn theo đặc tả MR HAI V2.0
 */
export async function buildMelonXlsxWorkbook({
  className = '',
  academicYear = '2026-2027',
  dateRangeLabel = 'Cả năm học',
  students = [],
  sessions = [],
  events = [],
  attendanceMapByDate = {},
  teacherNotesMap = {},
}) {
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default || ExcelJSModule;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'MR HAI LMS - Vườn dưa tri thức';
  wb.created = new Date();

  const exportedAt = new Date().toLocaleString('vi-VN');
  const subtitle = `Lớp ${className} · Năm học ${academicYear} · Phạm vi: ${dateRangeLabel} · Ngày xuất: ${exportedAt}`;
  const studentMap = new Map(students.map((s) => [String(s.id), s]));

  // Sắp xếp danh sách buổi duy nhất theo thứ tự thời gian
  const sessionMap = new Map();
  for (const s of sessions) {
    sessionMap.set(s.session_code, s);
  }
  for (const ev of events) {
    if (ev.session_code && !sessionMap.has(ev.session_code)) {
      sessionMap.set(ev.session_code, {
        session_code: ev.session_code,
        session_date: ev.session_date,
        label: ev.session_code,
      });
    }
  }
  const orderedSessions = Array.from(sessionMap.values()).sort((a, b) =>
    String(a.session_code).localeCompare(String(b.session_code))
  );

  // =========================================================================
  // SHEET 1: 01_Tong_hop
  // =========================================================================
  const ws1 = wb.addWorksheet('01_Tong_hop');
  const h1 = [
    'STT',
    'Mã HS',
    'Họ và tên',
    'Tổ',
    'Tổng số buổi',
    'Số buổi có mặt',
    'Tổng giọt nước',
    'Quả đã thu hoạch',
    'Quả đang chờ',
    'Giọt nước dư',
    'Tổng điểm thi đua',
    'Giai đoạn',
    'Nhận xét giáo viên',
  ];
  styleHeaderBanner(ws1, 'MR HAI – VƯỜN DƯA TRI THỨC · BÁO CÁO TỔNG HỢP', subtitle, h1.length);
  finalizeSheet(ws1, 4, h1, [6, 10, 26, 8, 13, 14, 15, 16, 13, 13, 16, 20, 32]);

  let sumDrops = 0;
  let sumHarvested = 0;
  let sumPending = 0;
  let sumPoints = 0;

  students.forEach((st, idx) => {
    const det = computeStudentDetailedProfile(st, events, orderedSessions, attendanceMapByDate);
    const latestNote = (teacherNotesMap[st.id] || [])[0]?.note || '';
    sumDrops += det.totalDrops;
    sumHarvested += det.harvested;
    sumPending += det.pending;
    sumPoints += det.points;
    ws1.addRow([
      idx + 1,
      st.code,
      st.fullName,
      `Tổ ${st.teamGroup}`,
      orderedSessions.length,
      det.presentSessionCount,
      det.totalDrops,
      det.harvested,
      det.pending,
      det.remainder,
      det.points,
      `GĐ ${det.stageNumber}/10 · ${det.stageName}`,
      latestNote,
    ]);
  });
  const sumRow1 = ws1.addRow([
    '',
    '',
    `TỔNG CỘNG (${students.length} HS)`,
    '',
    orderedSessions.length,
    '',
    sumDrops,
    sumHarvested,
    sumPending,
    '',
    sumPoints,
    '',
    '',
  ]);
  styleSummaryRow(sumRow1);

  // =========================================================================
  // SHEET 2: 02_Theo_buoi (Ma trận nhiều buổi — phân biệt V / 0 / —)
  // =========================================================================
  const ws2 = wb.addWorksheet('02_Theo_buoi');
  const sessionHeaders = orderedSessions.map((s, i) => `B${i + 1} (${formatShortVNDate(s.session_date)})`);
  const h2 = [
    'STT',
    'Họ và tên',
    'Tổ',
    ...sessionHeaders,
    'Tổng giọt',
    'Quả đã hái',
    'Quả chờ',
    'Giọt dư',
    'Điểm thi đua',
  ];
  styleHeaderBanner(
    ws2,
    'MR HAI – BẢNG THEO DÕI THEO BUỔI (V = Vắng · 0 = Có mặt 0 giọt · — = Chưa có dữ liệu)',
    subtitle,
    h2.length
  );
  finalizeSheet(ws2, 4, h2, [6, 26, 8, ...sessionHeaders.map(() => 12), 11, 11, 10, 10, 13]);

  const sessionTotals = new Array(orderedSessions.length).fill(0);
  students.forEach((st, idx) => {
    const stState = computeStudentMelonState(st, events, '');
    const cells = orderedSessions.map((s, sIdx) => {
      const fb = attendanceMapByDate[s.session_date]?.[st.id] || 'unmarked';
      const sum = computeStudentSessionSummary(st.id, events, s.session_code, fb);
      sessionTotals[sIdx] += sum.sessionDrops;
      return formatWeeklyCellValue(sum.attendanceStatus, sum.sessionDrops);
    });
    ws2.addRow([
      idx + 1,
      st.fullName,
      `Tổ ${st.teamGroup}`,
      ...cells,
      stState.totalDrops,
      stState.harvested,
      stState.pending,
      stState.remainder,
      stState.points,
    ]);
  });
  const sumRow2 = ws2.addRow([
    '',
    'TỔNG GIỌT TOÀN LỚP',
    '',
    ...sessionTotals,
    sumDrops,
    sumHarvested,
    sumPending,
    '',
    sumPoints,
  ]);
  styleSummaryRow(sumRow2);

  // =========================================================================
  // SHEET 3: 03_Nhat_ky
  // =========================================================================
  const ws3 = wb.addWorksheet('03_Nhat_ky');
  const h3 = [
    'STT',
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
  styleHeaderBanner(ws3, 'MR HAI – NHẬT KÝ HOẠT ĐỘNG CHI TIẾT', subtitle, h3.length);
  finalizeSheet(ws3, 4, h3, [6, 19, 12, 16, 24, 13, 30, 11, 11, 11, 16, 26, 26]);

  events
    .slice()
    .reverse()
    .forEach((ev, idx) => {
      const st = studentMap.get(String(ev.student_id));
      ws3.addRow([
        idx + 1,
        ev.created_at ? new Date(ev.created_at).toLocaleString('vi-VN') : '',
        formatVNDate(ev.session_date),
        ev.session_code || '',
        st?.fullName || ev.student_id,
        ev.event_type,
        ev.label || '',
        Number(ev.drops_delta) || 0,
        Number(ev.harvest_delta) || 0,
        Number(ev.points_delta) || 0,
        ev.source || 'manual',
        ev.reason || '',
        ev.source_event_id || '',
      ]);
    });

  // =========================================================================
  // SHEET 4: 04_Thu_hoach
  // =========================================================================
  const ws4 = wb.addWorksheet('04_Thu_hoach');
  const h4 = ['STT', 'Thời điểm', 'Ngày học', 'Mã buổi', 'Họ và tên', 'Số quả (+/-)', 'Điểm (+/-)', 'Mô tả', 'Mã giao dịch'];
  styleHeaderBanner(ws4, 'MR HAI – SỔ THU HOẠCH QUẢ DƯA', subtitle, h4.length);
  finalizeSheet(ws4, 4, h4, [6, 19, 12, 16, 24, 13, 13, 34, 26]);

  const harvestList = events.filter(
    (e) => e.event_type === 'harvest' || (e.event_type === 'undo' && (Number(e.harvest_delta) || 0) !== 0)
  );
  let totalH4 = 0;
  let totalP4 = 0;
  harvestList
    .slice()
    .reverse()
    .forEach((ev, idx) => {
      const st = studentMap.get(String(ev.student_id));
      const hDelta = Number(ev.harvest_delta) || 0;
      const pDelta = Number(ev.points_delta) || 0;
      totalH4 += hDelta;
      totalP4 += pDelta;
      ws4.addRow([
        idx + 1,
        ev.created_at ? new Date(ev.created_at).toLocaleString('vi-VN') : '',
        formatVNDate(ev.session_date),
        ev.session_code || '',
        st?.fullName || ev.student_id,
        hDelta,
        pDelta,
        ev.label || '',
        ev.source_event_id || '',
      ]);
    });
  styleSummaryRow(ws4.addRow(['', '', '', '', 'TỔNG THU HOẠCH', totalH4, totalP4, '', '']));

  // =========================================================================
  // SHEET 5: 05_Diem_thi_dua
  // =========================================================================
  const ws5 = wb.addWorksheet('05_Diem_thi_dua');
  const h5 = ['STT', 'Thời điểm', 'Họ và tên', 'Nguồn điểm', 'Điểm (+/-)', 'Lý do / Diễn giải', 'Mã đối chiếu gốc'];
  styleHeaderBanner(ws5, 'MR HAI – SỔ GIAO DỊCH ĐIỂM THI ĐUA (ĐỒNG BỘ SỔ NỀ NẾP 4.0)', subtitle, h5.length);
  finalizeSheet(ws5, 4, h5, [6, 19, 24, 22, 13, 36, 26]);

  const pointEvents = events.filter((e) => (Number(e.points_delta) || 0) !== 0);
  let totalP5 = 0;
  pointEvents
    .slice()
    .reverse()
    .forEach((ev, idx) => {
      const st = studentMap.get(String(ev.student_id));
      const p = Number(ev.points_delta) || 0;
      totalP5 += p;
      ws5.addRow([
        idx + 1,
        ev.created_at ? new Date(ev.created_at).toLocaleString('vi-VN') : '',
        st?.fullName || ev.student_id,
        ev.event_type === 'undo' ? 'MELON_GARDEN_UNDO' : 'MELON_GARDEN_HARVEST',
        p,
        ev.reason ? `${ev.label} (${ev.reason})` : ev.label,
        ev.reversed_event_id || ev.id,
      ]);
    });
  styleSummaryRow(ws5.addRow(['', '', 'TỔNG ĐIỂM THI ĐUA RÒNG', '', totalP5, '', '']));

  // =========================================================================
  // SHEET 6: 06_Thong_ke_ca_nhan
  // =========================================================================
  const ws6 = wb.addWorksheet('06_Thong_ke_ca_nhan');
  const h6 = [
    'STT',
    'Họ và tên',
    'Tổ',
    'Buổi có mặt',
    'Buổi tham gia HĐ',
    'Phát biểu',
    'Trả lời đúng',
    'Tự sửa lỗi',
    'Speaking',
    'Bài tập',
    'Thuyết trình',
    'Giai đoạn hiện tại',
    'Giọt còn thiếu để chín',
  ];
  styleHeaderBanner(ws6, 'MR HAI – THỐNG KÊ HOẠT ĐỘNG CÁ NHÂN', subtitle, h6.length);
  finalizeSheet(ws6, 4, h6, [6, 24, 8, 12, 16, 11, 13, 11, 11, 10, 13, 22, 19]);

  students.forEach((st, idx) => {
    const det = computeStudentDetailedProfile(st, events, orderedSessions, attendanceMapByDate);
    ws6.addRow([
      idx + 1,
      st.fullName,
      `Tổ ${st.teamGroup}`,
      det.presentSessionCount,
      det.activeSessionCount,
      det.speakCount,
      det.correctCount,
      det.selfFixCount,
      det.speakingCount,
      det.homeworkCount,
      det.presentActivityCount,
      `GĐ ${det.stageNumber}/10 · ${det.stageName}`,
      det.dropsNeededToRipe,
    ]);
  });

  return wb;
}

export async function exportMelonXlsxFile(params) {
  const wb = await buildMelonXlsxWorkbook(params);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeClass = String(params.className || 'Lop').replace(/\s+/g, '_');
  link.href = url;
  link.download = `MR_HAI_VuonDua_${safeClass}_${params.academicYear || '2026-2027'}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
