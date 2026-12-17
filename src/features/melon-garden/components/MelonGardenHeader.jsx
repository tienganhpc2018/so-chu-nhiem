import React from 'react';
import {
  BookOpen,
  Undo2,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  Music,
  MessageSquareQuote,
  X,
  Plus,
  Cloud,
  HardDrive,
  WifiOff,
  RefreshCw,
  Tv,
  Smartphone,
  Lock,
  Unlock,
  QrCode,
  ExternalLink,
  Download,
  Upload,
} from 'lucide-react';
import { MELON_ART_ASSETS } from '../config/melonConfig';

export const MelonGardenHeader = ({
  classes = [],
  currentClass = null,
  studentCount = 0,
  academicYear = '2026-2027',
  sessions = [],
  activeSessionCode = '',
  isSessionClosed = false,
  syncMode = 'local_preview',
  syncReason = '',
  audioSettings = { bgmEnabled: false, sfxEnabled: true, praiseEnabled: true },
  isFullscreen = false,
  canUndo = false,
  isModal = false,
  isReadOnly = false,
  hideQrControl = false,
  onSelectClass,
  onSelectSession,
  onAddSession,
  onOpenCloseSession,
  onOpenTeacherControl,
  onOpenQrControl,
  onOpenTvMode,
  onOpenTvNewTab,
  onOpenReport,
  onExportBackupJson,
  onImportBackupJson,
  onUndoLast,
  onUpdateAudioSettings,
  onToggleFullscreen,
  onRefreshSync,
  onClose,
}) => {
  const renderSyncBadge = () => {
    if (syncMode === 'supabase_server') {
      return (
        <span
          title={syncReason}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 text-[10.5px] font-bold"
        >
          <Cloud className="w-3 h-3" />
          <span>Supabase</span>
        </span>
      );
    }
    if (syncMode === 'offline_error') {
      return (
        <span
          title={syncReason}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-300/50 text-rose-100 text-[10.5px] font-bold"
        >
          <WifiOff className="w-3 h-3" />
          <span>Mất mạng</span>
        </span>
      );
    }
    return (
      <span
        title={syncReason || 'Dữ liệu Vườn Dưa đang được lưu cục bộ trên thiết bị này'}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-300/20 border border-amber-200/40 text-amber-100 text-[10.5px] font-bold"
      >
        <HardDrive className="w-3 h-3" />
        <span>Đang lưu trên thiết bị này</span>
      </span>
    );
  };

  return (
    <header className="bg-[#104735] text-white px-2.5 sm:px-3 py-1.5 flex flex-wrap items-center gap-1.5 sm:gap-2 border-b border-[#0b3527]">
      {/* Mai An Tiêm Mascot & Title */}
      <div className="flex items-center gap-2 min-w-0">
        <img
          src={MELON_ART_ASSETS.hero}
          alt="Mai An Tiêm - Vườn dưa tri thức"
          className="h-10 w-auto object-contain shrink-0 drop-shadow-sm"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h1 className="text-base sm:text-lg font-black tracking-tight leading-tight text-white">
              Vườn dưa tri thức
            </h1>
            {renderSyncBadge()}
            {isSessionClosed && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                <Lock className="w-2.5 h-2.5" />
                ĐÃ CHỐT
              </span>
            )}
          </div>
          <div className="text-[10.5px] text-emerald-100/90 font-medium truncate">
            MR HAI · {currentClass ? `Lớp ${currentClass.name}` : 'Chưa chọn lớp'} · {studentCount} HS · {academicYear}
          </div>
        </div>
      </div>

      {/* Bộ điều khiển V2.0 */}
      <div className="flex items-center gap-1 sm:gap-1.5 ml-auto flex-wrap">
        {classes.length > 0 && (
          <select
            aria-label="Chọn lớp"
            value={currentClass?.id || ''}
            onChange={(e) => onSelectClass?.(e.target.value)}
            className="px-2 py-1.5 rounded-xl bg-[#fffef6] text-[#184837] border border-[#d6dfcb] text-xs font-extrabold outline-none"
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
            className="px-2 py-1.5 rounded-xl bg-[#fffef6] text-[#184837] border border-[#d6dfcb] text-xs font-extrabold outline-none max-w-[140px]"
          >
            {sessions.map((s) => (
              <option key={s.session_code} value={s.session_code}>
                {s.label} ({s.session_slot}){s.is_closed ? ' 🔒' : ''}
              </option>
            ))}
          </select>
          {!isReadOnly && (
            <button
              type="button"
              onClick={onAddSession}
              title="Thêm buổi học mới trong cùng ngày"
              className="p-1.5 rounded-xl bg-[#187451] hover:bg-[#1e8c63] text-white border border-emerald-400/40"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Chế độ Điều khiển ĐT + Mã QR (tạm ẩn trong Local Mode) + Trình chiếu Tivi */}
        {!isReadOnly && !hideQrControl && (
          <button
            type="button"
            onClick={onOpenQrControl}
            title="Hiện mã QR để mở Teacher Control Mode trên điện thoại"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-sky-500/30 hover:bg-sky-500/45 text-sky-100 border border-sky-300/45 text-xs font-extrabold"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Điều khiển ĐT (QR)</span>
          </button>
        )}

        {!isReadOnly && (
          <button
            type="button"
            onClick={onOpenTeacherControl}
            title="Chuyển sang giao diện Điều khiển 1 tay ngay trên máy này"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-extrabold"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">1 tay</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenTvMode}
          title="Chế độ Trình chiếu Tivi toàn màn hình 8×5"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#ffda72] hover:bg-[#f6cb52] text-[#523c09] text-xs font-black"
        >
          <Tv className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Tivi</span>
        </button>

        <button
          type="button"
          onClick={onOpenTvNewTab}
          title="Mở chế độ Tivi ở tab mới độc lập (ẩn toàn bộ Sidebar & quản trị)"
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-amber-400/25 hover:bg-amber-400/40 text-amber-100 border border-amber-300/40 text-xs font-extrabold"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Tivi tab mới</span>
        </button>

        {/* Chốt buổi học / Mở lại buổi */}
        {!isReadOnly && (
          <button
            type="button"
            onClick={onOpenCloseSession}
            title={isSessionClosed ? 'Xem tổng kết hoặc mở lại buổi đã chốt' : 'Chốt buổi học & khóa chỉnh sửa'}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-black border ${
              isSessionClosed
                ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-300'
                : 'bg-[#187451] hover:bg-[#1d8b62] text-white border-emerald-300/50'
            }`}
          >
            {isSessionClosed ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span className="hidden lg:inline">{isSessionClosed ? 'Mở buổi' : 'Chốt buổi'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenReport}
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#fffef6] hover:bg-amber-50 text-[#184837] border border-[#d6dfcb] text-xs font-extrabold"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#187451]" />
          <span className="hidden md:inline">Báo cáo & Excel</span>
        </button>

        {!isReadOnly && (
          <div className="inline-flex items-center gap-0.5 bg-white/10 p-0.5 rounded-xl border border-white/15">
            <button
              type="button"
              onClick={onExportBackupJson}
              title="Sao lưu dữ liệu Vườn dưa ra file JSON"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-emerald-100 hover:bg-white/15 text-[11px] font-extrabold"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden 2xl:inline">Sao lưu</span>
            </button>
            <button
              type="button"
              onClick={onImportBackupJson}
              title="Khôi phục dữ liệu Vườn dưa từ file JSON"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-amber-100 hover:bg-white/15 text-[11px] font-extrabold"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden 2xl:inline">Khôi phục</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onUndoLast}
          disabled={!canUndo || isSessionClosed}
          title="Hoàn tác thao tác gần nhất"
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#fffef6] hover:bg-amber-50 disabled:opacity-40 text-[#184837] border border-[#d6dfcb] text-xs font-extrabold"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>

        {/* 3 nút bật/tắt độc lập: Nhạc nền / Hiệu ứng / Lời khen */}
        <div className="inline-flex items-center gap-0.5 bg-white/10 p-0.5 rounded-xl border border-white/15">
          <button
            type="button"
            onClick={() => onUpdateAudioSettings?.({ bgmEnabled: !audioSettings.bgmEnabled })}
            title={audioSettings.bgmEnabled ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
            className={`p-1.5 rounded-lg transition-colors ${
              audioSettings.bgmEnabled ? 'bg-emerald-500 text-white' : 'text-emerald-100/70 hover:bg-white/10'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onUpdateAudioSettings?.({ sfxEnabled: !audioSettings.sfxEnabled })}
            title={audioSettings.sfxEnabled ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
            className={`p-1.5 rounded-lg transition-colors ${
              audioSettings.sfxEnabled ? 'bg-emerald-500 text-white' : 'text-emerald-100/70 hover:bg-white/10'
            }`}
          >
            {audioSettings.sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onUpdateAudioSettings?.({ praiseEnabled: !audioSettings.praiseEnabled })}
            title={audioSettings.praiseEnabled ? 'Tắt giọng đọc lời khen' : 'Bật giọng đọc lời khen'}
            className={`p-1.5 rounded-lg transition-colors ${
              audioSettings.praiseEnabled ? 'bg-amber-400 text-[#523c09]' : 'text-emerald-100/70 hover:bg-white/10'
            }`}
          >
            <MessageSquareQuote className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onRefreshSync}
          title="Tải lại đồng bộ"
          className="p-1.5 rounded-xl bg-[#fffef6] hover:bg-amber-50 text-[#184837] border border-[#d6dfcb]"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#187451]" />
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình (8×5 trên Tivi)'}
          className="p-1.5 rounded-xl bg-[#fffef6] hover:bg-amber-50 text-[#184837] border border-[#d6dfcb]"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>

        {isModal && (
          <button
            type="button"
            onClick={onClose}
            title="Đóng Vườn dưa tri thức"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Đóng</span>
          </button>
        )}
      </div>
    </header>
  );
};
