/* 奥运观察 · 美术方向样稿 —— 交互与动画
   原则：只动 transform / opacity；滚动驱动的画面用指数阻尼跟随；每个场景只有一个主动作；所有数字取自站点数据。 */
(() => {
  'use strict';
  const D = JSON.parse(document.getElementById('atlas-data').textContent);
  const root = document.documentElement;
  root.classList.add('js');
  const Q = new URLSearchParams(location.search);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.has('static');

  /* ───────── 工具 ───────── */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const eo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)); // easeOutExpo
  const eio = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // easeInOutCubic
  const damp = (cur, tgt, tau, dt) => (RM || tau <= 0 ? tgt : cur + (tgt - cur) * (1 - Math.exp(-dt / tau)));
  const fmt = (n) => Number(n).toLocaleString('en-US');
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const mixRGB = (a, b, t) => `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
  const TAU = 0.14; // 滚动驱动画面的阻尼时间常数（秒）

  const tween = (el, to, dur = 700) => {
    const from = Number(String(el.textContent).replace(/,/g, '')) || 0;
    cancelAnimationFrame(el._raf);
    if (RM || dur <= 0) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    const f = (now) => { const k = eo(clamp((now - t0) / dur)); el.textContent = fmt(Math.round(lerp(from, to, k))); if (k < 1) el._raf = requestAnimationFrame(f); };
    el._raf = requestAnimationFrame(f);
  };

  /* ───────── 状态 ───────── */
  const S = { y: 0, lastY: 0, vw: innerWidth, vh: innerHeight, narrow: innerWidth < 860, dir: 'p', lastScroll: -1e9 };
  let bands = [];
  let ART = {}; // 插画素材库（data URI），由 loadArt() 从 <template id="art-bank"> 读出

  /* ───────── 方向的绘制参数（颜色与字体在 CSS 令牌里）；p = A+ 插画版（默认），a = 上一稿，b/c 已搁置 ───────── */
  const DIRS = {
    p: { label: 'A+ · 纸·墨·朱', sub: '加插画（本稿）', hero: { plate: true, r0: 0.36, shape: 'round', glow: false, dot: 1.3 }, lw: 1.4, lwf: 3.2, glow: false, bar: 0.3 },
    a: { label: 'A · 纸·墨·金', sub: '上一稿', hero: { cx: 0.7, cy: 0.54, rMax: 0.42, r0: 0.27, crop: false, shape: 'round', glow: false, dot: 1 }, lw: 1.25, lwf: 3, glow: false, bar: 0.3 },
    b: { label: 'B · 夜场', sub: '发光数据', hero: { cx: 0.7, cy: 0.56, rMax: 0.5, r0: 0.22, crop: true, shape: 'round', glow: true, dot: 1.05 }, lw: 1.25, lwf: 3.5, glow: true, bar: 0.34 },
    c: { label: 'C · 网格·朱红', sub: '海报式', hero: { cx: 0.78, cy: 0.55, rMax: 0.64, r0: 0.18, crop: true, shape: 'square', glow: false, dot: 1.2 }, lw: 2, lwf: 5, glow: false, bar: 0.64 },
  };

  /* ───────── 主题：日场 ↔ 夜场按滚动位置插值 ───────── */
  const TOKS = ['bg', 'fg', 'mute', 'line', 'acc', 'accink', 'rec', 'gold', 'goldink'];
  const hexToRGB = (h) => { h = h.trim(); return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const rgbToHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const relLum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const contrast = (a, b) => { const x = relLum(a), y = relLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const Theme = {
    p0: {}, p1: {}, live: {}, tone: -1,
    read() { const cs = getComputedStyle(root); for (const k of TOKS) { this.p0[k] = hexToRGB(cs.getPropertyValue('--p0-' + k)); this.p1[k] = hexToRGB(cs.getPropertyValue('--p1-' + k)); } this.tone = -1; },
    set(t) {
      if (Math.abs(t - this.tone) < 0.002) return;
      this.tone = t;
      const st = root.style;
      // 底色与细线平滑过渡；正文与次要文字在中点处快速翻转，避免中间灰度下「灰字落灰底」
      const flip = smooth(0.42, 0.58, t);
      for (const k of TOKS) { const a = this.p0[k], b = this.p1[k], u = k === 'fg' || k === 'mute' ? flip : t; const c = [0, 1, 2].map((i) => Math.round(lerp(a[i], b[i], u))); this.live[k] = c; st.setProperty('--' + k, `rgb(${c[0]},${c[1]},${c[2]})`); }
      st.setProperty('--tone', t.toFixed(3));
      st.colorScheme = relLum(this.live.bg) < 0.25 ? 'dark' : 'light';
    },
    rgba(k, a) { const c = this.live[k] || this.p0[k]; return `rgba(${c[0]},${c[1]},${c[2]},${a})`; },
  };
  // 过渡发生在「视口里没有可读内容」的时刻：进入固定舞台时，等舞台盖满屏幕；离开固定舞台时，等它已淡出
  let toneKeys = [];
  function toneAt() {
    if (!bands.length) return 0;
    const band = S.vh * 0.22;
    let t = bands[0].tone;
    for (const k of toneKeys) t = lerp(t, k.tone, smooth(k.y - band, k.y + band, S.y));
    return t;
  }

  /* ───────── 数据绑定 ───────── */
  const TL = D.timeline;
  const pct = (t) => (100 * t.female / t.records).toFixed(1) + '%';
  const firstW = TL.find((t) => t.female > 0), lastW = TL[TL.length - 1];
  const V = {
    'meta.first': D.meta.first, 'meta.last': D.meta.last, 'meta.editions': D.meta.editions, 'meta.rows': fmt(D.meta.rows), 'meta.version': D.meta.version,
    'meta.rowsRaw': D.meta.rows, 'meta.teams': D.meta.teams,
    'hockey.men': D.bridge.hockeySplit.men, 'hockey.women': D.bridge.hockeySplit.women,
    'w.first.year': firstW.year, 'w.first.pct': pct(firstW), 'w.last.year': lastW.year, 'w.last.pct': pct(lastW),
  };
  function bindData() {
    $$('[data-bind]').forEach((n) => { n.textContent = V[n.dataset.bind]; });
    $$('[data-bind-count]').forEach((n) => { n.dataset.count = V[n.dataset.bindCount]; });
    $$('.trio > [data-yr]').forEach((n) => {
      const t = TL.find((x) => x.year === +n.dataset.yr);
      $('.num', n).textContent = pct(t);
      if (n.dataset.acc) $('.num', n).classList.add('acc');
      $('.small', n).textContent = `${t.year} · ${fmt(t.female)} / ${fmt(t.records)} 条参赛记录`;
    });
  }

  /* ───────── 进场与数字滚动 ───────── */
  function initReveal() {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
    $$('.rv, .mask, .rvc, .flourish').forEach((n) => io.observe(n));
    const co = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { tween(e.target, +e.target.dataset.count, 1800); co.unobserve(e.target); } }, { threshold: 0.5 });
    $$('[data-count]').forEach((n) => co.observe(n));
  }

  /* ═════════ ① 首屏：年轮 ═════════ */
  const Hero = {
    cv: $('#rings'), stage: $('#hero-stage'), ro: $('#readout'), copy: $('.hero-copy'), topEl: $('.hero-top'), cue: $('.cue'),
    plate: $('#plate'), tag: $('.hero-tag'), stats: $('.hero-stats'),
    ctx: null, W: 0, H: 0, dpr: 1, rings: [], cx: 0, cy: 0, r0: 0, r1: 0, dr: 0, dotR: 2, t0: 0,
    hover: -1, focus: -1, fw: [], tx: 0, ty: 0, px: 0, py: 0, end: 1,
    init() {
      this.ctx = this.cv.getContext('2d');
      const N = TL.length;
      this.rings = TL.map((e, i) => {
        const rnd = rng(9000 + i * 131), idx = Array.from({ length: e.nocs }, (_, k) => k);
        for (let k = idx.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [idx[k], idx[j]] = [idx[j], idx[k]]; }
        const gold = new Uint8Array(e.nocs); for (let k = 0; k < e.winners; k++) gold[idx[k]] = 1;
        const a0 = rnd() * Math.PI * 2, grey = [], g = [];
        for (let k = 0; k < e.nocs; k++) { const d = { a: a0 + (k / e.nocs) * Math.PI * 2 + (rnd() - 0.5) * 0.3 * (Math.PI * 2 / e.nocs), j: rnd() - 0.5 }; (gold[k] ? g : grey).push(d); }
        return { e, grey, gold: g, w: (i % 2 ? 1 : -1) * (0.03 + 0.07 * (1 - i / (N - 1))) };
      });
      this.fw = new Array(N).fill(0);
      this.t0 = RM ? -1e9 : performance.now() + 350;
      this.stage.addEventListener('pointermove', (e) => this.pointer(e));
      this.stage.addEventListener('pointerdown', (e) => this.pointer(e));
      this.stage.addEventListener('pointerleave', () => { this.hover = -1; this.tx = 0; this.ty = 0; });
      $('#ro-n').textContent = '0'; $('#ro-w').textContent = '0';
      this.setFocus(N - 1, true);
      setTimeout(() => this.countRead(), RM ? 0 : 1800);
    },
    countRead() { const e = TL[this.focus]; tween($('#ro-n'), e.nocs, 900); tween($('#ro-w'), e.winners, 1100); },
    resize() {
      const r = this.stage.getBoundingClientRect();
      this.W = r.width; this.H = r.height; this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
      const c = DIRS[S.dir].hero, N = TL.length;
      if (c.plate) {
        // A+：插画板在右上，年轮用它下面剩下的空间；窄屏时标题 → 插画板 → 年轮自上而下排
        const gut = Math.min(104, Math.max(20, S.vw * 0.054)), sty = this.stage.style;
        if (S.narrow) {
          const pw = this.W - 2 * gut, top = this.copy.offsetTop + this.copy.offsetHeight + 12, bottom = top + pw / 3;
          sty.setProperty('--pw', pw + 'px'); sty.setProperty('--plate-top', top + 'px');
          this.r1 = Math.max(60, Math.min(this.W * 0.34, (this.H - bottom - 14 - 76) / 2));
          this.cx = this.W / 2; this.cy = bottom + 14 + this.r1; this.r0 = this.r1 * 0.3;
        } else {
          const pw = clamp(this.W * 0.52, 420, 760), top = 104, bottom = top + pw / 3;
          sty.setProperty('--pw', pw + 'px'); sty.setProperty('--plate-top', top + 'px');
          this.r1 = Math.min((this.H - bottom - 14 - 34) / 2, pw / 2);
          this.cx = this.W - gut - pw / 2; this.cy = bottom + 14 + this.r1; this.r0 = this.r1 * c.r0;
        }
      } else if (S.narrow) {
        this.cx = this.W / 2; this.cy = this.H * 0.37; this.r1 = Math.min(this.W * 0.44, this.H * 0.3); this.r0 = this.r1 * 0.2;
      } else {
        this.cx = this.W * c.cx; this.cy = this.H * c.cy; this.r1 = c.rMax * this.H;
        if (!c.crop) this.r1 = Math.min(this.r1, this.W - this.cx - 16, this.cx - 16);
        this.r0 = this.r1 * c.r0;
      }
      this.dr = (this.r1 - this.r0) / (N - 1);
      this.dotR = clamp(this.r1 / 190, 1.05, 2.5);
      const st = this.ro.style;
      this.ro.classList.toggle('below', S.narrow);
      if (S.narrow) { st.setProperty('--rx', this.cx + 'px'); st.setProperty('--ry', this.cy + this.r1 + 26 + 'px'); st.setProperty('--rw', Math.min(320, this.W - 40) + 'px'); st.setProperty('--ryr', '34px'); }
      else { st.setProperty('--rx', this.cx + 'px'); st.setProperty('--ry', this.cy + 'px'); st.setProperty('--rw', this.r0 * 1.7 + 'px'); st.setProperty('--ryr', Math.min(76, this.r0 * 0.6) + 'px'); }
      this.cv.style.transformOrigin = `${this.cx}px ${this.cy}px`;
      this.end = this.stage.parentElement.offsetHeight;
    },
    pointer(e) {
      const r = this.stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      this.tx = (x / this.W - 0.5) * 2; this.ty = (y / this.H - 0.5) * 2;
      const d = Math.hypot(x - this.cx, y - this.cy);
      if (d >= this.r0 - this.dr * 0.6 && d <= this.r1 + this.dr * 0.8) { this.hover = clamp(Math.round((d - this.r0) / this.dr), 0, TL.length - 1); this.setFocus(this.hover); }
      else { this.hover = -1; this.setFocus(TL.length - 1); }
    },
    setFocus(i, silent) {
      if (i === this.focus) return;
      this.focus = i;
      const e = TL[i];
      $('#ro-yr').textContent = e.year; $('#ro-ct').textContent = e.city;
      if (!silent) { tween($('#ro-n'), e.nocs, 500); tween($('#ro-w'), e.winners, 500); }
    },
    frame(now, dt) {
      const h = clamp(S.y / (S.vh * 0.7));
      if (S.y > this.end + 40) return;
      const ctx = this.ctx, N = this.rings.length, cfg = DIRS[S.dir].hero, t = (now - this.t0) / 1000;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.W, this.H);
      this.px = damp(this.px, this.tx, 0.3, dt); this.py = damp(this.py, this.ty, 0.3, dt);
      const f = this.hover >= 0 ? this.hover : N - 1;
      const L = Theme.live; if (!L.bg) return;
      for (let i = 0; i < N; i++) this.fw[i] = damp(this.fw[i], i === f ? 1 : 0, 0.12, dt);
      const sq = cfg.shape === 'square';
      for (let i = 0; i < N; i++) {
        const ring = this.rings[i], e = RM ? 1 : eo(clamp((now - this.t0 - i * 55) / 1500));
        if (e <= 0.001) continue;
        const fw = this.fw[i], rr = (this.r0 + i * this.dr) * (0.55 + 0.45 * e), depth = 0.25 + 0.75 * (i / (N - 1));
        const ox = this.cx + this.px * 9 * depth, oy = this.cy + this.py * 9 * depth;
        ctx.beginPath(); ctx.arc(ox, oy, rr, 0, 6.2832); ctx.lineWidth = 1; ctx.strokeStyle = Theme.rgba('line', 0.55 * e); ctx.stroke();
        if (fw > 0.03) { ctx.beginPath(); ctx.arc(ox, oy, rr, 0, 6.2832); ctx.lineWidth = 1.2; ctx.strokeStyle = Theme.rgba('fg', 0.5 * fw * e); ctx.stroke(); }
        const ang = (RM ? 0 : t * ring.w) + (1 - e) * 1.4 * (ring.w > 0 ? 1 : -1);
        const s = this.dotR * (0.85 + 0.3 * (i / (N - 1))) * (1 + 0.32 * fw) * cfg.dot, fm = 0.55 * fw;
        // 未获奖的代表团
        ctx.fillStyle = `rgba(${Math.round(lerp(L.rec[0], L.fg[0], fm))},${Math.round(lerp(L.rec[1], L.fg[1], fm))},${Math.round(lerp(L.rec[2], L.fg[2], fm))},${(0.9 * e).toFixed(3)})`;
        ctx.beginPath();
        for (const d of ring.grey) { const a = d.a + ang, rad = rr + d.j * 1.6, x = ox + rad * Math.cos(a), y = oy + rad * Math.sin(a); if (sq) ctx.rect(x - s, y - s, s * 2, s * 2); else { ctx.moveTo(x + s, y); ctx.arc(x, y, s, 0, 6.2832); } }
        ctx.fill();
        // 带走奖牌的代表团：金色
        if (cfg.glow) {
          ctx.fillStyle = Theme.rgba('gold', 0.16 * e); ctx.beginPath();
          for (const d of ring.gold) { const a = d.a + ang, rad = rr + d.j * 1.6, x = ox + rad * Math.cos(a), y = oy + rad * Math.sin(a); ctx.moveTo(x + s * 2.8, y); ctx.arc(x, y, s * 2.8, 0, 6.2832); }
          ctx.fill();
        }
        ctx.fillStyle = Theme.rgba('gold', e); ctx.beginPath();
        for (const d of ring.gold) { const a = d.a + ang, rad = rr + d.j * 1.6, x = ox + rad * Math.cos(a), y = oy + rad * Math.sin(a); if (sq) ctx.rect(x - s * 1.1, y - s * 1.1, s * 2.2, s * 2.2); else { ctx.moveTo(x + s * 1.1, y); ctx.arc(x, y, s * 1.1, 0, 6.2832); } }
        ctx.fill();
      }
      // 滚动离场：年轮放大淡出，文字上浮
      const k = eio(h);
      this.cv.style.transform = `scale(${(1 + (cfg.plate ? 0.9 : 1.4) * k).toFixed(3)})`;
      this.cv.style.opacity = (1 - 0.94 * smooth(0.3, 1, h)).toFixed(3);
      const co = 1 - smooth(0.05, 0.55, h);
      this.copy.style.opacity = co.toFixed(3); this.copy.style.transform = `translate3d(0,${(-k * 80).toFixed(1)}px,0)`;
      this.topEl.style.opacity = co.toFixed(3); this.cue.style.opacity = (1 - smooth(0, 0.15, h)).toFixed(3);
      this.ro.style.opacity = (1 - smooth(0.02, 0.4, h)).toFixed(3);
      if (this.plate) { this.plate.style.opacity = (1 - smooth(0, 0.5, h)).toFixed(3); this.plate.style.transform = `translate3d(0,${(-k * 60).toFixed(1)}px,0)`; }
      if (this.tag) this.tag.style.opacity = co.toFixed(3);
      if (this.stats) { this.stats.style.opacity = co.toFixed(3); this.stats.style.transform = `translate3d(0,${(-k * 40).toFixed(1)}px,0)`; }
    },
  };

  /* ═════════ ② 夜场：同一个荷兰，两个名次 ═════════ */
  const Bridge = {
    sec: $('#bridge'), svg: $('#bridge-svg'), blocks: [], top: 0, range: 1, pv: 0, last: '', W: 0, H: 0, sl: null, lg: null,
    init() {
      this.blocks = $$('.blk', this.sec).map((el) => { const [a, b] = el.dataset.a.split(',').map(Number); return { el, a, b }; });
      this.nRec = $('#n-rec'); this.nMed = $('#n-med');
      this.ned = D.bridge.teams.find((t) => t.noc === D.bridge.focus);
    },
    build() {
      const box = this.svg.parentElement, W = Math.round(box.clientWidth), H = Math.round(box.clientHeight);
      if (!W || !H) return;
      this.W = W; this.H = H;
      const narrow = W < 480;
      this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`); this.svg.replaceChildren();
      this.buildSlope(W, H, narrow); this.buildLedger(W, H, narrow);
      this.last = '';
    },
    buildSlope(W, H, narrow) {
      const g = (this.gS = svgEl('g', {}, this.svg));
      const T = D.bridge.teams.slice().sort((a, b) => a.recRank - b.recRank);
      const labelW = narrow ? 92 : 132, gap = narrow ? 10 : 16, rkW = narrow ? 14 : 20;
      const axL = rkW + labelW + gap, axR = W - rkW - labelW - gap, top = narrow ? 70 : 88, bot = H - 30, MR = 15;
      const Y = (r) => top + ((r - 1) * (bot - top)) / (MR - 1);
      const head = (x, anchor, t1, t2) => {
        const a = svgEl('text', { x, y: top - 50, 'text-anchor': anchor, class: 'sl-head' }, g); a.textContent = t1;
        const b = svgEl('text', { x, y: top - 30, 'text-anchor': anchor, class: 'sl-sub' }, g); b.textContent = t2;
      };
      head(axL, 'end', '按记录条数', narrow ? '团体项目逐人计' : '团体项目，每位队员各算一条');
      head(axR, 'start', '按奖牌枚数', narrow ? '团体项目计一枚' : '团体项目，只算一枚');
      [axL, axR].forEach((x) => svgEl('line', { x1: x, x2: x, y1: Y(1) - 14, y2: Y(MR) + 14, stroke: 'var(--line)', 'stroke-width': 1 }, g));
      new Set(T.map((t) => t.recRank)).forEach((r) => { const e = svgEl('text', { x: 0, y: Y(r) + 4, class: 'sl-rk' }, g); e.textContent = r; });
      new Set(T.map((t) => t.medRank)).forEach((r) => { const e = svgEl('text', { x: W, y: Y(r) + 4, 'text-anchor': 'end', class: 'sl-rk' }, g); e.textContent = r; });
      const tie = {}, seen = {};
      T.forEach((t) => { tie[t.medRank] = (tie[t.medRank] || 0) + 1; });
      const order = T.filter((t) => t.noc !== 'NED').concat(T.filter((t) => t.noc === 'NED'));
      const items = order.map((t) => {
        const ned = t.noc === 'NED', yl = Y(t.recRank); let yr = Y(t.medRank);
        if (tie[t.medRank] > 1) { yr += (seen[t.medRank] = (seen[t.medRank] || 0) + 1) === 1 ? -9 : 9; }
        const path = svgEl('path', { d: `M${axL} ${yl}L${axR} ${yr}`, pathLength: 1, fill: 'none', 'stroke-linecap': 'round' }, g);
        path.style.strokeDasharray = '1'; path.style.strokeDashoffset = '1';
        const cl = svgEl('circle', { cx: axL, cy: yl, r: ned ? 5 : 3.2 }, g), cr = svgEl('circle', { cx: axR, cy: yr, r: ned ? 5 : 3.2 }, g);
        const txtL = svgEl('text', { x: axL - gap, y: yl + 4.5, 'text-anchor': 'end' }, g);
        const nL = svgEl('tspan', { class: 'sl-name' }, txtL); nL.textContent = t.name;
        const vL = svgEl('tspan', { class: 'sl-val', dx: 8 }, txtL); vL.textContent = t.rec;
        const txtR = svgEl('text', { x: axR + gap, y: yr + 4.5 }, g);
        const vR = svgEl('tspan', { class: 'sl-val' }, txtR); vR.textContent = t.med;
        const nR = svgEl('tspan', { class: 'sl-name', dx: 8 }, txtR); nR.textContent = t.name;
        let fl = null, fr = null;
        if (ned) {
          fl = svgEl('text', { x: axL - gap, y: yl + 20, 'text-anchor': 'end', class: 'sl-focus-val' }, g); fl.textContent = `第 ${t.recRank} 名`;
          fr = svgEl('text', { x: axR + gap, y: yr + 20, class: 'sl-focus-val' }, g); fr.textContent = `第 ${t.medRank} 名`;
        }
        return { t, ned, path, cl, cr, txtL, txtR, fl, fr, spans: [nL, vL, vR, nR] };
      });
      this.sl = { items };
    },
    buildLedger(W, H, narrow) {
      const g = (this.gL = svgEl('g', {}, this.svg)), sp = D.bridge.sports, split = D.bridge.hockeySplit, cols = narrow ? 8 : 12;
      const nameW = narrow ? 68 : 86, discR = narrow ? 10 : 19, discGap = 8, flow = narrow ? 20 : 60, maxM = Math.max(...sp.map((s) => s.medals));
      const top = narrow ? 70 : 92, rowGap = narrow ? 12 : 22, nRows = sp.reduce((a, s) => a + Math.ceil(s.records / cols), 0);
      let pitch = Math.floor((W - nameW - 6 - flow - maxM * (2 * discR + discGap)) / cols);
      pitch = clamp(Math.min(pitch, Math.floor((H - top - 30 - (sp.length - 1) * rowGap) / nRows)), 11, 34);
      const dotR = pitch * 0.3, dotL = nameW + 6, dotRight = dotL + cols * pitch, discL = dotRight + flow;
      const gG = svgEl('g', {}, g), gD = svgEl('g', {}, g), gP = svgEl('g', {}, g);
      const hl = svgEl('text', { x: dotL, y: top - 36, class: 'sl-head' }, g); hl.textContent = `参赛记录 ${D.bridge.teams.find((t) => t.noc === 'NED').rec} 条`;
      const hr = svgEl('text', { x: discL, y: top - 36, class: 'sl-head' }, g); const hrN = svgEl('tspan', { class: 'lg-gold' }, hr); hrN.textContent = '0'; const hrT = svgEl('tspan', {}, hr); hrT.textContent = ' 枚奖牌';
      const t0s = [0, 0.1, 0.18, 0.25, 0.31, 0.36, 0.4];
      let y = top; const rows = [];
      sp.forEach((s, si) => {
        const nr = Math.ceil(s.records / cols), h = nr * pitch, cy = y + h / 2;
        let c2;
        if (narrow) { // 窄屏：名称与条数同一行，不再展示「→ 枚」
          const nm = svgEl('text', { x: 0, y: cy + 4.5, class: 'lg-name' }, g); nm.textContent = s.name;
          const c1 = svgEl('tspan', { class: 'lg-num', dx: 5 }, nm); c1.textContent = s.records;
          c2 = svgEl('tspan', {}, nm); c2.style.display = 'none';
        } else {
          const nm = svgEl('text', { x: 0, y: cy - 2, class: 'lg-name' }, g); nm.textContent = s.name;
          const cnt = svgEl('text', { x: 0, y: cy + 15, class: 'lg-num' }, g); const c1 = svgEl('tspan', {}, cnt); c1.textContent = s.records;
          c2 = svgEl('tspan', { class: 'lg-num-acc' }, cnt); c2.textContent = ' → ' + s.medals; c2.style.opacity = '0';
        }
        const discs = [], dots = [], tags = [];
        for (let k = 0; k < s.medals; k++) {
          const cx = discL + k * (2 * discR + discGap) + discR;
          if (s.sport === 'Hockey' && !narrow) { const tg = svgEl('text', { x: cx, y: cy + discR + 17, 'text-anchor': 'middle', class: 'lg-num' }, g); tg.textContent = (k === 0 ? '男 ' + split.men : '女 ' + split.women); tg.style.opacity = '0'; tags.push(tg); }
          const ring = svgEl('circle', { cx, cy, r: discR, fill: 'none', 'stroke-width': 1.5 }, gD); ring.style.stroke = 'var(--gold)'; ring.style.opacity = '0.5';
          let fill = null, img = null;
          if (ART.medal && S.dir === 'p') { // A+：奖牌就是插画里的那枚金牌（128px 圆形裁切，圆心 (59.5, 73.4)，半径 53.2）
            const kz = discR / 53.2;
            img = svgEl('image', { href: ART.medal, x: (cx - 59.5 * kz).toFixed(2), y: (cy - 73.4 * kz).toFixed(2), width: (128 * kz).toFixed(2), height: (128 * kz).toFixed(2) }, gD);
            img.style.opacity = '0';
          } else { fill = svgEl('circle', { cx, cy, r: 0 }, gD); fill.style.fill = 'var(--gold)'; }
          discs.push({ cx, cy, ring, fill, img, n: 0, v: 0 });
        }
        for (let j = 0; j < s.records; j++) {
          const x0 = dotL + (j % cols) * pitch + pitch / 2, y0 = y + Math.floor(j / cols) * pitch + pitch / 2;
          const gh = svgEl('circle', { cx: x0, cy: y0, r: dotR, fill: 'none', 'stroke-width': 1 }, gG); gh.style.stroke = 'var(--line)';
          const dot = svgEl('circle', { cx: x0, cy: y0, r: dotR }, gP);
          const k = s.sport === 'Hockey' ? (j < split.men ? 0 : 1) : Math.floor((j * s.medals) / s.records);
          discs[k].n++;
          dots.push({ x0, y0, dot, k, bulge: ((j * 37) % 7 - 3) * 5 });
        }
        rows.push({ s, t0: t0s[si], n: s.records, cy, c2, discs, dots, tags });
        y += h + rowGap;
      });
      this.lg = { rows, dotR, discR, hrN };
    },
    frame(dt) {
      const t = clamp((S.y - this.top) / this.range);
      this.pv = damp(this.pv, t, TAU, dt);
      const p = this.pv, key = p.toFixed(4) + '|' + Theme.tone.toFixed(2) + S.dir + this.W;
      if (key === this.last || !this.sl) return;
      this.last = key;
      const L = Theme.live, exit = 1 - smooth(0.935, 0.965, p), cfg = DIRS[S.dir];
      for (const b of this.blocks) {
        const inn = smooth(b.a, b.a + 0.035, p), out = smooth(b.b - 0.035, b.b, p), o = inn * (1 - out) * exit;
        b.el.style.opacity = o.toFixed(3); b.el.style.visibility = o < 0.004 ? 'hidden' : 'visible';
        b.el.style.transform = `translate3d(0,${((1 - inn) * 28 - out * 28).toFixed(1)}px,0)`;
      }
      this.nRec.textContent = Math.round(this.ned.rec * smooth(0.36, 0.43, p));
      this.nMed.textContent = Math.round(this.ned.med * smooth(0.39, 0.47, p));
      // 名次对照
      const sA = smooth(0.03, 0.09, p) * (1 - smooth(0.53, 0.6, p)) * exit, fo = smooth(0.35, 0.42, p), lA = smooth(0.55, 0.62, p) * exit;
      this.gS.style.opacity = sA.toFixed(3); this.gL.style.opacity = lA.toFixed(3);
      if (sA > 0.003) {
        this.sl.items.forEach((it, k) => {
          const d = eio(clamp((p - (0.09 + k * 0.012)) / 0.08)), dim = it.ned ? 1 : lerp(1, 0.14, fo);
          const col = it.ned ? mixRGB(L.rec, L.acc, fo) : `rgb(${L.rec})`;
          it.path.style.strokeDashoffset = (1 - d).toFixed(4);
          it.path.style.stroke = col; it.path.setAttribute('stroke-width', it.ned ? lerp(cfg.lw, cfg.lwf, fo) : cfg.lw);
          it.path.style.opacity = (cfg.glow && it.ned ? 1 : dim).toFixed(3);
          it.cl.style.fill = it.cr.style.fill = col; it.cl.style.opacity = it.cr.style.opacity = (dim * smooth(0.09 + k * 0.012, 0.11 + k * 0.012, p)).toFixed(3);
          const lo = (dim * smooth(0.12 + k * 0.012, 0.16 + k * 0.012, p)).toFixed(3);
          it.txtL.style.opacity = it.txtR.style.opacity = lo;
          if (it.ned) {
            it.fl.style.opacity = it.fr.style.opacity = fo.toFixed(3);
            const names = mixRGB(L.fg, L.accink, fo), vals = mixRGB(L.mute, L.accink, fo);
            it.spans.forEach((sp, n) => { sp.style.fill = n === 0 || n === 3 ? names : vals; sp.style.fontWeight = fo > 0.5 ? 700 : ''; });
          }
        });
      }
      // 拆解：记录点汇入奖牌
      if (lA > 0.003) {
        const q = clamp((p - 0.62) / 0.19), lg = this.lg; let medalsNow = 0;
        for (const row of lg.rows) {
          for (const d of row.discs) d.v = 0;
          let lastU = 0;
          row.dots.forEach((dd, j) => {
            const u = clamp((q - row.t0 - (j / row.n) * 0.27) / 0.33), e = eio(u), disc = row.discs[dd.k];
            if (j === row.n - 1) lastU = u;
            const x = lerp(dd.x0, disc.cx, e), y = lerp(dd.y0, disc.cy, e) - Math.sin(Math.PI * e) * dd.bulge;
            dd.dot.setAttribute('cx', x.toFixed(1)); dd.dot.setAttribute('cy', y.toFixed(1));
            dd.dot.setAttribute('r', (lg.dotR * (1 - 0.55 * e)).toFixed(2));
            dd.dot.style.fill = mixRGB(L.rec, L.gold, smooth(0.15, 0.85, e));
            dd.dot.style.opacity = (1 - smooth(0.82, 1, e)).toFixed(3);
            disc.v += smooth(0.75, 1, e);
          });
          for (const d of row.discs) {
            const f = d.n ? d.v / d.n : 0; medalsNow += f;
            if (d.img) { // 插画奖牌：随汇入的记录数由小变大、由淡变实
              d.img.setAttribute('transform', `translate(${d.cx} ${d.cy}) scale(${(0.4 + 0.6 * Math.sqrt(f)).toFixed(3)}) translate(${-d.cx} ${-d.cy})`);
              d.img.style.opacity = smooth(0.02, 0.4, f).toFixed(3); d.ring.style.opacity = (0.5 * (1 - f)).toFixed(3);
            } else { d.fill.setAttribute('r', (Math.sqrt(f) * lg.discR).toFixed(2)); d.ring.style.opacity = (0.5 + 0.5 * f).toFixed(3); }
          }
          row.c2.style.opacity = smooth(0.9, 1, lastU).toFixed(3);
          for (const tg of row.tags) tg.style.opacity = smooth(0.85, 1, lastU).toFixed(3);
        }
        lg.hrN.textContent = Math.round(medalsNow);
      }
    },
  };

  /* ═════════ ③ 百年追逐 ═════════ */
  const Race = {
    sec: $('#race'), chart: $('#race-chart'), rw: $('#race .rw'), top: 0, range: 1, rows: [], idx: 0, tIdx: 0, axis: 40, rowh: 52, namew: 124, barmax: 600, digits: [], ys: [], last: '',
    init() {
      const R = D.race; this.N = R.years.length; this.years = R.years; this.F = R.frames;
      this.rows = R.teams.map((t, i) => {
        const el = document.createElement('div'); el.className = 'rrow';
        el.innerHTML = `<div class="rn">${t.name}</div><div class="rbar"></div><div class="rv-val"></div>`;
        this.chart.appendChild(el);
        return { t, i, el, bar: el.children[1], val: el.children[2], y: 11.5, o: 0, v: 0, rank: i, txt: '', lead: false };
      });
      // 年份里程表
      const ry = $('#ryear');
      for (let k = 3; k >= 0; k--) {
        const dg = document.createElement('span'); dg.className = 'dg';
        const strip = document.createElement('span'); strip.className = 'strip';
        strip.innerHTML = Array.from({ length: 11 }, (_, n) => `<i>${n % 10}</i>`).join('');
        dg.appendChild(strip); ry.appendChild(dg);
        this.digits[k] = { strip, v: NaN };
      }
      // 刻度
      const sc = $('#scrub');
      this.years.forEach((y, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', y + ' 年');
        b.innerHTML = i % 6 === 0 || i === this.N - 1 ? `<span>${y}</span>` : '';
        b.addEventListener('click', () => scrollToY(this.top + (0.035 + (i / (this.N - 1)) * 0.93) * this.range));
        sc.appendChild(b);
      });
      this.ticks = $$('button', sc);
      this.note = $('#rnote'); this.noteAt = D.meta.boycotts;
      this.idx = this.tIdx = this.N - 1;
      this.cap = { k: $('#race-cap-k'), city: $('#race-city'), nocs: $('#race-nocs') };
    },
    layout() {
      const h = this.rw.clientHeight, W = this.rw.clientWidth, st = this.rw.style;
      this.rowh = clamp(Math.floor((h - 44 - (S.narrow ? 36 : 0) - 24 - 14) / 10), 28, 58);
      st.setProperty('--rowh', this.rowh + 'px');
      st.setProperty('--barh', Math.max(8, Math.round(this.rowh * DIRS[S.dir].bar)) + 'px');
      this.namew = this.chart.querySelector('.rn').offsetWidth || 124;
      this.barmax = Math.max(120, W - this.namew - 72);
      st.setProperty('--barmax', this.barmax + 'px');
      this.last = '';
    },
    frame(dt, now) {
      const p = clamp((S.y - this.top) / this.range);
      const f = clamp((p - 0.035) / 0.93) * (this.N - 1);
      this.tIdx = now - S.lastScroll > 260 ? Math.round(f) : f;
      if (!this.primed) { this.primed = true; this.idx = this.tIdx; }
      this.idx = damp(this.idx, this.tIdx, 0.17, dt);
      const i0 = Math.min(this.N - 1, Math.floor(this.idx)), i1 = Math.min(this.N - 1, i0 + 1), fr = this.idx - i0;
      const A = this.F[i0], B = this.F[i1];
      let maxV = 0;
      for (const r of this.rows) { r.v = lerp(A[r.i], B[r.i], fr); if (r.v > maxV) maxV = r.v; }
      const order = this.rows.slice().sort((a, b) => b.v - a.v || a.rank - b.rank);
      order.forEach((r, k) => { r.rank = k; });
      this.axis = damp(this.axis, Math.max(24, maxV * 1.06), 0.22, dt);
      const rh = this.rowh;
      for (const r of this.rows) {
        r.y = damp(r.y, r.rank < 10 ? r.rank : 11.5, 0.16, dt);
        const o = (1 - smooth(9.1, 9.95, r.y)) * smooth(0.3, 1.6, r.v);
        const w = clamp(r.v / this.axis, 0, 1);
        r.el.style.transform = `translate3d(0,${(r.y * rh).toFixed(1)}px,0)`;
        r.el.style.opacity = o.toFixed(3);
        r.bar.style.transform = `scaleX(${w.toFixed(4)})`;
        r.val.style.transform = `translate3d(${(w * this.barmax).toFixed(1)}px,0,0)`;
        const txt = String(Math.round(r.v)); if (txt !== r.txt) { r.txt = txt; r.val.textContent = txt; }
        const lead = r.rank === 0 && o > 0.5; if (lead !== r.lead) { r.lead = lead; r.el.classList.toggle('lead-row', lead); }
      }
      // 年份
      const ni = Math.round(this.idx), year = this.years[ni];
      this.digits.forEach((d, k) => {
        const tv = Math.floor(year / Math.pow(10, k));
        if (Number.isNaN(d.v)) d.v = tv; d.v = damp(d.v, tv, 0.2, dt);
        d.strip.style.transform = `translate3d(0,${(-(((d.v % 10) + 10) % 10)).toFixed(4)}em,0)`;
      });
      if (this.curI !== ni) {
        this.curI = ni; const e = TL[ni];
        this.cap.k.textContent = '当届 · ' + year; this.cap.city.textContent = e.city; this.cap.nocs.textContent = `${e.nocs} 个代表团参赛`;
        const bo = this.noteAt[year];
        if (bo && S.narrow) { const sp = document.createElement('span'); sp.className = 'acc'; sp.textContent = ` · ${bo.absent} 个缺席`; this.cap.nocs.appendChild(sp); }
        this.ticks.forEach((b, i) => b.classList.toggle('on', i === ni));
      }
      // 1980 / 1984 的缺席标注
      let no = 0, nk = '', nb = '', ns = '';
      for (const y of [1980, 1984]) {
        const i = this.years.indexOf(y), k = 1 - smooth(0.2, 0.5, Math.abs(this.idx - i));
        if (k > no) { no = k; const b = this.noteAt[y], e = TL[i]; nk = `${y} · ${e.city}`; nb = `${b.absent} 个代表团缺席`; ns = `共 ${b.participating} 个参赛。缺席：前后两届都参赛，这一届没来`; }
      }
      if (no > 0.002 && this.nk !== nk) { this.nk = nk; $('#rn-k').textContent = nk; $('#rn-b').textContent = nb; $('#rn-s').textContent = ns; }
      this.note.style.opacity = no.toFixed(3); this.note.style.transform = `translate3d(0,${((1 - no) * 14).toFixed(1)}px,0)`;
    },
  };

  /* ═════════ ④ 章节页主图：女性参赛记录占比 ═════════ */
  const Women = {
    box: $('#wchart'), svg: null, t0: -1, hoverI: -1, g: null, n: 0, geo: null, drawn: -1,
    init() {
      const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { this.t0 = performance.now(); io.disconnect(); } }, { threshold: 0.35 });
      io.observe(this.box);
      if (RM) this.t0 = 0;
    },
    build() {
      const W = Math.round(this.box.clientWidth), H = Math.round(this.box.clientHeight);
      if (!W || !H) return;
      this.box.replaceChildren();
      const svg = (this.svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '1896 至 2024 年各届女性参赛记录占比折线图：1900 年 1.7%，2024 年 49.1%' }, null));
      this.box.appendChild(svg);
      const narrow = W < 560, m = { l: narrow ? 36 : 46, r: narrow ? 8 : 16, t: 60, b: 30 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
      const X = (yr) => m.l + ((yr - 1896) / (2024 - 1896)) * iw, Yv = (s) => m.t + ih * (1 - s / 0.54);
      const g = svgEl('g', {}, svg); this.geo = { W, H, m, iw, ih, X, Yv };
      for (let v = 0; v <= 50; v += 10) {
        svgEl('line', { x1: m.l, x2: W - m.r, y1: Yv(v / 100), y2: Yv(v / 100), stroke: 'var(--line)', 'stroke-width': 1, 'stroke-dasharray': v === 0 ? '' : '2 4' }, g);
        const t = svgEl('text', { x: m.l - 8, y: Yv(v / 100) + 4, 'text-anchor': 'end', class: 'wc-lab' }, g); t.textContent = v + '%';
      }
      [1896, 1924, 1952, 1980, 2008, 2024].forEach((yr) => { if (narrow && (yr === 1924 || yr === 2008)) return; const t = svgEl('text', { x: X(yr), y: H - 6, 'text-anchor': yr === 1896 ? 'start' : yr === 2024 ? 'end' : 'middle', class: 'wc-lab' }, g); t.textContent = yr; });
      const defs = svgEl('defs', {}, svg), cp = svgEl('clipPath', { id: 'wc-clip' }, defs); this.clip = svgEl('rect', { x: 0, y: 0, width: 0, height: H }, cp);
      const gc = svgEl('g', { 'clip-path': 'url(#wc-clip)' }, svg);
      const pts = TL.map((t) => [X(t.year), Yv(t.female / t.records)]);
      const areaFill = S.dir === 'p' ? ['var(--acc)', 0.1] : ['var(--line)', 0.5]; // A+：面积用章节色（锈红）的淡彩，像水彩铺底
      svgEl('path', { d: 'M' + pts.map((q) => q.join(' ')).join('L') + `L${X(2024)} ${Yv(0)}L${X(1896)} ${Yv(0)}Z`, fill: areaFill[0], opacity: areaFill[1] }, gc);
      const line = svgEl('path', { d: 'M' + pts.map((q) => q.join(' ')).join('L'), fill: 'none', 'stroke-width': DIRS[S.dir].lw * 2, 'stroke-linejoin': 'round' }, gc); line.style.stroke = 'var(--acc)';
      this.pts = pts;
      TL.forEach((t, i) => { const c = svgEl('circle', { cx: pts[i][0], cy: pts[i][1], r: narrow ? 2 : 3 }, gc); c.style.fill = 'var(--bg)'; c.style.stroke = 'var(--acc)'; c.setAttribute('stroke-width', 1.5); });
      // 里程碑：首次超过 10 / 20 / 30 / 40%
      const gm = svgEl('g', {}, gc);
      (narrow ? [0.2, 0.4] : [0.1, 0.2, 0.3, 0.4]).forEach((th) => {
        const i = TL.findIndex((t) => t.female / t.records >= th); if (i < 0) return;
        const [x, y] = pts[i];
        svgEl('line', { x1: x, x2: x, y1: y - 9, y2: y - 34, stroke: 'var(--mute)', 'stroke-width': 1 }, gm);
        const a = svgEl('text', { x: x + 4, y: y - 52, 'text-anchor': 'end', class: 'wc-ms' }, gm); a.textContent = TL[i].year;
        const b = svgEl('text', { x: x + 4, y: y - 39, 'text-anchor': 'end', class: 'wc-lab' }, gm); b.textContent = `首超 ${th * 100}%`;
      });
      // 悬停读数
      this.cross = svgEl('g', {}, svg); this.cross.style.opacity = '0';
      this.cx = svgEl('line', { y1: m.t - 8, y2: m.t + ih, stroke: 'var(--fg)', 'stroke-width': 1 }, this.cross);
      this.cd = svgEl('circle', { r: 5.5 }, this.cross); this.cd.style.fill = 'var(--acc)'; this.cd.style.stroke = 'var(--bg)'; this.cd.setAttribute('stroke-width', 2);
      this.rd1 = svgEl('text', { x: m.l, y: 18, class: 'wc-read' }, svg); this.rd2 = svgEl('text', { x: m.l, y: 38, class: 'wc-read-s' }, svg);
      this.read(TL.length - 1, false);
      svg.addEventListener('pointermove', (e) => { const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W; let bi = 0, bd = 1e9; pts.forEach((q, i) => { const d = Math.abs(q[0] - x); if (d < bd) { bd = d; bi = i; } }); this.read(bi, true); });
      svg.addEventListener('pointerleave', () => this.read(TL.length - 1, false));
      this.drawn = -1;
    },
    read(i, hover) {
      const t = TL[i], [x, y] = this.pts[i];
      this.rd1.textContent = `${t.year} · ${t.city}　${(100 * t.female / t.records).toFixed(1)}%`;
      this.rd2.textContent = `${fmt(t.female)} / ${fmt(t.records)} 条参赛记录`;
      this.cx.setAttribute('x1', x); this.cx.setAttribute('x2', x); this.cd.setAttribute('cx', x); this.cd.setAttribute('cy', y);
      this.cx.setAttribute('opacity', hover ? 1 : 0);
    },
    frame(now) {
      if (!this.geo || this.t0 < 0) return;
      const k = RM ? 1 : eo(clamp((now - this.t0) / 2000));
      if (k === this.drawn) return; this.drawn = k;
      this.clip.setAttribute('width', (this.geo.m.l + 4 + (this.geo.iw + this.geo.m.r) * k).toFixed(1));
      this.cross.style.opacity = smooth(0.92, 1, k).toFixed(3);
    },
  };

  /* ═════════ ⑤ 规格页：由令牌实时生成 ═════════ */
  const Spec = {
    init() { this.buildMotion(); },
    build() {
      const scale = $('#scale'), steps = [
        ['num-l', '数字 · 大', '67 → 15', 'num'], ['num-m', '数字 · 中', '1984', 'num'], ['d1', '展示 · 首屏', '百年奥运', 'display'], ['d2', '展示 · 章节', '同一个荷兰，两个名次', 'display'],
        ['h1', '标题', '女性参赛记录占比', 'display'], ['h2', '小标题', '口径：占比是怎么算的', 'display'], ['lead', '导语', '每一个名次都标明口径，每一个结论都能追到原始记录。', ''],
        ['body', '正文', '团体项目里，每位队员的每次夺金，各写作一条记录。', ''], ['small', '辅助', '数据版本 ' + D.meta.version, ''], ['micro', '微标 · 数据标签', '1980 · 莫斯科 · 80 个代表团参赛', 'kicker'],
      ];
      scale.innerHTML = steps.map(([k, name, sample, cls]) => `<div><code data-k="${k}">${name}</code><div class="sp ${cls}" style="font-size:var(--t-${k});${cls === '' ? 'line-height:1.6;' : ''}">${sample}</div></div>`).join('');
      $$('code', scale).forEach((c) => { const sp = c.nextElementSibling; c.innerHTML = `${c.textContent}<br>--t-${c.dataset.k} · ${Math.round(parseFloat(getComputedStyle(sp).fontSize))}px`; });
      // 色彩
      const sw = $('#swatches'), names = { bg: '底色', fg: '正文（墨）', mute: '次要文字', line: '细线', acc: '焦点 / 强调（标记）', accink: '焦点 / 强调（文字）', rec: '「记录」数据', gold: '金 · 奖牌（标记）', goldink: '金 · 奖牌（文字）' };
      const bgOf = (tone) => Theme[tone ? 'p1' : 'p0'].bg;
      sw.innerHTML = [0, 1].flatMap((tone) => TOKS.map((k) => {
        const c = Theme[tone ? 'p1' : 'p0'][k], hex = rgbToHex(c), ratio = k === 'bg' ? '' : ` · ${contrast(c, bgOf(tone)).toFixed(1)}:1`;
        return `<div class="swatch"><i style="background:${hex}"></i><code>${tone ? '夜场' : '日场'} · ${names[k]}<br>${hex}${ratio}</code></div>`;
      })).join('');
    },
    buildMotion() {
      const rows = [
        ['入场：文字、数字、线条', 'ease-out-expo · cubic-bezier(.16,1,.3,1) · 1100ms', { easing: 'cubic-bezier(.16,1,.3,1)', duration: 1100 }],
        ['场景与状态切换', 'ease-in-out · cubic-bezier(.65,0,.35,1) · 640ms', { easing: 'cubic-bezier(.65,0,.35,1)', duration: 640 }],
        ['滚动驱动的跟随', '指数阻尼 · τ = 140ms，不过冲', { damp: true }],
        ['同组元素错峰', 'stagger 80ms · 同一缓动', { easing: 'cubic-bezier(.16,1,.3,1)', duration: 900, stagger: true }],
      ];
      const el = $('#motion');
      el.innerHTML = rows.map(([a, b]) => `<div class="mrow"><div><b>${a}</b><br><code>${b}</code></div><div class="mtrack"><i class="mdot"></i></div><button type="button">播放</button></div>`).join('');
      $$('.mrow', el).forEach((row, i) => {
        const cfg = rows[i][2], track = $('.mtrack', row), dots = [];
        const mk = () => { const d = document.createElement('i'); d.className = 'mdot'; track.appendChild(d); return d; };
        const first = $('.mdot', track);
        if (cfg.stagger) { first.remove(); for (let n = 0; n < 4; n++) { const d = mk(); d.style.top = '4px'; dots.push(d); } } else dots.push(first);
        const play = () => {
          const W = track.clientWidth - 16;
          if (cfg.damp) { const d = dots[0]; let x = 0, last = performance.now(); cancelAnimationFrame(d._r); const f = (now) => { const dtt = Math.min(0.05, (now - last) / 1000); last = now; x += (W - x) * (1 - Math.exp(-dtt / 0.14)); d.style.transform = `translateX(${x}px)`; if (W - x > 0.5) d._r = requestAnimationFrame(f); }; d.style.transform = 'translateX(0)'; d._r = requestAnimationFrame(f); return; }
          dots.forEach((d, n) => { d.getAnimations().forEach((a) => a.cancel()); d.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${W}px)` }], { duration: cfg.duration, easing: cfg.easing, delay: cfg.stagger ? n * 80 : 0, fill: 'forwards' }); });
        };
        $('button', row).addEventListener('click', play);
        new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { setTimeout(play, 300); io.disconnect(); } }, { threshold: 0.6 }).observe(row);
      });
    },
  };

  /* ═════════ 界面：折叠、方向切换、顶栏 ═════════ */
  function scrollToY(y) { window.scrollTo({ top: y, behavior: RM ? 'auto' : 'smooth' }); }
  $$('[data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const id = a.dataset.go; if (id === 'none') return; const t = document.getElementById(id); if (t) scrollToY(t.getBoundingClientRect().top + window.scrollY); }));
  $$('.disc > button').forEach((b) => b.addEventListener('click', () => { const d = b.parentElement, open = !d.classList.contains('open'); d.classList.toggle('open', open); b.setAttribute('aria-expanded', open); }));

  function setDir(d, userAction) {
    if (!DIRS[d]) d = 'p';
    S.dir = d; root.dataset.dir = d;
    $$('#dirsw button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.dir === d));
    $('#dir-name').textContent = `${DIRS[d].label} · ${DIRS[d].sub}`;
    $$('.hero .lead em').forEach((n) => { n.textContent = d === 'c' ? '朱红' : '金色'; });
    Theme.read(); Theme.set(S.ready ? toneAt() : 0);
    try { localStorage.setItem('atlas-dir-v2', d); } catch (e) { /* 无存储时忽略 */ }
    if (userAction && location.hash !== '#dir-' + d) location.hash = 'dir-' + d;
    if (S.ready) { requestAnimationFrame(() => { measure(); document.fonts.ready.then(measure); }); setTimeout(measure, 350); }
  }
  $$('#dirsw button').forEach((b) => b.addEventListener('click', () => setDir(b.dataset.dir, true)));
  window.addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const d = { 1: 'p', 2: 'a' }[e.key]; if (d && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) setDir(d, true); });
  window.addEventListener('hashchange', () => { const m = /^#dir-([abcp])$/.exec(location.hash); if (m && m[1] !== S.dir) setDir(m[1], false); });
  window.addEventListener('scroll', () => { S.lastScroll = performance.now(); }, { passive: true });

  /* ───────── 度量与帧循环 ───────── */
  function measure() {
    S.vw = innerWidth; S.vh = innerHeight; S.narrow = S.vw < 860;
    for (const s of [Bridge, Race]) { const r = s.sec.getBoundingClientRect(); s.top = r.top + window.scrollY; s.range = Math.max(1, r.height - S.vh); }
    bands = $$('[data-tone]').map((n) => { const r = n.getBoundingClientRect(); return { tone: +n.dataset.tone, top: r.top + window.scrollY, pinned: n.classList.contains('scene') }; });
    toneKeys = [];
    for (let i = 1; i < bands.length; i++) {
      if (bands[i].tone === bands[i - 1].tone) continue;
      const b = bands[i], prev = bands[i - 1];
      toneKeys.push({ tone: b.tone, y: prev.pinned ? b.top - S.vh : b.pinned ? b.top : b.top - S.vh * 0.5 });
    }
    Hero.resize(); Bridge.build(); Race.layout(); Women.build(); Spec.build();
  }
  const PERF = { n: 0, sum: 0, max: 0 };
  const topEl = $('#top');
  const washNight = $('.wash-night');
  let last = performance.now();

  // 插画素材库：每张图只内嵌一次，这里按 data-art 复制到各处，并留一份给奖牌标记用
  function loadArt() {
    const bank = {};
    $$('img', $('#art-bank').content).forEach((i) => { bank[i.dataset.key] = i.getAttribute('src'); });
    $$('[data-art]').forEach((n) => { n.src = bank[n.dataset.art]; });
    ART = bank;
  }
  // 纸纹：一块 160px 的细噪点（深浅各半，极低透明度），平铺在水彩晕染之上
  function makeGrain() {
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const x = c.getContext('2d'), im = x.createImageData(160, 160), d = im.data, r = rng(77);
    for (let i = 0; i < d.length; i += 4) {
      if (r() < 0.5) { d[i] = 70; d[i + 1] = 55; d[i + 2] = 40; d[i + 3] = Math.round(r() * 20); } else { d[i] = 255; d[i + 1] = 250; d[i + 2] = 240; d[i + 3] = Math.round(r() * 26); }
    }
    x.putImageData(im, 0, 0);
    root.style.setProperty('--grain', `url(${c.toDataURL('image/png')})`);
  }
  function frame(now) {
    const t0 = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    S.y = window.scrollY;
    if (Math.abs(S.y - S.lastY) > 3) { topEl.classList.toggle('hide', S.y > S.lastY && S.y > 220); S.lastY = S.y; }
    topEl.classList.toggle('solid', S.y > 90);
    Theme.set(toneAt());
    if (washNight) washNight.style.opacity = Theme.tone.toFixed(3);
    Hero.frame(now, dt);
    if (S.y > Bridge.top - S.vh && S.y < Bridge.top + Bridge.range + S.vh) Bridge.frame(dt);
    if (S.y > Race.top - S.vh && S.y < Race.top + Race.range + S.vh) Race.frame(dt, now);
    Women.frame(now);
    const c = performance.now() - t0; PERF.n++; PERF.sum += c; if (c > PERF.max) PERF.max = c;
    requestAnimationFrame(frame);
  }

  /* ───────── 启动 ───────── */
  async function boot() {
    loadArt(); makeGrain();
    bindData();
    Hero.init(); Bridge.init(); Race.init(); Women.init(); Spec.init();
    const fromHash = /^#dir-([abcp])$/.exec(location.hash);
    let d = (fromHash && fromHash[1]) || Q.get('dir');
    if (!d) { try { d = localStorage.getItem('atlas-dir-v2'); } catch (e) { d = null; } }
    setDir(DIRS[d] ? d : 'p', false);
    const faces = ['500 40px "Newsreader"', '500 40px "Noto Serif SC"', '400 16px "Noto Sans SC"', '400 16px "Inter"', '500 12px "IBM Plex Mono"', '600 40px "Space Grotesk"', '800 40px "Archivo"', '400 40px "Ma Shan Zheng"', '500 30px "Caveat"', '500 40px "Cormorant Garamond"'];
    await Promise.race([Promise.all(faces.map((f) => document.fonts.load(f, '百年奥运机会与版图0123456789ABC').catch(() => null))), new Promise((r) => setTimeout(r, 2500))]);
    S.ready = true; measure(); setDir(S.dir, false);
    initReveal();
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(measure, 140); });
    document.fonts.ready.then(measure);
    requestAnimationFrame(frame);
    setTimeout(() => { const h = $('#dir-name'); h.classList.add('hint'); setTimeout(() => h.classList.remove('hint'), 9000); }, 1500);
    const jump = Q.get('jump');
    if (jump) { const [id, pp] = jump.split(':'), el = document.getElementById(id), s = { bridge: Bridge, race: Race }[id]; if (el) window.scrollTo(0, s ? s.top + (+pp || 0) * s.range : el.getBoundingClientRect().top + window.scrollY + (+pp || 0)); }
  }
  window.__atlas = {
    jump(id, p) { const s = { bridge: Bridge, race: Race }[id], el = document.getElementById(id); window.scrollTo(0, s ? s.top + p * s.range : el.getBoundingClientRect().top + window.scrollY + (p || 0)); },
    setDir, perf: () => ({ frames: PERF.n, avgMs: +(PERF.sum / Math.max(1, PERF.n)).toFixed(3), maxMs: +PERF.max.toFixed(2) }),
    state: () => ({ y: S.y, dir: S.dir, tone: Theme.tone, bridge: Bridge.pv, raceIdx: Race.idx, vh: S.vh, bridgeTop: Bridge.top, bridgeRange: Bridge.range, raceTop: Race.top, raceRange: Race.range }),
  };
  boot();
})();
