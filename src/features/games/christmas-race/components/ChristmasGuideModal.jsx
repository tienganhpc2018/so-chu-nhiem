import React from 'react';
import { X, HelpCircle, Keyboard, Sparkles } from 'lucide-react';

export default function ChristmasGuideModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  const shortcuts = [
    { key: 'Space', desc: 'Bắt đầu cuộc đua / Tạm dừng / Tiếp tục' },
    { key: 'Enter', desc: 'Đua tiếp lượt mới (khi đang ở màn hình kết quả)' },
    { key: 'F', desc: 'Bật / Tắt chế độ Toàn màn hình (trình chiếu Tivi lớp học)' },
    { key: 'M', desc: 'Bật / Tắt Nhạc nền Giáng sinh' },
    { key: 'S', desc: 'Bật / Tắt Âm thanh hiệu ứng (chuông tuần lộc, đếm ngược)' },
    { key: 'L', desc: 'Mở / Thu gọn Bảng Xếp Hạng cuộc đua' },
    { key: 'R', desc: 'Đặt lại lượt đua (có xác nhận an toàn)' },
    { key: 'Esc', desc: 'Đóng hộp thoại đang mở (không thoát nhầm khỏi game)' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl border-2 border-amber-300/70 bg-[#12355B] text-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-[#D62839] to-[#146B3A] border-b border-amber-300/40">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-amber-300" />
            <h2 className="text-base font-black uppercase">
              Hướng Dẫn Trò Chơi — Cuộc Đua Ông Già Noel
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-black/25 hover:bg-black/45 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs sm:text-sm leading-relaxed">
          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-2">
            <h3 className="font-black text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> 5 Chế Độ Chơi Linh Hoạt
            </h3>
            <ul className="space-y-1.5 text-slate-100 list-disc pl-5">
              <li><b>Mode 01 — Gọi tên ngẫu nhiên:</b> Cả lớp hóa thân Ông già Noel chạy đua; người về nhất nhảy lên xe tuần lộc đón gọi tên.</li>
              <li><b>Mode 02 — Đếm ngược & Trả lời:</b> Hiện sẵn câu hỏi Tiếng Anh (English 6–9) phía trên để cả lớp suy nghĩ trong khi đua; hết giờ mời bạn về nhất trả lời (đáp án chỉ mở khi Giáo viên bấm xác nhận).</li>
              <li><b>Mode 03 — Hộp quà Giáng sinh:</b> Học sinh về nhất chọn mở 1 trong 10 hộp quà bí mật nhận điểm/sao/đặc quyền.</li>
              <li><b>Mode 04 — Đua theo Đội:</b> Chia lớp thành 2–6 đội, mỗi đội 1 Ông già Noel mang màu cờ riêng.</li>
              <li><b>Mode 05 — Nhiều người thắng (Top K):</b> Chọn cùng lúc Top 2, 3, 5, 10 hoặc tùy chỉnh mà không bao giờ trùng người.</li>
            </ul>
          </div>

          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-2">
            <h3 className="font-black text-sky-300 flex items-center gap-1.5">
              <Keyboard className="w-4 h-4" /> Phím Tắt Trình Chiếu Lớp Học
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {shortcuts.map((sc) => (
                <div
                  key={sc.key}
                  className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/50 border border-white/10"
                >
                  <kbd className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-black text-xs min-w-[46px] text-center">
                    {sc.key}
                  </kbd>
                  <span className="text-xs text-slate-200">{sc.desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-300/40 text-xs text-emerald-100">
            🛡️ <b>Đảm bảo công bằng tuyệt đối:</b> Thuật toán Fisher-Yates kết hợp <code>crypto.getRandomValues()</code> xác định kết quả đúng 1 lần trước khi chạy. Tạm dừng, chuyển tab, tua nhanh hay tải lại trang (F5) đều KHÔNG làm thay đổi người chiến thắng.
          </div>
        </div>
      </div>
    </div>
  );
}
