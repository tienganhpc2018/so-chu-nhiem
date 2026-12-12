// MR HAI - GAME CENTER: Shared Game Registry
// Đăng ký tập trung các trò chơi học tập để dùng chung chống trùng xuyên trò chơi & lịch sử

export const GAME_REGISTRY = [
  {
    id: 'army_march',
    code: 'GAME_01',
    nameVi: 'Bộ Đội Hành Quân',
    nameEn: 'Army March',
    route: '/games/army-march',
    tags: ['Gọi tên ngẫu nhiên', '4 Tổ thi đua', 'Trắc nghiệm'],
    badge: '🎖️',
    description: 'Đoàn chiến sĩ hành quân vượt rừng, soi ống nhòm tìm bạn về cuối hoặc thi đua 4 Tổ.',
    status: 'active',
  },
  {
    id: 'christmas_race',
    code: 'GAME_02',
    nameVi: 'Cuộc Đua Ông Già Noel',
    nameEn: 'Christmas Race',
    route: '/games/christmas-race',
    tags: ['Gọi tên ngẫu nhiên', 'Đếm ngược', 'Hộp quà Giáng sinh'],
    badge: '🎅',
    description:
      'Cuộc đua Ông Già Noel đón xe tuần lộc với đồng hồ đếm ngược chuẩn xác, 5 chế độ chơi, câu hỏi Tiếng Anh 6-9 và mở hộp quà Giáng sinh.',
    status: 'active',
  },
];

export const getRegisteredGame = (gameId) =>
  GAME_REGISTRY.find((g) => g.id === gameId) || null;
