import React from 'react';
import { X, Download, FileSpreadsheet, Award } from 'lucide-react';
import { MELON_ART_CREDIT } from '../config/melonConfig';
import { computeStudentDaySummary, computeStudentMelonState } from '../systems/melonLedgerEngine';
import { formatShortVNDate, getWeekDaysMonToSat } from '../utils/melonCalendar';
import { formatWeeklyCellValue } from '../utils/melonExcelExport';

export const MelonReportModal = ({
  isOpen,
  className = '',
  academicYear = '2026-2027',
  mondayStr,
  activeSessionCode = '',
  students = [],
  events = [],
  attendanceMapByDate = {},
  onClose,
  onExportWeeklyExcel,
  onExportPersonalLogExcel,
  onExportHarvestExcel,
}) => {
  if (!isOpen) return null;

  const weekDays = getWeekDaysMonToSat(mondayStr);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-[#102d26]/70 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sổ tuần và xuất Excel Vườn dưa tri thức"
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl bg-[#fffcf0] text-[#184837] border-2 border-[#d6dfcb] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#104735] text-white flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black">
              Sổ tuần Vườn dưa · Lớp {className} ({formatShortVNDate(weekDays[0].dateStr)} –{' '}
              {formatShortVNDate(weekDays[5].dateStr)})
            </h2>
            <p className="text-xs text-emerald-100/90 font-semibold">
              Năm học {academicYear} · Phân biệt rõ: <b>V</b> = Vắng · <b>0</b> = Có mặt (0 giọt) · <b>—</b> = Chưa có dữ liệu điểm danh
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

        {/* 3 nút xuất Excel bắt buộc */}
        <div className="px-5 py-3 bg-[#fffdf3] border-b border-[#e4eadb] flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportWeeklyExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#187451] hover:bg-[#125d40] text-white text-xs font-extrabold"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Xuất Excel theo buổi / tuần (.csv)</span>
          </button>
          <button
            type="button"
            onClick={onExportPersonalLogExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1d6e8c] hover:bg-[#165770] text-white text-xs font-extrabold"
          >
            <Download className="w-4 h-4" />
            <span>Xuất Nhật ký cá nhân toàn lớp (.csv)</span>
          </button>
          <button
            type="button"
            onClick={onExportHarvestExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#ffda72] hover:bg-[#f4c94e] text-[#523c09] border border-[#e4ac39] text-xs font-black"
          >
            <Award className="w-4 h-4" />
            <span>Xuất Sổ thu hoạch & điểm (.csv)</span>
          </button>
        </div>

        {/* Bảng sổ tuần */}
        <div className="flex-1 overflow-auto p-4">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#eff3e4] text-[#104735]">
                <th className="p-2 text-left border border-[#d6dfcb]">STT</th>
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
              {students.map((st, idx) => {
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
        </div>

        {/* Credit nguồn tranh gốc */}
        <div className="px-5 py-2.5 bg-[#f6f4df] border-t border-[#e4eadb] text-xs font-bold text-[#184837]/80 flex flex-wrap justify-between gap-2">
          <span>{MELON_ART_CREDIT}</span>
          <span>20 giọt = 1 quả chờ · Thu hoạch thủ công = +10 điểm thi đua</span>
        </div>
      </div>
    </div>
  );
};
