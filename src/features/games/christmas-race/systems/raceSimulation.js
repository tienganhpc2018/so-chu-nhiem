// Christmas Race Simulation Engine (Deterministic Pre-Decided Outcome + Smooth Forward Overtaking)
// Ràng buộc toán học:
// 1. Kết quả thắng/thua & thứ hạng xác định 1 LẦN duy nhất theo roundId trước khi chạy.
// 2. Mọi Ông Già Noel chạy tiến 100% (v > 0 mọi lúc, KHÔNG chạy lùi, KHÔNG dịch chuyển tức thời).
// 3. Không ai vượt vạch đích trước khi đồng hồ về 00:00:00.
// 4. Đúng t = 1.0 (00:00:00), người chiến thắng cắt vạch đích ĐẦU TIÊN, thứ hạng khớp 100% bảng kết quả.
// 5. Pause/Resume/Resize/Skip/Refresh KHÔNG bao giờ làm thay đổi người chiến thắng!

import { CountdownEngine } from '../../shared/countdownEngine.js';
import { TEAM_PALETTE } from '../config/christmasConfig.js';

const LUT_STEPS = 200;

/**
 * Sinh bảng tích phân tốc độ chuẩn hóa LUT[0..200] với u(0)=0, u(1)=1 và u'(t) > 0 tuyệt đối
 * Tạo nhiều pha vượt nhau tự nhiên giữa 0%–70% và bứt tốc kịch tính trong 70%–100% (FINAL_SPRINT)
 */
function buildMonotonicCurveLUT(seed, rankIndex, totalRunners, durationSeconds) {
  const lut = new Float64Array(LUT_STEPS + 1);
  const f1 = 1.3 + ((seed * 7) % 13) * 0.14;
  const f2 = 2.6 + ((seed * 11) % 17) * 0.17;
  const p1 = (seed * 1.73) % (Math.PI * 2);
  const p2 = (seed * 2.91) % (Math.PI * 2);
  // Với cuộc đua dài (> 30s), tăng chu kỳ dao động nhẹ để luôn có pha vượt nhau thú vị
  const freqScale = durationSeconds > 35 ? Math.min(3.0, durationSeconds / 30) : 1.0;

  const isTopWinner = rankIndex === 0;
  const isTopThree = rankIndex < 3;
  const rankRatio = totalRunners > 1 ? rankIndex / (totalRunners - 1) : 0;

  let accum = 0;
  lut[0] = 0;

  for (let i = 1; i <= LUT_STEPS; i++) {
    const t = i / LUT_STEPS;
    // Dao động tốc độ tự nhiên (biên độ <= 0.42 nên luôn >= 0.58 > 0)
    const wave1 = Math.sin(t * Math.PI * 2 * f1 * freqScale + p1) * 0.24;
    const wave2 = Math.cos(t * Math.PI * 2 * f2 * freqScale + p2) * 0.16;

    // Tạo kịch tính: giai đoạn đầu (0..0.65) người thắng có thể chạy giữa đoàn,
    // rồi bứt tốc ngoạn mục ở Final Sprint (0.68..1.0)!
    let phaseBias = 0;
    if (t < 0.65) {
      phaseBias = isTopWinner ? -0.09 : isTopThree ? -0.03 : 0.05 * (1 - rankRatio);
    } else {
      const sprintT = (t - 0.65) / 0.35;
      phaseBias = isTopWinner
        ? 0.36 * sprintT
        : isTopThree
        ? 0.2 * sprintT
        : -0.08 * sprintT;
    }

    const speed = Math.max(0.45, 1.0 + wave1 + wave2 + phaseBias);
    accum += speed;
    lut[i] = accum;
  }

  for (let i = 0; i <= LUT_STEPS; i++) {
    lut[i] = lut[i] / accum;
  }
  lut[0] = 0;
  lut[LUT_STEPS] = 1;
  return lut;
}

function sampleLUT(lut, t) {
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * LUT_STEPS;
  const idx = Math.floor(scaled);
  if (idx >= LUT_STEPS) return 1;
  const frac = scaled - idx;
  return lut[idx] + (lut[idx + 1] - lut[idx]) * frac;
}

export class ChristmasRaceSimulation {
  constructor({
    outcome,
    durationSeconds = 10,
    mode = 'random_picker',
    showIntro321 = true,
    giftHuntEnabled = true,
    speechBubblesEnabled = true,
    nowFn,
    callbacks = {},
  }) {
    this.outcome = outcome; // { roundId, rankingIds, winnerIds, winners, orderedParticipants }
    this.roundId = outcome.roundId;
    this.mode = mode;
    this.durationSeconds = Math.max(1, Math.min(3600, Math.round(durationSeconds || 10)));
    this.showIntro321 = showIntro321;
    this.giftHuntEnabled = Boolean(giftHuntEnabled);
    this.speechBubblesEnabled = Boolean(speechBubblesEnabled);
    this.callbacks = callbacks;

    this.countdown = new CountdownEngine(this.durationSeconds, nowFn);

    // State Machine: READY -> COUNTDOWN_321 -> RACING -> FINAL_SPRINT -> FINISHED -> WINNER_REVEAL
    this.state = 'READY';
    this.time = 0;
    this.stateTimer = 0;
    this.introSecondsLeft = 3;
    this.lastBeepSecond = null;

    // Đường đua tự co giãn theo thời gian cuộc đua (5s .. 300s)
    this.startX = 240;
    this.trackLength = Math.max(1900, Math.min(26000, this.durationSeconds * 215));
    this.finishX = this.startX + this.trackLength;
    this.sleighX = this.finishX + 210;
    this.sleighBaseX = this.finishX + 210;
    this.sleighBounce = 0;
    this.sleighVelocity = 0;
    this.winnerBoarded = false;
    this.winnerJumpProgress = 0;

    // Camera tracking mượt
    this.cameraX = 0;
    this.targetCameraX = 0;
    this.cameraZoom = 1.0;
    this.targetCameraZoom = 1.0;

    // Snow puffs dưới chân + sparkles trên xe tuần lộc + Săn quà đường đua
    this.snowPuffs = [];
    this.sparkles = [];
    this.confetti = [];
    this.trackGifts = [];
    this.floatingPopups = [];
    this.speechBubbles = [];
    this.nextBubbleTimer = 1.3;

    // Khởi tạo các nhân vật Ông Già Noel theo đúng thứ tự kết quả đã khóa
    const list = outcome.orderedParticipants || [];
    const total = list.length;
    const winnerSet = new Set((outcome.winnerIds || []).map(String));

    // Tự điều chỉnh số làn chạy hợp lý từ 1 đến 100 học sinh
    const laneCount =
      total <= 6 ? Math.max(1, total) : total <= 16 ? 5 : total <= 35 ? 6 : total <= 65 ? 7 : 8;

    this.runners = list.map((student, rankIdx) => {
      const laneIdx = rankIdx % laneCount;
      const laneNorm = laneCount > 1 ? laneIdx / (laneCount - 1) : 0.5;
      const seed = (rankIdx + 1) * 1.37 + (String(student.id).charCodeAt(0) || 1) * 0.19;

      // Khoảng cách về đích giữa các thứ hạng để người thắng luôn rõ ràng dẫn đầu
      const gapStep = total > 40 ? 9 : total > 20 ? 15 : 26;
      const targetEndX =
        rankIdx === 0
          ? this.finishX + 8
          : this.finishX - 24 - Math.min(rankIdx * gapStep, this.trackLength * 0.32);

      const teamMeta =
        mode === 'team_race'
          ? TEAM_PALETTE[(Number(student.teamId || student.team_group || rankIdx + 1) - 1) % TEAM_PALETTE.length]
          : null;

      return {
        ...student,
        rankFinal: rankIdx + 1,
        isWinner: winnerSet.has(String(student.id)),
        laneIdx,
        laneNorm,
        seed,
        x: this.startX - (laneIdx % 2) * 10,
        startX: this.startX - (laneIdx % 2) * 10,
        targetEndX,
        lut: buildMonotonicCurveLUT(seed, rankIdx, total, this.durationSeconds),
        stridePhase: (seed * 3.1) % (Math.PI * 2),
        animState: 'idle', // 'idle' | 'ready' | 'run' | 'sprint' | 'jump' | 'celebrate' | 'wave' | 'sleigh'
        jumpOffsetY: 0,
        giftJumpTimer: 0,
        bonusGifts: 0,
        bonusPoints: 0,
        scale: (total > 40 ? 0.68 : total > 20 ? 0.78 : 0.92) + laneNorm * 0.14,
        teamColor: teamMeta?.color || null,
        hatTrim: teamMeta?.hatTrim || null,
        sackColor: teamMeta?.sackColor || null,
        numberLabel: student.seatIndex || rankIdx + 1,
      };
    });

    this.leadRunner = this.runners[0] || null;
    this.lastClockSnap = this.countdown.tick();

    // Rải hộp quà Săn Quà Trên Đường Đua (chỉ thưởng điểm phụ, KHÔNG làm đổi người về đích)
    if (this.giftHuntEnabled && total > 0) {
      this._spawnTrackGifts(laneCount);
    }
  }

  _spawnTrackGifts(laneCount) {
    const count = Math.max(8, Math.min(26, Math.round(this.trackLength / 260)));
    const colors = ['#D62839', '#146B3A', '#2563EB', '#D97706', '#E11D48', '#0D9488'];
    this.trackGifts = Array.from({ length: count }, (_, idx) => {
      const frac = 0.12 + ((idx + 0.35) / count) * 0.8;
      const laneIdx = (idx * 3 + 1) % Math.max(1, laneCount);
      const laneNorm = laneCount > 1 ? laneIdx / (laneCount - 1) : 0.5;
      const isStar = idx % 4 === 0;
      return {
        id: `t-gift-${idx}`,
        x: this.startX + this.trackLength * frac,
        laneNorm,
        points: isStar ? 2 : 1,
        label: isStar ? '+2 ⭐' : '+1 🎁',
        color: colors[idx % colors.length],
        ribbon: isStar ? '#FFD166' : '#F8FCFF',
        collected: false,
        bobPhase: idx * 0.9,
      };
    });
  }

  _setState(next) {
    this.state = next;
    this.stateTimer = 0;
    this.callbacks.onStateChange?.(next, this.getSnapshot());
  }

  start() {
    if (this.state !== 'READY') return false;
    if (this.showIntro321) {
      this.introSecondsLeft = 3;
      this.lastBeepSecond = 3;
      this.runners.forEach((r) => {
        r.animState = 'ready';
      });
      this._setState('COUNTDOWN_321');
      this.callbacks.onCountdownBeep?.(3, false);
    } else {
      this._beginRacing();
    }
    return true;
  }

  _beginRacing() {
    this.countdown.start();
    this.lastBeepSecond = null;
    this.runners.forEach((r) => {
      r.animState = 'run';
    });
    this._setState('RACING');
    this.callbacks.onCountdownBeep?.(0, true);
  }

  pause() {
    if (this.state !== 'RACING' && this.state !== 'FINAL_SPRINT') return false;
    this.prePauseState = this.state;
    this.countdown.pause();
    this._setState('PAUSED');
    return true;
  }

  resume() {
    if (this.state !== 'PAUSED') return false;
    this.countdown.resume();
    this._setState(this.prePauseState || 'RACING');
    return true;
  }

  skipToResult() {
    if (this.state === 'WINNER_REVEAL' || this.state === 'FINISHED') return;
    this.countdown.skipToEnd();
    this._applyRaceProgress(1.0, 0.016);
    this._enterFinished();
  }

  restoreFromSnapshot(saved) {
    if (!saved) return;
    const durationMs = saved.durationMs ?? saved.clock?.durationMs ?? this.durationSeconds * 1000;
    const remainingMs = saved.remainingMs ?? saved.clock?.remainingMs ?? durationMs;
    const clockStatus = saved.clockStatus ?? saved.clock?.status ?? 'PAUSED';
    this.countdown.restore({
      durationMs,
      remainingMs,
      status: clockStatus,
    });
    const snap = this.countdown.tick();
    this.lastClockSnap = snap;
    this._applyRaceProgress(snap.progress, 0.016);
    if (snap.progress >= 1 || saved.state === 'WINNER_REVEAL' || saved.state === 'FINISHED') {
      this.winnerBoarded = true;
      this.sleighX = this.sleighBaseX + 180;
      this.cameraX = Math.max(0, this.sleighX - 580);
      this._setState('WINNER_REVEAL');
    } else if (snap.progress > 0) {
      this.prePauseState = snap.progress >= 0.7 ? 'FINAL_SPRINT' : 'RACING';
      this._setState('PAUSED');
    }
  }

  _enterFinished() {
    this.runners.forEach((r) => {
      r.x = r.targetEndX;
      r.animState = r.isWinner ? 'jump' : 'celebrate';
    });
    this.winnerJumpProgress = 0;
    this.winnerBoarded = false;
    this._setState('FINISHED');
    this.callbacks.onRaceFinished?.(this.outcome, this.getLiveRanking());
  }

  _applyRaceProgress(progress, dt) {
    let maxX = this.startX;
    this.runners.forEach((r) => {
      const prevX = r.x;
      const u = sampleLUT(r.lut, progress);
      const nextX = r.startX + (r.targetEndX - r.startX) * u;
      // Bảo vệ tuyệt đối: không bao giờ chạy lùi
      r.x = Math.max(prevX, nextX);
      const dx = r.x - prevX;
      r.stridePhase += Math.max(dt * 8.5, dx * 0.085);

      // Hiệu ứng nhảy bật lên vui sướng khi nhặt quà trên đường chạy
      if (r.giftJumpTimer > 0) {
        r.giftJumpTimer = Math.max(0, r.giftJumpTimer - dt);
        const jp = 1 - r.giftJumpTimer / 0.42;
        r.jumpOffsetY = -Math.sin(Math.min(1, jp) * Math.PI) * 32;
        r.animState = 'jump';
      } else {
        r.jumpOffsetY = 0;
        r.animState = progress >= 0.7 ? 'sprint' : 'run';
      }

      // Kiểm tra chạm hộp quà Săn Quà Đường Đua (chỉ cộng thưởng phụ, không đổi quỹ đạo x)
      if (this.giftHuntEnabled && this.trackGifts.length > 0) {
        for (let gi = 0; gi < this.trackGifts.length; gi++) {
          const g = this.trackGifts[gi];
          if (g.collected) continue;
          if (Math.abs(r.x - g.x) < 28 && Math.abs(r.laneNorm - g.laneNorm) < 0.16) {
            g.collected = true;
            r.bonusGifts += 1;
            r.bonusPoints += g.points;
            r.giftJumpTimer = 0.42;
            this.floatingPopups.push({
              x: g.x,
              laneNorm: g.laneNorm,
              offsetY: -34,
              text: `${r.shortName} ${g.label}`,
              color: g.points >= 2 ? '#FFD166' : '#34D399',
              alpha: 1,
            });
            if (this.speechBubblesEnabled && this.speechBubbles.length < 2) {
              const lines = ['Quà của tớ!', 'Trúng mánh rồi!', 'Thêm sao nha!', 'Tuyệt vời!'];
              this.speechBubbles.push({
                runnerId: r.id,
                text: lines[(r.bonusGifts + gi) % lines.length],
                ttl: 1.85,
                maxTtl: 1.85,
              });
            }
            for (let sp = 0; sp < 6; sp++) {
              this.sparkles.push({
                x: g.x,
                y: 440 + g.laneNorm * 140,
                vx: (Math.random() - 0.5) * 90,
                vy: -30 - Math.random() * 60,
                size: 2.5 + Math.random() * 2.5,
                color: sp % 2 === 0 ? '#FFD166' : '#FFFFFF',
                alpha: 1,
              });
            }
            this.callbacks.onGiftPickup?.(r, g);
          }
        }
      }

      if (r.x > maxX) maxX = r.x;

      if (dx > 0.6 && Math.random() < 0.14 && this.snowPuffs.length < 90) {
        this.snowPuffs.push({
          x: r.x - 10,
          laneNorm: r.laneNorm,
          vx: -25 - Math.random() * 30,
          vy: -15 - Math.random() * 25,
          size: 2.5 + Math.random() * 3.5,
          alpha: 0.85,
        });
      }
    });
    this._frontX = maxX;
  }

  getLiveRanking() {
    // Khi đã FINISHED/WINNER_REVEAL, thứ hạng luôn bám 100% thứ tự kết quả đã khóa
    const sorted =
      this.state === 'FINISHED' || this.state === 'WINNER_REVEAL'
        ? [...this.runners].sort((a, b) => a.rankFinal - b.rankFinal)
        : [...this.runners].sort((a, b) => b.x - a.x);

    return sorted.map((r, idx) => ({
      id: r.id,
      full_name: r.full_name,
      shortName: r.shortName,
      seatIndex: r.numberLabel,
      numberLabel: r.numberLabel,
      isTeam: Boolean(r.isTeam),
      bonusGifts: r.bonusGifts || 0,
      bonusPoints: r.bonusPoints || 0,
      rank: idx + 1,
      isWinner: r.isWinner,
      teamColor: r.teamColor,
      progress: Math.max(
        0,
        Math.min(100, Math.round(((r.x - this.startX) / this.trackLength) * 100))
      ),
    }));
  }

  getGiftHuntLeaders() {
    return [...this.runners]
      .filter((r) => (r.bonusPoints || 0) > 0)
      .sort((a, b) => b.bonusPoints - a.bonusPoints || b.bonusGifts - a.bonusGifts || a.rankFinal - b.rankFinal)
      .slice(0, 3)
      .map((r) => ({
        id: r.id,
        full_name: r.full_name,
        shortName: r.shortName,
        bonusGifts: r.bonusGifts,
        bonusPoints: r.bonusPoints,
        isTeam: Boolean(r.isTeam),
        members: r.members || [],
      }));
  }

  getSnapshot() {
    const c = this.countdown.tick();
    this.lastClockSnap = c;
    return {
      roundId: this.roundId,
      state: this.state,
      clock: c,
      durationMs: c.durationMs,
      remainingMs: c.remainingMs,
      clockStatus: c.status,
      introSecondsLeft: this.introSecondsLeft,
      winnerBoarded: this.winnerBoarded,
      ranking: this.getLiveRanking(),
    };
  }

  update(rawDt, viewWidth = 1280, viewHeight = 720) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    // Sinh bong bóng thoại hài hước ngẫu nhiên (tối đa 2 bong bóng cùng lúc tránh rối màn hình)
    if (
      this.speechBubblesEnabled &&
      (this.state === 'RACING' || this.state === 'FINAL_SPRINT') &&
      this.runners.length > 0
    ) {
      this.nextBubbleTimer -= dt;
      if (this.nextBubbleTimer <= 0 && this.speechBubbles.length < 2) {
        this.nextBubbleTimer = 2.0 + Math.random() * 1.4;
        const activeIds = new Set(this.speechBubbles.map((b) => String(b.runnerId)));
        const inView = this.runners.filter(
          (r) =>
            !activeIds.has(String(r.id)) &&
            r.x - this.cameraX > 90 &&
            r.x - this.cameraX < viewWidth - 110
        );
        if (inView.length > 0) {
          const picked = inView[Math.floor(Math.random() * inView.length)];
          const isSprint = this.state === 'FINAL_SPRINT';
          const isFront = picked.x >= (this._frontX || 0) - 90;
          const pool = isSprint
            ? ['Vạch đích kia rồi!', 'Chạy hết tốc lực!', 'Sắp tới nơi!', 'Đừng vượt tớ!']
            : isFront
            ? ['Đuổi kịp tớ không?', 'Xe tuần lộc chờ tớ!', 'Hô hô hô!', 'Tăng tốc thôi!']
            : ['Chờ mình với!', 'Đừng bỏ mình lại!', 'Tuyết trơn quá!', 'Cố lên nào!'];
          this.speechBubbles.push({
            runnerId: picked.id,
            text: pool[Math.floor(Math.random() * pool.length)],
            ttl: 2.1,
            maxTtl: 2.1,
          });
        }
      }
    }

    for (let i = this.speechBubbles.length - 1; i >= 0; i--) {
      this.speechBubbles[i].ttl -= dt;
      if (this.speechBubbles[i].ttl <= 0) {
        this.speechBubbles.splice(i, 1);
      }
    }

    if (this.state !== 'PAUSED') {
      this.time += dt;
      this.stateTimer += dt;
    }

    if (this.state === 'READY') {
      this.lastClockSnap = this.countdown.tick();
      this.targetCameraX = 0;
      this.targetCameraZoom = 1.0;
    } else if (this.state === 'COUNTDOWN_321') {
      const rem = Math.max(0, 3 - this.stateTimer);
      const sec = Math.ceil(rem);
      if (sec !== this.introSecondsLeft && sec >= 1) {
        this.introSecondsLeft = sec;
        this.callbacks.onCountdownBeep?.(sec, false);
      }
      if (this.stateTimer >= 3.0) {
        this.introSecondsLeft = 0;
        this._beginRacing();
      }
    } else if (this.state === 'RACING' || this.state === 'FINAL_SPRINT') {
      const snap = this.countdown.tick();
      this.lastClockSnap = snap;

      this._applyRaceProgress(snap.progress, dt);

      // Chuyển sang FINAL_SPRINT ở 70% thời gian
      if (this.state === 'RACING' && snap.progress >= 0.7) {
        this._setState('FINAL_SPRINT');
      }

      // Tiếng đếm ngược 3 giây cuối (KHÔNG cộng thêm thời gian ngoài giờ thiết lập)
      if (snap.isFinalThreeSeconds && snap.remainingSeconds !== this.lastBeepSecond) {
        this.lastBeepSecond = snap.remainingSeconds;
        this.callbacks.onCountdownBeep?.(snap.remainingSeconds, false);
      }

      // Camera bám mượt đoàn dẫn đầu
      const frontX = this._frontX || this.startX;
      this.targetCameraX = Math.max(
        0,
        Math.min(this.finishX + 460 - viewWidth, frontX - viewWidth * 0.62)
      );
      this.targetCameraZoom = this.state === 'FINAL_SPRINT' ? 1.05 : 1.0;

      if (snap.status === 'FINISHED' || snap.remainingMs <= 0) {
        this._enterFinished();
      }
    } else if (this.state === 'FINISHED') {
      // Hoạt cảnh 1: Ông già Noel chiến thắng bật nhảy lên xe tuần lộc!
      const winner = this.runners[0];
      if (winner && !this.winnerBoarded) {
        this.winnerJumpProgress = Math.min(1, this.winnerJumpProgress + dt * 1.45);
        const jt = this.winnerJumpProgress;
        winner.x = this.finishX + 8 + (this.sleighX - 18 - (this.finishX + 8)) * jt;
        winner.jumpOffsetY = -Math.sin(jt * Math.PI) * 95;
        winner.animState = 'jump';

        if (jt >= 1) {
          this.winnerBoarded = true;
          winner.jumpOffsetY = 0;
          winner.animState = 'sleigh';
          this.sleighBounce = 1.0;
          this._spawnCelebrationConfetti(viewWidth);
          this.callbacks.onWinnerBoardedSleigh?.(this.outcome);
        }
      } else if (this.winnerBoarded) {
        // Hoạt cảnh 2: Xe tuần lộc rung nhẹ rồi bắt đầu kéo xe lăn bánh + sao lấp lánh
        this.sleighBounce = Math.max(0, this.sleighBounce - dt * 2.4);
        this.sleighVelocity = Math.min(185, this.sleighVelocity + dt * 210);
        this.sleighX += this.sleighVelocity * dt;
        if (winner) {
          winner.x = this.sleighX - 18;
          winner.animState = 'wave';
        }
        if (Math.random() < 0.45 && this.sparkles.length < 70) {
          this.sparkles.push({
            x: this.sleighX - 40 + Math.random() * 140,
            y: viewHeight * 0.64 + (Math.random() - 0.5) * 70,
            vx: -30 - Math.random() * 40,
            vy: -25 - Math.random() * 40,
            size: 3 + Math.random() * 4.5,
            alpha: 1,
            color: Math.random() > 0.4 ? '#FFD166' : '#FFFFFF',
          });
        }
        if (this.stateTimer >= 2.2) {
          this._setState('WINNER_REVEAL');
        }
      }

      this.targetCameraX = Math.max(0, this.sleighX - viewWidth * 0.52);
      this.targetCameraZoom = 1.09;
    } else if (this.state === 'WINNER_REVEAL') {
      this.sleighBounce = Math.max(0, this.sleighBounce - dt * 2.4);
      this.targetCameraX = Math.max(0, this.sleighX - viewWidth * 0.52);
      this.targetCameraZoom = 1.08;
    }

    // Sinh bong bóng thoại hài hước ngẫu nhiên (tối đa 2 bong bóng cùng lúc tránh rối màn hình)
    if (
      this.speechBubblesEnabled &&
      (this.state === 'RACING' || this.state === 'FINAL_SPRINT') &&
      this.runners.length > 0
    ) {
      this.nextBubbleTimer -= dt;
      if (this.nextBubbleTimer <= 0 && this.speechBubbles.length < 2) {
        this.nextBubbleTimer = 2.0 + Math.random() * 1.4;
        const activeIds = new Set(this.speechBubbles.map((b) => String(b.runnerId)));
        const inView = this.runners.filter(
          (r) =>
            !activeIds.has(String(r.id)) &&
            r.x - this.cameraX > 90 &&
            r.x - this.cameraX < viewWidth - 110
        );
        if (inView.length > 0) {
          const picked = inView[Math.floor(Math.random() * inView.length)];
          const isSprint = this.state === 'FINAL_SPRINT';
          const isFront = picked.x >= (this._frontX || 0) - 90;
          const pool = isSprint
            ? ['Vạch đích kia rồi!', 'Chạy hết tốc lực!', 'Sắp tới nơi!', 'Đừng vượt tớ!']
            : isFront
            ? ['Đuổi kịp tớ không?', 'Xe tuần lộc chờ tớ!', 'Hô hô hô!', 'Tăng tốc thôi!']
            : ['Chờ mình với!', 'Đừng bỏ mình lại!', 'Tuyết trơn quá!', 'Cố lên nào!'];
          this.speechBubbles.push({
            runnerId: picked.id,
            text: pool[Math.floor(Math.random() * pool.length)],
            ttl: 2.1,
            maxTtl: 2.1,
          });
        }
      }
    }

    for (let i = this.speechBubbles.length - 1; i >= 0; i--) {
      this.speechBubbles[i].ttl -= dt;
      if (this.speechBubbles[i].ttl <= 0) {
        this.speechBubbles.splice(i, 1);
      }
    }

    if (this.state !== 'PAUSED') {
      this._updateParticles(dt, viewWidth, viewHeight);
      const camEase = 1 - Math.exp(-dt * 4.5);
      this.cameraX += (this.targetCameraX - this.cameraX) * camEase;
      this.cameraZoom += (this.targetCameraZoom - this.cameraZoom) * (1 - Math.exp(-dt * 3.2));
    }

    return this.lastClockSnap;
  }

  _spawnCelebrationConfetti(viewWidth) {
    const colors = ['#D62839', '#146B3A', '#FFD166', '#FFFFFF', '#38BDF8', '#FB7185'];
    for (let i = 0; i < 85; i++) {
      this.confetti.push({
        x: Math.random() * viewWidth,
        y: -20 - Math.random() * 220,
        vx: (Math.random() - 0.5) * 90,
        vy: 75 + Math.random() * 115,
        w: 6 + Math.random() * 5,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
        color: colors[i % colors.length],
      });
    }
  }

  _updateParticles(dt, viewWidth, viewHeight) {
    for (let i = this.snowPuffs.length - 1; i >= 0; i--) {
      const p = this.snowPuffs[i];
      p.x += p.vx * dt;
      p.vy += 90 * dt;
      p.size += dt * 4;
      p.alpha -= dt * 1.9;
      if (p.alpha <= 0) this.snowPuffs.splice(i, 1);
    }

    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const sp = this.sparkles[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.alpha -= dt * 1.1;
      if (sp.alpha <= 0) this.sparkles.splice(i, 1);
    }

    for (let i = this.floatingPopups.length - 1; i >= 0; i--) {
      const fp = this.floatingPopups[i];
      fp.offsetY -= 42 * dt;
      fp.alpha -= 0.72 * dt;
      if (fp.alpha <= 0) this.floatingPopups.splice(i, 1);
    }

    this.confetti.forEach((c) => {
      c.x += c.vx * dt + Math.sin(this.time * 4 + c.rot) * 16 * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      if (c.y > viewHeight + 25) {
        c.y = -15;
        c.x = Math.random() * viewWidth;
      }
    });
  }
}
