import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { X, QrCode, RefreshCw, ShieldCheck, AlertTriangle, Copy, Check, Smartphone, Ban } from 'lucide-react';
import { formatVNDate } from '../utils/melonCalendar';

const PUBLIC_BASE_STORAGE_KEY = 'mrhai_melon_qr_public_base_url_v1';
const PAIR_TTL_MINUTES = 15;

export function isLocalhostUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    const host = (u.hostname || '').toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '0.0.0.0';
  } catch {
    return true;
  }
}

/**
 * Tạo URL điều khiển điện thoại an toàn cho mã QR:
 * - TUYỆT ĐỐI KHÔNG chứa localhost (nếu đang chạy localhost phải dùng URL triển khai/LAN hợp lệ)
 * - TUYỆT ĐỐI KHÔNG chứa mật khẩu, access_token, refresh_token, service_role key hay thông tin học sinh
 * - Chỉ chứa định tuyến lớp, ngày, buổi và mã ghép nối có thời hạn (không thay thế đăng nhập giáo viên)
 */
export function buildSafePhoneControlUrl({ baseUrl, classId, selectedDate, sessionSlot, pairCode }) {
  const cleanedBase = String(baseUrl || '').trim().replace(/\/+$/, '');
  if (!cleanedBase || isLocalhostUrl(cleanedBase)) {
    return null;
  }
  const url = new URL(`${cleanedBase}/vuon-dua`);
  url.searchParams.set('mode', 'control');
  if (classId) url.searchParams.set('classId', String(classId));
  if (selectedDate) url.searchParams.set('date', String(selectedDate));
  if (sessionSlot) url.searchParams.set('slot', String(sessionSlot));
  if (pairCode) url.searchParams.set('pair', String(pairCode));
  return url.toString();
}

function generateShortPairCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const arr = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < 6; i += 1) arr[i] = Math.floor(Math.random() * 256);
  }
  for (let i = 0; i < 6; i += 1) {
    out += chars[arr[i] % chars.length];
  }
  return out;
}

export const MelonQrControlModal = ({
  isOpen,
  classId = '',
  className = '',
  selectedDate = '',
  sessionSlot = 'S1',
  sessionLabel = '',
  onClose,
}) => {
  const initialOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const defaultBase = !isLocalhostUrl(initialOrigin)
    ? initialOrigin
    : (() => {
        try {
          return localStorage.getItem(PUBLIC_BASE_STORAGE_KEY) || '';
        } catch {
          return '';
        }
      })();

  const [baseUrlInput, setBaseUrlInput] = useState(defaultBase);
  const [pairCode, setPairCode] = useState(() => generateShortPairCode());
  const [expiresAt, setExpiresAt] = useState(() => Date.now() + PAIR_TTL_MINUTES * 60 * 1000);
  const [isRevoked, setIsRevoked] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const safeUrl = useMemo(() => {
    if (isRevoked) return null;
    return buildSafePhoneControlUrl({
      baseUrl: baseUrlInput,
      classId,
      selectedDate,
      sessionSlot,
      pairCode,
    });
  }, [baseUrlInput, classId, selectedDate, sessionSlot, pairCode, isRevoked]);

  useEffect(() => {
    if (!isOpen) return;
    if (!safeUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(safeUrl, {
      width: 260,
      margin: 2,
      color: { dark: '#104735', light: '#fffef6' },
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch(() => setQrDataUrl(''));
  }, [isOpen, safeUrl]);

  if (!isOpen) return null;

  const isLocalInvalid = Boolean(baseUrlInput.trim()) && isLocalhostUrl(baseUrlInput.trim());
  const minutesLeft = Math.max(0, Math.ceil((expiresAt - Date.now()) / 60000));

  const handleSaveBaseUrl = (val) => {
    setBaseUrlInput(val);
    try {
      if (val && !isLocalhostUrl(val)) {
        localStorage.setItem(PUBLIC_BASE_STORAGE_KEY, val.trim());
      }
    } catch {
      // ignore
    }
  };

  const handleRegeneratePair = () => {
    setIsRevoked(false);
    setPairCode(generateShortPairCode());
    setExpiresAt(Date.now() + PAIR_TTL_MINUTES * 60 * 1000);
  };

  const handleCopy = async () => {
    if (!safeUrl) return;
    try {
      await navigator.clipboard.writeText(safeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-3 bg-[#102d26]/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mã QR Điều khiển bằng điện thoại"
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-[#fffcf0] text-[#184837] border-2 border-[#d6dfcb] shadow-2xl p-5 space-y-3.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-[#104735] text-[#ffda72] flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-[#104735]">Điều khiển bằng điện thoại</h2>
              <p className="text-[11px] font-bold text-[#184837]/80">
                Lớp {className} · {formatVNDate(selectedDate)} · {sessionLabel || sessionSlot}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white hover:bg-slate-100 border border-[#d6dfcb]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cấu hình địa chỉ triển khai (cấm localhost trong mã QR cho điện thoại) */}
        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-[#104735]">
            Địa chỉ truy cập trên điện thoại (URL Vercel Preview / Domain hoặc IP mạng LAN):
          </label>
          <input
            type="url"
            value={baseUrlInput}
            onChange={(e) => handleSaveBaseUrl(e.target.value)}
            placeholder="VD: https://so-chu-nhiem-git-feat-vuon-dua.vercel.app"
            className="w-full px-3 py-2 rounded-xl bg-white border border-[#d6dfcb] text-xs font-bold outline-none focus:border-[#187451]"
          />
          {(!baseUrlInput.trim() || isLocalInvalid) && (
            <div className="p-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-[11px] font-bold flex items-start gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Không sử dụng <code>localhost</code> trong mã QR cho điện thoại. Hãy nhập URL Vercel Preview hoặc IP mạng Wi-Fi nội bộ (VD: <code>http://192.168.1.20:5179</code>).
              </span>
            </div>
          )}
        </div>

        {/* Vùng hiển thị mã QR */}
        <div className="rounded-2xl bg-white border-2 border-[#d6dfcb] p-4 flex flex-col items-center justify-center gap-2.5 text-center">
          {isRevoked ? (
            <div className="py-8 space-y-2">
              <Ban className="w-10 h-10 text-rose-600 mx-auto" />
              <div className="text-xs font-black text-rose-800">Mã ghép nối đã bị thu hồi</div>
              <button
                type="button"
                onClick={handleRegeneratePair}
                className="px-3.5 py-1.5 rounded-xl bg-[#187451] text-white text-xs font-black"
              >
                Tạo mã QR mới
              </button>
            </div>
          ) : qrDataUrl ? (
            <>
              <img
                src={qrDataUrl}
                alt="Mã QR mở Teacher Control Mode trên điện thoại"
                className="w-56 h-56 rounded-xl border border-[#e3e9d8]"
              />
              <div className="flex items-center gap-2 text-xs font-black text-[#104735]">
                <Smartphone className="w-4 h-4 text-[#187451]" />
                <span>Mã phiên: {pairCode}</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10.5px]">
                  Hết hạn sau ~{minutesLeft} phút
                </span>
              </div>
              <div className="w-full text-[10.5px] font-mono bg-[#f6f4df] p-2 rounded-xl text-[#184837] break-all">
                {safeUrl}
              </div>
            </>
          ) : (
            <div className="py-8 text-xs font-bold text-slate-500">
              Nhập URL triển khai hợp lệ ở trên để sinh mã QR cho điện thoại.
            </div>
          )}
        </div>

        {/* Cam kết bảo mật mã QR */}
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-950 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <span>
            Mã QR <b>không</b> chứa mật khẩu, token hay thông tin học sinh. Khi mở trên điện thoại vẫn yêu cầu <b>đăng nhập tài khoản giáo viên</b> và máy chủ kiểm tra quyền truy cập lớp.
          </span>
        </div>

        {/* Nút thao tác */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleRegeneratePair}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-[#d6dfcb] text-xs font-extrabold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Đổi mã</span>
            </button>
            <button
              type="button"
              disabled={isRevoked}
              onClick={() => setIsRevoked(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-800 border border-rose-200 text-xs font-extrabold"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>Thu hồi</span>
            </button>
          </div>

          <button
            type="button"
            disabled={!safeUrl}
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#187451] hover:bg-[#125d40] disabled:opacity-40 text-white text-xs font-black"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Đã sao chép link' : 'Sao chép link ĐT'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
