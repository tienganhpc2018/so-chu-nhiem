import React from 'react';
import {
  X,
  Trophy,
  Gift,
  Play,
  UserMinus,
  Star,
  CheckCircle2,
  Sparkles,
  BookOpen,
} from 'lucide-react';

/**
 * Bảng công bố người chiến thắng (WINNER_REVEAL)
 * - Đóng bảng này CHỈ ẩn thông báo, KHÔNG thoát game (giữ giáo viên ở sân khấu Giáng sinh)
 * - Chống cộng điểm hai lần bằng awardedThisRound lock theo roundId
 */
export default function ChristmasWinnerModal({
  isOpen,
  onHideCard,
  winners = [],
  giftHuntLeaders = [],
  giftHunterAwarded = false,
  onAwardGiftHunter,
  mode = 'random_picker',
  showAvatar = true,
  awardedThisRound = false,
  claimedGift = null,
  onAwardWinners,
  onOpenGiftModal,
  onOpenLeaderboard,
  onRaceAgain,
  onRemoveWinnerAndRaceAgain,
  onFocusQuestion,
}) {
  if (!isOpen || winners.length === 0) return null;

  const isMultiple = winners.length > 1;
  const isTeamMode = mode === 'team_race';
  const primary = winners[0];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl rounded-3xl border-[3px] border-amber-300 bg-gradient-to-b from-[#B91C1C] via-[#991B1B] to-[#12355B] text-white shadow-2xl overflow-hidden">
        {/* Nút X chỉ ẩn bảng thông báo, không thoát game */}
        <button
          type="button"
          onClick={onHideCard}
          className="absolute top-3.5 right-3.5 z-10 p-2 rounded-xl bg-black/30 hover:bg-black/50 text-white transition"
          title="Đóng bảng thông báo (giữ màn hình trò chơi)"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Banner chúc mừng */}
        <div className="px-6 pt-6 pb-4 text-center bg-gradient-to-b from-[#D62839]/90 to-transparent">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-300 text-[#991B1B] text-xs font-black tracking-wider uppercase shadow-md mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            MERRY CHRISTMAS! • CONGRATULATIONS!
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-amber-200 drop-shadow">
            {isTeamMode
              ? '🏆 ĐỘI CHIẾN THẮNG CUỘC ĐUA!'
              : isMultiple
              ? `🏆 TOP ${winners.length} VỀ ĐÍCH XUẤT SẮC!`
              : '🎅 SANTA HAS CHOSEN YOU!'}
          </h2>
          <p className="text-xs sm:text-sm text-amber-100/95 font-bold mt-1">
            Mời em nhận nhiệm vụ!
          </p>
        </div>

        {/* Nội dung tên học sinh / danh sách Top K / thành viên đội */}
        <div className="px-6 pb-4">
          {!isMultiple ? (
            <div className="flex flex-col items-center justify-center p-5 rounded-2xl bg-slate-950/45 border border-amber-300/50 shadow-inner">
              {showAvatar && primary.avatar && (
                <img
                  src={primary.avatar}
                  alt={primary.full_name}
                  className="w-20 h-20 rounded-full border-[3px] border-amber-300 bg-white object-cover shadow-lg mb-3"
                />
              )}
              <div className="text-2xl sm:text-4xl font-black text-white text-center tracking-wide drop-shadow">
                {primary.full_name}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 text-xs text-amber-200 font-bold">
                <span className="px-2.5 py-0.5 rounded-full bg-white/15">
                  Số #{primary.numberLabel || primary.seatIndex || 1}
                </span>
                {primary.isTeam && primary.members?.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/30 border border-emerald-300/40 text-emerald-100">
                    {primary.members.length} thành viên
                  </span>
                )}
              </div>

              {primary.isTeam && primary.members?.length > 0 && (
                <div className="mt-3 w-full flex flex-wrap justify-center gap-1.5 max-h-24 overflow-y-auto">
                  {primary.members.map((m) => (
                    <span
                      key={m.id}
                      className="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-bold text-white"
                    >
                      {m.full_name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto p-2 rounded-2xl bg-slate-950/45 border border-amber-300/40">
              {winners.map((w, idx) => {
                const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                return (
                  <div
                    key={w.id}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border ${
                      idx === 0
                        ? 'bg-amber-400/25 border-amber-300'
                        : 'bg-white/10 border-white/15'
                    }`}
                  >
                    <span className="text-lg font-black w-7 text-center shrink-0">{medal}</span>
                    {showAvatar && w.avatar && (
                      <img
                        src={w.avatar}
                        alt={w.full_name}
                        className="w-8 h-8 rounded-full border border-amber-300 bg-white object-cover shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-black text-white truncate">{w.full_name}</div>
                      <div className="text-[10px] text-amber-200 font-semibold">
                        Số #{w.numberLabel || w.seatIndex || idx + 1}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Hiển thị phần quà nếu vừa mở ở Mode 03 */}
          {claimedGift && (
            <div className="mt-3 px-4 py-2.5 rounded-xl bg-emerald-500/25 border border-emerald-300/60 text-center text-xs font-black text-emerald-100">
              🎁 Phần quà đã nhận: {claimedGift.icon} {claimedGift.title}
            </div>
          )}

          {/* Vinh danh Vua Săn Quà Đường Đua (nếu có nhân vật nhặt được quà phụ) */}
          {giftHuntLeaders.length > 0 && (
            <div className="mt-3 px-3.5 py-2.5 rounded-2xl bg-amber-400/15 border border-amber-300/50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-black text-amber-300">🎁 Săn Quà Đường Đua:</span>
                {giftHuntLeaders.map((h, i) => (
                  <span
                    key={h.id}
                    className="px-2 py-0.5 rounded-lg bg-slate-950/50 border border-white/15 font-bold text-white"
                  >
                    {i === 0 ? '👑' : `#${i + 1}`} {h.shortName} (+{h.bonusPoints}đ)
                  </span>
                ))}
              </div>
              <button
                type="button"
                disabled={giftHunterAwarded}
                onClick={() => onAwardGiftHunter?.(giftHuntLeaders[0])}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition ${
                  giftHunterAwarded
                    ? 'bg-emerald-500/30 text-emerald-200 cursor-default'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                }`}
              >
                {giftHunterAwarded
                  ? '✓ Đã thưởng Vua Săn Quà'
                  : `+1 Sao cho ${giftHuntLeaders[0].shortName}`}
              </button>
            </div>
          )}
        </div>

        {/* Các nút thao tác thực tế */}
        <div className="px-6 pb-6 pt-2 flex flex-col gap-2.5">
          {/* Hàng 1: Nút chức năng theo chế độ + cộng sao */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {mode === 'christmas_gifts' && (
              <button
                type="button"
                onClick={onOpenGiftModal}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black text-xs sm:text-sm shadow-lg transition active:scale-95"
              >
                <Gift className="w-4 h-4" />
                {claimedGift ? 'Xem hộp quà đã mở' : '🎁 Mở Hộp Quà Giáng Sinh'}
              </button>
            )}

            {mode === 'countdown_answer' && (
              <button
                type="button"
                onClick={onFocusQuestion}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-black text-xs sm:text-sm shadow-lg transition active:scale-95"
              >
                <BookOpen className="w-4 h-4" />
                Về bảng câu hỏi chấm điểm
              </button>
            )}

            <button
              type="button"
              disabled={awardedThisRound}
              onClick={onAwardWinners}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm shadow-lg transition ${
                awardedThisRound
                  ? 'bg-emerald-600/40 border border-emerald-300/50 text-emerald-100 cursor-default'
                  : 'bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white active:scale-95'
              }`}
            >
              {awardedThisRound ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Đã cộng +1 Sao Nề Nếp
                </>
              ) : (
                <>
                  <Star className="w-4 h-4 fill-amber-300 text-amber-300" />
                  {isTeamMode
                    ? 'Cộng +1 Sao cho cả Đội'
                    : isMultiple
                    ? `Cộng +1 Sao cho ${winners.length} bạn`
                    : 'Cộng +1 Sao Nề Nếp'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs transition"
            >
              <Trophy className="w-4 h-4 text-amber-300" />
              Bảng Xếp Hạng
            </button>
          </div>

          {/* Hàng 2: Đua tiếp / Loại người thắng & Đua tiếp / Đóng thông báo */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 border-t border-white/15">
            <button
              type="button"
              onClick={onRemoveWinnerAndRaceAgain}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#D62839] hover:bg-red-500 border border-amber-300/60 text-white font-black text-xs sm:text-sm shadow-lg transition active:scale-95"
            >
              <UserMinus className="w-4 h-4" />
              Loại người thắng & Đua tiếp
            </button>

            <button
              type="button"
              onClick={onRaceAgain}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#146B3A] hover:bg-emerald-600 border border-emerald-300/50 text-white font-black text-xs sm:text-sm shadow-lg transition active:scale-95"
            >
              <Play className="w-4 h-4" />
              Đua tiếp (Enter)
            </button>

            <button
              type="button"
              onClick={onHideCard}
              className="px-3.5 py-2.5 rounded-2xl bg-black/30 hover:bg-black/45 text-slate-200 font-bold text-xs transition"
            >
              Đóng thông báo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
