import React, { useMemo, useState } from 'react';
import {
  X,
  Play,
  Gamepad2,
  Users,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  BarChart3,
  CheckCircle2,
} from 'lucide-react';
import {
  GAME_CENTER_REGISTRY,
  incrementGamePlayCount,
  loadGamePlayCounts,
} from '../registry/gameRegistry';
import { loadRaceHistory } from '../christmas-race/systems/christmasHistoryStore';

/**
 * Màn hình Hub tổng hợp "🎮 MR HAI – GAME CENTER"
 * - Quy tụ trọn bộ 5 trò chơi tương tác lớp học dạng phòng chọn game có ảnh bìa
 * - Thống kê lượt chơi thực tế & quản lý trạng thái chống gọi trùng đồng bộ toàn phòng game
 */
export default function GameCenterModal({
  isOpen,
  onClose,
  classes = [],
  currentClass = null,
  students = [],
  calledStudentIds = [],
  onSelectClass,
  onResetCalled,
  onLaunchGame,
}) {
  const [playCounts, setPlayCounts] = useState(() => loadGamePlayCounts());
  const [showCalledList, setShowCalledList] = useState(false);

  const christmasHistoryCount = useMemo(() => {
    const all = loadRaceHistory();
    if (!currentClass?.id) return all.length;
    return all.filter((h) => String(h.classId) === String(currentClass.id)).length;
  }, [currentClass?.id, isOpen]);

  const stats = useMemo(() => {
    const total = students.length;
    const present = students.filter(
      (s) => s.status !== 'Absent_Perm' && s.status !== 'Absent_NoPerm' && !s.isAbsent
    ).length;
    const calledSet = new Set(calledStudentIds.map(String));
    const calledStudents = students.filter((s) => calledSet.has(String(s.id)));
    const remaining = Math.max(0, present - calledStudents.length);
    const totalPlays =
      Object.values(playCounts).reduce((a, b) => a + (Number(b) || 0), 0) + christmasHistoryCount;
    return { total, present, calledStudents, remaining, totalPlays };
  }, [students, calledStudentIds, playCounts, christmasHistoryCount]);

  if (!isOpen) return null;

  const handleLaunch = (game) => {
    const updated = incrementGamePlayCount(game.id);
    setPlayCounts(updated);
    onLaunchGame?.(game.modalKey);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md">
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-3xl border-2 border-amber-300/60 bg-gradient-to-br from-[#0B1F35] via-[#12355B] to-[#0A1929] text-white shadow-2xl overflow-hidden">
        {/* Header phòng Game Center */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-gradient-to-r from-[#0F2A47] via-[#146B3A] to-[#B91C1C] border-b border-amber-300/40">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-300 text-slate-950 flex items-center justify-center shadow-lg">
              <Gamepad2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-2xl font-black tracking-wide uppercase">
                  MR HAI – GAME CENTER
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black">
                  {GAME_CENTER_REGISTRY.length} MODULE HỌC TẬP
                </span>
              </div>
              <p className="text-xs text-amber-100/95 font-semibold">
                Trung tâm trò chơi gọi tên, ôn tập Tiếng Anh & thi đua lớp học đồng bộ Sổ Nề Nếp
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {classes.length > 0 && (
              <select
                value={currentClass?.id || ''}
                onChange={(e) => onSelectClass?.(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-950/70 border border-amber-300/50 text-xs font-black text-amber-200"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    Lớp {c.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black/35 hover:bg-black/55 text-xs font-black transition"
            >
              <X className="w-4 h-4" />
              Đóng
            </button>
          </div>
        </div>

        {/* Thanh thống kê lớp & Chống gọi trùng đồng bộ toàn phòng game */}
        <div className="shrink-0 px-5 sm:px-6 py-3 bg-slate-950/50 border-b border-white/10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/10">
                <Users className="w-3.5 h-3.5 text-sky-300" />
                <span>Sĩ số:</span>
                <b className="text-white">{stats.total}</b>
                <span className="text-slate-400">({stats.present} có mặt)</span>
              </div>

              <button
                type="button"
                onClick={() => setShowCalledList((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/40 text-amber-200 font-bold transition"
                title="Bấm để xem danh sách học sinh đã gọi trong tiết học này"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                <span>
                  Đã gọi xuyên game: <b>{stats.calledStudents.length}</b> • Còn lại:{' '}
                  <b className="text-emerald-300">{stats.remaining}</b>
                </span>
              </button>

              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/10 text-sky-200 font-bold">
                <BarChart3 className="w-3.5 h-3.5 text-amber-300" />
                <span>Tổng lượt chơi: {stats.totalPlays}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onResetCalled}
              disabled={stats.calledStudents.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-black transition"
              title="Xóa danh sách đã gọi chung cho toàn bộ các trò chơi của lớp hiện tại"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại lượt gọi toàn phòng game
            </button>
          </div>

          {showCalledList && (
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/10 text-xs">
              <div className="text-[11px] font-bold text-amber-200 mb-1.5 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Danh sách học sinh đã được gọi trong phiên (đồng bộ chống trùng giữa các game):
              </div>
              {stats.calledStudents.length === 0 ? (
                <div className="text-slate-400">Chưa có học sinh nào được gọi trong phiên này.</div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {stats.calledStudents.map((st) => (
                    <span
                      key={st.id}
                      className="px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/30 text-amber-100 font-bold"
                    >
                      {st.full_name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Lưới 5 phòng game */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {GAME_CENTER_REGISTRY.map((game) => {
              const count =
                (Number(playCounts[game.id]) || 0) +
                (game.id === 'christmas_race' ? christmasHistoryCount : 0);

              return (
                <div
                  key={game.id}
                  className="group flex flex-col rounded-2xl border border-white/15 hover:border-amber-300/80 bg-slate-900/75 overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-200 hover:-translate-y-0.5"
                >
                  {/* Ảnh bìa game 16:9 */}
                  <div
                    className={`relative h-36 bg-gradient-to-br ${game.fallbackGradient} overflow-hidden flex items-center justify-center`}
                  >
                    {game.coverImage ? (
                      <img
                        src={game.coverImage}
                        alt={game.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="text-6xl drop-shadow-xl group-hover:scale-110 transition-transform">
                        {game.icon}
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-black/20" />

                    {/* Nhãn nổi bật & lượt chơi */}
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black shadow">
                      {game.badge}
                    </span>
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-sm border border-white/20 text-[10px] font-bold text-amber-100">
                      🎮 {count} lượt
                    </span>

                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center gap-2">
                      <span className="text-2xl drop-shadow">{game.icon}</span>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-black text-white truncate drop-shadow">
                          {game.title}
                        </h3>
                        <p className="text-[10px] text-amber-200/90 font-semibold uppercase tracking-wider">
                          {game.englishTitle}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Mô tả + Nhãn tính năng + Nút Chơi ngay */}
                  <div className="flex-1 flex flex-col p-4 gap-3">
                    <p className="text-xs text-slate-200 leading-relaxed flex-1">
                      {game.description}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {game.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-md bg-white/10 border border-white/10 text-[10px] font-bold text-sky-200"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleLaunch(game)}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#D62839] via-red-600 to-[#146B3A] hover:brightness-110 border border-amber-300/70 text-white font-black text-xs sm:text-sm shadow-lg flex items-center justify-center gap-1.5 transition active:scale-95"
                    >
                      <Play className="w-4 h-4 fill-amber-300 text-amber-300" />
                      Chơi ngay
                      <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
