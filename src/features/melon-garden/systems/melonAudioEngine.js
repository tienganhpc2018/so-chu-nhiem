// Bộ quản lý âm thanh & lời khen cho Vườn Dưa Tri Thức MR HAI (V2.0)
// Hỗ trợ bật/tắt độc lập: Nhạc nền (bgmEnabled), Hiệu ứng âm thanh (sfxEnabled), Lời khen (praiseEnabled)
// Không cần file MP3 ngoài (Web Audio API nguyên bản + SpeechSynthesis tiếng Việt trên thiết bị)

class MelonAudioEngine {
  constructor() {
    this.ctx = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.settings = {
      bgmEnabled: false,
      sfxEnabled: true,
      praiseEnabled: true,
      // Khi điện thoại dùng Teacher Control Mode: ưu tiên phát trên Tivi nếu giáo viên bật chế độ Tivi
      muteLocalInController: false,
    };
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!this.ctx) {
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  applySettings(next = {}) {
    this.settings = { ...this.settings, ...next };
    if (this.settings.bgmEnabled && !this.settings.muteLocalInController) {
      this.startBgm();
    } else {
      this.stopBgm();
    }
  }

  playTone(freq, startOffset, duration, gainVal = 0.07, wave = 'sine') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + startOffset + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  }

  playNoiseBurst(startOffset, duration, gainVal = 0.04) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;

    const gain = ctx.createGain();
    gain.gain.value = gainVal;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(ctx.currentTime + startOffset);
  }

  startBgm() {
    if (this.bgmTimer || typeof window === 'undefined') return;
    // Giai điệu ngũ cung dân gian Việt Nam nhẹ nhàng, êm tai
    const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];
    this.bgmTimer = window.setInterval(() => {
      if (!this.settings.bgmEnabled || this.settings.muteLocalInController) return;
      try {
        const note = pentatonic[this.bgmStep % pentatonic.length];
        this.playTone(note, 0, 0.42, 0.022, 'sine');
        if (this.bgmStep % 4 === 0) {
          this.playTone(note / 2, 0, 0.65, 0.018, 'triangle');
        }
        this.bgmStep += 1;
      } catch {
        // Bỏ qua nếu chưa có tương tác người dùng
      }
    }, 680);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  playSfx(type) {
    if (!this.settings.sfxEnabled || this.settings.muteLocalInController) return;
    try {
      if (type === 'water') {
        this.playTone(540, 0, 0.08, 0.06, 'sine');
        this.playTone(780, 0.045, 0.1, 0.055, 'triangle');
        this.playTone(1040, 0.09, 0.09, 0.04, 'sine');
      } else if (type === 'stageUp') {
        this.playTone(523.25, 0, 0.11, 0.07, 'triangle');
        this.playTone(659.25, 0.08, 0.12, 0.075, 'triangle');
        this.playTone(783.99, 0.16, 0.16, 0.08, 'triangle');
        this.playTone(1046.5, 0.24, 0.22, 0.08, 'sine');
      } else if (type === 'flower') {
        this.playTone(659.25, 0, 0.12, 0.06, 'sine');
        this.playTone(880, 0.09, 0.14, 0.07, 'sine');
        this.playTone(1174.66, 0.18, 0.24, 0.07, 'triangle');
      } else if (type === 'ripe') {
        this.playTone(587.33, 0, 0.12, 0.08, 'triangle');
        this.playTone(739.99, 0.1, 0.12, 0.08, 'triangle');
        this.playTone(880, 0.2, 0.15, 0.09, 'triangle');
        this.playTone(1174.66, 0.3, 0.32, 0.09, 'sine');
      } else if (type === 'harvest') {
        // Kèn chiến thắng + tiếng vỗ tay rộn ràng
        this.playTone(523.25, 0, 0.12, 0.08, 'triangle');
        this.playTone(659.25, 0.08, 0.12, 0.08, 'triangle');
        this.playTone(783.99, 0.16, 0.14, 0.09, 'triangle');
        this.playTone(1046.5, 0.26, 0.34, 0.1, 'sine');
        // 6 nhịp vỗ tay ngắn nối tiếp
        for (let i = 0; i < 6; i += 1) {
          this.playNoiseBurst(0.18 + i * 0.09, 0.065, 0.045);
        }
      } else if (type === 'undo') {
        this.playTone(440, 0, 0.1, 0.05, 'sine');
        this.playTone(349.23, 0.08, 0.14, 0.05, 'sine');
      }
    } catch {
      // Không để lỗi audio ảnh hưởng luồng dạy học
    }
  }

  speakPraise(text) {
    if (!this.settings.praiseEnabled || this.settings.muteLocalInController) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(String(text || ''));
      utter.lang = 'vi-VN';
      utter.rate = 1.04;
      utter.pitch = 1.08;
      utter.volume = 0.9;
      window.speechSynthesis.speak(utter);
    } catch {
      // Bỏ qua nếu trình duyệt không hỗ trợ giọng đọc
    }
  }

  stopAll() {
    this.stopBgm();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}

export const melonAudio = new MelonAudioEngine();
