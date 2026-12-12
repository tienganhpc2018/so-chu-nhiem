import React, { useState } from 'react';
import { Trophy, X, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';

/**
 * Bảng xếp hạng cuộc đua Giáng sinh (Biểu tượng Cúp góc phải dưới + Drawer mở/thu gọn)
 * - Hỗ trợ xem Top 3, Top 5, Top 10, Toàn bộ danh sách
 * - Hiển thị rõ disclaimer: đây là thứ hạng ngẫu nhiên của trò chơi, KHÔNG phải thứ hạng học lực
 */
export default function ChristmasLeaderboard({
  ranking = [],
  winnerIds = [],
  isOpen = false,
  onToggle,
  raceState = 'READY',
}) {
  const [limit, setLimit] = useState(5); // 3 | 5 | 10 | 0 (all)

  const winnerSet = new Set((winnerIds || []).map(String));
  const isFinished = raceState === 'FINISHED' || raceState === 'WINNER_REVEAL';
  const visibleList = limit === 0 ? ranking : ranking.slice(0, limit);

  const getRankBadge = (rank) => {
    if (rank === 1) {
      return {
        medal: '🥇',
        rowCls: 'bg-amber-400/20 border-amber-300/60 text-amber-100',
        pillCls: 'bg-amber-400 text-slate-900',
      };
    }
    if (rank === 2) {
      return {
        medal: '🥈',
        rowCls: 'bg-slate-200/15 border-slate-300/50 text-slate-100',
        pillCls: 'bg-slate-200 text-slate-900',
      };
    }
    if (rank === 3) {
      return {
        medal: '🥉',
        rowCls: 'bg-orange-400/20 border-orange-300/50 text-orange-100',
        pillCls: 'bg-orange-400 text-slate-900',
      };
    }
    return {
      medal: `#${rank}`,
      rowCls: 'bg-white/5 border-white/10 text-slate-200',
      pillCls: 'bg-slate-700 text-slate-200',
    };
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {/* Drawer Bảng xếp hạng */}
      {isOpen && (
        <div className="w-[330px] sm:w-[370px] max-h-[68vh] flex flex-col rounded-2xl border-2 border-amber-300/70 bg-[#12355B]/95 backdrop-blur-md shadow-2xl overflow-hidden text-white">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#D62839] via-[#B91C1C] to-[#146B3A] border-b border-amber-300/40">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-300" />
              <div>
                <h3 className="text-sm font-black tracking-wide uppercase">
                  Bảng Xếp Hạng Cuộc Đua
                </h3>
                <p className="text-[11px] text-amber-100/90 font-medium">
                  {isFinished ? 'Kết quả về đích chính thức' : 'Thứ hạng trực tiếp trên đường đua'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggle}
              className="p-1.5 rounded-lg bg-black/25 hover:bg-black/40 text-white transition"
              title="Thu gọn bảng xếp hạng (L)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Bộ lọc Top 3 / 5 / 10 / Tất cả */}
          <div className="flex items-center gap-1.5 px-3 py-2 bg-slate-900/60 border-b border-white/10">
            {[
              { label: 'Top 3', val: 3 },
              { label: 'Top 5', val: 5 },
              { label: 'Top 10', val: 10 },
              { label: `Tất cả (${ranking.length})`, val: 0 },
            ].map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => setLimit(opt.val)}
                className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-bold transition ${
                  limit === opt.val
                    ? 'bg-amber-400 text-slate-900 shadow-sm'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Danh sách xếp hạng */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
            {visibleList.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-300">
                Chưa có dữ liệu đường đua.
              </div>
            ) : (
              visibleList.map((item) => {
                const style = getRankBadge(item.rank);
                const isSelectedWinner = isFinished && winnerSet.has(String(item.id));
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition ${style.rowCls}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-black ${style.pillCls}`}
                      >
                        {style.medal}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">
                          {item.full_name || item.shortName}
                        </div>
                        <div className="text-[10px] text-slate-300 flex items-center gap-1.5">
                          <span>Số #{item.numberLabel}</span>
                          {item.isTeam && <span>• Đại diện Đội</span>}
                          {item.bonusPoints > 0 && (
                            <span className="text-amber-300 font-black">
                              • 🎁 +{item.bonusPoints}đ săn quà
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isSelectedWinner && (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black shadow-sm">
                        <Sparkles className="w-3 h-3" />
                        Được chọn
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Disclaimer bắt buộc */}
          <div className="px-3 py-2 bg-slate-950/70 border-t border-white/10 text-[10px] text-amber-200/90 text-center leading-snug">
            ℹ️ Đây là thứ hạng ngẫu nhiên của trò chơi, không phải thứ hạng học lực và không tự cộng điểm học tập.
          </div>
        </div>
      )}

      {/* Nút Cúp nổi góc phải dưới */}
      <button
        type="button"
        onClick={onToggle}
        className="group flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs shadow-xl border-2 border-white/80 transition active:scale-95"
        title="Mở / Thu gọn Bảng Xếp Hạng (Phím L)"
      >
        <Trophy className="w-4 h-4 text-[#B91C1C]" />
        <span>Bảng Xếp Hạng</span>
        {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
      </button>
    </div>
  );
}
