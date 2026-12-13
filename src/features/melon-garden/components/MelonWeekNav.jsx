import React from 'react';
import { ChevronLeft, ChevronRight, Calendar, AlertTriangle, Info } from 'lucide-react';
import {
  formatVNDate,
  getVietnameseWeekdayName,
  getWeekDaysMonToSat,
  isPastDateVN,
  isSundayVN,
} from '../utils/melonCalendar';

export const MelonWeekNav = ({
  mondayStr,
  selectedDate,
  todayVN,
  activeSessionLabel = '',
  onPrevWeek,
  onNextWeek,
  onSelectDate,
  onJumpToday,
}) => {
  const weekDays = getWeekDaysMonToSat(mondayStr);
  const selectedIsSunday = isSundayVN(selectedDate);
  const todayIsSunday = isSundayVN(todayVN);
  const selectedIsPast = !selectedIsSunday && isPastDateVN(selectedDate, todayVN);

  return (
    <div className="bg-[#fffdf3] border-b border-[#e4eadb] px-3 py-1.5 space-y-1.5">
      {/* Hàng 1: Lịch cố định Thứ Hai – Thứ Bảy (Asia/Ho_Chi_Minh) */}
      <nav aria-label="Lịch học Thứ Hai đến Thứ Bảy" className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={onPrevWeek}
          aria-label="Tuần trước"
          className="px-2 py-1.5 rounded-xl bg-[#fffef6] hover:bg-emerald-50 border border-[#d6dfcb] text-[#184837] font-black transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex-1 grid grid-cols-3 sm:grid-cols-6 gap-1.5 min-w-[240px]">
          {weekDays.map((day) => {
            const isSelected = !selectedIsSunday && day.dateStr === selectedDate;
            const isToday = day.dateStr === todayVN;
            return (
              <button
                key={day.dateStr}
                type="button"
                onClick={() => onSelectDate(day.dateStr)}
                className={`px-2 py-1.5 rounded-xl text-xs font-extrabold border transition-colors text-center truncate ${
                  isSelected
                    ? 'bg-[#187451] text-white border-[#125d40] shadow-sm'
                    : isToday
                    ? 'bg-emerald-50 text-[#104735] border-[#219467]'
                    : 'bg-[#fffef6] text-[#184837] border-[#d6dfcb] hover:border-[#219467]'
                }`}
              >
                <span className="hidden sm:inline">{day.weekdayLabel}</span>
                <span className="sm:hidden">{day.shortWeekday}</span>
                <span className="ml-1 opacity-90">· {day.shortDate}</span>
                {isToday && (
                  <span className="ml-1 text-[10px] px-1 py-0.2 rounded bg-amber-300 text-[#523c09] font-black">
                    Nay
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onNextWeek}
          aria-label="Tuần sau"
          className="px-2 py-1.5 rounded-xl bg-[#fffef6] hover:bg-emerald-50 border border-[#d6dfcb] text-[#184837] font-black transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        {/* Bộ chọn ngày trực tiếp & Nút Hôm nay */}
        <div className="flex items-center gap-1.5">
          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#fffef6] border border-[#d6dfcb] text-xs font-bold text-[#184837]">
            <Calendar className="w-3.5 h-3.5 text-[#187451]" />
            <input
              type="date"
              aria-label="Chọn ngày trên lịch"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onSelectDate(e.target.value);
              }}
              className="bg-transparent border-none outline-none text-xs font-bold text-[#184837] cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={onJumpToday}
            className="px-2.5 py-1.5 rounded-xl bg-[#ffda72] hover:bg-[#f4c94e] text-[#523c09] text-xs font-black transition-colors"
          >
            Hôm nay
          </button>
        </div>
      </nav>

      {/* Thông báo đặc biệt khi đang ở Chủ Nhật (TUYỆT ĐỐI KHÔNG gộp Chủ nhật vào Thứ Bảy) */}
      {selectedIsSunday && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-100/90 border border-amber-300 text-amber-950 text-xs font-bold"
        >
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Đang xem <b>Chủ Nhật ({formatVNDate(selectedDate)})</b> — Lịch học cố định Thứ Hai đến Thứ Bảy theo giờ Việt Nam (không gộp Chủ nhật vào Thứ Bảy). Cây dưa của lớp vẫn giữ nguyên lũy kế; hãy chọn một ngày T2–T7 ở thanh trên để ghi nhận buổi học.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectDate(weekDays[5].dateStr)}
            className="px-2.5 py-1 rounded-lg bg-[#187451] text-white text-[11px] font-black shrink-0"
          >
            Mở Thứ Bảy ({weekDays[5].shortDate})
          </button>
        </div>
      )}

      {/* Thanh báo ngày đang ghi rõ ràng & cảnh báo bổ sung buổi cũ */}
      {!selectedIsSunday && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-bold">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#187451]/10 text-[#104735] border border-[#187451]/25">
              📅 Đang ghi: <b>{getVietnameseWeekdayName(selectedDate)} · {formatVNDate(selectedDate)}</b>
              {activeSessionLabel && <span className="text-[#187451]">({activeSessionLabel})</span>}
            </span>
            {todayIsSunday && (
              <span className="text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                Hôm nay ({formatVNDate(todayVN)}) là Chủ Nhật
              </span>
            )}
          </div>

          {selectedIsPast && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-950 border border-amber-300">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>Đang xem ngày cũ — Ghi bổ sung cần nhập lý do & xác thực quyền giáo viên</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
