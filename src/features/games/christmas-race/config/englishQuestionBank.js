// Ngân hàng câu hỏi Tiếng Anh THCS Lớp 6-9 (Global Success) tích hợp cho Christmas Race
// Chỉ hiển thị lời giải & phiên âm IPA khi có dữ liệu thật, không tự bịa lời giải

const CUSTOM_XMAS_QUESTIONS_KEY = 'christmas_race_custom_questions_v1';

export const ENGLISH_GRADES = [
  'Tất cả',
  '⭐ Câu hỏi của Thầy',
  'English 6',
  'English 7',
  'English 8',
  'English 9',
];
export const ENGLISH_SKILLS = ['Tất cả', 'Grammar', 'Vocabulary', 'Pronunciation', 'Communication', 'Reading'];
export const QUESTION_TYPES = ['Tất cả', 'Multiple Choice', 'True/False', 'Fill in the blanks'];

export const ENGLISH_QUESTION_BANK = [
  {
    id: 'gs6-u1-1',
    grade: 'English 6',
    unit: 'Unit 1: My New School',
    skill: 'Grammar',
    type: 'Multiple Choice',
    level: 'Nhận biết',
    question: 'Phong and Duy ______ to school together every morning.',
    options: ['walk', 'walks', 'walking', 'is walking'],
    correctIndex: 0,
    grammarPoint: 'Thì Hiện tại đơn (Present Simple)',
    formula: 'S (số nhiều) + V(nguyên mẫu)',
    explanation: 'Chủ ngữ "Phong and Duy" là số nhiều, dấu hiệu "every morning" dùng Hiện tại đơn → walk.',
    translation: 'Phong và Duy đi bộ đến trường cùng nhau mỗi sáng.',
    vocabulary: [{ word: 'together', ipa: '/təˈɡeð.ər/', meaning: 'cùng nhau' }],
  },
  {
    id: 'gs6-u3-2',
    grade: 'English 6',
    unit: 'Unit 3: My Friends',
    skill: 'Vocabulary',
    type: 'Multiple Choice',
    level: 'Thông hiểu',
    question: 'My best friend always helps everyone in class. She is very ______.',
    options: ['shy', 'helpful', 'boring', 'lazy'],
    correctIndex: 1,
    grammarPoint: 'Tính từ miêu tả tính cách',
    explanation: '"always helps everyone" (luôn giúp mọi người) tương ứng với tính từ "helpful" (hay giúp đỡ).',
    translation: 'Bạn thân của em luôn giúp mọi người trong lớp. Bạn ấy rất tốt bụng/hay giúp đỡ.',
    vocabulary: [{ word: 'helpful', ipa: '/ˈhelp.fəl/', meaning: 'hay giúp đỡ, có ích' }],
  },
  {
    id: 'gs6-u6-3',
    grade: 'English 6',
    unit: 'Unit 6: Our Tet Holiday',
    skill: 'Grammar',
    type: 'True/False',
    level: 'Nhận biết',
    question: 'True or False: "You should break things during Tet holiday."',
    options: ['True (Đúng)', 'False (Sai)'],
    correctIndex: 1,
    grammarPoint: 'Modal verb: should / shouldn\'t',
    formula: 'S + should / shouldn\'t + V(nguyên mẫu)',
    explanation: 'Theo phong tục ngày Tết, chúng ta KHÔNG nên làm vỡ đồ đạc → phải dùng "shouldn\'t".',
    translation: 'Bạn nên làm vỡ đồ trong dịp Tết → Sai.',
    vocabulary: [{ word: 'break', ipa: '/breɪk/', meaning: 'làm vỡ' }],
  },
  {
    id: 'gs7-u1-1',
    grade: 'English 7',
    unit: 'Unit 1: Hobbies',
    skill: 'Grammar',
    type: 'Multiple Choice',
    level: 'Thông hiểu',
    question: 'My sister enjoys ______ Christmas cards in December.',
    options: ['make', 'to make', 'making', 'makes'],
    correctIndex: 2,
    grammarPoint: 'Verbs of liking + V-ing',
    formula: 'enjoy / love / like / hate + V-ing',
    explanation: 'Sau động từ "enjoy" luôn dùng danh động từ (V-ing) → making.',
    translation: 'Chị gái em thích làm thiệp Giáng sinh vào tháng 12.',
    vocabulary: [{ word: 'enjoy', ipa: '/ɪnˈdʒɔɪ/', meaning: 'yêu thích, tận hưởng' }],
  },
  {
    id: 'gs7-u3-2',
    grade: 'English 7',
    unit: 'Unit 3: Community Service',
    skill: 'Grammar',
    type: 'Multiple Choice',
    level: 'Thông hiểu',
    question: 'Last Sunday, our class ______ old books to children in the mountainous area.',
    options: ['donate', 'donates', 'donated', 'donating'],
    correctIndex: 2,
    grammarPoint: 'Thì Quá khứ đơn (Past Simple)',
    formula: 'S + V2/V-ed',
    explanation: 'Có trạng từ chỉ thời gian quá khứ "Last Sunday" → dùng động từ thêm -ed: donated.',
    translation: 'Chủ nhật tuần trước, lớp chúng em đã quyên góp sách cũ cho trẻ em vùng núi.',
    vocabulary: [{ word: 'donate', ipa: '/dəʊˈneɪt/', meaning: 'quyên góp, ủng hộ' }],
  },
  {
    id: 'gs7-u6-3',
    grade: 'English 7',
    unit: 'Unit 6: A Visit to a School',
    skill: 'Grammar',
    type: 'Fill in the blanks',
    level: 'Nhận biết',
    question: 'Christmas Day is ______ December 25th every year.',
    options: ['in', 'on', 'at', 'to'],
    correctIndex: 1,
    grammarPoint: 'Giới từ chỉ thời gian (in / on / at)',
    formula: 'on + ngày cụ thể (on December 25th)',
    explanation: 'Trước ngày tháng cụ thể (December 25th) luôn dùng giới từ "on".',
    translation: 'Ngày Giáng sinh diễn ra vào ngày 25 tháng 12 hàng năm.',
    vocabulary: [{ word: 'celebrate', ipa: '/ˈsel.ə.breɪt/', meaning: 'tổ chức lễ kỷ niệm' }],
  },
  {
    id: 'gs8-u2-1',
    grade: 'English 8',
    unit: 'Unit 2: Life in the Countryside',
    skill: 'Grammar',
    type: 'Multiple Choice',
    level: 'Thông hiểu',
    question: 'Santa\'s reindeer run ______ than normal deer in winter.',
    options: ['fast', 'more fast', 'faster', 'fastest'],
    correctIndex: 2,
    grammarPoint: 'So sánh hơn của trạng từ ngắn',
    formula: 'Adv-er + than',
    explanation: '"fast" là trạng từ ngắn và có "than" nên dùng dạng so sánh hơn "faster".',
    translation: 'Tuần lộc của ông già Noel chạy nhanh hơn hươu bình thường vào mùa đông.',
    vocabulary: [{ word: 'reindeer', ipa: '/ˈreɪn.dɪər/', meaning: 'con tuần lộc' }],
  },
  {
    id: 'gs8-u5-2',
    grade: 'English 8',
    unit: 'Unit 5: Our Customs and Traditions',
    skill: 'Communication',
    type: 'Multiple Choice',
    level: 'Thông hiểu',
    question: 'Student A: "Merry Christmas and Happy New Year!" — Student B: "______"',
    options: [
      'Thank you! The same to you!',
      'Yes, I am fine.',
      'You are late.',
      'Not at all.',
    ],
    correctIndex: 0,
    grammarPoint: 'Giao tiếp chúc mừng lễ hội',
    explanation: '"Thank you! The same to you!" (Cảm ơn! Chúc bạn cũng vậy nhé!) là cách đáp lại lời chúc tự nhiên nhất.',
    translation: 'HS A: "Giáng sinh an lành và Năm mới vui vẻ!" — HS B: "Cảm ơn! Chúc bạn cũng vậy nhé!"',
    vocabulary: [{ word: 'tradition', ipa: '/trəˈdɪʃ.ən/', meaning: 'truyền thống' }],
  },
  {
    id: 'gs8-u6-3',
    grade: 'English 8',
    unit: 'Unit 6: Lifestyles',
    skill: 'Grammar',
    type: 'Multiple Choice',
    level: 'Vận dụng',
    question: 'If it snows heavily tonight, we ______ a big snowman tomorrow.',
    options: ['build', 'built', 'will build', 'building'],
    correctIndex: 2,
    grammarPoint: 'Câu điều kiện loại 1 (First Conditional)',
    formula: 'If + S + V(hiện tại đơn), S + will + V(nguyên mẫu)',
    explanation: 'Mệnh đề If chia Hiện tại đơn ("snows"), mệnh đề chính diễn tả khả năng xảy ra ở tương lai dùng "will build".',
    translation: 'Nếu tối nay tuyết rơi dày, ngày mai chúng ta sẽ đắp một người tuyết thật to.',
    vocabulary: [{ word: 'heavily', ipa: '/ˈhev.ɪ.li/', meaning: 'nặng hạt, dày đặc' }],
  },
  {
    id: 'gs9-u1-1',
    grade: 'English 9',
    unit: 'Unit 1: Local Community',
    skill: 'Vocabulary',
    type: 'Multiple Choice',
    level: 'Thông hiểu',
    question: 'Choose the word whose underlined "ch" is pronounced differently:',
    options: ['school', 'chemistry', 'Christmas', 'children'],
    correctIndex: 3,
    grammarPoint: 'Phát âm phụ âm "ch"',
    explanation: '"children" phát âm là /tʃ/, trong khi "school", "chemistry", "Christmas" phát âm là /k/.',
    vocabulary: [{ word: 'Christmas', ipa: '/ˈkrɪs.məs/', meaning: 'Lễ Giáng sinh' }],
  },
  {
    id: 'gs9-u4-2',
    grade: 'English 9',
    unit: 'Unit 4: Remembering the Past',
    skill: 'Grammar',
    type: 'Multiple Choice',
    level: 'Vận dụng',
    question: 'I wish it ______ snow in my hometown this Christmas.',
    options: ['will', 'would', 'can', 'is'],
    correctIndex: 1,
    grammarPoint: 'Câu ước với "wish" (tương lai / hiện tại)',
    formula: 'S + wish(es) + S + V2 / would + V',
    explanation: 'Diễn tả điều ước không có thật / mong ước ở tương lai dùng "would + V".',
    translation: 'Em ước gì Giáng sinh này quê em sẽ có tuyết rơi.',
    vocabulary: [{ word: 'hometown', ipa: '/ˈhəʊm.taʊn/', meaning: 'quê hương' }],
  },
  {
    id: 'gs9-u5-3',
    grade: 'English 9',
    unit: 'Unit 5: Our Experiences',
    skill: 'Grammar',
    type: 'Multiple Choice',
    level: 'Vận dụng',
    question: 'Have you ever ______ a real sleigh pulled by reindeer?',
    options: ['ride', 'rode', 'ridden', 'riding'],
    correctIndex: 2,
    grammarPoint: 'Thì Hiện tại hoàn thành (Present Perfect)',
    formula: 'Have/Has + S + ever + V3/V-ed?',
    explanation: 'Câu hỏi trải nghiệm "Have you ever + V3?" → dạng quá khứ phân từ của "ride" là "ridden".',
    translation: 'Bạn đã bao giờ đi xe trượt tuyết thật do tuần lộc kéo chưa?',
    vocabulary: [{ word: 'sleigh', ipa: '/sleɪ/', meaning: 'xe trượt tuyết' }],
  },
];

export function loadCustomChristmasQuestions(classId = 'default') {
  try {
    const key = `${CUSTOM_XMAS_QUESTIONS_KEY}_${classId || 'default'}`;
    const raw = localStorage.getItem(key) || localStorage.getItem(CUSTOM_XMAS_QUESTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

export function saveCustomChristmasQuestions(list, classId = 'default') {
  try {
    const key = `${CUSTOM_XMAS_QUESTIONS_KEY}_${classId || 'default'}`;
    localStorage.setItem(key, JSON.stringify(list));
  } catch (e) {}
}

/**
 * Phân tích nhanh văn bản Thầy dán từ Word / Excel theo định dạng:
 *   Câu hỏi | Đáp án A | Đáp án B | Đáp án C | Đáp án D | A (hoặc B/C/D/1/2/3/4) | Giải thích (tùy chọn)
 */
export function parseQuickTeacherQuestions(rawText = '') {
  const lines = String(rawText)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const created = [];
  lines.forEach((line, idx) => {
    const sep = line.includes('|') ? '|' : '\t';
    const parts = line.split(sep).map((p) => p.trim());
    if (parts.length < 2) return;
    const question = parts[0];
    if (!question) return;

    const options = parts.slice(1, 5).filter(Boolean);
    let correctIndex = 0;
    const ansRaw = (parts[5] || 'A').toUpperCase();
    if (['A', 'B', 'C', 'D'].includes(ansRaw)) {
      correctIndex = ['A', 'B', 'C', 'D'].indexOf(ansRaw);
    } else if (/^[1-4]$/.test(ansRaw)) {
      correctIndex = Number(ansRaw) - 1;
    }
    if (options.length > 0 && correctIndex >= options.length) {
      correctIndex = 0;
    }

    created.push({
      id: `teacher-q-${Date.now()}-${idx}`,
      grade: '⭐ Câu hỏi của Thầy',
      unit: 'Câu hỏi ôn tập của Thầy',
      skill: 'Grammar',
      type: options.length >= 2 ? 'Multiple Choice' : 'Short Answer',
      level: 'Ôn tập lớp',
      question,
      options,
      correctIndex,
      explanation: parts[6] || '',
      isTeacherCustom: true,
    });
  });

  return created;
}
