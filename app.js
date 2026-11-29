'use strict';
const $ = s => document.querySelector(s);
const canvas = $('#pitch'), ctx = canvas.getContext('2d');
// أبعاد وقياسات كل ساحة بالمتر
const PITCH = {
  11: { L: 105, W: 68, goal: 7.32, depth: 2.4, circle: 9.15, spot: 11, corner: 1, area: [16.5, 40.32], small: [5.5, 18.32], def: ['4-3-3', '4-2-3-1'] },
  7:  { L: 65, W: 45, goal: 5, depth: 1.6, circle: 6, spot: 9, corner: .75, area: [13, 29], small: [4.5, 14], def: ['2-3-1', '3-2-1'] },
  5:  { L: 40, W: 20, goal: 3, depth: 1, circle: 3, spot: 6, corner: .25, def: ['1-2-1', '2-2'] }
};
let L = 105, W = 68, M = 4, u = 1;           // u = حجم الساحة نسبة لساحة 11
const KEY = 'tb.current', PLANS = 'tb.plans';
const COLORS = ['#ffffff', '#ffe14d', '#ff4d4f', '#3b82f6', '#111111', '#ff8a1f'];
const FORMATIONS = {                         // عدد اللاعبين بكل خط من الدفاع للهجوم (بدون الحارس)
  11: ['4-3-3', '4-4-2', '4-2-3-1', '4-1-4-1', '4-3-2-1', '4-1-2-1-2', '4-5-1', '3-5-2', '3-4-3', '5-3-2', '5-4-1'],
  7: ['2-3-1', '3-2-1', '2-2-2', '3-1-2', '2-1-2-1', '1-3-2', '4-1-1'],
  5: ['1-2-1', '2-2', '3-1', '2-1-1', '1-1-2', '4-0']
};

const uid = () => Math.random().toString(36).slice(2, 10);
const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function fresh(size = 11) {
  const s = {
    size, view: 'full', orient: 'auto', stash: {},
    teams: [ { name: 'الفريق الأول', color: '#e5383b' }, { name: 'الفريق الثاني', color: '#2563eb' } ],
    players: [], shapes: [], ball: null
  };
  setup(s);
  return s;
}
// ساحة جديدة: التشكيلتان الافتراضيتان والكرة
function setup(s) {
  const { L, W, def } = PITCH[s.size];
  s.players = []; s.shapes = []; s.ball = { x: s.view === 'half' ? L * .75 : L / 2, y: W / 2 };
  def.forEach((f, team) => applyFormation(s, team, f));
}
// كل ساحة تحتفظ بلاعبيها ورسوماتها عند التبديل
function switchSize(s, size) {
  s.stash[s.size] = clone({ players: s.players, shapes: s.shapes, ball: s.ball, view: s.view, forms: s.teams.map(t => t.formation) });
  s.size = size;
  const saved = s.stash[size];
  if (!saved) return setup(s);
  delete s.stash[size];
  const { forms = [], ...board } = saved;
  Object.assign(s, board); s.teams.forEach((t, i) => t.formation = forms[i]);
}

// إحداثيات اللاعبين محفوظة بالمتر: x على طول الملعب، y على عرضه
function applyFormation(s, team, name) {
  const { L, W } = PITCH[s.size], half = s.view === 'half';
  const lines = name.split('-').map(Number).filter(n => n > 0);
  const spots = [{ x: L * 4 / 105, y: W / 2, depth: -1 }];
  lines.forEach((n, i) => {
    const depth = lines.length > 1 ? i / (lines.length - 1) : .5;
    for (let k = 0; k < n; k++) spots.push({ x: L * (17 + depth * 30) / 105, y: W * (k + 1) / (n + 1), depth });
  });
  const old = s.players.filter(p => p.team === team);
  const out = spots.map(({ x, y, depth }, i) => {
    if (half) {
      // بنصف الملعب: الفريق الأول يهاجم المرمى والثاني يدافع عنه، مع إزاحة حتى لا يتراكبون
      if (depth < 0) [x, y] = team === 0 ? [L / 2 + L / 105, W * 8 / 68] : [L - L * 3 / 105, W / 2];
      else {
        x = L * (team === 0 ? 58 + depth * 30 : 94 - depth * 28) / 105;
        y = team === 0 ? y + W * 4 / 68 : W - y - W * 2 / 68;
      }
    } else if (team === 1) { x = L - x; y = W - y; }
    const p = old[i] || { id: uid(), team, name: '', num: String(i + 1) };
    return { ...p, x, y };
  });
  s.teams[team].formation = name;
  s.players = s.players.filter(p => p.team !== team).concat(out, old.slice(spots.length));
}

function valid(s) {
  const num = Number.isFinite, color = c => /^#[0-9a-f]{6}$/i.test(c);
  const board = b => !!b && Array.isArray(b.players) && b.players.every(p => p && num(p.x) && num(p.y) && (p.team === 0 || p.team === 1)) &&
    Array.isArray(b.shapes) && b.shapes.every(h => h && Array.isArray(h.pts) && h.pts.length && color(h.color) &&
      h.pts.every(q => Array.isArray(q) && num(q[0]) && num(q[1]))) && !!b.ball && num(b.ball.x) && num(b.ball.y);
  if (!board(s) || !Array.isArray(s.teams) || s.teams.length !== 2 || !s.teams.every(t => t && color(t.color))) return false;
  // خطط النسخة الأولى كانت لساحة 11 فقط
  s.size ??= 11; s.stash ??= {};
  return !!PITCH[s.size] && Object.entries(s.stash).every(([k, b]) => PITCH[k] && board(b));
}

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { toast('تعذر الحفظ بالمتصفح (قد يكون التصفح خفي)'); return false; }
}

let state = load(KEY, null);
if (!valid(state)) state = fresh();
let tool = 'move', color = '#ffffff', width = 0.6;
let undoStack = [], redoStack = [];
let draft = null, drag = null, activeId = null, penSeen = false;
let rot = false, scale = 1, box = { x: 0, y: 0, w: L, h: W };

/* ---------- السجل (تراجع / إعادة) ---------- */
function commit(before) {
  undoStack.push(before); if (undoStack.length > 100) undoStack.shift();
  redoStack = []; changed();
}
function mutate(fn) { const before = JSON.stringify(state); fn(); commit(before); }
function changed() { store(KEY, state); buttons(); draw(); }
function buttons() { $('#undo').disabled = !undoStack.length; $('#redo').disabled = !redoStack.length; }
function step(from, to) {
  if (!from.length || activeId !== null) return;
  to.push(JSON.stringify(state)); state = JSON.parse(from.pop());
  changed(); resize(); renderPanel();
}

/* ---------- الإحداثيات ---------- */
function layout() {
  ({ L, W } = PITCH[state.size]); u = L / 105; M = 3 * u;
  const half = state.view === 'half';
  box = half ? { x: L / 2 - M, y: -M, w: L / 2 + 2 * M, h: W + 2 * M }
             : { x: -M, y: -M, w: L + 2 * M, h: W + 2 * M };
}
function resize() {
  layout();
  const stage = $('#stage'), aw = stage.clientWidth - 4, ah = stage.clientHeight - 4;
  if (aw <= 0 || ah <= 0) return;
  const fit = r => r ? Math.min(aw / box.h, ah / box.w) : Math.min(aw / box.w, ah / box.h);
  rot = state.orient === 'v' || (state.orient === 'auto' && fit(true) > fit(false));
  scale = fit(rot);
  const w = (rot ? box.h : box.w) * scale, h = (rot ? box.w : box.h) * scale;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  Object.assign(canvas.style, { width: w + 'px', height: h + 'px', left: (stage.clientWidth - w) / 2 + 'px', top: (stage.clientHeight - h) / 2 + 'px' });
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  draw();
}
// عمودياً يكون المرمى الأيمن إلى الأعلى
const toScreen = (x, y) => rot ? [(y - box.y) * scale, (box.x + box.w - x) * scale] : [(x - box.x) * scale, (y - box.y) * scale];
function toWorld(e) {
  const r = canvas.getBoundingClientRect(), sx = (e.clientX - r.left) / scale, sy = (e.clientY - r.top) / scale;
  const p = rot ? [box.x + box.w - sy, box.y + sx] : [box.x + sx, box.y + sy];
  return [clamp(p[0], box.x, box.x + box.w), clamp(p[1], box.y, box.y + box.h)];
}
const radius = () => Math.max(1.9 * u, 14 / scale);

/* ---------- الرسم ---------- */
function drawPitch(g) {
  const c = PITCH[state.size];
  g.fillStyle = '#1f6b37'; g.fillRect(-M, -M, L + 2 * M, W + 2 * M);
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#2b8447' : '#31904f'; g.fillRect(i * L / 14, 0, L / 14 + .05 * u, W); }
  g.strokeStyle = g.fillStyle = '#f4fff6'; g.lineWidth = .28 * u; g.lineCap = 'butt';
  g.strokeRect(0, 0, L, W);
  const line = (a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
  const arc = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  const dot = (x, y) => { g.beginPath(); g.arc(x, y, .35 * u, 0, 7); g.fill(); };
  line(L / 2, 0, L / 2, W); arc(L / 2, W / 2, c.circle, 0, Math.PI * 2); dot(L / 2, W / 2);
  const top = (W - c.goal) / 2, bottom = (W + c.goal) / 2, H = Math.PI / 2;
  for (const [gx, d] of [[0, 1], [L, -1]]) {
    dot(gx + d * c.spot, W / 2);
    if (c.area) {
      for (const [len, wide] of [c.area, c.small]) g.strokeRect(Math.min(gx, gx + d * len), (W - wide) / 2, len, wide);
      const a = Math.acos((c.area[0] - c.spot) / c.circle);
      arc(gx + d * c.spot, W / 2, c.circle, d > 0 ? -a : Math.PI - a, d > 0 ? a : Math.PI + a);
    } else {                                 // منطقة الخماسي: ربعا دائرة من القائمين
      g.beginPath();
      if (d > 0) { g.arc(gx, top, 6, -H, 0); g.arc(gx, bottom, 6, 0, H); }
      else { g.arc(gx, top, 6, -H, Math.PI, true); g.arc(gx, bottom, 6, Math.PI, H, true); }
      g.stroke(); dot(gx + d * 10, W / 2);
    }
    // المرمى والشبكة
    const x = Math.min(gx, gx - d * c.depth), step = c.depth / 4;
    g.save(); g.lineWidth = .08 * u; g.globalAlpha = .6;
    for (let i = step; i < c.depth; i += step) line(x + i, top, x + i, bottom);
    for (let j = step; j < c.goal; j += step) line(x, top + j, x + c.depth, top + j);
    g.restore(); g.strokeRect(x, top, c.depth, c.goal);
  }
  for (const [x, y, s] of [[0, 0, 0], [L, 0, 1], [L, W, 2], [0, W, 3]]) arc(x, y, c.corner, s * H, (s + 1) * H);
}

function trace(g, pts) {
  const n = pts.length, [x0, y0] = pts[0], [x1, y1] = pts[n - 1];
  g.beginPath(); g.moveTo(x0, y0);
  for (let i = 1; i < n - 1; i++)
    g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  g.lineTo(x1, y1);
}
// خط القلم: السمك يتغير حسب ضغط قلم الآيباد
function pressed(g, s) {
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], pts = s.pts, n = pts.length;
  let from = pts[0], p = pts[0][2];
  for (let i = 1; i < n; i++) {
    const to = i === n - 1 ? pts[i] : mid(pts[i], pts[i + 1]);
    p = p * .6 + pts[i][2] * .4;
    g.lineWidth = s.width * (.55 + clamp(p, 0, 1) * 1.1);
    g.beginPath(); g.moveTo(from[0], from[1]); g.quadraticCurveTo(pts[i][0], pts[i][1], to[0], to[1]); g.stroke();
    from = to;
  }
}
function drawShape(g, s) {
  const [a, b = a] = [s.pts[0], s.pts[s.pts.length - 1]];
  g.save();
  g.strokeStyle = g.fillStyle = s.color; g.lineWidth = s.width; g.lineCap = g.lineJoin = 'round';
  if (s.type === 'pen') {
    if (s.pts.length > 1 && Number.isFinite(s.pts[0][2])) pressed(g, s); else { trace(g, s.pts); g.stroke(); }
  }
  else if (s.type === 'zone') {
    g.beginPath(); g.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    g.globalAlpha = .28; g.fill(); g.globalAlpha = 1; g.setLineDash([1.4 * u, u]); g.lineWidth = s.width * .6; g.stroke();
  } else if (s.type === 'circle') {
    g.beginPath(); g.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, 7);
    g.globalAlpha = .15; g.fill(); g.globalAlpha = 1; g.stroke();
  } else {                                   // سهم تمريرة (متصل) أو تحرك (متقطع)
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), h = 1.6 * u + s.width * 1.8;
    if (s.type === 'run') g.setLineDash([1.8 * u, 1.4 * u]);
    g.beginPath(); g.moveTo(...a); g.lineTo(b[0] - Math.cos(ang) * h * .7, b[1] - Math.sin(ang) * h * .7); g.stroke();
    g.setLineDash([]); g.beginPath(); g.moveTo(...b);
    for (const d of [-.45, .45]) g.lineTo(b[0] - Math.cos(ang + d) * h, b[1] - Math.sin(ang + d) * h);
    g.closePath(); g.fill();
  }
  g.restore();
}

const ink = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? '#111' : '#fff'; };

// k = بكسل لكل متر؛ toS يحول إحداثيات الملعب إلى الشاشة (النص يبقى مستقيماً)
function render(g, k, ratio) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  if (rot) g.setTransform(0, -k, k, 0, -box.y * k, (box.x + box.w) * k);
  else g.setTransform(k, 0, 0, k, -box.x * k, -box.y * k);
  drawPitch(g);
  const all = draft ? [...state.shapes, draft] : state.shapes;
  all.filter(s => s.type !== 'pen').forEach(s => drawShape(g, s));
  const world = g.getTransform();
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  const r = radius() * scale;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const p of state.players) {
    if (p.x < box.x || p.x > box.x + box.w) continue;
    const [x, y] = toScreen(p.x, p.y), c = state.teams[p.team].color;
    g.beginPath(); g.arc(x, y, r, 0, 7);
    g.shadowColor = '#0007'; g.shadowBlur = r * .5; g.fillStyle = c; g.fill(); g.shadowColor = 'transparent';
    g.lineWidth = Math.max(1.5, r * .13); g.strokeStyle = '#fff'; g.stroke();
    g.direction = 'ltr'; g.fillStyle = ink(c); g.font = `700 ${r * .95}px system-ui,sans-serif`; g.fillText(p.num || '', x, y + r * .05);
    if (p.name) {
      g.direction = /[֐-ࣿ]/.test(p.name) ? 'rtl' : 'ltr';
      g.font = `600 ${Math.max(10, r * .72)}px system-ui,Tahoma,sans-serif`;
      const w = g.measureText(p.name).width + 8, h = Math.max(14, r), ty = y + r + h / 2 + 2;
      g.fillStyle = '#000a'; g.fillRect(x - w / 2, ty - h / 2, w, h);
      g.fillStyle = '#fff'; g.fillText(p.name, x, ty);
    }
  }
  if (state.ball.x >= box.x && state.ball.x <= box.x + box.w) {
    const [x, y] = toScreen(state.ball.x, state.ball.y), br = r * .55;
    g.beginPath(); g.arc(x, y, br, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#111'; g.stroke();
    g.beginPath();
    for (let i = 0; i < 5; i++) { const t = i * Math.PI * .4 - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * br * .45, y + Math.sin(t) * br * .45); }
    g.closePath(); g.fillStyle = '#111'; g.fill();
  }
  g.setTransform(world);
  all.filter(s => s.type === 'pen').forEach(s => drawShape(g, s));
}
// مؤشر مؤقت يختفي تلقائياً ولا ينحفظ
let laser = [], frame = 0;
function drawLaser(g) {
  const now = performance.now();
  laser = laser.filter(q => now - q.t < 900);
  if (drag?.mode === 'laser') laser.push({ ...drag.at, t: now, id: activeId });
  g.save(); g.lineCap = 'round'; g.strokeStyle = g.fillStyle = '#ff2d2d'; g.shadowColor = '#ff2d2d'; g.shadowBlur = 12;
  for (let i = 1; i < laser.length; i++) {
    const a = laser[i - 1], b = laser[i]; if (a.id !== b.id) continue;
    const life = 1 - (now - b.t) / 900; g.globalAlpha = life; g.lineWidth = (.4 + life) * u;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  if (drag?.mode === 'laser') { g.globalAlpha = 1; g.beginPath(); g.arc(drag.at.x, drag.at.y, Math.max(u, 7 / scale), 0, 7); g.fill(); }
  g.restore();
}
function paint() {
  frame = 0;
  const k = canvas.width / (rot ? box.h : box.w); render(ctx, k, k / scale);
  if (laser.length || drag?.mode === 'laser') { drawLaser(ctx); draw(); }
}
function draw() { frame ||= requestAnimationFrame(paint); }

/* ---------- اللمس والقلم والماوس ---------- */
function hitObject(p) {
  const near = o => Math.hypot(o.x - p[0], o.y - p[1]);
  if (near(state.ball) < Math.max(radius() * .8, 16 / scale)) return state.ball;
  const reach = Math.max(radius() * 1.15, 22 / scale);
  for (let i = state.players.length - 1; i >= 0; i--) if (near(state.players[i]) < reach) return state.players[i];
  return null;
}
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function hitShape(s, p) {
  const tol = Math.max(1.2 * u, 14 / scale) + s.width / 2, a = s.pts[0], b = s.pts[s.pts.length - 1];
  if (s.type === 'zone') return p[0] >= Math.min(a[0], b[0]) - tol && p[0] <= Math.max(a[0], b[0]) + tol && p[1] >= Math.min(a[1], b[1]) - tol && p[1] <= Math.max(a[1], b[1]) + tol;
  if (s.type === 'circle') {
    const rx = Math.abs(b[0] - a[0]) / 2 + tol, ry = Math.abs(b[1] - a[1]) / 2 + tol;
    return Math.hypot((p[0] - (a[0] + b[0]) / 2) / rx, (p[1] - (a[1] + b[1]) / 2) / ry) <= 1;
  }
  return s.pts.some((q, i) => segDist(p, q, s.pts[i + 1] || q) < tol);
}
function erase(p) {
  for (let i = state.shapes.length - 1; i >= 0; i--) if (hitShape(state.shapes[i], p)) { state.shapes.splice(i, 1); draw(); return; }
}

canvas.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  e.preventDefault();
  if (e.pointerType === 'pen') {
    penSeen = true;
    if (activeId !== null && drag?.type === 'touch') cancel();   // القلم له الأولوية على راحة اليد
  }
  if (activeId !== null) return;
  const p = toWorld(e), before = JSON.stringify(state);
  $('#palette').hidden = true;
  // بعد استخدام القلم: الإصبع يحرك اللاعبين، والقلم يرسم دائماً (حتى فوق اللاعبين)
  let mode = tool;
  if (e.pointerType === 'touch' && penSeen) mode = 'move';
  else if (e.pointerType === 'pen' && tool === 'move') mode = 'pen';

  if (mode === 'move') {
    const obj = hitObject(p); if (!obj) return;
    drag = { type: e.pointerType, mode, obj, dx: obj.x - p[0], dy: obj.y - p[1], start: [e.clientX, e.clientY], moved: false, before };
  } else if (mode === 'laser') {
    drag = { type: e.pointerType, mode, before, at: { x: p[0], y: p[1] } };
  } else if (mode === 'erase') {
    drag = { type: e.pointerType, mode, before }; erase(p);
  } else {
    drag = { type: e.pointerType, mode, before, auto: tool === 'move', start: [e.clientX, e.clientY], far: 0 };
    if (mode === 'pen' && e.pointerType === 'pen') p.push(e.pressure || .5);
    draft = { type: mode, color, width: width * u, pts: [p] };
  }
  activeId = e.pointerId;
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  draw();
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== activeId) return;
  const p = toWorld(e);
  if (drag.mode === 'move') {
    if (!drag.moved && Math.hypot(e.clientX - drag.start[0], e.clientY - drag.start[1]) < 5) return;
    drag.moved = true;
    drag.obj.x = clamp(p[0] + drag.dx, box.x, box.x + box.w); drag.obj.y = clamp(p[1] + drag.dy, box.y, box.y + box.h);
  } else if (drag.mode === 'erase') erase(p);
  else if (drag.mode === 'laser') drag.at = { x: p[0], y: p[1] };
  else if (drag.mode === 'pen') {
    drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.start[0], e.clientY - drag.start[1]));
    for (const ev of (e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e])) {
      const q = toWorld(ev), last = draft.pts[draft.pts.length - 1];
      if (ev.pointerType === 'pen') q.push(ev.pressure || .5);
      if (Math.hypot(q[0] - last[0], q[1] - last[1]) > .15 * u) draft.pts.push(q);
    }
  } else draft.pts[1] = p;
  draw();
});
function finish(e) {
  if (e.pointerId !== activeId) return;
  const d = drag; activeId = drag = null;
  if (d.mode === 'move') {
    if (d.moved) commit(d.before);
    else if (d.obj !== state.ball) edit(d.obj.id);
  } else if (d.mode === 'laser') {
    draw();
  } else if (d.mode === 'erase') {
    if (JSON.stringify(state) !== d.before) commit(d.before);
  } else {
    const s = draft; draft = null;
    const a = s.pts[0], b = s.pts[s.pts.length - 1];
    // نقرة بالقلم على لاعب بوضع التحريك تفتح تعديل اسمه
    if (d.auto && d.far < 6) {
      draw(); const o = hitObject(a); if (o && o !== state.ball) edit(o.id);
    } else if (s.type === 'pen' || Math.hypot(b[0] - a[0], b[1] - a[1]) > u) { state.shapes.push(s); commit(d.before); }
    else draw();
  }
}
function cancel() {
  if (drag?.mode === 'laser') laser = [];
  if (drag) state = JSON.parse(drag.before);
  activeId = drag = draft = null; draw();
}
canvas.addEventListener('pointerup', finish);
canvas.addEventListener('pointercancel', e => { if (e.pointerId === activeId) cancel(); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
// يمنع سفاري على الآيباد من تمرير الصفحة أو تفعيل Scribble أثناء الرسم
for (const t of ['touchstart', 'touchmove']) canvas.addEventListener(t, e => e.preventDefault(), { passive: false });

/* ---------- الأدوات ---------- */
function setTool(t) {
  tool = t;
  document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
  canvas.style.cursor = t === 'move' ? 'grab' : 'crosshair';
}
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));
function setColor(c) {
  color = c; $('#color').value = c; $('#chip').style.background = c;
  document.querySelectorAll('#swatches button').forEach(b => b.classList.toggle('active', b.dataset.c === c));
}
const showPalette = open => { $('#palette').hidden = !open; $('#colorBtn').setAttribute('aria-expanded', open); };
$('#colorBtn').onclick = () => showPalette($('#palette').hidden);
document.addEventListener('pointerdown', e => { if (!e.target.closest('#palette,#colorBtn,#pitch')) showPalette(false); });
// يمنع تكبير الصفحة بالأصابع على الآيباد
document.addEventListener('gesturestart', e => e.preventDefault());
function focusMode(on) { document.body.classList.toggle('focus', on); $('#unfocus').hidden = !on; $('#panel').classList.remove('open'); }
$('#focus').onclick = () => focusMode(true);
$('#unfocus').onclick = () => focusMode(false);
COLORS.forEach(c => {
  const b = document.createElement('button'); b.dataset.c = c; b.style.background = c; b.title = 'لون الرسم';
  b.onclick = () => { setColor(c); showPalette(false); }; $('#swatches').append(b);
});
$('#color').oninput = e => setColor(e.target.value);
$('#width').onchange = e => width = +e.target.value;

/* ---------- اللاعبين ---------- */
function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }

function addPlayer(team, name) {
  const mine = state.players.filter(p => p.team === team);
  let num = 1; while (mine.some(p => p.num === String(num))) num++;
  const k = mine.length, half = state.view === 'half';
  const col = k % 10, row = Math.floor(k / 10) % 5;
  const dx = (6 + col * 4.5) * L / 105, dy = (5 + row * 5) * W / 68;
  const x = half ? L / 2 + dx : (team ? L - dx : dx);
  const y = team ? dy : W - dy;
  mutate(() => state.players.push({ id: uid(), team, name, num: String(num), x, y }));
  renderPanel();
}

function renderBar() {
  document.querySelectorAll('[data-size]').forEach(b => b.classList.toggle('active', +b.dataset.size === state.size));
  $('#forms').replaceChildren(...state.teams.map((t, i) => {
    const s = el('select', { ariaLabel: 'تشكيلة ' + (t.name || '') }, el('option', { value: '', textContent: 'التشكيلة…' }),
      ...FORMATIONS[state.size].map(f => el('option', { value: f, textContent: f })));
    s.value = t.formation || '';
    s.onchange = () => { const f = s.value; if (!f) return; mutate(() => applyFormation(state, i, f)); renderPanel(); toast('تم ترتيب التشكيلة \u2066' + f + '\u2069'); };
    const dot = el('span', { textContent: '●' }); dot.style.color = t.color;
    return el('label', { title: t.name || '' }, dot, s);
  }));
}
function renderPanel() {
  renderBar();
  $('#view').value = state.view; $('#orient').value = state.orient;
  $('#teams').replaceChildren(...state.teams.map((t, i) => {
    const title = el('input', { value: t.name || '', maxLength: 30, ariaLabel: 'اسم الفريق' });
    title.onchange = () => mutate(() => state.teams[i].name = title.value);
    const col = el('input', { type: 'color', value: t.color, title: 'لون الفريق' });
    col.oninput = () => { state.teams[i].color = col.value; draw(); };
    let colBefore = null;
    col.onfocus = col.onclick = () => colBefore ??= JSON.stringify(state);
    col.onchange = () => { if (colBefore) commit(colBefore); else changed(); colBefore = null; renderPanel(); };

    const name = el('input', { placeholder: 'اسم لاعب جديد', maxLength: 24 });
    const add = () => { addPlayer(i, name.value.trim()); $('#teams').children[i].querySelector('.new').focus(); };
    name.className = 'new'; name.onkeydown = e => { if (e.key === 'Enter') add(); };

    const list = el('ul', {}, ...state.players.filter(p => p.team === i).map(p => {
      const open = el('button', { className: 'name', textContent: `${p.num} — ${p.name || 'بدون اسم'}`, onclick: () => edit(p.id) });
      const del = el('button', { textContent: '✕', className: 'danger', ariaLabel: 'حذف اللاعب', onclick: () => remove(p.id) });
      return el('li', {}, open, del);
    }));
    const dot = el('span', { textContent: '●' }); dot.style.cssText = `color:${t.color};font-size:22px;align-self:center`;
    const none = el('button', { textContent: 'حذف كل لاعبي الفريق', onclick: () => {
      if (confirm('حذف كل لاعبي هذا الفريق؟')) { mutate(() => state.players = state.players.filter(p => p.team !== i)); renderPanel(); }
    } });
    return el('div', { className: 'team' },
      el('div', { className: 'row' }, dot, title, col),
      el('div', { className: 'row' }, name, el('button', { textContent: '+ إضافة', onclick: add })),
      list, el('div', { className: 'row' }, none));
  }));
  renderPlans();
}

function remove(id) { mutate(() => state.players = state.players.filter(p => p.id !== id)); renderPanel(); }
let editing = null;
function edit(id) {
  const p = state.players.find(q => q.id === id); if (!p) return;
  editing = id; $('#eName').value = p.name; $('#eNum').value = p.num;
  const d = $('#editor'); d.returnValue = ''; d.showModal();
}
$('#editor').addEventListener('close', () => {
  const v = $('#editor').returnValue;
  if (v === 'delete') remove(editing);
  else if (v === 'ok') {
    mutate(() => { const p = state.players.find(q => q.id === editing); if (p) { p.name = $('#eName').value.trim(); p.num = $('#eNum').value.trim(); } });
    renderPanel();
  }
});
// زر Enter داخل المحرر يعني حفظ
$('#editor').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); $('#editor').close('ok'); } });

/* ---------- الخطط المحفوظة ---------- */
const plans = () => { const l = load(PLANS, []); return Array.isArray(l) ? l.filter(p => p && valid(p.state)) : []; };
let currentName = '';
function savePlan() {
  const input = $('#planName');
  let name = input.value.trim() || currentName || (prompt('اسم الخطة:', 'خطة ' + (plans().length + 1)) || '').trim();
  if (!name) return;
  const list = plans(), i = list.findIndex(p => p.name === name);
  if (i >= 0 && name !== currentName && !confirm(`توجد خطة باسم "${name}"، هل تريد استبدالها؟`)) return;
  const item = { name, date: Date.now(), state: clone(state) };
  if (i >= 0) list[i] = item; else list.unshift(item);
  if (store(PLANS, list)) { currentName = input.value = name; renderPlans(); toast('تم حفظ الخطة: ' + name); }
}
function openState(s) { mutate(() => state = clone(s)); resize(); renderPanel(); }
function renderPlans() {
  const list = plans();
  $('#plans').replaceChildren(...(list.length ? list.map(p => el('li', {},
    el('button', { className: 'name', textContent: '📂 ' + p.name, onclick: () => {
      openState(p.state); currentName = $('#planName').value = p.name; $('#panel').classList.remove('open'); toast('تم فتح: ' + p.name);
    } }),
    el('button', { textContent: '✕', className: 'danger', ariaLabel: 'حذف الخطة', onclick: () => {
      if (!confirm(`حذف الخطة "${p.name}"؟`)) return;
      store(PLANS, plans().filter(q => q.name !== p.name)); renderPlans();
    } }))) : [el('li', { className: 'empty', textContent: 'لا توجد خطط محفوظة بعد' })]));
}

/* ---------- الملفات والتصدير ---------- */
async function deliver(blob, filename) {
  const file = new File([blob], filename, { type: blob.type });
  // على الآيباد والموبايل: نافذة المشاركة تسمح بالحفظ في الصور
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = el('a', { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const safeName = () => ($('#planName').value.trim() || 'tactic').replace(/[\\/:*?"<>|]+/g, '-');
$('#export').onclick = () => {
  const out = document.createElement('canvas');
  const long = 3200, k = long / box.w;       // دقة عالية: الضلع الطويل 3200 بكسل
  out.width = Math.round((rot ? box.h : box.w) * k); out.height = Math.round((rot ? box.w : box.h) * k);
  render(out.getContext('2d'), k, k / scale);
  out.toBlob(b => b ? deliver(b, safeName() + '.png') : toast('تعذر تصدير الصورة'), 'image/png');
};
$('#backup').onclick = () => deliver(new Blob([JSON.stringify(state)], { type: 'application/json' }), safeName() + '.json');
$('#restore').onclick = () => $('#file').click();
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const s = JSON.parse(await f.text()); if (!valid(s)) throw 0;
    openState(s); currentName = $('#planName').value = ''; toast('تم فتح الملف');
  } catch { toast('الملف غير صالح'); }
};

/* ---------- أزرار عامة ---------- */
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }
$('#undo').onclick = () => step(undoStack, redoStack);
$('#redo').onclick = () => step(redoStack, undoStack);
$('#save').onclick = $('#save2').onclick = savePlan;
$('#menu').onclick = () => $('#panel').classList.toggle('open');
$('#close').onclick = () => $('#panel').classList.remove('open');
$('#view').onchange = e => {
  mutate(() => { state.view = e.target.value; setupKeepingNames(); });
  resize(); renderPanel(); toast('تم تغيير الملعب (يمكنك التراجع)');
};
// تبديل كامل/نصف يعيد ترتيب اللاعبين ويحافظ على أسمائهم
function setupKeepingNames() {
  const { L, W, def } = PITCH[state.size];
  state.teams.forEach((t, i) => { if (state.players.some(p => p.team === i)) applyFormation(state, i, t.formation || def[i]); });
  state.shapes = []; state.ball = { x: state.view === 'half' ? L * .75 : L / 2, y: W / 2 };
}
document.querySelectorAll('[data-size]').forEach(b => b.onclick = () => {
  const size = +b.dataset.size;
  if (size === state.size || activeId !== null) return;
  mutate(() => switchSize(state, size)); resize(); renderPanel(); toast(`ساحة ${size} لاعبين`);
});
$('#orient').onchange = e => { mutate(() => state.orient = e.target.value); resize(); };
$('#clearDraw').onclick = () => { if (state.shapes.length) { mutate(() => state.shapes = []); toast('تم مسح الرسومات'); } };
$('#reset').onclick = () => {
  if (!confirm('مسح الملعب (اللاعبين والرسومات) والبدء من جديد؟')) return;
  mutate(() => { const { size, view, orient, stash } = state; const f = fresh(size); state = { ...f, view, orient, stash, players: [], shapes: [] }; state.teams.forEach(t => delete t.formation); if (view === 'half') state.ball.x = PITCH[size].L * .75; });
  currentName = $('#planName').value = ''; renderPanel(); toast('ملعب فارغ، أضف اللاعبين أو اختر تشكيلة');
};
addEventListener('keydown', e => {
  if (e.target.matches('input,select') || $('#editor').open || !(e.ctrlKey || e.metaKey)) return;
  if (e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? step(redoStack, undoStack) : step(undoStack, redoStack); }
  else if (e.code === 'KeyY') { e.preventDefault(); step(redoStack, undoStack); }
});

new ResizeObserver(resize).observe($('#stage'));
setColor(color); setTool('move'); buttons(); renderPanel(); resize();

/* ---------- العمل بدون إنترنت ---------- */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    try { if (!localStorage.getItem('tb.offline')) { localStorage.setItem('tb.offline', '1'); toast('الموقع جاهز للعمل بدون إنترنت ✓'); } } catch {}
  }).catch(() => {});
}
