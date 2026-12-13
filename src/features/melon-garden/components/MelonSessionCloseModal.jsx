import React, { useState } from 'react';
import { Lock, Unlock, X, ArrowRightCircle, CheckCircle2, History } from 'lucide-react';
import { formatVNDate } from '../utils/melonCalendar';

/**
 * Hộp thoại Chốt buổi học / Mở lại buổi học có lý do & Nhật ký thao tác (Section 3)
 */
export const MelonSessionCloseModal = ({
  isOpen,
  className = '',
  selectedDate = '',
  sessionObj = null,
  summary = null,
  auditLogs = [],
  isBusy = false,
  onClose,
  onConfirmCloseSession,
  onConfirmReopenSession,
  onNextSession,
}) => {
  const [teacherNote, setTeacherNote] = useState(sessionObj?.teacher_note || '');
  const [reopenReason, setReopenReason] = useState('');

  if (!isOpen || !summary) return null;

  const isClosed = Boolean(sessionObj?.is_closed);
  const sessionAudits = auditLogs.filter((a) => a.session_code === sessionObj?.session_code);

  const metricCards = [
    { label: 'Tổng sĩ số', value: summary.totalStudents, cls: 'bg-white text-[#104735]' },
    { label: 'Có mặt', value: summary.presentCount, cls: 'bg-emerald-50 text-emerald-900' },
    { label: 'Vắng', value: summary.absentCount, cls: 'bg-slate-100 text-slate-700' },
    { label: 'HS được ghi nhận', value: summary.recordedStudentCount, cls: 'bg-sky-50 text-sky-900' },
    { label: 'HS chưa ghi nhận', value: summary.unrecordedStudentCount, cls: 'bg-amber-50 text-amber-900' },
    { label: 'Tổng giọt trong buổi', value: `+${summary.totalSessionDrops}`, cls: 'bg-sky-100 text-sky-950' },
    { label: 'Tổng số hoạt động', value: summary.totalActivityCount, cls: 'bg-teal-50 text-teal-900' },
    { label: 'Quả chín đang chờ', value: summary.totalPendingMelons, cls: 'bg-amber-100 text-amber-950' },
    { label: 'Quả đã thu hoạch buổi này', value: summary.sessionHarvestedMelons, cls: 'bg-orange-50 text-orange-950' },
    { label: 'Điểm thi đua cộng buổi này', value: `+${summary.sessionPointsAwarded}đ`, cls: 'bg-yellow-100 text-[#7c4909]' },
  ];

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 bg-[#102d26]/75 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Chốt buổi học Vườn dưa tri thức"
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#fffcf0] text-[#184837] border-2 border-[#d6dfcb] shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-[#104735]">
                {isClosed ? '🔒 Tổng kết buổi học đã chốt' : '📋 Chốt buổi học & Khóa sổ'}
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                  isClosed ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {isClosed ? 'ĐÃ CHỐT' : 'ĐANG MỞ'}
              </span>
            </div>
            <p className="text-xs font-bold text-[#184837]/80 mt-0.5">
              Lớp {className} · {formatVNDate(selectedDate)} · {sessionObj?.label || 'Buổi chính'} ({sessionObj?.session_code})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white hover:bg-slate-100 border border-[#d6dfcb]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 10 chỉ số tổng kết buổi học */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {metricCards.map((m) => (
            <div key={m.label} className={`p-2.5 rounded-2xl border border-[#e3e9d8] text-center ${m.cls}`}>
              <div className="text-lg font-black leading-tight">{m.value}</div>
              <div className="text-[10.5px] font-bold opacity-85 mt-0.5">{m.label}</div>
            </div>
          ))}
        </div>

        <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs font-semibold text-emerald-950 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            Chốt buổi học chỉ khóa chỉnh sửa của riêng buổi này (cả giao diện và máy chủ RPC) — <b>KHÔNG xóa và KHÔNG đặt lại tiến độ cây dưa</b> của học sinh.
          </span>
        </div>

        {!isClosed ? (
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#104735]">Ghi chú giáo viên cho buổi học:</label>
              <textarea
                rows={2}
                value={teacherNote}
                onChange={(e) => setTeacherNote(e.target.value)}
                placeholder="VD: Cả lớp tích cực phát biểu Unit 5, Tổ 2 hoàn thành tốt phần Speaking..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#d6dfcb] text-xs font-bold outline-none focus:border-[#187451]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-[#d6dfcb] text-xs font-extrabold"
              >
                Để sau
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onConfirmCloseSession?.(teacherNote)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#187451] hover:bg-[#125d40] disabled:opacity-50 text-white text-xs font-black"
              >
                <Lock className="w-4 h-4" />
                <span>{isBusy ? 'Đang chốt buổi...' : 'Xác nhận Chốt buổi học'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {sessionObj?.teacher_note && (
              <div className="p-3 rounded-xl bg-white border border-[#e3e9d8] text-xs">
                <span className="font-black text-[#104735]">Ghi chú khi chốt: </span>
                <span className="font-semibold">{sessionObj.teacher_note}</span>
              </div>
            )}

            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 space-y-2">
              <label className="block text-xs font-black text-amber-950">
                Mở lại buổi học để chỉnh sửa (bắt buộc nhập lý do & lưu nhật ký):
              </label>
              <input
                type="text"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="VD: Bổ sung 1 học sinh phát biểu cuối tiết chưa kịp bấm..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold outline-none focus:border-[#187451]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={isBusy || !reopenReason.trim()}
                  onClick={() => {
                    onConfirmReopenSession?.(reopenReason);
                    setReopenReason('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white text-xs font-black"
                >
                  <Unlock className="w-4 h-4" />
                  <span>Mở lại buổi học</span>
                </button>

                <button
                  type="button"
                  onClick={onNextSession}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#187451] hover:bg-[#125d40] text-white text-xs font-black"
                >
                  <ArrowRightCircle className="w-4 h-4" />
                  <span>Chuyển buổi tiếp theo</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Nhật ký thao tác chốt / mở lại */}
        {sessionAudits.length > 0 && (
          <div className="border-t border-[#e4eadb] pt-2.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-black text-[#104735]">
              <History className="w-3.5 h-3.5" />
              <span>Nhật ký chốt / mở lại buổi ({sessionAudits.length})</span>
            </div>
            <div className="max-h-28 overflow-y-auto rounded-xl bg-white border border-[#e3e9d8] divide-y divide-[#eff3e7] text-[11px]">
              {sessionAudits.map((a) => (
                <div key={a.id} className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                  <span className="font-bold">
                    {a.action === 'close' ? '🔒 Chốt buổi' : '🔓 Mở lại buổi'}: {a.reason}
                  </span>
                  <span className="text-slate-500 shrink-0">
                    {a.created_at ? new Date(a.created_at).toLocaleString('vi-VN') : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
