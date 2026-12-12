import React, { useEffect, useRef } from 'react';
import { drawChibiSanta, drawSantaNameTags } from '../renderers/santaRenderer';
import { drawChristmasSleighAndReindeer } from '../renderers/reindeerSleighRenderer';
import {
  createSnowPool,
  renderChristmasBackground,
  renderChristmasForeground,
} from '../renderers/christmasSceneryRenderer';

/**
 * 60FPS HTML5 Canvas Renderer tách biệt hoàn toàn khỏi React render loop
 * - KHÔNG gọi setState mỗi frame -> giữ mượt 60FPS ngay cả với 100 học sinh!
 * - Cập nhật đồng hồ HUD qua ref callback nhẹ hoặc định kỳ ~10 lần/giây
 */
export default function ChristmasRaceCanvas({
  simRef,
  prefs,
  onHudTick,
}) {
  const canvasRef = useRef(null);
  const snowPoolRef = useRef([]);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const onHudTickRef = useRef(onHudTick);
  onHudTickRef.current = onHudTick;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let rafId = null;
    let lastNow = 0;
    let lastHudEmit = 0;

    const rebuildSnow = (w, h) => {
      const p = prefsRef.current || {};
      const count = p.graphicsQuality === 'low' ? 35 : 105;
      snowPoolRef.current = createSnowPool(count, w, h);
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, prefsRef.current?.graphicsQuality === 'low' ? 1 : 2);
      const w = parent.clientWidth || 1280;
      const h = parent.clientHeight || 720;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildSnow(w, h);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const loop = (now) => {
      if (!lastNow) lastNow = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const p = prefsRef.current || {};
      const dpr = Math.min(window.devicePixelRatio || 1, p.graphicsQuality === 'low' ? 1 : 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const sim = simRef.current;

      if (sim && w > 0 && h > 0) {
        const clockSnap = sim.update(dt, w, h);

        if (now - lastHudEmit >= 95) {
          lastHudEmit = now;
          onHudTickRef.current?.({
            clock: clockSnap,
            state: sim.state,
            introSecondsLeft: sim.introSecondsLeft,
            ranking: sim.getLiveRanking(),
          });
        }

        const trackTopY = h * 0.62;
        const trackBottomY = h * 0.94;
        const laneSpan = Math.max(40, trackBottomY - trackTopY - 46);

        ctx.save();
        const zoom = p.reducedMotion ? 1.0 : sim.cameraZoom || 1.0;
        const anchorX = w * 0.52;
        const anchorY = h * 0.72;
        ctx.translate(anchorX, anchorY);
        ctx.scale(zoom, zoom);
        ctx.translate(-anchorX, -anchorY);

        // 1. Nền 5 lớp Parallax (Day hoặc Night)
        renderChristmasBackground(ctx, w, h, sim.cameraX, sim.time, {
          theme: p.theme || 'day',
          startX: sim.startX,
          finishX: sim.finishX,
        });

        // 2. Xe trượt tuyết & 2 chú tuần lộc đứng chờ sau vạch đích
        const sleighScreenX = sim.sleighX - sim.cameraX;
        const sleighY = trackTopY + laneSpan * 0.52 + 24;
        if (sleighScreenX > -260 && sleighScreenX < w + 260) {
          drawChristmasSleighAndReindeer(ctx, sleighScreenX, sleighY, sim.time, {
            bounce: sim.sleighBounce,
            isPulling: sim.winnerBoarded && sim.sleighVelocity > 10,
            isCelebrating: sim.state === 'WINNER_REVEAL',
            isNight: p.theme === 'night',
          });
        }

        // 3. Sắp xếp Ông Già Noel theo chiều sâu Y (Painter's Algorithm)
        const liveRanking = sim.getLiveRanking();
        const rankById = new Map(liveRanking.map((r) => [String(r.id), r.rank]));

        const drawEntities = sim.runners
          .map((r) => {
            const sx = r.x - sim.cameraX;
            if (sx < -80 || sx > w + 80) return null;
            const isBoarded = r === sim.runners[0] && sim.winnerBoarded;
            const sy = isBoarded
              ? sleighY - 19
              : trackTopY + 30 + r.laneNorm * laneSpan;
            return {
              runner: r,
              sx,
              sy,
              rank: rankById.get(String(r.id)) || r.rankFinal,
              isBoarded,
            };
          })
          .filter(Boolean)
          .sort((a, b) => a.sy - b.sy);

        const nameTags = [];
        drawEntities.forEach((item) => {
          const isRevealHighlight =
            item.runner.isWinner &&
            (sim.state === 'FINISHED' || sim.state === 'WINNER_REVEAL');

          drawChibiSanta(ctx, item.runner, item.sx, item.sy, sim.time, {
            scale: item.runner.scale * (h < 500 ? 0.85 : 1.0),
            showNumber: p.showNumbers !== false,
            isHighlight: isRevealHighlight,
          });

          if (p.showNames !== false) {
            nameTags.push({
              label: item.runner.shortName,
              anchorX: item.sx,
              anchorY: item.sy - 54 * item.runner.scale + (item.runner.jumpOffsetY || 0),
              rank: item.rank,
              isHighlight: isRevealHighlight,
              teamColor: item.runner.teamColor,
              gender: item.runner.isTeam ? 'male' : item.runner.normalizedGender,
            });
          }
        });

        // 4. Thẻ tên tiếng Việt chống đè
        if (p.showNames !== false && nameTags.length > 0) {
          drawSantaNameTags(ctx, nameTags, {
            showRanks: p.showRanks !== false && sim.state !== 'READY',
          });
        }

        // 5. Lớp tiền cảnh + Tuyết + Pháo giấy
        renderChristmasForeground(ctx, w, h, sim.cameraX, dt, sim.time, {
          snowPool: snowPoolRef.current,
          snowEnabled: p.snowEnabled !== false,
          reducedMotion: Boolean(p.reducedMotion),
          snowPuffs: sim.snowPuffs,
          sparkles: sim.sparkles,
          confetti: sim.confetti,
          trackTopY,
          trackBottomY,
        });

        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [simRef]);

  return <canvas ref={canvasRef} className="w-full h-full block select-none" />;
}
