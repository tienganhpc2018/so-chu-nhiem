import React, { useMemo, useState } from 'react';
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
} from 'lucide-react';
import {
  ENGLISH_QUESTION_BANK,
  ENGLISH_GRADES,
  ENGLISH_SKILLS,
} from '../config/englishQuestionBank';
import { christmasAudio } from '../systems/christmasAudioManager';

/**
 * Bảng câu hỏi Tiếng Anh THCS (English 6–9 Global Success) cho Mode 02: Countdown & Answer
 * - Chiếm vùng trên (~36–42% chiều cao màn hình) để học sinh suy nghĩ đồng thời với cuộc đua
 * - KHÔNG BAO GIỜ tự hiện đáp án khi đồng hồ về 0 — chỉ hiện khi Giáo viên bấm xác nhận!
 * - Chỉ hiển thị ngữ pháp / công thức / IPA / dịch nghĩa khi câu hỏi có dữ liệu thật.
 */
export default function ChristmasQuestionPanel({
  activeQuestion,
  onSelectQuestion,
  raceState = 'READY',
  winners = [],
  prefs = {},
  answerStatus = null, // null | 'correct' | 'wrong' | 'skipped'
  onGradeAnswer,
}) {
  const [gradeFilter, setGradeFilter] = useState('Tất cả');
  const [skillFilter, setSkillFilter] = useState('Tất cả');
  const [selectedOption, setSelectedOption] = useState(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  const filteredQuestions = useMemo(() => {
    return ENGLISH_QUESTION_BANK.filter((q) => {
      if (gradeFilter !== 'Tất cả' && q.grade !== gradeFilter) return false;
      if (skillFilter !== 'Tất cả' && q.skill !== skillFilter) return false;
      return true;
    });
  }, [gradeFilter, skillFilter]);

  const currentQuestion = activeQuestion || filteredQuestions[0] || ENGLISH_QUESTION_BANK[0];
  const isFinished = raceState === 'FINISHED' || raceState === 'WINNER_REVEAL';

  const handleNextQuestion = () => {
    const pool = filteredQuestions.length > 0 ? filteredQuestions : ENGLISH_QUESTION_BANK;
    const idx = pool.findIndex((q) => q.id === currentQuestion?.id);
    const next = pool[(idx + 1) % pool.length];
    setSelectedOption(null);
    setShowAnswer(false);
    setShowExplanation(false);
    onSelectQuestion?.(next);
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
    <div className="w-full bg-[#12355B]/95 backdrop-blur-md border-b-2 border-amber-300/60 text-white px-4 py-3 shadow-xl">
      <div className="max-w-6xl mx-auto flex flex-col gap-2.5">
        {/* Hàng 1: Bộ lọc nhanh + thông tin Unit + tên học sinh được gọi khi kết thúc */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#D62839] text-white text-xs font-black">
              <BookOpen className="w-3.5 h-3.5" />
              ENGLISH QUESTION
            </span>
            <select
              value={gradeFilter}
              onChange={(e) => {
                const nextGrade = e.target.value;
                setGradeFilter(nextGrade);
                const nextPool = ENGLISH_QUESTION_BANK.filter(
                  (q) =>
                    (nextGrade === 'Tất cả' || q.grade === nextGrade) &&
                    (skillFilter === 'Tất cả' || q.skill === skillFilter)
                );
                if (nextPool[0]) {
                  setSelectedOption(null);
                  setShowAnswer(false);
                  setShowExplanation(false);
                  onSelectQuestion?.(nextPool[0]);
                }
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-white/20 text-xs font-bold text-amber-200 focus:outline-none"
            >
              {ENGLISH_GRADES.map((g) => (
                <option key={g} value={g}>
                  {g === 'Tất cả' ? 'Tất cả lớp 6–9' : g}
                </option>
              ))}
            </select>
            <select
              value={skillFilter}
              onChange={(e) => {
                const nextSkill = e.target.value;
                setSkillFilter(nextSkill);
                const nextPool = ENGLISH_QUESTION_BANK.filter(
                  (q) =>
                    (gradeFilter === 'Tất cả' || q.grade === gradeFilter) &&
                    (nextSkill === 'Tất cả' || q.skill === nextSkill)
                );
                if (nextPool[0]) {
                  setSelectedOption(null);
                  setShowAnswer(false);
                  setShowExplanation(false);
                  onSelectQuestion?.(nextPool[0]);
                }
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-white/20 text-xs font-bold text-sky-200 focus:outline-none"
            >
              {ENGLISH_SKILLS.map((s) => (
                <option key={s} value={s}>
                  {s === 'Tất cả' ? 'Tất cả kỹ năng' : s}
                </option>
              ))}
            </select>
            {currentQuestion && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-white/10 text-amber-100">
                {currentQuestion.grade} • {currentQuestion.unit} • {currentQuestion.level}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isFinished && winnerNames && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-black shadow-md animate-pulse">
                <Sparkles className="w-3.5 h-3.5" />
                Mời trả lời: {winnerNames}
              </span>
            )}
            <button
              type="button"
              onClick={handlePlayEnglishAudio}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600/80 hover:bg-sky-500 text-white text-xs font-bold transition"
              title="Đọc câu hỏi bằng giọng Anh-Anh trên thiết bị"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Nghe câu hỏi
            </button>
            <button
              type="button"
              onClick={handleNextQuestion}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition"
            >
              Đổi câu hỏi
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Hàng 2: Nội dung câu hỏi + Phương án */}
        {currentQuestion && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            <div className="lg:col-span-6 bg-slate-950/55 border border-white/15 rounded-xl p-3">
              <div className="text-sm sm:text-base font-extrabold text-white leading-relaxed">
                {currentQuestion.question || currentQuestion.prompt}
              </div>
              {showAnswer && currentQuestion.vocabulary?.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-2 text-xs text-sky-200 font-medium">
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
                <div className="grid grid-cols-2 gap-2">
                  {currentQuestion.options.map((opt, idx) => {
                    const letter = ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
                    const isPicked = selectedOption === idx;
                    const isCorrectOpt = idx === currentQuestion.correctIndex;
                    let cls =
                      'bg-white/10 border-white/20 text-white hover:bg-white/20';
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
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-xs sm:text-sm font-bold transition ${cls}`}
                      >
                        <span className="w-6 h-6 shrink-0 rounded-full bg-black/25 flex items-center justify-center text-xs font-black">
                          {letter}
                        </span>
                        <span className="truncate">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-white/10 border border-white/20 text-xs text-amber-100">
                  Câu hỏi tự luận / điền từ — Học sinh trả lời trực tiếp trên lớp, Giáo viên bấm <b>Kiểm tra đáp án</b> để đối chiếu.
                  {showAnswer && currentQuestion.correctText && (
                    <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-emerald-600/80 text-white font-black">
                      ✅ Đáp án chuẩn: {currentQuestion.correctText}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Hàng 3: Thanh điều khiển chấm điểm của Giáo viên */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCheckAnswer}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition"
            >
              <Eye className="w-3.5 h-3.5" />
              {showAnswer ? 'Đã mở đáp án' : 'Kiểm tra đáp án'}
            </button>

            <button
              type="button"
              onClick={() => setShowExplanation((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition"
            >
              {showExplanation ? 'Ẩn lời giải' : 'Xem lời giải ngữ pháp'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {answerStatus ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/25 border border-emerald-300/60 text-emerald-200 text-xs font-black">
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
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-black transition"
                  title={isFinished ? 'Xác nhận Đúng & cộng điểm trò chơi' : 'Chờ cuộc đua kết thúc để chấm cho bạn được gọi'}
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
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-black transition"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Sai ({prefs.wrongPoints ?? 0}đ)
                </button>
                <button
                  type="button"
                  disabled={!isFinished}
                  onClick={() => onGradeAnswer?.('skipped', prefs.skipPoints ?? 0)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold transition"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Bỏ qua
                </button>
              </>
            )}
          </div>
        </div>

        {/* Hộp lời giải chi tiết (chỉ hiện các trường có dữ liệu thực) */}
        {showExplanation && currentQuestion && (
          <div className="p-3 rounded-xl bg-slate-950/80 border border-amber-300/40 text-xs space-y-1 text-slate-100">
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
          </div>
        )}
      </div>
    </div>
  );
}
