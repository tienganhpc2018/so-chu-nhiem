import React, { useState } from 'react';
import {
  Award,
  Play,
  UserMinus,
  ListChecks,
  CheckCircle2,
  Star,
  X,
  Trophy,
  Flag,
  BookOpen,
} from 'lucide-react';
import { resolveStudentFullName } from './armyMarchConfig';

// Thẻ vinh danh hỗ trợ đầy đủ 4 chế độ:
//   - 'last_1'  : 1 em về cuối nhận nhiệm vụ lên bảng
//   - 'last_3'  : 3 em về cuối cùng lên bảng nhận nhiệm vụ
//   - 'first_1' : Em về nhất cắm cờ nhận thưởng 🏆
//   - 'team_4'  : Tổ về nhất thi đua 4 Tổ 🚩 (cộng sao cả Tổ + mở câu hỏi trắc nghiệm đỉnh núi)
// Nút X và "Đóng thông báo" chỉ ẩn bảng thông báo, KHÔNG thoát trò chơi!
export default function ArmyMarchWinnerModal({
  students = [],
  selectionMode = 'last_1',
  winningTeam = null,
  lagReason = null,
  onPlayAgain,
  onRestAndPlayAgain,
  onEditList,
  onAwardBonus,
  onAwardTeam,
  onOpenQuiz,
  onDismiss,
}) {
  const [awardedMap, setAwardedMap] = useState({});
  const [teamAwardedPts, setTeamAwardedPts] = useState(0);

  if (!students || students.length === 0) return null;

  const isTeamMode = selectionMode === 'team_4' && Boolean(winningTeam);
  const isFirstWin = selectionMode === 'first_1';
  const isGroup = !isTeamMode && students.length > 1;

  const handleBonusOne = (student, pts) => {
    setAwardedMap((prev) => ({
      ...prev,
      [student.id]: (prev[student.id] || 0) + pts,
    }));
    onAwardBonus?.(student, pts);
  };

  const handleBonusAll = (pts) => {
    const next = { ...awardedMap };
    students.forEach((st) => {
      next[st.id] = (next[st.id] || 0) + pts;
      onAwardBonus?.(st, pts);
    });
    setAwardedMap(next);
  };

  const handleBonusTeam = (pts) => {
    if (teamAwardedPts > 0) return;
    setTeamAwardedPts(pts);
    onAwardTeam?.(students, pts, winningTeam);
  };

  const getFallbackAvatar = (st) =>
    st.gender === 'female'
      ? '/images/avatars/student_female_1.jpg'
      : '/images/avatars/student_male_1.jpg';

  const getAvatar = (st) => st.avatar || st.avatar_url || getFallbackAvatar(st);

  const singleStudent = students[0];
  const singleFullName = resolveStudentFullName(singleStudent);
  const allAwarded = students.every((st) => (awardedMap[st.id] || 0) > 0);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-fade-in">
      <div
        className={`relative w-full ${
          isTeamMode || isGroup ? 'max-w-xl' : 'max-w-md'
        } rounded-3xl border-[3px] shadow-2xl px-6 pt-9 pb-6 text-center text-white ${
          isFirstWin || isTeamMode
            ? 'bg-gradient-to-b from-[#1F4B38] via-[#173A2B] to-[#0F2A1F] border-amber-300'
            : 'bg-gradient-to-b from-[#2A4A2E] via-[#213B25] to-[#1A2F1D] border-amber-400/90'
        }`}
      >
        {/* Nút X đóng nhanh khung thông báo (góc phải trên thẻ) */}
        <button
          type="button"
          onClick={onDismiss}
          title="Đóng thông báo này để xem lại đỉnh núi"
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/15 hover:bg-rose-600 text-white flex items-center justify-center transition cursor-pointer border border-white/25"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Ruy băng tiêu đề phía trên */}
        <div className="absolute -top-4 left-1/2 -translate-x-1/2">
          <div
            className={`px-6 py-1.5 rounded-full border-2 border-amber-200 shadow-lg text-xs font-black uppercase tracking-wider whitespace-nowrap flex items-center space-x-1.5 ${
              isTeamMode
                ? 'text-white'
                : isFirstWin
                ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950'
                : 'bg-gradient-to-r from-red-700 via-red-600 to-rose-600 text-amber-50'
            }`}
            style={
              isTeamMode
                ? { background: `linear-gradient(90deg, ${winningTeam.darkColor}, ${winningTeam.color})` }
                : undefined
            }
          >
            {isTeamMode ? (
              <Flag className="w-3.5 h-3.5 text-amber-200" />
            ) : isFirstWin ? (
              <Trophy className="w-3.5 h-3.5 text-slate-950" />
            ) : (
              <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
            )}
            <span>
              {isTeamMode
                ? `${winningTeam.name} (${winningTeam.flagLabel}) VỀ NHẤT ĐỈNH NÚI`
                : isFirstWin
                ? 'QUÁN QUÂN VỀ NHẤT NHẬN THƯỞNG'
                : isGroup
                ? `${students.length} CHIẾN SĨ NHẬN NHIỆM VỤ`
                : 'CHIẾN SĨ NHẬN NHIỆM VỤ'}
            </span>
            {isTeamMode ? (
              <Trophy className="w-3.5 h-3.5 text-amber-200" />
            ) : isFirstWin ? (
              <Trophy className="w-3.5 h-3.5 text-slate-950" />
            ) : (
              <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
            )}
          </div>
        </div>

        {/* CHẾ ĐỘ 4 TỔ THI ĐUA */}
        {isTeamMode ? (
          <>
            <div
              className="mx-auto mt-1 w-20 h-20 rounded-full border-4 border-amber-300 shadow-xl flex flex-col items-center justify-center"
              style={{ backgroundColor: winningTeam.color }}
            >
              <Flag className="w-8 h-8 text-white" />
              <span className="text-[11px] font-black text-amber-100 leading-none mt-0.5">
                {winningTeam.name}
              </span>
            </div>

            <h2 className="mt-3 text-2xl sm:text-3xl font-black text-amber-300 tracking-tight drop-shadow-sm">
              🏆 {winningTeam.name} — {winningTeam.flagLabel}
            </h2>
            <p className="text-xs text-emerald-100/85 mt-1">
              Xuất sắc dẫn đầu {students.length} chiến sĩ lên đỉnh cắm cờ! Mời đại diện Tổ trả lời câu hỏi trắc nghiệm để cộng sao cho cả Tổ.
            </p>

            {/* Danh sách thành viên của Tổ chiến thắng */}
            <div className="mt-3 max-h-28 overflow-y-auto p-2.5 rounded-2xl bg-black/25 border border-white/15 flex flex-wrap justify-center gap-1.5 custom-scrollbar">
              {students.map((st) => (
                <span
                  key={st.id}
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/15 border border-white/20 text-white"
                >
                  {resolveStudentFullName(st)}
                </span>
              ))}
            </div>

            {/* Khu vực thưởng điểm trực tiếp cho cả Tổ */}
            {onAwardTeam && (
              <div className="mt-3 p-2.5 rounded-2xl bg-black/25 border border-amber-300/35 flex flex-wrap items-center justify-center gap-2">
                {teamAwardedPts > 0 ? (
                  <span className="text-xs font-black text-emerald-300 flex items-center space-x-1.5 py-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Đã cộng +{teamAwardedPts} sao thi đua cho cả {winningTeam.name} ({students.length} HS)!
                    </span>
                  </span>
                ) : (
                  <>
                    <span className="text-[11px] font-bold text-amber-100/90">
                      Cộng điểm nhanh cả Tổ:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleBonusTeam(1)}
                      className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition cursor-pointer flex items-center space-x-1 shadow-sm"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>+1 Sao Cả Tổ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBonusTeam(2)}
                      className="px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition cursor-pointer flex items-center space-x-1 shadow-sm"
                    >
                      <Star className="w-3.5 h-3.5 fill-slate-950" />
                      <span>+2 Sao Cả Tổ</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        ) : !isGroup ? (
          <>
            <div className="mx-auto mt-1 w-24 h-24 rounded-full border-4 border-amber-300 shadow-xl overflow-hidden bg-emerald-950 flex items-center justify-center">
              <img
                src={getAvatar(singleStudent)}
                alt={singleFullName}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = getFallbackAvatar(singleStudent);
                }}
                className="w-full h-full object-cover"
              />
            </div>

            <h2 className="mt-4 text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-sm">
              {singleFullName}
            </h2>

            <p className="mt-1.5 text-sm font-extrabold text-amber-300">
              {isFirstWin
                ? '🏆 Chúc mừng em xuất sắc về đỉnh núi ĐẦU TIÊN!'
                : 'Mời em lên bảng nhận nhiệm vụ!'}
            </p>
            <p className="text-xs text-emerald-100/85 mt-0.5">
              {isFirstWin
                ? 'Chiến sĩ dẫn đầu toàn đoàn xứng đáng nhận phần thưởng vinh quang'
                : lagReason?.winnerSubtitleSingle ||
                  'Em là chiến sĩ về đỉnh núi sau cùng của đợt hành quân này'}
            </p>

            {/* Thưởng sao trực tiếp vào Sổ Nề Nếp */}
            {onAwardBonus && (
              <div className="mt-4 p-2.5 rounded-2xl bg-black/25 border border-emerald-400/25 flex flex-wrap items-center justify-center gap-2">
                {awardedMap[singleStudent.id] > 0 ? (
                  <span className="text-xs font-black text-emerald-300 flex items-center space-x-1.5 py-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Đã cộng +{awardedMap[singleStudent.id]} sao vào Sổ Nề Nếp!</span>
                  </span>
                ) : (
                  <>
                    <span className="text-[11px] font-bold text-emerald-100/80">
                      Ghi nhận Sổ Nề Nếp:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleBonusOne(singleStudent, 1)}
                      className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition cursor-pointer flex items-center space-x-1 shadow-sm"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>+1 Sao thưởng</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBonusOne(singleStudent, 2)}
                      className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition cursor-pointer flex items-center space-x-1 shadow-sm"
                    >
                      <Star className="w-3.5 h-3.5 fill-slate-950" />
                      <span>+2 Xuất sắc</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <p className="mt-1 text-sm font-extrabold text-amber-300">
              Mời {students.length} chiến sĩ cùng lên bảng nhận nhiệm vụ!
            </p>
            <p className="text-xs text-emerald-100/80 mb-3">
              Mỗi chiến sĩ bị lạc ở một nơi với một lý do cực kỳ hài hước!
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {students.map((st, idx) => {
                const fullName = resolveStudentFullName(st);
                const pts = awardedMap[st.id] || 0;
                const stReason = st.lagReason || lagReason;
                return (
                  <div
                    key={st.id}
                    className="p-3 rounded-2xl bg-black/25 border border-amber-300/35 flex flex-col items-center space-y-1.5"
                  >
                    <div className="relative">
                      <div className="w-16 h-16 rounded-full border-[3px] border-amber-300 overflow-hidden bg-emerald-950">
                        <img
                          src={getAvatar(st)}
                          alt={fullName}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = getFallbackAvatar(st);
                          }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-rose-600 border-2 border-white text-[10px] font-black flex items-center justify-center">
                        #{idx + 1}
                      </span>
                    </div>
                    <div className="text-sm font-black text-white leading-tight line-clamp-2 min-h-[34px] flex items-center">
                      {fullName}
                    </div>
                    {stReason && (
                      <div className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-extrabold leading-tight">
                        {stReason.icon} {stReason.toastTag}
                      </div>
                    )}
                    {onAwardBonus && (
                      pts > 0 ? (
                        <span className="text-[11px] font-black text-emerald-300 flex items-center space-x-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>+{pts} sao</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleBonusOne(st, 1)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black transition cursor-pointer"
                        >
                          +1 Sao
                        </button>
                      )
                    )}
                  </div>
                );
              })}
            </div>

            {onAwardBonus && !allAwarded && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => handleBonusAll(1)}
                  className="px-4 py-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-black transition cursor-pointer flex items-center space-x-1.5 border border-emerald-400/40"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Cộng +1 sao cho cả {students.length} bạn</span>
                </button>
              </div>
            )}
          </>
        )}

        {/* NÚT NỔI BẬT: MỞ CÂU HỎI TRẮC NGHIỆM NHANH NGAY TRÊN ĐỈNH NÚI */}
        {onOpenQuiz && (
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={onOpenQuiz}
              className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white font-black text-xs sm:text-sm shadow-xl border-2 border-sky-200 transition transform hover:scale-105 cursor-pointer flex items-center space-x-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>
                {isTeamMode
                  ? `📝 Mở Câu Hỏi Trắc Nghiệm cho ${winningTeam.name}`
                  : '📝 Mở Câu Hỏi Tiếng Anh / Bài Cũ (+Sao)'}
              </span>
            </button>
          </div>
        )}

        {/* HÀNG NÚT HÀNH ĐỘNG ĐẦY ĐỦ + NÚT ĐÓNG THÔNG BÁO */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="px-4 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-lg transition cursor-pointer flex items-center space-x-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-slate-950" />
            <span>Hành quân tiếp</span>
          </button>

          {!isTeamMode && (
            <button
              type="button"
              onClick={onRestAndPlayAgain}
              className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/30 font-extrabold text-xs transition cursor-pointer flex items-center space-x-1.5"
            >
              <UserMinus className="w-3.5 h-3.5" />
              <span>{isGroup ? `Cho ${students.length} bạn nghỉ, chơi tiếp` : 'Cho bạn này nghỉ, chơi tiếp'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onEditList}
            className="px-3.5 py-2.5 rounded-full bg-emerald-950/70 hover:bg-emerald-900 text-emerald-100 border border-emerald-400/35 font-bold text-xs transition cursor-pointer flex items-center space-x-1.5"
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>Sửa danh sách</span>
          </button>

          <button
            type="button"
            onClick={onDismiss}
            className="px-4 py-2.5 rounded-full bg-slate-800/90 hover:bg-slate-700 text-white font-black text-xs shadow-lg transition cursor-pointer flex items-center space-x-1.5 border border-white/25"
            title="Chỉ tắt bảng thông báo, vẫn ở lại trong trò chơi"
          >
            <X className="w-3.5 h-3.5" />
            <span>Đóng thông báo</span>
          </button>
        </div>
      </div>
    </div>
  );
}
