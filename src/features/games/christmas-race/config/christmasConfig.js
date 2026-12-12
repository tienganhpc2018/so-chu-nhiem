// Cấu hình cốt lõi cho GAME MODULE 02 – CUỘC ĐUA ÔNG GIÀ NOEL (CHRISTMAS RACE V1.0)

export const CHRISTMAS_PALETTE = {
  red: '#D62839',
  pineGreen: '#146B3A',
  gold: '#FFD166',
  winterSky: '#BDEBFF',
  snowWhite: '#F8FCFF',
  midnightBlue: '#12355B',
};

export const CHRISTMAS_MODES = [
  {
    id: 'random_picker',
    code: 'MODE 01',
    label: 'Gọi tên ngẫu nhiên',
    shortLabel: '🎯 Gọi tên ngẫu nhiên',
    desc: 'Ông già Noel của cả lớp cùng đua, người về đích đầu tiên được tuần lộc đón gọi tên.',
  },
  {
    id: 'countdown_answer',
    code: 'MODE 02',
    label: 'Đếm ngược & Trả lời',
    shortLabel: '❓ Đếm ngược & Trả lời',
    desc: 'Hiển thị câu hỏi Tiếng Anh trước khi chạy. Cả lớp suy nghĩ trong lúc đua, hết giờ mời bạn về nhất trả lời.',
  },
  {
    id: 'christmas_gifts',
    code: 'MODE 03',
    label: 'Hộp quà Giáng sinh',
    shortLabel: '🎁 Hộp quà Giáng sinh',
    desc: 'Học sinh chiến thắng được chọn mở 1 hộp quà Giáng sinh bí mật nhận thưởng.',
  },
  {
    id: 'team_race',
    code: 'MODE 04',
    label: 'Đua theo Đội (2–6 đội)',
    shortLabel: '🚩 Đua theo Đội',
    desc: 'Chia lớp thành 2–6 đội, mỗi đội 1 Ông già Noel màu cờ riêng. Đội thắng cử thành viên trả lời cộng điểm.',
  },
  {
    id: 'multiple_winners',
    code: 'MODE 05',
    label: 'Nhiều người thắng (Top K)',
    shortLabel: '🏆 Top K về đích',
    desc: 'Chọn Top 2, Top 3, Top 5, Top 10 hoặc số lượng tùy chỉnh, không trùng học sinh.',
  },
];

export const CHRISTMAS_THEMES = [
  {
    id: 'day',
    label: '☀️ Ban ngày Tuyết sáng',
    desc: 'Bầu trời xanh, ánh nắng ấm, núi tuyết, rừng thông, làng gỗ và người tuyết.',
  },
  {
    id: 'night',
    label: '🌙 Đêm Giáng sinh lung linh',
    desc: 'Trời đêm sao lấp lánh, cực quang nhẹ, cây thông lên đèn, nhà gỗ tỏa sáng.',
  },
];

export const DURATION_PRESETS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300];

export const TEAM_PALETTE = [
  { id: 1, name: 'Đội 1 • Cờ Đỏ', shortName: 'Đội 1', color: '#D62839', hatTrim: '#FFD166', sackColor: '#B91C1C' },
  { id: 2, name: 'Đội 2 • Cờ Xanh Dương', shortName: 'Đội 2', color: '#2563EB', hatTrim: '#E0F2FE', sackColor: '#1D4ED8' },
  { id: 3, name: 'Đội 3 • Cờ Xanh Thông', shortName: 'Đội 3', color: '#146B3A', hatTrim: '#FDE68A', sackColor: '#15803D' },
  { id: 4, name: 'Đội 4 • Cờ Vàng Cam', shortName: 'Đội 4', color: '#D97706', hatTrim: '#FEF3C7', sackColor: '#B45309' },
  { id: 5, name: 'Đội 5 • Cờ Xanh Ngọc', shortName: 'Đội 5', color: '#0D9488', hatTrim: '#CCFBF1', sackColor: '#0F766E' },
  { id: 6, name: 'Đội 6 • Cờ Hồng Đào', shortName: 'Đội 6', color: '#E11D48', hatTrim: '#FFE4E6', sackColor: '#BE123C' },
];

export const DEFAULT_CHRISTMAS_GIFTS = [
  { id: 'gift-1', title: '+5 Điểm trò chơi', points: 5, icon: '⭐', weight: 2, stock: 5, color: '#D62839' },
  { id: 'gift-2', title: '+10 Điểm trò chơi', points: 10, icon: '🌟', weight: 2, stock: 4, color: '#146B3A' },
  { id: 'gift-3', title: '+15 Điểm trò chơi', points: 15, icon: '👑', weight: 1, stock: 2, color: '#D97706' },
  { id: 'gift-4', title: '1 Ngôi Sao Nề Nếp', points: 1, icon: '✨', weight: 3, stock: 6, color: '#2563EB' },
  { id: 'gift-5', title: 'Một tràng pháo tay vang dội', points: 0, icon: '👏', weight: 2, stock: 5, color: '#0D9488' },
  { id: 'gift-6', title: 'Quyền chọn câu hỏi yêu thích', points: 0, icon: '🎯', weight: 1, stock: 3, color: '#E11D48' },
  { id: 'gift-7', title: 'Quyền chọn 1 bạn hỗ trợ', points: 0, icon: '🤝', weight: 2, stock: 3, color: '#0284C7' },
  { id: 'gift-8', title: 'Nhân đôi điểm câu tiếp theo', points: 0, icon: '⚡', weight: 1, stock: 2, color: '#CA8A04' },
  { id: 'gift-9', title: 'Sticker Giáng sinh Đặc biệt', points: 2, icon: '🎄', weight: 2, stock: 5, color: '#16A34A' },
  { id: 'gift-10', title: 'Hộp Kẹo Gậy May Mắn (+3đ)', points: 3, icon: '🍬', weight: 2, stock: 4, color: '#DC2626' },
];

export const DEFAULT_PREFERENCES = {
  mode: 'random_picker',
  theme: 'day',
  durationSeconds: 10,
  winnerCount: 1,
  teamCount: 4,
  removeWinner: true,
  useCrossGameAntiRepeat: false,
  showIntro321: true,
  bgmEnabled: true,
  sfxEnabled: true,
  countdownBeepEnabled: true,
  voiceAnnounceEnabled: false,
  musicVolume: 0.55,
  sfxVolume: 0.75,
  voiceVolume: 0.85,
  showNames: true,
  showResultAvatar: true,
  showNumbers: true,
  showRanks: true,
  snowEnabled: true,
  giftHuntEnabled: true,
  funAccessoriesEnabled: true,
  speechBubblesEnabled: true,
  graphicsQuality: 'high', // 'high' | 'low'
  reducedMotion: false,
  saveHistory: true,
  correctPoints: 10,
  wrongPoints: 0,
  skipPoints: 0,
};

export const SAMPLE_DEMO_STUDENTS = [
  'Nguyễn Ngọc Ánh', 'Phạm Minh Khang', 'Trần Bảo Ngọc', 'Lê Gia Huy', 'Võ Phương Thảo',
  'Đặng Minh Triết', 'Hoàng Thùy Chi', 'Bùi Tuấn Kiệt', 'Đỗ Khánh Linh', 'Ngô Quốc Bảo',
  'Phạm Đức Anh', 'Trần Tường Vy', 'Nguyễn Nhật Huy', 'Lê Thanh Trúc', 'Trịnh Minh Anh',
  'Nguyễn Lan Anh', 'Vũ Hoàng Long', 'Phạm Quỳnh Như', 'Đỗ Tuyết Thủy', 'Lê Trung Hiếu',
].map((name, idx) => ({
  id: `demo-xmas-${idx + 1}`,
  full_name: name,
  name,
  status: 'Present',
  team_group: (idx % 4) + 1,
  plus_points: 0,
  isDemo: true,
}));
