// Kho câu hỏi trắc nghiệm nhanh trên đỉnh núi cho Bộ Đội Hành Quân
// Bao gồm Tiếng Anh THCS (Lớp 6-9), Kiến thức chung & hỗ trợ Thầy tự soạn lưu LocalStorage

const CUSTOM_QUIZ_STORAGE_KEY = 'army_march_custom_questions_v1';

export const QUIZ_CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'english', label: '🇬🇧 Tiếng Anh THCS' },
  { id: 'general', label: '📚 Đố vui & Bài cũ' },
  { id: 'custom', label: '✏️ Câu hỏi của Thầy' },
];

export const DEFAULT_MARCH_QUESTIONS = [
  {
    id: 'en-1',
    category: 'english',
    question: 'Choose the correct form: "She usually ______ to school by bicycle."',
    options: ['go', 'goes', 'going', 'went'],
    correctIndex: 1,
    explanation: 'Chủ ngữ "She" ngôi 3 số ít + thì Hiện tại đơn (usually) dùng "goes".',
  },
  {
    id: 'en-2',
    category: 'english',
    question: 'What is the opposite of "generous"?',
    options: ['kind', 'selfish', 'helpful', 'friendly'],
    correctIndex: 1,
    explanation: '"Generous" (rộng lượng) trái nghĩa với "selfish" (ích kỷ).',
  },
  {
    id: 'en-3',
    category: 'english',
    question: 'Find the mistake: "They was playing football at 4 PM yesterday."',
    options: ['They', 'was', 'playing', 'yesterday'],
    correctIndex: 1,
    explanation: 'Chủ ngữ số nhiều "They" trong Quá khứ tiếp diễn dùng "were", không dùng "was".',
  },
  {
    id: 'en-4',
    category: 'english',
    question: 'Complete: "If it rains tomorrow, we ______ the picnic."',
    options: ['cancel', 'will cancel', 'cancelled', 'would cancel'],
    correctIndex: 1,
    explanation: 'Câu điều kiện loại 1: If + Hiện tại đơn, S + will + V nguyên mẫu.',
  },
  {
    id: 'en-5',
    category: 'english',
    question: 'Which word has the underlined "ch" pronounced differently?',
    options: ['school', 'scholarship', 'chemistry', 'children'],
    correctIndex: 3,
    explanation: '"children" phát âm là /tʃ/, ba từ còn lại phát âm là /k/.',
  },
  {
    id: 'en-6',
    category: 'english',
    question: 'Choose the preposition: "Ha Long Bay is famous ______ its limestone islands."',
    options: ['about', 'with', 'for', 'in'],
    correctIndex: 2,
    explanation: 'Cấu trúc "be famous for + N": nổi tiếng về điều gì.',
  },
  {
    id: 'en-7',
    category: 'english',
    question: 'Complete: "My brother enjoys ______ comic books in his free time."',
    options: ['read', 'to read', 'reading', 'reads'],
    correctIndex: 2,
    explanation: 'Động từ "enjoy + V-ing" (thích làm gì).',
  },
  {
    id: 'en-8',
    category: 'english',
    question: 'Choose the correct tense: "We ______ this museum twice."',
    options: ['visit', 'visited', 'have visited', 'are visiting'],
    correctIndex: 2,
    explanation: 'Có "twice" (hai lần, trải nghiệm) dùng thì Hiện tại hoàn thành "have visited".',
  },
  {
    id: 'en-9',
    category: 'english',
    question: 'What does "volunteer" mean in Vietnamese?',
    options: ['Kỹ sư', 'Tình nguyện viên', 'Họa sĩ', 'Phi công'],
    correctIndex: 1,
    explanation: '"Volunteer" nghĩa là tình nguyện viên / làm tình nguyện.',
  },
  {
    id: 'en-10',
    category: 'english',
    question: 'Choose the correct comparative: "This exercise is ______ than the last one."',
    options: ['more easy', 'easier', 'easiest', 'easyer'],
    correctIndex: 1,
    explanation: 'Tính từ 2 âm tiết tận cùng bằng "-y" (easy) đổi thành "-ier" (easier).',
  },
  {
    id: 'en-11',
    category: 'english',
    question: 'Choose the correct passive: "The letter ______ yesterday."',
    options: ['sent', 'is sent', 'was sent', 'were sent'],
    correctIndex: 2,
    explanation: 'Bị động thì Quá khứ đơn với chủ ngữ số ít "The letter": was + V3 (was sent).',
  },
  {
    id: 'en-12',
    category: 'english',
    question: 'Best response: "Thank you very much for your help!" — "______"',
    options: ['You are welcome!', 'Yes, please.', 'No, I do not.', 'See you later!'],
    correctIndex: 0,
    explanation: '"You are welcome!" (Không có chi!) là cách đáp lại lời cảm ơn lịch sự.',
  },
  {
    id: 'gen-1',
    category: 'general',
    question: 'Ngày thành lập Quân đội Nhân dân Việt Nam là ngày nào?',
    options: ['19/08', '02/09', '22/12', '30/04'],
    correctIndex: 2,
    explanation: 'Ngày 22/12/1944 là ngày thành lập Quân đội Nhân dân Việt Nam.',
  },
  {
    id: 'gen-2',
    category: 'general',
    question: 'Đỉnh núi cao nhất Việt Nam ("Nóc nhà Đông Dương") tên là gì?',
    options: ['Núi Bà Đen', 'Fansipan', 'Langbiang', 'Bạch Mã'],
    correctIndex: 1,
    explanation: 'Đỉnh Fansipan (3.143m, dãy Hoàng Liên Sơn) là đỉnh núi cao nhất Việt Nam.',
  },
  {
    id: 'gen-3',
    category: 'general',
    question: 'Trong lớp học, việc làm nào sau đây thể hiện tinh thần đoàn kết Tổ tốt nhất?',
    options: [
      'Chỉ làm bài của riêng mình',
      'Hỗ trợ bạn cùng Tổ ôn bài và giữ nề nếp',
      'Nói chuyện riêng trong giờ học',
      'Đi học muộn không xin phép',
    ],
    correctIndex: 1,
    explanation: 'Cùng nhau học tập, hỗ trợ bạn bè và giữ nề nếp giúp cả Tổ tiến bộ.',
  },
  {
    id: 'gen-4',
    category: 'general',
    question: 'Hành tinh nào được mệnh danh là "Hành tinh Đỏ" trong Hệ Mặt Trời?',
    options: ['Sao Kim', 'Sao Hỏa', 'Sao Mộc', 'Sao Thổ'],
    correctIndex: 1,
    explanation: 'Sao Hỏa (Mars) có bề mặt giàu oxit sắt tạo màu đỏ đặc trưng.',
  },
];

export function loadCustomMarchQuestions() {
  try {
    const raw = localStorage.getItem(CUSTOM_QUIZ_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

export function saveCustomMarchQuestions(list) {
  try {
    localStorage.setItem(CUSTOM_QUIZ_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {}
}
