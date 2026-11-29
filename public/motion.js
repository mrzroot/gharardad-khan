// Section motion for Gharardad-khan (#persian): a contract page under a scanner bar that follows the pointer; a click runs a fast scan of a new page and its risky clauses light up.
(function boot(tries) {
  // the intro page is rendered by React after this deferred script runs, so wait for the section
  const hero = document.querySelector('#persian');
  if (!hero) { if (tries) setTimeout(boot, 100, tries - 1); return; }
  const canvas = document.createElement('canvas');
  canvas.className = 'site-motion';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;border-radius:inherit';
  hero.style.position = 'relative';
  hero.style.isolation = 'isolate';
  hero.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0.5, y: 0.5, inside: false };
  let w = 0, h = 0, raf = 0, visible = true, t = 0;
  const color = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = hero.clientWidth; h = hero.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  // --- subject-specific state and drawing ---
  const lab = hero.querySelector('.persian-lab');
  const N = 9;
  let lines = [], scan = 0, fast = false;
  const newPage = () => { lines = Array.from({ length: N }, (_, i) => ({ wr: 0.45 + Math.random() * 0.5, risky: i > 0 && Math.random() < 0.3, hl: 0 })); };
  newPage();

  function draw() {
    const ink = color('--ink', '#161421'), crimson = color('--crimson', '#b91c1c'), gold = color('--gold', '#b47a1e');
    const surface = color('--surface', '#fffdf8'), line = color('--line', 'rgba(22,20,33,.14)');
    ctx.clearRect(0, 0, w, h);
    // the page sits in the free band beside the heading, on the inline-end (left) side
    const band = lab ? lab.offsetTop : h * 0.35;
    const ph = Math.min(Math.max(band - 20, 80), 170), pw = ph * 0.74, x0 = 12, y0 = Math.max(8, (band - ph) / 2);
    if (!reduced.matches) {
      if (fast) { scan += 0.018; if (scan >= 1) { scan = 1; fast = false; } }
      else if (pointer.inside) scan += (Math.min(1, Math.max(0, (pointer.y * h - y0) / ph)) - scan) * 0.15;
      else scan = (scan + 0.003) % 1;
    }
    ctx.globalAlpha = 0.3; ctx.fillStyle = surface; ctx.fillRect(x0, y0, pw, ph);
    ctx.globalAlpha = 0.35; ctx.strokeStyle = line; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x0 + 14, y0); ctx.lineTo(x0 + pw, y0); ctx.lineTo(x0 + pw, y0 + ph); ctx.lineTo(x0, y0 + ph); ctx.lineTo(x0, y0 + 14); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0 + 14, y0); ctx.lineTo(x0 + 14, y0 + 14); ctx.lineTo(x0, y0 + 14); ctx.stroke(); // dog-ear
    const gap = (ph - 24) / N;
    lines.forEach((l, i) => {
      const ly = y0 + 16 + i * gap, frac = (ly - y0) / ph, lw = (pw - 26) * (i === 0 ? 0.4 : l.wr);
      if (l.risky && Math.abs(frac - scan) < 0.035) l.hl = 1;
      else if (!reduced.matches) l.hl = Math.max(0, l.hl - 0.004);
      // clause text runs right-to-left; a flagged clause gets a crimson highlight and a margin mark on the left
      if (l.hl) {
        ctx.globalAlpha = 0.28 * l.hl; ctx.fillStyle = crimson;
        ctx.fillRect(x0 + pw - 10 - lw - 3, ly - 3, lw + 6, 7);
        ctx.beginPath(); ctx.arc(x0 + 7, ly + 0.5, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 0.24; ctx.fillStyle = i === 0 ? gold : ink;
      ctx.fillRect(x0 + pw - 10 - lw, ly - 1, lw, i === 0 ? 3 : 2);
    });
    // scanner bar with a soft trailing glow
    const sy = y0 + scan * ph;
    const g = ctx.createLinearGradient(0, sy - 18, 0, sy);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, gold);
    ctx.globalAlpha = 0.14; ctx.fillStyle = g; ctx.fillRect(x0 - 4, sy - 18, pw + 8, 18);
    ctx.globalAlpha = 0.4; ctx.fillStyle = gold; ctx.fillRect(x0 - 4, sy - 1, pw + 8, 2);
    ctx.globalAlpha = 1;
  }

  function loop() {
    raf = 0;
    if (!visible || document.hidden || reduced.matches) return;
    t++; draw();
    raf = requestAnimationFrame(loop);
  }
  const start = () => { if (!raf) raf = requestAnimationFrame(loop); };

  hero.addEventListener('pointermove', e => {
    const b = hero.getBoundingClientRect();
    pointer.x = (e.clientX - b.left) / b.width; pointer.y = (e.clientY - b.top) / b.height; pointer.inside = true;
  });
  hero.addEventListener('pointerleave', () => { pointer.inside = false; });
  hero.addEventListener('pointerdown', e => {
    if (e.target.closest('button, a, input')) return;
    newPage(); scan = 0; fast = true;
    if (reduced.matches) { lines.forEach(l => { l.hl = l.risky ? 1 : 0; }); draw(); }
  });
  new ResizeObserver(resize).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(hero);
  document.addEventListener('visibilitychange', start);
  reduced.addEventListener('change', () => { draw(); start(); });
  resize(); start();
})(50);
