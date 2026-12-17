import React, { useState } from 'react';
import {
  Search,
  Undo2,
  Lock,
  Unlock,
  VolumeX,
  Volume2,
  Tv,
  LayoutGrid,
  Sparkles,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { ALL_MELON_ACTIVITIES, MELON_ACTIVITIES } from '../config/melonConfig';
import { formatVNDate } from '../utils/melonCalendar';

/**
 * A. TEACHER CONTROL MODE — Tối ưu thao tác một tay trên điện thoại của giáo viên
 * Hiển thị: Chọn lớp, Chọn buổi, Tìm học sinh, Điểm danh, +1/+2/+3/+5, Chọn hoạt động, Thu hoạch, Hoàn tác, Chốt buổi
 */
export const MelonTeacherControlView = ({
  classes = [],
  currentClass = null,
  sessions = [],
  activeSessionCode = '',
  selectedDate = '',
  isSessionClosed = false,
  isSunday = false,
  isPastDate = false,
  connectionStatus = 'connected', // 'connected' | 'syncing' | 'offline' | 'saved'
  students = [],
  studentStateMap,
  canUndo = false,
  muteLocalForTv = true,
  isBusy = false,
  onSelectClass,
  onSelectSession,
  onWaterStudent,
  onHarvestStudent,
  onToggleAttendance,
  onUndoLast,
  onOpenCloseSession,
  onToggleMuteLocalForTv,
  onSwitchToOverview,
  onOpenStudentProfile,
}) => {
  const [search, setSearch] = useState('');
  const [selectedActivityCode, setSelectedActivityCode] = useState('correct');
  const [pastReason, setPastReason] = useState('');

  const selectedActivity =
    ALL_MELON_ACTIVITIES.find((a) => a.code === selectedActivityCode) || MELON_ACTIVITIES[1];

  const filtered = students.filter((st) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return st.fullName.toLowerCase().includes(q) || st.displayName.toLowerCase().includes(q);
  });

  const writeDisabled = isSessionClosed || isSunday || isBusy;

  const statusBadge = {
    connected: { text: '🟢 Đã kết nối', cls: 'bg-emerald-400/25 text-emerald-100 border-emerald-300/40' },
    syncing: { text: '🔄 Đang đồng bộ...', cls: 'bg-sky-400/25 text-sky-100 border-sky-300/40' },
    offline: { text: '🔴 Mất kết nối', cls: 'bg-rose-500/35 text-rose-100 border-rose-300/50' },
    saved: { text: '✅ Đã lưu thành công', cls: 'bg-amber-300 text-[#523c09] border-amber-200' },
  }[connectionStatus] || { text: '🟢 Đã kết nối', cls: 'bg-emerald-400/25 text-emerald-100 border-emerald-300/40' };

  return (
    <div className="flex flex-col min-h-[calc(100dvh-56px)] bg-[#f6f4df] text-[#184837]">
      {/* Thanh điều khiển gọn trên cùng (chọn lớp, buổi, tìm kiếm + chỉ báo trạng thái đồng bộ) */}
      <div className="sticky top-0 z-20 bg-[#104735] text-white p-2.5 space-y-2 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-black leading-tight flex items-center gap-1.5 flex-wrap">
              <span>📱 Điều khiển Giáo viên</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${statusBadge.cls}`}>
                {statusBadge.text}
              </span>
              {isSessionClosed && (
                <span className="px-1.5 py-0.5 rounded bg-rose-500 text-[10px] font-black">ĐÃ CHỐT</span>
              )}
            </div>
            <div className="text-[11px] text-emerald-100/90 font-semibold">
              {formatVNDate(selectedDate)} · Thao tác 1 tay mượt mà
            </div>
          </div>
          <button
            type="button"
            onClick={onSwitchToOverview}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#ffda72] text-[#523c09] text-xs font-black shrink-0"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Toàn cảnh</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <select
            aria-label="Chọn lớp"
            value={currentClass?.id || ''}
            onChange={(e) => {
              const found = classes.find((c) => String(c.id) === String(e.target.value));
              if (found) onSelectClass?.(found);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-[#fffef6] text-[#184837] text-xs font-extrabold"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Chọn buổi"
            value={activeSessionCode}
            onChange={(e) => onSelectSession?.(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-[#fffef6] text-[#184837] text-xs font-extrabold"
          >
            {sessions.map((s) => (
              <option key={s.session_code} value={s.session_code}>
                {s.label} {s.is_closed ? '(Chốt)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm nhanh học sinh..."
              className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white text-[#184837] text-xs font-bold outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Chọn hoạt động mặc định"
            value={selectedActivityCode}
            onChange={(e) => setSelectedActivityCode(e.target.value)}
            className="px-2 py-1.5 rounded-xl bg-emerald-900 text-amber-200 border border-emerald-600 text-[11px] font-extrabold max-w-[148px]"
          >
            {ALL_MELON_ACTIVITIES.map((act) => (
              <option key={act.code} value={act.code}>
                {act.shortLabel}
              </option>
            ))}
          </select>
        </div>

        {isPastDate && !isSunday && (
          <input
            type="text"
            value={pastReason}
            onChange={(e) => setPastReason(e.target.value)}
            placeholder="Bắt buộc: Lý do ghi bổ sung ngày cũ..."
            className="w-full px-2.5 py-1.5 rounded-xl bg-amber-100 text-amber-950 placeholder:text-amber-800/70 text-xs font-bold outline-none"
          />
        )}
      </div>

      {/* Danh sách học sinh tối ưu 1 tay — vị trí cố định không nhảy dòng */}
      <div className="flex-1 p-2 space-y-1.5 pb-20">
        {filtered.map((st, idx) => {
          const s = studentStateMap.get(st.id);
          if (!s) return null;
          const rowDisabled = writeDisabled || s.isAbsent;
          return (
            <div
              key={st.id}
              className={`rounded-2xl p-2.5 border transition-colors ${
                s.isAbsent
                  ? 'bg-[#ebebe6] border-[#d3d3cd] text-[#787674]'
                  : s.pending > 0
                  ? 'bg-[#fff4d1] border-[#e4ac39]'
                  : 'bg-[#fffdf6] border-[#d6dfcb]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => onOpenStudentProfile?.(st)}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="font-black text-sm truncate">
                    {idx + 1}. {st.fullName}
                  </div>
                  <div className="text-[11px] font-bold flex flex-wrap items-center gap-2 text-[#184837]/80">
                    <span className="text-[#1375a4]">💧 {s.displayDrops}/20</span>
                    <span>GĐ {s.stageNumber}/10 · {s.stageName}</span>
                    {s.pending > 0 && <span className="text-[#ac3827] font-black">🍉 {s.pending} chín</span>}
                    <span className="text-[#965810]">★ {s.points}đ</span>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={isSessionClosed || isSunday || isBusy || (!s.isAbsent && !s.canSwitchToAbsent)}
                  onClick={() => onToggleAttendance?.(st, s.isAbsent ? 'present' : 'absent')}
                  className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-extrabold border disabled:opacity-40 ${
                    s.isAbsent
                      ? 'bg-slate-600 text-white border-slate-700'
                      : 'bg-emerald-50 text-[#187451] border-emerald-200'
                  }`}
                >
                  {s.isAbsent ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                  <span>{s.isAbsent ? 'Vắng' : 'Có mặt'}</span>
                </button>
              </div>

              {/* Hàng nút thao tác nhanh 1 tay: +1, +2, +3, +5, hoạt động chọn & Hái */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {MELON_ACTIVITIES.map((act) => (
                  <button
                    key={act.code}
                    type="button"
                    disabled={rowDisabled}
                    onClick={() => onWaterStudent?.(st, act, isPastDate ? pastReason : '')}
                    className={`flex-1 min-w-[46px] py-1.5 px-2 rounded-xl text-xs font-black disabled:opacity-40 ${act.badgeClass}`}
                  >
                    +{act.drops}
                  </button>
                ))}
                {!MELON_ACTIVITIES.some((a) => a.code === selectedActivity.code) && (
                  <button
                    type="button"
                    disabled={rowDisabled}
                    onClick={() => onWaterStudent?.(st, selectedActivity, isPastDate ? pastReason : '')}
                    className={`py-1.5 px-2.5 rounded-xl text-xs font-black disabled:opacity-40 ${selectedActivity.badgeClass}`}
                  >
                    {selectedActivity.shortLabel}
                  </button>
                )}
                <button
                  type="button"
                  disabled={rowDisabled || s.pending <= 0}
                  onClick={() => onHarvestStudent?.(st, 1)}
                  className="py-1.5 px-2.5 rounded-xl bg-[#ffda72] hover:bg-[#f6cb52] disabled:opacity-35 text-[#523c09] text-xs font-black border border-[#e4ac39] inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Hái</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Thanh đáy cố định thao tác 1 tay */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#d6dfcb] px-2.5 py-2 flex items-center justify-between gap-1.5 shadow-lg">
        <button
          type="button"
          onClick={onUndoLast}
          disabled={!canUndo || isSessionClosed || isBusy}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 text-xs font-extrabold"
        >
          <Undo2 className="w-4 h-4" />
          <span>Hoàn tác</span>
        </button>

        <button
          type="button"
          onClick={onToggleMuteLocalForTv}
          title="Ưu tiên phát âm thanh trên Tivi lớp học khi dùng điện thoại điều khiển"
          className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-extrabold border ${
            muteLocalForTv
              ? 'bg-sky-50 text-sky-900 border-sky-300'
              : 'bg-emerald-50 text-emerald-900 border-emerald-300'
          }`}
        >
          {muteLocalForTv ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <Tv className="w-3.5 h-3.5" />
          <span className="hidden xs:inline">{muteLocalForTv ? 'Loa ở Tivi' : 'Loa máy này'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenCloseSession}
          className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-black text-white ${
            isSessionClosed ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#187451] hover:bg-[#125d40]'
          }`}
        >
          {isSessionClosed ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          <span>{isSessionClosed ? 'Mở lại buổi' : 'Chốt buổi'}</span>
        </button>
      </div>
    </div>
  );
};
