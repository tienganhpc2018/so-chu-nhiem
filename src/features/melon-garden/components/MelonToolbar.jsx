import React from 'react';
import { Search, CheckSquare, Square, Users, Sparkles, X } from 'lucide-react';
import { MELON_ACTIVITIES } from '../config/melonConfig';

export const MelonToolbar = ({
  stats,
  searchQuery,
  filterMode,
  batchMode,
  selectedIds = [],
  isSunday = false,
  isReadOnly = false,
  isPastDate = false,
  batchReason = '',
  onSearchChange,
  onFilterChange,
  onToggleBatchMode,
  onSelectTeam,
  onSelectAllPresent,
  onClearSelection,
  onBatchReasonChange,
  onBatchWater,
  onHarvestAllRipe,
}) => {
  const filterTabs = [
    { id: 'all', label: `Tất cả (${stats.total})` },
    { id: 'ripe', label: `🍉 Quả chín (${stats.ripeStudentCount})` },
    { id: 'unrecorded', label: `⏳ Chưa ghi buổi này (${stats.unrecordedCount})` },
  ];

  return (
    <div className="px-3 pt-1.5 pb-1 space-y-1.5">
      {/* Hàng tổng quan + Tìm kiếm + Lọc + Hái tất cả */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#184837]">
          <span className="px-2 py-1 rounded-lg bg-white/80 border border-[#d6dfcb]">
            👥 <b>{stats.presentCount}</b>/{stats.total} có mặt
            {stats.absentCount > 0 && <span className="text-rose-700"> · {stats.absentCount} vắng</span>}
            {stats.unmarkedCount > 0 && <span className="text-slate-500"> · {stats.unmarkedCount} chưa ĐD</span>}
          </span>
          <span className="px-2 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-900">
            💧 Buổi này: <b>+{stats.sessionDrops}</b> giọt
          </span>
          <span className="px-2 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-950">
            🍉 Chờ hái: <b>{stats.totalPending}</b> quả
          </span>
          <span className="px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950">
            ★ Tổng điểm: <b>{stats.totalPoints}</b>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          {/* Tìm theo tên */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm tên học sinh..."
              className="pl-8 pr-7 py-1 rounded-xl bg-[#fffef6] border border-[#d6dfcb] text-xs font-bold text-[#184837] outline-none focus:border-[#187451] w-40 sm:w-48"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Bộ lọc nhanh */}
          <div className="inline-flex items-center gap-1">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border transition-colors ${
                  filterMode === tab.id
                    ? 'bg-[#187451] text-white border-[#125d40]'
                    : 'bg-[#fffef6] text-[#184837] border-[#d6dfcb] hover:border-[#219467]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Chế độ chọn nhiều em / ghi theo nhóm */}
          {!isReadOnly && (
            <button
              type="button"
              disabled={isSunday}
              onClick={onToggleBatchMode}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold border transition-colors disabled:opacity-45 ${
                batchMode
                  ? 'bg-cyan-700 text-white border-cyan-800'
                  : 'bg-[#fffef6] text-[#184837] border-[#d6dfcb] hover:border-cyan-600'
              }`}
            >
              {batchMode ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
              <span>Chọn nhiều / Nhóm</span>
            </button>
          )}

          {/* Thu hoạch tất cả quả chín của các em có mặt */}
          {!isReadOnly && stats.harvestablePending > 0 && (
            <button
              type="button"
              disabled={isSunday}
              onClick={onHarvestAllRipe}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#ffda72] hover:bg-[#f6cb52] disabled:opacity-45 text-[#523c09] font-black text-xs border border-[#e4ac39] transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hái tất cả ({stats.harvestablePending} quả)</span>
            </button>
          )}
        </div>
      </div>

      {/* Thanh xem trước & ghi hàng loạt theo nhóm / nhiều em có mặt */}
      {batchMode && !isReadOnly && !isSunday && (
        <div className="p-2 rounded-2xl bg-cyan-50/90 border border-cyan-300 flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-extrabold text-cyan-950">
            <Users className="w-4 h-4 text-cyan-700" />
            <span>Đã chọn {selectedIds.length} em có mặt:</span>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {[1, 2, 3, 4].map((team) => (
              <button
                key={team}
                type="button"
                onClick={() => onSelectTeam(team)}
                className="px-2 py-1 rounded-lg bg-white hover:bg-cyan-100 text-cyan-900 border border-cyan-300 font-bold text-[11px]"
              >
                + Tổ {team}
              </button>
            ))}
            <button
              type="button"
              onClick={onSelectAllPresent}
              className="px-2 py-1 rounded-lg bg-white hover:bg-cyan-100 text-cyan-900 border border-cyan-300 font-bold text-[11px]"
            >
              Tất cả có mặt
            </button>
            <button
              type="button"
              onClick={onClearSelection}
              className="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px]"
            >
              Bỏ chọn
            </button>
          </div>

          {isPastDate && (
            <input
              type="text"
              value={batchReason}
              onChange={(e) => onBatchReasonChange(e.target.value)}
              placeholder="Bắt buộc: Lý do bổ sung ngày cũ..."
              className="px-2.5 py-1 rounded-xl bg-white border border-amber-400 text-xs font-bold text-amber-950 outline-none min-w-[200px]"
            />
          )}

          <div className="flex items-center gap-1.5 ml-auto flex-wrap">
            {MELON_ACTIVITIES.map((act) => (
              <button
                key={act.code}
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => onBatchWater(act)}
                className={`px-2.5 py-1 rounded-xl text-xs font-extrabold disabled:opacity-40 transition-colors ${act.badgeClass}`}
              >
                {act.shortLabel} ({selectedIds.length} em)
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
