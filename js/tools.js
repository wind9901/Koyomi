// 計算工具。轉盤元件 + 九個計算器
const near = (list, v) => list.reduce((b, x, i) => Math.abs(x - v) < Math.abs(list[b] - v) ? i : b, 0)

// 可滑動的刻度轉盤（像鏡頭上的環）
function dial(host, name, items, idx, fn) {
  const W = 66
  host.innerHTML = `<span class="dl">${name}</span><div class="dial" role="slider" tabindex="0" aria-label="${name}" aria-valuemin="0" aria-valuemax="${items.length - 1}"><div>${items.map(s => `<b>${s}</b>`).join("")}</div></div>`
  const el = host.querySelector(".dial"), bs = [...el.querySelectorAll("b")]
  let i = clamp(idx, 0, items.length - 1), ready = false
  const mark = () => { bs.forEach((b, k) => b.classList.toggle("on", k === i)); el.setAttribute("aria-valuenow", i); el.setAttribute("aria-valuetext", items[i]) }
  const go = (k, smooth) => el.scrollTo({ left: clamp(k, 0, items.length - 1) * W, behavior: smooth ? "smooth" : "instant" })
  el.addEventListener("scroll", () => { if (!ready || !el.clientWidth) return; const k = clamp(Math.round(el.scrollLeft / W), 0, items.length - 1); if (k !== i) { i = k; mark(); fn(i) } }, { passive: true })
  el.onkeydown = e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]; if (d) { e.preventDefault(); go(i + d) } }
  el.onclick = e => { const k = bs.indexOf(e.target); if (k >= 0) go(k, true) }
  mark(); requestAnimationFrame(() => { go(i); requestAnimationFrame(() => ready = true) })
}
const X = (k, d) => (S.x[k] = { ...d, ...S.x[k] })          // 每個工具自己的設定
const apertures = () => APERTURES.filter(n => n >= cam().minN && n <= cam().maxN), focals = () => cam().f || FOCALS
const numField = (id, label, v, unit, step = "any", min = 0) => `<label class="nf"><span>${label}</span><input id="${id}" type="number" inputmode="decimal" step="${step}" min="${min}" value="${v}"><em>${unit}</em></label>`
const onNum = (id, f) => $("#" + id).oninput = e => { const v = e.target.valueAsNumber; if (isFinite(v) && v >= +e.target.min) { f(v); save() } }
const seg = (id, a, v) => `<div class="seg" id="${id}">${a.map(([k, n]) => `<button data-v="${k}" aria-pressed="${k === v}">${n}</button>`).join("")}</div>`
const onSeg = (id, f) => $$(`#${id} button`).forEach(b => b.onclick = () => { $$(`#${id} button`).forEach(x => x.setAttribute("aria-pressed", x === b)); f(b.dataset.v); save() })
const stats = a => `<p class="big3">${a.map(([v, l]) => `<span><b>${v}</b>${l}</span>`).join("")}</p>`
const camLine = () => { const c = cam(); return `<label class="camline"><span>相機</span><select id="tcam">${Object.entries(CAMS).map(([k, x]) => `<option value="${k}"${k === S.cam ? " selected" : ""}>${x.n}</option>`).join("")}</select></label>` }
const dFocal = up => dial($("#dF"), cam().fixed ? "焦段（裁切）" : "焦距", focals().map(f => f + "mm"), near(focals(), S.focal), i => { S.focal = focals()[i]; save(); up() })
const dAp = (id, up, get = () => S.N, set = v => S.N = v, name = "光圈") => dial($(id), name, apertures().map(n => "f/" + n), near(apertures(), get()), i => { set(apertures()[i]); save(); up() })
const dIso = (id, name, o, k, up) => dial($(id), name, ISOS, ISOS.indexOf(o[k]), i => { o[k] = ISOS[i]; save(); up() })
const shutterNote = t => { const c = cam(); return c.mech && t < c.mech * 0.95 ? `比 ${fmtTime(c.mech)} 快，${c.n} 要用電子快門。` : c.max && t > c.max * 1.02 ? `超過 ${c.n} 的 ${c.max} 秒上限，請分段拍攝再疊圖，或減少 ND。` : t > 1 / S.focal && t < 0.45 ? "手持容易晃動，注意防手震。" : t >= 0.45 ? "需要腳架。" : "" }

const TOOLS = [
  { id: "exp", n: "ND 與等效曝光", d: "加減光鏡或改設定後的快門", sum() { const o = this.o(); return fmtTime(this.t(o)) },
    o: () => X("exp", { n0: 8, t0: SHUTTERS.findIndex(s => s.label === "1/125"), i0: 100, n1: 8, i1: 100, nd: 10 }),
    t: o => eqShutter(SHUTTERS[o.t0].v, o.n0, o.i0, o.n1, o.i1, o.nd),
    render(el) {
      const o = this.o()
      el.innerHTML = `<div class="res" id="out"></div><button class="go" id="tgo">開始倒數</button><h3>目前測光</h3><div id="d1"></div><div id="d2"></div><div id="d3"></div><h3>改成</h3><div id="d4"></div><div id="d5"></div><div id="d6"></div>`
      const up = () => { const t = this.t(o); $("#out").innerHTML = `<strong>${fmtTime(t)}</strong><p>${o.nd ? `ND${(2 ** o.nd).toLocaleString("en-US")}（減 ${o.nd} 級）。` : "不加減光鏡。"}${shutterNote(t)}</p>`; $("#tgo").disabled = t < 1; $("#tgo").textContent = t < 1 ? "不到 1 秒，不用倒數" : `開始倒數 ${fmtTime(t)}`; $("#tgo").onclick = () => startTimer(t) }
      dAp("#d1", up, () => o.n0, v => o.n0 = v); dial($("#d2"), "快門", SHUTTERS.map(s => s.label), o.t0, i => { o.t0 = i; save(); up() }); dIso("#d3", "ISO", o, "i0", up)
      dial($("#d4"), "減光鏡", Array.from({ length: 21 }, (_, i) => i ? `${i} 級` : "無"), o.nd, i => { o.nd = i; save(); up() }); dAp("#d5", up, () => o.n1, v => o.n1 = v); dIso("#d6", "ISO", o, "i1", up); up()
    } },
  { id: "scene", n: "場景曝光表", d: "銀河、極光、夜景的起始設定", o: () => X("scene", { s: 0, iso: 6400 }), sum() { const o = this.o(); return fmtTime(expFromEV(SCENES[o.s][1], S.N, o.iso)) },
    render(el) {
      const o = this.o(); el.innerHTML = `<div class="res" id="out"></div><div id="d1"></div><div id="d2"></div><h3>場景</h3><ul class="pick" id="sc">${SCENES.map((s, i) => `<li><button data-i="${i}"><b>${s[0]}</b><span>EV ${s[1]}</span></button></li>`).join("")}</ul>`
      const up = () => { const [n, ev] = SCENES[o.s], t = expFromEV(ev, S.N, o.iso), L = cur(), m = npf(S.N, L.f, L.pitch, 0, 2) * 1; $("#out").innerHTML = `<strong>${fmtTime(t)}</strong><p>${n}，f/${S.N}、ISO ${o.iso}。${ev <= -6 && t > m ? `超過星點上限約 ${fmtTime(m)}，提高 ISO 或接受少量拖線。` : shutterNote(t)}</p>`; $$("#sc button").forEach((b, i) => b.setAttribute("aria-pressed", i === o.s)) }
      $("#sc").onclick = e => { const b = e.target.closest("button"); if (b) { o.s = +b.dataset.i; save(); up(); $("main").scrollTo({ top: 0, behavior: "smooth" }) } }; dAp("#d1", up); dIso("#d2", "ISO", o, "iso", up); up()
    } },
  { id: "dof", n: "景深", d: "清楚的範圍從哪到哪", o: () => X("dof", { s: 3 }), sum() { const L = cur(), r = dof(L.f, S.N, L.coc, this.o().s); return fmtDist(r.total) },
    render(el) {
      const o = this.o(); el.innerHTML = camLine() + `<div class="res" id="out"></div><canvas id="dcv" class="fig"></canvas><div id="dF"></div><div id="d1"></div><div id="d2"></div><p class="note" id="nt"></p>`
      const up = () => {
        const L = cur(), r = dof(L.f, S.N, L.coc, o.s)
        $("#out").innerHTML = `<strong>${fmtDist(r.total)}</strong>` + stats([[fmtDist(r.near), "近端"], [fmtDist(r.far), "遠端"], [fmtDist(r.H), "超焦距"]])
        $("#nt").textContent = `以 A4 大小觀看為準（模糊圈 ${L.coc.toFixed(3)} mm）${L.crop > 1 ? "，裁切後放大倍率較高，已計入" : ""}。60MP 放大到 100% 檢視時，實際銳利範圍更窄。`; drawDof($("#dcv"), r, o.s)
      }
      dFocal(up); dAp("#d1", up); dial($("#d2"), "對焦距離", DISTANCES.map(fmtDist), near(DISTANCES, o.s), i => { o.s = DISTANCES[i]; save(); up() }); up(); requestAnimationFrame(up)
    } },
  { id: "hyper", n: "超焦距表", d: "對在這裡，一半距離到無限遠都清楚", sum() { const L = cur(); return fmtDist(dof(L.f, S.N, L.coc, 5).H) },
    render(el) {
      const fs = cam().f || [14, 20, 24, 35, 50, 85], ns = [2, 2.8, 4, 5.6, 8, 11, 16].filter(n => n >= cam().minN)
      el.innerHTML = camLine() + `<div class="scroll"><table class="hyp"><thead><tr><th>光圈</th>${fs.map(f => `<th>${f}mm</th>`).join("")}</tr></thead><tbody>${ns.map(n => `<tr><th>f/${n}</th>${fs.map(f => { const L = lens(cam(), f); return `<td>${fmtDist(dof(L.f, n, L.coc, 5).H)}</td>` }).join("")}</tr>`).join("")}</tbody></table></div><p class="note">例：對焦在表上的距離，從它的一半到無限遠都在景深內。</p>`
    } },
  { id: "fov", n: "視角與畫面範圍", d: "站這裡能拍進多寬、月亮有多大", o: () => X("fov", { d: 10 }), sum() { const L = cur(); return deg(angle(L.w, L.f), 1) },
    render(el) {
      const o = this.o(); el.innerHTML = camLine() + `<div class="res" id="out"></div><canvas id="fcv" class="fig tall"></canvas><div id="dF"></div><div id="d1"></div><p class="note" id="nt"></p>`
      const up = () => {
        const L = cur(), w = L.w / L.f * o.d, h = L.h / L.f * o.d, md = moonDiameter(moonPhase(S.t).km), px = Math.round(2 * Math.tan(md / 2 * D2R) * L.f / (L.pitch / 1000))
        $("#out").innerHTML = `<strong>${fmtDist(w)} × ${fmtDist(h)}</strong>` + stats([[deg(angle(L.w, L.f), 1), "水平視角"], [deg(angle(L.h, L.f), 1), "垂直視角"], [deg(angle(Math.hypot(L.w, L.h), L.f), 1), "對角"]])
        $("#nt").textContent = `等效全片幅 ${Math.round(L.eq)}mm。這天的月亮直徑約 ${px} 像素，佔畫面高度 ${(md / angle(L.h, L.f) * 100).toFixed(1)}%。`; drawFov($("#fcv"), w, h)
      }
      dFocal(up); dial($("#d1"), "拍攝距離", DISTANCES.map(fmtDist), near(DISTANCES, o.d), i => { o.d = DISTANCES[i]; save(); up() }); up(); requestAnimationFrame(up)
    } },
  { id: "comp", n: "站位與焦距", d: "要多大，就站多遠或換多長", o: () => X("comp", { h: 1.7, fill: 70, d: 5, ori: "h" }), sum() { const o = this.o(), L = cur(); return fmtDist(o.h * L.f / ((o.ori === "h" ? L.h : L.w) * o.fill / 100)) },
    render(el) {
      const o = this.o(); el.innerHTML = camLine() + `<div class="res" id="out"></div>${seg("ori", [["h", "橫拍"], ["v", "直拍"]], o.ori)}<div id="dF"></div>${numField("c1", "被攝體高度", o.h, "m", "any", 0.01)}${numField("c2", "佔畫面高度", o.fill, "%", "any", 1)}${numField("c3", "只能站在", o.d, "m", "any", 0.1)}`
      const up = () => { const L = cur(), k = (o.ori === "h" ? L.h : L.w), dist = o.h * L.f / (k * o.fill / 100), full = o.ori === "h" ? cam().h : cam().w, f = full * o.fill / 100 * o.d / o.h; $("#out").innerHTML = `<strong>${fmtDist(dist)}</strong><p>用 ${S.focal}mm，站在這個距離剛好。</p>` + stats([[`${Math.round(f)}mm`, `站 ${fmtDist(o.d)} 時需要的焦距`], [`${Math.round(f * 36 / cam().w)}mm`, "等效全片幅"]]) }
      dFocal(up); onSeg("ori", v => { o.ori = v; up() }); onNum("c1", v => { o.h = v; up() }); onNum("c2", v => { o.fill = v; up() }); onNum("c3", v => { o.d = v; up() }); up()
    } },
  { id: "lapse", n: "縮時攝影", d: "張數、成片長度、記憶卡容量", o: () => X("lapse", { min: 60, int: 5, fps: 24, mb: cam().mb }), sum() { const o = this.o(); return `${(Math.floor(o.min * 60 / o.int + 1) / o.fps).toFixed(1)} 秒` },
    render(el) {
      const o = this.o(); el.innerHTML = `<div class="res" id="out"></div>${numField("l1", "拍攝時間", o.min, "分", "any", 0.1)}${numField("l2", "間隔", o.int, "秒", "any", 0.5)}${numField("l3", "影格率", o.fps, "fps", 1, 1)}${numField("l4", "每張大小", o.mb, "MB", "any", 0.1)}<h3>常用間隔</h3><ul class="pick" id="lp">${[["快速流動的雲", 2], ["日出日落", 4], ["人潮、車流", 1], ["緩慢的雲、光影", 8], ["星空（曝光 15 秒）", 17], ["植物、工地", 300]].map(([n, s]) => `<li><button data-s="${s}"><b>${n}</b><span>${s} 秒</span></button></li>`).join("")}</ul>`
      const up = () => { const n = Math.floor(o.min * 60 / o.int + 1), sec = n / o.fps; $("#out").innerHTML = `<strong>${sec < 60 ? sec.toFixed(1) + " 秒" : fmtTime(sec)}</strong><p>成片長度。</p>` + stats([[n.toLocaleString("en-US"), "張"], [`${(n * o.mb / 1000).toFixed(1)} GB`, "容量"], [`${Math.round(o.int * o.fps)}×`, "加速"]]) + `<p>要做 10 秒成片，需拍 ${fmtTime(o.fps * 10 * o.int)}。</p>` }
      onNum("l1", v => { o.min = v; up() }); onNum("l2", v => { o.int = v; up() }); onNum("l3", v => { o.fps = v; up() }); onNum("l4", v => { o.mb = v; up() })
      $("#lp").onclick = e => { const b = e.target.closest("button"); if (b) { o.int = +b.dataset.s; $("#l2").value = o.int; save(); up(); $("main").scrollTo({ top: 0, behavior: "smooth" }) } }; up()
    } },
  { id: "spot", n: "星點快門上限", d: "星星不拖線能曝多久", o: () => X("spot", { dec: 0 }), sum() { const L = cur(); return fmtTime(npf(S.N, L.f, L.pitch, this.o().dec, 2)) },
    render(el) {
      const o = this.o(), decs = Array.from({ length: 18 }, (_, i) => i * 5); el.innerHTML = camLine() + `<div class="res" id="out"></div><div id="dF"></div><div id="d1"></div><div id="d2"></div><p class="note">「銳利」用 NPF 公式，考慮光圈、焦距和像素大小，適合大圖輸出；「一般」是它的兩倍，適合螢幕觀看。赤緯 0° 的星移動最快，北極星附近最慢；銀河中心約在 30°。</p>`
      const up = () => { const L = cur(); $("#out").innerHTML = `<strong>${fmtTime(npf(S.N, L.f, L.pitch, o.dec, 2))}</strong><p>一般觀看。</p>` + stats([[fmtTime(npf(S.N, L.f, L.pitch, o.dec)), "銳利"], [fmtTime(500 / L.eq), "傳統 500 法則"], [`${L.pitch.toFixed(2)} µm`, "像素大小"]]) }
      dFocal(up); dAp("#d1", up); dial($("#d2"), "星星的赤緯（絕對值）", decs.map(d => d + "°"), near(decs, o.dec), i => { o.dec = decs[i]; save(); up() }); up()
    } },
  { id: "trail", n: "星軌模擬", d: "看方向和時間會畫出什麼", o: () => X("trail", { min: 60, exp: 30, gap: 1, az: 0, alt: 40 }), sum() { return deg(this.o().min * 360.9856 / 1440, 1) },
    render(el) {
      const o = this.o(), azs = Array.from({ length: 24 }, (_, i) => i * 15), alts = Array.from({ length: 18 }, (_, i) => i * 5), mins = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480]
      el.innerHTML = camLine() + `<canvas id="rcv" class="fig tall"></canvas><div class="res" id="out"></div><div id="d1"></div><div id="dF"></div><div id="d2"></div><div id="d3"></div>${numField("r1", "每張曝光", o.exp, "秒", "any", 1)}${numField("r2", "張與張之間", o.gap, "秒", "any", 0)}<p class="note">地點用「規劃」的位置（${esc(S.place.name)}），時間從目前選的時刻開始。亮星是真實位置，其餘為示意。</p>`
      const up = () => { const n = Math.ceil(o.min * 60 / (o.exp + o.gap)); $("#out").innerHTML = `<strong>${deg(o.min * 360.9856 / 1440, 1)}</strong><p>繞極星畫出的弧度。</p>` + stats([[n.toLocaleString("en-US"), "張"], [`${(n * cam().mb / 1000).toFixed(1)} GB`, "容量"]]); drawTrails($("#rcv"), o) }
      dial($("#d1"), "總時間", mins.map(m => m < 60 ? `${m} 分` : `${m / 60} 時`), near(mins, o.min), i => { o.min = mins[i]; save(); up() }); dFocal(up); dial($("#d2"), "朝向", azs.map(a => a % 45 ? a + "°" : DIRS[a / 22.5]), near(azs, o.az), i => { o.az = azs[i]; save(); up() }); dial($("#d3"), "仰角", alts.map(a => a + "°"), near(alts, o.alt), i => { o.alt = alts[i]; save(); up() })
      onNum("r1", v => { o.exp = v; up() }); onNum("r2", v => { o.gap = v; up() }); up(); requestAnimationFrame(up)
    } },
]
function toolBack() { S.tool = S.from || null; S.from = null; save(); $("main").scrollTop = 0; renderTools() }
function renderTools() {
  const t = TOOLS.find(x => x.id === S.tool), el = $("#toolBody"), G = isGuide(); $("#toolBack").hidden = !t && !G; $("#toolSeg").hidden = !!t || G; $("#toolTitle").textContent = t ? t.n : "工具"
  if (G) { el.onclick = null; return renderTheme(el) }
  const seg = S.seg || "guide"; $$("#toolSeg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === seg))
  if (!t) { el.innerHTML = seg === "guide" ? guideList() : `<ul class="tools">${TOOLS.map(x => `<li><button data-id="${x.id}"><span><b>${x.n}</b>${x.d}</span><output>${x.sum()}</output></button></li>`).join("")}</ul>`; el.onclick = e => { const b = e.target.closest("[data-id]"); if (b) { S.tool = b.dataset.id; el.onclick = null; save(); $("main").scrollTop = 0; renderTools() } }; return }
  el.onclick = null; t.render(el); const c = $("#tcam"); if (c) c.onchange = e => pickCam(e.target.value)
}

function drawDof(cv, r, s) {
  const { g, w, h } = fit(cv); if (!w) return
  const css = getComputedStyle(cv), ink = css.color, max = Math.max(s * 2.2, Math.min(isFinite(r.far) ? r.far * 1.25 : s * 4, s * 6)), X0 = 30, sx = d => X0 + Math.sqrt(clamp(d / max, 0, 1)) * (w - X0 - 16), base = h - 28
  g.fillStyle = cssColor("--sharp"); const a = sx(r.near), b = isFinite(r.far) && r.far < max ? sx(r.far) : w; g.fillRect(a, 12, b - a, base - 12)
  g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(0, base); g.lineTo(w, base); g.stroke()
  g.fillStyle = ink; g.fillRect(4, base - 48, 20, 14); g.fillRect(24, base - 45, 7, 8); g.beginPath(); g.moveTo(14, base - 34); g.lineTo(6, base); g.moveTo(14, base - 34); g.lineTo(22, base); g.stroke()
  const x = sx(s); g.beginPath(); g.arc(x, base - 62, 8, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - 9, base - 51, 18, 32, 8); g.fill(); g.fillRect(x - 7, base - 26, 6, 26); g.fillRect(x + 1, base - 26, 6, 26)
  label(g, fmtDist(s), clamp(x, 50, w - 40), h - 12, ink)
}
function drawFov(cv, w0, h0) {
  const { g, w, h } = fit(cv); if (!w) return
  const css = getComputedStyle(cv), ink = css.color, k = Math.min((w - 8) / w0, (h - 8) / h0), W = w0 * k, H = h0 * k, x = (w - W) / 2, y = (h - H) / 2
  g.fillStyle = cssColor("--sharp"); g.fillRect(x, y, W, H); g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip()
  // 以 1.7 m 的人當比例尺，太小時改用 20 m 的樹
  const tall = 1.7 * k < 12, u = (tall ? 20 : 1.7) * k, cx = x + W / 2, by = u > H ? y + H / 2 + u / 2 : y + H * 0.94; g.fillStyle = ink
  if (tall) { g.fillRect(cx - u * .03, by - u * .3, u * .06, u * .3); g.beginPath(); g.moveTo(cx, by - u); g.lineTo(cx + u * .24, by - u * .22); g.lineTo(cx - u * .24, by - u * .22); g.fill() }
  else { g.beginPath(); g.arc(cx, by - u * .92, u * .075, 0, 7); g.fill(); g.beginPath(); g.roundRect(cx - u * .12, by - u * .82, u * .24, u * .4, u * .07); g.fill(); g.fillRect(cx - u * .1, by - u * .46, u * .085, u * .46); g.fillRect(cx + u * .015, by - u * .46, u * .085, u * .46) }
  g.restore(); g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, W - 2, H - 2); label(g, tall ? "20 m 的樹" : "1.7 m 的人", x + 10, y + 16, ink, 13, "left", 500)
}
let faint
function drawTrails(cv, o) {
  const { g, w, h } = fit(cv); if (!w) return
  if (!faint) { let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647; faint = Array.from({ length: 900 }, () => ({ v: eqVec(R() * 24, Math.asin(2 * R() - 1) * R2D), m: 2.6 + 3 * R() })) }
  const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#0b1026"); q.addColorStop(1, "#22305e"); g.fillStyle = q; g.fillRect(0, 0, w, h)
  const L = cur(), F = h / (L.h / L.f), ob = observer(S.place), n = clamp(Math.round(o.min / 4), 6, 60), cam3 = camBasis(o.az, o.alt, 0), rots = Array.from({ length: n + 1 }, (_, i) => skyMatrix(S.t + o.min * MIN * i / n, ob)); g.lineCap = "round"
  for (const s of [...faint, ...STARS.map(x => ({ v: x[4] ||= eqVec(x[1], x[2]), m: x[3] }))]) {
    const c = projAA(starPos(rots[0], s.v), cam3, F); if (!c || Math.abs(c.x) > w * 2.2 || Math.abs(c.y) > h * 2.2) continue
    g.beginPath(); let pen = false; for (const r of rots) { const a = starPos(r, s.v), p = a.alt > -0.5 && projAA(a, cam3, F); if (!p) { pen = false; continue } pen ? g.lineTo(w / 2 + p.x, h / 2 - p.y) : g.moveTo(w / 2 + p.x, h / 2 - p.y); pen = true }
    const b = clamp((6.2 - s.m) / 6, .12, 1); g.strokeStyle = `hsla(${(s.v[0] * 997 | 0) % 2 ? 215 : 38},${s.m < 2 ? 50 : 30}%,86%,${b})`; g.lineWidth = .6 + b * 1.5; g.stroke()
  }
  g.fillStyle = "#070a14"; g.beginPath(); g.moveTo(0, h); let any = false
  for (let x = 0; x <= w; x += 6) { const az = o.az + Math.atan((x - w / 2) / F) * R2D, r = RIDGE[Math.round(mod(az, 360) / 2)], p = projAA({ az, alt: r * .7 }, cam3, F), y = p ? h / 2 - p.y : h; if (y < h) any = true; g.lineTo(x, Math.min(h, y)) } g.lineTo(w, h); if (any) g.fill()
}

// ── 倒數計時（換分頁、重開都會繼續）──
let audio, beeped
function startTimer(sec) { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume() } catch (e) {} S.timer = { end: Date.now() + sec * 1000, total: sec }; beeped = false; save(); tickTimer() }
function beep() { try { for (let i = 0; i < 3; i++) { const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + i * .35; o.frequency.value = 880; v.gain.setValueAtTime(.25, t); v.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(v).connect(audio.destination); o.start(t); o.stop(t + .3) } } catch (e) {} navigator.vibrate?.([200, 100, 200]) }
function tickTimer() {
  clearTimeout(tickTimer.h); const T = S.timer, e = $("#timer"); e.hidden = !T; if (!T) return
  const left = (T.end - Date.now()) / 1000
  if (left < -15) { S.timer = null; save(); e.hidden = true; return }
  const s = Math.max(0, Math.ceil(left)); $("#timerText").textContent = left <= 0 ? "曝光完成" : `${s >= 3600 ? Math.floor(s / 3600) + ":" : ""}${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}`; $("#timerBar").style.width = clamp(1 - left / T.total, 0, 1) * 100 + "%"
  if (left <= 0 && !beeped) { beeped = true; if (left > -3) beep() }
  tickTimer.h = setTimeout(tickTimer, 200)
}
