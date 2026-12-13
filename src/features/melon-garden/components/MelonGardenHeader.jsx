import React from 'react';
import {
  BookOpen,
  Undo2,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  X,
  Plus,
  Cloud,
  HardDrive,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import { MELON_ART_ASSETS } from '../config/melonConfig';

export const MelonGardenHeader = ({
  classes = [],
  currentClass = null,
  studentCount = 0,
  academicYear = '2026-2027',
  sessions = [],
  activeSessionCode = '',
  syncMode = 'local_preview',
  syncReason = '',
  soundEnabled = true,
  isFullscreen = false,
  canUndo = false,
  isModal = false,
  onSelectClass,
  onSelectSession,
  onAddSession,
  onOpenReport,
  onUndoLast,
  onToggleSound,
  onToggleFullscreen,
  onRefreshSync,
  onClose,
}) => {
  const renderSyncBadge = () => {
    if (syncMode === 'supabase_server') {
      return (
        <span
          title={syncReason}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 text-[11px] font-bold"
        >
          <Cloud className="w-3.5 h-3.5" />
          <span>Đã đồng bộ Supabase</span>
        </span>
      );
    }
    if (syncMode === 'offline_error') {
      return (
        <span
          title={syncReason}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-300/50 text-rose-100 text-[11px] font-bold"
        >
          <WifiOff className="w-3.5 h-3.5" />
          <span>Mất kết nối máy chủ</span>
        </span>
      );
    }
    return (
      <span
        title={syncReason}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-300/20 border border-amber-200/40 text-amber-100 text-[11px] font-bold"
      >
        <HardDrive className="w-3.5 h-3.5" />
        <span>Xem thử cục bộ</span>
      </span>
    );
  };

  return (
    <header className="bg-[#104735] text-white px-3 py-1.5 flex flex-wrap items-center gap-2 border-b border-[#0b3527]">
      {/* Mai An Tiêm Mascot & Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <img
          src={MELON_ART_ASSETS.hero}
          alt="Mai An Tiêm - Vườn dưa tri thức"
          className="h-11 w-auto object-contain shrink-0 drop-shadow-sm"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg sm:text-xl font-black tracking-tight leading-tight text-white">
              Vườn dưa tri thức
            </h1>
            {renderSyncBadge()}
          </div>
          <div className="text-[11px] text-emerald-100/90 font-medium truncate">
            MR HAI · {currentClass ? `Lớp ${currentClass.name}` : 'Chưa chọn lớp'} · {studentCount} HS · Năm học {academicYear}
          </div>
        </div>
      </div>

      {/* Bộ chọn Lớp & Buổi học */}
      <div className="flex items-center gap-1.5 ml-auto flex-wrap">
        {classes.length > 0 && (
          <select
            aria-label="Chọn lớp"
            value={currentClass?.id || ''}
            onChange={(e) => onSelectClass?.(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-[#fffef6] text-[#184837] border border-[#d6dfcb] text-xs font-extrabold outline-none focus:ring-2 focus:ring-amber-300"
          >
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                Lớp {cls.name}
              </option>
            ))}
          </select>
        )}

        <div className="inline-flex items-center gap-1">
          <select
            aria-label="Chọn buổi học trong ngày"
            value={activeSessionCode}
            onChange={(e) => onSelectSession?.(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-[#fffef6] text-[#184837] border border-[#d6dfcb] text-xs font-extrabold outline-none focus:ring-2 focus:ring-amber-300"
          >
            {sessions.map((s) => (
              <option key={s.session_code} value={s.session_code}>
                {s.label} ({s.session_slot})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onAddSession}
            title="Thêm buổi học mới trong cùng ngày (VD: Sáng Tiết 2, Chiều Tiết 1)"
            className="p-1.5 rounded-xl bg-[#187451] hover:bg-[#1e8c63] text-white border border-emerald-400/40 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenReport}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#fffef6] hover:bg-amber-50 text-[#184837] border border-[#d6dfcb] text-xs font-extrabold transition-colors"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#187451]" />
          <span>Sổ tuần & Excel</span>
        </button>

        <button
          type="button"
          onClick={onUndoLast}
          disabled={!canUndo}
          title="Hoàn tác thao tác gần nhất (có xem trước nếu ảnh hưởng điểm)"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#fffef6] hover:bg-amber-50 disabled:opacity-45 text-[#184837] border border-[#d6dfcb] text-xs font-extrabold transition-colors"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Hoàn tác</span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          title={soundEnabled ? 'Tắt âm thanh tưới & thu hoạch' : 'Bật âm thanh tưới & thu hoạch'}
          className="p-1.5 rounded-xl bg-[#fffef6] hover:bg-amber-50 text-[#184837] border border-[#d6dfcb] transition-colors"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4 text-[#187451]" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
        </button>

        <button
          type="button"
          onClick={onRefreshSync}
          title="Tải lại đồng bộ dữ liệu"
          className="p-1.5 rounded-xl bg-[#fffef6] hover:bg-amber-50 text-[#184837] border border-[#d6dfcb] transition-colors"
        >
          <RefreshCw className="w-4 h-4 text-[#187451]" />
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình (tối ưu 8×5 trên Tivi)'}
          className="p-1.5 rounded-xl bg-[#ffda72] hover:bg-[#f6cb52] text-[#523c09] font-black transition-colors"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        {isModal && (
          <button
            type="button"
            onClick={onClose}
            title="Đóng Vườn dưa tri thức"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold transition-colors"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Đóng</span>
          </button>
        )}
      </div>
    </header>
  );
};
