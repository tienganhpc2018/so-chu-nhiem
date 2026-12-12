import React, { useMemo, useRef, useState } from 'react';
import {
  Play,
  Clock,
  Sliders,
  History,
  HelpCircle,
  X,
  Music,
  Volume2,
  Sun,
  Moon,
} from 'lucide-react';
import {
  CHRISTMAS_MODES,
  CHRISTMAS_THEMES,
  DURATION_PRESETS,
} from '../config/christmasConfig';
import { clampDurationSeconds, formatHHMMSS } from '../../shared/countdownEngine';
import { christmasAudio } from '../systems/christmasAudioManager';
import ChristmasSetupStudentsCol from './ChristmasSetupStudentsCol';

/**
 * Màn hình Thiết Lập 3 Cột cho GAME MODULE 02 – CUỘC ĐUA ÔNG GIÀ NOEL
 */
export default function ChristmasSetupView({
  classes = [],
  currentClass = null,
  onSelectClass,
  allStudents = [],
  tempStudents = null,
  onSetTempStudents,
  excludedIds = [],
  onChangeExcludedIds,
  onToggleStudentGender,
  calledIds = [],
  crossGameCalledIds = [],
  onRestoreCalledStudent,
  onResetCycle,
  prefs,
  onUpdatePrefs,
  onStartRace,
  onOpenHistory,
  onOpenGuide,
  onCloseModal,
  recoverySnapshot = null,
  onResumeRecovery,
  onDiscardRecovery,
}) {
  const [customAudioName, setCustomAudioName] = useState('');
  const [inlineNotice, setInlineNotice] = useState('');
  const audioInputRef = useRef(null);

  const activeList = tempStudents || allStudents;
  const excludedSet = useMemo(() => new Set(excludedIds.map(String)), [excludedIds]);
  const calledSet = useMemo(() => {
    const s = new Set(prefs.removeWinner ? calledIds.map(String) : []);
    if (prefs.useCrossGameAntiRepeat) {
      crossGameCalledIds.forEach((id) => s.add(String(id)));
    }
    return s;
  }, [calledIds, crossGameCalledIds, prefs.removeWinner, prefs.useCrossGameAntiRepeat]);

  const counters = useMemo(() => {
    const total = activeList.length;
    const present = activeList.filter(
      (s) => s.status !== 'Absent_Perm' && s.status !== 'Absent_NoPerm' && !s.isAbsent
    ).length;
    const resting = excludedIds.length;
    const participating = activeList.filter(
      (s) =>
        s.status !== 'Absent_Perm' &&
        s.status !== 'Absent_NoPerm' &&
        !s.isAbsent &&
        !excludedSet.has(String(s.id))
    ).length;
    const called = activeList.filter((s) => calledSet.has(String(s.id))).length;
    const uncalled = activeList.filter(
      (s) =>
        s.status !== 'Absent_Perm' &&
        s.status !== 'Absent_NoPerm' &&
        !s.isAbsent &&
        !excludedSet.has(String(s.id)) &&
        !calledSet.has(String(s.id))
    ).length;
    return { total, present, participating, called, uncalled, resting };
  }, [activeList, excludedIds, excludedSet, calledSet]);

  const dur = clampDurationSeconds(prefs.durationSeconds);
  const hrs = Math.floor(dur / 3600);
  const mins = Math.floor((dur % 3600) / 60);
  const secs = dur % 60;

  const setHms = (h, m, s) => {
    const totalSec = clampDurationSeconds(
      (Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0)
    );
    onUpdatePrefs({ durationSeconds: totalSec });
  };

  const handleCustomAudioUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    christmasAudio.setCustomBgmFile(file);
    setCustomAudioName(file.name);
    setInlineNotice(`Đã nạp nhạc nền tùy chỉnh: ${file.name}`);
    e.target.value = '';
  };

  return (
    <div className="w-full h-full flex flex-col bg-gradient-to-br from-[#0F2A47] via-[#12355B] to-[#0B2239] text-white overflow-hidden">
      {/* Header Giáng sinh */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 bg-gradient-to-r from-[#D62839] via-[#B91C1C] to-[#146B3A] border-b-2 border-amber-300/60 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-300 text-[#B91C1C] flex items-center justify-center text-2xl shadow-md">
            🎅
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-xl font-black tracking-wide uppercase">
                CUỘC ĐUA ÔNG GIÀ NOEL
              </h1>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-amber-300 text-[#991B1B] text-[10px] font-black">
                MR HAI • GAME 02
              </span>
            </div>
            <p className="text-[11px] text-amber-100 font-semibold">
              Thiết lập lớp học, đồng hồ đếm ngược & 5 chế độ tương tác trình chiếu Tivi lớp học
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/25 hover:bg-black/40 text-xs font-bold transition"
          >
            <History className="w-3.5 h-3.5 text-amber-300" />
            Lịch sử
          </button>
          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/25 hover:bg-black/40 text-xs font-bold transition"
          >
            <HelpCircle className="w-3.5 h-3.5 text-sky-300" />
            Hướng dẫn
          </button>
          <button
            type="button"
            onClick={onCloseModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-950/50 hover:bg-slate-950/80 text-xs font-black transition"
            title="Đóng trò chơi về Sổ Nề Nếp"
          >
            <X className="w-4 h-4" />
            Đóng
          </button>
        </div>
      </div>

      {/* Thanh khôi phục lượt cũ sau F5 nếu có */}
      {recoverySnapshot && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-5 py-2 bg-amber-400/20 border-b border-amber-300/60 text-xs">
          <span className="font-bold text-amber-100">
            🔄 Phát hiện lượt đua chưa hoàn tất trước khi tải lại trang (còn{' '}
            <b>{formatHHMMSS(recoverySnapshot.remainingMs)}</b>). Thầy/Cô có muốn khôi phục đúng kết quả cũ không?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResumeRecovery}
              className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black"
            >
              Khôi phục lượt cũ
            </button>
            <button
              type="button"
              onClick={onDiscardRecovery}
              className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold"
            >
              Bỏ qua
            </button>
          </div>
        </div>
      )}

      {inlineNotice && (
        <div className="shrink-0 flex items-center justify-between px-5 py-1.5 bg-emerald-600/30 border-b border-emerald-400/40 text-xs text-emerald-100 font-semibold">
          <span>ℹ️ {inlineNotice}</span>
          <button type="button" onClick={() => setInlineNotice('')} className="text-white/80 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* Thân 3 cột */}
      <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        <ChristmasSetupStudentsCol
          classes={classes}
          currentClass={currentClass}
          onSelectClass={onSelectClass}
          activeList={activeList}
          tempStudents={tempStudents}
          onSetTempStudents={onSetTempStudents}
          excludedIds={excludedIds}
          excludedSet={excludedSet}
          calledIds={calledIds}
          calledSet={calledSet}
          counters={counters}
          teamCount={prefs.teamCount || 4}
          onChangeExcludedIds={onChangeExcludedIds}
          onToggleStudentGender={onToggleStudentGender}
          onRestoreCalledStudent={onRestoreCalledStudent}
          onResetCycle={onResetCycle}
          onNotice={setInlineNotice}
        />

        {/* CỘT B: THIẾT LẬP ĐỒNG HỒ (3 cột) */}
        <section className="lg:col-span-3 flex flex-col gap-3 rounded-2xl bg-white/10 border border-white/15 p-4 overflow-y-auto">
          <h2 className="text-sm font-black text-amber-300 flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            B. THIẾT LẬP ĐỒNG HỒ
          </h2>

          <div className="p-4 rounded-2xl bg-slate-950/85 border-2 border-amber-300/60 text-center shadow-inner">
            <div className="text-[10px] uppercase tracking-widest text-amber-200/80 font-bold mb-1">
              THỜI GIAN CUỘC ĐUA (HH:MM:SS)
            </div>
            <div className="font-mono text-3xl sm:text-4xl font-black tracking-wider text-amber-300 drop-shadow">
              {formatHHMMSS(dur * 1000)}
            </div>
            <div className="text-[11px] text-slate-300 mt-1">
              Mặc định 10 giây • Tùy chỉnh từ 1 giây đến 60 phút
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Giờ', val: hrs, max: 1, onChange: (v) => setHms(v, mins, secs) },
              { label: 'Phút', val: mins, max: 59, onChange: (v) => setHms(hrs, v, secs) },
              { label: 'Giây', val: secs, max: 59, onChange: (v) => setHms(hrs, mins, v) },
            ].map((field) => (
              <div key={field.label} className="p-2 rounded-xl bg-slate-950/60 border border-white/10 text-center">
                <div className="text-[10px] text-slate-300 font-bold mb-1">{field.label}</div>
                <input
                  type="number"
                  min={0}
                  max={field.max}
                  value={field.val}
                  onChange={(e) => field.onChange(e.target.value)}
                  className="w-full text-center font-mono text-base font-black bg-slate-900 rounded-lg py-1 border border-white/15 text-white"
                />
              </div>
            ))}
          </div>

          <div>
            <div className="text-[11px] font-bold text-slate-200 mb-1.5">Chọn nhanh thời gian:</div>
            <div className="grid grid-cols-4 gap-1.5">
              {DURATION_PRESETS.map((sec) => {
                const active = dur === sec;
                const label = sec >= 60 ? `${sec / 60}p` : `${sec}s`;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onUpdatePrefs({ durationSeconds: sec })}
                    className={`py-1.5 rounded-xl text-xs font-black transition ${
                      active
                        ? 'bg-amber-400 text-slate-950 shadow-md'
                        : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onUpdatePrefs({ durationSeconds: clampDurationSeconds(dur - 5) })}
              className="py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
            >
              -5 giây
            </button>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ durationSeconds: clampDurationSeconds(dur + 5) })}
              className="py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
            >
              +5 giây
            </button>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ durationSeconds: 10 })}
              className="py-1.5 rounded-xl bg-amber-500/25 hover:bg-amber-500/40 text-amber-200 text-xs font-bold"
            >
              Mặc định
            </button>
          </div>

          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-200">Chủ đề sân khấu (6 lớp Parallax):</div>
            <div className="grid grid-cols-2 gap-2">
              {CHRISTMAS_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdatePrefs({ theme: t.id })}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-black transition ${
                    prefs.theme === t.id
                      ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-md'
                      : 'bg-white/10 border-white/15 text-white hover:bg-white/20'
                  }`}
                >
                  {t.id === 'day' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {t.id === 'day' ? 'Ban ngày' : 'Đêm Noel'}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* CỘT C: TÙY CHỌN TRÒ CHƠI & NÚT BẮT ĐẦU (4 cột) */}
        <section className="lg:col-span-4 flex flex-col gap-3 rounded-2xl bg-white/10 border border-white/15 p-4 overflow-y-auto">
          <h2 className="text-sm font-black text-amber-300 flex items-center gap-1.5">
            <Sliders className="w-4 h-4" />
            C. CHẾ ĐỘ & TÙY CHỌN TRÒ CHƠI
          </h2>

          <div className="space-y-1.5">
            {CHRISTMAS_MODES.map((m) => {
              const active = prefs.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdatePrefs({ mode: m.id })}
                  className={`w-full text-left px-3 py-2 rounded-xl border transition ${
                    active
                      ? 'bg-gradient-to-r from-[#D62839] to-[#B91C1C] border-amber-300 shadow-md'
                      : 'bg-slate-950/45 border-white/10 hover:bg-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-black">
                    <span>{m.shortLabel}</span>
                    <span className="text-[10px] opacity-80">{m.code}</span>
                  </div>
                  <div className="text-[10px] text-slate-200/90 mt-0.5 leading-snug">{m.desc}</div>
                </button>
              );
            })}
          </div>

          {prefs.mode === 'multiple_winners' && (
            <div className="p-2.5 rounded-xl bg-amber-400/15 border border-amber-300/40 space-y-1.5">
              <div className="text-xs font-black text-amber-200">Số học sinh cần chọn (Top K):</div>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 5, 10].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onUpdatePrefs({ winnerCount: k })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                      prefs.winnerCount === k ? 'bg-amber-400 text-slate-950' : 'bg-white/15 text-white'
                    }`}
                  >
                    Top {k}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, counters.uncalled || 100)}
                  value={prefs.winnerCount}
                  onChange={(e) =>
                    onUpdatePrefs({
                      winnerCount: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-16 px-2 py-1 rounded-lg bg-slate-950 border border-white/20 text-xs font-black text-center"
                />
              </div>
            </div>
          )}

          {prefs.mode === 'team_race' && (
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-300/40 space-y-1.5">
              <div className="text-xs font-black text-emerald-200">Số đội thi đua (2–6 đội):</div>
              <div className="flex gap-1.5">
                {[2, 3, 4, 5, 6].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => onUpdatePrefs({ teamCount: cnt })}
                    className={`flex-1 py-1 rounded-lg text-xs font-black ${
                      prefs.teamCount === cnt ? 'bg-emerald-400 text-slate-950' : 'bg-white/15 text-white'
                    }`}
                  >
                    {cnt} Đội
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            {[
              { key: 'giftHuntEnabled', label: '🎁 Săn Quà Đường Đua (+Điểm phụ)' },
              { key: 'funAccessoriesEnabled', label: '🕶️ Phụ kiện vui (Kính/Khăn/Sừng)' },
              { key: 'speechBubblesEnabled', label: '💬 Bong bóng thoại hài hước' },
              { key: 'removeWinner', label: 'Chống gọi trùng (Loại thắng)' },
              { key: 'useCrossGameAntiRepeat', label: 'Chống trùng xuyên Game' },
              { key: 'showIntro321', label: 'Đếm mở màn 3-2-1-GO' },
              { key: 'showNames', label: 'Hiện tên trên đầu Santa' },
              { key: 'showNumbers', label: 'Hiện số trên túi quà' },
              { key: 'snowEnabled', label: 'Hiệu ứng tuyết rơi' },
              { key: 'voiceAnnounceEnabled', label: 'Đọc tên cục bộ (TTS)' },
              { key: 'reducedMotion', label: 'Giảm chuyển động' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/45 border border-white/10 cursor-pointer hover:bg-white/10"
              >
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key])}
                  onChange={(e) => onUpdatePrefs({ [item.key]: e.target.checked })}
                  className="accent-amber-400 w-3.5 h-3.5"
                />
                <span className="font-semibold leading-tight">{item.label}</span>
              </label>
            ))}
          </div>

          <div className="p-2.5 rounded-xl bg-slate-950/50 border border-white/10 space-y-2 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 font-bold text-amber-200">
                <Music className="w-3.5 h-3.5" /> Nhạc nền
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={prefs.musicVolume}
                onChange={(e) => onUpdatePrefs({ musicVolume: Number(e.target.value) })}
                className="w-28 accent-amber-400"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 font-bold text-sky-200">
                <Volume2 className="w-3.5 h-3.5" /> Hiệu ứng SFX
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={prefs.sfxVolume}
                onChange={(e) => onUpdatePrefs({ sfxVolume: Number(e.target.value) })}
                className="w-28 accent-sky-400"
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="text-[10px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 font-bold"
              >
                🎵 Đổi nhạc MP3/WAV
              </button>
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/mp3,audio/mpeg,audio/wav,audio/ogg"
                onChange={handleCustomAudioUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() =>
                  onUpdatePrefs({
                    graphicsQuality: prefs.graphicsQuality === 'high' ? 'low' : 'high',
                  })
                }
                className="text-[10px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 font-bold"
              >
                Đồ họa: {prefs.graphicsQuality === 'high' ? 'Cao (60FPS)' : 'Tiết kiệm'}
              </button>
            </div>
            {customAudioName && (
              <div className="text-[10px] text-emerald-300 truncate">
                Đang dùng: {customAudioName}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={counters.participating === 0}
            onClick={onStartRace}
            className="mt-auto w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#D62839] via-red-600 to-[#146B3A] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed border-2 border-amber-300 text-white font-black text-base tracking-wide shadow-xl flex items-center justify-center gap-2 transition active:scale-[0.98]"
          >
            <Play className="w-5 h-5 fill-amber-300 text-amber-300" />
            BẮT ĐẦU CUỘC ĐUA ({counters.uncalled > 0 ? counters.uncalled : counters.participating} HS)
          </button>
        </section>
      </div>
    </div>
  );
}
