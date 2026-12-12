// Động cơ mô phỏng trò chơi Bộ Đội Hành Quân (State Machine + Easing Camera + 40-Student Formation)
// Hỗ trợ 3 chế độ chọn:
//   - 'last_1'  : 1 em về cuối (Gọi trả bài)
//   - 'last_3'  : 3 em về cuối (Gọi nhóm 3 HS)
//   - 'first_1' : Em về nhất nhận thưởng 🏆
// Hỗ trợ 6 sự kiện ngẫu nhiên không lặp liên tiếp (Đá lở, Dốc trơn, Bò qua dây leo rừng già,
// Té nước TÕM, Cầm ngược bản đồ, Gặp bầy khỉ trêu đoàn, Nghỉ uống nước bên suối + Mưa rừng).

import {
  WORLD_CONFIG,
  TEAM_GROUPS,
  LAG_REASONS,
  SEARCH_LOCATIONS,
  pickDistinctLagReasons,
  getTeamMeta,
  buildUniqueShortNames,
  getTerrainGroundY,
} from './armyMarchConfig.js';
import { marchAudio } from './marchAudioEngine.js';

// Bộ nhớ xoay vòng sự kiện, Tổ thắng & Lý do tụt lại để chơi nhiều tiết liền không bị lặp
let lastZone1Event = null;
let lastZone2Event = null;
let lastWinningTeamId = null;
let lastLagReasonId = null;

function pickNonRepeating(options, lastUsed) {
  const candidates = options.filter((o) => o !== lastUsed);
  const pool = candidates.length > 0 ? candidates : options;
  return pool[Math.floor(Math.random() * pool.length)];
}

// Chọn N học sinh công bằng (ưu tiên những em chưa được gọi)
function pickFairStudents(allStudents, count) {
  const targetCount = Math.max(1, Math.min(count, Math.max(1, allStudents.length - 1)));
  const uncalled = allStudents.filter((s) => !s.called_at);
  const called = allStudents.filter((s) => !!s.called_at);

  const shuffle = (arr) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const orderedPool = [...shuffle(uncalled), ...shuffle(called)];
  return orderedPool.slice(0, targetCount);
}

export class ArmyMarchSimulation {
  constructor(students, callbacks = {}, options = {}) {
    this.callbacks = callbacks;
    this.selectionMode = options.selectionMode || 'last_1'; // 'last_1' | 'last_3' | 'first_1' | 'team_4'
    this.rawStudents = buildUniqueShortNames(students);

    this.winningTeamId = null;
    this.winningTeamMeta = null;

    if (this.selectionMode === 'team_4') {
      const availableTeamIds = Array.from(
        new Set(this.rawStudents.map((s) => Number(s.team_group) || 1))
      ).sort((a, b) => a - b);
      const pool = availableTeamIds.length > 0 ? availableTeamIds : [1];
      this.winningTeamId = pickNonRepeating(pool, lastWinningTeamId);
      lastWinningTeamId = this.winningTeamId;
      this.winningTeamMeta = getTeamMeta(this.winningTeamId);
      this.chosenStudents = this.rawStudents.filter(
        (s) => Number(s.team_group) === this.winningTeamId
      );
      this.chosenStudent = this.chosenStudents[0] || this.rawStudents[0];
    } else {
      const pickCount = this.selectionMode === 'last_3' ? 3 : 1;
      this.chosenStudents = pickFairStudents(this.rawStudents, pickCount);
      this.chosenStudent = this.chosenStudents[0] || this.rawStudents[0];
    }
    const chosenIdSet = new Set(this.chosenStudents.map((s) => s.id));

    // Xoay vòng 3 sự kiện vùng 1 & 4 sự kiện vùng 2 để nhiều lượt liên tiếp luôn mới mẻ
    this.zone1EventVariant = pickNonRepeating(
      ['crawl_vines', 'landslide', 'slippery'],
      lastZone1Event
    );
    lastZone1Event = this.zone1EventVariant;

    this.zone2EventVariant = pickNonRepeating(
      ['monkeys', 'water_break', 'splash', 'wrong_map'],
      lastZone2Event
    );
    lastZone2Event = this.zone2EventVariant;

    // Xoay vòng 6 lý do hài hước không lặp liên tiếp; nếu là 3 về cuối -> mỗi bạn 1 lý do & 1 địa điểm RIÊNG!
    const reasonCount = this.selectionMode === 'last_3' ? Math.max(1, this.chosenStudents.length) : 1;
    const distinctReasons = pickDistinctLagReasons(reasonCount, lastLagReasonId);
    lastLagReasonId = distinctReasons[0]?.id || LAG_REASONS[0].id;
    this.lagReason = distinctReasons[0] || LAG_REASONS[0];

    // Gắn lý do & địa điểm soi ống nhòm riêng lên từng chiến sĩ bị tụt lại
    this.chosenStudents = this.chosenStudents.map((st, idx) => ({
      ...st,
      lagReason: distinctReasons[idx % distinctReasons.length] || this.lagReason,
      searchLocation: SEARCH_LOCATIONS[idx % SEARCH_LOCATIONS.length],
    }));
    this.chosenStudent = this.chosenStudents[0] || this.rawStudents[0];

    // Trạng thái soi ống nhòm lần lượt từng đồng chí (cho chế độ 3 về cuối)
    this.spotlightIndex = 0;
    this.spotlightSubPhase = 'search'; // 'search' | 'reason'
    this.spotlightTimer = 0;
    this.spotlightStingFired = false;

    this.time = 0;
    this.phase = options.autoStart ? 'INTRO' : 'READY';
    this.phaseTimer = 0;

    // Camera mượt với easing + zoom động
    this.cameraX = 0;
    this.targetCameraX = 0;
    this.cameraZoom = 1.0;
    this.targetCameraZoom = 1.0;
    this.shakeAmount = 0;

    // Trạng thái hội thoại, phụ đề, sự kiện
    this.commanderSpeech = '';
    this.squadSpeech = '';
    this.bannerText = '';
    this.bannerTimer = 0;
    this.showTitleCard = Boolean(options.autoStart);
    this.flagPlanted = false;
    this.rainIntensity = 0;
    this.isHoldingMap = false;

    // Đối tượng môi trường cho 3 sự kiện mới
    this.vineZone =
      this.zone1EventVariant === 'crawl_vines'
        ? {
            startX: WORLD_CONFIG.BRIDGE_END_X + 95,
            endX: WORLD_CONFIG.BRIDGE_END_X + 375,
          }
        : null;
    this.monkeys = [];

    // Phụ đề mở màn phù hợp từng chế độ
    if (this.selectionMode === 'team_4') {
      this.subtitle = `4 Tổ thi đua hành quân (${this.rawStudents.length} chiến sĩ). Tổ nào về đỉnh ĐẦU TIÊN sẽ cắm cờ & trả lời câu hỏi cộng sao cả Tổ!`;
    } else if (this.selectionMode === 'first_1') {
      this.subtitle = `Lớp có ${this.rawStudents.length} chiến sĩ. Ai về đỉnh núi ĐẦU TIÊN sẽ nhận phần thưởng vinh quang!`;
    } else if (this.selectionMode === 'last_3') {
      this.subtitle = `Lớp có ${this.rawStudents.length} chiến sĩ. 3 chiến sĩ về đỉnh núi sau cùng sẽ được Ống Nhòm soi ra đầy bất ngờ!`;
    } else {
      this.subtitle = `Lớp có ${this.rawStudents.length} chiến sĩ. Ai về đỉnh núi sau cùng sẽ được Ống Nhòm soi ra đầy bất ngờ!`;
    }

    // Mốc kích hoạt các sự kiện 1 lần duy nhất
    this.triggered = {
      introLine2: false,
      introReply: false,
      introGo: false,
      zone1Event: false,
      zone1Done: false,
      zone2Event: false,
      zone2Step2: false,
      zone2Step3: false,
      rainEvent: false,
      summitCallout: false,
      lagNotice: false,
      summitReached: false,
      countStep1: false,
      countStep2: false,
      countMissing: false,
      finaleClap: false,
    };

    // Hiệu ứng hạt môi trường
    this.leaves = Array.from({ length: 14 }, (_, i) => ({
      x: Math.random() * 1100,
      y: Math.random() * 480,
      vx: -28 - Math.random() * 24,
      vy: 14 + Math.random() * 18,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 3.5,
      size: 4.5 + (i % 3) * 1.8,
      color: i % 3 === 0 ? '#84CC16' : i % 3 === 1 ? '#65A30D' : '#FACC15',
    }));
    this.dustPuffs = [];
    this.boulders = [];
    this.splashDrops = [];
    this.confetti = [];

    // Khởi tạo Anh Chỉ Huy dẫn đoàn
    const isLargeClass = this.rawStudents.length > 24;
    this.commander = {
      id: 'commander',
      name: 'Chỉ huy',
      shortName: 'Chỉ huy',
      x: WORLD_CONFIG.START_X + (isLargeClass ? 395 : 270),
      laneOffsetY: 3,
      speed: 0,
      stridePhase: 0,
      animState: 'idle',
      facing: -1,
      jumpY: 0,
      jumpVy: 0,
      flagPlanted: false,
      seed: 0.5,
    };

    // Khởi tạo đội hình toàn bộ học sinh (4 làn theo 4 Tổ nếu là team_4, hoặc 4 làn chiều sâu cho lớp đông 40 HS)
    const total = this.rawStudents.length;
    const isTeamMode = this.selectionMode === 'team_4';
    const lanes = isTeamMode ? 4 : total > 24 ? 4 : total > 12 ? 3 : 2;
    const cols = Math.ceil(total / lanes);
    const horizontalSpan = Math.min(540, Math.max(210, cols * 54));

    // Đếm vị trí cột riêng trong từng tổ để xếp đội hình 4 Tổ song song cực đẹp
    const teamColTracker = { 1: 0, 2: 0, 3: 0, 4: 0 };
    const teamTotals = { 1: 0, 2: 0, 3: 0, 4: 0 };
    this.rawStudents.forEach((s) => {
      const tid = Number(s.team_group) || 1;
      teamTotals[tid] = (teamTotals[tid] || 0) + 1;
    });

    let chosenRankIdx = 0;
    this.soldiers = this.rawStudents.map((st, idx) => {
      const tid = Number(st.team_group) || 1;
      const laneIdx = isTeamMode ? (tid - 1) % 4 : idx % lanes;
      const myTeamPos = teamColTracker[tid]++;
      const teamSize = Math.max(1, teamTotals[tid] || 1);
      const colIdx = isTeamMode ? myTeamPos : Math.floor(idx / lanes);
      const laneNorm = lanes > 1 ? laneIdx / (lanes - 1) : 0.5;
      const xSpacing = isTeamMode
        ? teamSize > 1
          ? Math.min(460, teamSize * 46) / (teamSize - 1)
          : 0
        : cols > 1
        ? horizontalSpan / (cols - 1)
        : 0;

      const staggerX = (laneIdx % 2) * 18 + (Math.random() - 0.5) * 8;
      const startX =
        WORLD_CONFIG.START_X -
        (isLargeClass ? 185 : 95) +
        colIdx * xSpacing +
        staggerX;

      const isChosen = chosenIdSet.has(st.id);
      const myChosenSlot = isChosen ? chosenRankIdx++ : -1;
      // Tổ trưởng là chiến sĩ đứng đầu hàng của mỗi Tổ
      const isTeamLeader = isTeamMode && myTeamPos === teamSize - 1;

      let summitTargetX =
        WORLD_CONFIG.SUMMIT_START_X +
        110 +
        (colIdx / Math.max(1, (isTeamMode ? teamSize : cols) - 1)) * Math.min(410, cols * 42) +
        (laneIdx % 2) * 15;
      let laneOffsetY = -13 + laneNorm * 26;

      if (isChosen) {
        if (this.selectionMode === 'team_4') {
          // Tổ Quán Quân đứng rạng rỡ phía trước sát lá cờ Tổ quốc trên đỉnh núi!
          const slotFrac = teamSize > 1 ? myTeamPos / (teamSize - 1) : 1;
          summitTargetX = WORLD_CONFIG.FLAG_X - 245 + slotFrac * 175;
        } else if (this.selectionMode === 'first_1') {
          // Quán quân về nhất đứng trang trọng ngay cạnh lá cờ Việt Nam!
          summitTargetX = WORLD_CONFIG.FLAG_X - 78;
          laneOffsetY = 8;
        } else {
          // Nhóm 1 hoặc 3 em về cuối đứng đón vỗ tay bên trái đỉnh núi
          summitTargetX = WORLD_CONFIG.SUMMIT_START_X + 26 + myChosenSlot * 42;
          laneOffsetY = 6 + (myChosenSlot % 2) * 10;
        }
      } else if (isTeamMode) {
        // 3 Tổ còn lại đứng gọn bên trái Tổ Quán Quân trên đỉnh núi
        const slotFrac = teamSize > 1 ? myTeamPos / (teamSize - 1) : 0.5;
        summitTargetX = WORLD_CONFIG.SUMMIT_START_X + 55 + slotFrac * 260;
      }

      return {
        ...st,
        isChosen,
        isTeamLeader,
        chosenSlot: myChosenSlot,
        x: startX,
        displayX: startX, // Tọa độ ảo cho bảng xếp hạng nhằm giữ bí mật chế độ 1/3 về cuối
        isSecretlyLagging: false,
        secretOpacity: 1,
        laneIdx,
        laneOffsetY,
        depthScale: (isLargeClass ? 0.84 : 0.9) + laneNorm * 0.13,
        baseSpeed: 138 + (Math.random() - 0.5) * 14,
        speed: 0,
        stridePhase: Math.random() * Math.PI * 2,
        animState: 'idle',
        facing: 1,
        jumpY: 0,
        jumpVy: 0,
        seed: (idx + 1) * 0.73,
        reachedSummit: false,
        summitTargetX,
      };
    });

    this.finaleArrivedAt = null;
    this.lastLeaderboardPush = 0;
    this._emitSubtitle(this.subtitle);
    this._notifyState();
  }

  _emitEventToast(text) {
    this.callbacks.onEventToast?.(text);
  }

  _emitSubtitle(text) {
    this.subtitle = text;
    this.callbacks.onSubtitleChange?.(text);
  }

  _notifyState() {
    this.callbacks.onPhaseChange?.(this.phase, {
      selectionMode: this.selectionMode,
      chosenStudent: this.chosenStudent,
      chosenStudents: this.chosenStudents,
      winningTeam: this.winningTeamMeta,
      lagReason: this.lagReason,
      spotlightIndex: this.spotlightIndex,
      spotlightSubPhase: this.spotlightSubPhase,
      totalCount: this.soldiers.length,
    });
  }

  _playLagReasonSfx(reasonObj) {
    const sfx = (reasonObj || this.lagReason)?.sfx || 'sandal';
    if (sfx === 'monkey') marchAudio.playMonkeyChatter();
    else if (sfx === 'giggle') marchAudio.playPlayfulGiggle();
    else if (sfx === 'drink') marchAudio.playWaterDrink();
    else if (sfx === 'vine') marchAudio.playVineRustle();
    else marchAudio.playSandalSnap();
  }

  start() {
    this.showTitleCard = true;
    this._enterPhase('INTRO');
    marchAudio.setMood('march');
    marchAudio.startBgmLoop();
    marchAudio.playDialoguePop();
    this.commanderSpeech = 'Toàn đội chú ý! Mục tiêu: đỉnh núi phía trước!';
  }

  getTeamRanking() {
    return TEAM_GROUPS.map((meta) => {
      const members = this.soldiers.filter((s) => Number(s.team_group) === meta.id);
      const count = members.length;
      const avgX = count > 0 ? members.reduce((sum, s) => sum + s.x, 0) / count : 0;
      const leadX = count > 0 ? Math.max(...members.map((s) => s.x)) : 0;
      const scoreX = avgX * 0.65 + leadX * 0.35;
      const progress =
        count > 0
          ? Math.max(0, Math.min(100, Math.round((scoreX / WORLD_CONFIG.SUMMIT_START_X) * 100)))
          : 0;
      return {
        ...meta,
        memberCount: count,
        scoreX,
        progress,
        isWinningTeam: this.winningTeamId === meta.id,
      };
    })
      .filter((t) => t.memberCount > 0)
      .sort((a, b) => b.scoreX - a.scoreX)
      .map((t, idx) => ({ ...t, rank: idx + 1 }));
  }

  getSortedRanking() {
    const isSecretMode = this.selectionMode === 'last_1' || this.selectionMode === 'last_3';
    const isBeforeReveal =
      this.phase === 'READY' ||
      this.phase === 'INTRO' ||
      this.phase === 'MARCH' ||
      this.phase === 'SUMMIT_COUNT' ||
      this.phase === 'CUTSCENE_BINOCULARS';

    // CHỐNG LỘ: Khi đang đếm quân / chuẩn bị soi ống nhòm, ẩn tên 1 hoặc 3 bạn tụt lại bằng thẻ "❓ Bí mật..."
    if (isSecretMode && (this.phase === 'SUMMIT_COUNT' || this.phase === 'CUTSCENE_BINOCULARS')) {
      const arrived = this.soldiers
        .filter((s) => !s.isChosen)
        .sort((a, b) => b.x - a.x)
        .map((s, idx) => ({
          id: s.id,
          name: s.name,
          shortName: s.shortName,
          team_group: s.team_group,
          rank: idx + 1,
          isChosen: false,
          isMystery: false,
          progress: 100,
        }));

      const mysteryRows = this.chosenStudents.map((_, mIdx) => ({
        id: `mystery-slot-${mIdx}`,
        name: 'Bí mật...',
        shortName: '❓ Đang bị bỏ lại...',
        rank: arrived.length + mIdx + 1,
        isChosen: true,
        isMystery: true,
        progress: 65,
      }));
      return [...arrived, ...mysteryRows];
    }

    // Trong lúc đang MARCH ở chế độ 1/3 về cuối, sắp theo displayX để HS tụt lại KHÔNG tụt xuống đáy bảng làm lộ tên!
    const sortKey = isSecretMode && isBeforeReveal ? 'displayX' : 'x';

    return [...this.soldiers]
      .sort((a, b) => (b[sortKey] ?? b.x) - (a[sortKey] ?? a.x))
      .map((s, idx) => ({
        id: s.id,
        name: s.name,
        shortName: s.shortName,
        team_group: s.team_group,
        rank: idx + 1,
        isChosen: s.isChosen,
        isMystery: false,
        progress: Math.max(
          0,
          Math.min(100, Math.round(((s[sortKey] ?? s.x) / WORLD_CONFIG.SUMMIT_START_X) * 100))
        ),
      }));
  }

  update(rawDt, viewWidth, viewHeight) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.time += dt;
    this.phaseTimer += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) this.bannerText = '';
    }
    if (this.shakeAmount > 0) {
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 18);
    }

    switch (this.phase) {
      case 'READY':
        this.targetCameraX = Math.max(0, WORLD_CONFIG.START_X - 180);
        this.targetCameraZoom = 1.0;
        break;
      case 'INTRO':
        this._updateIntro();
        break;
      case 'MARCH':
        this._updateMarch(dt, viewWidth, viewHeight);
        break;
      case 'SUMMIT_COUNT':
        this._updateSummitCount();
        break;
      case 'CUTSCENE_BINOCULARS':
        if (this.phaseTimer >= 1.95) {
          this.spotlightIndex = 0;
          this.spotlightSubPhase = 'search';
          this.spotlightTimer = 0;
          this.spotlightStingFired = false;
          this._enterPhase('CUTSCENE_SEARCH');
        }
        break;
      case 'CUTSCENE_SEARCH':
        if (this.selectionMode === 'last_3' && this.chosenStudents.length > 1) {
          // Chế độ 3 về cuối: Soi lần lượt TỪNG NGƯỜI ở 3 địa điểm khác nhau + 3 lý do hài hước riêng biệt!
          this.spotlightTimer += dt;
          const activeTarget = this.chosenStudents[this.spotlightIndex];
          if (this.spotlightSubPhase === 'search') {
            if (this.spotlightTimer >= 1.15 && !this.spotlightStingFired) {
              this.spotlightStingFired = true;
              marchAudio.playBinocularSting();
            }
            if (this.spotlightTimer >= 2.55) {
              this.spotlightSubPhase = 'reason';
              this.spotlightTimer = 0;
              this._playLagReasonSfx(activeTarget?.lagReason);
              this._notifyState();
            }
          } else if (this.spotlightSubPhase === 'reason') {
            if (this.spotlightTimer >= 2.35) {
              if (this.spotlightIndex + 1 < this.chosenStudents.length) {
                this.spotlightIndex += 1;
                this.spotlightSubPhase = 'search';
                this.spotlightTimer = 0;
                this.spotlightStingFired = false;
                this._notifyState();
              } else {
                marchAudio.playDialoguePop();
                this._enterPhase('CUTSCENE_CRY');
              }
            }
          }
        } else {
          // Chế độ 1 về cuối
          if (this.phaseTimer >= 3.85) {
            this._playLagReasonSfx(this.lagReason);
            this._enterPhase('CUTSCENE_SANDAL');
          }
        }
        break;
      case 'CUTSCENE_SANDAL':
        if (this.phaseTimer >= 2.8) {
          marchAudio.playDialoguePop();
          this._enterPhase('CUTSCENE_CRY');
        }
        break;
      case 'CUTSCENE_CRY':
        if (this.phaseTimer >= 2.6) {
          this._enterFinaleRun();
        }
        break;
      case 'FINALE_RUN':
        this._updateFinaleRun(dt, viewWidth, viewHeight);
        break;
      case 'FINISHED':
        this._updateConfetti(dt, viewWidth, viewHeight);
        break;
      default:
        break;
    }

    this._updateParticles(dt, viewWidth, viewHeight);
    this._updateCamera(dt, viewWidth);

    if (this.time - this.lastLeaderboardPush >= 0.22) {
      this.lastLeaderboardPush = this.time;
      this.callbacks.onRankingUpdate?.(this.getSortedRanking(), this.getTeamRanking());
    }
  }

  _enterPhase(nextPhase) {
    this.phase = nextPhase;
    this.phaseTimer = 0;
    this._notifyState();
  }

  _updateIntro() {
    this.targetCameraX = Math.max(0, WORLD_CONFIG.START_X - 180);
    this.targetCameraZoom = 1.02;

    if (this.phaseTimer > 0.95 && !this.triggered.introLine2) {
      this.triggered.introLine2 = true;
      this.showTitleCard = false;
      this.commanderSpeech =
        this.selectionMode === 'team_4'
          ? '4 Tổ thi đua! Tổ nào lên đỉnh ĐẦU TIÊN sẽ giành cờ chiến thắng!'
          : this.selectionMode === 'first_1'
          ? 'Ai về đỉnh núi ĐẦU TIÊN... nhận phần thưởng!'
          : this.selectionMode === 'last_3'
          ? '3 bạn về sau cùng... cùng nhận nhiệm vụ lên bảng!'
          : 'Ai về sau cùng... nhận nhiệm vụ lên bảng!';
      marchAudio.playDialoguePop();
    }
    if (this.phaseTimer > 1.95 && !this.triggered.introReply) {
      this.triggered.introReply = true;
      this.squadSpeech = 'Rõ!';
      this.soldiers.forEach((s) => {
        s.animState = 'salute';
      });
      marchAudio.playDialoguePop();
    }
    if (this.phaseTimer > 2.65 && !this.triggered.introGo) {
      this.triggered.introGo = true;
      this.squadSpeech = '';
      this.commanderSpeech = 'Hành quân!';
      this.commander.facing = 1;
      marchAudio.playWhistleStart();
    }
    if (this.phaseTimer > 3.2) {
      this.commanderSpeech = '';
      this.soldiers.forEach((s) => {
        s.animState = 'march';
      });
      this.commander.animState = 'march';
      this._enterPhase('MARCH');
    }
  }

  _updateMarch(dt, viewWidth, viewHeight) {
    const leadX = this.commander.x;
    const inRainZone =
      leadX >= WORLD_CONFIG.RAIN_START_X && leadX <= WORLD_CONFIG.RAIN_END_X;
    const targetRain = inRainZone ? 0.92 : 0;
    this.rainIntensity += (targetRain - this.rainIntensity) * Math.min(1, dt * 2.2);

    // ===== SỰ KIỆN VÙNG 1: ĐÁ LỞ / DỐC TRƠN / BÒ QUA DÂY LEO RỪNG GIÀ =====
    const zone1TriggerX =
      this.zone1EventVariant === 'crawl_vines'
        ? WORLD_CONFIG.BRIDGE_END_X + 60
        : WORLD_CONFIG.BRIDGE_START_X + 210;

    if (leadX >= zone1TriggerX && !this.triggered.zone1Event) {
      this.triggered.zone1Event = true;
      if (this.zone1EventVariant === 'landslide') {
        this.bannerText = 'Đá lở! Cẩn thận!';
        this.bannerTimer = 2.4;
        this.shakeAmount = 5.5;
        this._emitEventToast('🪨 Đá lở cả đoàn nhảy tránh!');
        marchAudio.playLandslideAndJump();
        this._spawnBoulders(viewHeight);
        this.soldiers.forEach((s) => {
          s.jumpVy = -260 - Math.random() * 80;
          s.animState = 'jump';
        });
      } else if (this.zone1EventVariant === 'slippery') {
        this.bannerText = 'Dốc trơn! Bám chắc nào!';
        this.bannerTimer = 2.4;
        this._emitEventToast('💦 Dốc trơn vài chiến sĩ trượt nhẹ!');
        marchAudio.playLandslideAndJump();
        this.soldiers.forEach((s, idx) => {
          if (idx % 3 === 0) {
            s.jumpVy = -190;
            s.animState = 'slip';
          }
        });
      } else if (this.zone1EventVariant === 'crawl_vines') {
        this.bannerText = 'Bò qua dây leo rừng già!';
        this.bannerTimer = 2.6;
        this.commanderSpeech = 'Cúi thấp đầu! Chui qua dây leo!';
        this._emitEventToast('🌿 Cả đoàn cúi khom bò qua dây leo rừng già!');
        marchAudio.playVineRustle();
        setTimeout(() => {
          if (this.phase === 'MARCH') this.commanderSpeech = '';
        }, 2000);
      }
    }

    // ===== SỰ KIỆN VÙNG 2: BẦY KHỈ / UỐNG NƯỚC BÊN SUỐI / TÉ NƯỚC TÕM / CẦM NGƯỢC BẢN ĐỒ =====
    if (leadX >= WORLD_CONFIG.CANYON_EVENT_X && !this.triggered.zone2Event) {
      this.triggered.zone2Event = true;
      this.zone2EventStart = this.time;

      if (this.zone2EventVariant === 'splash') {
        this.bannerText = 'TÕM!';
        this.bannerTimer = 1.6;
        this.commander.animState = 'slip';
        this.commander.jumpVy = -180;
        this._spawnWaterSplash(
          this.commander.x,
          getTerrainGroundY(this.commander.x, viewHeight)
        );
        marchAudio.playWaterSplash();
        this._emitEventToast('🌊 Chỉ huy trượt vũng nước kêu TÕM!');
      } else if (this.zone2EventVariant === 'wrong_map') {
        this.isHoldingMap = true;
        this.commanderSpeech = 'Theo bản đồ... rẽ trái!';
        marchAudio.playDialoguePop();
        this.soldiers.forEach((s) => {
          s.facing = -1;
        });
        this.commander.facing = -1;
      } else if (this.zone2EventVariant === 'monkeys') {
        this.bannerText = 'Gặp bầy khỉ trêu đoàn!';
        this.bannerTimer = 2.5;
        this.commanderSpeech = 'Ôi! Bầy khỉ rừng trêu đoàn kìa!';
        this._emitEventToast('🐒 Gặp bầy khỉ rừng đu dây trêu chọc cả đoàn!');
        marchAudio.playMonkeyChatter();
        const groundY = getTerrainGroundY(this.commander.x, viewHeight);
        this.monkeys = [
          { x: this.commander.x + 65, y: groundY - 72 },
          { x: this.commander.x - 45, y: groundY - 88 },
          { x: this.commander.x - 165, y: groundY - 76 },
        ];
      } else if (this.zone2EventVariant === 'water_break') {
        this.bannerText = 'Nghỉ uống nước bên suối!';
        this.bannerTimer = 2.5;
        this.commanderSpeech = 'Khát quá! Nghỉ uống nước bên suối nào!';
        this._emitEventToast('💧 Cả đoàn dừng nghỉ uống nước mát bên suối!');
        marchAudio.playWaterDrink();
        this.commander.animState = 'drink';
        this.soldiers.forEach((s) => {
          s.animState = 'drink';
        });
      }
    }

    // Xử lý nhịp chuyển của Sự kiện vùng 2 (~2.5s rồi đi tiếp)
    let canyonPause = false;
    if (this.triggered.zone2Event && !this.triggered.zone2Step3) {
      const elapsed = this.time - this.zone2EventStart;
      canyonPause = elapsed < 2.55;

      if (this.zone2EventVariant === 'splash') {
        if (elapsed > 0.75 && !this.triggered.zone2Step2) {
          this.triggered.zone2Step2 = true;
          this.commander.animState = 'idle';
          this.commanderSpeech = 'Hi hi! Ướt hết rồi!';
          marchAudio.playPlayfulGiggle();
        }
        if (elapsed > 1.8 && !this.triggered.zone2Step3) {
          this.triggered.zone2Step3 = true;
          this.commanderSpeech = 'Không sao... đi tiếp nào!';
          marchAudio.playDialoguePop();
          setTimeout(() => {
            if (this.phase === 'MARCH') this.commanderSpeech = '';
          }, 1200);
        }
      } else if (this.zone2EventVariant === 'wrong_map') {
        if (elapsed > 1.0 && !this.triggered.zone2Step2) {
          this.triggered.zone2Step2 = true;
          this.commanderSpeech = 'Ơ... cầm ngược bản đồ!';
          this.squadSpeech = 'Hi hi hi!';
          this._emitEventToast('🗺️ Anh Chỉ huy cầm ngược bản đồ, cả đoàn quay đầu!');
          marchAudio.playPlayfulGiggle();
        }
        if (elapsed > 2.1 && !this.triggered.zone2Step3) {
          this.triggered.zone2Step3 = true;
          this.isHoldingMap = false;
          this.squadSpeech = '';
          this.commanderSpeech = 'Rẽ phải! Hành quân!';
          this.commander.facing = 1;
          this.soldiers.forEach((s) => {
            s.facing = 1;
          });
          marchAudio.playDialoguePop();
          setTimeout(() => {
            if (this.phase === 'MARCH') this.commanderSpeech = '';
          }, 1100);
        }
      } else if (this.zone2EventVariant === 'monkeys') {
        if (elapsed > 1.05 && !this.triggered.zone2Step2) {
          this.triggered.zone2Step2 = true;
          this.squadSpeech = 'Hi hi! Chào các bạn khỉ!';
          marchAudio.playPlayfulGiggle();
        }
        if (elapsed > 2.2 && !this.triggered.zone2Step3) {
          this.triggered.zone2Step3 = true;
          this.squadSpeech = '';
          this.commanderSpeech = 'Tạm biệt khỉ nhé! Đi tiếp nào!';
          this.monkeys = [];
          marchAudio.playDialoguePop();
          setTimeout(() => {
            if (this.phase === 'MARCH') this.commanderSpeech = '';
          }, 1100);
        }
      } else if (this.zone2EventVariant === 'water_break') {
        if (elapsed > 1.15 && !this.triggered.zone2Step2) {
          this.triggered.zone2Step2 = true;
          this.squadSpeech = 'Mát quá đi thôi!';
          marchAudio.playDialoguePop();
        }
        if (elapsed > 2.25 && !this.triggered.zone2Step3) {
          this.triggered.zone2Step3 = true;
          this.squadSpeech = '';
          this.commanderSpeech = 'Đủ năng lượng rồi! Hành quân!';
          this.commander.animState = 'march';
          this.soldiers.forEach((s) => {
            s.animState = 'march';
          });
          marchAudio.playWhistleStart();
          setTimeout(() => {
            if (this.phase === 'MARCH') this.commanderSpeech = '';
          }, 1100);
        }
      }
    }

    // ===== SỰ KIỆN VÙNG 3: MƯA RỪNG TRÊN RUỘNG BẬC THANG =====
    if (leadX >= WORLD_CONFIG.RAIN_START_X && !this.triggered.rainEvent) {
      this.triggered.rainEvent = true;
      this.bannerText = 'Mưa rừng! Đi tiếp nào!';
      this.bannerTimer = 2.6;
      this._emitEventToast('🌧️ Mưa rừng, đường trơn, cả đoàn đi chậm lại.');
      marchAudio.setMood('rain');
      marchAudio.startRainAmbience();
    }

    if (leadX >= WORLD_CONFIG.RAIN_END_X - 240 && !this.triggered.summitCallout) {
      this.triggered.summitCallout = true;
      this.commanderSpeech = 'Đỉnh núi kia rồi! Cố lên nào!';
      marchAudio.playDialoguePop();
      marchAudio.stopRainAmbience();
      marchAudio.setMood('march');
      setTimeout(() => {
        if (this.phase === 'MARCH') this.commanderSpeech = '';
      }, 1800);
    }

    // Phụ đề leo dốc theo chế độ chọn (KHÔNG bao giờ lộ tên khi chọn 1/3 em về cuối!)
    if (leadX >= WORLD_CONFIG.UPHILL_START_X + 100 && !this.triggered.lagNotice) {
      this.triggered.lagNotice = true;
      if (this.selectionMode === 'team_4') {
        this._emitSubtitle(
          `🚩 Gay cấn quá! 4 Tổ đang tăng tốc leo dốc, ${this.winningTeamMeta?.name} đang bứt phá mạnh mẽ!`
        );
      } else if (this.selectionMode === 'first_1') {
        this._emitSubtitle(
          `⚡ Chiến sĩ ${this.chosenStudent?.shortName} đang bứt tốc dẫn đầu lên đỉnh núi!`
        );
      } else if (this.selectionMode === 'last_3') {
        this._emitSubtitle('🌫️ Sương mù dày quá! Hình như có 3 đồng chí bị tụt lại phía sau... Ai đây nhỉ?!');
      } else {
        this._emitSubtitle('🌫️ Sương mù dày quá! Hình như có một đồng chí bị tụt lại phía sau... Ai đây nhỉ?!');
      }
    }

    const isEventActive = this.bannerTimer > 0 || canyonPause;
    this.targetCameraZoom = isEventActive
      ? 1.08
      : leadX > WORLD_CONFIG.UPHILL_START_X
      ? 1.05
      : 1.0;

    // Di chuyển Anh Chỉ Huy
    const rainSlow = inRainZone ? 0.72 : 1.0;
    const uphillSlow = leadX > WORLD_CONFIG.UPHILL_START_X ? 0.84 : 1.0;
    const commanderGoalX = WORLD_CONFIG.FLAG_X - 38;
    const cmdInVines =
      this.vineZone &&
      this.commander.x >= this.vineZone.startX - 20 &&
      this.commander.x <= this.vineZone.endX + 10;

    if (!canyonPause && this.commander.x < commanderGoalX) {
      const cSpeed = 258 * rainSlow * uphillSlow * (cmdInVines ? 0.68 : 1);
      this.commander.x = Math.min(commanderGoalX, this.commander.x + cSpeed * dt);
      this.commander.stridePhase += dt * (cSpeed / 25);
      if (this.commander.jumpY === 0) {
        this.commander.animState = cmdInVines ? 'crawl' : 'march';
      }
    } else if (this.commander.x >= commanderGoalX) {
      this.commander.animState = 'idle';
      this.commander.facing = -1;
      if (!this.flagPlanted) {
        this.flagPlanted = true;
        this.commander.flagPlanted = true;
        this.commanderSpeech =
          this.selectionMode === 'team_4'
            ? `Chúc mừng ${this.winningTeamMeta?.name} về đỉnh ĐẦU TIÊN!`
            : this.selectionMode === 'first_1'
            ? `Chúc mừng ${this.chosenStudent?.shortName} về nhất!`
            : 'Tới đỉnh rồi! Cắm cờ!';
        marchAudio.playDialoguePop();
      }
    } else if (canyonPause && this.commander.jumpY === 0) {
      if (this.zone2EventVariant !== 'water_break') this.commander.animState = 'idle';
    }

    // Vật lý nhảy Chỉ huy
    if (this.commander.jumpY < 0 || this.commander.jumpVy !== 0) {
      this.commander.jumpY += this.commander.jumpVy * dt;
      this.commander.jumpVy += 720 * dt;
      if (this.commander.jumpY >= 0) {
        this.commander.jumpY = 0;
        this.commander.jumpVy = 0;
      }
    }

    // Di chuyển toàn bộ chiến sĩ
    let arrivedCount = 0;
    const isSecretMode = this.selectionMode === 'last_1' || this.selectionMode === 'last_3';
    const neededForSummit =
      isSecretMode
        ? Math.max(1, this.soldiers.length - this.chosenStudents.length)
        : this.soldiers.length;

    // Tính dao động tốc độ kịch tính cho từng Tổ trong chế độ 4 Tổ thi đua
    const teamWaveMap = {
      1: Math.sin(this.time * 1.45 + 0.2) * 34,
      2: Math.sin(this.time * 1.55 + 1.9) * 34,
      3: Math.sin(this.time * 1.4 + 3.4) * 34,
      4: Math.sin(this.time * 1.6 + 4.9) * 34,
    };

    this.soldiers.forEach((s) => {
      if (s.jumpY < 0 || s.jumpVy !== 0) {
        s.jumpY += s.jumpVy * dt;
        s.jumpVy += 760 * dt;
        if (s.jumpY >= 0) {
          s.jumpY = 0;
          s.jumpVy = 0;
          s.animState = canyonPause ? 'idle' : 'march';
        }
      }

      if (canyonPause) {
        if (s.jumpY === 0 && this.zone2EventVariant !== 'water_break') {
          s.animState = 'idle';
        }
        return;
      }

      const inVines =
        this.vineZone &&
        s.x >= this.vineZone.startX - 20 &&
        s.x <= this.vineZone.endX + 10;

      // CHẾ ĐỘ 1 & 2 (1 hoặc 3 em về cuối): Giữ hòa lẫn trong đội hình cho tới cơn mưa rừng -> tụt bí mật không lộ tên!
      if (s.isChosen && isSecretMode) {
        const startLagX = WORLD_CONFIG.RAIN_START_X + 260 - s.chosenSlot * 28;
        let chosenSpeed;
        if (s.x < startLagX) {
          // Chạy hòa lẫn hoàn toàn ở giữa đoàn (không đứng cuối, không có dáng mệt)
          const midWave = Math.sin(this.time * 2.0 + s.seed * 3.5) * 28;
          const desiredX = this.commander.x - 190 - s.chosenSlot * 24;
          chosenSpeed = Math.max(
            155,
            Math.min(285, (desiredX - s.x) * 1.35 + (242 + midWave) * rainSlow)
          );
          if (s.jumpY === 0) s.animState = inVines ? 'crawl' : 'march';
          s.isSecretlyLagging = false;
          s.secretOpacity = 1;
          s.displayX = s.x + chosenSpeed * dt;
        } else {
          // Bước vào màn mưa rừng: lặng lẽ tụt lại phía sau & ẩn tên để giữ hồi hộp tuyệt đối tới lúc soi Ống Nhòm!
          chosenSpeed = Math.max(
            26,
            62 * rainSlow * (s.x > WORLD_CONFIG.UPHILL_START_X ? 0.5 : 0.78)
          );
          if (s.jumpY === 0) s.animState = 'tired';
          s.isSecretlyLagging = true;
          s.secretOpacity = Math.max(0.18, s.secretOpacity - dt * 0.65);
          // Giữ displayX bám sát giữa đoàn để Bảng Hành Quân bên trái không bị lộ tên sớm
          s.displayX = Math.min(
            WORLD_CONFIG.SUMMIT_START_X - 40,
            s.displayX + 230 * rainSlow * uphillSlow * dt
          );
        }
        s.x = Math.min(
          WORLD_CONFIG.UPHILL_START_X + 180 - s.chosenSlot * 36,
          s.x + chosenSpeed * dt
        );
        s.stridePhase += dt * (chosenSpeed / 26);
        this._maybeSpawnDust(s, viewHeight);
        return;
      }

      // CHẾ ĐỘ 4 (Hành quân 4 Tổ thi đua): 4 Tổ rượt đuổi nhau, Tổ Quán Quân bứt phá leo dốc về đích đầu tiên!
      if (this.selectionMode === 'team_4') {
        if (s.x < s.summitTargetX) {
          const tWave = teamWaveMap[Number(s.team_group) || 1] || 0;
          const individualJitter = Math.sin(this.time * 2.3 + s.seed * 4) * 16;
          const inFinalSprint = s.x > WORLD_CONFIG.TERRACE_START_X + 180;
          const teamBoost = inFinalSprint
            ? s.isChosen
              ? 1.2
              : 0.9
            : 1.0;
          const catchupPull = (this.commander.x - 240 - s.x) * 0.45;
          const speed = Math.max(
            155,
            Math.min(
              340,
              (244 + tWave + individualJitter + catchupPull) *
                teamBoost *
                rainSlow *
                uphillSlow *
                (inVines ? 0.68 : 1)
            )
          );
          s.x = Math.min(s.summitTargetX, s.x + speed * dt);
          s.displayX = s.x;
          s.stridePhase += dt * (speed / 25);
          if (s.jumpY === 0) s.animState = inVines ? 'crawl' : 'march';
          this._maybeSpawnDust(s, viewHeight);
        } else {
          s.reachedSummit = true;
          s.animState = 'celebrate';
          s.facing = s.isChosen ? -1 : 1;
          arrivedCount += 1;
        }
        return;
      }

      // CHẾ ĐỘ 3 (Về nhất nhận thưởng): Chiến sĩ được chọn bứt tốc vọt lên dẫn đầu từ ruộng bậc thang!
      if (s.isChosen && this.selectionMode === 'first_1') {
        if (s.x < s.summitTargetX) {
          const surge = s.x > WORLD_CONFIG.TERRACE_START_X ? 1.24 : 1.03;
          const speed = Math.min(
            345,
            262 * surge * rainSlow * uphillSlow * (inVines ? 0.7 : 1)
          );
          s.x = Math.min(s.summitTargetX, s.x + speed * dt);
          s.displayX = s.x;
          s.stridePhase += dt * (speed / 24);
          if (s.jumpY === 0) s.animState = inVines ? 'crawl' : 'march';
          this._maybeSpawnDust(s, viewHeight);
        } else {
          s.reachedSummit = true;
          s.animState = 'celebrate';
          s.facing = -1;
          arrivedCount += 1;
        }
        return;
      }

      // Các chiến sĩ còn lại chạy đều lên đỉnh
      if (s.x < s.summitTargetX) {
        const waveBoost = Math.sin(this.time * 2.1 + s.seed * 4) * 32;
        const catchupPull = (this.commander.x - 265 - s.x) * 0.55;
        const modeCap = this.selectionMode === 'first_1' && s.x > WORLD_CONFIG.TERRACE_START_X ? 0.91 : 1.0;
        const speed = Math.max(
          160,
          Math.min(305, (246 + waveBoost + catchupPull) * modeCap * rainSlow * uphillSlow * (inVines ? 0.68 : 1))
        );
        s.x = Math.min(s.summitTargetX, s.x + speed * dt);
        s.displayX = s.x;
        s.stridePhase += dt * (speed / 26);
        if (s.jumpY === 0) s.animState = inVines ? 'crawl' : 'march';
        this._maybeSpawnDust(s, viewHeight);
      } else {
        s.reachedSummit = true;
        s.animState = 'celebrate';
        s.facing = 1;
        arrivedCount += 1;
      }
    });

    // Kiểm tra hoàn thành chặng lên đỉnh
    if (this.flagPlanted && arrivedCount >= neededForSummit && !this.triggered.summitReached) {
      this.triggered.summitReached = true;

      if (this.selectionMode === 'team_4') {
        const tName = this.winningTeamMeta?.name || 'Tổ 1';
        const tFlag = this.winningTeamMeta?.flagLabel || '';
        this._emitSubtitle(
          `🏆 ${tName} (${tFlag}) xuất sắc về đỉnh núi ĐẦU TIÊN! Chuẩn bị trả lời câu hỏi cộng sao cả Tổ!`
        );
        this._emitEventToast(`🚩 ${tName} (${tFlag}) về nhất chặng hành quân!`);
        this.soldiers.forEach((s) => {
          s.animState = 'celebrate';
        });
        this.commander.animState = 'celebrate';
        this._spawnConfetti(viewWidth);
        marchAudio.setMood('victory');
        marchAudio.playApplauseAndVictory();
        this.triggered.finaleClap = true;
        this.finaleArrivedAt = 0;
        this._enterPhase('FINALE_RUN');
      } else if (this.selectionMode === 'first_1') {
        // Về nhất nhận thưởng: tung hoa ăn mừng ngay trên đỉnh núi!
        this._emitSubtitle(
          `🏆 Chiến sĩ ${this.chosenStudent?.name} xuất sắc về đỉnh núi ĐẦU TIÊN nhận thưởng!`
        );
        this._emitEventToast(`🏆 Quán quân về nhất: ${this.chosenStudent?.name}!`);
        this.soldiers.forEach((s) => {
          s.animState = 'celebrate';
        });
        this.commander.animState = 'celebrate';
        this._spawnConfetti(viewWidth);
        marchAudio.setMood('victory');
        marchAudio.playApplauseAndVictory();
        this.triggered.finaleClap = true;
        this.finaleArrivedAt = 0;
        this._enterPhase('FINALE_RUN');
      } else {
        this.soldiers.forEach((s) => {
          if (!s.isChosen) s.animState = 'idle';
        });
        this._enterPhase('SUMMIT_COUNT');
      }
    }
  }

  _updateSummitCount() {
    this.targetCameraZoom = 1.07;

    if (this.phaseTimer > 0.3 && !this.triggered.countStep1) {
      this.triggered.countStep1 = true;
      this.commanderSpeech = 'Điểm quân! Một, hai, ba...';
      marchAudio.playDialoguePop();
    }
    if (this.phaseTimer > 1.55 && !this.triggered.countStep2) {
      this.triggered.countStep2 = true;
      const present = Math.max(1, this.soldiers.length - this.chosenStudents.length);
      this.commanderSpeech = `...${Math.max(1, present - 1)}, ${present}...`;
      marchAudio.playDialoguePop();
    }
    if (this.phaseTimer > 2.75 && !this.triggered.countMissing) {
      this.triggered.countMissing = true;
      this.commanderSpeech =
        this.chosenStudents.length > 1
          ? `Thiếu ${this.chosenStudents.length} đồng chí!`
          : 'Thiếu một đồng chí!';
      marchAudio.setMood('suspense');
      marchAudio.playBinocularSting();
    }
    if (this.phaseTimer > 3.75) {
      this.commanderSpeech = '';
      this._enterPhase('CUTSCENE_BINOCULARS');
    }
  }

  _enterFinaleRun() {
    this.soldiers.forEach((s) => {
      if (s.isChosen) {
        s.x = WORLD_CONFIG.SUMMIT_START_X - 240 - s.chosenSlot * 44;
        s.animState = 'cry';
        s.facing = 1;
      } else {
        s.animState = 'celebrate';
        s.facing = -1;
      }
    });
    this.commander.animState = 'celebrate';
    this.commander.facing = -1;

    const namesText = this.chosenStudents.map((s) => s.name).join(', ');
    const reasonHint =
      this.chosenStudents.length > 1
        ? ' (mỗi bạn một lý do siêu hài!)'
        : this.lagReason?.toastTag
        ? ` (vì ${this.lagReason.toastTag})`
        : '';
    this._emitSubtitle(
      this.chosenStudents.length > 1
        ? `Cả đoàn vỗ tay đón ${this.chosenStudents.length} chiến sĩ từ 3 hướng rừng chạy về đích!`
        : `Cả đoàn vỗ tay đón chiến sĩ về đích${reasonHint}!`
    );
    this._emitEventToast(
      `${this.lagReason?.icon || '🎖️'} ${namesText} nhận nhiệm vụ${reasonHint}!`
    );
    marchAudio.setMood('victory');
    marchAudio.playApplauseAndVictory();
    this._enterPhase('FINALE_RUN');
  }

  _updateFinaleRun(dt, viewWidth, viewHeight) {
    this.targetCameraZoom = 1.06;

    if (this.selectionMode !== 'first_1' && this.selectionMode !== 'team_4') {
      let allChosenIn = true;
      this.soldiers.forEach((s) => {
        if (!s.isChosen) return;
        s.isSecretlyLagging = false;
        s.secretOpacity = 1;
        if (s.x < s.summitTargetX) {
          allChosenIn = false;
          s.x = Math.min(s.summitTargetX, s.x + 178 * dt);
          s.displayX = s.x;
          s.stridePhase += dt * 9.5;
          this._maybeSpawnDust(s, viewHeight);
        } else {
          s.animState = 'celebrate';
          s.facing = 1;
        }
      });

      if (allChosenIn && !this.triggered.finaleClap) {
        this.triggered.finaleClap = true;
        this.finaleArrivedAt = this.phaseTimer;
        this._spawnConfetti(viewWidth);
      }
    }

    this._updateConfetti(dt, viewWidth, viewHeight);

    if (
      this.triggered.finaleClap &&
      this.finaleArrivedAt !== null &&
      this.phaseTimer - this.finaleArrivedAt > 1.75
    ) {
      this._enterPhase('FINISHED');
      this.callbacks.onFinished?.(
        this.chosenStudents,
        this.selectionMode,
        this.winningTeamMeta,
        this.lagReason
      );
    }
  }

  _spawnBoulders(viewHeight) {
    for (let i = 0; i < 6; i++) {
      this.boulders.push({
        x: WORLD_CONFIG.BRIDGE_START_X + 70 + i * 78,
        y: -30 - i * 45,
        vx: -40 - Math.random() * 45,
        vy: 140 + Math.random() * 80,
        r: 13 + (i % 3) * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: -4.5,
        bounces: 0,
        groundRef: viewHeight * 0.77,
      });
    }
  }

  _spawnWaterSplash(worldX, groundY) {
    for (let i = 0; i < 24; i++) {
      const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const spd = 95 + Math.random() * 145;
      this.splashDrops.push({
        x: worldX + (Math.random() - 0.5) * 20,
        y: groundY - 4,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 3 + Math.random() * 4.2,
        alpha: 1,
      });
    }
  }

  _maybeSpawnDust(soldier, viewHeight) {
    if (Math.random() > 0.16) return;
    if (this.dustPuffs.length > 75) return;
    const gy = getTerrainGroundY(soldier.x, viewHeight) + soldier.laneOffsetY;
    this.dustPuffs.push({
      x: soldier.x - soldier.facing * 8,
      y: gy - 1,
      vx: -soldier.facing * (14 + Math.random() * 16),
      vy: -8 - Math.random() * 14,
      size: 3.5 + Math.random() * 4.5,
      alpha: 0.85,
    });
  }

  _spawnConfetti(viewWidth) {
    const palette = ['#EF4444', '#FACC15', '#22C55E', '#38BDF8', '#F97316', '#FFFFFF'];
    for (let i = 0; i < 95; i++) {
      this.confetti.push({
        x: Math.random() * viewWidth,
        y: -20 - Math.random() * 240,
        vx: (Math.random() - 0.5) * 90,
        vy: 75 + Math.random() * 115,
        w: 6 + Math.random() * 5,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        color: palette[i % palette.length],
      });
    }
  }

  _updateConfetti(dt, viewWidth, viewHeight) {
    this.confetti.forEach((c) => {
      c.x += c.vx * dt + Math.sin(this.time * 4 + c.rot) * 18 * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      if (c.y > viewHeight + 25) {
        c.y = -15;
        c.x = Math.random() * viewWidth;
      }
    });
  }

  _updateParticles(dt, viewWidth, viewHeight) {
    this.leaves.forEach((leaf) => {
      leaf.x += (leaf.vx - (this.phase === 'MARCH' ? 28 : 0)) * dt;
      leaf.y += (leaf.vy + Math.sin(this.time * 2.5 + leaf.rot) * 12) * dt;
      leaf.rot += leaf.vrot * dt;
      if (leaf.x < -20 || leaf.y > viewHeight + 20) {
        leaf.x = viewWidth + Math.random() * 160;
        leaf.y = Math.random() * viewHeight * 0.55;
      }
    });

    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const p = this.dustPuffs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size += dt * 7;
      p.alpha -= dt * 1.45;
      if (p.alpha <= 0) this.dustPuffs.splice(i, 1);
    }

    for (let i = this.boulders.length - 1; i >= 0; i--) {
      const b = this.boulders[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 640 * dt;
      b.rot += b.vrot * dt;
      const gY = getTerrainGroundY(b.x, viewHeight);
      if (b.y + b.r > gY && b.bounces < 2) {
        b.y = gY - b.r;
        b.vy = -b.vy * 0.48;
        b.bounces += 1;
      }
      if (b.y > viewHeight + 80) this.boulders.splice(i, 1);
    }

    for (let i = this.splashDrops.length - 1; i >= 0; i--) {
      const d = this.splashDrops[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 520 * dt;
      d.alpha -= dt * 1.35;
      if (d.alpha <= 0) this.splashDrops.splice(i, 1);
    }
  }

  _updateCamera(dt, viewWidth) {
    if (
      this.phase === 'SUMMIT_COUNT' ||
      this.phase === 'FINALE_RUN' ||
      this.phase === 'FINISHED'
    ) {
      this.targetCameraX = Math.max(0, WORLD_CONFIG.FLAG_X - viewWidth * 0.86);
    } else if (this.phase === 'MARCH') {
      this.targetCameraX = Math.max(
        0,
        Math.min(
          WORLD_CONFIG.WORLD_END_X - viewWidth,
          this.commander.x - viewWidth * 0.74
        )
      );
    }

    const followEase = 1 - Math.exp(-dt * 4.2);
    this.cameraX += (this.targetCameraX - this.cameraX) * followEase;

    const zoomEase = 1 - Math.exp(-dt * 2.8);
    this.cameraZoom += (this.targetCameraZoom - this.cameraZoom) * zoomEase;
  }

  skipToCutscenes() {
    this.rainIntensity = 0;
    this.monkeys = [];
    marchAudio.stopRainAmbience();
    this.flagPlanted = true;
    this.commander.flagPlanted = true;
    this.commander.x = WORLD_CONFIG.FLAG_X - 38;
    this.commander.facing = -1;

    if (this.selectionMode === 'first_1' || this.selectionMode === 'team_4') {
      this.soldiers.forEach((s) => {
        s.x = s.summitTargetX;
        s.displayX = s.x;
        s.reachedSummit = true;
        s.animState = 'celebrate';
      });
      this.cameraX = Math.max(0, WORLD_CONFIG.FLAG_X - 900);
      this._spawnConfetti(1000);
      marchAudio.setMood('victory');
      marchAudio.playApplauseAndVictory();
      this.triggered.finaleClap = true;
      this.finaleArrivedAt = 0;
      this._enterPhase('FINALE_RUN');
      return;
    }

    this.soldiers.forEach((s) => {
      if (!s.isChosen) {
        s.x = s.summitTargetX;
        s.reachedSummit = true;
        s.animState = 'idle';
      }
    });
    this.cameraX = Math.max(0, WORLD_CONFIG.FLAG_X - 900);
    marchAudio.setMood('suspense');
    marchAudio.playBinocularSting();
    this._enterPhase('CUTSCENE_BINOCULARS');
  }
}
