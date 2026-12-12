// Cấu hình cốt lõi, địa hình đường hành quân và tiện ích cho trò chơi Bộ Đội Hành Quân

export const SELECTION_MODES = [
  {
    id: 'last_1',
    label: '1 em về cuối (Gọi trả bài)',
    shortLabel: '🎯 1 về cuối',
    desc: 'Ai về đỉnh núi sau cùng sẽ nhận nhiệm vụ lên bảng',
  },
  {
    id: 'last_3',
    label: '3 em về cuối (Gọi nhóm 3 HS)',
    shortLabel: '👥 3 về cuối',
    desc: '3 chiến sĩ về đỉnh núi sau cùng cùng lên bảng nhận nhiệm vụ',
  },
  {
    id: 'first_1',
    label: 'Em về nhất nhận thưởng',
    shortLabel: '🏆 Về nhất thưởng',
    desc: 'Chiến sĩ bứt tốc về đỉnh núi đầu tiên cắm cờ nhận thưởng',
  },
  {
    id: 'team_4',
    label: 'Hành quân 4 Tổ thi đua',
    shortLabel: '🚩 4 Tổ thi đua',
    desc: '4 Tổ của lớp thi đua theo màu cờ; Tổ về đỉnh đầu tiên mở câu hỏi cộng điểm cả Tổ',
  },
];

// Cấu hình 4 Tổ thi đua chuẩn màu cờ sắc nét (Đỏ - Xanh Dương - Vàng Cam - Xanh Ngọc)
export const TEAM_GROUPS = [
  {
    id: 1,
    name: 'Tổ 1',
    flagLabel: 'Cờ Đỏ',
    color: '#DC2626',
    darkColor: '#991B1B',
    lightBg: '#FEF2F2',
    borderColor: '#FCA5A5',
    badgeClass: 'bg-red-600 text-white',
    ringClass: 'border-red-400',
  },
  {
    id: 2,
    name: 'Tổ 2',
    flagLabel: 'Cờ Xanh Dương',
    color: '#2563EB',
    darkColor: '#1E3A8A',
    lightBg: '#EFF6FF',
    borderColor: '#93C5FD',
    badgeClass: 'bg-blue-600 text-white',
    ringClass: 'border-blue-400',
  },
  {
    id: 3,
    name: 'Tổ 3',
    flagLabel: 'Cờ Vàng Cam',
    color: '#D97706',
    darkColor: '#92400E',
    lightBg: '#FFFBEB',
    borderColor: '#FCD34D',
    badgeClass: 'bg-amber-600 text-white',
    ringClass: 'border-amber-400',
  },
  {
    id: 4,
    name: 'Tổ 4',
    flagLabel: 'Cờ Xanh Ngọc',
    color: '#0D9488',
    darkColor: '#115E59',
    lightBg: '#F0FDFA',
    borderColor: '#5EEAD4',
    badgeClass: 'bg-teal-600 text-white',
    ringClass: 'border-teal-400',
  },
];

export const getTeamMeta = (teamId) => {
  const num = Number(teamId);
  return TEAM_GROUPS.find((t) => t.id === num) || TEAM_GROUPS[0];
};

// 6 lý do hài hước xoay vòng không lặp khiến chiến sĩ bị tụt lại phía sau (tránh nhàm chán!)
export const LAG_REASONS = [
  {
    id: 'sandal',
    icon: '🩴',
    callout: 'PỰC!',
    captionSingle: 'Đứt quai dép cao su rồi...',
    captionGroup: 'Rủ nhau đứt quai dép rồi...',
    winnerSubtitleSingle: '🩴 Lý do tụt lại: Đứt quai dép cao su giữa rừng!',
    winnerSubtitleGroup: '🩴 Lý do tụt lại: Rủ nhau đứt quai dép cao su giữa rừng!',
    toastTag: 'đứt quai dép',
    sfx: 'sandal',
    bgKey: 'cutsceneSandal',
  },
  {
    id: 'feed_monkey',
    icon: '🐒',
    callout: 'KHẸC KHẸC!',
    captionSingle: 'Mải cho khỉ rừng ăn chuối quên cả hành quân!',
    captionGroup: 'Cả nhóm mải cho bầy khỉ ăn chuối quên cả đoàn!',
    winnerSubtitleSingle: '🐒 Lý do tụt lại: Mải chia chuối cho bạn khỉ rừng!',
    winnerSubtitleGroup: '🐒 Lý do tụt lại: Rủ nhau dừng lại cho bầy khỉ ăn chuối!',
    toastTag: 'mải cho khỉ ăn chuối',
    sfx: 'monkey',
    bgKey: 'bgForest',
  },
  {
    id: 'lost_way',
    icon: '🗺️',
    callout: 'Ủa?! LẠC RỒI!',
    captionSingle: 'Cầm ngược bản đồ đi lạc lối rẽ vào rừng sâu...',
    captionGroup: 'Cả nhóm nhìn nhầm biển chỉ đường đi lạc mất tiêu!',
    winnerSubtitleSingle: '🗺️ Lý do tụt lại: Cầm ngược bản đồ đi lạc đường rừng!',
    winnerSubtitleGroup: '🗺️ Lý do tụt lại: Rủ nhau đi lạc ngã ba đường rừng!',
    toastTag: 'đi lạc đường rừng',
    sfx: 'giggle',
    bgKey: 'cutsceneTrail',
  },
  {
    id: 'nap_tree',
    icon: '😴',
    callout: 'KHÒ KHÒ... Zzz!',
    captionSingle: 'Bóng cây mát quá nên lỡ chợp mắt ngủ quên mất tiêu!',
    captionGroup: 'Gốc cây đa mát quá nên cả nhóm lỡ ngủ quên mất tiêu!',
    winnerSubtitleSingle: '😴 Lý do tụt lại: Lỡ chợp mắt ngủ quên dưới gốc cây đa!',
    winnerSubtitleGroup: '😴 Lý do tụt lại: Rủ nhau ngủ quên dưới gốc cây đa mát rượi!',
    toastTag: 'ngủ quên dưới gốc cây',
    sfx: 'vine',
    bgKey: 'bgForest',
  },
  {
    id: 'snack_break',
    icon: '🍙',
    callout: 'NHĂM NHĂM!',
    captionSingle: 'Đói bụng quá, ngồi lại ăn cơm nắm muối vừng tí đã!',
    captionGroup: 'Cả nhóm đói bụng rủ nhau ngồi ăn cơm nắm giữa rừng!',
    winnerSubtitleSingle: '🍙 Lý do tụt lại: Mải ngồi ăn cơm nắm muối vừng bên suối!',
    winnerSubtitleGroup: '🍙 Lý do tụt lại: Rủ nhau mở tiệc cơm nắm muối vừng giữa rừng!',
    toastTag: 'mải ăn cơm nắm',
    sfx: 'drink',
    bgKey: 'bgWaterfall',
  },
  {
    id: 'chase_butterfly',
    icon: '🦋',
    callout: 'VÈO VÈO!',
    captionSingle: 'Mải đuổi bắt đàn bướm vàng đẹp quá quên luôn đồng đội!',
    captionGroup: 'Cả nhóm mải chạy theo đàn bướm rừng quên luôn cả đoàn!',
    winnerSubtitleSingle: '🦋 Lý do tụt lại: Mải đuổi theo đàn bướm vàng trong rừng!',
    winnerSubtitleGroup: '🦋 Lý do tụt lại: Rủ nhau đuổi bắt bướm rừng quên cả đường lên đỉnh!',
    toastTag: 'mải đuổi bắt bướm',
    sfx: 'giggle',
    bgKey: 'bgWaterfall',
  },
];

export const getLagReasonMeta = (id) =>
  LAG_REASONS.find((r) => r.id === id) || LAG_REASONS[0];

// 3 địa điểm rừng khác nhau để Ống Nhòm lần lượt lia tới khi soi 3 chiến sĩ về cuối
export const SEARCH_LOCATIONS = [
  {
    id: 'west_forest',
    label: 'Rừng cổ thụ phía Tây',
    bgKey: 'bgForest',
    panDir: 1,
  },
  {
    id: 'misty_trail',
    label: 'Ngã ba đường mòn sương mù',
    bgKey: 'cutsceneTrail',
    panDir: -1,
  },
  {
    id: 'waterfall_stream',
    label: 'Bờ suối thác nước phía Đông',
    bgKey: 'bgWaterfall',
    panDir: 1,
  },
];

// Chọn N lý do khác nhau hoàn toàn (không trùng nhau trong cùng lượt và tránh lặp lý do đầu của lượt trước)
export const pickDistinctLagReasons = (count = 1, lastPrimaryId = null) => {
  const pool = [...LAG_REASONS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  if (lastPrimaryId && pool[0]?.id === lastPrimaryId && pool.length > 1) {
    [pool[0], pool[1]] = [pool[1], pool[0]];
  }
  return pool.slice(0, Math.min(count, pool.length));
};

export const WORLD_CONFIG = {
  START_X: 260,
  BRIDGE_START_X: 1080,
  BRIDGE_END_X: 1620,
  CANYON_EVENT_X: 2250,
  TERRACE_START_X: 2850,
  RAIN_START_X: 3050,
  RAIN_END_X: 4180,
  UPHILL_START_X: 4200,
  SUMMIT_START_X: 4840,
  FLAG_X: 5470,
  WORLD_END_X: 5720,
};

export const MARCH_ASSETS = {
  bgForest: '/images/march-game/bg-forest.jpg',
  bgWaterfall: '/images/march-game/bg-waterfall.jpg',
  bgTerraces: '/images/march-game/bg-terraces.jpg',
  bgSummit: '/images/march-game/bg-summit.jpg',
  cutsceneBinoculars: '/images/march-game/cutscene-binoculars.jpg',
  cutsceneTrail: '/images/march-game/cutscene-trail.jpg',
  cutsceneSandal: '/images/march-game/cutscene-sandal.jpg',
  cutsceneCryBoy: '/images/march-game/cutscene-cry-boy.jpg',
  cutsceneCryGirl: '/images/march-game/cutscene-cry-girl.jpg',
};

// Hàm chuẩn hóa mượt (smoothstep)
export const smoothstep = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export const easeInOutCubic = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

export const easeOutBack = (t) => {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
};

// Tính cao độ mặt đất (Y pixel từ đỉnh canvas) tại tọa độ thế giới worldX
// Đảm bảo chân mọi chiến sĩ luôn bám sát đường đất, cầu tre, dốc núi và đỉnh núi
export const getTerrainGroundY = (worldX, viewHeight) => {
  const baseGroundY = viewHeight * 0.77;
  const summitGroundY = viewHeight * 0.57;

  // Nhấp nhô rất nhẹ tự nhiên trên đường rừng
  const subtleWave =
    Math.sin(worldX * 0.0045) * 4 + Math.cos(worldX * 0.009) * 2;

  // Đoạn cầu tre hơi vồng nhẹ lên chính giữa
  if (worldX >= WORLD_CONFIG.BRIDGE_START_X && worldX <= WORLD_CONFIG.BRIDGE_END_X) {
    const t =
      (worldX - WORLD_CONFIG.BRIDGE_START_X) /
      (WORLD_CONFIG.BRIDGE_END_X - WORLD_CONFIG.BRIDGE_START_X);
    const arch = Math.sin(t * Math.PI) * 10;
    return baseGroundY - arch;
  }

  // Đoạn leo dốc lên đỉnh núi (từ UPHILL_START_X tới SUMMIT_START_X)
  if (worldX > WORLD_CONFIG.UPHILL_START_X && worldX < WORLD_CONFIG.SUMMIT_START_X) {
    const climbT = smoothstep(
      WORLD_CONFIG.UPHILL_START_X,
      WORLD_CONFIG.SUMMIT_START_X,
      worldX
    );
    return baseGroundY - (baseGroundY - summitGroundY) * climbT;
  }

  // Trên đỉnh núi bằng phẳng cắm cờ
  if (worldX >= WORLD_CONFIG.SUMMIT_START_X) {
    const gentleTop = Math.sin((worldX - WORLD_CONFIG.SUMMIT_START_X) * 0.006) * 3;
    return summitGroundY + gentleTop;
  }

  return baseGroundY + subtleWave;
};

// Tính độ dốc (radian) tại vị trí worldX để nhân vật tự động nghiêng người khi leo dốc
export const getTerrainSlope = (worldX, viewHeight) => {
  const dx = 18;
  const y1 = getTerrainGroundY(worldX - dx, viewHeight);
  const y2 = getTerrainGroundY(worldX + dx, viewHeight);
  return Math.atan2(y2 - y1, dx * 2);
};

// Nhận diện giới tính học sinh Việt Nam từ họ tên để vẽ tóc bím / tóc ngắn & cắt cảnh chuẩn
const FEMALE_NAME_HINTS = [
  'thị', 'ngọc', 'mai', 'lan', 'anh', 'thảo', 'vy', 'linh', 'trâm', 'nhi',
  'phương', 'hà', 'trang', 'như', 'huyền', 'hương', 'yến', 'quỳnh', 'diệp',
  'ánh', 'duyên', 'thủy', 'thuỷ', 'hằng', 'ngân', 'trúc', 'chi', 'my', 'nguyệt',
  'tuyết', 'oanh', 'nhung', 'thanh', 'vân', 'hoa', 'hồng', 'nhiên', 'tâm', 'an',
  'bích', 'châu', 'diễm', 'giang', 'hạnh', 'hiền', 'khuê', 'ly', 'nga', 'nhã',
  'phượng', 'quyên', 'tâm', 'thư', 'tiên', 'trinh', 'tú', 'uyên', 'xuân', 'đào',
];

const MALE_OVERRIDE_HINTS = [
  'văn', 'đức', 'minh', 'hữu', 'quốc', 'tuấn', 'hoàng', 'gia', 'khắc', 'trung',
  'việt', 'đạt', 'triết', 'hào', 'kiệt', 'huy', 'khang', 'bảo', 'dương', 'hùng',
  'mạnh', 'long', 'nam', 'phúc', 'quân', 'sơn', 'thành', 'thịnh', 'toàn', 'tùng',
  'vũ', 'khôi', 'khoa', 'nhật', 'tài', 'tân', 'tiến', 'trọng', 'hiếu', 'bình',
];

export const inferStudentGender = (fullName = '') => {
  const lower = fullName.toLowerCase().trim();
  const tokens = lower.split(/\s+/);
  const lastName = tokens[tokens.length - 1] || '';
  const middle = tokens.slice(1, -1).join(' ');

  if (middle.includes('thị') || middle.includes('ngọc') || middle.includes('thảo') || middle.includes('phương')) {
    return 'female';
  }
  if (middle.includes('văn') || middle.includes('đức') || middle.includes('hữu') || middle.includes('quốc')) {
    return 'male';
  }
  if (MALE_OVERRIDE_HINTS.includes(lastName)) return 'male';
  if (FEMALE_NAME_HINTS.includes(lastName)) return 'female';
  return 'male';
};

// Lấy họ tên chuẩn từ mọi cấu trúc dữ liệu học sinh (Sổ Nề Nếp dùng full_name, danh sách mẫu dùng name)
export const resolveStudentFullName = (student) => {
  if (!student) return 'Chiến sĩ';
  const raw =
    student.full_name ||
    student.name ||
    student.student_name ||
    student.displayName ||
    student.code ||
    '';
  const cleaned = String(raw).trim();
  return cleaned || 'Chiến sĩ';
};

// Chuẩn hóa giới tính ('Nam'/'Nữ' trong Sổ Nề Nếp -> 'male'/'female')
export const resolveStudentGender = (student, fullName) => {
  const g = String(student?.gender || '').toLowerCase().trim();
  if (g === 'nữ' || g === 'nu' || g === 'female' || g === 'f') return 'female';
  if (g === 'nam' || g === 'male' || g === 'm') return 'male';
  return inferStudentGender(fullName);
};

// Lấy tên gọi ngắn gọn hiển thị trên thẻ tên (ví dụ: "Đặng Minh Triết" -> "Triết", trùng tên -> "Đức Anh")
export const buildUniqueShortNames = (students = []) => {
  const normalized = students.map((s, idx) => {
    const resolvedName = resolveStudentFullName(s);
    const rawTeam = Number(s.team_group);
    const teamGroup = rawTeam >= 1 && rawTeam <= 4 ? rawTeam : (idx % 4) + 1;
    return {
      ...s,
      name: resolvedName,
      full_name: resolvedName,
      gender: resolveStudentGender(s, resolvedName),
      team_group: teamGroup,
    };
  });

  const lastCount = {};
  normalized.forEach((s) => {
    const parts = s.name.split(/\s+/).filter(Boolean);
    const last = parts[parts.length - 1] || 'Chiến sĩ';
    lastCount[last] = (lastCount[last] || 0) + 1;
  });

  return normalized.map((s) => {
    const parts = s.name.split(/\s+/).filter(Boolean);
    const last = parts[parts.length - 1] || 'Chiến sĩ';
    const shortName =
      lastCount[last] > 1 && parts.length >= 2
        ? `${parts[parts.length - 2]} ${last}`
        : last;
    return {
      ...s,
      shortName,
    };
  });
};

// Danh sách 40 học sinh chuẩn Việt Nam dùng cho kiểm thử nhanh hoặc khi lớp chưa có dữ liệu
export const SAMPLE_40_STUDENTS = [
  'Nguyễn Ngọc Ánh', 'Phạm Ngọc Mai', 'Trần Tiến Đạt', 'Lê Thái Dương', 'Nguyễn Thảo Thương',
  'Vũ Bảo Ngọc', 'Đặng Minh Triết', 'Hoàng Gia Hào', 'Bùi Phương Thảo', 'Đỗ Thu Hà',
  'Ngô Quốc Bảo', 'Phạm Đức Anh', 'Trần Tường Vy', 'Nguyễn Tuấn Kiệt', 'Lê Nhật Huy',
  'Võ Thanh Trúc', 'Đinh Minh Khang', 'Trịnh Minh Anh', 'Nguyễn Công Việt', 'Lê Diệu Linh',
  'Phạm Trúc Lâm', 'Trần Ngọc Diệp', 'Nguyễn Mỹ Tình', 'Đỗ Hồng Ánh', 'Vũ Khắc Việt',
  'Hoàng Bảo Trâm', 'Lê Trung Hiếu', 'Nguyễn Lan Anh', 'Phạm Quỳnh Như', 'Trần Nhã Trang',
  'Bùi Khởi Nguyệt', 'Đỗ Tuyết Thủy', 'Ngô Thanh Duyên', 'Lê Việt Trung', 'Nguyễn Ngọc Duyên',
  'Trần Quang Huy', 'Phạm Gia Khánh', 'Vũ Minh Quân', 'Nguyễn Thùy Chi', 'Đặng Hoàng Long',
].map((name, idx) => ({
  id: `sample-soldier-${idx + 1}`,
  name,
  plus_points: 0,
  minus_points: 0,
  called_at: null,
  status: 'Present',
  team_group: (idx % 4) + 1,
}));
