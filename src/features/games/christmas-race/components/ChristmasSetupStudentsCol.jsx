import React, { useMemo, useRef, useState } from 'react';
import {
  Users,
  Search,
  Shuffle,
  ArrowDownAZ,
  ClipboardPaste,
  Upload,
  Trash2,
  RotateCcw,
  CheckSquare,
  Square,
  Sparkles,
} from 'lucide-react';
import { SAMPLE_DEMO_STUDENTS } from '../config/christmasConfig';

/**
 * Cột A của Màn hình Thiết Lập: Danh sách học sinh (1–100 HS)
 */
export default function ChristmasSetupStudentsCol({
  classes = [],
  currentClass = null,
  onSelectClass,
  activeList = [],
  tempStudents = null,
  onSetTempStudents,
  excludedIds = [],
  excludedSet,
  calledIds = [],
  calledSet,
  counters,
  teamCount = 4,
  onChangeExcludedIds,
  onToggleStudentGender,
  onRestoreCalledStudent,
  onResetCycle,
  onNotice,
}) {
  const [searchText, setSearchText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const csvInputRef = useRef(null);

  const filteredList = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return activeList;
    return activeList.filter((s) => (s.full_name || '').toLowerCase().includes(q));
  }, [activeList, searchText]);

  const toggleStudentCheck = (id) => {
    const sid = String(id);
    if (excludedSet.has(sid)) {
      onChangeExcludedIds(excludedIds.filter((x) => String(x) !== sid));
    } else {
      onChangeExcludedIds([...excludedIds, id]);
    }
  };

  const handleOnlyPresent = () => {
    const absentIds = activeList
      .filter((s) => s.status === 'Absent_Perm' || s.status === 'Absent_NoPerm' || s.isAbsent)
      .map((s) => s.id);
    onChangeExcludedIds(absentIds);
  };

  const parseRawNamesToTemp = (raw) => {
    const lines = raw
      .split(/\r?\n/)
      .map((line) => line.split(/[,\t;]/)[0].replace(/^["']|["']$/g, '').trim())
      .filter((n) => n && !/^(stt|họ và tên|ho va ten|name|full_name)$/i.test(n))
      .slice(0, 100);

    if (lines.length === 0) {
      onNotice?.('Không tìm thấy tên học sinh hợp lệ nào.');
      return;
    }
    const created = lines.map((name, idx) => ({
      id: `temp-xmas-${Date.now()}-${idx + 1}`,
      full_name: name,
      name,
      status: 'Present',
      team_group: (idx % teamCount) + 1,
      isTemp: true,
    }));
    onSetTempStudents(created);
    onChangeExcludedIds([]);
    setPasteText('');
    setShowPasteBox(false);
    onNotice?.(`Đã nạp tạm ${created.length} học sinh (không ghi đè hồ sơ lớp chính thức).`);
  };

  const handleCsvUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => parseRawNamesToTemp(String(ev.target?.result || ''));
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleSortAZ = () => {
    const sorted = [...activeList].sort((a, b) =>
      (a.full_name || '').localeCompare(b.full_name || '', 'vi')
    );
    onSetTempStudents(sorted);
  };

  const handleShuffleList = () => {
    const copy = [...activeList];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    onSetTempStudents(copy);
  };

  return (
    <section className="lg:col-span-5 flex flex-col min-h-[380px] lg:min-h-0 rounded-2xl bg-white/10 border border-white/15 overflow-hidden">
      <div className="px-4 py-3 bg-slate-950/40 border-b border-white/10 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black text-amber-300 flex items-center gap-1.5">
            <Users className="w-4 h-4" />
            A. DANH SÁCH HỌC SINH (1–100 HS)
          </h2>
          {classes.length > 0 && (
            <select
              value={currentClass?.id || ''}
              onChange={(e) => {
                onSetTempStudents(null);
                onSelectClass?.(e.target.value);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-amber-300/40 text-xs font-bold text-amber-200 max-w-[160px]"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Lớp {c.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center text-[10px]">
          {[
            { label: 'Sĩ số', val: counters.total, cls: 'text-white' },
            { label: 'Có mặt', val: counters.present, cls: 'text-emerald-300' },
            { label: 'Tham gia', val: counters.participating, cls: 'text-sky-300' },
            { label: 'Đã gọi', val: counters.called, cls: 'text-amber-300' },
            { label: 'Chưa gọi', val: counters.uncalled, cls: 'text-lime-300' },
            { label: 'Tạm nghỉ', val: counters.resting, cls: 'text-rose-300' },
          ].map((stat) => (
            <div key={stat.label} className="py-1 px-1 rounded-lg bg-slate-950/60 border border-white/10">
              <div className={`text-sm font-black ${stat.cls}`}>{stat.val}</div>
              <div className="text-slate-300">{stat.label}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative flex-1 min-w-[140px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm học sinh..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-slate-950/75 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-300"
            />
          </div>
          <button
            type="button"
            onClick={() => onChangeExcludedIds([])}
            className="px-2 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold"
          >
            Tất cả
          </button>
          <button
            type="button"
            onClick={handleOnlyPresent}
            className="px-2 py-1.5 rounded-lg bg-emerald-600/70 hover:bg-emerald-500 text-[11px] font-bold"
          >
            Có mặt
          </button>
          <button
            type="button"
            onClick={() => onChangeExcludedIds(activeList.map((s) => s.id))}
            className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold"
          >
            Bỏ chọn
          </button>
          <button
            type="button"
            onClick={handleSortAZ}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
            title="Sắp xếp A–Z"
          >
            <ArrowDownAZ className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleShuffleList}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
            title="Xáo trộn vị trí xuất phát"
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setShowPasteBox((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600/70 hover:bg-sky-500 font-bold"
          >
            <ClipboardPaste className="w-3 h-3" />
            Dán Excel / Nhập tay
          </button>
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/70 hover:bg-indigo-500 font-bold"
          >
            <Upload className="w-3 h-3" />
            Nhập CSV
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,.txt"
            onChange={handleCsvUpload}
            className="hidden"
          />
          {activeList.length === 0 && (
            <button
              type="button"
              onClick={() => {
                onSetTempStudents(SAMPLE_DEMO_STUDENTS);
                onNotice?.('Đã nạp 20 học sinh mẫu (Chế độ Demo).');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black"
            >
              <Sparkles className="w-3 h-3" />
              Nạp 20 HS Demo
            </button>
          )}
          {tempStudents && (
            <button
              type="button"
              onClick={() => {
                onSetTempStudents(null);
                onNotice?.('Đã xóa danh sách tạm, quay về danh sách lớp chính thức.');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600/70 hover:bg-rose-500 font-bold"
            >
              <Trash2 className="w-3 h-3" />
              Xóa DS tạm
            </button>
          )}
          {calledIds.length > 0 && (
            <button
              type="button"
              onClick={onResetCycle}
              className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/25 border border-amber-300/40 text-amber-200 font-bold hover:bg-amber-500/40"
            >
              <RotateCcw className="w-3 h-3" />
              Vòng mới
            </button>
          )}
        </div>

        {showPasteBox && (
          <div className="p-2.5 rounded-xl bg-slate-950/80 border border-sky-400/40 space-y-2">
            <textarea
              rows={3}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Dán cột Họ và tên từ Excel hoặc nhập mỗi học sinh 1 dòng (tối đa 100 HS)..."
              className="w-full p-2 rounded-lg bg-slate-900 border border-white/15 text-xs text-white focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteBox(false)}
                className="px-2.5 py-1 rounded-lg bg-white/10 text-xs"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => parseRawNamesToTemp(pasteText)}
                className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs"
              >
                Áp dụng danh sách tạm
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        {filteredList.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-300 space-y-2">
            <div>Chưa có học sinh nào trong danh sách.</div>
            <button
              type="button"
              onClick={() => onSetTempStudents(SAMPLE_DEMO_STUDENTS)}
              className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs"
            >
              Nạp 20 HS Demo để chạy thử ngay
            </button>
          </div>
        ) : (
          filteredList.map((st, idx) => {
            const isAbsent =
              st.status === 'Absent_Perm' || st.status === 'Absent_NoPerm' || st.isAbsent;
            const isChecked = !isAbsent && !excludedSet.has(String(st.id));
            const isCalled = calledSet.has(String(st.id));

            return (
              <div
                key={st.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-xs transition ${
                  isAbsent
                    ? 'bg-rose-950/35 border-rose-500/30 opacity-60'
                    : isCalled
                    ? 'bg-amber-400/10 border-amber-300/30'
                    : isChecked
                    ? 'bg-white/10 border-white/15'
                    : 'bg-slate-950/30 border-white/5 opacity-60'
                }`}
              >
                <button
                  type="button"
                  disabled={isAbsent}
                  onClick={() => toggleStudentCheck(st.id)}
                  className="flex items-center gap-2 min-w-0 text-left flex-1"
                >
                  {isChecked ? (
                    <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <span className="text-[10px] text-slate-400 w-5 shrink-0">#{idx + 1}</span>
                  <span className="font-bold truncate">{st.full_name}</span>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleStudentGender?.(st.id, st.normalizedGender)}
                    className={`px-1.5 py-0.5 rounded-lg text-[10px] font-black border transition ${
                      st.normalizedGender === 'female'
                        ? 'bg-pink-500/25 border-pink-300/60 text-pink-100 hover:bg-pink-500/40'
                        : 'bg-sky-500/25 border-sky-300/60 text-sky-100 hover:bg-sky-500/40'
                    }`}
                    title="Bấm 1 chạm để đổi tạo hình Ông Già Noel (Nam) ↔ Cô Bé Noel (Nữ)"
                  >
                    {st.normalizedGender === 'female' ? '👧 Nữ' : '👦 Nam'}
                  </button>
                  {isAbsent && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-600/80 text-[10px] font-bold">
                      Vắng
                    </span>
                  )}
                  {isCalled && !isAbsent && (
                    <button
                      type="button"
                      onClick={() => onRestoreCalledStudent?.(st.id)}
                      className="px-1.5 py-0.5 rounded bg-amber-400/25 hover:bg-amber-400/40 text-amber-200 text-[10px] font-bold"
                      title="Bấm để khôi phục bạn này vào lại vòng chơi"
                    >
                      Đã gọi ↺
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
