// Monotonic High-Precision Countdown Engine
// Sử dụng performance.now() độc lập hoàn toàn với FPS/setInterval để không bao giờ sai lệch tích lũy
// Hỗ trợ: 1 giây đến 60 phút (3600s), Start, Pause, Resume, Reset, Skip, Restore sau F5

const defaultNow = () =>
  typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();

export function clampDurationSeconds(seconds) {
  const num = Number(seconds);
  if (!Number.isFinite(num)) return 10;
  return Math.max(1, Math.min(3600, Math.round(num)));
}

/**
 * Định dạng giây sang chuỗi đồng hồ điện tử HH:MM:SS
 */
export function formatHHMMSS(remainingMs) {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export class CountdownEngine {
  constructor(durationSeconds = 10, nowFn = defaultNow) {
    this._now = nowFn;
    this.durationMs = clampDurationSeconds(durationSeconds) * 1000;
    this.status = 'IDLE'; // 'IDLE' | 'RUNNING' | 'PAUSED' | 'FINISHED'
    this.startedAt = null;
    this.pausedAt = null;
    this.totalPausedMs = 0;
    this.remainingMs = this.durationMs;
  }

  setDuration(seconds) {
    this.durationMs = clampDurationSeconds(seconds) * 1000;
    this.reset();
  }

  start() {
    if (this.status === 'RUNNING') return false;
    this.startedAt = this._now();
    this.pausedAt = null;
    this.totalPausedMs = 0;
    this.remainingMs = this.durationMs;
    this.status = 'RUNNING';
    return true;
  }

  pause() {
    if (this.status !== 'RUNNING') return false;
    const now = this._now();
    this.remainingMs = this._computeRemaining(now);
    this.pausedAt = now;
    this.status = 'PAUSED';
    return true;
  }

  resume() {
    if (this.status !== 'PAUSED') return false;
    const now = this._now();
    if (this.pausedAt !== null) {
      this.totalPausedMs += Math.max(0, now - this.pausedAt);
    }
    this.pausedAt = null;
    this.status = 'RUNNING';
    return true;
  }

  reset() {
    this.startedAt = null;
    this.pausedAt = null;
    this.totalPausedMs = 0;
    this.remainingMs = this.durationMs;
    this.status = 'IDLE';
  }

  skipToEnd() {
    this.remainingMs = 0;
    this.status = 'FINISHED';
  }

  /**
   * Khôi phục đồng hồ từ trạng thái đã lưu (sau khi tải lại trang)
   */
  restore({ durationMs, remainingMs, status = 'PAUSED' }) {
    this.durationMs = Math.max(1000, Math.min(3600000, Number(durationMs) || 10000));
    const rem = Math.max(0, Math.min(this.durationMs, Number(remainingMs) || 0));
    this.remainingMs = rem;
    if (rem <= 0 || status === 'FINISHED') {
      this.status = 'FINISHED';
      this.remainingMs = 0;
      return;
    }
    const now = this._now();
    const elapsed = this.durationMs - rem;
    this.startedAt = now - elapsed;
    this.totalPausedMs = 0;
    this.pausedAt = now;
    this.status = 'PAUSED';
  }

  _computeRemaining(now) {
    if (this.status === 'IDLE') return this.durationMs;
    if (this.status === 'FINISHED') return 0;
    if (this.status === 'PAUSED') return this.remainingMs;
    const elapsed = Math.max(0, now - this.startedAt - this.totalPausedMs);
    return Math.max(0, this.durationMs - elapsed);
  }

  /**
   * Gọi trong requestAnimationFrame để lấy snapshot thời gian chuẩn xác
   */
  tick() {
    const now = this._now();
    if (this.status === 'RUNNING') {
      this.remainingMs = this._computeRemaining(now);
      if (this.remainingMs <= 0) {
        this.remainingMs = 0;
        this.status = 'FINISHED';
      }
    }
    const progress =
      this.durationMs > 0
        ? Math.max(0, Math.min(1, 1 - this.remainingMs / this.durationMs))
        : 1;

    return {
      status: this.status,
      durationMs: this.durationMs,
      remainingMs: this.remainingMs,
      remainingSeconds: Math.ceil(this.remainingMs / 1000),
      elapsedMs: this.durationMs - this.remainingMs,
      progress,
      formatted: formatHHMMSS(this.remainingMs),
      isFinalThreeSeconds:
        this.status === 'RUNNING' && this.remainingMs > 0 && this.remainingMs <= 3000,
    };
  }
}
