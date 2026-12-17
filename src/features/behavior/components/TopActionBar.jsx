import React from 'react';
import {
  School,
  Maximize2,
  Minimize2,
  UserCheck,
  Award,
  Sparkles,
  Zap,
  Gift,
  Users,
  Layers,
  Flame,
  Timer,
  Grid,
  RotateCcw,
} from 'lucide-react';
import { soundFx } from '../../../utils/soundEffects';

/**
 * Thanh công cụ Sổ Nề Nếp chia 2 nhóm rõ ràng:
 *  - Hàng 1: 📋 Quản lý lớp (Thêm lớp, Cỡ hiển thị, Điểm danh, Cho điểm, Thưởng cả lớp, Bấm giờ, Sơ đồ lớp, Đặt lại)
 *  - Hàng 2: 🎮 Trò chơi học tập — GHIM 2 game mới nhất (Cuộc Đua Ông Già Noel & Bộ Đội Hành Quân) lên đầu hàng
 */
export const TopActionBar = ({
  avatarSize,
  onToggleAvatarSize,
  onOpenAddClass,
  onOpenAttendance,
  onOpenPointModal,
  onOpenRewardAll,
  onOpenTetHaiHoa,
  onOpenSingleCall,
  onOpenBlindPouch,
  onOpenMultiCall,
  onOpenGroupTeams,
  onOpenBeeRace,
  onOpenMarbleRace,
  onOpenUfoRace,
  onOpenBlindfoldDuck,
  onOpenBoatMan,
  onOpenArmyMarch,
  onOpenChristmasRace,
  onOpenMelonGarden,
  onOpenRubikPicker,
  onOpenGameCenter,
  onOpenTimer,
  onOpenSeatingChart,
  onResetCalled,
  calledCount = 0,
  totalStudents = 0,
}) => {
  return (
    <div className="bg-white/85 backdrop-blur-xl border border-purple-100 rounded-3xl p-3 shadow-soft space-y-2.5">
      {/* NHÓM 1: QUẢN LÝ LỚP HỌC */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 text-white font-black text-[11px] tracking-wide uppercase">
          📋 Quản lý lớp
        </span>

        {/* 1. Thêm Lớp Mới */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenAddClass();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-extrabold text-xs shadow-md shadow-purple-200 hover:scale-105 active:scale-95 transition-all"
        >
          <School className="w-3.5 h-3.5" />
          <span>+ Thêm Lớp</span>
        </button>

        {/* 2. Hiển Thị To/Nhỏ */}
        <button
          onClick={() => {
            soundFx.playClick();
            onToggleAvatarSize();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition-all active:scale-95 border border-slate-200"
        >
          {avatarSize === 'large' ? (
            <>
              <Minimize2 className="w-3.5 h-3.5 text-purple-600" />
              <span>Cỡ Nhỏ</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5 text-purple-600" />
              <span>Cỡ To</span>
            </>
          )}
        </button>

        {/* 3. Điểm Danh */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenAttendance();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold text-xs shadow-md shadow-emerald-100 hover:scale-105 active:scale-95 transition-all"
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>Điểm Danh</span>
        </button>

        {/* 4. Danh Sách & Cho Điểm */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenPointModal();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold text-xs shadow-md shadow-amber-100 hover:scale-105 active:scale-95 transition-all"
        >
          <Award className="w-3.5 h-3.5" />
          <span>Danh Sách & Cho Điểm</span>
        </button>

        {/* 5. Thưởng Cả Lớp (Trừ HS Vắng) */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenRewardAll?.();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-yellow-500 via-amber-500 to-orange-500 text-white font-extrabold text-xs shadow-md shadow-yellow-200 hover:scale-105 active:scale-95 transition-all"
          title="Cộng điểm thi đua đồng loạt cho học sinh có mặt, loại trừ học sinh vắng"
        >
          <Sparkles className="w-3.5 h-3.5 text-yellow-100 fill-yellow-100" />
          <span>Thưởng Cả Lớp ⭐</span>
        </button>

        {/* 6. Bấm Giờ */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenTimer();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-violet-500 to-purple-600 text-white font-extrabold text-xs shadow-md shadow-purple-100 hover:scale-105 active:scale-95 transition-all"
        >
          <Timer className="w-3.5 h-3.5" />
          <span>Bấm Giờ ⏱️</span>
        </button>

        {/* 7. Sơ Đồ Lớp */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenSeatingChart();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-slate-700 to-slate-900 text-white font-extrabold text-xs shadow-md shadow-slate-200 hover:scale-105 active:scale-95 transition-all"
        >
          <Grid className="w-3.5 h-3.5 text-amber-300" />
          <span>Sơ Đồ Lớp 🏫</span>
        </button>

        {/* 8. Đặt Lại Danh Sách Gọi Tên */}
        <button
          onClick={() => {
            soundFx.playClick();
            onResetCalled();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-rose-100 hover:bg-rose-200 text-rose-700 font-extrabold text-xs border border-rose-200 transition-all active:scale-95"
          title="Xóa nhãn [ ĐÃ GỌI ] để bắt đầu lượt gọi mới"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Đặt Lại Gọi ({calledCount}/{totalStudents})</span>
        </button>
      </div>

      {/* ĐƯỜNG KẺ PHÂN TÁCH MẢNH */}
      <div className="border-t border-slate-200/80" />

      {/* NHÓM 2: TRÒ CHƠI HỌC TẬP (GHIM GAME CENTER + 2 GAME MỚI NHẤT LÊN ĐẦU HÀNG) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenGameCenter?.();
          }}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-slate-900 via-[#12355B] to-emerald-800 hover:brightness-110 border-2 border-amber-300 text-amber-200 font-black text-[11px] tracking-wide uppercase shadow-md hover:scale-105 active:scale-95 transition-all"
          title="Mở phòng chọn trò chơi MR HAI – GAME CENTER tổng hợp 5 game & chống gọi trùng toàn lớp"
        >
          <span>🎮</span>
          <span>MR HAI GAME CENTER</span>
        </button>

        {/* GHIM #0: Vườn Dưa Tri Thức MR HAI */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenMelonGarden?.();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3.5 py-1.5 rounded-2xl bg-gradient-to-r from-[#104735] via-[#187451] to-emerald-600 text-white font-black text-xs shadow-md shadow-emerald-200 border-2 border-[#ffda72] hover:scale-105 active:scale-95 transition-all"
          title="Vườn Dưa Tri Thức MR HAI: Tưới giọt kiến thức theo buổi, thu hoạch dưa chín +10 điểm thi đua & xuất Excel"
        >
          <span className="text-sm">🍉</span>
          <span>Vườn Dưa Tri Thức</span>
          <span className="px-1.5 py-0.5 rounded-full bg-[#ffda72] text-[#523c09] text-[9px] font-black">
            MỚI
          </span>
        </button>

        {/* GHIM #1: MR HAI – RUBIK GỌI TÊN 3D */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenRubikPicker?.();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3.5 py-1.5 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-800 to-amber-600 text-white font-black text-xs shadow-md shadow-indigo-200 border-2 border-amber-300 hover:scale-105 active:scale-95 transition-all"
          title="MR HAI – Rubik Gọi Tên 3D: Khối Rubik 2×2×2 / 3×3×3 WebGL xoay 360°, gọi tên ngẫu nhiên & cộng điểm thi đua"
        >
          <span className="text-sm">🧊</span>
          <span>Rubik Gọi Tên 3D</span>
          <span className="px-1.5 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[9px] font-black">
            3D MỚI
          </span>
        </button>

        {/* GHIM #1: Cuộc Đua Ông Già Noel (Christmas Race V1.0) */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenChristmasRace?.();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3.5 py-1.5 rounded-2xl bg-gradient-to-r from-[#D62839] via-red-600 to-[#146B3A] text-white font-black text-xs shadow-md shadow-rose-200 border-2 border-amber-300 hover:scale-105 active:scale-95 transition-all"
          title="GAME 02 – Cuộc Đua Ông Già Noel: Đếm ngược, gọi tên ngẫu nhiên, trả lời Tiếng Anh, mở hộp quà & đua đội"
        >
          <span className="text-sm">🎅</span>
          <span>Cuộc Đua Ông Già Noel 🎄</span>
          <span className="px-1.5 py-0.5 rounded-full bg-amber-300 text-[#991B1B] text-[9px] font-black">
            MỚI
          </span>
        </button>

        {/* GHIM #2: Bộ Đội Hành Quân V2 Pro */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenArmyMarch?.();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3.5 py-1.5 rounded-2xl bg-gradient-to-r from-emerald-700 via-green-700 to-lime-600 text-white font-black text-xs shadow-md shadow-emerald-200 border-2 border-amber-300/90 hover:scale-105 active:scale-95 transition-all"
          title="Trò chơi Bộ Đội Hành Quân V2 Pro: 3 chế độ gọi tên, 4 Tổ thi đua & phát thưởng"
        >
          <span className="text-sm">🎖️</span>
          <span>Bộ Đội Hành Quân 🇻🇳</span>
          <span className="px-1.5 py-0.5 rounded-full bg-amber-300 text-emerald-950 text-[9px] font-black">
            HOT
          </span>
        </button>

        {/* Bịt Mắt Bắt Vịt */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenBlindfoldDuck?.();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 text-white font-extrabold text-xs shadow-md shadow-amber-200 hover:scale-105 active:scale-95 transition-all"
        >
          <span className="text-sm">🦆</span>
          <span>Bịt Mắt Bắt Vịt 🌾</span>
        </button>

        {/* Đường Đua UFO */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenUfoRace?.();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white font-extrabold text-xs shadow-md shadow-teal-200 hover:scale-105 active:scale-95 transition-all"
        >
          <span className="text-sm">🛸</span>
          <span>Đường Đua UFO 👽</span>
        </button>

        {/* Người Lái Đò */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenBoatMan?.();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-700 text-white font-extrabold text-xs shadow-md shadow-sky-200 hover:scale-105 active:scale-95 transition-all"
        >
          <span className="text-sm">🚣</span>
          <span>Người Lái Đò ⛵</span>
        </button>

        {/* Bee Race */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenBeeRace();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-yellow-500 via-amber-500 to-orange-500 text-white font-extrabold text-xs shadow-md shadow-yellow-200 hover:scale-105 active:scale-95 transition-all"
        >
          <Flame className="w-3.5 h-3.5 text-yellow-100" />
          <span>Đua Vịt 🐥</span>
        </button>

        {/* Đua Bi */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenMarbleRace();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 text-white font-extrabold text-xs shadow-md shadow-fuchsia-200 hover:scale-105 active:scale-95 transition-all"
        >
          <span className="text-sm">🔮</span>
          <span>Đua Bi 🏁</span>
        </button>

        {/* Gọi 1 (6s Hồi Hộp) */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenSingleCall();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-extrabold text-xs shadow-md shadow-indigo-100 hover:scale-105 active:scale-95 transition-all"
        >
          <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
          <span>Gọi 1 (6s)</span>
        </button>

        {/* Gọi Nhiều */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenMultiCall();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-blue-500 to-cyan-600 text-white font-extrabold text-xs shadow-md shadow-blue-100 hover:scale-105 active:scale-95 transition-all"
        >
          <Users className="w-3.5 h-3.5" />
          <span>Gọi Nhiều 👥</span>
        </button>

        {/* Túi Mù */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenBlindPouch();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-600 text-white font-extrabold text-xs shadow-md shadow-pink-100 hover:scale-105 active:scale-95 transition-all"
        >
          <Gift className="w-3.5 h-3.5" />
          <span>Túi Mù 🎁</span>
        </button>

        {/* Tết Hái Hoa */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenTetHaiHoa();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 text-white font-extrabold text-xs shadow-md shadow-rose-200 hover:scale-105 active:scale-95 transition-all"
        >
          <Sparkles className="w-3.5 h-3.5 text-yellow-200" />
          <span>Tết Hái Hoa 🌸</span>
        </button>

        {/* Chia Nhóm */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenGroupTeams();
          }}
          className="shrink-0 flex items-center space-x-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-teal-500 to-emerald-600 text-white font-extrabold text-xs shadow-md shadow-teal-100 hover:scale-105 active:scale-95 transition-all"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Chia Nhóm 🐝</span>
        </button>
      </div>
    </div>
  );
};
