import { useEffect, useRef } from 'react';

interface ClauseItem {
  text: string;
  tag: string;
  safe?: boolean;
}

const CLAUSES: ClauseItem[] = [
  { text: 'موجر هر زمان به صورت یک‌طرفه حق فسخ دارد', tag: 'فسخ یک‌طرفه!' },
  { text: 'یک فقره سفته سفیدامضا و بدون تاریخ', tag: 'سفته سفید!' },
  { text: 'اسقاط کافه خیارات حتی غبن فاحش', tag: 'خیارات ساقط!' },
  { text: 'کلیه تعمیرات اساسی بر عهده مستأجر است', tag: 'ماده ۴۸۶!' },
  { text: 'عدم شمول بیمه در دوره آزمایشی', tag: 'ماده ۱۴۸ کار!' },
  { text: 'تخلیه پیش از استرداد ودیعه انجام می‌شود', tag: 'ریسک ودیعه!' },
  { text: 'جریمه تأخیر روزانه ۵ میلیون بدون سقف', tag: 'جریمه نامحدود!' },
  { text: 'پرداخت کل ثمن پیش از تنظیم سند رسمی', tag: 'ریسک سند!' },
  { text: 'عودت ودیعه هم‌زمان با تحویل کلید', tag: 'متعادل ✓', safe: true },
  { text: 'داور مرضی‌الطرفین مشاور حقوقی شرکت است', tag: 'داور یک‌طرفه!' },
  { text: 'کارفرما می‌تواند مفاد قرارداد را تغییر دهد', tag: 'تغییر یک‌طرفه!' },
  { text: 'جریمه استعفا معادل ۳ ماه کل حقوق', tag: 'مغایر قانون کار!' },
];

interface Stamp {
  x: number;
  y: number;
  born: number;
  angle: number;
}

export default function ContractXRayCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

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
    let active = false;

    const pointer = { x: -999, y: -999, active: false };
    const loupe = { x: 260, y: 240 };
    const stamps: Stamp[] = [];
    const startTime = performance.now();

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('a, button, textarea, input, .hero-workbench')) return;
      const rect = canvas.getBoundingClientRect();
      stamps.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        born: (performance.now() - startTime) / 1000,
        angle: (Math.random() - 0.5) * 0.28,
      });
      if (stamps.length > 6) stamps.shift();
    };

    const drawGrid = (
      isDark: boolean,
      t: number,
      magnified: boolean,
      fontSize: number,
      rowH: number,
    ) => {
      const cols = width < 700 ? 2 : 3;
      const colW = width / cols;
      const rows = Math.ceil(height / rowH) + 2;

      ctx.font = `${magnified ? '700' : '500'} ${fontSize}px Vazirmatn, Tahoma, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';

      for (let r = 0; r < rows; r++) {
        const y = ((r * rowH - (t * (r % 2 === 0 ? 11 : -8)) % (rowH * rows)) + rowH * rows) % (rowH * rows) - rowH;
        for (let c = 0; c < cols; c++) {
          const item = CLAUSES[(r * cols + c) % CLAUSES.length];
          const x = (c + 1) * colW - 24;

          if (!magnified) {
            ctx.fillStyle = isDark ? 'rgba(244, 239, 230, 0.085)' : 'rgba(27, 23, 38, 0.095)';
            ctx.fillText(item.text, x, y);
          } else {
            ctx.fillStyle = item.safe
              ? isDark
                ? 'rgba(77, 212, 165, 0.95)'
                : 'rgba(13, 110, 77, 0.95)'
              : isDark
                ? 'rgba(255, 114, 138, 0.96)'
                : 'rgba(185, 28, 28, 0.95)';
            ctx.fillText(item.text, x, y);

            // Highlight badge pill next to clause inside the loupe
            const badgeW = 92;
            const bx = x - ctx.measureText(item.text).width - badgeW - 10;
            if (bx > 10) {
              ctx.fillStyle = item.safe
                ? 'rgba(19, 111, 82, 0.9)'
                : 'rgba(185, 28, 28, 0.9)';
              ctx.beginPath();
              ctx.roundRect(bx, y - 11, badgeW, 22, 99);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.font = '700 11px Vazirmatn, Tahoma, sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(item.tag, bx + badgeW / 2, y + 1);
              ctx.font = `700 ${fontSize}px Vazirmatn, Tahoma, sans-serif`;
              ctx.textAlign = 'right';
            }
          }
        }
      }
    };

    const drawFrame = (now: number) => {
      const t = (now - startTime) / 1000;
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const targetX = pointer.active
        ? pointer.x
        : width * 0.42 + Math.cos(t * 0.48) * (width * 0.19);
      const targetY = pointer.active
        ? pointer.y
        : height * 0.46 + Math.sin(t * 0.72) * (height * 0.17);

      loupe.x += (targetX - loupe.x) * 0.11;
      loupe.y += (targetY - loupe.y) * 0.11;

      const rowH = width < 700 ? 46 : 52;
      const baseFont = width < 700 ? 12.5 : 14;

      // Base ambient legal wall
      drawGrid(isDark, t, false, baseFont, rowH);

      // Interactive X-Ray Circular Loupe
      const radius = width < 700 ? 84 : 118;
      ctx.save();
      ctx.beginPath();
      ctx.arc(loupe.x, loupe.y, radius, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = isDark ? 'rgba(28, 17, 36, 0.88)' : 'rgba(255, 250, 236, 0.92)';
      ctx.fillRect(loupe.x - radius, loupe.y - radius, radius * 2, radius * 2);

      // Slight magnification around loupe center
      ctx.translate(loupe.x, loupe.y);
      ctx.scale(1.12, 1.12);
      ctx.translate(-loupe.x, -loupe.y);
      drawGrid(isDark, t, true, baseFont, rowH);
      ctx.restore();

      // Loupe bezel & X-RAY label
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(242, 197, 109, 0.7)' : 'rgba(185, 28, 28, 0.58)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(loupe.x, loupe.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = isDark ? 'rgba(224, 72, 107, 0.35)' : 'rgba(198, 139, 44, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(loupe.x, loupe.y, radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = isDark ? '#f2c56d' : '#a61c3c';
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CLAUSE · X-RAY', loupe.x, loupe.y - radius - 10);
      ctx.restore();

      // Click stamps & shockwaves
      for (let i = stamps.length - 1; i >= 0; i--) {
        const s = stamps[i];
        const age = t - s.born;
        if (age > 4.2) {
          stamps.splice(i, 1);
          continue;
        }
        const alpha = Math.max(0, 1 - age / 4.2);
        const waveR = Math.min(130, age * 190);

        ctx.save();
        ctx.globalAlpha = alpha * 0.55;
        ctx.strokeStyle = '#e0486b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, waveR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath();
        ctx.roundRect(-52, -14, 104, 28, 6);
        ctx.fill();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 12px Vazirmatn, Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('هشدار بند!', 0, 1);
        ctx.restore();
      }

      if (active) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const start = () => {
      if (active || reduceMotion || document.hidden || !visible) return;
      active = true;
      rafId = requestAnimationFrame(drawFrame);
    };

    const stop = () => {
      active = false;
      cancelAnimationFrame(rafId);
    };

    resize();
    if (reduceMotion) {
      drawFrame(startTime + 1500);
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
