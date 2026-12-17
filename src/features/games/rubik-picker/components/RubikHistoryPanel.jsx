import React, { useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  History,
  RotateCcw,
  Square,
  Undo2,
  Upload,
  Users,
  X,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import { RUBIK_PICK_MODES } from '../config/rubikConfig';
import {
  downloadRubikExcelTemplate,
  parseExcelStudentFile,
  parseManualOrCsvStudentList,
} from '../systems/rubikSessionStore';

export const RubikHistoryPanel = ({
  isOpen,
  onClose,
  students = [],
  teams = [],
  pickMode,
  selectedTeam,
  session,
  isDemoMode,
  isReadOnly,
  onChangePickMode,
  onChangeSelectedTeam,
  onToggleExcludeStudent,
  onSelectAllCustom,
  onClearAllCustom,
  onResetRound,
  onStartNewSession,
  onUndoLastPoint,
  onToggleDemoMode,
  onImportFallbackStudents,
  onClearFallbackStudents,
  hasFallbackStudents,
  onNotify,
}) => {
  const [tab, setTab] = useState('roster'); // 'roster' | 'history' | 'import'
  const [manualText, setManualText] = useState('');
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const calledSet = new Set((session?.calledIds || []).map(String));
  const absentSet = new Set((session?.absentIds || []).map(String));
  const excludedSet = new Set((session?.excludedIds || []).map(String));
  const activePointLogs = (session?.pointLogs || []).filter((p) => !p.undone);
  const totalPointsAwarded = activePointLogs.reduce((sum, p) => sum + (Number(p.points) || 0), 0);

  const handleManualImport = () => {
    const parsed = parseManualOrCsvStudentList(manualText, session?.classId || 'fallback');
    if (parsed.length === 0) {
      onNotify?.('⚠️ Vui lòng nhập ít nhất 1 tên học sinh (mỗi dòng 1 em).');
      return;
    }
    onImportFallbackStudents?.(parsed);
    setManualText('');
    setTab('roster');
    onNotify?.(`✅ Đã nạp ${parsed.length} học sinh vào chế độ dự phòng.`);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = await parseExcelStudentFile(file, session?.classId || 'fallback');
      if (parsed.length === 0) {
        onNotify?.('⚠️ Không tìm thấy học sinh hợp lệ trong tệp tải lên.');
        return;
      }
      onImportFallbackStudents?.(parsed);
      setTab('roster');
      onNotify?.(`✅ Đã nhập ${parsed.length} học sinh từ tệp ${file.name}.`);
    } catch (err) {
      onNotify?.(`⚠️ Lỗi đọc tệp: ${err?.message || 'Định dạng không hỗ trợ.'}`);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-[65] w-full max-w-md bg-slate-900/98 text-slate-100 border-l border-slate-700/80 shadow-2xl flex flex-col">
      {/* Header ngăn quản lý */}
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-black">Quản lý buổi học & Danh sách</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng quản lý"
          className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 p-2 bg-slate-950/40 border-b border-slate-800 text-xs font-extrabold">
        <button
          type="button"
          onClick={() => setTab('roster')}
          className={`py-2 rounded-xl transition ${tab === 'roster' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
        >
          Danh sách ({students.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`py-2 rounded-xl transition ${tab === 'history' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
        >
          Lịch sử ({activePointLogs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('import')}
          className={`py-2 rounded-xl transition ${tab === 'import' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
        >
          Dự phòng / Excel
        </button>
      </div>

      {/* Nội dung từng tab */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {tab === 'roster' && (
          <>
            {/* Chế độ gọi tên */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                Chế độ gọi tên
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {RUBIK_PICK_MODES.map((m) => {
                  const disabled = m.id === 'by_team' && teams.length === 0;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => onChangePickMode?.(m.id)}
                      className={`text-left px-3 py-2 rounded-xl border text-xs transition ${
                        pickMode === m.id
                          ? 'bg-amber-400/15 border-amber-400 text-amber-200'
                          : 'bg-slate-800/70 border-slate-700/80 text-slate-200 hover:bg-slate-800'
                      } disabled:opacity-40`}
                    >
                      <div className="font-black">{m.label}</div>
                      <div className="text-[10.5px] text-slate-400">{m.desc}</div>
                    </button>
                  );
                })}
              </div>

              {pickMode === 'by_team' && teams.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {teams.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onChangeSelectedTeam?.(t)}
                      className={`px-3 py-1 rounded-lg text-xs font-black ${
                        Number(selectedTeam) === Number(t)
                          ? 'bg-indigo-500 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      Tổ {t}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Thanh thao tác nhanh vòng gọi */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onResetRound}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-200 border border-emerald-500/40 text-xs font-extrabold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Bắt đầu vòng mới</span>
              </button>
              <button
                type="button"
                onClick={onStartNewSession}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 text-rose-200 border border-rose-500/40 text-xs font-extrabold"
              >
                <span>Buổi học mới</span>
              </button>
              {pickMode === 'custom' && (
                <>
                  <button
                    type="button"
                    onClick={onSelectAllCustom}
                    className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold"
                  >
                    Chọn hết
                  </button>
                  <button
                    type="button"
                    onClick={onClearAllCustom}
                    className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold"
                  >
                    Bỏ chọn hết
                  </button>
                </>
              )}
            </div>

            {/* Danh sách học sinh */}
            <div className="space-y-1">
              {students.map((st, idx) => {
                const isCalled = calledSet.has(st.id);
                const isAbsent = absentSet.has(st.id) || st.isAbsent;
                const isExcluded = excludedSet.has(st.id);
                return (
                  <div
                    key={st.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs ${
                      isAbsent
                        ? 'bg-rose-950/30 border-rose-900/50 text-slate-400'
                        : isCalled
                        ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-100'
                        : 'bg-slate-800/60 border-slate-700/70 text-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleExcludeStudent?.(st.id)}
                      className="flex items-center gap-2 min-w-0 text-left flex-1"
                      title="Bấm để chọn hoặc loại học sinh khỏi lượt quay"
                    >
                      {isExcluded ? (
                        <Square className="w-4 h-4 text-slate-500 shrink-0" />
                      ) : (
                        <CheckSquare className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <span className="text-[10.5px] font-bold text-slate-400 w-5">{idx + 1}.</span>
                      <span className={`font-bold truncate ${isExcluded ? 'line-through text-slate-500' : ''}`}>
                        {st.fullName}
                      </span>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {st.teamGroup ? (
                        <span className="px-1.5 py-0.5 rounded bg-slate-700/80 text-[10px] font-bold text-slate-300">
                          T{st.teamGroup}
                        </span>
                      ) : null}
                      {isAbsent && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 text-[10px] font-black">
                          Vắng
                        </span>
                      )}
                      {isCalled && !isAbsent && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200 text-[10px] font-black">
                          Đã gọi
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'history' && (
          <div className="space-y-3">
            {/* Tổng kết buổi học */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-2xl bg-slate-800 border border-slate-700">
                <div className="text-lg font-black text-amber-300">{session?.calledIds?.length || 0}</div>
                <div className="text-[10px] font-bold text-slate-400">Lượt được gọi</div>
              </div>
              <div className="p-2.5 rounded-2xl bg-slate-800 border border-slate-700">
                <div className="text-lg font-black text-sky-300">{session?.spokenLogs?.length || 0}</div>
                <div className="text-[10px] font-bold text-slate-400">Lượt phát biểu</div>
              </div>
              <div className="p-2.5 rounded-2xl bg-slate-800 border border-slate-700">
                <div className="text-lg font-black text-emerald-300">+{totalPointsAwarded}</div>
                <div className="text-[10px] font-bold text-slate-400">Điểm thi đua</div>
              </div>
            </div>

            {!isReadOnly && activePointLogs.length > 0 && (
              <button
                type="button"
                onClick={onUndoLastPoint}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 text-xs font-black"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Hoàn tác lượt cộng điểm gần nhất</span>
              </button>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-black uppercase text-slate-400 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                <span>Nhật ký cộng điểm buổi này</span>
              </div>
              {(session?.pointLogs || []).length === 0 ? (
                <div className="text-xs text-slate-400 py-6 text-center bg-slate-800/40 rounded-2xl">
                  Chưa có lượt cộng điểm nào trong buổi này.
                </div>
              ) : (
                [...(session?.pointLogs || [])].reverse().map((log) => (
                  <div
                    key={log.txId}
                    className={`p-2.5 rounded-xl border text-xs ${
                      log.undone
                        ? 'bg-slate-900/50 border-slate-800 text-slate-500 line-through'
                        : 'bg-slate-800/70 border-slate-700 text-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between font-black">
                      <span>{log.studentName}</span>
                      <span className={log.undone ? 'text-slate-500' : 'text-emerald-400'}>
                        +{log.points} điểm
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-400 mt-0.5">
                      {log.reason} · {new Date(log.createdAt).toLocaleTimeString('vi-VN')}
                      {log.undone ? ' (Đã hoàn tác)' : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'import' && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-amber-100 space-y-2">
              <div className="font-black flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Chế độ Demo (không trộn dữ liệu lớp thật)</span>
              </div>
              <p className="text-[11px] text-amber-100/80">
                Chỉ dùng khi Thầy muốn thử nhanh khối Rubik 3×3×3 mà không đụng tới danh sách học sinh thật của lớp.
              </p>
              <button
                type="button"
                onClick={onToggleDemoMode}
                className={`px-3 py-1.5 rounded-xl font-black text-xs ${
                  isDemoMode ? 'bg-rose-600 text-white' : 'bg-amber-400 text-slate-950'
                }`}
              >
                {isDemoMode ? 'Tắt chế độ Demo (về lớp thật)' : 'Bật chế độ Demo (30 HS mẫu)'}
              </button>
            </div>

            <div className="space-y-2 p-3 rounded-2xl bg-slate-800/70 border border-slate-700">
              <div className="font-black flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Nhập Excel / CSV dự phòng</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Chọn file .xlsx / .csv</span>
                </button>
                <button
                  type="button"
                  onClick={downloadRubikExcelTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-100 font-bold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải mẫu Excel</span>
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,.txt"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>

            <div className="space-y-2 p-3 rounded-2xl bg-slate-800/70 border border-slate-700">
              <div className="font-black">Nhập thủ công danh sách dự phòng (mỗi dòng 1 HS)</div>
              <textarea
                rows={5}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder={'Nguyễn Minh Anh\nTrần Bảo Nam\nLê Thảo Nguyên...'}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 p-2.5 text-slate-100 outline-none focus:border-amber-400"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleManualImport}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black"
                >
                  Áp dụng danh sách dự phòng
                </button>
                {hasFallbackStudents && (
                  <button
                    type="button"
                    onClick={onClearFallbackStudents}
                    className="px-3 py-2 rounded-xl bg-rose-600/30 hover:bg-rose-600/45 text-rose-200 font-bold"
                  >
                    Xóa DS dự phòng
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
