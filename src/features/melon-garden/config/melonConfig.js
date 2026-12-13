// Cấu hình cốt lõi cho Vườn Dưa Tri Thức MR HAI
// Tài nguyên tranh gốc tách nguyên chất lượng từ Mai An Tiêm – Triway

export const DROPS_PER_MELON = 20;
export const POINTS_PER_MELON = 10;

export const MELON_ART_CREDIT = 'Hình minh họa từ Mai An Tiêm trồng dưa · Triway';

export const MELON_ART_ASSETS = {
  stages: [
    '/games/melon-garden/art-0.webp', // 0 giọt: hạt gieo trên luống đất
    '/games/melon-garden/art-1.webp', // 1-4 giọt: nảy mầm non
    '/games/melon-garden/art-2.webp', // 5-9 giọt: cây vươn lá
    '/games/melon-garden/art-3.webp', // 10-14 giọt: dây leo & ra hoa
    '/games/melon-garden/art-4.webp', // 15-19 giọt: kết trái non
    '/games/melon-garden/art-5.webp', // Đủ 20 giọt / có quả chờ: dưa chín
  ],
  hero: '/games/melon-garden/art-6.webp',    // Mai An Tiêm mở màn
  harvest: '/games/melon-garden/art-7.webp', // Mai An Tiêm ôm dưa thu hoạch
};

export const MELON_ACTIVITIES = [
  {
    code: 'speak',
    drops: 1,
    shortLabel: '+1 Phát biểu',
    label: '+1 Phát biểu xây dựng bài',
    badgeClass: 'bg-[#187451] hover:bg-[#145e42] text-white',
  },
  {
    code: 'correct',
    drops: 2,
    shortLabel: '+2 Trả lời đúng',
    label: '+2 Trả lời đúng câu hỏi',
    badgeClass: 'bg-[#156d5c] hover:bg-[#105749] text-white',
  },
  {
    code: 'self_fix',
    drops: 3,
    shortLabel: '+3 Tự sửa lỗi',
    label: '+3 Tự sửa lỗi xuất sắc',
    badgeClass: 'bg-[#1d6e8c] hover:bg-[#165770] text-white',
  },
  {
    code: 'present',
    drops: 5,
    shortLabel: '+5 Thuyết trình',
    label: '+5 Thuyết trình / hoàn thành xuất sắc',
    badgeClass: 'bg-[#b76d12] hover:bg-[#96580d] text-white',
  },
];

export const DEFAULT_SESSION_SLOTS = [
  { slot: 'S1', label: 'Sáng · Tiết 1' },
  { slot: 'S2', label: 'Sáng · Tiết 2' },
  { slot: 'S3', label: 'Sáng · Tiết 3' },
  { slot: 'C1', label: 'Chiều · Tiết 1' },
  { slot: 'C2', label: 'Chiều · Tiết 2' },
];

export const STAGE_DESCRIPTIONS = [
  'Gieo hạt tri thức (0 giọt)',
  'Nảy mầm xanh (1–4 giọt)',
  'Vươn lá tươi (5–9 giọt)',
  'Ra dây trổ hoa (10–14 giọt)',
  'Kết trái non (15–19 giọt)',
  'Dưa chín sẵn sàng thu hoạch (20/20)',
];

/**
 * Xác định chỉ số tranh gốc (0..5) theo quy tắc:
 * - Nếu có quả chín chờ hái (pending > 0) -> luôn hiển thị tranh dưa chín (index 5)
 * - Ngược lại theo số giọt dư r (0, 1-4, 5-9, 10-14, 15-19)
 */
export function getMelonArtIndex(remainder, pending) {
  if (pending > 0) return 5;
  if (remainder >= 15) return 4;
  if (remainder >= 10) return 3;
  if (remainder >= 5) return 2;
  if (remainder >= 1) return 1;
  return 0;
}

export function getStageLabel(remainder, pending) {
  const idx = getMelonArtIndex(remainder, pending);
  return STAGE_DESCRIPTIONS[idx] || STAGE_DESCRIPTIONS[0];
}

/**
 * Xác định năm học Việt Nam theo ngày YYYY-MM-DD (Tháng 8 trở đi -> Y-(Y+1), trước tháng 8 -> (Y-1)-Y)
 */
export function getAcademicYearFromDate(dateStr) {
  const parts = String(dateStr || '').split('-').map(Number);
  const year = parts[0] || new Date().getFullYear();
  const month = parts[1] || 9;
  if (month >= 8) {
    return `${year}-${year + 1}`;
  }
  return `${year - 1}-${year}`;
}

/**
 * Âm thanh nhẹ bằng Web Audio API (tùy chọn, không phụ thuộc file MP3 ngoài)
 */
let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playMelonSound(type, enabled = true) {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const playTone = (freq, startOffset, duration, gainVal = 0.08, wave = 'sine') => {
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
    };

    if (type === 'water') {
      playTone(580, 0, 0.09, 0.06, 'sine');
      playTone(840, 0.05, 0.12, 0.05, 'triangle');
    } else if (type === 'stageUp') {
      playTone(523.25, 0, 0.12, 0.07, 'triangle');
      playTone(659.25, 0.09, 0.14, 0.07, 'triangle');
      playTone(783.99, 0.18, 0.2, 0.08, 'triangle');
    } else if (type === 'harvest') {
      playTone(523.25, 0, 0.12, 0.08, 'triangle');
      playTone(659.25, 0.08, 0.12, 0.08, 'triangle');
      playTone(783.99, 0.16, 0.14, 0.09, 'triangle');
      playTone(1046.5, 0.26, 0.3, 0.1, 'sine');
    } else if (type === 'undo') {
      playTone(440, 0, 0.1, 0.05, 'sine');
      playTone(349.23, 0.08, 0.14, 0.05, 'sine');
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn autoplay trước khi người dùng tương tác
  }
}
