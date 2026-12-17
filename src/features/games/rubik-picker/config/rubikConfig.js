// Cấu hình chuẩn cho MR HAI – RUBIK GỌI TÊN 3D (V1.0)

export const RUBIK_BRAND = 'MR HAI – RUBIK GỌI TÊN 3D';

export const RUBIK_FACES = [
  { key: 'front', name: 'Đỏ', hex: '#E53935', textHex: '#FFFFFF', accentBg: 'from-red-600 to-rose-700', borderHex: '#FCA5A5', normal: [0, 0, 1] },
  { key: 'back', name: 'Cam', hex: '#FB8C00', textHex: '#FFFFFF', accentBg: 'from-orange-500 to-amber-600', borderHex: '#FDBA74', normal: [0, 0, -1] },
  { key: 'right', name: 'Xanh dương', hex: '#1E88E5', textHex: '#FFFFFF', accentBg: 'from-blue-600 to-sky-700', borderHex: '#93C5FD', normal: [1, 0, 0] },
  { key: 'left', name: 'Xanh lá', hex: '#43A047', textHex: '#FFFFFF', accentBg: 'from-emerald-600 to-green-700', borderHex: '#86EFAC', normal: [-1, 0, 0] },
  { key: 'top', name: 'Vàng', hex: '#FDD835', textHex: '#1E293B', accentBg: 'from-amber-400 to-yellow-500', borderHex: '#FEF08A', normal: [0, 1, 0] },
  { key: 'bottom', name: 'Trắng', hex: '#F8FAFC', textHex: '#0F172A', accentBg: 'from-slate-100 to-slate-200', borderHex: '#CBD5E1', normal: [0, -1, 0] },
];

export const RUBIK_PICK_MODES = [
  { id: 'no_repeat', label: 'Không gọi trùng', desc: 'Mỗi học sinh được gọi 1 lần trong vòng' },
  { id: 'all', label: 'Toàn lớp (tự do)', desc: 'Mọi học sinh đủ điều kiện có xác suất ngang nhau' },
  { id: 'present_only', label: 'Chỉ HS có mặt', desc: 'Tự động bỏ qua học sinh vắng mặt' },
  { id: 'by_team', label: 'Theo Tổ / Nhóm', desc: 'Lọc theo dữ liệu tổ hiện có của lớp' },
  { id: 'custom', label: 'Danh sách tùy chỉnh', desc: 'Giáo viên tự tích chọn ứng viên trước khi quay' },
];

export const RUBIK_POINT_PRESETS = [
  { value: 1, label: '+1 điểm', reason: 'Phát biểu xây dựng bài (Rubik 3D)' },
  { value: 2, label: '+2 điểm', reason: 'Trả lời đúng câu hỏi (Rubik 3D)' },
  { value: 3, label: '+3 điểm', reason: 'Trả lời xuất sắc (Rubik 3D)' },
];

export const RUBIK_ENCOURAGEMENTS = [
  'Tự tin lên em nhé! Cả lớp đang lắng nghe em đấy!',
  'Cơ hội tỏa sáng của em đã tới rồi!',
  'Bình tĩnh, trả lời thật rõ ràng và tự tin nào!',
  'Chúc em có một phần trình bày thật xuất sắc!',
  'Cả lớp cùng cổ vũ cho bạn nào!',
  'Khối Rubik đã chọn đúng ngôi sao của tiết học hôm nay!',
];

export const RUBIK_DEMO_STUDENTS = Array.from({ length: 30 }, (_, idx) => {
  const ho = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ'];
  const dem = ['Minh', 'Gia', 'Ngọc', 'Thảo', 'Hoàng', 'Bảo', 'Thanh', 'Đức', 'Phương', 'Khánh'];
  const ten = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Huy', 'Khánh', 'Linh', 'Mai', 'Nam', 'Ngân', 'Nhi', 'Phúc', 'Quân', 'Trang'];
  return {
    id: `demo-rubik-${idx + 1}`,
    full_name: `${ho[idx % ho.length]} ${dem[Math.floor(idx / 3) % dem.length]} ${ten[idx % ten.length]}`,
    team_group: (idx % 4) + 1,
    attendance_status: 'present',
  };
});

export function pickEncouragement(seed = 0) {
  return RUBIK_ENCOURAGEMENTS[Math.abs(seed) % RUBIK_ENCOURAGEMENTS.length];
}
