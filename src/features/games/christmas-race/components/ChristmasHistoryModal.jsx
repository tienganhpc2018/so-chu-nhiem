import React, { useMemo, useState } from 'react';
import { X, Download, History, Search, Filter, CheckCircle2, CloudOff } from 'lucide-react';
import { CHRISTMAS_MODES } from '../config/christmasConfig';
import { buildHistoryCsv } from '../systems/christmasHistoryStore';

/**
 * Trang Lịch Sử & Thống Kê Cuộc Đua Ông Già Noel
 * - Lọc theo Lớp, Chế độ chơi, Từ khóa học sinh / câu hỏi
 * - Phân biệt rõ: Tổng lượt gọi vs Số câu trả lời đúng vs Tỷ lệ đúng
 * - Xuất file CSV tiếng Việt đầy đủ dấu (UTF-8 BOM mở đẹp trên Excel)
 */
export default function ChristmasHistoryModal({
  isOpen,
  onClose,
  history = [],
  classes = [],
}) {
  const [classFilter, setClassFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((item) => {
      if (classFilter !== 'all' && String(item.classId) !== String(classFilter)) return false;
      if (modeFilter !== 'all' && item.mode !== modeFilter) return false;
      if (q) {
        const hay = [
          item.className,
          ...(item.winnerNames || []),
          item.questionText,
          item.rewardTitle,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [history, classFilter, modeFilter, query]);

  const stats = useMemo(() => {
    const totalRounds = filtered.length;
    const totalCalled = filtered.reduce((acc, r) => acc + (r.winnerNames?.length || 0), 0);
    const graded = filtered.filter(
      (r) => r.answerResult === 'correct' || r.answerResult === 'wrong'
    );
    const correctCount = graded.filter((r) => r.answerResult === 'correct').length;
    const accuracy = graded.length > 0 ? Math.round((correctCount / graded.length) * 100) : null;
    const totalPoints = filtered.reduce((acc, r) => acc + (Number(r.pointsAwarded) || 0), 0);
    return { totalRounds, totalCalled, gradedCount: graded.length, correctCount, accuracy, totalPoints };
  }, [filtered]);

  if (!isOpen) return null;

  const handleExportCsv = () => {
    const csvContent = buildHistoryCsv(filtered);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lich-su-cuoc-dua-ong-gia-noel-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-3xl border-2 border-amber-300/70 bg-[#12355B] text-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 bg-gradient-to-r from-[#D62839] via-[#B91C1C] to-[#146B3A] border-b border-amber-300/40">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="text-base font-black uppercase">
                Lịch Sử & Thống Kê — Cuộc Đua Ông Già Noel
              </h2>
              <p className="text-[11px] text-amber-100">
                Phân biệt số lượt gọi ngẫu nhiên và kết quả trả lời câu hỏi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 text-xs font-black transition"
            >
              <Download className="w-3.5 h-3.5" />
              Xuất Excel / CSV
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-black/25 hover:bg-black/45 text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Thẻ thống kê nhanh */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 px-5 py-3 bg-slate-950/40 border-b border-white/10">
          <div className="p-3 rounded-xl bg-white/10 border border-white/10">
            <div className="text-[11px] text-slate-300 font-semibold">Tổng số lượt đua</div>
            <div className="text-xl font-black text-amber-300">{stats.totalRounds}</div>
          </div>
          <div className="p-3 rounded-xl bg-white/10 border border-white/10">
            <div className="text-[11px] text-slate-300 font-semibold">Lượt học sinh được gọi</div>
            <div className="text-xl font-black text-sky-300">{stats.totalCalled}</div>
          </div>
          <div className="p-3 rounded-xl bg-white/10 border border-white/10">
            <div className="text-[11px] text-slate-300 font-semibold">Trả lời đúng</div>
            <div className="text-xl font-black text-emerald-300">
              {stats.correctCount}/{stats.gradedCount}
              {stats.accuracy !== null ? ` (${stats.accuracy}%)` : ''}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-white/10 border border-white/10">
            <div className="text-[11px] text-slate-300 font-semibold">Tổng điểm trò chơi</div>
            <div className="text-xl font-black text-amber-200">+{stats.totalPoints}</div>
          </div>
        </div>

        {/* Bộ lọc */}
        <div className="flex flex-wrap items-center gap-2 px-5 py-3 bg-slate-900/50 border-b border-white/10">
          <Filter className="w-4 h-4 text-amber-300 shrink-0" />
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-950/80 border border-white/20 text-xs font-bold text-white"
          >
            <option value="all">Tất cả các lớp</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-950/80 border border-white/20 text-xs font-bold text-white"
          >
            <option value="all">Tất cả 5 chế độ</option>
            {CHRISTMAS_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tên học sinh, câu hỏi, phần quà..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-950/80 border border-white/20 text-xs text-white focus:outline-none focus:border-amber-300"
            />
          </div>
        </div>

        {/* Bảng dữ liệu */}
        <div className="flex-1 overflow-auto p-4">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-300">
              Chưa có lịch sử lượt đua nào khớp bộ lọc.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/15 text-amber-200 uppercase text-[10px]">
                  <th className="py-2 px-2">Thời gian</th>
                  <th className="py-2 px-2">Lớp</th>
                  <th className="py-2 px-2">Chế độ</th>
                  <th className="py-2 px-2">Người thắng / Top 3</th>
                  <th className="py-2 px-2">Câu hỏi / Quà</th>
                  <th className="py-2 px-2 text-center">Điểm</th>
                  <th className="py-2 px-2 text-center">Đồng bộ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filtered.map((item) => (
                  <tr key={item.roundId} className="hover:bg-white/5">
                    <td className="py-2.5 px-2 whitespace-nowrap text-slate-300">
                      <div>
                        {item.completedAt
                          ? new Date(item.completedAt).toLocaleString('vi-VN')
                          : '—'}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        ⏱ {item.durationSeconds}s • 👥 {item.participantCount} HS
                      </div>
                    </td>
                    <td className="py-2.5 px-2 font-bold text-white">
                      {item.className || 'Lớp hiện tại'}
                    </td>
                    <td className="py-2.5 px-2 text-sky-200 font-semibold">
                      {item.modeLabel || item.mode}
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="font-black text-amber-300">
                        🏆 {(item.winnerNames || []).join(', ') || '—'}
                      </div>
                      {item.top3Names?.length > 1 && (
                        <div className="text-[10px] text-slate-300">
                          Top 3: {item.top3Names.join(' → ')}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 max-w-[240px]">
                      {item.questionText && (
                        <div className="truncate text-slate-200" title={item.questionText}>
                          ❓ {item.questionText}
                        </div>
                      )}
                      {item.answerResult && (
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            item.answerResult === 'correct'
                              ? 'bg-emerald-500/30 text-emerald-200'
                              : item.answerResult === 'wrong'
                              ? 'bg-rose-500/30 text-rose-200'
                              : 'bg-slate-600 text-slate-200'
                          }`}
                        >
                          {item.answerResult === 'correct'
                            ? 'Trả lời Đúng'
                            : item.answerResult === 'wrong'
                            ? 'Trả lời Sai'
                            : 'Bỏ qua'}
                        </span>
                      )}
                      {item.rewardTitle && (
                        <div className="text-emerald-200 font-semibold">🎁 {item.rewardTitle}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-center font-black text-amber-300">
                      {item.pointsAwarded ? `+${item.pointsAwarded}` : '0'}
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      {item.syncedDb ? (
                        <span
                          className="inline-flex items-center gap-1 text-emerald-300 text-[10px] font-bold"
                          title="Đã đồng bộ bảng game_rounds trên Supabase"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> DB
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 text-slate-400 text-[10px]"
                          title="Lưu cục bộ trên thiết bị (chưa kích hoạt bảng game_rounds trên Supabase)"
                        >
                          <CloudOff className="w-3.5 h-3.5" /> Local
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
