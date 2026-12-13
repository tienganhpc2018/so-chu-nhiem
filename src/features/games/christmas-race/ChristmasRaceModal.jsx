import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { CHRISTMAS_MODES, TEAM_PALETTE } from './config/christmasConfig';
import { ENGLISH_QUESTION_BANK } from './config/englishQuestionBank';
import {
  createFairRaceOutcome,
  getEligibleParticipants,
  normalizeParticipantsWithShortNames,
} from '../shared/selectionEngine';
import { formatHHMMSS } from '../shared/countdownEngine';
import { ChristmasRaceSimulation } from './systems/raceSimulation';
import { christmasAudio } from './systems/christmasAudioManager';
import {
  clearActiveRoundSnapshot,
  loadActiveRoundSnapshot,
  loadClassCalledCycle,
  loadGenderOverrides,
  loadGiftPool,
  loadPreferences,
  loadRaceHistory,
  recordRaceHistoryEntry,
  saveActiveRoundSnapshot,
  saveClassCalledCycle,
  saveGenderOverrides,
  saveGiftPool,
  savePreferences,
} from './systems/christmasHistoryStore';
import ChristmasSetupView from './components/ChristmasSetupView';
import ChristmasRaceCanvas from './components/ChristmasRaceCanvas';
import ChristmasLeaderboard from './components/ChristmasLeaderboard';
import ChristmasQuestionPanel from './components/ChristmasQuestionPanel';
import ChristmasGiftModal from './components/ChristmasGiftModal';
import ChristmasWinnerModal from './components/ChristmasWinnerModal';
import ChristmasHistoryModal from './components/ChristmasHistoryModal';
import ChristmasGuideModal from './components/ChristmasGuideModal';
import ChristmasStageTopBar from './components/ChristmasStageTopBar';
import ChristmasStageOverlays from './components/ChristmasStageOverlays';
import { awardVerifiedGameMelonDrops } from '../../melon-garden/systems/melonGameBridge';

/**
 * GAME MODULE 02 – CUỘC ĐUA ÔNG GIÀ NOEL (CHRISTMAS RACE V1.0)
 * MR HAI – GAME CENTER • Tích hợp trực tiếp vào Sổ Nề Nếp LMS Sổ Chủ Nhiệm
 */
export default function ChristmasRaceModal({
  isOpen,
  onClose,
  classes = [],
  currentClass = null,
  students = [],
  calledStudentIds = [],
  teacherProfile = null,
  onSelectClass,
  onMarkCalled,
  onAwardStudent,
  onAwardTeam,
}) {
  const teacherKey = teacherProfile?.id || 'default';
  const classKey = currentClass?.id || 'default';

  const [view, setView] = useState('setup'); // 'setup' | 'play'
  const [prefs, setPrefs] = useState(() => loadPreferences(teacherKey));
  const [tempStudents, setTempStudents] = useState(null);
  const [excludedIds, setExcludedIds] = useState([]);
  const [genderOverrides, setGenderOverrides] = useState(() => loadGenderOverrides(classKey));
  const [cycleState, setCycleState] = useState(() => loadClassCalledCycle(classKey));
  const [giftPool, setGiftPool] = useState(() => loadGiftPool());
  const [historyList, setHistoryList] = useState(() => loadRaceHistory());
  const [recoverySnapshot, setRecoverySnapshot] = useState(() =>
    loadActiveRoundSnapshot(classKey)
  );

  // Runtime play states
  const simRef = useRef(null);
  const containerRef = useRef(null);
  const startLockRef = useRef(false);
  const lastSavedSnapTimeRef = useRef(0);
  const awardedRoundsRef = useRef(new Set());
  const recordedRoundsRef = useRef(new Set());

  const [raceState, setRaceState] = useState('READY');
  const [hudClock, setHudClock] = useState({
    formatted: formatHHMMSS((prefs.durationSeconds || 10) * 1000),
    remainingMs: (prefs.durationSeconds || 10) * 1000,
    progress: 0,
  });
  const [introCountdown, setIntroCountdown] = useState(3);
  const [liveRanking, setLiveRanking] = useState([]);
  const [giftHuntLeaders, setGiftHuntLeaders] = useState([]);
  const [giftHunterAwarded, setGiftHunterAwarded] = useState(false);
  const [currentOutcome, setCurrentOutcome] = useState(null);
  const [activeQuestion, setActiveQuestion] = useState(() => ENGLISH_QUESTION_BANK[0]);
  const [answerStatus, setAnswerStatus] = useState(null);
  const [claimedGift, setClaimedGift] = useState(null);
  const [awardedThisRound, setAwardedThisRound] = useState(false);

  // Overlays
  const [showWinnerCard, setShowWinnerCard] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showCycleDonePrompt, setShowCycleDonePrompt] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [tabPausedNotice, setTabPausedNotice] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Đồng bộ chu kỳ chống trùng, override giới tính & recovery khi đổi lớp
  useEffect(() => {
    setCycleState(loadClassCalledCycle(classKey));
    setGenderOverrides(loadGenderOverrides(classKey));
    setRecoverySnapshot(loadActiveRoundSnapshot(classKey));
    setExcludedIds([]);
  }, [classKey]);

  // Đồng bộ cấu hình âm thanh mỗi khi prefs đổi
  useEffect(() => {
    christmasAudio.applySettings(prefs);
    savePreferences(prefs, teacherKey);
  }, [prefs, teacherKey]);

  // Dọn sạch âm thanh khi đóng modal hoặc unmount
  useEffect(() => {
    if (!isOpen) {
      christmasAudio.stopAll();
    }
    return () => {
      christmasAudio.stopAll();
    };
  }, [isOpen]);

  // Theo dõi trạng thái Fullscreen
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Tự động tạm dừng khi chuyển tab (visibilitychange)
  useEffect(() => {
    if (!isOpen || view !== 'play') return undefined;
    const onVisibility = () => {
      if (document.hidden && simRef.current) {
        const paused = simRef.current.pause();
        if (paused) {
          christmasAudio.pauseBgm();
          setTabPausedNotice(true);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isOpen, view]);

  const updatePrefs = useCallback((patch) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleStudentGender = useCallback(
    (studentId, currentGender) => {
      const sid = String(studentId);
      const nextGender = currentGender === 'female' ? 'male' : 'female';
      setGenderOverrides((prev) => {
        const next = { ...prev, [sid]: nextGender };
        saveGenderOverrides(classKey, next);
        return next;
      });
    },
    [classKey]
  );

  const normalizedSourceStudents = useMemo(() => {
    const base = normalizeParticipantsWithShortNames(tempStudents || students);
    return base.map((st) => {
      const ov = genderOverrides[String(st.id)];
      return ov ? { ...st, normalizedGender: ov } : st;
    });
  }, [tempStudents, students, genderOverrides]);

  // Tạo danh sách đội cho Mode 04 (Team Race)
  const buildTeamEntries = useCallback(
    (eligibleStudents, teamCount) => {
      const count = Math.max(2, Math.min(6, Number(teamCount) || 4));
      const buckets = Array.from({ length: count }, (_, idx) => {
        const meta = TEAM_PALETTE[idx % TEAM_PALETTE.length];
        return {
          id: `team-${idx + 1}`,
          teamId: idx + 1,
          team_group: idx + 1,
          full_name: meta.name,
          name: meta.name,
          shortName: meta.shortName,
          seatIndex: idx + 1,
          isTeam: true,
          members: [],
        };
      });

      eligibleStudents.forEach((st, idx) => {
        const assigned =
          st.team_group >= 1 && st.team_group <= count ? st.team_group - 1 : idx % count;
        buckets[assigned].members.push(st);
      });

      const nonEmpty = buckets.filter((b) => b.members.length > 0);
      return nonEmpty.length > 0 ? nonEmpty : buckets;
    },
    []
  );

  // Ghi lịch sử 1 lượt đua an toàn (chống ghi trùng theo roundId)
  const persistRoundHistory = useCallback(
    async (outcome, extras = {}) => {
      if (!prefs.saveHistory || !outcome?.roundId) return;
      const modeObj = CHRISTMAS_MODES.find((m) => m.id === prefs.mode);
      const entry = {
        roundId: outcome.roundId,
        classId: currentClass?.id || 'local',
        className: currentClass?.name || 'Danh sách tạm',
        mode: prefs.mode,
        modeLabel: modeObj?.label || prefs.mode,
        cycleNumber: cycleState.cycleNumber || 1,
        durationSeconds: prefs.durationSeconds,
        participantCount: outcome.orderedParticipants?.length || 0,
        participantIds: (outcome.orderedParticipants || []).map((p) => p.id),
        winnerIds: outcome.winnerIds || [],
        winnerNames: (outcome.winners || []).map((w) => w.full_name || w.shortName),
        top3Names: (outcome.orderedParticipants || [])
          .slice(0, 3)
          .map((p) => p.full_name || p.shortName),
        ranking: (outcome.orderedParticipants || []).map((p, i) => ({
          rank: i + 1,
          id: p.id,
          name: p.full_name,
        })),
        removeWinner: prefs.removeWinner,
        questionId: prefs.mode === 'countdown_answer' ? activeQuestion?.id || null : null,
        questionText:
          prefs.mode === 'countdown_answer'
            ? activeQuestion?.question || activeQuestion?.prompt || ''
            : '',
        status: 'completed',
        startedAt: outcome.startedAt || new Date().toISOString(),
        completedAt: new Date().toISOString(),
        ...extras,
      };

      const res = await recordRaceHistoryEntry(entry, supabase);
      if (res.syncedDb) {
        entry.syncedDb = true;
      }
      setHistoryList(loadRaceHistory());
    },
    [prefs, currentClass, cycleState.cycleNumber, activeQuestion]
  );

  // Khởi tạo mô phỏng lượt đua mới (hoặc khôi phục từ snapshot F5)
  const prepareRaceStage = useCallback(
    ({ autoStart = false, restoredSnapshot = null, customCalledIds = null } = {}) => {
      const effectiveCalledIds = customCalledIds ?? cycleState.calledIds;

      let outcome = restoredSnapshot?.outcome || null;
      let durSec = restoredSnapshot
        ? Math.round((restoredSnapshot.durationMs || 10000) / 1000)
        : prefs.durationSeconds;
      let raceMode = restoredSnapshot?.mode || prefs.mode;

      if (!outcome) {
        const eligible = getEligibleParticipants({
          participants: normalizedSourceStudents,
          excludedIds,
          calledIds: effectiveCalledIds,
          removeWinner: prefs.removeWinner && raceMode !== 'team_race',
          crossGameCalledIds: calledStudentIds,
          useCrossGameAntiRepeat: prefs.useCrossGameAntiRepeat && raceMode !== 'team_race',
        });

        if (eligible.length === 0) {
          // Hết học sinh đủ điều kiện trong vòng chống trùng -> hỏi bắt đầu vòng mới
          if (normalizedSourceStudents.length > 0 && prefs.removeWinner) {
            setShowCycleDonePrompt(true);
            return false;
          }
          return false;
        }

        const racePool =
          raceMode === 'team_race' ? buildTeamEntries(eligible, prefs.teamCount) : eligible;
        const winCount = raceMode === 'multiple_winners' ? prefs.winnerCount : 1;

        outcome = createFairRaceOutcome({
          eligibleParticipants: racePool,
          winnerCount: winCount,
        });
        outcome.startedAt = new Date().toISOString();
      }

      const sim = new ChristmasRaceSimulation({
        outcome,
        durationSeconds: durSec,
        mode: raceMode,
        showIntro321: prefs.showIntro321,
        giftHuntEnabled: prefs.giftHuntEnabled !== false,
        speechBubblesEnabled: prefs.speechBubblesEnabled !== false,
        callbacks: {
          onGiftPickup: () => {
            christmasAudio.playGiftPickup();
          },
          onStateChange: (nextState, snap) => {
            setRaceState(nextState);
            if (nextState === 'RACING') {
              christmasAudio.startBgm('race');
            } else if (nextState === 'FINAL_SPRINT') {
              christmasAudio.playSprintBoost();
              christmasAudio.startBgm('sprint');
            } else if (nextState === 'PAUSED') {
              christmasAudio.pauseBgm();
            } else if (nextState === 'FINISHED') {
              christmasAudio.pauseBgm();
              christmasAudio.playSleighBells();
            } else if (nextState === 'WINNER_REVEAL') {
              christmasAudio.playVictoryFanfare();
              clearActiveRoundSnapshot();
              setRecoverySnapshot(null);
              setShowWinnerCard(true);

              const winNames = (outcome.winners || []).map((w) => w.full_name).join(', ');
              if (winNames) {
                christmasAudio.speakLocal(`Chúc mừng ${winNames}! Ông già Noel đã chọn bạn!`, 'vi-VN');
              }

              // Chống ghi lịch sử trùng cho cùng roundId
              if (!recordedRoundsRef.current.has(outcome.roundId)) {
                recordedRoundsRef.current.add(outcome.roundId);
                persistRoundHistory(outcome);
              }
            }

            // Lưu snapshot phục hồi khi đang đua hoặc tạm dừng
            if (nextState === 'RACING' || nextState === 'FINAL_SPRINT' || nextState === 'PAUSED') {
              saveActiveRoundSnapshot({
                classId: classKey,
                mode: raceMode,
                outcome,
                state: nextState,
                durationMs: snap.durationMs,
                remainingMs: snap.remainingMs,
                clockStatus: snap.clockStatus,
                savedAt: Date.now(),
              });
            }
          },
          onCountdownBeep: (_sec, isGo) => {
            christmasAudio.playCountdownBeep(isGo);
          },
          onFinalBeep: () => {
            christmasAudio.playCountdownBeep(false);
          },
        },
      });

      if (restoredSnapshot) {
        sim.restoreFromSnapshot(restoredSnapshot);
      }

      simRef.current = sim;
      setCurrentOutcome(outcome);
      setRaceState(sim.state);
      setLiveRanking(sim.getLiveRanking());
      setGiftHuntLeaders([]);
      setGiftHunterAwarded(false);
      setHudClock(sim.lastClockSnap);
      setIntroCountdown(3);
      setShowWinnerCard(sim.state === 'WINNER_REVEAL');
      setShowGiftModal(false);
      setShowCycleDonePrompt(false);
      setTabPausedNotice(false);
      setAnswerStatus(null);
      setClaimedGift(null);
      setAwardedThisRound(awardedRoundsRef.current.has(outcome.roundId));
      setView('play');

      if (autoStart && sim.state === 'READY') {
        setTimeout(() => {
          sim.start();
        }, 60);
      }
      return true;
    },
    [
      cycleState.calledIds,
      prefs,
      normalizedSourceStudents,
      excludedIds,
      calledStudentIds,
      buildTeamEntries,
      classKey,
      persistRoundHistory,
    ]
  );

  // Thao tác Start / Pause / Resume an toàn (chống click kép)
  const handleStartOrTogglePause = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;

    if (sim.state === 'READY') {
      if (startLockRef.current) return;
      startLockRef.current = true;
      setTimeout(() => {
        startLockRef.current = false;
      }, 450);
      sim.start();
    } else if (sim.state === 'RACING' || sim.state === 'FINAL_SPRINT') {
      sim.pause();
    } else if (sim.state === 'PAUSED') {
      setTabPausedNotice(false);
      sim.resume();
    }
  }, []);

  // Loại người thắng khỏi vòng & đua lượt mới
  const handleRemoveWinnerAndRaceAgain = useCallback(() => {
    let nextCalled = cycleState.calledIds;
    if (currentOutcome?.winnerIds?.length > 0 && prefs.mode !== 'team_race') {
      const merged = Array.from(
        new Set([...cycleState.calledIds.map(String), ...currentOutcome.winnerIds.map(String)])
      );
      nextCalled = merged;
      const updatedCycle = { ...cycleState, calledIds: merged };
      setCycleState(updatedCycle);
      saveClassCalledCycle(classKey, updatedCycle);
      currentOutcome.winnerIds.forEach((wid) => onMarkCalled?.(wid));
    }
    prepareRaceStage({ autoStart: false, customCalledIds: nextCalled });
  }, [cycleState, currentOutcome, prefs.mode, classKey, onMarkCalled, prepareRaceStage]);

  const handleRaceAgain = useCallback(() => {
    let nextCalled = cycleState.calledIds;
    if (prefs.removeWinner && currentOutcome?.winnerIds?.length > 0 && prefs.mode !== 'team_race') {
      const merged = Array.from(
        new Set([...cycleState.calledIds.map(String), ...currentOutcome.winnerIds.map(String)])
      );
      nextCalled = merged;
      const updatedCycle = { ...cycleState, calledIds: merged };
      setCycleState(updatedCycle);
      saveClassCalledCycle(classKey, updatedCycle);
      currentOutcome.winnerIds.forEach((wid) => onMarkCalled?.(wid));
    }
    prepareRaceStage({ autoStart: false, customCalledIds: nextCalled });
  }, [prefs.removeWinner, prefs.mode, currentOutcome, cycleState, classKey, onMarkCalled, prepareRaceStage]);

  const handleResetCycle = useCallback(() => {
    const next = { cycleNumber: (cycleState.cycleNumber || 1) + 1, calledIds: [] };
    setCycleState(next);
    saveClassCalledCycle(classKey, next);
    setShowCycleDonePrompt(false);
    if (view === 'play') {
      prepareRaceStage({ autoStart: false, customCalledIds: [] });
    }
  }, [cycleState.cycleNumber, classKey, view, prepareRaceStage]);

  const handleRestoreCalledStudent = useCallback(
    (studentId) => {
      const nextIds = cycleState.calledIds.filter((id) => String(id) !== String(studentId));
      const next = { ...cycleState, calledIds: nextIds };
      setCycleState(next);
      saveClassCalledCycle(classKey, next);
    },
    [cycleState, classKey]
  );

  // Cộng điểm / Sao nề nếp (khóa tuyệt đối theo roundId, không bao giờ cộng 2 lần)
  const handleAwardWinners = useCallback(
    async (customPoints = 1, extraReason = null) => {
      if (!currentOutcome?.roundId) return;
      if (awardedRoundsRef.current.has(currentOutcome.roundId)) return;
      awardedRoundsRef.current.add(currentOutcome.roundId);
      setAwardedThisRound(true);

      const winners = currentOutcome.winners || [];
      if (prefs.mode === 'team_race' && winners[0]?.members?.length > 0) {
        const memberIds = winners[0].members.map((m) => m.id);
        await onAwardTeam?.(memberIds, customPoints, winners[0].full_name);
      } else {
        for (const w of winners) {
          await onAwardStudent?.(w.id, customPoints, extraReason || 'christmas_race');
        }
      }
      persistRoundHistory(currentOutcome, { pointsAwarded: customPoints });
    },
    [currentOutcome, prefs.mode, onAwardStudent, onAwardTeam, persistRoundHistory]
  );

  // Chấm điểm câu hỏi Mode 02 (không cộng trùng) + thưởng giọt nước đã xác minh sang Vườn Dưa
  const handleGradeAnswer = useCallback(
    async (status, pts) => {
      if (answerStatus || !currentOutcome?.roundId) return;
      setAnswerStatus(status);
      if (status === 'correct' && pts > 0) {
        await handleAwardWinners(pts, 'christmas_race_quiz');
        // Chỉ thưởng giọt nước cho kết quả TRẢ LỜI ĐÚNG đã giáo viên xác minh (KHÔNG thưởng lúc gọi tên)
        const winners = currentOutcome.winners || [];
        const outcomeType = pts >= 15 ? 'hard_question' : 'correct';
        const rewardTargets =
          prefs.mode === 'team_race' && winners[0]?.members?.length > 0
            ? winners[0].members
            : winners;
        for (const st of rewardTargets) {
          awardVerifiedGameMelonDrops({
            classId: currentClass?.id,
            studentId: st.id,
            gameType: 'christmas_race',
            sessionId: classKey,
            roundId: currentOutcome.roundId,
            questionOrAttemptId: activeQuestion?.id || 'mode02',
            outcomeType,
            teacherConfirmed: true,
            teacherProfile,
          }).catch(() => {});
        }
      }
      persistRoundHistory(currentOutcome, {
        answerResult: status,
        pointsAwarded: status === 'correct' ? pts : 0,
      });
    },
    [answerStatus, currentOutcome, handleAwardWinners, persistRoundHistory, prefs.mode, currentClass?.id, classKey, activeQuestion?.id, teacherProfile]
  );

  // Nhận quà Mode 03 (không cộng trùng)
  const handleClaimGift = useCallback(
    async (gift) => {
      if (claimedGift || !currentOutcome?.roundId) return;
      setClaimedGift(gift);
      const pts = Number(gift.points) || 0;
      if (pts > 0) {
        await handleAwardWinners(pts, `christmas_gift:${gift.title}`);
      }
      persistRoundHistory(currentOutcome, {
        rewardTitle: gift.title,
        pointsAwarded: pts,
      });
    },
    [claimedGift, currentOutcome, handleAwardWinners, persistRoundHistory]
  );

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // Cập nhật HUD từ Canvas (~10Hz) + định kỳ lưu snapshot F5 mỗi 1 giây
  const handleHudTick = useCallback(
    ({ clock, state, introSecondsLeft, ranking, giftHuntLeaders: leaders }) => {
      setHudClock(clock);
      setIntroCountdown(introSecondsLeft);
      setLiveRanking(ranking);
      if (Array.isArray(leaders)) {
        setGiftHuntLeaders(leaders);
      }

      const now = Date.now();
      if (
        (state === 'RACING' || state === 'FINAL_SPRINT') &&
        currentOutcome &&
        now - lastSavedSnapTimeRef.current >= 1000
      ) {
        lastSavedSnapTimeRef.current = now;
        saveActiveRoundSnapshot({
          classId: classKey,
          mode: prefs.mode,
          outcome: currentOutcome,
          state,
          durationMs: clock.durationMs,
          remainingMs: clock.remainingMs,
          clockStatus: clock.status,
          savedAt: now,
        });
      }
    },
    [currentOutcome, classKey, prefs.mode]
  );

  // Hệ thống phím tắt trình chiếu lớp học (tắt khi đang nhập liệu)
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (showResetConfirm) return setShowResetConfirm(false);
        if (showGiftModal) return setShowGiftModal(false);
        if (showHistoryModal) return setShowHistoryModal(false);
        if (showGuideModal) return setShowGuideModal(false);
        if (showWinnerCard) return setShowWinnerCard(false);
        if (showLeaderboard) return setShowLeaderboard(false);
        return;
      }

      if (view !== 'play') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleStartOrTogglePause();
      } else if (e.key === 'Enter' && (raceState === 'WINNER_REVEAL' || raceState === 'FINISHED')) {
        e.preventDefault();
        handleRaceAgain();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        updatePrefs({ bgmEnabled: !prefs.bgmEnabled });
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        updatePrefs({ sfxEnabled: !prefs.sfxEnabled });
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        setShowLeaderboard((v) => !v);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setShowResetConfirm(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isOpen,
    view,
    raceState,
    prefs.bgmEnabled,
    prefs.sfxEnabled,
    showResetConfirm,
    showGiftModal,
    showHistoryModal,
    showGuideModal,
    showWinnerCard,
    showLeaderboard,
    handleStartOrTogglePause,
    handleRaceAgain,
    toggleFullscreen,
    updatePrefs,
  ]);

  if (!isOpen) return null;

  const finalSecondsOverlay =
    raceState === 'FINAL_SPRINT' && hudClock.remainingMs > 0 && hudClock.remainingMs <= 3000
      ? Math.ceil(hudClock.remainingMs / 1000)
      : null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 flex flex-col bg-[#0B1F35] text-white select-none overflow-hidden"
    >
      {view === 'setup' ? (
        <ChristmasSetupView
          classes={classes}
          currentClass={currentClass}
          onSelectClass={onSelectClass}
          allStudents={normalizedSourceStudents}
          tempStudents={tempStudents}
          onSetTempStudents={setTempStudents}
          excludedIds={excludedIds}
          onChangeExcludedIds={setExcludedIds}
          onToggleStudentGender={handleToggleStudentGender}
          calledIds={cycleState.calledIds}
          crossGameCalledIds={calledStudentIds}
          onRestoreCalledStudent={handleRestoreCalledStudent}
          onResetCycle={handleResetCycle}
          prefs={prefs}
          onUpdatePrefs={updatePrefs}
          onStartRace={() => prepareRaceStage({ autoStart: false })}
          onOpenHistory={() => setShowHistoryModal(true)}
          onOpenGuide={() => setShowGuideModal(true)}
          onCloseModal={() => {
            christmasAudio.stopAll();
            onClose?.();
          }}
          recoverySnapshot={recoverySnapshot}
          onResumeRecovery={() => prepareRaceStage({ restoredSnapshot: recoverySnapshot })}
          onDiscardRecovery={() => {
            clearActiveRoundSnapshot();
            setRecoverySnapshot(null);
          }}
        />
      ) : (
        /* MÀN HÌNH SÂN KHẤU ĐUA GIÁNG SINH */
        <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden">
          <ChristmasStageTopBar
            currentClass={currentClass}
            prefs={prefs}
            raceState={raceState}
            hudClock={hudClock}
            isFullscreen={isFullscreen}
            onBackToSetup={() => {
              christmasAudio.stopAll();
              setView('setup');
            }}
            onStartOrTogglePause={handleStartOrTogglePause}
            onSkipToResult={() => simRef.current?.skipToResult()}
            onRequestReset={() => setShowResetConfirm(true)}
            onToggleBgm={() => updatePrefs({ bgmEnabled: !prefs.bgmEnabled })}
            onToggleSfx={() => updatePrefs({ sfxEnabled: !prefs.sfxEnabled })}
            onOpenHistory={() => setShowHistoryModal(true)}
            onOpenGuide={() => setShowGuideModal(true)}
            onToggleFullscreen={toggleFullscreen}
            onExitGame={() => {
              christmasAudio.stopAll();
              onClose?.();
            }}
          />

          {/* Vùng trên dành cho Mode 02: Câu hỏi Tiếng Anh (35–42% màn hình) */}
          {prefs.mode === 'countdown_answer' && (
            <div className="shrink-0 z-30">
              <ChristmasQuestionPanel
                classId={classKey}
                className={currentClass?.name || ''}
                classes={classes}
                activeQuestion={activeQuestion}
                onSelectQuestion={setActiveQuestion}
                raceState={raceState}
                winners={currentOutcome?.winners || []}
                prefs={prefs}
                answerStatus={answerStatus}
                onGradeAnswer={handleGradeAnswer}
              />
            </div>
          )}

          {/* Sân khấu Canvas 60FPS chiếm toàn bộ phần còn lại */}
          <div className="relative flex-1 min-h-0">
            <ChristmasRaceCanvas simRef={simRef} prefs={prefs} onHudTick={handleHudTick} />

            <ChristmasStageOverlays
              raceState={raceState}
              participantCount={currentOutcome?.orderedParticipants?.length || 0}
              hudClock={hudClock}
              introCountdown={introCountdown}
              finalSecondsOverlay={finalSecondsOverlay}
              tabPausedNotice={tabPausedNotice}
              showWinnerCard={showWinnerCard}
              mode={prefs.mode}
              giftHuntEnabled={prefs.giftHuntEnabled !== false}
              giftHuntLeaders={giftHuntLeaders}
              showCycleDonePrompt={showCycleDonePrompt}
              showResetConfirm={showResetConfirm}
              onStartOrTogglePause={handleStartOrTogglePause}
              onReopenWinnerCard={() => setShowWinnerCard(true)}
              onOpenGiftModal={() => setShowGiftModal(true)}
              onRaceAgain={handleRaceAgain}
              onResetCycle={handleResetCycle}
              onOpenHistoryFromCycle={() => {
                setShowCycleDonePrompt(false);
                setShowHistoryModal(true);
              }}
              onBackToSetupFromCycle={() => {
                setShowCycleDonePrompt(false);
                setView('setup');
              }}
              onCancelReset={() => setShowResetConfirm(false)}
              onConfirmReset={() => {
                setShowResetConfirm(false);
                clearActiveRoundSnapshot();
                christmasAudio.stopAll();
                prepareRaceStage({ autoStart: false });
              }}
            />

            {/* Bảng xếp hạng góc phải dưới */}
            <ChristmasLeaderboard
              ranking={liveRanking}
              winnerIds={currentOutcome?.winnerIds || []}
              isOpen={showLeaderboard}
              onToggle={() => setShowLeaderboard((v) => !v)}
              raceState={raceState}
            />
          </div>
        </div>
      )}

      {/* Bảng công bố người thắng */}
      <ChristmasWinnerModal
        isOpen={showWinnerCard}
        onHideCard={() => setShowWinnerCard(false)}
        winners={currentOutcome?.winners || []}
        giftHuntLeaders={giftHuntLeaders}
        giftHunterAwarded={giftHunterAwarded}
        onAwardGiftHunter={async (hunter) => {
          if (giftHunterAwarded || !hunter) return;
          setGiftHunterAwarded(true);
          if (hunter.isTeam && hunter.members?.length > 0) {
            await onAwardTeam?.(
              hunter.members.map((m) => m.id),
              1,
              `Vua Săn Quà ${hunter.full_name}`
            );
          } else {
            await onAwardStudent?.(hunter.id, 1, 'christmas_gift:Vua Săn Quà Đường Đua');
          }
        }}
        mode={prefs.mode}
        showAvatar={prefs.showResultAvatar}
        awardedThisRound={awardedThisRound}
        claimedGift={claimedGift}
        onAwardWinners={() => handleAwardWinners(1)}
        onOpenGiftModal={() => {
          setShowWinnerCard(false);
          setShowGiftModal(true);
        }}
        onOpenLeaderboard={() => {
          setShowWinnerCard(false);
          setShowLeaderboard(true);
        }}
        onRaceAgain={handleRaceAgain}
        onRemoveWinnerAndRaceAgain={handleRemoveWinnerAndRaceAgain}
        onFocusQuestion={() => setShowWinnerCard(false)}
      />

      {/* Hộp quà Giáng sinh (Mode 03) */}
      <ChristmasGiftModal
        isOpen={showGiftModal}
        onClose={() => setShowGiftModal(false)}
        winnerName={(currentOutcome?.winners || []).map((w) => w.full_name).join(', ')}
        giftPool={giftPool}
        onUpdateGiftPool={(next) => {
          setGiftPool(next);
          saveGiftPool(next);
        }}
        claimedGift={claimedGift}
        onClaimGift={handleClaimGift}
      />

      {/* Lịch sử & Thống kê */}
      <ChristmasHistoryModal
        isOpen={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        history={historyList}
        classes={classes}
      />

      {/* Hướng dẫn & Phím tắt */}
      <ChristmasGuideModal isOpen={showGuideModal} onClose={() => setShowGuideModal(false)} />
    </div>
  );
}
