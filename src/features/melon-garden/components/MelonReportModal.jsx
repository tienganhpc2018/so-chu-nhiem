import React, { useMemo, useState } from 'react';
import { X, Download, FileSpreadsheet, Award, Table2, CalendarRange } from 'lucide-react';
import { MELON_ART_CREDIT } from '../config/melonConfig';
import {
  computeStudentDaySummary,
  computeStudentDetailedProfile,
  computeStudentMelonState,
  computeStudentSessionSummary,
} from '../systems/melonLedgerEngine';
import { addDaysToDateStr, formatShortVNDate, getTodayVN, getWeekDaysMonToSat } from '../utils/melonCalendar';
import { formatWeeklyCellValue } from '../utils/melonExcelExport';

export const MelonReportModal = ({
  isOpen,
  className = '',
  academicYear = '2026-2027',
  mondayStr,
  activeSessionCode = '',
  students = [],
  sessions = [],
  events = [],
  attendanceMapByDate = {},
  teacherNotesMap = {},
  onClose,
  onExportXlsx,
  onExportWeeklyExcel,
  onExportPersonalLogExcel,
  onExportHarvestExcel,
}) => {
  const [viewMode, setViewMode] = useState('matrix'); // 'matrix' | 'week'
  const [teamFilter, setTeamFilter] = useState('all'); // 'all' | '1' | '2' | '3' | '4'
  const [periodFilter, setPeriodFilter] = useState('all'); // 'week' | 'month' | 'sem1' | 'sem2' | 'all' | 'custom'
  const [customFrom, setCustomFrom] = useState(() => addDaysToDateStr(getTodayVN(), -30));
  const [customTo, setCustomTo] = useState(() => getTodayVN());
  const [exportingXlsx, setExportingXlsx] = useState(false);

  const weekDays = useMemo(() => getWeekDaysMonToSat(mondayStr), [mondayStr]);
  const todayVN = useMemo(() => getTodayVN(), []);

  // Lọc khoảng ngày theo Tuần / Tháng / Học kỳ / Năm học / Tùy chỉnh
  const dateBounds = useMemo(() => {
    const startYear = Number(String(academicYear).split('-')[0]) || 2026;
    if (periodFilter === 'week') {
      return { from: weekDays[0].dateStr, to: weekDays[5].dateStr, label: `Tuần ${formatShortVNDate(weekDays[0].dateStr)}–${formatShortVNDate(weekDays[5].dateStr)}` };
    }
    if (periodFilter === 'month') {
      const ym = todayVN.slice(0, 7);
      return { from: `${ym}-01`, to: `${ym}-31`, label: `Tháng ${todayVN.slice(5, 7)}/${todayVN.slice(0, 4)}` };
    }
    if (periodFilter === 'sem1') {
      return { from: `${startYear}-08-01`, to: `${startYear + 1}-01-15`, label: `Học kỳ 1 (${academicYear})` };
    }
    if (periodFilter === 'sem2') {
      return { from: `${startYear + 1}-01-16`, to: `${startYear + 1}-07-31`, label: `Học kỳ 2 (${academicYear})` };
    }
    if (periodFilter === 'custom') {
      return { from: customFrom, to: customTo, label: `${customFrom} → ${customTo}` };
    }
    return { from: '0000-01-01', to: '9999-12-31', label: `Cả năm học ${academicYear}` };
  }, [periodFilter, weekDays, todayVN, academicYear, customFrom, customTo]);

  const filteredStudents = useMemo(() => {
    if (teamFilter === 'all') return students;
    return students.filter((s) => String(s.teamGroup) === teamFilter);
  }, [students, teamFilter]);

  const filteredEvents = useMemo(
    () =>
      events.filter((ev) => {
        if (!ev.session_date) return true;
        return ev.session_date >= dateBounds.from && ev.session_date <= dateBounds.to;
      }),
    [events, dateBounds]
  );

  // Danh sách buổi học duy nhất nằm trong khoảng lọc cho Bảng ma trận
  const matrixSessions = useMemo(() => {
    const map = new Map();
    for (const s of sessions) {
      if (s.session_date >= dateBounds.from && s.session_date <= dateBounds.to) {
        map.set(s.session_code, s);
      }
    }
    for (const ev of filteredEvents) {
      if (ev.session_code && !map.has(ev.session_code)) {
        map.set(ev.session_code, {
          session_code: ev.session_code,
          session_date: ev.session_date,
          label: ev.session_code,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => String(a.session_code).localeCompare(String(b.session_code)));
  }, [sessions, filteredEvents, dateBounds]);

  if (!isOpen) return null;

  const handleClickXlsx = async () => {
    setExportingXlsx(true);
    try {
      await onExportXlsx?.({
        students: filteredStudents,
        sessions: matrixSessions,
        events: filteredEvents,
        dateRangeLabel: dateBounds.label,
      });
    } finally {
      setExportingXlsx(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-3 bg-[#102d26]/75 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Báo cáo theo dõi xuyên suốt và xuất Excel Vườn dưa tri thức"
        className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-3xl bg-[#fffcf0] text-[#184837] border-2 border-[#d6dfcb] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 bg-[#104735] text-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-black">
              📊 Báo cáo theo dõi xuyên suốt · Lớp {className} · Năm học {academicYear}
            </h2>
            <p className="text-[11px] text-emerald-100/90 font-semibold">
              Phân biệt rõ: <b>V</b> = Vắng · <b>0</b> = Có mặt (chưa nhận giọt) · <b>—</b> = Chưa có dữ liệu điểm danh
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-extrabold"
          >
            <X className="w-4 h-4" />
            <span>Đóng</span>
          </button>
        </div>

        {/* Bộ lọc Tổ, Kỳ học, Khoảng ngày & Nút xuất Excel .xlsx (6 sheet) + CSV */}
        <div className="px-4 py-2.5 bg-[#fffdf3] border-b border-[#e4eadb] space-y-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex rounded-xl overflow-hidden border border-[#d6dfcb]">
              <button
                type="button"
                onClick={() => setViewMode('matrix')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-extrabold ${
                  viewMode === 'matrix' ? 'bg-[#187451] text-white' : 'bg-white text-[#184837]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Ma trận nhiều buổi ({matrixSessions.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-extrabold ${
                  viewMode === 'week' ? 'bg-[#187451] text-white' : 'bg-white text-[#184837]'
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5" />
                <span>Sổ tuần (T2–T7)</span>
              </button>
            </div>

            <select
              aria-label="Lọc theo tổ"
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-[#d6dfcb] font-extrabold text-xs"
            >
              <option value="all">Tất cả các Tổ ({students.length} HS)</option>
              {[1, 2, 3, 4].map((t) => (
                <option key={t} value={String(t)}>
                  Tổ {t}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo thời gian"
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-[#d6dfcb] font-extrabold text-xs"
            >
              <option value="all">Cả năm học {academicYear}</option>
              <option value="week">Tuần đang xem</option>
              <option value="month">Tháng hiện tại</option>
              <option value="sem1">Học kỳ 1</option>
              <option value="sem2">Học kỳ 2</option>
              <option value="custom">Khoảng ngày tùy chỉnh</option>
            </select>

            {periodFilter === 'custom' && (
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="px-2 py-1 rounded-lg bg-white border border-[#d6dfcb] text-xs font-bold"
                />
                <span>→</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="px-2 py-1 rounded-lg bg-white border border-[#d6dfcb] text-xs font-bold"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportingXlsx}
              onClick={handleClickXlsx}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#104735] hover:bg-[#0c3729] disabled:opacity-50 text-white border border-amber-300 text-xs font-black shadow-sm"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#ffda72]" />
              <span>{exportingXlsx ? 'Đang tạo Excel 6 sheet...' : 'Xuất Excel chuẩn (.xlsx · 6 sheet)'}</span>
            </button>

            <button
              type="button"
              onClick={onExportWeeklyExcel}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#187451] hover:bg-[#125d40] text-white text-xs font-extrabold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV Theo buổi</span>
            </button>
            <button
              type="button"
              onClick={onExportPersonalLogExcel}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#1d6e8c] hover:bg-[#165770] text-white text-xs font-extrabold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV Nhật ký</span>
            </button>
            <button
              type="button"
              onClick={onExportHarvestExcel}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#ffda72] hover:bg-[#f4c94e] text-[#523c09] border border-[#e4ac39] text-xs font-black"
            >
              <Award className="w-3.5 h-3.5" />
              <span>CSV Thu hoạch</span>
            </button>
          </div>
        </div>

        {/* Bảng dữ liệu (Ma trận nhiều buổi HOẶC Sổ tuần T2–T7) */}
        <div className="flex-1 overflow-auto p-3 sm:p-4">
          {viewMode === 'matrix' ? (
            <table className="w-full text-xs border-collapse min-w-[780px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#eff3e4] text-[#104735]">
                  <th className="p-2 text-center border border-[#d6dfcb]">STT</th>
                  <th className="p-2 text-left border border-[#d6dfcb] min-w-[155px]">Họ và tên</th>
                  {matrixSessions.map((s, idx) => (
                    <th key={s.session_code} className="p-1.5 text-center border border-[#d6dfcb] min-w-[66px]">
                      <div>Buổi {idx + 1}</div>
                      <div className="text-[10px] font-semibold opacity-75">
                        {formatShortVNDate(s.session_date)} {s.is_closed ? '🔒' : ''}
                      </div>
                    </th>
                  ))}
                  <th className="p-1.5 text-center border border-[#d6dfcb]">Tổng buổi</th>
                  <th className="p-1.5 text-center border border-[#d6dfcb]">Có mặt</th>
                  <th className="p-1.5 text-center border border-[#d6dfcb]">Tổng giọt</th>
                  <th className="p-1.5 text-center border border-[#d6dfcb]">Đã hái</th>
                  <th className="p-1.5 text-center border border-[#d6dfcb]">Chờ hái</th>
                  <th className="p-1.5 text-center border border-[#d6dfcb]">Giọt dư</th>
                  <th className="p-1.5 text-center border border-[#d6dfcb]">Điểm</th>
                  <th className="p-1.5 text-left border border-[#d6dfcb] min-w-[140px]">Nhận xét</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st, idx) => {
                  const det = computeStudentDetailedProfile(st, filteredEvents, matrixSessions, attendanceMapByDate);
                  const latestNote = (teacherNotesMap[st.id] || [])[0]?.note || '—';
                  return (
                    <tr key={st.id} className="odd:bg-white even:bg-[#faf8eb]">
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-bold">{idx + 1}</td>
                      <td className="p-1.5 border border-[#e3e8d8] font-extrabold">{st.fullName}</td>
                      {matrixSessions.map((s) => {
                        const fb = attendanceMapByDate[s.session_date]?.[st.id] || 'unmarked';
                        const sum = computeStudentSessionSummary(st.id, filteredEvents, s.session_code, fb);
                        const txt = formatWeeklyCellValue(sum.attendanceStatus, sum.sessionDrops);
                        const cls =
                          txt === 'V'
                            ? 'bg-slate-200 text-slate-600 font-black'
                            : txt === '—'
                            ? 'text-slate-400'
                            : Number(txt) > 0
                            ? 'text-[#187451] font-black'
                            : 'text-[#184837] font-bold';
                        return (
                          <td key={s.session_code} className={`p-1.5 border border-[#e3e8d8] text-center ${cls}`}>
                            {txt}
                          </td>
                        );
                      })}
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-bold">{matrixSessions.length}</td>
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-bold">{det.presentSessionCount}</td>
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-black text-[#1375a4]">
                        {det.totalDrops}
                      </td>
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-bold">{det.harvested}</td>
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-black text-[#ac3827]">
                        {det.pending}
                      </td>
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-bold">{det.remainder}</td>
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-black text-[#965810]">
                        ★ {det.points}
                      </td>
                      <td className="p-1.5 border border-[#e3e8d8] text-[11px] truncate max-w-[180px]" title={latestNote}>
                        {latestNote}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#eff3e4] text-[#104735]">
                  <th className="p-2 text-center border border-[#d6dfcb]">STT</th>
                  <th className="p-2 text-left border border-[#d6dfcb]">Họ và tên</th>
                  {weekDays.map((d) => (
                    <th key={d.dateStr} className="p-2 text-center border border-[#d6dfcb]">
                      {d.shortWeekday}
                      <div className="text-[10px] font-semibold opacity-75">{d.shortDate}</div>
                    </th>
                  ))}
                  <th className="p-2 text-center border border-[#d6dfcb]">Tổng giọt</th>
                  <th className="p-2 text-center border border-[#d6dfcb]">Quả chờ</th>
                  <th className="p-2 text-center border border-[#d6dfcb]">Đã hái</th>
                  <th className="p-2 text-center border border-[#d6dfcb]">Điểm</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st, idx) => {
                  const stState = computeStudentMelonState(st, events, activeSessionCode);
                  return (
                    <tr key={st.id} className="odd:bg-white even:bg-[#faf8eb]">
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-bold">{idx + 1}</td>
                      <td className="p-1.5 border border-[#e3e8d8] font-extrabold">{st.fullName}</td>
                      {weekDays.map((d) => {
                        const fallback = attendanceMapByDate[d.dateStr]?.[String(st.id)] || 'unmarked';
                        const daySum = computeStudentDaySummary(st.id, events, d.dateStr, fallback);
                        const cellText = formatWeeklyCellValue(daySum.attendanceStatus, daySum.dayDrops);
                        const cellClass =
                          cellText === 'V'
                            ? 'bg-slate-200 text-slate-600 font-black'
                            : cellText === '—'
                            ? 'text-slate-400'
                            : Number(cellText) > 0
                            ? 'text-[#187451] font-black'
                            : 'text-[#184837] font-bold';
                        return (
                          <td key={d.dateStr} className={`p-1.5 border border-[#e3e8d8] text-center ${cellClass}`}>
                            {cellText}
                          </td>
                        );
                      })}
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-bold text-[#1375a4]">
                        {stState.totalDrops}
                      </td>
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-black text-[#ac3827]">
                        {stState.pending}
                      </td>
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-bold">{stState.harvested}</td>
                      <td className="p-1.5 border border-[#e3e8d8] text-center font-black text-[#965810]">
                        ★ {stState.points}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-4 py-2 bg-[#f6f4df] border-t border-[#e4eadb] text-[11px] font-bold text-[#184837]/80 flex flex-wrap justify-between gap-2 shrink-0">
          <span>{MELON_ART_CREDIT}</span>
          <span>Phạm vi: {dateBounds.label} · 6 Sheet chuẩn: 01_Tong_hop → 06_Thong_ke_ca_nhan</span>
        </div>
      </div>
    </div>
  );
};
