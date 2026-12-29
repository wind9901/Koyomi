// 畫面用的顏色與繪圖
const hex2 = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16))
const rgb = (a, o = 1) => `rgba(${a.map(Math.round)},${o})`
const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const SKY_KEYS = [
  [-18, "#0b1026", "#121b3a", "#1c284c"], [-10, "#13204c", "#263c78", "#4a5a94"], [-5, "#22438a", "#5f79b4", "#d08a80"],
  [-0.5, "#3f6fb2", "#9db0c8", "#f2874a"], [6, "#4b90d2", "#a9cbe0", "#f7cb8c"], [15, "#3b8cd6", "#8ac2ea", "#d3e7ee"], [60, "#2a7ccf", "#6cb0e7", "#c3e0f1"],
].map(([a, ...c]) => [a, ...c.map(hex2)])
function skyColors(alt) {
  if (alt <= SKY_KEYS[0][0]) return SKY_KEYS[0].slice(1)
  for (let i = 1; i < SKY_KEYS.length; i++) {
    const p = SKY_KEYS[i - 1], q = SKY_KEYS[i]
    if (alt <= q[0]) { const k = (alt - p[0]) / (q[0] - p[0]); return [1, 2, 3].map(j => lerp3(p[j], q[j], k)) }
  }
  return SKY_KEYS.at(-1).slice(1)
}
// 時間軸色帶
const RAMP = [[-18, "#18213f"], [-7, "#253a72"], [-5, "#3d6fc4"], [-3, "#8a6ca8"], [-0.5, "#e0673f"], [3, "#f2963f"], [6, "#f6c26b"], [11, "#dce3dd"], [30, "#c3dff0"]].map(([a, c]) => [a, hex2(c)])
function rampColor(alt) {
  if (alt <= RAMP[0][0]) return RAMP[0][1]
  for (let i = 1; i < RAMP.length; i++) if (alt <= RAMP[i][0]) return lerp3(RAMP[i - 1][1], RAMP[i][1], (alt - RAMP[i - 1][0]) / (RAMP[i][0] - RAMP[i - 1][0]))
  return RAMP.at(-1)[1]
}
const SUNC = "#ffd166", MOONC = "#e9ecf5", COREC = "#7fe0d6", FACE = '"Barlow Semi Condensed","PingFang TC","Noto Sans TC",sans-serif'

function fit(cv) {
  const r = Math.min(3, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r) }
  const g = cv.getContext("2d"); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h)
  return { g, w, h }
}
// CSS 變數 → canvas 能用的實際顏色
function cssColor(name) { const p = cssColor.el ||= document.body.appendChild(Object.assign(document.createElement("i"), { hidden: true })); p.style.color = `var(${name})`; return getComputedStyle(p).color }
function label(g, s, x, y, color, size = 13, align = "center", weight = 600) {
  g.font = `${weight} ${size}px ${FACE}`; g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(s, x, y)
}
// 月相：angle 0 新月、90 上弦、180 滿月
function drawMoon(g, x, y, r, angle, tilt = 0, dark = "rgba(20,26,48,.75)", lit = MOONC) {
  g.save(); g.translate(x, y); g.rotate(tilt)
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = dark; g.fill()
  const wax = angle < 180, k = Math.cos(angle * D2R)
  g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, !wax)
  g.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, wax ? k > 0 : k < 0)
  g.fillStyle = lit; g.fill(); g.restore()
}
const moonSVG = (angle, size, flip) => {
  const r = 48, k = Math.cos(angle * D2R), wax = angle < 180, s1 = wax ? 1 : 0, s2 = wax ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0)
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"${flip ? ' style="transform:rotate(180deg)"' : ""}><circle cx="50" cy="50" r="${r}" fill="var(--mdark)"/><path d="M50 2A${r} ${r} 0 0 ${s1} 50 98A${(Math.abs(k) * r).toFixed(2)} ${r} 0 0 ${s2} 50 2" fill="var(--mlit)"/></svg>`
}

const RIDGE = Array.from({ length: 181 }, (_, i) => { const a = i * 2 * D2R; return 2.2 + 1.5 * Math.sin(a * 2 + 1) + 1.1 * Math.sin(a * 5 + 2.2) + 0.6 * Math.sin(a * 11) })
// 360 度天空全景：太陽、月亮、銀河在一天中的路徑與此刻位置
function drawSky(cv, S, info) {
  const { g, w, h } = fit(cv)
  if (!w) return
  const o = observer(S.place), now = S.t, sunG = bodyPos("Sun", now, o, false).alt, sun = bodyPos("Sun", now, o), moon = bodyPos("Moon", now, o), core = corePos(now, o)
  const south = S.place.lat < 0 ? 0 : 180, hy = h - 58, top = 14, X = az => mod(az - south + 180, 360) / 360 * w, Y = alt => hy - alt / 82 * (hy - top)
  const [c0, c1, c2] = skyColors(sunG), sky = g.createLinearGradient(0, 0, 0, hy)
  sky.addColorStop(0, rgb(c0)); sky.addColorStop(0.55, rgb(c1)); sky.addColorStop(1, rgb(c2)); g.fillStyle = sky; g.fillRect(0, 0, w, hy + 2)
  g.save(); g.beginPath(); g.rect(0, 0, w, hy); g.clip()
  const wrap = (x, f) => { f(x); if (x < 80) f(x + w); if (x > w - 80) f(x - w) }
  // 太陽附近的光暈
  const glow = clamp((sunG + 12) / 10, 0, 1) * clamp((40 - sunG) / 34, 0.25, 1)
  if (glow > 0) wrap(X(sun.az), x => { const y = Math.min(Y(sun.alt), hy + 8), q = g.createRadialGradient(x, y, 0, x, y, w * 0.34); q.addColorStop(0, `rgba(255,196,120,${0.75 * glow})`); q.addColorStop(1, "rgba(255,196,120,0)"); g.fillStyle = q; g.fillRect(0, 0, w, hy) })
  // 星星與銀河
  const night = clamp((-sunG - 7) / 9, 0, 1)
  if (night > 0) {
    const rot = skyMatrix(now, o)
    for (const m of milkyWay()) {
      const p = starPos(rot, m.v); if (p.alt < -8) continue
      const r = 11 + 15 * m.b
      wrap(X(p.az), x => { const y = Y(p.alt), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(206,214,245,${0.2 * m.b * night})`); q.addColorStop(1, "rgba(206,214,245,0)"); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2) })
    }
    for (const s of STARS) { const p = starPos(rot, s[4] ||= eqVec(s[1], s[2])); if (p.alt < 0) continue; g.globalAlpha = night * clamp(1.1 - s[3] * 0.18, 0.3, 1); g.beginPath(); g.arc(X(p.az), Y(p.alt), clamp(1.7 - s[3] * 0.3, 0.6, 2.2), 0, 7); g.fillStyle = "#fff"; g.fill() }
    g.globalAlpha = 1
  }
  // 路徑
  const path = (key, color, dash) => {
    g.beginPath(); g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = 2; let px = null
    for (const q of info.track) { const p = q[key]; if (p.alt < -4) { px = null; continue } const x = X(p.az), y = Y(p.alt); px == null || Math.abs(x - px) > w / 2 ? g.moveTo(x, y) : g.lineTo(x, y); px = x }
    g.stroke(); g.setLineDash([])
  }
  const day = sunG > -3
  path("core", night > 0.3 ? COREC : "rgba(255,255,255,.35)", [2, 5]); path("moon", day ? "rgba(255,255,255,.75)" : MOONC, [7, 5]); path("sun", day ? "#fff4c9" : SUNC, [])
  g.fillStyle = day ? "#fff4c9" : SUNC
  info.track.forEach((q, i) => { if (i % 12 === 0 && i < 96 && q.sun.alt > 3) { const x = X(q.sun.az), y = Y(q.sun.alt); g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); label(g, String(TZ.parts(q.t).h), x, y - 12, day ? "#fff" : SUNC, 13) } })
  g.restore()
  // 地平線
  const dayk = clamp((sunG + 8) / 20, 0, 1), far = lerp3([22, 29, 52], [92, 118, 138], dayk), near = lerp3([10, 13, 24], [40, 54, 62], dayk)
  g.beginPath(); g.moveTo(0, hy + 1); RIDGE.forEach((r, i) => g.lineTo(i / 180 * w, Y(r) + 1)); g.lineTo(w, hy + 1); g.fillStyle = rgb(far); g.fill()
  g.fillStyle = rgb(near); g.fillRect(0, hy, w, h - hy)
  // 目標
  if (S.target) {
    const x = X(bearing(S.place, S.target)), a = targetAngle(S.place, S.target), y = Math.min(Y(Math.max(a, 1.2)), hy - 6)
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 5, hy + 1); g.lineTo(x - 5, hy + 1); g.fill()
    g.strokeStyle = "rgba(255,255,255,.4)"; g.setLineDash([3, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(x, top); g.lineTo(x, y); g.stroke(); g.setLineDash([])
    label(g, "目標", clamp(x, 18, w - 18), top + 2, "#fff")
  }
  // 此刻的天體
  g.save(); g.beginPath(); g.rect(0, 0, w, hy); g.clip()
  if (core.alt > 0 && night > 0.2) { const x = X(core.az), y = Y(core.alt); g.strokeStyle = COREC; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8, 0, 7); g.stroke(); label(g, "銀心", x, y - 17, COREC) }
  if (moon.alt > -2) drawMoon(g, X(moon.az), Y(moon.alt), 9, moonPhase(now).angle, S.place.lat < 0 ? Math.PI : 0)
  if (sun.alt > -2) { const x = X(sun.az), y = Y(sun.alt); g.beginPath(); g.arc(x, y, 11, 0, 7); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.arc(x, y, 8.5, 0, 7); g.fillStyle = "#ffb545"; g.fill() }
  g.restore()
  // 升落時刻與方位
  const used = []
  const tag = (az, s, color) => {
    let x = clamp(X(az), 27, w - 27), y = hy + 14
    if (used.some(u => u.y === y && Math.abs(u.x - x) < 54)) y += 16
    used.push({ x, y }); g.fillStyle = color; g.fillRect(X(az) - 1, hy - 3, 2, 7); label(g, s, x, y, color)
  }
  for (const [b, c] of [["sun", SUNC], ["moon", MOONC]]) for (const [k, s] of [["rise", "↑"], ["set", "↓"]]) {
    const e = info[b][k]; if (e) tag(bodyPos(b === "sun" ? "Sun" : "Moon", e, o).az, s + hm(e), c)
  }
  for (let a = 0; a < 360; a += 45) if (mod(a - south, 360) !== 180) label(g, DIRS[a / 22.5], X(a), h - 11, "rgba(255,255,255,.8)", 13, "center", a % 90 ? 400 : 700)
}

// 一天的光線色帶 + 月亮、銀心在地平線上的時段
function drawTimeline(cv, info) {
  const { g, w, h } = fit(cv), n = info.track.length - 1, bar = h - 26
  if (!w) return
  const at = (i, k) => { const j = Math.floor(i), f = i - j, a = info.track[j][k].alt, b = info.track[Math.min(n, j + 1)][k].alt; return a + (b - a) * f }
  for (let x = 0; x < w; x++) { g.fillStyle = rgb(rampColor(at((x + .5) / w * n, "sun"))); g.fillRect(x, 0, 1.4, bar) }
  const css = getComputedStyle(cv), line = (k, min, y, c) => { g.fillStyle = c; for (let x = 0; x < w; x++) if (at((x + .5) / w * n, k) > min) g.fillRect(x, y, 1.4, 3) }
  line("moon", 0, bar + 3, cssColor("--moon")); line("core", 0, bar + 8, cssColor("--mw"))
  for (let q = 3; q < 24; q += 3) label(g, p2(q), q / 24 * w, h - 6, css.color, 13, "center", 500)
}
