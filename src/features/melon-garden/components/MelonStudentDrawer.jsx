import React, { useState } from 'react';
import { X, Download, Undo2, AlertTriangle, CheckCircle2, Sparkles, UserCheck, Lock } from 'lucide-react';
import {
  EXTRA_MELON_ACTIVITIES,
  MELON_ACTIVITIES,
  MELON_ART_ASSETS,
  MELON_ART_CREDIT,
  getStageLabel,
} from '../config/melonConfig';
import { formatVNDate } from '../utils/melonCalendar';

export const MelonStudentDrawer = ({
  student,
  state,
  className = '',
  selectedDate = '',
  activeSessionLabel = '',
  isSunday = false,
  isPastDate = false,
  isSessionClosed = false,
  isReadOnly = false,
  isBusy = false,
  justWatered = false,
  harvestPraise = null, // { qty, points, message } | null
  onClose,
  onOpenFullProfile,
  onWater,
  onHarvest,
  onSetAttendance,
  onRequestUndoEvent,
  onExportPersonalCsv,
}) => {
  const [backfillReason, setBackfillReason] = useState('');

  if (!student || !state) return null;

  const {
    totalDrops,
    harvested,
    pending,
    remainder,
    points,
    sessionDrops,
    attendanceStatus,
    isAbsent,
    canSwitchToAbsent,
    artIndex,
    nextCropPercent,
    reversedIds,
    events,
  } = state;

  const plantImg = harvestPraise
    ? MELON_ART_ASSETS.harvest
    : MELON_ART_ASSETS.stages[artIndex] || MELON_ART_ASSETS.stages[0];

  const writeDisabled = isReadOnly || isSunday || isSessionClosed || isAbsent || isBusy;
  const stageDesc = getStageLabel(remainder, pending);

  const handleActivityClick = (activity) => {
    onWater?.(student, activity, isPastDate ? backfillReason : '');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-[#102d26]/70 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Chi tiết cây dưa của ${student.fullName}`}
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-[#fffcf0] text-[#184837] border-2 border-[#d6dfcb] shadow-2xl p-4 sm:p-5 space-y-3"
      >
        {/* Đầu hộp thoại + Nút XEM HỒ SƠ THI ĐUA */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-xl font-black leading-tight text-[#104735] truncate">{student.fullName}</h2>
            <p className="text-xs font-bold text-[#184837]/80 mt-0.5">
              Lớp {className} · Tổ {student.teamGroup} · {formatVNDate(selectedDate)} ({activeSessionLabel}) ·{' '}
              <span className="text-[#1375a4]">Buổi này +{sessionDrops} giọt</span>
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenFullProfile?.(student)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#104735] hover:bg-[#187451] text-white text-xs font-black"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#ffda72]" />
              <span>Hồ sơ thi đua</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-[#d6dfcb] text-xs font-extrabold text-[#184837]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cảnh báo buổi học đã chốt */}
        {isSessionClosed && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center gap-2">
            <Lock className="w-4 h-4 text-rose-700 shrink-0" />
            <span>Buổi học này đã chốt sổ (khóa chỉnh sửa). Hãy mở lại buổi có lý do nếu cần bổ sung.</span>
          </div>
        )}

        {/* Hình cây dưa + hiệu ứng tưới / lời khen thu hoạch */}
        <div className="rounded-2xl bg-gradient-to-b from-[#f6f4df] to-[#fffef8] border border-[#e2e8d6] p-3 text-center space-y-1.5">
          <div className={`relative h-32 flex items-center justify-center ${justWatered ? 'melon-wet' : ''}`}>
            <img
              src={plantImg}
              alt={harvestPraise ? 'Thu hoạch dưa thành công' : stageDesc}
              className="h-32 max-w-[85%] object-contain"
            />
          </div>

          {harvestPraise && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-200 text-amber-950 text-xs font-black">
              <Sparkles className="w-4 h-4 text-amber-700" />
              <span>{harvestPraise.message}</span>
            </div>
          )}

          <div className="text-sm font-black text-[#104735]">
            {totalDrops} giọt tổng · Đã hái {harvested} quả · ★ {points} điểm thi đua
          </div>
          <div className="text-xs font-bold text-[#184837]/85">{stageDesc}</div>

          {pending > 0 ? (
            <div className="mt-2 p-2 rounded-xl bg-amber-50 border border-amber-300 text-left space-y-1">
              <div className="flex items-center justify-between text-xs font-extrabold text-amber-950">
                <span>🍉 {pending} quả chín chờ thu hoạch (20/20)</span>
                <span className="text-[#1375a4]">Vụ mới: {remainder}/20 giọt</span>
              </div>
              <div className="melon-meter">
                <i className="melon-meter-fill" style={{ width: `${nextCropPercent}%` }} />
              </div>
            </div>
          ) : (
            <div className="mt-1.5 space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-[#1375a4]">
                <span>Tiến độ vụ hiện tại</span>
                <span>{remainder}/20 giọt ({Math.max(0, 20 - remainder)} giọt nữa chín quả)</span>
              </div>
              <div className="melon-meter">
                <i className="melon-meter-fill" style={{ width: `${nextCropPercent}%` }} />
              </div>
            </div>
          )}
        </div>

        {/* Lý do bắt buộc nếu đang bổ sung ngày cũ */}
        {isPastDate && !isSunday && !isSessionClosed && !isReadOnly && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1">
            <label className="flex items-center gap-1 text-xs font-extrabold text-amber-950">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
              <span>Lý do bổ sung buổi cũ ({formatVNDate(selectedDate)}) — Bắt buộc:</span>
            </label>
            <input
              type="text"
              value={backfillReason}
              onChange={(e) => setBackfillReason(e.target.value)}
              placeholder="VD: Bổ sung phiếu phát biểu tiết học bị mất mạng..."
              className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-amber-300 text-xs font-bold text-[#184837] outline-none focus:border-[#187451]"
            />
          </div>
        )}

        {/* Các nút ghi nhận hoạt động chính (+1/+2/+3/+5) & mở rộng (Speaking, Bài tập, Câu hỏi khó) */}
        {!isReadOnly && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {MELON_ACTIVITIES.map((act) => (
                <button
                  key={act.code}
                  type="button"
                  disabled={writeDisabled}
                  onClick={() => handleActivityClick(act)}
                  className={`py-2 px-3 rounded-xl text-xs font-black transition-colors disabled:opacity-40 ${act.badgeClass}`}
                >
                  {act.shortLabel}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EXTRA_MELON_ACTIVITIES.map((act) => (
                <button
                  key={act.code}
                  type="button"
                  disabled={writeDisabled}
                  onClick={() => handleActivityClick(act)}
                  className="flex-1 min-w-[110px] py-1.5 px-2 rounded-xl bg-white hover:bg-emerald-50 border border-[#d6dfcb] text-[#184837] text-[11px] font-extrabold disabled:opacity-40"
                >
                  {act.shortLabel}
                </button>
              ))}
            </div>

            {/* Thu hoạch thủ công (+10 điểm / quả) */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={writeDisabled || pending <= 0}
                onClick={() => onHarvest?.(student, 1)}
                className="flex-1 py-2 px-3 rounded-xl bg-[#ffda72] hover:bg-[#f6cb52] disabled:opacity-40 text-[#523c09] text-xs font-black border border-[#e4ac39] transition-colors"
              >
                🍉 Hái 1 quả (+10 điểm)
              </button>
              {pending > 1 && (
                <button
                  type="button"
                  disabled={writeDisabled}
                  onClick={() => onHarvest?.(student, pending)}
                  className="py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-xs font-black transition-colors"
                >
                  Hái tất cả ({pending} quả · +{pending * 10}đ)
                </button>
              )}
            </div>

            {/* Điểm danh buổi đang xem */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#e5ecd8]">
              <span className="text-xs font-extrabold text-[#184837]">Điểm danh buổi này:</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isSunday || isSessionClosed || isBusy}
                  onClick={() => onSetAttendance?.(student, 'present')}
                  className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border disabled:opacity-40 ${
                    attendanceStatus === 'present'
                      ? 'bg-[#187451] text-white border-[#125d40]'
                      : 'bg-white text-[#184837] border-[#d6dfcb]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                  Có mặt
                </button>
                <button
                  type="button"
                  disabled={isSunday || isSessionClosed || isBusy || !canSwitchToAbsent}
                  onClick={() => onSetAttendance?.(student, 'absent')}
                  className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border disabled:opacity-40 ${
                    attendanceStatus === 'absent'
                      ? 'bg-slate-600 text-white border-slate-700'
                      : 'bg-white text-[#184837] border-[#d6dfcb]'
                  }`}
                >
                  Vắng
                </button>
                <button
                  type="button"
                  disabled={isSunday || isSessionClosed || isBusy || !canSwitchToAbsent}
                  onClick={() => onSetAttendance?.(student, 'unmarked')}
                  className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border disabled:opacity-40 ${
                    attendanceStatus === 'unmarked'
                      ? 'bg-amber-600 text-white border-amber-700'
                      : 'bg-white text-[#184837] border-[#d6dfcb]'
                  }`}
                >
                  Chưa ĐD
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Nhật ký hoạt động cá nhân */}
        <div className="space-y-1.5 border-t border-[#e5ecd8] pt-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black uppercase tracking-wide text-[#104735]">
              Nhật ký hoạt động · mới nhất trước ({events.length})
            </h3>
            <button
              type="button"
              onClick={() => onExportPersonalCsv?.(student.id)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-emerald-50 border border-[#d6dfcb] text-[11px] font-extrabold text-[#184837]"
            >
              <Download className="w-3 h-3" />
              <span>Xuất CSV</span>
            </button>
          </div>

          <div className="max-h-32 overflow-y-auto rounded-xl bg-white/85 border border-[#e3e9d8] divide-y divide-[#eff3e7] text-xs">
            {events.length === 0 ? (
              <div className="p-3 text-center text-slate-500 font-semibold">
                Chưa có sự kiện nào được ghi nhận trong năm học này.
              </div>
            ) : (
              events
                .slice()
                .reverse()
                .map((ev) => {
                  const isReversed = reversedIds.has(String(ev.id));
                  const canUndoThis = !isReadOnly && !isSessionClosed && !isBusy && ev.event_type !== 'undo' && !isReversed;
                  return (
                    <div
                      key={ev.id}
                      className={`px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                        isReversed ? 'opacity-50 line-through' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#184837] truncate">
                          {formatVNDate(ev.session_date)} · {ev.label}
                        </div>
                        {ev.reason && <div className="text-[10.5px] text-amber-800 truncate">Lý do: {ev.reason}</div>}
                      </div>
                      {canUndoThis && (
                        <button
                          type="button"
                          onClick={() => onRequestUndoEvent?.(ev)}
                          title="Hoàn tác giao dịch này"
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold"
                        >
                          <Undo2 className="w-3 h-3" />
                          <span>Đảo</span>
                        </button>
                      )}
                    </div>
                  );
                })
            )}
          </div>
        </div>

        <p className="text-[10.5px] text-center text-[#184837]/65 font-semibold">{MELON_ART_CREDIT}</p>
      </div>
    </div>
  );
};
