// MR HAI LMS – GAME CENTER REGISTRY (Tổng hợp toàn bộ phân hệ Trò chơi học tập)

export const GAME_CENTER_REGISTRY = [
  {
    id: 'melon_garden',
    modalKey: 'melonGarden',
    order: 0,
    badge: 'THI ĐUA 🍉',
    title: 'Vườn Dưa Tri Thức',
    englishTitle: 'Knowledge Melon Garden',
    brand: 'MR HAI – THI ĐUA',
    icon: '🍉',
    coverImage: '/games/melon-garden/art-5.webp',
    fallbackGradient: 'from-[#104735] via-[#187451] to-emerald-700',
    description:
      'Vườn dưa toàn cảnh 8×5 lấy cảm hứng Mai An Tiêm: ghi nhận +1/+2/+3/+5 giọt theo buổi, 20 giọt chín 1 quả, thu hoạch thủ công +10 điểm thi đua.',
    tags: ['Thi đua theo buổi', '20 giọt = 1 quả', 'Xuất Excel', 'Lưới 8×5'],
    supportsCrossGameAntiRepeat: false,
  },
  {
    id: 'rubik_3d',
    modalKey: 'rubikPicker',
    order: 1,
    badge: '3D MỚI 🧊',
    title: 'Rubik Gọi Tên 3D',
    englishTitle: 'Rubik 3D Name Picker',
    brand: 'MR HAI – RUBIK GỌI TÊN 3D',
    icon: '🧊',
    coverImage: null,
    fallbackGradient: 'from-slate-900 via-indigo-900 to-amber-600',
    description:
      'Khối Rubik 2×2×2 / 3×3×3 tương tác 360° Three.js WebGL, xoay tầng 90°, gọi tên ngẫu nhiên công bằng theo student_id và cộng điểm thi đua tức thì.',
    tags: ['Rubik 3D WebGL', 'Không gọi trùng', 'Xoay 360°', 'Cộng điểm LMS'],
    supportsCrossGameAntiRepeat: true,
  },
  {
    id: 'christmas_race',
    modalKey: 'christmasRace',
    order: 1,
    badge: 'MỚI V1.3',
    title: 'Cuộc Đua Ông Già Noel',
    englishTitle: 'Christmas Race',
    brand: 'MR HAI – GAME CENTER',
    icon: '🎅',
    coverImage: '/games/christmas-race/backgrounds/day-bg.jpg',
    fallbackGradient: 'from-[#D62839] via-red-700 to-[#146B3A]',
    description:
      'Đếm ngược, gọi tên ngẫu nhiên, trả lời Tiếng Anh 6–9 kèm ảnh, săn quà trên đường đua, phân biệt Ông Già Noel & Cô Bé Noel.',
    tags: ['Gọi tên ngẫu nhiên', 'Đếm ngược', 'Tiếng Anh 6–9', 'Săn quà'],
    supportsCrossGameAntiRepeat: true,
  },
  {
    id: 'army_march',
    modalKey: 'armyMarch',
    order: 2,
    badge: 'HOT',
    title: 'Bộ Đội Hành Quân V2 Pro',
    englishTitle: 'Army March',
    brand: 'MR HAI – GAME CENTER',
    icon: '🎖️',
    coverImage: '/images/march-game/bg-terraces.jpg',
    fallbackGradient: 'from-emerald-700 via-green-800 to-lime-700',
    description:
      'Hành quân 5 lớp Parallax, ống nhòm soi 3 chiến sĩ ở 3 địa điểm với 6 lý do hài hước, đua 4 Tổ & câu hỏi đỉnh núi.',
    tags: ['1 hoặc 3 về cuối', 'Về nhất thưởng', '4 Tổ thi đua'],
    supportsCrossGameAntiRepeat: true,
  },
  {
    id: 'blindfold_duck',
    modalKey: 'blindfoldDuck',
    order: 3,
    badge: '3D',
    title: 'Bịt Mắt Bắt Vịt 3D',
    englishTitle: 'Blindfold Duck Catch',
    brand: 'MR HAI – GAME CENTER',
    icon: '🦆',
    coverImage: null,
    fallbackGradient: 'from-amber-500 via-orange-600 to-red-600',
    description:
      'Sân chơi lễ hội làng quê Việt Nam 3D, đàn vịt chạy tán loạn đầy bất ngờ giúp gọi tên học sinh cực vui nhộn.',
    tags: ['Dân gian 3D', 'Gọi tên bất ngờ', 'Hồi hộp'],
    supportsCrossGameAntiRepeat: true,
  },
  {
    id: 'ufo_race',
    modalKey: 'ufoRace',
    order: 4,
    badge: 'PRO',
    title: 'Đường Đua UFO',
    englishTitle: 'UFO Abduction Picker',
    brand: 'MR HAI – GAME CENTER',
    icon: '🛸',
    coverImage: null,
    fallbackGradient: 'from-teal-600 via-cyan-700 to-sky-800',
    description:
      'Đĩa bay UFO lượn qua con phố nhộn nhịp chiếu tia sáng chọn ngẫu nhiên 1–5 học sinh lên bảng trả bài.',
    tags: ['Bắt 1–5 HS', 'Phố hoạt hình', 'Gọi nhanh'],
    supportsCrossGameAntiRepeat: true,
  },
  {
    id: 'boat_man',
    modalKey: 'boatMan',
    order: 5,
    badge: 'VUI NHỘN',
    title: 'Người Lái Đò',
    englishTitle: 'Ferryman Picker',
    brand: 'MR HAI – GAME CENTER',
    icon: '🚣',
    coverImage: null,
    fallbackGradient: 'from-sky-600 via-blue-700 to-slate-800',
    description:
      'Trò chơi sông nước gọi tên học sinh "ngủ quên trên đò" khi cập bến, tạo tiếng cười sảng khoái đầu tiết học.',
    tags: ['Sông nước', 'Gọi tên vui', 'Khởi động tiết'],
    supportsCrossGameAntiRepeat: true,
  },
];

export function getRegisteredGame(gameId) {
  return GAME_CENTER_REGISTRY.find((g) => g.id === gameId) || null;
}

const PLAY_COUNT_KEY = 'mrhai_game_center_play_counts_v1';

export function loadGamePlayCounts() {
  try {
    const raw = localStorage.getItem(PLAY_COUNT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}

export function incrementGamePlayCount(gameId) {
  try {
    const current = loadGamePlayCounts();
    const next = { ...current, [gameId]: (Number(current[gameId]) || 0) + 1 };
    localStorage.setItem(PLAY_COUNT_KEY, JSON.stringify(next));
    return next;
  } catch (e) {
    return {};
  }
}
