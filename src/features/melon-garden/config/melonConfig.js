// Cấu hình cốt lõi Vườn Dưa Tri Thức MR HAI (V2.0)
// Giữ nguyên 6 tranh gốc chất lượng cao (Mai An Tiêm – Triway) + bảng 10 giai đoạn sinh trưởng

export const DROPS_PER_MELON = 20;
export const POINTS_PER_MELON = 10;

export const MELON_ART_CREDIT = 'Hình minh họa từ Mai An Tiêm trồng dưa · Triway';

export const MELON_ART_ASSETS = {
  stages: [
    '/games/melon-garden/art-0.webp',     // 0: 0 giọt - Hạt giống
    '/games/melon-garden/art-mid-1.webp', // 1: 1-2 giọt - Nứt hạt
    '/games/melon-garden/art-1.webp',     // 2: 3-4 giọt - Nảy mầm
    '/games/melon-garden/art-mid-2.webp', // 3: 5-6 giọt - Cây con
    '/games/melon-garden/art-2.webp',     // 4: 7-9 giọt - Phát triển dây
    '/games/melon-garden/art-mid-3.webp', // 5: 10-11 giọt - Tán lá phát triển
    '/games/melon-garden/art-3.webp',     // 6: 12-14 giọt - Ra hoa vàng
    '/games/melon-garden/art-4.webp',     // 7: 15-16 giọt - Kết quả non
    '/games/melon-garden/art-mid-4.webp', // 8: 17-19 giọt - Quả lớn
    '/games/melon-garden/art-5.webp',     // 9: 20 giọt / quả chờ - Quả chín
  ],
  hero: '/games/melon-garden/art-6.webp',    // Mai An Tiêm mở màn
  harvest: '/games/melon-garden/art-7.webp', // Mai An Tiêm ôm quả dưa thu hoạch
};

/**
 * Bảng 10 giai đoạn sinh trưởng chuẩn V2.2 (đủ 10 tranh riêng biệt đồng nhất Mai An Tiêm – Triway)
 */
export const TEN_GROWTH_STAGES = [
  { stageNumber: 1, minDrops: 0, maxDrops: 0, name: 'Hạt giống', artIndex: 0, isFlowering: false },
  { stageNumber: 2, minDrops: 1, maxDrops: 2, name: 'Nứt hạt', artIndex: 1, isFlowering: false },
  { stageNumber: 3, minDrops: 3, maxDrops: 4, name: 'Nảy mầm', artIndex: 2, isFlowering: false },
  { stageNumber: 4, minDrops: 5, maxDrops: 6, name: 'Cây con', artIndex: 3, isFlowering: false },
  { stageNumber: 5, minDrops: 7, maxDrops: 9, name: 'Phát triển dây', artIndex: 4, isFlowering: false },
  { stageNumber: 6, minDrops: 10, maxDrops: 11, name: 'Tán lá phát triển', artIndex: 5, isFlowering: false },
  { stageNumber: 7, minDrops: 12, maxDrops: 14, name: 'Ra hoa vàng', artIndex: 6, isFlowering: true },
  { stageNumber: 8, minDrops: 15, maxDrops: 16, name: 'Kết quả non', artIndex: 7, isFlowering: false },
  { stageNumber: 9, minDrops: 17, maxDrops: 19, name: 'Quả lớn', artIndex: 8, isFlowering: false },
  { stageNumber: 10, minDrops: 20, maxDrops: 20, name: 'Quả chín', artIndex: 9, isFlowering: false },
];

export const MELON_PRAISE_PHRASES = [
  'Tuyệt vời!',
  'Giỏi lắm!',
  'Em tiến bộ rồi!',
  'Hoan hô!',
  'Chúc mừng em!',
  'Dưa của em đã chín rồi!',
];

// 4 hoạt động ghi nhanh chính trên giao diện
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

// Hoạt động mở rộng phục vụ thống kê Hồ sơ thi đua cá nhân & Game Center
export const EXTRA_MELON_ACTIVITIES = [
  {
    code: 'speaking',
    drops: 2,
    shortLabel: '+2 Thực hành Speaking',
    label: '+2 Thực hành Speaking Tiếng Anh',
    badgeClass: 'bg-teal-700 hover:bg-teal-800 text-white',
  },
  {
    code: 'homework',
    drops: 2,
    shortLabel: '+2 Hoàn thành bài tập',
    label: '+2 Hoàn thành bài tập tốt',
    badgeClass: 'bg-indigo-700 hover:bg-indigo-800 text-white',
  },
  {
    code: 'hard_question',
    drops: 3,
    shortLabel: '+3 Câu hỏi khó',
    label: '+3 Trả lời đúng câu hỏi khó',
    badgeClass: 'bg-amber-700 hover:bg-amber-800 text-white',
  },
];

export const ALL_MELON_ACTIVITIES = [...MELON_ACTIVITIES, ...EXTRA_MELON_ACTIVITIES];

export const DEFAULT_SESSION_SLOTS = [
  { slot: 'S1', label: 'Sáng · Tiết 1' },
  { slot: 'S2', label: 'Sáng · Tiết 2' },
  { slot: 'S3', label: 'Sáng · Tiết 3' },
  { slot: 'C1', label: 'Chiều · Tiết 1' },
  { slot: 'C2', label: 'Chiều · Tiết 2' },
];

/**
 * Xác định thông tin giai đoạn sinh trưởng (1..10) từ giọt dư r và số quả chờ pending
 */
export function getGrowthStageInfo(remainder, pending) {
  if (pending > 0) {
    return TEN_GROWTH_STAGES[9]; // Giai đoạn 10: Quả chín
  }
  const r = Math.max(0, Math.min(19, Number(remainder) || 0));
  return (
    TEN_GROWTH_STAGES.find((s) => r >= s.minDrops && r <= s.maxDrops) ||
    TEN_GROWTH_STAGES[0]
  );
}

/**
 * Chỉ số tranh gốc 0..5 tương ứng giai đoạn
 */
export function getMelonArtIndex(remainder, pending) {
  return getGrowthStageInfo(remainder, pending).artIndex;
}

export function getStageLabel(remainder, pending) {
  const stage = getGrowthStageInfo(remainder, pending);
  if (pending > 0) {
    return `Giai đoạn 10/10 · ${stage.name} (20/20)`;
  }
  return `Giai đoạn ${stage.stageNumber}/10 · ${stage.name} (${stage.minDrops === stage.maxDrops ? stage.minDrops : `${stage.minDrops}–${stage.maxDrops}`} giọt)`;
}

export function pickPraisePhrase({ isRipe = false, isHarvest = false } = {}) {
  if (isRipe) return 'Dưa của em đã chín rồi!';
  if (isHarvest) {
    const harvestPool = ['Chúc mừng em!', 'Hoan hô!', 'Tuyệt vời!'];
    return harvestPool[Math.floor(Math.random() * harvestPool.length)];
  }
  const pool = ['Tuyệt vời!', 'Giỏi lắm!', 'Em tiến bộ rồi!', 'Hoan hô!'];
  return pool[Math.floor(Math.random() * pool.length)];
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
