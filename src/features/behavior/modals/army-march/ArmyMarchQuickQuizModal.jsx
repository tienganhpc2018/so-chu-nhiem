import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  X,
  Clock,
  CheckCircle2,
  AlertCircle,
  Award,
  ArrowRight,
  PlusCircle,
  Trash2,
  BookOpen,
  Sparkles,
  Flag,
} from 'lucide-react';
import {
  DEFAULT_MARCH_QUESTIONS,
  QUIZ_CATEGORIES,
  loadCustomMarchQuestions,
  saveCustomMarchQuestions,
} from './marchQuizData';
import { resolveStudentFullName } from './armyMarchConfig';
import { marchAudio } from './marchAudioEngine';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export default function ArmyMarchQuickQuizModal({
  isOpen,
  onClose,
  selectionMode = 'last_1',
  winningTeam = null,
  targetStudents = [],
  onAwardSingle,
  onAwardTeam,
  onVerifiedMelonReward,
}) {
  const [activeTab, setActiveTab] = useState('play'); // 'play' | 'manage'
  const [category, setCategory] = useState('all');
  const [customQuestions, setCustomQuestions] = useState(() => loadCustomMarchQuestions());
  const [usedIds, setUsedIds] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState(null);

  const [selectedIdx, setSelectedIdx] = useState(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [timeLeft, setTimeLeft] = useState(15);
  const [rewardedPts, setRewardedPts] = useState(0);

  // Form soạn câu hỏi bài cũ
  const [draftQ, setDraftQ] = useState('');
  const [draftOpts, setDraftOpts] = useState(['', '', '', '']);
  const [draftCorrect, setDraftCorrect] = useState(0);
  const [draftExplain, setDraftExplain] = useState('');
  const [formError, setFormError] = useState('');

  const isTeamMode = selectionMode === 'team_4' && Boolean(winningTeam);

  const allQuestions = useMemo(() => {
    const combined = [...customQuestions, ...DEFAULT_MARCH_QUESTIONS];
    if (category === 'all') return combined;
    return combined.filter((q) => q.category === category);
  }, [customQuestions, category]);

  const pickNextQuestion = (pool, prevUsed) => {
    if (!pool || pool.length === 0) return null;
    const unused = pool.filter((q) => !prevUsed.includes(q.id));
    const source = unused.length > 0 ? unused : pool;
    const chosen = source[Math.floor(Math.random() * source.length)];
    return chosen;
  };

  // Chọn câu hỏi ngẫu nhiên khi mở hoặc đổi danh mục
  useEffect(() => {
    if (!isOpen) return;
    const next = pickNextQuestion(allQuestions, usedIds);
    setCurrentQuestion(next);
    setSelectedIdx(null);
    setIsAnswered(false);
    setTimeLeft(15);
    setRewardedPts(0);
    setActiveTab('play');
  }, [isOpen, category]);

  // Đồng hồ đếm ngược 15 giây
  useEffect(() => {
    if (!isOpen || activeTab !== 'play' || !timerEnabled || isAnswered || !currentQuestion) {
      return undefined;
    }
    const id = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setIsAnswered(true);
          marchAudio.playSandalSnap();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isOpen, activeTab, timerEnabled, isAnswered, currentQuestion]);

  if (!isOpen) return null;

  const isCorrect = isAnswered && selectedIdx === currentQuestion?.correctIndex;

  const handleChooseOption = (idx) => {
    if (isAnswered || !currentQuestion) return;
    setSelectedIdx(idx);
    setIsAnswered(true);
    setUsedIds((prev) =>
      prev.includes(currentQuestion.id) ? prev : [...prev, currentQuestion.id]
    );

    if (idx === currentQuestion.correctIndex) {
      marchAudio.playApplauseAndVictory();
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.62 },
      });
    } else {
      marchAudio.playSandalSnap();
    }
  };

  const handleNextQuestion = () => {
    const nextUsed =
      currentQuestion && !usedIds.includes(currentQuestion.id)
        ? [...usedIds, currentQuestion.id]
        : usedIds;
    const next = pickNextQuestion(allQuestions, nextUsed);
    setUsedIds(nextUsed.length >= allQuestions.length ? [] : nextUsed);
    setCurrentQuestion(next);
    setSelectedIdx(null);
    setIsAnswered(false);
    setTimeLeft(15);
    setRewardedPts(0);
  };

  const handleClaimReward = (pts) => {
    if (rewardedPts > 0) return;
    setRewardedPts(pts);
    marchAudio.playDialoguePop();
    if (isTeamMode) {
      onAwardTeam?.(targetStudents, pts, winningTeam);
    } else {
      targetStudents.forEach((st) => onAwardSingle?.(st, pts));
    }
    // Chỉ thưởng giọt nước Vườn Dưa khi học sinh TRẢ LỜI ĐÚNG đã xác minh (KHÔNG thưởng lúc gọi tên)
    if (isCorrect && currentQuestion) {
      const outcomeType = pts >= 5 ? 'excellent_task' : pts >= 3 ? 'hard_question' : 'correct';
      onVerifiedMelonReward?.({
        students: targetStudents,
        questionId: currentQuestion.id,
        outcomeType,
      });
    }
  };

  const handleAddCustomQuestion = (e) => {
    e.preventDefault();
    const cleanedQ = draftQ.trim();
    const cleanedOpts = draftOpts.map((o) => o.trim());
    if (!cleanedQ || cleanedOpts.some((o) => !o)) {
      setFormError('Vui lòng nhập đầy đủ câu hỏi và cả 4 đáp án A, B, C, D.');
      return;
    }
    const newItem = {
      id: `custom-q-${Date.now()}`,
      category: 'custom',
      question: cleanedQ,
      options: cleanedOpts,
      correctIndex: Number(draftCorrect) || 0,
      explanation: draftExplain.trim() || 'Câu hỏi bài cũ do Thầy soạn.',
    };
    const nextList = [newItem, ...customQuestions];
    setCustomQuestions(nextList);
    saveCustomMarchQuestions(nextList);
    setDraftQ('');
    setDraftOpts(['', '', '', '']);
    setDraftCorrect(0);
    setDraftExplain('');
    setFormError('');
    setCategory('custom');
    setCurrentQuestion(newItem);
    setActiveTab('play');
  };

  const handleDeleteCustomQuestion = (qid) => {
    const nextList = customQuestions.filter((q) => q.id !== qid);
    setCustomQuestions(nextList);
    saveCustomMarchQuestions(nextList);
  };

  const targetSummary = isTeamMode
    ? `${winningTeam.name} (${winningTeam.flagLabel} • ${targetStudents.length} HS)`
    : targetStudents.map((s) => resolveStudentFullName(s)).join(', ') || 'Chiến sĩ';

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-5 animate-fade-in">
      <div className="relative w-full max-w-2xl max-h-[92%] flex flex-col rounded-3xl bg-white shadow-2xl border-[3px] border-amber-400 overflow-hidden text-slate-800">
        {/* Header */}
        <div
          className="px-5 py-3.5 text-white flex items-center justify-between gap-2"
          style={{
            background: isTeamMode
              ? `linear-gradient(135deg, ${winningTeam.darkColor}, ${winningTeam.color})`
              : 'linear-gradient(135deg, #065F46, #047857)',
          }}
        >
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              {isTeamMode ? <Flag className="w-5 h-5 text-amber-200" /> : <BookOpen className="w-5 h-5 text-amber-200" />}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-200">
                CÂU HỎI TRẮC NGHIỆM TRÊN ĐỈNH NÚI
              </div>
              <h3 className="text-sm sm:text-base font-black truncate">{targetSummary}</h3>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab((t) => (t === 'play' ? 'manage' : 'play'))}
              className="px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-[11px] font-black transition cursor-pointer flex items-center space-x-1"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{activeTab === 'play' ? `Soạn câu hỏi (${customQuestions.length})` : 'Quay lại trả lời'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Đóng câu hỏi, ở lại đỉnh núi"
              className="w-8 h-8 rounded-full bg-white/20 hover:bg-rose-600 text-white flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {activeTab === 'play' ? (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
            {/* Thanh chọn chủ đề & Đồng hồ */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {QUIZ_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-black border transition cursor-pointer ${
                      category === cat.id
                        ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:border-emerald-400'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setTimerEnabled((v) => !v)}
                className={`px-3 py-1 rounded-full text-xs font-black flex items-center space-x-1.5 border cursor-pointer ${
                  !timerEnabled
                    ? 'bg-slate-100 text-slate-500 border-slate-300'
                    : timeLeft <= 5
                    ? 'bg-rose-100 text-rose-700 border-rose-400 animate-pulse'
                    : 'bg-amber-100 text-amber-900 border-amber-300'
                }`}
                title="Bấm để bật/tắt đếm ngược 15 giây"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{timerEnabled ? `${timeLeft}s` : 'Tắt giờ'}</span>
              </button>
            </div>

            {/* Khung câu hỏi */}
            {!currentQuestion ? (
              <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
                <p className="text-sm font-bold text-slate-600">
                  Chưa có câu hỏi nào trong mục này. Thầy hãy bấm <b>Soạn câu hỏi</b> hoặc chọn mục <b>Tất cả</b>!
                </p>
              </div>
            ) : (
              <>
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-50 via-white to-emerald-50 border-2 border-emerald-200 shadow-sm">
                  <div className="text-base sm:text-lg font-black text-slate-900 leading-snug">
                    {currentQuestion.question}
                  </div>
                </div>

                {/* 4 đáp án A, B, C, D */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentQuestion.options.map((opt, idx) => {
                    const isPicked = selectedIdx === idx;
                    const isRightOpt = idx === currentQuestion.correctIndex;
                    let btnStyle =
                      'bg-white hover:bg-emerald-50 border-slate-200 hover:border-emerald-400 text-slate-800';
                    if (isAnswered) {
                      if (isRightOpt) {
                        btnStyle =
                          'bg-emerald-100 border-emerald-600 text-emerald-950 ring-2 ring-emerald-400';
                      } else if (isPicked && !isRightOpt) {
                        btnStyle = 'bg-rose-100 border-rose-500 text-rose-900';
                      } else {
                        btnStyle = 'bg-slate-50 border-slate-200 text-slate-400 opacity-75';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleChooseOption(idx)}
                        className={`p-3 rounded-2xl border-2 text-left transition flex items-center space-x-3 font-bold text-sm ${
                          isAnswered ? 'cursor-default' : 'cursor-pointer active:scale-95'
                        } ${btnStyle}`}
                      >
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                            isAnswered && isRightOpt
                              ? 'bg-emerald-600 text-white'
                              : isAnswered && isPicked
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-900 text-white'
                          }`}
                        >
                          {OPTION_LETTERS[idx]}
                        </span>
                        <span className="flex-1 leading-snug">{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Kết quả + Giải thích + Nút Cộng điểm thi đua */}
                {isAnswered && (
                  <div
                    className={`p-3.5 rounded-2xl border-2 space-y-2.5 animate-fade-in ${
                      isCorrect
                        ? 'bg-emerald-50 border-emerald-400'
                        : 'bg-rose-50 border-rose-300'
                    }`}
                  >
                    <div className="flex items-start space-x-2">
                      {isCorrect ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <div className="text-xs sm:text-sm">
                        <div className={`font-black ${isCorrect ? 'text-emerald-900' : 'text-rose-900'}`}>
                          {isCorrect
                            ? '🎉 CHÍNH XÁC XUẤT SẮC!'
                            : timeLeft === 0 && selectedIdx === null
                            ? '⏰ Hết giờ! Đáp án đúng là ' + OPTION_LETTERS[currentQuestion.correctIndex]
                            : '😅 Chưa chính xác! Đáp án đúng là ' + OPTION_LETTERS[currentQuestion.correctIndex]}
                        </div>
                        {currentQuestion.explanation && (
                          <p className="text-slate-700 font-semibold mt-0.5">
                            {currentQuestion.explanation}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Nút cộng điểm thưởng trực tiếp vào Sổ Nề Nếp */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/10">
                      {rewardedPts > 0 ? (
                        <span className="text-xs font-black text-emerald-700 flex items-center space-x-1.5">
                          <Sparkles className="w-4 h-4 text-amber-500" />
                          <span>
                            Đã cộng +{rewardedPts} Sao thi đua cho{' '}
                            {isTeamMode ? `cả ${winningTeam.name} (${targetStudents.length} HS)` : 'học sinh'}!
                          </span>
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleClaimReward(1)}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center space-x-1 shadow-sm cursor-pointer"
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>
                              {isTeamMode ? `+1 Sao Cả ${winningTeam.name}` : '+1 Sao thưởng'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleClaimReward(2)}
                            className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center space-x-1 shadow-sm cursor-pointer"
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>
                              {isTeamMode ? `+2 Sao Cả ${winningTeam.name}` : '+2 Xuất sắc'}
                            </span>
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center space-x-1 cursor-pointer"
                      >
                        <span>Câu tiếp theo</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          /* TAB SOẠN CÂU HỎI BÀI CŨ CỦA THẦY */
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
            <form onSubmit={handleAddCustomQuestion} className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
              <div className="font-black text-emerald-950 text-sm">
                ✏️ Thêm câu hỏi bài cũ mới (lưu tự động trên máy Thầy)
              </div>
              <textarea
                rows={2}
                value={draftQ}
                onChange={(e) => {
                  setDraftQ(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Nhập nội dung câu hỏi Tiếng Anh hoặc bài cũ..."
                className="w-full p-2.5 rounded-xl border border-slate-300 font-bold text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {OPTION_LETTERS.map((letter, idx) => (
                  <div key={letter} className="flex items-center space-x-1.5">
                    <input
                      type="radio"
                      name="draftCorrect"
                      checked={draftCorrect === idx}
                      onChange={() => setDraftCorrect(idx)}
                      className="accent-emerald-600 cursor-pointer"
                      title={`Chọn ${letter} là đáp án đúng`}
                    />
                    <span className="font-black text-slate-700 w-4">{letter}.</span>
                    <input
                      type="text"
                      value={draftOpts[idx]}
                      onChange={(e) => {
                        const next = [...draftOpts];
                        next[idx] = e.target.value;
                        setDraftOpts(next);
                        if (formError) setFormError('');
                      }}
                      placeholder={`Đáp án ${letter}`}
                      className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 font-semibold"
                    />
                  </div>
                ))}
              </div>
              <input
                type="text"
                value={draftExplain}
                onChange={(e) => setDraftExplain(e.target.value)}
                placeholder="Giải thích ngắn gọn (không bắt buộc)..."
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-medium"
              />
              {formError && <p className="text-rose-600 font-bold">{formError}</p>}
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs cursor-pointer"
              >
                + Lưu & Mở câu hỏi ngay
              </button>
            </form>

            <div className="space-y-1.5">
              <div className="font-black text-slate-700">
                Danh sách câu hỏi Thầy đã soạn ({customQuestions.length}):
              </div>
              {customQuestions.length === 0 ? (
                <p className="text-slate-500 italic">Chưa có câu hỏi tự soạn nào.</p>
              ) : (
                customQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">{q.question}</div>
                      <div className="text-[11px] text-emerald-700 font-bold">
                        Đáp án đúng: {OPTION_LETTERS[q.correctIndex]}. {q.options[q.correctIndex]}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomQuestion(q.id)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 cursor-pointer shrink-0"
                      title="Xóa câu hỏi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
