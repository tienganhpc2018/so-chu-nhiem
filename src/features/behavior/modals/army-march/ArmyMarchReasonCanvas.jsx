import React, { useEffect, useRef } from 'react';
import { MARCH_ASSETS, resolveStudentFullName } from './armyMarchConfig';
import { drawChibiSoldier, drawSoldierNameplates } from './soldierRenderer';

// Vẽ chú khỉ rừng hoạt hình đu dây cầm chuối vui nhộn
function drawCartoonMonkey(ctx, x, y, time, seed = 0, holdingBanana = true) {
  ctx.save();
  const swing = Math.sin(time * 4.5 + seed) * 0.16;
  ctx.translate(x, y);
  ctx.rotate(swing);

  // Dây leo từ trên cao xuống
  ctx.strokeStyle = '#3F6212';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, -140);
  ctx.quadraticCurveTo(8, -70, 0, -14);
  ctx.stroke();

  // Đuôi cong
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, 12);
  ctx.bezierCurveTo(-28, 16, -26, -6, -18, -10);
  ctx.stroke();

  // Thân khỉ nâu
  ctx.fillStyle = '#92400E';
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 10, 13, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bụng kem
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.ellipse(0, 11, 7.5, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tai tròn 2 bên
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.arc(-14, -9, 6, 0, Math.PI * 2);
  ctx.arc(14, -9, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Đầu & mặt khỉ
  ctx.beginPath();
  ctx.arc(0, -10, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FED7AA';
  ctx.beginPath();
  ctx.ellipse(0, -7, 10, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mắt cười tít
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-4.5, -10, 2.6, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(4.5, -10, 2.6, Math.PI, 0);
  ctx.stroke();

  // Miệng cười toe toét
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(0, -4.5, 4.5, 0, Math.PI);
  ctx.fill();

  // Quả chuối vàng trên tay
  if (holdingBanana) {
    ctx.save();
    ctx.translate(15, 8);
    ctx.rotate(-0.5 + Math.sin(time * 8 + seed) * 0.25);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#A16207';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0.2, Math.PI * 0.95);
    ctx.quadraticCurveTo(0, 5, 9.5, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

// Vẽ biển chỉ đường ngã ba rừng hài hước (cho lý do Đi lạc)
function drawLostSignpost(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);

  // Cọc gỗ
  ctx.fillStyle = '#78350F';
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-7, -125, 14, 130, 4);
  ctx.fill();
  ctx.stroke();

  // Mũi tên trái
  ctx.fillStyle = '#FEF3C7';
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(6, -112);
  ctx.lineTo(-76, -112);
  ctx.lineTo(-92, -97);
  ctx.lineTo(-76, -82);
  ctx.lineTo(6, -82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mũi tên phải
  ctx.beginPath();
  ctx.moveTo(-6, -74);
  ctx.lineTo(80, -74);
  ctx.lineTo(96, -59);
  ctx.lineTo(80, -44);
  ctx.lineTo(-6, -44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7C2D12';
  ctx.fillText('← ĐỈNH NÚI?', -38, -97);
  ctx.fillText('LỐI NÀO? →', 42, -59);

  ctx.restore();
}

// Vẽ cánh bướm rừng bay rập rờn
function drawButterfly(ctx, x, y, time, color = '#FACC15', seed = 0) {
  ctx.save();
  const flap = 0.45 + Math.abs(Math.sin(time * 13 + seed)) * 0.65;
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 4 + seed) * 0.25);

  ctx.fillStyle = color;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-7 * flap, -4, 9 * flap, 6, -0.35, 0, Math.PI * 2);
  ctx.ellipse(7 * flap, -4, 9 * flap, 6, 0.35, 0, Math.PI * 2);
  ctx.ellipse(-5 * flap, 4, 6 * flap, 4.5, 0.25, 0, Math.PI * 2);
  ctx.ellipse(5 * flap, 4, 6 * flap, 4.5, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.ellipse(0, 0, 2, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Vẽ cơm nắm muối vừng & hộp cơm nhỏ
function drawRiceBall(ctx, x, y, time) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 6) * 2.5);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(15, -2, 13, 10);
  ctx.quadraticCurveTo(0, 14, -13, 10);
  ctx.quadraticCurveTo(-15, -2, 0, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lá rong biển / lá chuối bọc đáy
  ctx.fillStyle = '#15803D';
  ctx.beginPath();
  ctx.roundRect(-8, 1, 16, 10, 3);
  ctx.fill();

  // Vừng đen chấm nhỏ
  ctx.fillStyle = '#1E293B';
  [[-4, -4], [3, -6], [0, -2], [5, -1]].forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.arc(sx, sy, 1.3, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

/**
 * Cắt cảnh hoạt hình 2D đa lý do hài hước cho chiến sĩ tụt lại (cho khỉ ăn, đi lạc, ngủ quên, ăn cơm nắm, bắt bướm)
 */
export default function ArmyMarchReasonCanvas({ reason, students = [] }) {
  const canvasRef = useRef(null);
  const bgImgRef = useRef(null);

  const targets =
    students.length > 0
      ? students
      : [{ id: 'fallback', name: 'Chiến sĩ', shortName: 'Chiến sĩ', gender: 'male' }];
  const isGroup = targets.length > 1;
  const reasonId = reason?.id || 'feed_monkey';

  useEffect(() => {
    const img = new Image();
    img.src = MARCH_ASSETS[reason?.bgKey] || MARCH_ASSETS.bgForest;
    bgImgRef.current = img;
  }, [reason?.bgKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId;
    const startMs = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth || 960;
      const h = parent.clientHeight || 540;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const render = (now) => {
      const t = (now - startMs) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      ctx.clearRect(0, 0, w, h);

      // 1. Nền tranh 2D Digital Painting có zoom nhẹ điện ảnh
      const zoom = 1.06 + Math.min(0.08, t * 0.035);
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(zoom, zoom);
      ctx.translate(-w * 0.5, -h * 0.5);
      const img = bgImgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        const aspect = img.naturalWidth / img.naturalHeight;
        const drawW = Math.max(w, h * aspect);
        const drawH = drawW / aspect;
        ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
      } else {
        ctx.fillStyle = '#14532D';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();

      // Phủ chiều sâu ấm áp + viền tối nhẹ
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.52, w * 0.16, w * 0.5, h * 0.52, w * 0.65);
      grad.addColorStop(0, 'rgba(255, 251, 235, 0.08)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.52)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Mặt đất cỏ rêu cho nhân vật đứng/ngồi vững chắc
      const groundY = h * 0.72;
      ctx.fillStyle = 'rgba(20, 83, 45, 0.55)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, groundY + 12, w * 0.38, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Đạo cụ đặc trưng phía sau nhân vật theo từng lý do
      if (reasonId === 'lost_way') {
        drawLostSignpost(ctx, w * 0.68, groundY + 6);
      } else if (reasonId === 'nap_tree') {
        // Thân cây đa cổ thụ rêu phong để dựa lưng ngủ quên
        ctx.save();
        ctx.fillStyle = '#5C3A21';
        ctx.strokeStyle = '#3B2314';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(w * 0.22, h * 0.08, 72, groundY - h * 0.08 + 18, 18);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#166534';
        ctx.beginPath();
        ctx.arc(w * 0.25, h * 0.14, 95, 0, Math.PI * 2);
        ctx.arc(w * 0.34, h * 0.12, 75, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (reasonId === 'snack_break') {
        // Tảng đá rêu làm bàn ăn dã chiến
        ctx.fillStyle = '#64748B';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(w * 0.62, groundY - 12, 46, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawRiceBall(ctx, w * 0.61, groundY - 32, t);
        drawRiceBall(ctx, w * 0.65, groundY - 26, t + 1.2);
      }

      // 3. Vẽ 1 hoặc 3 chiến sĩ chibi thể hiện đúng hành động của lý do!
      const baseScale = Math.min(isGroup ? 1.5 : 1.95, h / (isGroup ? 320 : 250));
      const plates = [];

      targets.forEach((st, idx) => {
        const spreadX = isGroup ? (idx - (targets.length - 1) / 2) * 105 : 0;
        const centerX =
          reasonId === 'nap_tree'
            ? w * 0.38 + spreadX * 0.8
            : reasonId === 'lost_way'
            ? w * 0.44 + spreadX * 0.85
            : w * 0.45 + spreadX;
        const sy = groundY + (isGroup && idx % 2 === 1 ? 14 : 0);

        let animState = 'idle';
        let facing = 1;
        let isHoldingMap = false;

        if (reasonId === 'feed_monkey') {
          animState = 'celebrate';
        } else if (reasonId === 'lost_way') {
          animState = 'idle';
          facing = idx % 2 === 0 ? 1 : -1;
          isHoldingMap = true;
        } else if (reasonId === 'nap_tree') {
          animState = 'tired';
        } else if (reasonId === 'snack_break') {
          animState = 'drink';
        } else if (reasonId === 'chase_butterfly') {
          animState = 'march';
        }

        drawChibiSoldier(
          ctx,
          {
            animState,
            facing,
            stridePhase: t * (reasonId === 'chase_butterfly' ? 8.5 : 3.2) + idx,
            gender: st.gender || 'male',
            seed: 5 + idx * 2,
          },
          centerX,
          sy,
          t,
          {
            scale: baseScale,
            isCommander: false,
            isHoldingMap,
            isSelectedGlow: true,
          }
        );

        // Chữ ? quay vòng trên đầu khi đi lạc / Zzz bay lên khi ngủ quên
        if (reasonId === 'lost_way') {
          ctx.save();
          ctx.font = '900 32px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 5;
          const qy = sy - 92 * baseScale + Math.sin(t * 6 + idx) * 6;
          ctx.strokeText('?', centerX + 26, qy);
          ctx.fillText('?', centerX + 26, qy);
          ctx.restore();
        } else if (reasonId === 'nap_tree') {
          for (let z = 0; z < 3; z++) {
            const zProg = (t * 0.7 + z * 0.33 + idx * 0.15) % 1;
            ctx.save();
            ctx.globalAlpha = 1 - zProg;
            ctx.font = `900 ${18 + zProg * 14}px "Segoe UI", system-ui, sans-serif`;
            ctx.fillStyle = '#FEF08A';
            ctx.strokeStyle = '#1E293B';
            ctx.lineWidth = 4;
            const zx = centerX + 24 + zProg * 36;
            const zy = sy - 76 * baseScale - zProg * 58;
            ctx.strokeText('Z', zx, zy);
            ctx.fillText('Z', zx, zy);
            ctx.restore();
          }
        }

        plates.push({
          label: st.shortName || resolveStudentFullName(st),
          anchorX: centerX,
          anchorY: sy - 70 * baseScale,
          isHighlight: true,
        });
      });

      drawSoldierNameplates(ctx, plates);

      // 4. Đạo cụ tiền cảnh sinh động theo từng lý do
      if (reasonId === 'feed_monkey') {
        drawCartoonMonkey(ctx, w * 0.67, groundY - 68, t, 0.2, true);
        drawCartoonMonkey(ctx, w * 0.76, groundY - 40, t, 2.1, true);
        drawCartoonMonkey(ctx, w * 0.22, groundY - 60, t, 3.8, true);
      } else if (reasonId === 'chase_butterfly') {
        drawButterfly(
          ctx,
          w * 0.62 + Math.sin(t * 3.2) * 45,
          groundY - 115 + Math.cos(t * 4.5) * 24,
          t,
          '#FACC15',
          0
        );
        drawButterfly(
          ctx,
          w * 0.72 + Math.cos(t * 2.8) * 38,
          groundY - 82 + Math.sin(t * 5.2) * 26,
          t,
          '#38BDF8',
          1.7
        );
        drawButterfly(
          ctx,
          w * 0.56 + Math.sin(t * 4.1) * 32,
          groundY - 148 + Math.cos(t * 3.8) * 18,
          t,
          '#FB7185',
          3.1
        );
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [reasonId, students]);

  return (
    <div className="relative w-full h-full">
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Chữ truyện tranh nổi bật (VD: KHẸC KHẸC!, Ủa?! LẠC RỒI!, KHÒ KHÒ...) */}
      <div className="absolute top-[11%] right-[8%] sm:right-[14%] rotate-6 animate-bounce pointer-events-none">
        <span
          className="text-4xl sm:text-6xl font-black text-amber-300 drop-shadow-[0_6px_0_#1e293b]"
          style={{ WebkitTextStroke: '3px #1e3a8a' }}
        >
          {reason?.callout || 'Ồ!'}
        </span>
      </div>

      {/* Dòng phụ đề hài hước ở đáy cắt cảnh */}
      <div className="absolute bottom-10 inset-x-0 text-center px-4 pointer-events-none">
        <span className="inline-block px-6 py-2 rounded-full bg-slate-950/80 text-white text-lg sm:text-2xl font-black border-2 border-amber-300/70 shadow-2xl">
          {reason?.icon} {isGroup ? reason?.captionGroup : reason?.captionSingle}
        </span>
      </div>
    </div>
  );
}
