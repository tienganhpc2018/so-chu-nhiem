import React, { useState } from 'react';
import {
  Minimize2,
  Maximize2,
  Music,
  Volume2,
  MessageSquareQuote,
  X,
  Lock,
  ExternalLink,
  PanelTopClose,
  PanelTopOpen,
  QrCode,
} from 'lucide-react';
import { MELON_ART_ASSETS } from '../config/melonConfig';
import { formatVNDate, getVietnameseWeekdayName } from '../utils/melonCalendar';
import { MelonTile } from './MelonTile';

/**
 * B. TV PRESENTATION MODE (V2.1) — Chế độ trình chiếu độc lập cho Tivi & Máy chiếu lớp học
 * - Toàn màn hình, ẩn Sidebar, ẩn thanh quản trị, ẩn thông tin riêng tư
 * - Hiển thị đầy đủ: MR HAI, Tên lớp, Ngày học, Buổi học, Sĩ số, Có mặt, Tổng giọt buổi, Tổng quả đã hái, Quả chờ hái
 * - Hỗ trợ nút Toàn màn hình, Bật/tắt âm thanh, Thu gọn thông tin, Mã QR điện thoại & Mở ở tab mới
 */
export const MelonTvPresentationOverlay = ({
  isOpen,
  isStandaloneTab = false,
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
  liveBanner = null,
  audioSettings,
  isFullscreen = false,
  hideQrControl = false,
  onUpdateAudioSettings,
  onToggleFullscreen,
  onOpenTvNewTab,
  onOpenQrControl,
  onExitTvMode,
}) => {
  const [compactInfo, setCompactInfo] = useState(false);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] melon-garden-root melon-garden-tv flex flex-col bg-[#f6f4df] overflow-hidden"
      data-testid="melon-tv-presentation"
    >
      {/* Dải tiêu đề trình chiếu Tivi */}
      <header className="bg-[#104735] text-white px-3 sm:px-4 py-1.5 shrink-0 border-b border-[#0a3124] space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={MELON_ART_ASSETS.hero}
              alt="Mai An Tiêm"
              className={`${compactInfo ? 'h-8' : 'h-10'} w-auto object-contain shrink-0 transition-all`}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-1.5 py-0.5 rounded bg-[#ffda72] text-[#523c09] text-[10px] font-black tracking-wide">
                  MR HAI
                </span>
                <h1 className="text-base sm:text-xl font-black tracking-tight text-white truncate">
                  VƯỜN DƯA TRI THỨC · LỚP {className}
                </h1>
                {isSessionClosed && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                    <Lock className="w-3 h-3" />
                    ĐÃ CHỐT
                  </span>
                )}
              </div>
              {!compactInfo && (
                <div className="text-xs text-emerald-100/90 font-bold truncate">
                  {getVietnameseWeekdayName(selectedDate)} · {formatVNDate(selectedDate)} · {activeSessionLabel} · Năm học {academicYear}
                </div>
              )}
            </div>
          </div>

          {/* Nút điều khiển Tivi gọn gàng */}
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => setCompactInfo((v) => !v)}
              title={compactInfo ? 'Hiện đầy đủ thống kê' : 'Thu gọn thông tin khi trình chiếu'}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20"
            >
              {compactInfo ? <PanelTopOpen className="w-3.5 h-3.5" /> : <PanelTopClose className="w-3.5 h-3.5" />}
            </button>

            {!hideQrControl && (
              <button
                type="button"
                onClick={onOpenQrControl}
                title="Hiện mã QR để điều khiển bằng điện thoại"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-sky-500/30 hover:bg-sky-500/45 text-sky-100 border border-sky-300/40 text-[11px] font-extrabold"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span className="hidden md:inline">QR ĐT</span>
              </button>
            )}

            {!isStandaloneTab && (
              <button
                type="button"
                onClick={onOpenTvNewTab}
                title="Mở chế độ Tivi ở tab trình duyệt mới"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-[11px] font-extrabold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Tab mới</span>
              </button>
            )}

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
              <span className="hidden sm:inline">Nhạc</span>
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
              <span className="hidden sm:inline">SFX</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateAudioSettings({ praiseEnabled: !audioSettings.praiseEnabled })}
              title="Bật/tắt lời khen"
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-extrabold border ${
                audioSettings.praiseEnabled
                  ? 'bg-amber-400 text-[#523c09] border-amber-200'
                  : 'bg-white/10 text-emerald-100 border-white/20'
              }`}
            >
              <MessageSquareQuote className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Khen</span>
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>

            {!isStandaloneTab && (
              <button
                type="button"
                onClick={onExitTvMode}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#ffda72] hover:bg-[#f6cb52] text-[#523c09] text-xs font-black"
              >
                <X className="w-3.5 h-3.5" />
                <span>Thoát</span>
              </button>
            )}
          </div>
        </div>

        {/* Dải chỉ số lớp đầy đủ (có thể thu gọn bằng nút PanelTopClose) */}
        {!compactInfo && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-black">
            <span className="px-2 py-0.5 rounded-lg bg-white/15">
              👥 Sĩ số: {stats.total} · Có mặt: {stats.presentCount}
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-sky-500/30 text-sky-100">
              💧 Buổi này: +{stats.sessionDrops} giọt
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/30 text-emerald-100">
              🍉 Đã thu hoạch: {stats.totalHarvested} quả
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-amber-400/30 text-amber-200">
              ⏳ Chờ hái: {stats.totalPending} quả
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-yellow-400/25 text-yellow-200">
              ★ Tổng điểm: {stats.totalPoints}
            </span>
          </div>
        )}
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
