import React, { useMemo, useState } from 'react';
import { X, Printer, Download, Send, BarChart3, Droplets, Award, BookOpen, MessageSquare, LayoutDashboard } from 'lucide-react';
import { MELON_ART_ASSETS, MELON_ART_CREDIT } from '../config/melonConfig';
import { computeStudentDetailedProfile } from '../systems/melonLedgerEngine';
import { formatShortVNDate, formatVNDate } from '../utils/melonCalendar';
import { printStudentProfilePdfA4 } from '../utils/melonProfilePdf';

const PROFILE_TABS = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'log', label: 'Nhật ký hoạt động', icon: BookOpen },
  { id: 'water', label: 'Lịch sử tưới cây', icon: Droplets },
  { id: 'harvest', label: 'Lịch sử thu hoạch', icon: Award },
  { id: 'chart', label: 'Biểu đồ tiến bộ', icon: BarChart3 },
  { id: 'notes', label: 'Nhận xét giáo viên', icon: MessageSquare },
];

export const MelonStudentProfileModal = ({
  isOpen,
  student,
  className = '',
  academicYear = '2026-2027',
  events = [],
  sessions = [],
  attendanceMapByDate = {},
  teacherNotes = [],
  canShowAvatar = true,
  isReadOnly = false,
  onClose,
  onAddTeacherNote,
  onExportPersonalCsv,
}) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const profile = useMemo(() => {
    if (!student) return null;
    return computeStudentDetailedProfile(student, events, sessions, attendanceMapByDate);
  }, [student, events, sessions, attendanceMapByDate]);

  if (!isOpen || !student || !profile) return null;

  const plantImg = MELON_ART_ASSETS.stages[profile.artIndex] || MELON_ART_ASSETS.stages[0];

  const handleSubmitNote = async (e) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setSavingNote(true);
    try {
      await onAddTeacherNote?.(student.id, noteInput.trim());
      setNoteInput('');
    } finally {
      setSavingNote(false);
    }
  };

  // Biểu đồ SVG tính 100% từ dữ liệu thật (không số liệu giả)
  const renderProgressChart = () => {
    const pts = profile.progressChart;
    if (!pts || pts.length === 0) {
      return (
        <div className="p-6 text-center rounded-2xl bg-white border border-[#e3e9d8] text-xs font-bold text-slate-500">
          Chưa có dữ liệu tưới cây thực tế để vẽ biểu đồ tiến bộ trong năm học này.
        </div>
      );
    }

    const maxCum = Math.max(20, ...pts.map((p) => p.cumulativeDrops));
    const width = Math.max(420, pts.length * 64);
    const height = 200;
    const padX = 36;
    const padY = 24;
    const plotW = width - padX * 2;
    const plotH = height - padY * 2;

    const coords = pts.map((p, idx) => {
      const x = pts.length === 1 ? padX + plotW / 2 : padX + (idx / (pts.length - 1)) * plotW;
      const y = padY + plotH - (p.cumulativeDrops / maxCum) * plotH;
      return { ...p, x, y };
    });

    const linePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');

    return (
      <div className="rounded-2xl bg-white border border-[#e3e9d8] p-3 space-y-2 overflow-x-auto">
        <div className="text-xs font-black text-[#104735]">
          Biểu đồ lũy kế giọt tri thức theo ngày học thực tế ({pts.length} ngày có ghi nhận)
        </div>
        <svg width={width} height={height} className="block mx-auto">
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padY + plotH - ratio * plotH;
            const val = Math.round(maxCum * ratio);
            return (
              <g key={ratio}>
                <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#e7eee0" strokeDasharray="3 3" />
                <text x={padX - 6} y={y + 3} textAnchor="end" fontSize="10" fill="#5e766b" fontWeight="bold">
                  {val}
                </text>
              </g>
            );
          })}
          {coords.length > 1 && (
            <polyline fill="none" stroke="#187451" strokeWidth="3" points={linePoints} />
          )}
          {coords.map((c) => (
            <g key={c.dateStr}>
              <circle cx={c.x} cy={c.y} r="5" fill="#ed9234" stroke="#ffffff" strokeWidth="2" />
              <text x={c.x} y={c.y - 9} textAnchor="middle" fontSize="10" fill="#104735" fontWeight="bold">
                {c.cumulativeDrops} (+{c.dayDrops})
              </text>
              <text x={c.x} y={height - 6} textAnchor="middle" fontSize="10" fill="#47685b" fontWeight="bold">
                {formatShortVNDate(c.dateStr)}
              </text>
            </g>
          ))}
        </svg>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-2 sm:p-4 bg-[#102d26]/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Hồ sơ thi đua cá nhân của ${student.fullName}`}
        className="w-full max-w-4xl max-h-[93vh] flex flex-col rounded-3xl bg-[#fffcf0] text-[#184837] border-2 border-[#d6dfcb] shadow-2xl overflow-hidden"
      >
        {/* Header Hồ sơ cá nhân */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#104735] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {canShowAvatar && student.avatar ? (
              <img
                src={student.avatar}
                alt={student.fullName}
                className="w-12 h-12 rounded-2xl bg-white/15 border border-white/30 object-cover shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-emerald-700 flex items-center justify-center text-xl font-black shrink-0">
                🍉
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[10.5px] uppercase tracking-wider font-black text-amber-300">
                Hồ sơ thi đua cá nhân · MR HAI
              </div>
              <h2 className="text-lg sm:text-xl font-black truncate">{student.fullName}</h2>
              <p className="text-xs text-emerald-100/90 font-semibold">
                Lớp {className} · Tổ {student.teamGroup} · Mã {student.code} · Năm học {academicYear}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() =>
                printStudentProfilePdfA4({
                  student,
                  profile,
                  className,
                  academicYear,
                  teacherNotes,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ffda72] hover:bg-[#f6cb52] text-[#523c09] text-xs font-black"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Xuất PDF A4</span>
            </button>
            <button
              type="button"
              onClick={() => onExportPersonalCsv?.(student.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold"
            >
              <X className="w-4 h-4" />
              <span>Đóng</span>
            </button>
          </div>
        </div>

        {/* 6 Tab hồ sơ */}
        <div className="px-4 py-2 bg-[#fffdf3] border-b border-[#e4eadb] flex items-center gap-1.5 overflow-x-auto shrink-0">
          {PROFILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                  active
                    ? 'bg-[#187451] text-white border-[#125d40]'
                    : 'bg-white text-[#184837] border-[#d6dfcb] hover:border-[#219467]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Nội dung từng tab */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {activeTab === 'overview' && (
            <>
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#f6f4df] to-[#fffef8] border border-[#dce4d0] flex flex-col sm:flex-row items-center gap-4">
                <img src={plantImg} alt={profile.stageName} className="h-28 w-36 object-contain shrink-0" />
                <div className="flex-1 space-y-1.5 text-center sm:text-left">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#187451] text-white text-xs font-black">
                    Giai đoạn {profile.stageNumber}/10 · {profile.stageName}
                  </div>
                  <div className="text-sm font-black text-[#104735]">
                    Tổng {profile.totalDrops} giọt · Đang tích lũy {profile.remainder}/20 giọt · Còn thiếu{' '}
                    {profile.dropsNeededToRipe} giọt để chín
                  </div>
                  <div className="text-xs font-bold text-[#184837]/85">
                    🍉 Quả đang chờ: <b>{profile.pending}</b> · Đã thu hoạch: <b>{profile.harvested} quả</b> · ★ Tổng điểm thi đua:{' '}
                    <b className="text-[#965810]">{profile.points} điểm</b>
                  </div>
                  <div className="melon-meter max-w-md mx-auto sm:mx-0">
                    <i className="melon-meter-fill" style={{ width: `${profile.progressPercent}%` }} />
                  </div>
                </div>
              </div>

              {/* Toàn bộ chỉ số chuyên cần & hoạt động cá nhân */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: 'Tổng giọt nước', value: profile.totalDrops },
                  { label: 'Quả đang chờ / Đã hái', value: `${profile.pending} / ${profile.harvested}` },
                  { label: 'Tổng điểm thi đua', value: `★ ${profile.points}` },
                  { label: 'Buổi có mặt / Tham gia HĐ', value: `${profile.presentSessionCount} / ${profile.activeSessionCount}` },
                  { label: 'Số lần phát biểu', value: profile.speakCount },
                  { label: 'Số lần trả lời đúng', value: profile.correctCount },
                  { label: 'Số lần tự sửa lỗi', value: profile.selfFixCount },
                  { label: 'Speaking / Bài tập', value: `${profile.speakingCount} / ${profile.homeworkCount}` },
                ].map((card) => (
                  <div key={card.label} className="p-3 rounded-2xl bg-white border border-[#e3e9d8] text-center">
                    <div className="text-lg font-black text-[#104735]">{card.value}</div>
                    <div className="text-[11px] font-bold text-[#184837]/75 mt-0.5">{card.label}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {activeTab === 'log' && (
            <div className="rounded-2xl bg-white border border-[#e3e9d8] divide-y divide-[#eff3e7] text-xs">
              {profile.events.length === 0 ? (
                <div className="p-6 text-center text-slate-500 font-bold">Chưa có hoạt động nào.</div>
              ) : (
                profile.events
                  .slice()
                  .reverse()
                  .map((ev) => (
                    <div key={ev.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-black text-[#104735]">
                          {formatVNDate(ev.session_date)} ({ev.session_code}) · {ev.label}
                        </div>
                        {ev.reason && <div className="text-[11px] text-amber-800">Lý do: {ev.reason}</div>}
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[#f6f4df] text-[11px] font-extrabold">
                        {ev.drops_delta ? `${ev.drops_delta > 0 ? '+' : ''}${ev.drops_delta} giọt` : ''}
                        {ev.points_delta ? `${ev.points_delta > 0 ? '+' : ''}${ev.points_delta} điểm` : ''}
                        {!ev.drops_delta && !ev.points_delta ? ev.event_type : ''}
                      </span>
                    </div>
                  ))
              )}
            </div>
          )}

          {activeTab === 'water' && (
            <div className="rounded-2xl bg-white border border-[#e3e9d8] divide-y divide-[#eff3e7] text-xs">
              {profile.waterEvents.length === 0 ? (
                <div className="p-6 text-center text-slate-500 font-bold">Chưa có lịch sử tưới cây.</div>
              ) : (
                profile.waterEvents
                  .slice()
                  .reverse()
                  .map((ev) => (
                    <div key={ev.id} className="p-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-[#104735]">{ev.label}</div>
                        <div className="text-[11px] text-slate-500">
                          {formatVNDate(ev.session_date)} · {ev.session_code} · Nguồn: {ev.source}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl bg-sky-50 text-sky-900 font-black">
                        +{ev.drops_delta} giọt 💧
                      </span>
                    </div>
                  ))
              )}
            </div>
          )}

          {activeTab === 'harvest' && (
            <div className="rounded-2xl bg-white border border-[#e3e9d8] divide-y divide-[#eff3e7] text-xs">
              {profile.harvestEvents.length === 0 ? (
                <div className="p-6 text-center text-slate-500 font-bold">Chưa có lượt thu hoạch nào.</div>
              ) : (
                profile.harvestEvents
                  .slice()
                  .reverse()
                  .map((ev) => (
                    <div key={ev.id} className="p-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-[#104735]">{ev.label}</div>
                        <div className="text-[11px] text-slate-500">
                          {formatVNDate(ev.session_date)} · {ev.session_code}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-xl font-black ${
                          ev.points_delta >= 0 ? 'bg-amber-100 text-[#965810]' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {ev.points_delta >= 0 ? `+${ev.points_delta}` : ev.points_delta} điểm ★
                      </span>
                    </div>
                  ))
              )}
            </div>
          )}

          {activeTab === 'chart' && renderProgressChart()}

          {activeTab === 'notes' && (
            <div className="space-y-3">
              {!isReadOnly && (
                <form onSubmit={handleSubmitNote} className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder={`Nhập nhận xét thi đua cho ${student.fullName}...`}
                    className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#d6dfcb] text-xs font-bold outline-none focus:border-[#187451]"
                  />
                  <button
                    type="submit"
                    disabled={savingNote || !noteInput.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#187451] hover:bg-[#125d40] disabled:opacity-45 text-white text-xs font-black"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Lưu nhận xét</span>
                  </button>
                </form>
              )}

              <div className="rounded-2xl bg-white border border-[#e3e9d8] divide-y divide-[#eff3e7] text-xs">
                {teacherNotes.length === 0 ? (
                  <div className="p-6 text-center text-slate-500 font-bold">
                    Chưa có nhận xét giáo viên cho học sinh này.
                  </div>
                ) : (
                  teacherNotes.map((n) => (
                    <div key={n.id} className="p-3 space-y-0.5">
                      <div className="font-bold text-[#104735]">{n.note}</div>
                      <div className="text-[10.5px] text-slate-500">
                        {n.created_at ? new Date(n.created_at).toLocaleString('vi-VN') : ''}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-2 bg-[#f6f4df] border-t border-[#e4eadb] text-[11px] font-bold text-[#184837]/75 flex justify-between">
          <span>{MELON_ART_CREDIT}</span>
          <span>Mọi chỉ số & biểu đồ tính 100% từ sổ giao dịch thực tế</span>
        </div>
      </div>
    </div>
  );
};
