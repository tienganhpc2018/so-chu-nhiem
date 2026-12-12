import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  XCircle,
  SkipForward,
  Eye,
  Volume2,
  Sparkles,
  ChevronRight,
  Award,
  PlusCircle,
  Trash2,
  ClipboardPaste,
  Download,
  Upload,
  Copy,
  Cloud,
  HardDrive,
  Image as ImageIcon,
  Layers,
} from 'lucide-react';
import { supabase } from '../../../../lib/supabase';
import {
  ENGLISH_QUESTION_BANK,
  ENGLISH_GRADES,
  ENGLISH_SKILLS,
  parseQuickTeacherQuestions,
} from '../config/englishQuestionBank';
import {
  buildTeacherQuestionsExport,
  copyTeacherQuestionsToClass,
  copyTeacherQuestionsToSameGradeClasses,
  deleteTeacherQuestionSynced,
  extractGradePrefix,
  fetchTeacherQuestionsSynced,
  loadLocalTeacherQuestions,
  parseImportedTeacherQuestionsFile,
  saveTeacherQuestionsSynced,
} from '../systems/teacherQuestionSync';
import { christmasAudio } from '../systems/christmasAudioManager';

/**
 * Bảng câu hỏi Tiếng Anh THCS (English 6–9 Global Success) + Bộ câu hỏi riêng của Thầy theo từng lớp
 * - Đồng bộ tự động với Supabase (nếu đã chạy migration 003) & dự phòng lưu cục bộ không lỗi
 * - Hỗ trợ Xuất/Nhập .json/.txt & Chép sang các lớp cùng khối trong 1 bấm
 */
export default function ChristmasQuestionPanel({
  classId = 'default',
  className = '',
  classes = [],
  activeQuestion,
  onSelectQuestion,
  raceState = 'READY',
  winners = [],
  prefs = {},
  answerStatus = null,
  onGradeAnswer,
}) {
  const [customQuestions, setCustomQuestions] = useState(() =>
    loadLocalTeacherQuestions(classId)
  );
  const [cloudSynced, setCloudSynced] = useState(false);
  const [gradeFilter, setGradeFilter] = useState('Tất cả');
  const [skillFilter, setSkillFilter] = useState('Tất cả');
  const [selectedOption, setSelectedOption] = useState(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  // Form Thêm nhanh & Quản lý bộ câu hỏi của Thầy
  const [showAddForm, setShowAddForm] = useState(false);
  const [addMode, setAddMode] = useState('single'); // 'single' | 'bulk'
  const [qText, setQText] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);
  const [qExplain, setQExplain] = useState('');
  const [qImageUrl, setQImageUrl] = useState('');
  const [zoomImageUrl, setZoomImageUrl] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [copyTargetClassId, setCopyTargetClassId] = useState('');
  const [formNotice, setFormNotice] = useState('');
  const importFileRef = useRef(null);
  const imgFileRef = useRef(null);

  useEffect(() => {
    let alive = true;
    setCustomQuestions(loadLocalTeacherQuestions(classId));
    fetchTeacherQuestionsSynced(classId, supabase).then(({ questions, syncedDb }) => {
      if (!alive) return;
      setCustomQuestions(questions);
      setCloudSynced(syncedDb);
    });
    return () => {
      alive = false;
    };
  }, [classId]);

  const otherClasses = useMemo(
    () => classes.filter((c) => String(c.id) !== String(classId)),
    [classes, classId]
  );

  const currentGradePrefix = useMemo(() => extractGradePrefix(className), [className]);
  const sameGradeClasses = useMemo(() => {
    if (!currentGradePrefix) return [];
    return otherClasses.filter((c) => extractGradePrefix(c.name || '') === currentGradePrefix);
  }, [otherClasses, currentGradePrefix]);

  // Nén nhẹ ảnh tải lên từ máy tính (max 420px) để lưu nhanh trong localStorage & Supabase
  const handleUploadQuestionImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 420;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setQImageUrl(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(ev.target?.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCopyToAllSameGrade = async () => {
    if (customQuestions.length === 0) {
      setFormNotice('Lớp này chưa có câu hỏi riêng nào của Thầy để chép sang các lớp cùng khối.');
      return;
    }
    const { grade, targetClassNames, totalCopied, syncedClasses } =
      await copyTeacherQuestionsToSameGradeClasses(
        customQuestions,
        { id: classId, name: className },
        classes,
        supabase
      );
    if (targetClassNames.length === 0) {
      setFormNotice('Không tìm thấy lớp nào khác cùng khối.');
      return;
    }
    setFormNotice(
      `✅ Đã chép đồng loạt ${totalCopied} lượt câu hỏi sang ${targetClassNames.length} lớp Khối ${grade} (${targetClassNames.join(', ')})${
        syncedClasses > 0 ? ' • Đã đồng bộ Supabase' : ''
      }!`
    );
  };

  const allQuestions = useMemo(
    () => [...customQuestions, ...ENGLISH_QUESTION_BANK],
    [customQuestions]
  );

  const filteredQuestions = useMemo(() => {
    return allQuestions.filter((q) => {
      if (gradeFilter !== 'Tất cả' && q.grade !== gradeFilter) return false;
      if (skillFilter !== 'Tất cả' && q.skill !== skillFilter) return false;
      return true;
    });
  }, [allQuestions, gradeFilter, skillFilter]);

  const currentQuestion = activeQuestion || filteredQuestions[0] || allQuestions[0];
  const isFinished = raceState === 'FINISHED' || raceState === 'WINNER_REVEAL';

  const selectFreshQuestion = (q) => {
    setSelectedOption(null);
    setShowAnswer(false);
    setShowExplanation(false);
    onSelectQuestion?.(q);
  };

  const handleNextQuestion = () => {
    const pool = filteredQuestions.length > 0 ? filteredQuestions : allQuestions;
    const idx = pool.findIndex((q) => q.id === currentQuestion?.id);
    const next = pool[(idx + 1) % pool.length];
    selectFreshQuestion(next);
  };

  const handleSaveSingleQuestion = async (e) => {
    e.preventDefault();
    const trimmed = qText.trim();
    if (!trimmed) {
      setFormNotice('Thầy vui lòng nhập nội dung câu hỏi.');
      return;
    }
    const opts = [optA, optB, optC, optD].map((s) => s.trim()).filter(Boolean);
    const newQ = {
      id: `teacher-q-${Date.now()}`,
      grade: '⭐ Câu hỏi của Thầy',
      unit: className ? `Ôn tập lớp ${className}` : 'Ôn tập trên lớp',
      skill: qImageUrl.trim() ? 'Vocabulary' : 'Grammar',
      type: qImageUrl.trim()
        ? 'Picture Vocabulary'
        : opts.length >= 2
        ? 'Multiple Choice'
        : 'Short Answer',
      level: 'Câu hỏi của Thầy',
      question: trimmed,
      options: opts,
      correctIndex: opts.length > 0 ? Math.min(correctIdx, opts.length - 1) : 0,
      explanation: qExplain.trim(),
      imageUrl: qImageUrl.trim(),
      isTeacherCustom: true,
    };
    const nextList = [newQ, ...customQuestions];
    setCustomQuestions(nextList);
    const { syncedDb } = await saveTeacherQuestionsSynced([newQ], nextList, classId, supabase);
    if (syncedDb) setCloudSynced(true);
    setGradeFilter('⭐ Câu hỏi của Thầy');
    selectFreshQuestion(newQ);
    setQText('');
    setOptA('');
    setOptB('');
    setOptC('');
    setOptD('');
    setQExplain('');
    setQImageUrl('');
    setShowAddForm(false);
    setFormNotice('');
  };

  const handleSaveBulkQuestions = async () => {
    const parsed = parseQuickTeacherQuestions(bulkText);
    if (parsed.length === 0) {
      setFormNotice(
        'Chưa đọc được câu hỏi hợp lệ. Định dạng mỗi dòng: Câu hỏi | A | B | C | D | A'
      );
      return;
    }
    const withClass = parsed.map((q) => ({
      ...q,
      unit: className ? `Ôn tập lớp ${className}` : 'Ôn tập trên lớp',
    }));
    const nextList = [...withClass, ...customQuestions];
    setCustomQuestions(nextList);
    const { syncedDb } = await saveTeacherQuestionsSynced(withClass, nextList, classId, supabase);
    if (syncedDb) setCloudSynced(true);
    setGradeFilter('⭐ Câu hỏi của Thầy');
    selectFreshQuestion(withClass[0]);
    setBulkText('');
    setShowAddForm(false);
    setFormNotice('');
  };

  const handleDeleteCustomQuestion = async (id) => {
    const nextList = customQuestions.filter((q) => q.id !== id);
    setCustomQuestions(nextList);
    await deleteTeacherQuestionSynced(id, nextList, classId, supabase);
    const fallback = nextList[0] || ENGLISH_QUESTION_BANK[0];
    selectFreshQuestion(fallback);
  };

  const handleExportQuestions = (fmt) => {
    if (customQuestions.length === 0) {
      setFormNotice('Lớp này chưa có câu hỏi riêng nào của Thầy để xuất file.');
      return;
    }
    const content = buildTeacherQuestionsExport(customQuestions, fmt);
    const mime = fmt === 'json' ? 'application/json;charset=utf-8;' : 'text/plain;charset=utf-8;';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bo-cau-hoi-noel-${(className || 'lop').replace(/\s+/g, '-')}.${fmt}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setFormNotice(`✅ Đã xuất ${customQuestions.length} câu hỏi ra file .${fmt}!`);
  };

  const handleImportQuestionsFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const imported = parseImportedTeacherQuestionsFile(String(ev.target?.result || ''));
      if (imported.length === 0) {
        setFormNotice('File chưa có câu hỏi hợp lệ (.json hoặc .txt phân tách bằng dấu |).');
        return;
      }
      const withClass = imported.map((q) => ({
        ...q,
        unit: className ? `Ôn tập lớp ${className}` : q.unit,
      }));
      const nextList = [...withClass, ...customQuestions];
      setCustomQuestions(nextList);
      const { syncedDb } = await saveTeacherQuestionsSynced(withClass, nextList, classId, supabase);
      if (syncedDb) setCloudSynced(true);
      setGradeFilter('⭐ Câu hỏi của Thầy');
      selectFreshQuestion(withClass[0]);
      setFormNotice(`✅ Đã nhập ${withClass.length} câu hỏi từ file "${file.name}"!`);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleCopyToOtherClass = async () => {
    if (!copyTargetClassId || customQuestions.length === 0) {
      setFormNotice('Thầy vui lòng chọn lớp đích cần chia sẻ bộ câu hỏi.');
      return;
    }
    const targetObj = otherClasses.find((c) => String(c.id) === String(copyTargetClassId));
    const { copiedCount, syncedDb } = await copyTeacherQuestionsToClass(
      customQuestions,
      copyTargetClassId,
      targetObj?.name || '',
      supabase
    );
    if (copiedCount === 0) {
      setFormNotice(`Lớp ${targetObj?.name || ''} đã có sẵn toàn bộ các câu hỏi này.`);
    } else {
      setFormNotice(
        `✅ Đã chép ${copiedCount} câu hỏi sang Lớp ${targetObj?.name || ''}${
          syncedDb ? ' (đã đồng bộ Supabase)' : ''
        }!`
      );
    }
  };

  const handlePlayEnglishAudio = () => {
    const text = currentQuestion?.question || currentQuestion?.prompt;
    if (!text || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      christmasAudio.duckMusic(2600);
      const utter = new SpeechSynthesisUtterance(text.replace(/___+/g, 'blank'));
      utter.lang = 'en-GB';
      utter.rate = 0.94;
      utter.volume = Math.min(1, Math.max(0, prefs.voiceVolume ?? 0.85));
      window.speechSynthesis.speak(utter);
    } catch (e) {}
  };

  const handleCheckAnswer = () => {
    setShowAnswer(true);
    if (selectedOption !== null && currentQuestion?.options?.length > 0) {
      if (selectedOption === currentQuestion.correctIndex) {
        christmasAudio.playCorrect();
      } else {
        christmasAudio.playWrong();
      }
    }
  };

  const winnerNames = winners.map((w) => w.full_name || w.shortName).join(', ');

  return (
    <div className="w-full bg-[#12355B]/95 backdrop-blur-md border-b-2 border-amber-300/60 text-white px-4 py-2.5 shadow-xl">
      <div className="max-w-6xl mx-auto flex flex-col gap-2">
        {/* Hàng 1: Bộ lọc + Nút Thêm nhanh câu hỏi của Thầy */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#D62839] text-white text-xs font-black">
              <BookOpen className="w-3.5 h-3.5" />
              ENGLISH QUESTION
            </span>
            <select
              value={gradeFilter}
              onChange={(e) => {
                const nextGrade = e.target.value;
                setGradeFilter(nextGrade);
                const nextPool = allQuestions.filter(
                  (q) =>
                    (nextGrade === 'Tất cả' || q.grade === nextGrade) &&
                    (skillFilter === 'Tất cả' || q.skill === skillFilter)
                );
                if (nextPool[0]) selectFreshQuestion(nextPool[0]);
              }}
              className="px-2 py-1 rounded-lg bg-slate-900/80 border border-white/20 text-xs font-bold text-amber-200 focus:outline-none"
            >
              {ENGLISH_GRADES.map((g) => (
                <option key={g} value={g}>
                  {g === 'Tất cả'
                    ? 'Tất cả bộ đề'
                    : g === '⭐ Câu hỏi của Thầy'
                    ? `⭐ Câu hỏi của Thầy (${customQuestions.length})`
                    : g}
                </option>
              ))}
            </select>
            <select
              value={skillFilter}
              onChange={(e) => {
                const nextSkill = e.target.value;
                setSkillFilter(nextSkill);
                const nextPool = allQuestions.filter(
                  (q) =>
                    (gradeFilter === 'Tất cả' || q.grade === gradeFilter) &&
                    (nextSkill === 'Tất cả' || q.skill === nextSkill)
                );
                if (nextPool[0]) selectFreshQuestion(nextPool[0]);
              }}
              className="px-2 py-1 rounded-lg bg-slate-900/80 border border-white/20 text-xs font-bold text-sky-200 focus:outline-none"
            >
              {ENGLISH_SKILLS.map((s) => (
                <option key={s} value={s}>
                  {s === 'Tất cả' ? 'Tất cả kỹ năng' : s}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setShowAddForm((v) => !v);
                setFormNotice('');
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black transition ${
                showAddForm
                  ? 'bg-amber-300 text-slate-950'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
              title="Thêm hoặc dán nhanh câu hỏi ôn tập của Thầy (tự lưu riêng theo lớp)"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Thêm nhanh câu hỏi của Thầy
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {isFinished && winnerNames && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-black shadow-md animate-pulse">
                <Sparkles className="w-3.5 h-3.5" />
                Mời trả lời: {winnerNames}
              </span>
            )}
            <button
              type="button"
              onClick={handlePlayEnglishAudio}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600/80 hover:bg-sky-500 text-white text-xs font-bold"
              title="Đọc câu hỏi bằng giọng Anh-Anh trên thiết bị"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Nghe
            </button>
            <button
              type="button"
              onClick={handleNextQuestion}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
            >
              Đổi câu
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Form Thêm nhanh câu hỏi của Thầy (Lưu theo lớp) */}
        {showAddForm && (
          <div className="p-3 rounded-2xl bg-slate-950/90 border-2 border-amber-300/60 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-black text-amber-300">
                  ✍️ Bộ câu hỏi {className ? `Lớp ${className}` : 'lớp hiện tại'} ({customQuestions.length})
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    cloudSynced
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                      : 'bg-white/10 text-slate-300'
                  }`}
                  title={
                    cloudSynced
                      ? 'Đã đồng bộ 2 chiều với Supabase (soạn ở nhà, mở tại lớp có ngay)'
                      : 'Đang lưu cục bộ trên máy này (chạy SQL migration 003 để đồng bộ đa máy)'
                  }
                >
                  {cloudSynced ? <Cloud className="w-3 h-3" /> : <HardDrive className="w-3 h-3" />}
                  {cloudSynced ? 'Cloud DB' : 'Lưu cục bộ'}
                </span>
                <button
                  type="button"
                  onClick={() => setAddMode('single')}
                  className={`px-2 py-1 rounded-lg font-bold ${
                    addMode === 'single' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'
                  }`}
                >
                  Nhập 1 câu
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode('bulk')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold ${
                    addMode === 'bulk' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'
                  }`}
                >
                  <ClipboardPaste className="w-3 h-3" />
                  Dán Word/Excel
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-slate-300 hover:text-white font-bold"
              >
                ✕ Đóng
              </button>
            </div>

            {/* Thanh Xuất / Nhập file (.json / .txt) & Chép sang lớp cùng khối */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10 text-[11px]">
              <button
                type="button"
                onClick={() => handleExportQuestions('json')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-600/70 hover:bg-sky-500 text-white font-bold"
              >
                <Download className="w-3 h-3" /> Xuất .json
              </button>
              <button
                type="button"
                onClick={() => handleExportQuestions('txt')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-600/70 hover:bg-indigo-500 text-white font-bold"
              >
                <Download className="w-3 h-3" /> Xuất .txt
              </button>
              <button
                type="button"
                onClick={() => importFileRef.current?.click()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-teal-600/70 hover:bg-teal-500 text-white font-bold"
              >
                <Upload className="w-3 h-3" /> Nhập .json / .txt
              </button>
              <input
                ref={importFileRef}
                type="file"
                accept=".json,.txt"
                onChange={handleImportQuestionsFile}
                className="hidden"
              />

              {otherClasses.length > 0 && (
                <div className="ml-auto flex flex-wrap items-center gap-1.5">
                  {sameGradeClasses.length > 0 && (
                    <button
                      type="button"
                      onClick={handleCopyToAllSameGrade}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black"
                      title={`Chép đồng loạt sang: ${sameGradeClasses.map((c) => c.name).join(', ')}`}
                    >
                      <Layers className="w-3 h-3" />
                      Chép cả Khối {currentGradePrefix} ({sameGradeClasses.length} lớp)
                    </button>
                  )}
                  <select
                    value={copyTargetClassId}
                    onChange={(e) => setCopyTargetClassId(e.target.value)}
                    className="px-2 py-1 rounded-lg bg-slate-900 border border-white/20 text-[11px] text-amber-200 font-bold"
                  >
                    <option value="">-- Hoặc chọn 1 lớp --</option>
                    {otherClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        Lớp {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleCopyToOtherClass}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black"
                  >
                    <Copy className="w-3 h-3" /> Chép lớp này
                  </button>
                </div>
              )}
            </div>

            {formNotice && (
              <div className="px-3 py-1.5 rounded-lg bg-rose-500/25 border border-rose-400/50 text-rose-200 font-semibold">
                ⚠️ {formNotice}
              </div>
            )}

            {addMode === 'single' ? (
              <form onSubmit={handleSaveSingleQuestion} className="space-y-2">
                <input
                  type="text"
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  placeholder="Nhập câu hỏi Tiếng Anh (VD: She usually ______ to school by bike.)..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/20 text-white focus:outline-none focus:border-amber-300"
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: 'A', val: optA, set: setOptA },
                    { label: 'B', val: optB, set: setOptB },
                    { label: 'C', val: optC, set: setOptC },
                    { label: 'D', val: optD, set: setOptD },
                  ].map((item, i) => (
                    <div key={item.label} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCorrectIdx(i)}
                        className={`w-7 h-7 shrink-0 rounded-lg font-black ${
                          correctIdx === i
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/10 text-slate-200'
                        }`}
                        title={`Chọn ${item.label} là đáp án đúng`}
                      >
                        {item.label}
                      </button>
                      <input
                        type="text"
                        value={item.val}
                        onChange={(e) => item.set(e.target.value)}
                        placeholder={`Đáp án ${item.label}`}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={qImageUrl}
                    onChange={(e) => setQImageUrl(e.target.value)}
                    placeholder="Link ảnh minh họa (Picture Vocabulary) hoặc bấm tải ảnh..."
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                  />
                  <button
                    type="button"
                    onClick={() => imgFileRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600/80 hover:bg-sky-500 text-white font-bold"
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> Tải ảnh từ máy
                  </button>
                  <input
                    ref={imgFileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadQuestionImage}
                    className="hidden"
                  />
                  {qImageUrl && (
                    <img
                      src={qImageUrl}
                      alt="Xem trước"
                      className="h-9 w-12 rounded-lg object-cover border border-amber-300"
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={qExplain}
                    onChange={(e) => setQExplain(e.target.value)}
                    placeholder="Giải thích / dịch nghĩa nhanh (không bắt buộc)..."
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black"
                  >
                    💾 Lưu & Dùng ngay
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-2">
                <textarea
                  rows={3}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={
                    'Mỗi câu 1 dòng theo mẫu (phân tách bằng dấu | hoặc Tab từ Excel):\nShe ___ to school every day. | go | goes | going | went | B | Chủ ngữ ngôi thứ 3 số ít'
                  }
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-white/20 text-white font-mono text-[11px]"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveBulkQuestions}
                    className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black"
                  >
                    📥 Nạp hàng loạt vào lớp
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Hàng 2: Nội dung câu hỏi + Phương án */}
        {currentQuestion && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
            <div className="lg:col-span-6 bg-slate-950/55 border border-white/15 rounded-xl p-2.5">
              <div className="flex items-start justify-between gap-2.5">
                {currentQuestion.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setZoomImageUrl(currentQuestion.imageUrl)}
                    className="shrink-0 group relative rounded-xl overflow-hidden border-2 border-amber-300/70 bg-white/10"
                    title="Bấm để phóng to ảnh minh họa"
                  >
                    <img
                      src={currentQuestion.imageUrl}
                      alt="Picture Vocabulary"
                      className="w-20 h-16 sm:w-24 sm:h-18 object-cover group-hover:scale-105 transition"
                    />
                  </button>
                )}
                <div className="flex-1 text-sm sm:text-base font-extrabold text-white leading-snug">
                  {currentQuestion.question || currentQuestion.prompt}
                </div>
                {currentQuestion.isTeacherCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomQuestion(currentQuestion.id)}
                    className="p-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 text-rose-200 shrink-0"
                    title="Xóa câu hỏi tự thêm này"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {showAnswer && currentQuestion.vocabulary?.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-sky-200">
                  {currentQuestion.vocabulary.map((v, i) => (
                    <span key={i} className="px-2 py-0.5 rounded bg-sky-500/20">
                      <b>{v.word}</b> {v.ipa && <span className="font-mono">{v.ipa}</span>}: {v.meaning}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6">
              {currentQuestion.options && currentQuestion.options.length > 0 ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {currentQuestion.options.map((opt, idx) => {
                    const letter = ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
                    const isPicked = selectedOption === idx;
                    const isCorrectOpt = idx === currentQuestion.correctIndex;
                    let cls = 'bg-white/10 border-white/20 text-white hover:bg-white/20';
                    if (showAnswer) {
                      if (isCorrectOpt) {
                        cls = 'bg-emerald-500/90 border-emerald-200 text-white shadow-md';
                      } else if (isPicked && !isCorrectOpt) {
                        cls = 'bg-rose-600/90 border-rose-200 text-white';
                      }
                    } else if (isPicked) {
                      cls = 'bg-amber-400 border-amber-200 text-slate-950 shadow-md';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedOption(idx)}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-left text-xs sm:text-sm font-bold transition ${cls}`}
                      >
                        <span className="w-5 h-5 shrink-0 rounded-full bg-black/25 flex items-center justify-center text-[11px] font-black">
                          {letter}
                        </span>
                        <span className="truncate">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="p-2.5 rounded-xl bg-white/10 border border-white/20 text-xs text-amber-100">
                  Câu hỏi trả lời trực tiếp — Học sinh trình bày trên lớp, Giáo viên chấm điểm bên dưới.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Hàng 3: Thanh điều khiển chấm điểm */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCheckAnswer}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black"
            >
              <Eye className="w-3.5 h-3.5" />
              {showAnswer ? 'Đã mở đáp án' : 'Kiểm tra đáp án'}
            </button>
            <button
              type="button"
              onClick={() => setShowExplanation((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
            >
              {showExplanation ? 'Ẩn lời giải' : 'Xem lời giải'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {answerStatus ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/25 border border-emerald-300/60 text-emerald-200 text-xs font-black">
                <Award className="w-3.5 h-3.5" />
                Đã ghi nhận:{' '}
                {answerStatus === 'correct'
                  ? `ĐÚNG (+${prefs.correctPoints ?? 10}đ)`
                  : answerStatus === 'wrong'
                  ? `CHƯA ĐÚNG (+${prefs.wrongPoints ?? 0}đ)`
                  : `BỎ QUA (+${prefs.skipPoints ?? 0}đ)`}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!isFinished}
                  onClick={() => {
                    christmasAudio.playCorrect();
                    onGradeAnswer?.('correct', prefs.correctPoints ?? 10);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-black"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Đúng (+{prefs.correctPoints ?? 10}đ)
                </button>
                <button
                  type="button"
                  disabled={!isFinished}
                  onClick={() => {
                    christmasAudio.playWrong();
                    onGradeAnswer?.('wrong', prefs.wrongPoints ?? 0);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white text-xs font-black"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Sai
                </button>
                <button
                  type="button"
                  disabled={!isFinished}
                  onClick={() => onGradeAnswer?.('skipped', prefs.skipPoints ?? 0)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-700 hover:bg-slate-600 disabled:opacity-45 text-white text-xs font-bold"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Bỏ qua
                </button>
              </>
            )}
          </div>
        </div>

        {showExplanation && currentQuestion && (
          <div className="p-2.5 rounded-xl bg-slate-950/80 border border-amber-300/40 text-xs space-y-1 text-slate-100">
            {currentQuestion.grammarPoint && (
              <div>
                <span className="text-amber-300 font-black">📘 Điểm ngữ pháp:</span>{' '}
                {currentQuestion.grammarPoint}
              </div>
            )}
            {currentQuestion.formula && (
              <div>
                <span className="text-sky-300 font-black">📐 Công thức:</span>{' '}
                <span className="font-mono">{currentQuestion.formula}</span>
              </div>
            )}
            {currentQuestion.explanation && (
              <div>
                <span className="text-emerald-300 font-black">💡 Giải thích:</span>{' '}
                {currentQuestion.explanation}
              </div>
            )}
            {currentQuestion.translation && (
              <div>
                <span className="text-rose-200 font-black">🇻🇳 Dịch nghĩa:</span>{' '}
                {currentQuestion.translation}
              </div>
            )}
            {!currentQuestion.grammarPoint &&
              !currentQuestion.formula &&
              !currentQuestion.explanation &&
              !currentQuestion.translation && (
                <div className="text-slate-300">Câu hỏi này chưa có ghi chú lời giải kèm theo.</div>
              )}
          </div>
        )}
        {zoomImageUrl && (
          <div
            onClick={() => setZoomImageUrl('')}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-950/85 backdrop-blur-sm cursor-pointer"
          >
            <img
              src={zoomImageUrl}
              alt="Phóng to hình ảnh câu hỏi"
              className="max-w-full max-h-[85vh] rounded-2xl border-2 border-amber-300 shadow-2xl"
            />
          </div>
        )}
      </div>
    </div>
  );
}
