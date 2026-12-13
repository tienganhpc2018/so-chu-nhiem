import React from 'react';
import { Minimize2, Music, Volume2, MessageSquareQuote, X, Lock } from 'lucide-react';
import { MELON_ART_ASSETS } from '../config/melonConfig';
import { formatVNDate, getVietnameseWeekdayName } from '../utils/melonCalendar';
import { MelonTile } from './MelonTile';

/**
 * B. TV PRESENTATION MODE — Tối ưu cho Tivi và Máy chiếu lớp học
 * - Toàn màn hình, ẩn Sidebar, ẩn thanh quản trị, ẩn thông tin riêng tư
 * - Giữ bố cục 8 cột x 5 hàng cho 40 học sinh
 * - Chỉ trình chiếu (KHÔNG cho chỉnh sửa trực tiếp)
 * - Tự động phát sáng ô 2-3 giây + hiệu ứng nước rơi + thông báo live khi máy chủ xác nhận từ điện thoại
 */
export const MelonTvPresentationOverlay = ({
  isOpen,
  className = '',
  academicYear = '',
  selectedDate = '',
  activeSessionLabel = '',
  isSessionClosed = false,
  students = [],
  studentStateMap,
  stats,
  highlightedIds = {},
  wateringFxIds = {},
  floatingDeltas = {},
  flowerFxIds = {},
  liveBanner = null, // { studentName, dropsText, reasonText, isHarvest }
  audioSettings,
  onUpdateAudioSettings,
  onExitTvMode,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] melon-garden-root melon-garden-tv flex flex-col bg-[#f6f4df] overflow-hidden"
      data-testid="melon-tv-presentation"
    >
      {/* Dải tiêu đề tối giản cho Tivi (ẩn toàn bộ thanh quản trị & thông tin riêng tư) */}
      <header className="bg-[#104735] text-white px-4 py-1.5 flex items-center justify-between gap-3 shrink-0 border-b border-[#0a3124]">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={MELON_ART_ASSETS.hero}
            alt="Mai An Tiêm"
            className="h-10 w-auto object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-white truncate">
                VƯỜN DƯA TRI THỨC · LỚP {className}
              </h1>
              {isSessionClosed && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-300 text-[#523c09] text-[10px] font-black">
                  <Lock className="w-3 h-3" />
                  ĐÃ CHỐT BUỔI
                </span>
              )}
            </div>
            <div className="text-xs text-emerald-100/90 font-bold truncate">
              {getVietnameseWeekdayName(selectedDate)} · {formatVNDate(selectedDate)} ({activeSessionLabel}) · Năm học {academicYear}
            </div>
          </div>
        </div>

        {/* Chỉ số tổng gọn + 3 nút âm thanh độc lập + nút thoát */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          <div className="hidden lg:flex items-center gap-2 text-xs font-black">
            <span className="px-2.5 py-1 rounded-xl bg-white/15">💧 +{stats.sessionDrops} giọt buổi này</span>
            <span className="px-2.5 py-1 rounded-xl bg-amber-400/25 text-amber-200">🍉 {stats.totalPending} quả chín</span>
            <span className="px-2.5 py-1 rounded-xl bg-emerald-400/25 text-emerald-100">★ {stats.totalPoints} điểm</span>
          </div>

          <button
            type="button"
            onClick={() => onUpdateAudioSettings({ bgmEnabled: !audioSettings.bgmEnabled })}
            title="Bật/tắt nhạc nền"
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-extrabold border ${
              audioSettings.bgmEnabled
                ? 'bg-emerald-500 text-white border-emerald-300'
                : 'bg-white/10 text-emerald-100 border-white/20'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span>Nhạc</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateAudioSettings({ sfxEnabled: !audioSettings.sfxEnabled })}
            title="Bật/tắt hiệu ứng âm thanh"
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-extrabold border ${
              audioSettings.sfxEnabled
                ? 'bg-emerald-500 text-white border-emerald-300'
                : 'bg-white/10 text-emerald-100 border-white/20'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>SFX</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateAudioSettings({ praiseEnabled: !audioSettings.praiseEnabled })}
            title="Bật/tắt giọng đọc lời khen"
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-extrabold border ${
              audioSettings.praiseEnabled
                ? 'bg-amber-400 text-[#523c09] border-amber-200'
                : 'bg-white/10 text-emerald-100 border-white/20'
            }`}
          >
            <MessageSquareQuote className="w-3.5 h-3.5" />
            <span>Khen</span>
          </button>

          <button
            type="button"
            onClick={onExitTvMode}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#ffda72] hover:bg-[#f6cb52] text-[#523c09] text-xs font-black"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Thoát Tivi</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Lưới toàn cảnh 8x5 chỉ trình chiếu */}
      <main className="flex-1 p-2 overflow-y-auto">
        <div className="melon-garden-grid" data-testid="melon-tv-grid">
          {students.map((st) => (
            <MelonTile
              key={st.id}
              student={st}
              state={studentStateMap.get(st.id)}
              readOnly={true}
              isHighlighted={Boolean(highlightedIds[st.id])}
              isWateringFx={Boolean(wateringFxIds[st.id])}
              floatingDelta={floatingDeltas[st.id] || null}
              isFlowerFx={Boolean(flowerFxIds[st.id])}
            />
          ))}
        </div>
      </main>

      {/* Thông báo nổi trực tiếp khi điện thoại cộng giọt hoặc thu hoạch */}
      {liveBanner && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] flex items-center gap-3 px-6 py-3.5 rounded-3xl bg-[#104735] text-white border-2 border-[#ffda72] shadow-2xl max-w-[92vw]"
        >
          {liveBanner.isHarvest && (
            <img
              src={MELON_ART_ASSETS.harvest}
              alt="Mai An Tiêm ôm dưa"
              className="h-14 w-auto object-contain shrink-0"
            />
          )}
          <div>
            <div className="text-base sm:text-lg font-black text-[#ffda72] leading-tight">
              {liveBanner.studentName} {liveBanner.dropsText}
            </div>
            <div className="text-xs sm:text-sm font-bold text-emerald-100 mt-0.5">
              {liveBanner.reasonText}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
