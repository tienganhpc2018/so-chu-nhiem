import React, { useEffect, useRef, useState } from 'react';
import { MARCH_ASSETS, LAG_REASONS, resolveStudentFullName } from './armyMarchConfig';
import { drawChibiSoldier, drawSoldierNameplates } from './soldierRenderer';
import { marchAudio } from './marchAudioEngine';
import ArmyMarchReasonCanvas from './ArmyMarchReasonCanvas';

function BinocularSearchCanvas({ students = [] }) {
  const canvasRef = useRef(null);
  const trailImgRef = useRef(null);
  const [spotted, setSpotted] = useState(false);

  const targets = students.length > 0 ? students : [{ name: 'Chiến sĩ', shortName: 'Chiến sĩ', gender: 'male' }];
  const isGroup = targets.length > 1;
  const REVEAL_AT = 1.45; // 1.45s đầu rà ống nhòm tìm kiếm, sau đó mới PHÓNG TO lộ diện tên gây bất ngờ!

  useEffect(() => {
    const img = new Image();
    img.src = MARCH_ASSETS.cutsceneTrail;
    trailImgRef.current = img;

    const timer = setTimeout(() => {
      setSpotted(true);
      marchAudio.playBinocularSting();
    }, REVEAL_AT * 1000);
    return () => clearTimeout(timer);
  }, []);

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
      const elapsed = (now - startMs) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, w, h);

      const searchT = Math.min(1, elapsed / REVEAL_AT);
      const easeT = searchT < 0.5 ? 2 * searchT * searchT : 1 - Math.pow(-2 * searchT + 2, 2) / 2;
      // Ống nhòm lia từ phải sang trái qua tán rừng rồi khóa chặt mục tiêu lúc REVEAL_AT
      const panX = (0.42 - easeT * 0.42) * w * 0.45 + Math.sin(elapsed * 3.1) * (1 - searchT) * 24;
      const panY = (0.22 - easeT * 0.22) * h * 0.24;
      const postReveal = Math.max(0, elapsed - REVEAL_AT);
      const zoom = 1.12 + (postReveal > 0 ? Math.min(0.24, postReveal * 0.32) : 0);

      // Vùng cắt ống nhòm 2 vòng tròn tối
      ctx.save();
      const lensR = Math.min(w * 0.275, h * 0.415);
      const leftCx = w * 0.5 - lensR * 0.56;
      const rightCx = w * 0.5 + lensR * 0.56;
      const lensCy = h * 0.5;

      ctx.beginPath();
      ctx.arc(leftCx, lensCy, lensR, 0, Math.PI * 2);
      ctx.arc(rightCx, lensCy, lensR, 0, Math.PI * 2);
      ctx.clip();

      ctx.save();
      ctx.translate(w * 0.5 + panX, h * 0.5 + panY);
      ctx.scale(zoom, zoom);
      ctx.translate(-w * 0.5, -h * 0.5);

      const img = trailImgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const drawW = Math.max(w * 1.35, h * 1.35 * imgAspect);
        const drawH = drawW / imgAspect;
        ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
      } else {
        ctx.fillStyle = '#365314';
        ctx.fillRect(0, 0, w, h);
      }

      // CHỈ LỘ DIỆN RÕ RÀNG 1 HOẶC 3 CHIẾN SĨ & THẺ TÊN KHI ỐNG NHÒM RÀ TRÚNG (elapsed >= REVEAL_AT - 0.15)
      if (elapsed >= REVEAL_AT - 0.12) {
        const revealAlpha = Math.min(1, (elapsed - (REVEAL_AT - 0.12)) * 5.5);
        const baseScale = Math.min(isGroup ? 1.2 : 1.48, h / (isGroup ? 420 : 360));
        const plates = [];

        ctx.save();
        ctx.globalAlpha = revealAlpha;
        targets.forEach((st, idx) => {
          const offsetX = isGroup ? (idx - (targets.length - 1) / 2) * 86 : 0;
          const offsetY = isGroup ? (idx % 2 === 0 ? -8 : 14) : 0;
          const sx = w * 0.5 + offsetX;
          const sy = h * 0.55 + offsetY;

          drawChibiSoldier(
            ctx,
            {
              animState: 'tired',
              facing: 1,
              stridePhase: elapsed * 3.8 + idx * 1.4,
              gender: st.gender || 'male',
              seed: 7 + idx * 3,
            },
            sx,
            sy,
            elapsed,
            { scale: baseScale, slopeAngle: -0.1, isSelectedGlow: true }
          );

          // Chỉ bật thẻ tên vàng đúng lúc ống nhòm khóa trúng -> Cả lớp Ồ LÊN!
          if (elapsed >= REVEAL_AT) {
            plates.push({
              label: st.shortName || resolveStudentFullName(st),
              anchorX: sx,
              anchorY: sy - 74 * baseScale,
              isHighlight: true,
            });
          }
        });

        if (plates.length > 0) {
          drawSoldierNameplates(ctx, plates);
        }
        ctx.restore();
      }
      ctx.restore();

      const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, lensR * 0.65, w * 0.5, h * 0.5, lensR * 1.6);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(0.75, 'rgba(0,0,0,0.16)');
      vig.addColorStop(1, 'rgba(0,0,0,0.72)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = elapsed >= REVEAL_AT ? 'rgba(250, 204, 21, 0.7)' : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = elapsed >= REVEAL_AT ? 2.0 : 1.2;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 28, h * 0.5);
      ctx.lineTo(w * 0.5 + 28, h * 0.5);
      ctx.moveTo(w * 0.5, h * 0.5 - 28);
      ctx.lineTo(w * 0.5, h * 0.5 + 28);
      ctx.stroke();
      ctx.restore();

      if (elapsed < REVEAL_AT) {
        // Đang rà ống nhòm tìm kiếm — giữ hồi hộp tối đa!
        ctx.save();
        ctx.font = '900 26px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#0F172A';
        ctx.lineJoin = 'round';
        const dots = '.'.repeat((Math.floor(elapsed * 4) % 3) + 1);
        const searchMsg = isGroup
          ? `🔍 Đang soi tìm ${targets.length} đồng chí bị tụt lại${dots}`
          : `🔍 Đang soi tìm đồng chí bị tụt lại${dots}`;
        ctx.strokeText(searchMsg, w * 0.5, h * 0.84);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(searchMsg, w * 0.5, h * 0.84);
        ctx.restore();
      } else {
        const pop = Math.min(1, (elapsed - REVEAL_AT) * 4.5);
        ctx.save();
        ctx.translate(w * 0.5, h * 0.78);
        ctx.scale(0.7 + pop * 0.3, 0.7 + pop * 0.3);
        ctx.font = '900 38px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#1E293B';
        ctx.lineJoin = 'round';
        const callout = isGroup ? `KÌA RỒI! CẢ ${targets.length} BẠN!` : 'KÌA RỒI!';
        ctx.strokeText(callout, 0, 0);
        ctx.fillStyle = '#FACC15';
        ctx.fillText(callout, 0, 0);
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [students]);

  return (
    <div className="relative w-full h-full">
      <canvas ref={canvasRef} className="w-full h-full block" />
      {spotted && (
        <div className="absolute bottom-5 inset-x-0 flex flex-wrap justify-center gap-2 px-4 pointer-events-none animate-fade-in">
          {targets.map((st, idx) => (
            <div
              key={st.id || idx}
              className="px-5 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 font-black text-base sm:text-xl border-2 border-slate-900 shadow-2xl"
            >
              🎯 {resolveStudentFullName(st)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ArmyMarchCutsceneOverlay({
  phase,
  chosenStudents = [],
  lagReason = null,
}) {
  if (
    phase !== 'CUTSCENE_BINOCULARS' &&
    phase !== 'CUTSCENE_SEARCH' &&
    phase !== 'CUTSCENE_SANDAL' &&
    phase !== 'CUTSCENE_CRY'
  ) {
    return null;
  }

  const primary = chosenStudents[0];
  const isGroup = chosenStudents.length > 1;
  const isGirl = primary?.gender === 'female';
  const activeReason = lagReason || LAG_REASONS[0];

  return (
    <div className="absolute inset-0 z-20 overflow-hidden bg-slate-950 animate-fade-in">
      {/* 1. CẮT CẢNH ỐNG NHÒM CẬN CẢNH */}
      {phase === 'CUTSCENE_BINOCULARS' && (
        <div className="relative w-full h-full flex items-center justify-center">
          <img
            src={MARCH_ASSETS.cutsceneBinoculars}
            alt="Chỉ huy nhìn ống nhòm"
            className="w-full h-full object-cover scale-105 transition-transform duration-1000"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />
          <div className="absolute bottom-14 inset-x-0 text-center px-4">
            <span
              className="inline-block text-3xl sm:text-5xl font-black tracking-wide text-yellow-300 uppercase drop-shadow-[0_5px_0_rgba(15,23,42,0.95)]"
              style={{ WebkitTextStroke: '2px #1e293b' }}
            >
              {isGroup ? `THIẾU ${chosenStudents.length} ĐỒNG CHÍ!` : 'THIẾU MỘT ĐỒNG CHÍ!'}
            </span>
          </div>
        </div>
      )}

      {/* 2. CẮT CẢNH TÌM KIẾM QUA THẤU KÍNH ỐNG NHÒM */}
      {phase === 'CUTSCENE_SEARCH' && <BinocularSearchCanvas students={chosenStudents} />}

      {/* 3. CẮT CẢNH LÝ DO BỊ TỤT LẠI (XOAY VÒNG 6 LÝ DO HÀI HƯỚC KHÔNG NHÀM CHÁN!) */}
      {phase === 'CUTSCENE_SANDAL' && (
        activeReason.id === 'sandal' ? (
          <div className="relative w-full h-full flex items-center justify-center">
            <img
              src={MARCH_ASSETS.cutsceneSandal}
              alt="Đứt quai dép rồi"
              className="w-full h-full object-cover animate-pulse"
              style={{ animationDuration: '2.2s' }}
            />
            <div className="absolute top-[18%] right-[16%] sm:right-[22%] rotate-6 animate-bounce">
              <span
                className="text-5xl sm:text-7xl font-black text-amber-300 drop-shadow-[0_6px_0_#1e293b]"
                style={{ WebkitTextStroke: '3px #1e3a8a' }}
              >
                {activeReason.callout}
              </span>
            </div>
            <div className="absolute bottom-14 inset-x-0 text-center px-4">
              <span className="inline-block px-6 py-2 rounded-full bg-slate-950/75 text-white text-xl sm:text-3xl font-black border border-white/25 shadow-xl">
                {activeReason.icon} {isGroup ? activeReason.captionGroup : activeReason.captionSingle}
              </span>
            </div>
          </div>
        ) : (
          <ArmyMarchReasonCanvas reason={activeReason} students={chosenStudents} />
        )
      )}

      {/* 4. CẮT CẢNH CHIẾN SĨ CHẠY VỪA KHÓC VỪA GỌI ("CHỜ EM VỚIII!") */}
      {phase === 'CUTSCENE_CRY' && (
        <div className="relative w-full h-full flex items-center justify-center">
          <img
            src={isGirl ? MARCH_ASSETS.cutsceneCryGirl : MARCH_ASSETS.cutsceneCryBoy}
            alt="Chờ em với"
            className="w-full h-full object-cover scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/45" />

          <div className="absolute top-10 inset-x-0 text-center px-4 flex flex-col items-center gap-2">
            <span
              className="text-4xl sm:text-6xl font-black text-white tracking-wider drop-shadow-[0_6px_0_#1e3a8a] animate-bounce"
              style={{ WebkitTextStroke: '3px #1e3a8a' }}
            >
              {isGroup ? 'CHỜ TỤI EM VỚIII!' : 'CHỜ EM VỚIII!'}
            </span>
            <span className="px-4 py-1 rounded-full bg-slate-950/75 text-amber-300 text-xs sm:text-sm font-black border border-amber-300/60 shadow-lg">
              {activeReason.icon} Vì {activeReason.toastTag}!
            </span>
          </div>

          {/* Ruy băng đỏ hiển thị họ tên đầy đủ của 1 hoặc 3 chiến sĩ */}
          <div className="absolute bottom-12 inset-x-0 flex flex-wrap justify-center gap-2.5 px-4">
            {chosenStudents.map((st) => (
              <div
                key={st.id}
                className="px-6 py-2 rounded-full bg-gradient-to-r from-red-700 via-red-600 to-rose-600 text-white font-black text-lg sm:text-2xl border-[3px] border-white shadow-2xl tracking-wide"
              >
                {resolveStudentFullName(st)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
