import React, { useEffect, useRef, useState } from 'react';
import {
  MARCH_ASSETS,
  LAG_REASONS,
  SEARCH_LOCATIONS,
  resolveStudentFullName,
} from './armyMarchConfig';
import { drawChibiSoldier, drawSoldierNameplates } from './soldierRenderer';
import { marchAudio } from './marchAudioEngine';
import ArmyMarchReasonCanvas from './ArmyMarchReasonCanvas';

function BinocularSearchCanvas({
  student,
  spotIndex = 0,
  totalSpots = 1,
  location = SEARCH_LOCATIONS[1],
  revealAt = 1.45,
  playOwnSting = true,
}) {
  const canvasRef = useRef(null);
  const bgImgRef = useRef(null);
  const [spotted, setSpotted] = useState(false);

  const target = student || { name: 'Chiến sĩ', shortName: 'Chiến sĩ', gender: 'male' };
  const isSequential = totalSpots > 1;
  const panDir = location?.panDir || 1;

  useEffect(() => {
    setSpotted(false);
    const img = new Image();
    img.src = MARCH_ASSETS[location?.bgKey] || MARCH_ASSETS.cutsceneTrail;
    bgImgRef.current = img;

    const timer = setTimeout(() => {
      setSpotted(true);
      if (playOwnSting) marchAudio.playBinocularSting();
    }, revealAt * 1000);
    return () => clearTimeout(timer);
  }, [student?.id, location?.bgKey, revealAt, playOwnSting]);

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

      const searchT = Math.min(1, elapsed / revealAt);
      const easeT = searchT < 0.5 ? 2 * searchT * searchT : 1 - Math.pow(-2 * searchT + 2, 2) / 2;
      // Ống nhòm lia theo hướng riêng của từng vị trí rồi khóa chặt đúng mốc revealAt
      const panX =
        panDir * (0.42 - easeT * 0.42) * w * 0.46 +
        Math.sin(elapsed * 3.4) * (1 - searchT) * 22;
      const panY = (0.2 - easeT * 0.2) * h * 0.22;
      const postReveal = Math.max(0, elapsed - revealAt);
      const zoom = 1.12 + (postReveal > 0 ? Math.min(0.24, postReveal * 0.36) : 0);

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

      const img = bgImgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const drawW = Math.max(w * 1.35, h * 1.35 * imgAspect);
        const drawH = drawW / imgAspect;
        ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
      } else {
        ctx.fillStyle = '#365314';
        ctx.fillRect(0, 0, w, h);
      }

      // CHỈ LỘ DIỆN CHIẾN SĨ & THẺ TÊN KHI ỐNG NHÒM RÀ TRÚNG!
      if (elapsed >= revealAt - 0.1) {
        const revealAlpha = Math.min(1, (elapsed - (revealAt - 0.1)) * 6.0);
        const baseScale = Math.min(1.52, h / 355);
        const sx = w * 0.5;
        const sy = h * 0.56;

        ctx.save();
        ctx.globalAlpha = revealAlpha;
        drawChibiSoldier(
          ctx,
          {
            animState: 'tired',
            facing: 1,
            stridePhase: elapsed * 3.8 + spotIndex * 1.4,
            gender: target.gender || 'male',
            seed: 7 + spotIndex * 3,
          },
          sx,
          sy,
          elapsed,
          { scale: baseScale, slopeAngle: -0.08, isSelectedGlow: true }
        );

        if (elapsed >= revealAt) {
          drawSoldierNameplates(ctx, [
            {
              label: target.shortName || resolveStudentFullName(target),
              anchorX: sx,
              anchorY: sy - 74 * baseScale,
              isHighlight: true,
            },
          ]);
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

      ctx.strokeStyle = elapsed >= revealAt ? 'rgba(250, 204, 21, 0.78)' : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = elapsed >= revealAt ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 28, h * 0.5);
      ctx.lineTo(w * 0.5 + 28, h * 0.5);
      ctx.moveTo(w * 0.5, h * 0.5 - 28);
      ctx.lineTo(w * 0.5, h * 0.5 + 28);
      ctx.stroke();
      ctx.restore();

      if (elapsed < revealAt) {
        ctx.save();
        ctx.font = '900 25px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#0F172A';
        ctx.lineJoin = 'round';
        const dots = '.'.repeat((Math.floor(elapsed * 4) % 3) + 1);
        const searchMsg = isSequential
          ? `🔍 Đang soi tìm đồng chí ${spotIndex + 1}/${totalSpots} tại ${location?.label || 'rừng sâu'}${dots}`
          : `🔍 Đang soi tìm đồng chí bị tụt lại${dots}`;
        ctx.strokeText(searchMsg, w * 0.5, h * 0.84);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(searchMsg, w * 0.5, h * 0.84);
        ctx.restore();
      } else {
        const pop = Math.min(1, (elapsed - revealAt) * 4.8);
        ctx.save();
        ctx.translate(w * 0.5, h * 0.77);
        ctx.scale(0.7 + pop * 0.3, 0.7 + pop * 0.3);
        ctx.font = '900 38px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#1E293B';
        ctx.lineJoin = 'round';
        const callout = isSequential
          ? `KÌA RỒI! ĐỒNG CHÍ #${spotIndex + 1}!`
          : 'KÌA RỒI!';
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
  }, [student?.id, spotIndex, totalSpots, location?.label, panDir, revealAt]);

  return (
    <div className="relative w-full h-full">
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Huy hiệu vị trí ống nhòm góc trên trái */}
      <div className="absolute top-4 left-4 pointer-events-none flex items-center gap-2">
        <div className="px-3.5 py-1.5 rounded-full bg-slate-950/80 text-amber-300 text-xs sm:text-sm font-black border border-amber-400/50 shadow-lg flex items-center space-x-1.5">
          <span>📍</span>
          <span>
            {isSequential
              ? `Đồng chí ${spotIndex + 1}/${totalSpots} • ${location?.label}`
              : location?.label || 'Đường mòn trong rừng'}
          </span>
        </div>
      </div>

      {spotted && (
        <div className="absolute bottom-5 inset-x-0 flex justify-center px-4 pointer-events-none animate-fade-in">
          <div className="px-6 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 font-black text-lg sm:text-2xl border-2 border-slate-900 shadow-2xl">
            🎯 {resolveStudentFullName(target)}
          </div>
        </div>
      )}
    </div>
  );
}

function SandalReasonView({ reason, student, badgePrefix = '' }) {
  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <img
        src={MARCH_ASSETS.cutsceneSandal}
        alt="Đứt quai dép rồi"
        className="w-full h-full object-cover animate-pulse"
        style={{ animationDuration: '2.2s' }}
      />
      {badgePrefix && (
        <div className="absolute top-4 left-4 pointer-events-none">
          <div className="px-4 py-1.5 rounded-full bg-slate-950/80 text-amber-300 text-xs sm:text-sm font-black border border-amber-400/60 shadow-lg">
            {badgePrefix}
          </div>
        </div>
      )}
      <div className="absolute top-[18%] right-[14%] sm:right-[20%] rotate-6 animate-bounce">
        <span
          className="text-5xl sm:text-7xl font-black text-amber-300 drop-shadow-[0_6px_0_#1e293b]"
          style={{ WebkitTextStroke: '3px #1e3a8a' }}
        >
          {reason.callout}
        </span>
      </div>
      <div className="absolute bottom-12 inset-x-0 text-center px-4">
        <span className="inline-block px-6 py-2 rounded-full bg-slate-950/80 text-white text-lg sm:text-2xl font-black border-2 border-amber-300/60 shadow-xl">
          {reason.icon} {student ? `${resolveStudentFullName(student)}: ` : ''}
          {reason.captionSingle}
        </span>
      </div>
    </div>
  );
}

export default function ArmyMarchCutsceneOverlay({
  phase,
  chosenStudents = [],
  lagReason = null,
  spotlightIndex = 0,
  spotlightSubPhase = 'search',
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
  const activeReason = primary?.lagReason || lagReason || LAG_REASONS[0];

  // Cho chế độ 3 về cuối: lấy đúng học sinh, địa điểm và lý do riêng của lượt soi hiện tại (0, 1, 2)
  const spotIdx = Math.min(Math.max(0, spotlightIndex), Math.max(0, chosenStudents.length - 1));
  const spotStudent = chosenStudents[spotIdx] || primary;
  const spotLocation = spotStudent?.searchLocation || SEARCH_LOCATIONS[spotIdx % SEARCH_LOCATIONS.length];
  const spotReason = spotStudent?.lagReason || activeReason;
  const spotBadge = spotStudent
    ? `📍 Đồng chí ${spotIdx + 1}/${chosenStudents.length} • ${resolveStudentFullName(spotStudent)}`
    : '';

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

      {/* 2. CẮT CẢNH TÌM KIẾM QUA ỐNG NHÒM:
             - Nếu 1 người: soi 1 địa điểm rồi qua CUTSCENE_SANDAL
             - Nếu 3 người: lần lượt soi từng người ở 3 nơi khác nhau + bật ngay lý do riêng từng bạn! */}
      {phase === 'CUTSCENE_SEARCH' && (
        isGroup ? (
          spotlightSubPhase === 'search' ? (
            <BinocularSearchCanvas
              key={`spot-search-${spotIdx}`}
              student={spotStudent}
              spotIndex={spotIdx}
              totalSpots={chosenStudents.length}
              location={spotLocation}
              revealAt={1.15}
              playOwnSting={false}
            />
          ) : spotReason.id === 'sandal' ? (
            <SandalReasonView
              key={`spot-sandal-${spotIdx}`}
              reason={spotReason}
              student={spotStudent}
              badgePrefix={spotBadge}
            />
          ) : (
            <div key={`spot-reason-${spotIdx}`} className="relative w-full h-full">
              <ArmyMarchReasonCanvas reason={spotReason} students={[spotStudent]} />
              <div className="absolute top-4 left-4 pointer-events-none">
                <div className="px-4 py-1.5 rounded-full bg-slate-950/80 text-amber-300 text-xs sm:text-sm font-black border border-amber-400/60 shadow-lg">
                  {spotBadge}
                </div>
              </div>
            </div>
          )
        ) : (
          <BinocularSearchCanvas
            student={primary}
            spotIndex={0}
            totalSpots={1}
            location={primary?.searchLocation || SEARCH_LOCATIONS[1]}
            revealAt={1.45}
            playOwnSting={true}
          />
        )
      )}

      {/* 3. CẮT CẢNH LÝ DO BỊ TỤT LẠI (cho chế độ 1 người về cuối) */}
      {phase === 'CUTSCENE_SANDAL' && (
        activeReason.id === 'sandal' ? (
          <SandalReasonView reason={activeReason} student={primary} />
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
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/50" />

          <div className="absolute top-10 inset-x-0 text-center px-4 flex flex-col items-center gap-2">
            <span
              className="text-4xl sm:text-6xl font-black text-white tracking-wider drop-shadow-[0_6px_0_#1e3a8a] animate-bounce"
              style={{ WebkitTextStroke: '3px #1e3a8a' }}
            >
              {isGroup ? 'CHỜ TỤI EM VỚIII!' : 'CHỜ EM VỚIII!'}
            </span>
            {!isGroup && (
              <span className="px-4 py-1 rounded-full bg-slate-950/75 text-amber-300 text-xs sm:text-sm font-black border border-amber-300/60 shadow-lg">
                {activeReason.icon} Vì {activeReason.toastTag}!
              </span>
            )}
          </div>

          {/* Ruy băng đỏ hiển thị họ tên đầy đủ + lý do riêng của từng chiến sĩ */}
          <div className="absolute bottom-10 inset-x-0 flex flex-wrap justify-center gap-2.5 px-4">
            {chosenStudents.map((st) => {
              const stReason = st.lagReason || activeReason;
              return (
                <div
                  key={st.id}
                  className="flex flex-col items-center gap-1"
                >
                  <div className="px-5 py-1.5 rounded-full bg-gradient-to-r from-red-700 via-red-600 to-rose-600 text-white font-black text-base sm:text-xl border-[3px] border-white shadow-2xl tracking-wide">
                    {resolveStudentFullName(st)}
                  </div>
                  {isGroup && stReason && (
                    <span className="px-3 py-0.5 rounded-full bg-slate-950/80 text-amber-300 text-[11px] font-extrabold border border-amber-300/50 shadow">
                      {stReason.icon} {stReason.toastTag}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
