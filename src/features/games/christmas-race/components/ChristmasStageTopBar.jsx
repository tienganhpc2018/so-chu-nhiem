import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  FastForward,
  Settings,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  Music,
  History,
  HelpCircle,
  X,
} from 'lucide-react';
import { CHRISTMAS_MODES } from '../config/christmasConfig';

/**
 * Thanh điều khiển góc trên cùng của sân khấu Cuộc Đua Ông Già Noel
 * Luôn nằm ở z-40 để không bị bảng thông báo che mất nút Đóng / Âm thanh
 */
export default function ChristmasStageTopBar({
  currentClass,
  prefs,
  raceState,
  hudClock,
  isFullscreen,
  onBackToSetup,
  onStartOrTogglePause,
  onSkipToResult,
  onRequestReset,
  onToggleBgm,
  onToggleSfx,
  onOpenHistory,
  onOpenGuide,
  onToggleFullscreen,
  onExitGame,
}) {
  return (
    <div className="shrink-0 z-40 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 bg-[#12355B]/95 border-b border-amber-300/40 backdrop-blur-md">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBackToSetup}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-black transition"
        >
          <Settings className="w-3.5 h-3.5 text-amber-300" />
          Thiết lập
        </button>
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-950/60 border border-white/10 text-xs font-bold">
          <span>🎅</span>
          <span className="text-amber-300 font-black">
            {currentClass?.name ? `Lớp ${currentClass.name}` : 'Chế độ Demo'}
          </span>
          <span className="text-slate-400">•</span>
          <span className="text-sky-200">
            {CHRISTMAS_MODES.find((m) => m.id === prefs.mode)?.label}
          </span>
        </div>
      </div>

      {/* Đồng hồ điện tử trung tâm HH:MM:SS */}
      <div
        className={`px-5 py-1 rounded-2xl border-2 font-mono text-xl sm:text-3xl font-black tracking-widest shadow-lg transition ${
          raceState === 'FINAL_SPRINT'
            ? 'bg-[#D62839] border-amber-300 text-amber-200 animate-pulse'
            : 'bg-slate-950/90 border-amber-300/70 text-amber-300'
        }`}
      >
        {hudClock.formatted}
      </div>

      {/* Nhóm nút thao tác & âm thanh */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onStartOrTogglePause}
          disabled={
            raceState === 'COUNTDOWN_321' ||
            raceState === 'FINISHED' ||
            raceState === 'WINNER_REVEAL'
          }
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-black transition"
          title="Bắt đầu / Tạm dừng / Tiếp tục (Space)"
        >
          {raceState === 'RACING' || raceState === 'FINAL_SPRINT' ? (
            <>
              <Pause className="w-3.5 h-3.5" /> Tạm dừng
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" /> {raceState === 'PAUSED' ? 'Tiếp tục' : 'Chạy'}
            </>
          )}
        </button>

        {(raceState === 'RACING' || raceState === 'FINAL_SPRINT' || raceState === 'PAUSED') && (
          <button
            type="button"
            onClick={onSkipToResult}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/35 border border-amber-300/50 text-amber-200 text-xs font-black transition"
            title="Tua nhanh tới kết quả (không đổi người thắng)"
          >
            <FastForward className="w-3.5 h-3.5" />
            Tua nhanh
          </button>
        )}

        <button
          type="button"
          onClick={onRequestReset}
          className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          title="Đặt lại lượt (Phím R)"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleBgm}
          className={`p-1.5 rounded-xl transition ${
            prefs.bgmEnabled ? 'bg-emerald-600/70 text-white' : 'bg-white/10 text-slate-400'
          }`}
          title="Bật/tắt nhạc nền (Phím M)"
        >
          <Music className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleSfx}
          className={`p-1.5 rounded-xl transition ${
            prefs.sfxEnabled ? 'bg-sky-600/70 text-white' : 'bg-white/10 text-slate-400'
          }`}
          title="Bật/tắt hiệu ứng âm thanh (Phím S)"
        >
          {prefs.sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenHistory}
          className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-300"
          title="Lịch sử & Thống kê"
        >
          <History className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenGuide}
          className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-sky-300"
          title="Hướng dẫn & Phím tắt"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          title="Toàn màn hình (Phím F)"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onExitGame}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition"
          title="Thoát hẳn trò chơi về Sổ Nề Nếp"
        >
          <X className="w-4 h-4" />
          <span className="hidden sm:inline">Đóng</span>
        </button>
      </div>
    </div>
  );
}
