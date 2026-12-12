import React, { useMemo, useState } from 'react';
import { Gift, X, Settings, Plus, Trash2, Sparkles, CheckCircle2 } from 'lucide-react';
import { secureRandomInt } from '../../shared/selectionEngine';
import { christmasAudio } from '../systems/christmasAudioManager';

const BOX_COLORS = [
  { bg: 'from-red-600 to-rose-700', ribbon: 'bg-amber-300' },
  { bg: 'from-emerald-600 to-green-800', ribbon: 'bg-red-400' },
  { bg: 'from-blue-600 to-indigo-800', ribbon: 'bg-amber-300' },
  { bg: 'from-amber-500 to-orange-600', ribbon: 'bg-red-600' },
  { bg: 'from-teal-600 to-cyan-800', ribbon: 'bg-amber-300' },
  { bg: 'from-rose-500 to-pink-700', ribbon: 'bg-yellow-200' },
  { bg: 'from-sky-600 to-blue-800', ribbon: 'bg-rose-400' },
  { bg: 'from-green-600 to-teal-700', ribbon: 'bg-amber-300' },
  { bg: 'from-orange-500 to-red-600', ribbon: 'bg-yellow-200' },
  { bg: 'from-cyan-600 to-sky-800', ribbon: 'bg-amber-300' },
];

/**
 * Màn hình Mở Hộp Quà Giáng Sinh (Mode 03 - 10 hộp quà hoạt hình)
 * - Chống mở nhiều hộp trong 1 lượt (openedIndex khóa ngay sau click đầu tiên)
 * - Chống cộng điểm trùng lặp (onClaimGift chỉ bắn đúng 1 lần theo roundId)
 * - Giáo viên tùy chỉnh thêm/sửa/xóa phần quà, số lượng & trọng số ngay tại chỗ
 */
export default function ChristmasGiftModal({
  isOpen,
  onClose,
  winnerName = '',
  giftPool = [],
  onUpdateGiftPool,
  claimedGift = null,
  onClaimGift,
}) {
  const [openedBoxIdx, setOpenedBoxIdx] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPoints, setNewPoints] = useState(5);
  const [newWeight, setNewWeight] = useState(2);
  const [newStock, setNewStock] = useState(3);

  const boxCount = 10;

  const availablePool = useMemo(
    () => giftPool.filter((g) => (Number(g.stock) || 0) > 0 && (Number(g.weight) || 0) > 0),
    [giftPool]
  );

  if (!isOpen) return null;

  const pickWeightedGift = () => {
    const source = availablePool.length > 0 ? availablePool : giftPool;
    if (source.length === 0) {
      return { id: 'fallback', title: 'Một tràng pháo tay vang dội', points: 0, icon: '👏' };
    }
    const totalWeight = source.reduce((acc, g) => acc + Math.max(1, Number(g.weight) || 1), 0);
    let ticket = secureRandomInt(totalWeight);
    for (const g of source) {
      ticket -= Math.max(1, Number(g.weight) || 1);
      if (ticket < 0) return g;
    }
    return source[0];
  };

  const handleOpenBox = (boxIdx) => {
    // Khóa tuyệt đối: 1 lượt chỉ mở ĐÚNG 1 hộp, không cộng điểm 2 lần!
    if (claimedGift || openedBoxIdx !== null) return;
    setOpenedBoxIdx(boxIdx);
    const won = pickWeightedGift();
    christmasAudio.playGiftOpen();

    // Trừ stock nếu còn > 0
    const nextPool = giftPool.map((g) =>
      g.id === won.id && Number(g.stock) > 0 ? { ...g, stock: Number(g.stock) - 1 } : g
    );
    onUpdateGiftPool?.(nextPool);
    onClaimGift?.(won, boxIdx + 1);
  };

  const handleAddGift = (e) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    const item = {
      id: `gift-custom-${Date.now()}`,
      title: trimmed,
      points: Math.max(0, Number(newPoints) || 0),
      icon: '🎁',
      weight: Math.max(1, Number(newWeight) || 1),
      stock: Math.max(1, Number(newStock) || 1),
      color: '#D62839',
    };
    onUpdateGiftPool?.([...giftPool, item]);
    setNewTitle('');
  };

  const handleDeleteGift = (id) => {
    if (giftPool.length <= 1) return;
    onUpdateGiftPool?.(giftPool.filter((g) => g.id !== id));
  };

  const handleUpdateField = (id, field, value) => {
    onUpdateGiftPool?.(
      giftPool.map((g) => (g.id === id ? { ...g, [field]: value } : g))
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-[#12355B] via-[#0F2A47] to-[#0B1F35] text-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-[#D62839] via-[#B91C1C] to-[#146B3A] border-b border-amber-300/50">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-300 text-[#B91C1C] flex items-center justify-center shadow-lg">
              <Gift className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black uppercase tracking-wide">
                🎁 Hộp Quà Giáng Sinh Bí Mật
              </h2>
              <p className="text-xs text-amber-100 font-semibold">
                {winnerName
                  ? `Mời bạn ${winnerName} chọn 1 hộp quà duy nhất!`
                  : 'Chọn 1 hộp quà Giáng sinh để mở phần thưởng'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition ${
                editMode
                  ? 'bg-amber-300 text-slate-950'
                  : 'bg-black/25 hover:bg-black/40 text-white'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              {editMode ? 'Quay lại mở quà' : 'Chỉnh sửa quà'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-black/25 hover:bg-black/45 text-white transition"
              title="Đóng hộp quà"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Nội dung chính */}
        <div className="flex-1 overflow-y-auto p-6">
          {editMode ? (
            <div className="space-y-4">
              <form
                onSubmit={handleAddGift}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-2xl bg-white/10 border border-white/15"
              >
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Tên phần thưởng mới (VD: +10 điểm trò chơi)..."
                  className="sm:col-span-5 px-3 py-2 rounded-xl bg-slate-900/80 border border-white/20 text-xs text-white focus:outline-none focus:border-amber-300"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newPoints}
                  onChange={(e) => setNewPoints(e.target.value)}
                  placeholder="Điểm"
                  title="Điểm trò chơi cộng thêm"
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-900/80 border border-white/20 text-xs text-white"
                />
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={newWeight}
                  onChange={(e) => setNewWeight(e.target.value)}
                  placeholder="Tỉ lệ"
                  title="Trọng số xác suất"
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-900/80 border border-white/20 text-xs text-white"
                />
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={newStock}
                  onChange={(e) => setNewStock(e.target.value)}
                  placeholder="SL"
                  title="Số lượng còn lại"
                  className="sm:col-span-1 px-2 py-2 rounded-xl bg-slate-900/80 border border-white/20 text-xs text-white"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition"
                >
                  <Plus className="w-4 h-4" />
                  Thêm quà
                </button>
              </form>

              <div className="space-y-2">
                {giftPool.map((g) => (
                  <div
                    key={g.id}
                    className="grid grid-cols-12 gap-2 items-center px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs"
                  >
                    <input
                      type="text"
                      value={g.title}
                      onChange={(e) => handleUpdateField(g.id, 'title', e.target.value)}
                      className="col-span-5 px-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-white/15 text-white font-bold"
                    />
                    <label className="col-span-2 flex items-center gap-1 text-[11px] text-amber-200">
                      Điểm:
                      <input
                        type="number"
                        min={0}
                        value={g.points}
                        onChange={(e) =>
                          handleUpdateField(g.id, 'points', Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-12 px-1.5 py-1 rounded bg-slate-900 border border-white/15 text-white"
                      />
                    </label>
                    <label className="col-span-2 flex items-center gap-1 text-[11px] text-sky-200">
                      Tỉ lệ:
                      <input
                        type="number"
                        min={1}
                        value={g.weight}
                        onChange={(e) =>
                          handleUpdateField(g.id, 'weight', Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-12 px-1.5 py-1 rounded bg-slate-900 border border-white/15 text-white"
                      />
                    </label>
                    <label className="col-span-2 flex items-center gap-1 text-[11px] text-emerald-200">
                      SL:
                      <input
                        type="number"
                        min={0}
                        value={g.stock}
                        onChange={(e) =>
                          handleUpdateField(g.id, 'stock', Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-12 px-1.5 py-1 rounded bg-slate-900 border border-white/15 text-white"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => handleDeleteGift(g.id)}
                      className="col-span-1 p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 text-rose-200 justify-self-end"
                      title="Xóa phần quà"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Banner kết quả quà vừa mở */}
              {claimedGift && (
                <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-400/25 via-yellow-400/20 to-emerald-400/25 border-2 border-amber-300 text-center space-y-2 shadow-xl">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                    <Sparkles className="w-3.5 h-3.5" />
                    CHÚC MỪNG NHẬN QUÀ GIÁNG SINH!
                  </div>
                  <div className="text-4xl">{claimedGift.icon || '🎁'}</div>
                  <div className="text-xl sm:text-2xl font-black text-amber-200">
                    {claimedGift.title}
                  </div>
                  {Number(claimedGift.points) > 0 && (
                    <div className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" />
                      Đã tự động ghi nhận +{claimedGift.points} điểm thưởng cho {winnerName || 'học sinh'}!
                    </div>
                  )}
                </div>
              )}

              {/* Lưới 10 hộp quà hoạt hình */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                {Array.from({ length: boxCount }).map((_, idx) => {
                  const palette = BOX_COLORS[idx % BOX_COLORS.length];
                  const isOpened = openedBoxIdx === idx;
                  const isLocked = Boolean(claimedGift) && !isOpened;

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={Boolean(claimedGift)}
                      onClick={() => handleOpenBox(idx)}
                      className={`group relative h-32 rounded-2xl p-3 border-2 transition-all duration-300 flex flex-col items-center justify-center overflow-hidden ${
                        isOpened
                          ? 'bg-amber-400/25 border-amber-300 scale-105 shadow-2xl'
                          : isLocked
                          ? 'bg-slate-800/50 border-white/10 opacity-45 cursor-not-allowed'
                          : `bg-gradient-to-br ${palette.bg} border-white/40 hover:scale-105 hover:border-amber-300 hover:shadow-xl active:scale-95`
                      }`}
                    >
                      {!isOpened ? (
                        <>
                          {/* Dải ruy băng chữ thập */}
                          <div className={`absolute inset-y-0 left-1/2 -translate-x-1/2 w-3.5 ${palette.ribbon} opacity-90`} />
                          <div className={`absolute inset-x-0 top-1/2 -translate-y-1/2 h-3.5 ${palette.ribbon} opacity-90`} />
                          {/* Nơ trên hộp */}
                          <div className="relative z-10 w-10 h-10 rounded-full bg-white text-slate-900 font-black text-base flex items-center justify-center shadow-lg group-hover:animate-bounce">
                            {idx + 1}
                          </div>
                          <span className="relative z-10 mt-2 px-2 py-0.5 rounded-full bg-black/35 text-[10px] font-black uppercase tracking-wider">
                            Mở quà
                          </span>
                        </>
                      ) : (
                        <div className="text-center space-y-1">
                          <div className="text-3xl animate-bounce">{claimedGift?.icon || '🎉'}</div>
                          <div className="text-[11px] font-black text-amber-200 leading-tight line-clamp-2">
                            {claimedGift?.title}
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="text-center text-xs text-slate-300">
                🎄 Mỗi lượt chiến thắng chỉ được mở duy nhất <b>1 hộp quà</b> để đảm bảo công bằng và chống cộng điểm trùng lặp.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
