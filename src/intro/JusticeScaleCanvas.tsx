import { useEffect, useRef } from 'react';

interface InkRibbon {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
  gold: boolean;
}

interface DropRipple {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

interface JusticeScaleCanvasProps {
  riskScore: number;
  findingCount: number;
}

/**
 * Subject-native legal animation: a spring-damped brass Balance Scale of Fairness
 * that physically tilts according to the live contract riskScore (0–100) and
 * balances smoothly to 0° when risky clauses are resolved.
 */
export default function JusticeScaleCanvas({
  riskScore,
  findingCount,
}: JusticeScaleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const metricsRef = useRef({ riskScore, findingCount });

  useEffect(() => {
    metricsRef.current = { riskScore, findingCount };
  }, [riskScore, findingCount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const host = canvas.parentElement;
    if (!host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let visible = true;
    let running = false;

    // Spring-damped tilt angle (radians)
    let angle = 0;
    let angularVel = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const pointer = { x: -999, y: -999, in: false };
    const ribbons: InkRibbon[] = [];
    const ripples: DropRipple[] = [];

    const seedRibbons = () => {
      ribbons.length = 0;
      const count = width < 700 ? 14 : 26;
      for (let i = 0; i < count; i++) {
        ribbons.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 14,
          vy: -6 - Math.random() * 14,
          len: 18 + Math.random() * 32,
          alpha: 0.14 + Math.random() * 0.25,
          gold: Math.random() > 0.45,
        });
      }
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      seedRibbons();
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.in = true;
    };

    const onPointerLeave = () => {
      pointer.in = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('a, button, textarea, input, .hero-workbench')) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      ripples.push({ x, y, r: 6, alpha: 0.85 });
      // Give the scale a gentle tactile nudge
      angularVel += (x < width / 2 ? -0.45 : 0.45);
    };

    const drawFrame = (now: number) => {
      const t = (now - startTime) / 1000;
      const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
      lastTime = now;

      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const { riskScore: score, findingCount: findings } = metricsRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Subtle archival watermark ruled paper lines
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(242, 197, 109, 0.045)' : 'rgba(22, 20, 33, 0.045)';
      ctx.lineWidth = 1;
      for (let y = 36; y < height; y += 38) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.restore();

      // Floating calligraphic ink & gold dust wisps
      for (const r of ribbons) {
        r.x += r.vx * dt + Math.sin(t * 0.7 + r.y * 0.01) * 4 * dt;
        r.y += r.vy * dt;
        if (r.y < -40) {
          r.y = height + 30;
          r.x = Math.random() * width;
        }
        ctx.save();
        ctx.strokeStyle = r.gold
          ? isDark
            ? `rgba(242, 197, 109, ${r.alpha})`
            : `rgba(180, 122, 30, ${r.alpha})`
          : isDark
            ? `rgba(242, 95, 109, ${r.alpha * 0.9})`
            : `rgba(185, 28, 28, ${r.alpha * 0.8})`;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.quadraticCurveTo(r.x + 8, r.y - r.len * 0.5, r.x - 4, r.y - r.len);
        ctx.stroke();
        ctx.restore();
      }

      // Spring physics for the Justice Balance Scale
      const mouseBias = pointer.in ? ((pointer.x - width * 0.5) / width) * 0.08 : 0;
      const targetAngle = (score / 100) * 0.36 + Math.sin(t * 1.15) * 0.018 + mouseBias;
      const springForce = (targetAngle - angle) * 26;
      angularVel = (angularVel + springForce * dt) * Math.pow(0.18, dt);
      angle += angularVel * dt;

      // Scale anchor position (subtle monument behind hero center-left)
      const cx = width < 960 ? width * 0.5 : width * 0.48;
      const cy = width < 960 ? height * 0.25 : height * 0.34;
      const beamHalf = Math.min(width * 0.22, 195);
      const pillarH = Math.min(height * 0.42, 240);

      const brass = isDark ? 'rgba(242, 197, 109, 0.42)' : 'rgba(180, 122, 30, 0.38)';
      const brassBright = isDark ? 'rgba(242, 197, 109, 0.72)' : 'rgba(160, 102, 18, 0.65)';
      const riskCol = isDark ? 'rgba(242, 95, 109, 0.78)' : 'rgba(185, 28, 28, 0.72)';
      const safeCol = isDark ? 'rgba(77, 212, 165, 0.75)' : 'rgba(15, 110, 80, 0.7)';

      ctx.save();
      // Pedestal & central column
      ctx.strokeStyle = brass;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 18);
      ctx.lineTo(cx, cy + pillarH);
      ctx.stroke();

      // Base arch
      ctx.beginPath();
      ctx.moveTo(cx - 56, cy + pillarH);
      ctx.quadraticCurveTo(cx, cy + pillarH - 22, cx + 56, cy + pillarH);
      ctx.stroke();

      // Pivot ornament
      ctx.fillStyle = brassBright;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();

      // Tilted balance beam
      const lx = cx - Math.cos(angle) * beamHalf;
      const ly = cy - Math.sin(angle) * beamHalf;
      const rx = cx + Math.cos(angle) * beamHalf;
      const ry = cy + Math.sin(angle) * beamHalf;

      ctx.strokeStyle = brassBright;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(rx, ry);
      ctx.stroke();

      // Draw hanging pan helper
      const drawPan = (px: number, py: number, isRiskPan: boolean) => {
        const drop = 76;
        const panW = 54;
        ctx.strokeStyle = brass;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - panW * 0.7, py + drop);
        ctx.moveTo(px, py);
        ctx.lineTo(px + panW * 0.7, py + drop);
        ctx.stroke();

        // Pan bowl
        ctx.fillStyle = isRiskPan && score > 20 ? riskCol : safeCol;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(px, py + drop, panW * 0.78, 0, Math.PI);
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.strokeStyle = isRiskPan && score > 20 ? riskCol : safeCol;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(px, py + drop, panW * 0.78, 0, Math.PI);
        ctx.stroke();

        // Risk stones stacked in the heavy pan
        if (isRiskPan && findings > 0) {
          const stones = Math.min(4, findings);
          for (let s = 0; s < stones; s++) {
            const sx = px + (s - (stones - 1) / 2) * 16;
            const sy = py + drop - 7 - (s % 2) * 8;
            ctx.fillStyle = riskCol;
            ctx.beginPath();
            ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      };

      // Right pan = Risk weight (pulls down when angle > 0), Left pan = Your Protection
      drawPan(rx, ry, true);
      drawPan(lx, ly, false);

      // Subtle status label under pivot
      ctx.fillStyle = score >= 40 ? riskCol : safeCol;
      ctx.font = '700 11.5px Vazirmatn, Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        score >= 40 ? 'ترازو نامتعادل (بند پرخطر)' : 'ترازو متعادل ✓',
        cx,
        cy + pillarH + 20,
      );
      ctx.restore();

      // Tactile click ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 160 * dt;
        rp.alpha -= 1.1 * dt;
        if (rp.alpha <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = brassBright;
        ctx.globalAlpha = rp.alpha;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (running) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const start = () => {
      if (running || reduceMotion || document.hidden || !visible) return;
      running = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(drawFrame);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(rafId);
    };

    resize();
    if (reduceMotion) {
      drawFrame(startTime + 1000);
    } else {
      start();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible) start();
        else stop();
      },
      { threshold: 0 },
    );
    observer.observe(canvas);

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', resize);
    host.addEventListener('pointermove', onPointerMove, { passive: true });
    host.addEventListener('pointerleave', onPointerLeave);
    host.addEventListener('pointerdown', onPointerDown);

    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      host.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-fx-canvas" aria-hidden="true" />;
}
