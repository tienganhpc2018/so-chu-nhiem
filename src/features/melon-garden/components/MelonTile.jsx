import React from 'react';
import { Check } from 'lucide-react';
import { MELON_ART_ASSETS } from '../config/melonConfig';

/**
 * Ô cây dưa của 1 học sinh trong lưới toàn cảnh 8×5.
 * Luôn hiển thị: tên phân biệt được, hình cây theo giai đoạn, thanh tiến độ,
 * giọt/20 (+ chỉ báo vụ mới nếu có quả chờ), số quả đã hái, điểm thi đua,
 * dấu quả chín kèm số chờ và trạng thái Có mặt / Vắng / Chưa điểm danh.
 * Vị trí tuyệt đối ổn định khi hover, tưới hoặc hái.
 */
export const MelonTile = React.memo(function MelonTile({
  student,
  state,
  isBatchMode = false,
  isSelected = false,
  isWateringFx = false,
  onClick,
}) {
  const {
    pending,
    remainder,
    harvested,
    points,
    attendanceStatus,
    isAbsent,
    artIndex,
    displayDrops,
    progressPercent,
    sessionDrops,
  } = state;

  const imgSrc = MELON_ART_ASSETS.stages[artIndex] || MELON_ART_ASSETS.stages[0];

  const attendanceBadge =
    attendanceStatus === 'absent'
      ? { text: '● Vắng', cls: 'text-[#787674]' }
      : attendanceStatus === 'present'
      ? { text: '● Có mặt', cls: 'text-[#187451]' }
      : { text: '○ Chưa ĐD', cls: 'text-amber-700' };

  const tileClasses = [
    'melon-tile',
    isAbsent ? 'melon-tile--absent' : pending > 0 ? 'melon-tile--ripe' : '',
    isBatchMode && isSelected ? 'melon-tile--selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      onClick={() => onClick?.(student)}
      className={tileClasses}
      title={`${student.fullName} · Tổng ${state.totalDrops} giọt · Đã hái ${harvested} quả · ${points} điểm`}
    >
      {/* Dòng 1: Tên phân biệt được + Dấu chọn nhiều */}
      <div className="flex items-center justify-between gap-1 w-full">
        <span className="melon-tile-name flex-1 min-w-0">{student.displayName}</span>
        {isBatchMode && !isAbsent ? (
          <span
            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
              isSelected
                ? 'bg-cyan-700 border-cyan-800 text-white'
                : 'bg-white border-slate-400 text-transparent'
            }`}
          >
            <Check className="w-3 h-3" />
          </span>
        ) : sessionDrops > 0 ? (
          <span className="shrink-0 text-[10px] font-black px-1 py-0.2 rounded bg-sky-100 text-sky-800">
            +{sessionDrops}
          </span>
        ) : null}
      </div>

      {/* Dòng 2: Tranh gốc cây dưa theo giai đoạn + Badge quả chín + Hiệu ứng tưới */}
      <div className={`melon-tile-img-wrap w-full ${isWateringFx ? 'melon-wet' : ''}`}>
        <img src={imgSrc} alt={`Cây dưa của ${student.fullName}`} className="melon-tile-img" loading="lazy" />

        {pending > 0 && (
          <span className="absolute top-0.5 right-0 bg-[#ac3827] text-white px-1.5 py-0.5 rounded-lg text-[10px] font-black leading-none shadow-sm">
            🍉 {pending} chín
          </span>
        )}
      </div>

      {/* Dòng 3: Giọt/20 (+ vụ mới nếu còn quả chờ) & Trạng thái điểm danh */}
      <div className="melon-tile-meta flex items-center justify-between gap-1 w-full font-bold">
        <span className="text-[#1375a4] truncate">
          💧 {displayDrops}/20
          {pending > 0 && remainder > 0 && (
            <span className="text-[9.5px] text-amber-800 font-extrabold ml-0.5">(+{remainder})</span>
          )}
        </span>
        <span className={`shrink-0 font-bold ${attendanceBadge.cls}`}>{attendanceBadge.text}</span>
      </div>

      {/* Dòng 4: Thanh tiến độ */}
      <div className="melon-meter" aria-hidden="true">
        <i className="melon-meter-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      {/* Dòng 5: Đã hái & Điểm thi đua */}
      <div className="melon-tile-meta flex items-center justify-between gap-1 w-full font-bold">
        <span className="truncate">Đã hái {harvested}</span>
        <strong className="text-[#965810] shrink-0">★ {points}đ</strong>
      </div>
    </button>
  );
});
