import React from 'react';
import { Star, Flag } from 'lucide-react';
import { getTeamMeta } from './armyMarchConfig';

// Cột trái "★ BẢNG HÀNH QUÂN" phong cách giấy kem ấm
// - Chế độ 1/3 về cuối: ẩn tên học sinh tụt lại bằng "❓ Đang bị bỏ lại..." tới khi Ống Nhòm soi ra!
// - Chế độ 4 Tổ thi đua: hiển thị bảng xếp hạng 4 Tổ trực tiếp kèm thanh tiến độ màu cờ Tổ!
export default function ArmyMarchLeaderboard({
  ranking = [],
  teamRanking = [],
  selectionMode = 'last_1',
  highlightLast = false,
  classLabel = 'Lớp học',
  calledCount = 0,
}) {
  const isTeamMode = selectionMode === 'team_4';

  return (
    <aside className="w-[185px] sm:w-[220px] shrink-0 h-full flex flex-col bg-[#F5F1DE]/95 backdrop-blur-md border-r-2 border-amber-900/20 shadow-xl z-30 select-none">
      {/* Huy hiệu lớp + số lượt đã gọi */}
      <div className="px-2.5 pt-2.5 pb-2 flex flex-wrap items-center gap-1.5 border-b border-amber-900/15 bg-[#EDE6C8]/80">
        <span className="px-2 py-0.5 rounded-full bg-emerald-800 text-white text-[10px] font-black shadow-sm truncate max-w-[120px]">
          {classLabel} ({ranking.length})
        </span>
        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black">
          {isTeamMode ? `${teamRanking.length} Tổ` : `Đã gọi: ${calledCount}`}
        </span>
      </div>

      {/* BẢNG XẾP HẠNG 4 TỔ TRỰC TIẾP (chỉ hiện ở chế độ 4 Tổ thi đua) */}
      {isTeamMode && teamRanking.length > 0 && (
        <div className="px-2 py-2 border-b-2 border-amber-900/15 bg-amber-50/70 space-y-1.5">
          <div className="flex items-center justify-center space-x-1 text-[10.5px] font-black uppercase tracking-wider text-emerald-950">
            <Flag className="w-3 h-3 text-red-600" />
            <span>THI ĐUA 4 TỔ</span>
          </div>
          {teamRanking.map((team) => (
            <div
              key={team.id}
              className={`px-2 py-1 rounded-xl border transition-all ${
                team.rank === 1
                  ? 'bg-white border-amber-400 shadow-sm'
                  : 'bg-white/70 border-amber-900/10'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-black">
                <span className="flex items-center space-x-1.5 truncate">
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-white shadow-sm"
                    style={{ backgroundColor: team.color }}
                  />
                  <span className="text-slate-900">{team.name}</span>
                  <span className="text-[9.5px] font-bold text-slate-500">
                    ({team.memberCount})
                  </span>
                </span>
                <span
                  className="text-[10px] font-black"
                  style={{ color: team.color }}
                >
                  #{team.rank} • {team.progress}%
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(6, team.progress)}%`,
                    backgroundColor: team.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tiêu đề Bảng Hành Quân */}
      <div className="px-3 py-2 flex items-center justify-center space-x-1.5 border-b border-amber-900/15">
        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
        <span className="text-[11px] font-black uppercase tracking-wider text-emerald-950">
          BẢNG HÀNH QUÂN
        </span>
      </div>

      {/* Danh sách chiến sĩ xếp hạng trực tiếp */}
      <div className="flex-1 overflow-y-auto px-2 py-1.5 space-y-0.5 custom-scrollbar">
        {ranking.map((item, index) => {
          const rank = index + 1;
          const isMystery = Boolean(item.isMystery);
          const isLastAndHighlighted = !isMystery && highlightLast && item.isChosen;
          const isTop1 = rank === 1;
          const isTop2 = rank === 2;
          const isTop3 = rank === 3;
          const teamMeta = isTeamMode && item.team_group ? getTeamMeta(item.team_group) : null;

          return (
            <div
              key={item.id}
              className={`flex items-center space-x-2 px-2 py-1 rounded-lg text-xs transition-all duration-300 ${
                isMystery
                  ? 'bg-amber-200/90 text-amber-950 font-black border border-amber-500 animate-pulse shadow-sm'
                  : isLastAndHighlighted
                  ? 'bg-rose-200/90 text-rose-950 font-black border border-rose-400 shadow-sm'
                  : 'text-slate-800 hover:bg-amber-200/40 font-semibold'
              }`}
            >
              {/* Số thứ tự / Huy chương Top 3 / Chấm màu Tổ */}
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                  isMystery
                    ? 'bg-amber-600 text-white'
                    : isTeamMode && teamMeta
                    ? 'text-white shadow-sm'
                    : isTop1
                    ? 'bg-amber-400 text-amber-950 shadow-sm'
                    : isTop2
                    ? 'bg-slate-300 text-slate-800'
                    : isTop3
                    ? 'bg-orange-400 text-white'
                    : isLastAndHighlighted
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-500'
                }`}
                style={isTeamMode && teamMeta && !isMystery ? { backgroundColor: teamMeta.color } : undefined}
              >
                {isMystery ? '?' : isTeamMode && teamMeta ? `T${teamMeta.id}` : rank}
              </span>

              {/* Tên ngắn gọn dễ đọc */}
              <span className="truncate flex-1 text-[11.5px] leading-tight">
                {item.shortName || item.name}
              </span>

              {isLastAndHighlighted && (
                <span className="text-[9px] font-black text-rose-700 shrink-0">
                  ★
                </span>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
