import React, { useState } from 'react';
import { Award, CheckCircle2, RotateCw, UserX, X, Sparkles, Mic } from 'lucide-react';
import { RUBIK_POINT_PRESETS } from '../config/rubikConfig';

export const RubikWinnerCard = ({
  winner, // { student, face, encouragement, roundNumber }
  className = '',
  isAwarding = false,
  awardedPoints = 0,
  spokenRecorded = false,
  isReadOnly = false,
  onAwardPoints,
  onMarkSpoken,
  onMarkAbsent,
  onSpinNext,
  onClose,
}) => {
  const [customPoints, setCustomPoints] = useState('5');
  const [confirmAbsent, setConfirmAbsent] = useState(false);

  if (!winner?.student) return null;
  const { student, face, encouragement, roundNumber } = winner;
  const isLightFace = face?.key === 'bottom' || face?.key === 'top';

  const handleCustomSubmit = () => {
    const val = Math.max(1, Math.min(20, Math.round(Number(customPoints) || 0)));
    if (!val) return;
    onAwardPoints?.(val, `Điểm thưởng tùy chỉnh +${val} (Rubik 3D)`);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm animate-fadeIn">
      <div
        className="relative w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl border-2"
        style={{ borderColor: face?.borderHex || '#FDE047', backgroundColor: '#0F172A' }}
      >
        {/* Header đồng bộ màu mặt Rubik */}
        <div
          className={`px-5 py-4 bg-gradient-to-r ${face?.accentBg || 'from-amber-500 to-orange-600'} ${
            isLightFace ? 'text-slate-900' : 'text-white'
          } flex items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 shrink-0" />
            <div>
              <div className="text-[11px] font-black uppercase tracking-wider opacity-90">
                🎉 CHÚC MỪNG · LƯỢT GỌI #{roundNumber} · MẶT {face?.name?.toUpperCase() || 'RUBIK'}
              </div>
              <div className="text-xs font-bold opacity-90">Lớp {className || 'Hiện tại'}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thẻ chúc mừng"
            className={`p-1.5 rounded-xl transition ${
              isLightFace ? 'bg-slate-900/10 hover:bg-slate-900/20' : 'bg-white/15 hover:bg-white/25'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nội dung chính rõ nét trên Tivi */}
        <div className="p-5 sm:p-6 text-center space-y-4">
          <div className="flex flex-col items-center gap-2.5">
            {student.avatar ? (
              <img
                src={student.avatar}
                alt={student.fullName}
                className="w-20 h-20 rounded-full object-cover border-4 shadow-lg"
                style={{ borderColor: face?.hex || '#FACC15' }}
              />
            ) : (
              <div
                className="w-20 h-20 rounded-full flex items-center justify-center text-3xl font-black shadow-lg border-4"
                style={{
                  backgroundColor: face?.hex || '#E53935',
                  color: face?.textHex || '#FFFFFF',
                  borderColor: face?.borderHex || '#FEF08A',
                }}
              >
                {student.lastName?.charAt(0)?.toUpperCase() || 'H'}
              </div>
            )}

            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">
              {student.fullName}
            </h2>

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-200 border border-slate-700">
                Lớp {className}
              </span>
              {student.teamGroup ? (
                <span className="px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                  Tổ {student.teamGroup}
                </span>
              ) : null}
              {awardedPoints > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 font-black">
                  ⭐ Đã cộng +{awardedPoints} điểm
                </span>
              )}
              {spokenRecorded && (
                <span className="px-2.5 py-1 rounded-full bg-sky-500/25 text-sky-200 border border-sky-400/40 font-black">
                  🎤 Đã ghi nhận phát biểu
                </span>
              )}
            </div>

            <p className="text-sm text-amber-200/95 font-semibold italic max-w-md">
              “{encouragement}”
            </p>
          </div>

          {/* Khu vực thao tác điểm & phát biểu (Chỉ cộng khi GV bấm xác nhận) */}
          {!isReadOnly && (
            <div className="space-y-3 pt-2 border-t border-slate-800">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Ghi nhận điểm thi đua (Đồng bộ Sổ Tay Nề Nếp)
              </div>

              <div className="grid grid-cols-3 gap-2">
                {RUBIK_POINT_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    disabled={isAwarding}
                    onClick={() => onAwardPoints?.(preset.value, preset.reason)}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-sm shadow-md transition active:scale-95"
                  >
                    <Award className="w-4 h-4 text-amber-300" />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>

              {/* Điểm tùy chỉnh + Ghi nhận đã phát biểu */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <div className="inline-flex items-center bg-slate-800 border border-slate-700 rounded-xl p-1">
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={customPoints}
                    onChange={(e) => setCustomPoints(e.target.value)}
                    aria-label="Điểm tùy chỉnh"
                    className="w-14 bg-transparent text-center text-white font-black text-xs outline-none"
                  />
                  <button
                    type="button"
                    disabled={isAwarding}
                    onClick={handleCustomSubmit}
                    className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-black text-xs"
                  >
                    + Tùy chỉnh
                  </button>
                </div>

                <button
                  type="button"
                  disabled={spokenRecorded}
                  onClick={onMarkSpoken}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600/30 hover:bg-sky-600/45 disabled:opacity-50 text-sky-100 border border-sky-400/40 text-xs font-extrabold"
                >
                  {spokenRecorded ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{spokenRecorded ? 'Đã ghi phát biểu' : 'Ghi nhận đã phát biểu'}</span>
                </button>
              </div>

              {/* Xác nhận đánh dấu vắng (không dùng window.confirm) */}
              {!confirmAbsent ? (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setConfirmAbsent(true)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-300 hover:text-rose-200 underline underline-offset-4"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    <span>Đánh dấu vắng (loại khỏi lượt gọi hôm nay)</span>
                  </button>
                </div>
              ) : (
                <div className="p-2.5 rounded-2xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-left">
                    Xác nhận loại <strong>{student.fullName}</strong> khỏi lượt gọi buổi này? (Không tự trừ điểm, không ghi đè sổ điểm danh chính thức)
                  </span>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => setConfirmAbsent(false)}
                      className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmAbsent(false);
                        onMarkAbsent?.(student);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black"
                    >
                      Xác nhận vắng
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Nút điều hướng cuối thẻ */}
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onSpinNext}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 font-black text-sm shadow-lg transition active:scale-95"
            >
              <RotateCw className="w-4 h-4" />
              <span>Quay tiếp</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="py-3 px-5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm border border-slate-700"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
