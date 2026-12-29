// AR：把太陽、月亮、銀河的路徑疊在相機畫面上；沒有相機或感測器時改用可拖動的模擬天空
const vecAA = (az, alt) => { const c = Math.cos(alt * D2R); return [Math.sin(az * D2R) * c, Math.cos(az * D2R) * c, Math.sin(alt * D2R)] }   // 東、北、上
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
function camBasis(az, alt, roll) {
  const f = vecAA(az, alt), r0 = [Math.cos(az * D2R), -Math.sin(az * D2R), 0], u0 = cross(r0, f), c = Math.cos(roll * D2R), s = Math.sin(roll * D2R)
  return { f, r: r0.map((v, i) => v * c + u0[i] * s), u: u0.map((v, i) => v * c - r0[i] * s) }
}
function project(v, b, F) { const z = dot(v, b.f); return z < 0.05 ? null : { x: dot(v, b.r) / z * F, y: dot(v, b.u) / z * F } }
const projAA = (p, b, F) => project(vecAA(p.az, p.alt), b, F)
// 裝置角度 → 手機後鏡頭的方向（W3C：R = Rz(α)Rx(β)Ry(γ)，裝置 → 地面座標）
function deviceBasis(alpha, beta, gamma, screenDeg, yaw) {
  const a = (alpha - yaw) * D2R, b = beta * D2R, c = gamma * D2R, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sc = Math.sin(c), cc = Math.cos(c)
  const x = [ca * cc - sa * sb * sc, sa * cc + ca * sb * sc, -cb * sc], y = [-sa * cb, ca * cb, sb], z = [ca * sc + sa * sb * cc, sa * sc - ca * sb * cc, cb * cc]
  const t = screenDeg * D2R, ct = Math.cos(t), st = Math.sin(t)
  return { r: x.map((v, i) => v * ct - y[i] * st), u: y.map((v, i) => v * ct + x[i] * st), f: z.map(v => -v) }
}
const azOf = v => mod(Math.atan2(v[0], v[1]) * R2D, 360), altOf = v => Math.asin(clamp(v[2], -1, 1)) * R2D

const AR = {
  on: false, dirty: true, sensor: null, stream: null, yaw: 0, heading: false, view: { az: 180, alt: 15 }, basis: null, got: false,
  init() {
    const cv = $("#arCv"); let p = null; const pts = new Map()
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); p = { x: e.clientX, y: e.clientY } }
    cv.onpointermove = e => {
      if (!pts.has(e.pointerId) || !p) return
      const k = S.arFov / Math.max(cv.clientWidth, cv.clientHeight), dx = (e.clientX - p.x) * k, dy = (e.clientY - p.y) * k; p = { x: e.clientX, y: e.clientY }
      if (this.got) S.arOff = wrap180(S.arOff - dx); else { this.view.az = mod(this.view.az - dx / Math.max(.3, Math.cos(this.view.alt * D2R)), 360); this.view.alt = clamp(this.view.alt + dy, -30, 88) }
      this.dirty = true
    }
    cv.onpointerup = cv.onpointercancel = e => { pts.delete(e.pointerId); p = null; save() }
    cv.onkeydown = e => { const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key]; if (d) { e.preventDefault(); this.view.az = mod(this.view.az + d[0], 360); this.view.alt = clamp(this.view.alt + d[1], -30, 88); this.dirty = true } }
    $("#arGo").onclick = () => this.enable(); $("#arFov").value = S.arFov; $("#arFov").oninput = e => { S.arFov = +e.target.value; save(); this.dirty = true }
    $("#arGuide").innerHTML = GUIDES.map(g => `<option value="${g[0]}">${g[1]}</option>`).join(""); $("#arGuide").value = S.guide || ""; $("#arGuide").onchange = e => { S.guide = e.target.value; save(); this.dirty = true }
    $("#arTl").oninput = e => { setTime(dayInfo(S.t, S.place).t0 + e.target.value * MIN) }
    $$("#arAim button").forEach(b => b.onclick = () => this.aim(b.dataset.v))
    this.onOri = e => this.orient(e)
  },
  start() { this.on = true; this.dirty = true; if (this.want) this.enable(); const loop = () => { if (!this.on) return; if (this.dirty) { this.dirty = false; this.draw() } requestAnimationFrame(loop) }; requestAnimationFrame(loop) },
  stop() { this.on = false; this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; $("#arVid").srcObject = null; for (const n of ["deviceorientation", "deviceorientationabsolute"]) removeEventListener(n, this.onOri); this.got = false; $("#arGo").hidden = false },
  async enable() {
    const say = s => $("#arMsg").textContent = s; let motion = false
    try { const D = window.DeviceOrientationEvent; if (D) { motion = !D.requestPermission || await D.requestPermission() === "granted" } } catch (e) {}
    if (motion) for (const n of ["deviceorientation", "deviceorientationabsolute"]) addEventListener(n, this.onOri)
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 } }, audio: false })
      if (!this.on) { this.stream.getTracks().forEach(t => t.stop()); return }
      const v = $("#arVid"); v.srcObject = this.stream; await v.play(); this.want = true; $("#arGo").hidden = true
    } catch (e) { this.stream = null; say("這裡無法使用相機，改用模擬天空。拖動畫面可以環顧四周。"); this.dirty = true; if (!motion) return }
    say("先把手機平放、頂端朝向要拍的方向 2 秒，再舉起來。左右拖動可微調方位。")
    setTimeout(() => { if (this.on && !this.got) say("收不到方向感測器，拖動畫面可以環顧四周。") }, 2500); this.dirty = true
  },
  orient(e) {
    if (e.beta == null || (e.type === "deviceorientation" && this.abs)) return
    if (e.type === "deviceorientationabsolute") this.abs = true
    const scr = screen.orientation?.angle ?? window.orientation ?? 0, dec = declination(S.place.lat, S.place.lon), first = !this.got
    if (this.abs) this.yaw = dec
    else if (e.webkitCompassHeading != null && (first || (Math.abs(e.beta) < 45 && Math.abs(e.gamma) < 40 && e.webkitCompassAccuracy >= 0))) {
      // iOS 的 α 起點任意：手機平放時用羅盤對齊，舉起後靠陀螺儀維持
      const top = deviceBasis(e.alpha, e.beta, e.gamma, 0, 0).u, want = wrap180(e.webkitCompassHeading + dec - azOf(top)); this.yaw = first ? want : this.yaw + wrap180(want - this.yaw) * .12
    }
    this.got = true; this.raw = [e.alpha, e.beta, e.gamma, scr]; this.dirty = true
  },
  aim(k) {
    const o = observer(S.place), p = k === "target" ? S.target && { az: bearing(S.place, S.target), alt: targetAngle(S.place, S.target) } : posOf(k, S.t, o); if (!p) { toast("還沒設定目標"); return }
    if (this.got) { S.arOff = 0; const b = this.current(); S.arOff = wrap180(p.az - azOf(b.f)); save(); toast("已把畫面中央校正到這個方位") } else { this.view = { az: p.az, alt: clamp(p.alt, -20, 85) }; if (p.alt < 0) toast("此刻在地平線下") } this.dirty = true
  },
  current() { return this.got ? deviceBasis(this.raw[0], this.raw[1], this.raw[2], this.raw[3], this.yaw + S.arOff) : camBasis(this.view.az, this.view.alt, 0) },
  draw() {
    const cv = $("#arCv"), { g, w, h } = fit(cv); if (!w) return
    const info = dayInfo(S.t, S.place), o = observer(S.place), b = this.current(), F = Math.max(w, h) / 2 / Math.tan(S.arFov / 2 * D2R), P = p => { const q = projAA(p, b, F); return q && { x: w / 2 + q.x, y: h / 2 - q.y } }, inside = p => p && p.x > -40 && p.x < w + 40 && p.y > -40 && p.y < h + 40
    const sunG = bodyPos("Sun", S.t, o, false).alt, rot = skyMatrix(S.t, o), live = !!this.stream
    const line = (pts, c, lw, dash = []) => { g.beginPath(); let pen = false; for (const q of pts) { const p = q && P(q); if (!p || Math.abs(p.x) > w * 4 || Math.abs(p.y) > h * 4) { pen = false; continue } pen ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); pen = true } g.setLineDash(dash); if (live) { g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = lw + 2; g.stroke() } g.strokeStyle = c; g.lineWidth = lw; g.stroke(); g.setLineDash([]) }
    const ring = alt => Array.from({ length: 121 }, (_, i) => ({ az: i * 3, alt }))
    if (!live) {
      const [c0, c1, c2] = skyColors(sunG), H = alt => { const f = altOf(b.f); return h / 2 - Math.tan((alt - f) * D2R) * F }
      const y0 = H(clamp(0, altOf(b.f) - 80, altOf(b.f) + 80)), yt = y0 - F * 1.1, q = g.createLinearGradient(0, yt, 0, Math.max(yt + 1, y0)); q.addColorStop(0, rgb(c0)); q.addColorStop(.6, rgb(c1)); q.addColorStop(1, rgb(c2)); g.fillStyle = q; g.fillRect(0, 0, w, h)
    }
    const dark = clamp((-sunG - 6) / 10, 0, 1)
    if (dark || live) { const k = live ? .5 : dark; for (const s of STARS) { const a = starPos(rot, s[4] ||= eqVec(s[1], s[2])), p = a.alt > 0 && P(a); if (inside(p)) { g.globalAlpha = k * clamp(1.1 - s[3] * .16, .35, 1); g.beginPath(); g.arc(p.x, p.y, clamp(2.6 - s[3] * .5, 1, 3.6), 0, 7); g.fillStyle = "#fff"; g.fill(); if (s[3] < .6) label(g, s[0], p.x + 8, p.y, "#fff", 13, "left", 500) } } g.globalAlpha = 1 }
    const mw = milkyWay().map(m => ({ ...starPos(rot, m.v), b: m.b })); for (const m of mw) { const p = m.alt > -3 && P(m); if (!p) continue; const r = F * .11 * (.5 + m.b); if (p.x < -r || p.x > w + r || p.y < -r || p.y > h + r) continue; const q = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); q.addColorStop(0, `rgba(210,220,255,${(live ? .22 : .2 * dark) * m.b})`); q.addColorStop(1, "rgba(210,220,255,0)"); g.fillStyle = q; g.fillRect(p.x - r, p.y - r, r * 2, r * 2) }
    const up = a => a.map(q => q.alt > -1 ? q : null)
    if (live || dark > .2) line(up(mw), COREC, 1.5, [2, 6])
    line(up(Array.from({ length: 97 }, (_, i) => starPos(rot, eqVec(i / 4, 0)))), "rgba(255,255,255,.55)", 1, [1, 6])
    line(up(info.track.map(x => x.moon)), MOONC, 2.5, [8, 6]); line(up(info.track.map(x => x.sun)), SUNC, 3)
    info.track.forEach((q, i) => { if (i % 4 || i > 95) return; for (const [k, c] of [["sun", SUNC], ["moon", MOONC]]) { const p = q[k].alt > 0 && P(q[k]); if (inside(p)) { g.beginPath(); g.arc(p.x, p.y, 4, 0, 7); g.fillStyle = c; g.fill(); label(g, p2(TZ.parts(q.t).h) + "時", p.x, p.y - 14, c) } } })
    if (!live) { g.beginPath(); const hz = []; for (let x = -10; x <= w + 10; x += 8) { const d = [0, 1, 2].map(i => b.f[i] * F + b.r[i] * (x - w / 2)), az = azOf(d); const p = P({ az, alt: RIDGE[Math.round(az / 2) % 181] * .5 }); if (p) hz.push(p) } if (hz.length > 2 && hz.some(p => p.y < h)) { g.moveTo(hz[0].x, h + 5); hz.forEach(p => g.lineTo(p.x, Math.min(p.y, h + 5))); g.lineTo(hz.at(-1).x, h + 5); g.fillStyle = rgb(lerp3([10, 13, 24], [52, 68, 78], clamp((sunG + 8) / 20, 0, 1))); g.fill() } else if (altOf(b.f) < -S.arFov / 2) { g.fillStyle = "#1a2028"; g.fillRect(0, 0, w, h) } }
    line(ring(0), "rgba(255,255,255,.9)", 1.5); for (let a = 0; a < 360; a += 15) { const p = P({ az: a, alt: -1.6 }); if (inside(p)) label(g, a % 45 ? a + "°" : DIRS[a / 22.5], p.x, p.y + 4, "#fff", a % 45 ? 13 : 16) }
    const pol = starPos(rot, eqVec(2.53, 89.26)), pp = pol.alt > 0 && P(pol); if (inside(pp)) { g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.arc(pp.x, pp.y, 7, 0, 7); g.stroke(); label(g, "北極星", pp.x, pp.y - 17, "#fff") }
    const c = corePos(S.t, o), cp = c.alt > 0 && P(c); if (inside(cp) && (live || dark > .2)) { g.strokeStyle = COREC; g.lineWidth = 2.5; g.beginPath(); g.arc(cp.x, cp.y, 14, 0, 7); g.stroke(); label(g, "銀河核心", cp.x, cp.y - 25, COREC, 14) }
    const m = bodyPos("Moon", S.t, o), mp = m.alt > -1 && P(m); if (inside(mp)) { drawMoon(g, mp.x, mp.y, 13, moonPhase(S.t).angle, S.place.lat < 0 ? Math.PI : 0); label(g, "月亮", mp.x, mp.y + 25, MOONC, 14) }
    const s = bodyPos("Sun", S.t, o), sp = s.alt > -1 && P(s); if (inside(sp)) { g.beginPath(); g.arc(sp.x, sp.y, 15, 0, 7); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.arc(sp.x, sp.y, 12, 0, 7); g.fillStyle = "#ffb545"; g.fill(); label(g, "太陽", sp.x, sp.y + 27, "#fff", 14) }
    if (S.target) { const t = { az: bearing(S.place, S.target), alt: targetAngle(S.place, S.target) }, p = P(t); if (inside(p)) { g.strokeStyle = "#ff6a45"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(p.x - 9, p.y - 9); g.lineTo(p.x, p.y); g.lineTo(p.x + 9, p.y - 9); g.stroke(); label(g, S.target.name, p.x, p.y - 20, "#fff", 14) } }
    // 相機取景框（跟手機同方向）
    const L = cur(), port = h > w, fw = (port ? L.h : L.w) / L.f * F, fh = (port ? L.w : L.h) / L.f * F; g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 1.5
    if (fw < w * 1.5) { g.strokeRect(w / 2 - fw / 2, h / 2 - fh / 2, fw, fh); if (fw > 50) label(g, S.focal + "mm", w / 2, Math.max(h / 2 - fh / 2 + 14, 14), "#fff") }
    if (S.guide) {   // 構圖線畫在取景框內；框比畫面大時改用整個畫面
      const gw = Math.min(fw, w), gh = gw === fw ? Math.min(fh, h) : h, path = new Path2D(guidePaths(S.guide, gw, gh).join("")); g.save(); g.translate(w / 2 - gw / 2, h / 2 - gh / 2)
      g.strokeStyle = "rgba(0,0,0,.4)"; g.lineWidth = 3.5; g.stroke(path); g.strokeStyle = "#ffe08a"; g.lineWidth = 1.5; g.stroke(path); g.restore()
    }
    g.beginPath(); g.moveTo(w / 2 - 7, h / 2); g.lineTo(w / 2 + 7, h / 2); g.moveTo(w / 2, h / 2 - 7); g.lineTo(w / 2, h / 2 + 7); g.stroke()
    $("#arPos").textContent = `${dir16(azOf(b.f))} ${Math.round(azOf(b.f))}°　仰角 ${deg(altOf(b.f))}`; $("#arTime").textContent = hm(S.t)
    const tl = $("#arTl"); tl.max = Math.round((info.t1 - info.t0) / MIN) - 1; if (document.activeElement !== tl) tl.value = Math.round((S.t - info.t0) / MIN)
  },
}
