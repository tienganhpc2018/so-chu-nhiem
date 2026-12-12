// Christmas Audio Manager (Web Audio API Synthesizer + Custom Audio Upload + Audio Ducking)
// Không cần file MP3 ngoài vẫn có trọn bộ nhạc nền Giáng sinh, chuông tuần lộc, đếm ngược, pháo tay & mở quà!
// Chỉ khởi tạo sau tương tác người dùng và dừng sạch 100% khi đóng game.

class ChristmasAudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.compressor = null;

    this.bgmEnabled = true;
    this.sfxEnabled = true;
    this.countdownBeepEnabled = true;
    this.voiceEnabled = false;

    this.musicVolume = 0.55;
    this.sfxVolume = 0.75;
    this.voiceVolume = 0.85;

    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmTempo = 1.0; // 1.0 bình thường, 1.28 khi Final Sprint
    this.bgmMode = 'idle'; // 'idle' | 'ready' | 'race' | 'sprint' | 'victory'
    this.customBgmAudio = null;
    this.customBgmUrl = null;
  }

  _ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.ratio.value = 6;
      this.compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;
      this.masterGain.connect(this.compressor);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.bgmEnabled ? this.musicVolume * 0.42 : 0;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? this.sfxVolume * 0.75 : 0;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  applySettings(prefs = {}) {
    if (prefs.bgmEnabled !== undefined) this.bgmEnabled = Boolean(prefs.bgmEnabled);
    if (prefs.sfxEnabled !== undefined) this.sfxEnabled = Boolean(prefs.sfxEnabled);
    if (prefs.countdownBeepEnabled !== undefined) {
      this.countdownBeepEnabled = Boolean(prefs.countdownBeepEnabled);
    }
    if (prefs.voiceAnnounceEnabled !== undefined) {
      this.voiceEnabled = Boolean(prefs.voiceAnnounceEnabled);
    }
    if (prefs.musicVolume !== undefined) this.musicVolume = Number(prefs.musicVolume);
    if (prefs.sfxVolume !== undefined) this.sfxVolume = Number(prefs.sfxVolume);
    if (prefs.voiceVolume !== undefined) this.voiceVolume = Number(prefs.voiceVolume);

    this._syncGains();
  }

  _syncGains() {
    if (this.musicGain && this.ctx) {
      const target = this.bgmEnabled ? this.musicVolume * 0.42 : 0;
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
    if (this.sfxGain && this.ctx) {
      const target = this.sfxEnabled ? this.sfxVolume * 0.75 : 0;
      this.sfxGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
    }
    if (this.customBgmAudio) {
      this.customBgmAudio.volume = this.bgmEnabled ? Math.min(1, Math.max(0, this.musicVolume)) : 0;
    }
  }

  // Tự giảm âm lượng nhạc nền khi phát giọng đọc hoặc âm thanh đặc biệt (Audio Ducking)
  duckMusic(durationMs = 1500) {
    if (!this.bgmEnabled) return;
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.14, now, 0.06);
      this.musicGain.gain.setTargetAtTime(
        this.bgmEnabled ? this.musicVolume * 0.42 : 0,
        now + durationMs / 1000,
        0.15
      );
    }
    if (this.customBgmAudio) {
      this.customBgmAudio.volume = this.musicVolume * 0.25;
      setTimeout(() => {
        if (this.customBgmAudio && this.bgmEnabled) {
          this.customBgmAudio.volume = this.musicVolume;
        }
      }, durationMs);
    }
  }

  setCustomBgmFile(file) {
    if (typeof window === 'undefined' || !file) return;
    if (this.customBgmAudio) {
      this.customBgmAudio.pause();
      this.customBgmAudio = null;
    }
    if (this.customBgmUrl) {
      URL.revokeObjectURL(this.customBgmUrl);
    }
    this.customBgmUrl = URL.createObjectURL(file);
    const audio = new Audio(this.customBgmUrl);
    audio.loop = true;
    audio.volume = this.bgmEnabled ? this.musicVolume : 0;
    this.customBgmAudio = audio;
  }

  clearCustomBgm() {
    if (this.customBgmAudio) {
      this.customBgmAudio.pause();
      this.customBgmAudio = null;
    }
    if (this.customBgmUrl) {
      URL.revokeObjectURL(this.customBgmUrl);
      this.customBgmUrl = null;
    }
  }

  _playTone(freq, startOffset, duration, type = 'triangle', gainVal = 0.22, bus = 'sfx') {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const dest = bus === 'music' ? this.musicGain : this.sfxGain;
    if (!dest) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // Nhạc nền Giáng sinh vui tươi nguyên bản (hợp âm + giai điệu chuông Jingle kiểu hộp nhạc)
  startBgm(mode = 'race') {
    this.bgmMode = mode;
    this.bgmTempo = mode === 'sprint' ? 1.28 : mode === 'ready' ? 0.85 : 1.0;

    if (this.customBgmAudio) {
      this.stopSynthBgm();
      this.customBgmAudio.playbackRate = mode === 'sprint' ? 1.12 : 1.0;
      this.customBgmAudio.volume = this.bgmEnabled ? this.musicVolume : 0;
      if (this.bgmEnabled) {
        this.customBgmAudio.play().catch(() => {});
      }
      return;
    }

    const ctx = this._ensureContext();
    if (!ctx) return;

    // Giai điệu Giáng sinh vui nhộn (C Major, nhịp 4/4)
    const melody = [
      659.25, 659.25, 659.25, 0,
      659.25, 659.25, 659.25, 0,
      659.25, 783.99, 523.25, 587.33,
      659.25, 0, 0, 0,
      698.46, 698.46, 698.46, 698.46,
      698.46, 659.25, 659.25, 659.25,
      659.25, 587.33, 587.33, 659.25,
      587.33, 0, 783.99, 0,
    ];
    const bass = [
      261.63, 0, 196.0, 0, 261.63, 0, 196.0, 0,
      261.63, 0, 196.0, 0, 261.63, 0, 196.0, 0,
      174.61, 0, 220.0, 0, 261.63, 0, 196.0, 0,
      196.0, 0, 246.94, 0, 196.0, 0, 196.0, 0,
    ];

    this.stopSynthBgm();
    const tick = () => {
      if (!this.bgmEnabled || this.bgmMode === 'idle') return;
      const idx = this.bgmStep % melody.length;
      const note = melody[idx];
      const bNote = bass[idx];
      const stepSec = 0.24 / this.bgmTempo;

      if (note > 0) {
        this._playTone(note, 0, stepSec * 0.9, 'triangle', 0.24, 'music');
        // Âm chuông lấp lánh nhẹ ở quãng 8
        this._playTone(note * 2, 0, stepSec * 0.45, 'sine', 0.06, 'music');
      }
      if (bNote > 0) {
        this._playTone(bNote, 0, stepSec * 1.1, 'sine', 0.16, 'music');
      }
      // Nhịp chuông xe tuần lộc nhẹ ở phách lẻ
      if (idx % 2 === 1 && (this.bgmMode === 'race' || this.bgmMode === 'sprint')) {
        this._playTone(3200 + (idx % 3) * 350, 0, 0.045, 'sine', 0.04, 'music');
      }

      this.bgmStep += 1;
      this.bgmTimer = setTimeout(tick, Math.round(stepSec * 1000));
    };

    tick();
  }

  stopSynthBgm() {
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  pauseBgm() {
    this.stopSynthBgm();
    if (this.customBgmAudio) {
      this.customBgmAudio.pause();
    }
  }

  stopAll() {
    this.bgmMode = 'idle';
    this.stopSynthBgm();
    if (this.customBgmAudio) {
      this.customBgmAudio.pause();
      this.customBgmAudio.currentTime = 0;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {}
    }
  }

  playCountdownBeep(isFinalGo = false) {
    if (!this.countdownBeepEnabled) return;
    if (isFinalGo) {
      this._playTone(880, 0, 0.16, 'triangle', 0.34, 'sfx');
      this._playTone(1174.66, 0.08, 0.3, 'triangle', 0.36, 'sfx');
    } else {
      this._playTone(660, 0, 0.13, 'sine', 0.28, 'sfx');
    }
  }

  playSleighBells() {
    if (!this.sfxEnabled) return;
    [2200, 2650, 3100, 2400, 2900, 3400].forEach((freq, i) => {
      this._playTone(freq, i * 0.055, 0.12, 'sine', 0.12, 'sfx');
    });
  }

  playSprintBoost() {
    if (!this.sfxEnabled) return;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this._playTone(f, i * 0.04, 0.12, 'triangle', 0.18, 'sfx');
    });
  }

  playVictoryFanfare() {
    if (!this.sfxEnabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.52, 0.64];
    notes.forEach((f, i) => {
      this._playTone(f, times[i], i === notes.length - 1 ? 0.55 : 0.18, 'triangle', 0.3, 'sfx');
    });
    this.playSleighBells();
  }

  playGiftOpen() {
    if (!this.sfxEnabled) return;
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
      this._playTone(f, i * 0.06, 0.22, 'sine', 0.24, 'sfx');
    });
  }

  playGiftPickup() {
    if (!this.sfxEnabled) return;
    // Âm thanh nhặt quà trên đường chạy trong trẻo, gọn nhẹ (không lấn át nhạc nền)
    this._playTone(987.77, 0, 0.07, 'sine', 0.16, 'sfx');
    this._playTone(1318.51, 0.05, 0.12, 'triangle', 0.18, 'sfx');
  }

  playCorrect() {
    if (!this.sfxEnabled) return;
    this._playTone(587.33, 0, 0.14, 'triangle', 0.28, 'sfx');
    this._playTone(880, 0.11, 0.28, 'triangle', 0.32, 'sfx');
  }

  playWrong() {
    if (!this.sfxEnabled) return;
    this._playTone(240, 0, 0.18, 'sawtooth', 0.16, 'sfx');
    this._playTone(190, 0.15, 0.26, 'sawtooth', 0.16, 'sfx');
  }

  // Đọc lời dẫn hoặc tên học sinh trên thiết bị (Web Speech API cục bộ, KHÔNG gửi dữ liệu ra ngoài)
  speakLocal(text, lang = 'vi-VN') {
    if (!this.voiceEnabled || typeof window === 'undefined' || !window.speechSynthesis || !text) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      this.duckMusic(2200);
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.volume = Math.min(1, Math.max(0, this.voiceVolume));
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch (e) {}
  }
}

export const christmasAudio = new ChristmasAudioManager();
