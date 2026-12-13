import React, { useState } from 'react';
import { AlertTriangle, Undo2, X } from 'lucide-react';
import { formatVNDate } from '../utils/melonCalendar';

export const MelonUndoPreviewModal = ({
  previewData, // { targetEvent, studentName, affectsPoints, cropsToVoid, pointsToDeduct, dropsDelta }
  isBusy = false,
  onCancel,
  onConfirm,
}) => {
  const [reason, setReason] = useState('Hoàn tác nhầm thao tác');

  if (!previewData) return null;

  const { targetEvent, studentName, affectsPoints, cropsToVoid, pointsToDeduct, dropsDelta } = previewData;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 bg-[#102d26]/75 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Xác nhận hoàn tác giao dịch Vườn dưa"
        className="w-full max-w-md rounded-3xl bg-[#fffcf0] text-[#184837] border-2 border-[#d6dfcb] shadow-2xl p-5 space-y-3.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Undo2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#104735]">Xem trước giao dịch đảo</h3>
              <p className="text-xs font-semibold text-[#184837]/75">
                Lịch sử gốc luôn được giữ nguyên, hệ thống tạo giao dịch đảo đối ứng.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-xl bg-white hover:bg-slate-100 border border-[#d6dfcb]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 rounded-2xl bg-white border border-[#e3e8d8] text-xs space-y-1 font-bold">
          <div>
            Học sinh: <span className="text-[#104735]">{studentName}</span>
          </div>
          <div>
            Ngày & buổi: {formatVNDate(targetEvent.session_date)} ({targetEvent.session_code})
          </div>
          <div>Thao tác cần đảo: {targetEvent.label}</div>
          {dropsDelta !== 0 && (
            <div className="text-[#1375a4]">Thay đổi giọt nước: {dropsDelta} giọt</div>
          )}
        </div>

        {affectsPoints && (
          <div className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-900 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-black text-rose-800">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>CẢNH BÁO: ẢNH HƯỞNG ĐIỂM THI ĐUA ĐÃ NHẬN!</span>
            </div>
            <p className="font-semibold leading-relaxed">
              Hoàn tác thao tác này sẽ thu hồi <b>{cropsToVoid} quả dưa đã hái</b> và trừ{' '}
              <b>-{pointsToDeduct} điểm thi đua</b> của học sinh {studentName}. Thầy/Cô vui lòng kiểm tra kỹ trước khi xác nhận.
            </p>
          </div>
        )}

        <div className="space-y-1">
          <label className="text-xs font-extrabold text-[#104735]">Lý do hoàn tác:</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-white border border-[#d6dfcb] text-xs font-bold outline-none focus:border-[#187451]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-[#d6dfcb] text-xs font-extrabold"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onConfirm?.(reason)}
            className={`px-4 py-2 rounded-xl text-white text-xs font-black transition-colors disabled:opacity-50 ${
              affectsPoints ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#187451] hover:bg-[#125d40]'
            }`}
          >
            {isBusy
              ? 'Đang ghi giao dịch đảo...'
              : affectsPoints
              ? `Xác nhận hoàn tác (-${pointsToDeduct}đ)`
              : 'Xác nhận hoàn tác'}
          </button>
        </div>
      </div>
    </div>
  );
};
