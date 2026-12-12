import React from 'react';
import { Play, Gift, Sparkles } from 'lucide-react';

/**
 * Các lớp phủ trạng thái trên sân khấu Canvas:
 * - READY ("ARE YOU READY?")
 * - COUNTDOWN_321 (3 - 2 - 1 - GO!)
 * - 3 giây cuối trong FINAL_SPRINT
 * - PAUSED (Tạm dừng / chuyển tab)
 * - Thanh điều khiển gọn phía dưới sau khi ẩn bảng kết quả
 * - Hộp thoại hết vòng chống trùng & Hộp thoại xác nhận Reset
 */
export default function ChristmasStageOverlays({
  raceState,
  participantCount,
  hudClock,
  introCountdown,
  finalSecondsOverlay,
  tabPausedNotice,
  showWinnerCard,
  mode,
  giftHuntEnabled = true,
  giftHuntLeaders = [],
  showCycleDonePrompt,
  showResetConfirm,
  onStartOrTogglePause,
  onReopenWinnerCard,
  onOpenGiftModal,
  onRaceAgain,
  onResetCycle,
  onOpenHistoryFromCycle,
  onBackToSetupFromCycle,
  onCancelReset,
  onConfirmReset,
}) {
  return (
    <>
      {/* Thanh đếm trực tiếp Vua Săn Quà góc trái trên sân khấu khi đang đua */}
      {giftHuntEnabled &&
        giftHuntLeaders.length > 0 &&
        (raceState === 'RACING' ||
          raceState === 'FINAL_SPRINT' ||
          raceState === 'FINISHED' ||
          raceState === 'WINNER_REVEAL') && (
          <div className="absolute top-3 left-3 z-20 pointer-events-none max-w-[230px] rounded-2xl bg-[#12355B]/88 border border-amber-300/70 px-3 py-2 shadow-xl backdrop-blur-sm text-white">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1 mb-1">
              <span>👑</span> Vua Săn Quà tạm dẫn đầu
            </div>
            <div className="space-y-1">
              {giftHuntLeaders.slice(0, 3).map((leader, idx) => (
                <div
                  key={leader.id}
                  className="flex items-center justify-between gap-2 text-[11px] font-bold"
                >
                  <span className="truncate">
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'} {leader.shortName}
                  </span>
                  <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-amber-400/20 text-amber-200 font-black text-[10px]">
                    +{leader.bonusPoints}đ ({leader.bonusGifts}🎁)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Overlay READY */}
      {raceState === 'READY' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/35 pointer-events-none">
          <div className="pointer-events-auto text-center px-8 py-6 rounded-3xl bg-[#12355B]/90 border-2 border-amber-300 shadow-2xl backdrop-blur-sm space-y-3">
            <div className="text-xs font-black tracking-widest uppercase text-amber-300">
              🎄 MR HAI – CHRISTMAS RACE 🎄
            </div>
            <div className="text-3xl sm:text-5xl font-black tracking-tight text-white drop-shadow">
              ARE YOU READY?
            </div>
            <div className="text-xs sm:text-sm text-sky-100 font-semibold">
              {participantCount} Ông Già Noel đã xếp hàng sau vạch xuất phát • Thời gian{' '}
              {hudClock.formatted}
            </div>
            <button
              type="button"
              onClick={onStartOrTogglePause}
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-[#D62839] via-red-600 to-[#146B3A] hover:brightness-110 border-2 border-amber-300 text-white font-black text-lg shadow-2xl transition active:scale-95"
            >
              <Play className="w-6 h-6 fill-amber-300 text-amber-300" />
              BẮT ĐẦU! (Space)
            </button>
          </div>
        </div>
      )}

      {/* Overlay Đếm ngược mở màn 3 - 2 - 1 - GO */}
      {raceState === 'COUNTDOWN_321' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div className="w-36 h-36 rounded-full bg-[#D62839]/90 border-4 border-amber-300 flex items-center justify-center text-7xl font-black text-amber-200 shadow-2xl animate-bounce">
            {introCountdown > 0 ? introCountdown : 'GO!'}
          </div>
        </div>
      )}

      {/* Overlay 3 giây cuối trong Final Sprint */}
      {finalSecondsOverlay !== null && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="px-6 py-2 rounded-2xl bg-[#D62839]/90 border-2 border-amber-300 text-4xl font-black text-amber-200 shadow-2xl animate-ping">
            {finalSecondsOverlay}
          </div>
        </div>
      )}

      {/* Overlay Tạm dừng */}
      {raceState === 'PAUSED' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm">
          <div className="text-center px-7 py-5 rounded-3xl bg-[#12355B]/95 border-2 border-amber-300 shadow-2xl space-y-3 max-w-md mx-4">
            <div className="text-2xl font-black text-amber-300">⏸ CUỘC ĐUA ĐANG TẠM DỪNG</div>
            <p className="text-xs text-slate-200">
              {tabPausedNotice
                ? 'Trò chơi đã tự động tạm dừng khi Thầy/Cô chuyển tab để đảm bảo đồng hồ và kết quả chính xác.'
                : 'Đồng hồ và toàn bộ nhân vật đã giữ nguyên vị trí. Kết quả lựa chọn không thay đổi.'}
            </p>
            <button
              type="button"
              onClick={onStartOrTogglePause}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm shadow-lg"
            >
              <Play className="w-4 h-4" />
              Tiếp tục cuộc đua (Space)
            </button>
          </div>
        </div>
      )}

      {/* Thanh đáy gọn khi đã ẩn bảng kết quả */}
      {raceState === 'WINNER_REVEAL' && !showWinnerCard && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center gap-2 px-4 py-2 rounded-2xl bg-[#12355B]/95 border-2 border-amber-300/70 shadow-2xl">
          <button
            type="button"
            onClick={onReopenWinnerCard}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Mở lại bảng kết quả
          </button>
          {mode === 'christmas_gifts' && (
            <button
              type="button"
              onClick={onOpenGiftModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D62839] hover:bg-red-500 text-white text-xs font-black"
            >
              <Gift className="w-3.5 h-3.5" />
              Hộp Quà Giáng Sinh
            </button>
          )}
          <button
            type="button"
            onClick={onRaceAgain}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
          >
            <Play className="w-3.5 h-3.5" />
            Đua lượt mới
          </button>
        </div>
      )}

      {/* Hộp thoại hết danh sách vòng chống trùng */}
      {showCycleDonePrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-300 bg-[#12355B] p-6 text-center space-y-4 shadow-2xl">
            <div className="text-4xl">🎄🎉</div>
            <h3 className="text-lg font-black text-amber-300">
              Tất cả học sinh đã được tham gia!
            </h3>
            <p className="text-xs sm:text-sm text-slate-200">
              Thầy/cô có muốn bắt đầu vòng mới để tiếp tục gọi tên công bằng không?
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
              <button
                type="button"
                onClick={onResetCycle}
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs"
              >
                Bắt đầu vòng mới
              </button>
              <button
                type="button"
                onClick={onOpenHistoryFromCycle}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs"
              >
                Xem lịch sử
              </button>
              <button
                type="button"
                onClick={onBackToSetupFromCycle}
                className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs"
              >
                Kết thúc
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hộp thoại xác nhận Đặt lại lượt (Phím R) */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border-2 border-amber-300 bg-[#12355B] p-5 text-center space-y-3 shadow-2xl">
            <div className="text-lg font-black text-amber-300">Đặt lại lượt đua hiện tại?</div>
            <p className="text-xs text-slate-200">
              Đưa toàn bộ Ông Già Noel về vạch xuất phát và tạo lượt đua mới.
            </p>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onCancelReset}
                className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={onConfirmReset}
                className="px-4 py-2 rounded-xl bg-[#D62839] hover:bg-red-500 text-xs font-black"
              >
                Xác nhận đặt lại
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
