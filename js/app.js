// 狀態、分頁、規劃與天象
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const KEY = "koyomi.v1"
const S = {
  t: Date.now(), place: { name: "札幌市", lat: 43.0621, lon: 141.3544, elev: 20, tz: "Asia/Tokyo" }, target: null,
  cam: "q343", focal: 43, N: 2, tab: "plan", view: "sky", base: "gsi", tool: null, plans: [], pois: [], theme: "auto", red: false, arOff: 0, arFov: 68, x: {}, timer: null,
}
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")) } catch (e) {}
S.t = Date.now(); S.place.tz && (TZ.zone = S.place.tz)
let canStore = true, saveT
function save() {
  clearTimeout(saveT)
  saveT = setTimeout(() => { try { const { t, ...rest } = S; localStorage.setItem(KEY, JSON.stringify(rest)); canStore = true } catch (e) { canStore = false } }, 250)
}
const cam = () => CAMS[S.cam] || CAMS.q343
const cur = () => lens(cam(), S.focal)
function toast(s) { const e = $("#toast"); e.textContent = s; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 2600) }
const icon = { sun: '<i class="d sun"></i>', moon: '<i class="d moon"></i>', core: '<i class="d mw"></i>' }

// ── 規劃 ──
let live = true          // 跟著目前時間走，直到使用者改時間
function setTime(t, keepLive) { S.t = clamp(t, Date.UTC(1950, 0, 2), Date.UTC(2099, 11, 30)); if (!keepLive) live = false; refresh() }
function setPlace(p) {
  S.place = { elev: 0, ...p }; TZ.zone = p.tz || TZ.zone; _days.clear(); wx = null
  save(); refresh(); if (map) syncMap(true); fetchElev(S.place); fetchWeather()
}
function setTarget(p) { S.target = p && { elev: 0, height: 0, ...p }; save(); refresh(); if (map) syncMap(); if (p) fetchElev(S.target) }

function refresh() {
  $("#placeName").textContent = S.place.name
  const dp = TZ.parts(S.t); $("#dateText").textContent = dp.y === TZ.parts(Date.now()).y ? `${dp.m}/${dp.d} ${md(S.t).match(/（(.)）/)?.[1] || ""}` : `${dp.y}/${dp.m}/${dp.d}`; $("#dateIn").value = isoDay(S.t)
  $("#nowBtn").classList.toggle("on", live)
  if (S.tab === "plan") renderPlan()
  if (S.tab === "sky") renderAlmanac()
  if (S.tab === "ar") AR.dirty = true
}
function renderPlan() {
  const info = dayInfo(S.t, S.place), o = observer(S.place), tl = $("#tl"), span = info.t1 - info.t0
  if (S.view === "sky") drawSky($("#skyCv"), S, info); else syncMap()
  drawTimeline($("#tlCv"), info)
  tl.max = Math.round(span / MIN) - 1; tl.value = Math.round((S.t - info.t0) / MIN); tl.setAttribute("aria-valuetext", hm(S.t))
  $("#cursor").style.left = (S.t - info.t0) / span * 100 + "%"
  const geo = bodyPos("Sun", S.t, o, false).alt, sun = bodyPos("Sun", S.t, o), moon = bodyPos("Moon", S.t, o), core = corePos(S.t, o), mp = moonPhase(S.t)
  const ph = lightPhase(geo), nx = nextLight(info)
  $("#clock").textContent = hm(S.t); $("#phase").textContent = PHASES[ph]; $("#next").textContent = nx
  const rows = [
    ["sun", "太陽", sun, sun.alt > 0.5 ? `影長 ${(1 / Math.tan(sun.alt * D2R)).toFixed(1)} 倍` : sun.alt > -0.27 ? "在地平線上" : "在地平線下"],
    ["moon", "月亮", moon, `${mp.name} ${Math.round(mp.lit * 100)}%`],
    ["core", "銀心", core, core.alt < 0 ? "在地平線下" : geo > -12 ? "天色太亮" : geo > -18 ? "天還沒全暗" : "可拍"],
  ]
  $("#bodies").innerHTML = rows.map(([k, n, p, s]) => `<tr class="${p.alt < -0.3 ? "off" : ""}"><th>${icon[k]}${n}</th><td>${dir16(p.az)} ${Math.round(p.az)}°</td><td>${deg(p.alt, 1)}</td><td>${s}</td></tr>`).join("")
  renderTarget(sun, moon, core); renderWeather()
}
function nextLight(info) {
  const s = [info, dayInfo(info.t1 + HOUR, S.place)].flatMap(({ sun: x }) => [[x.blueUp, "藍調開始"], [x.goldUp, "黃金開始"], [x.rise, "日出"], [x.dayUp, "黃金結束"], [x.dayDn, "黃金開始"], [x.set, "日落"], [x.goldDn, "藍調開始"], [x.blueDn, "藍調結束"]])
    .filter(e => e[0] && e[0] > S.t + 30e3).sort((a, b) => a[0] - b[0])[0]
  if (!s) return ""
  const m = Math.round((s[0] - S.t) / MIN)
  return `${hm(s[0])} ${s[1]}，${m >= 60 ? `${Math.floor(m / 60)} 小時 ` : ""}${m % 60} 分後`
}
function renderTarget(sun, moon, core) {
  const box = $("#target"), T = S.target
  $("#tgtEdit").hidden = !T; $("#tgtNone").hidden = !!T
  if (!T) return
  const b = bearing(S.place, T), d = distance(S.place, T), a = targetAngle(S.place, T)
  const rel = (p, n) => { if (p.alt < -0.5) return ""; const x = wrap180(p.az - b), y = p.alt - a; return `<li>${n}在目標${Math.abs(x) < 0.25 ? "正上下方" : `${x < 0 ? "左" : "右"} ${Math.abs(x).toFixed(1)}°`}、${y < 0 ? "低" : "高"} ${Math.abs(y).toFixed(1)}°</li>` }
  const md0 = moonDiameter(moon.km), same = T.height ? T.height / (2 * Math.tan(md0 / 2 * D2R)) : 0
  box.innerHTML = `<p class="big3"><span><b>${dir16(b)} ${b.toFixed(1)}°</b>方位</span><span><b>${fmtDist(d)}</b>距離</span><span><b>${deg(a, 1)}</b>頂端仰角</span></p>
    ${a < -horizonDip(S.place) ? "<p>頂端低於地平線，從這裡看不到。請換近一點或高一點的機位。</p>" : ""}<ul>${rel(sun, "太陽")}${rel(moon, "月亮")}${rel(core, "銀心")}${same ? `<li>想讓月亮和目標一樣高，站在 ${fmtDist(same)} 外</li>` : ""}</ul>`
  for (const [id, v] of [["tName", T.name], ["tElev", Math.round(T.elev)], ["tHeight", T.height], ["cElev", Math.round(S.place.elev || 0)]]) { const e = $("#" + id); if (document.activeElement !== e) e.value = v }
}

// ── 需要網路的資料：天氣、海拔、地名（抓不到就不顯示）──
let wx = null
async function getJSON(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw Error(r.status); return await r.json() } finally { clearTimeout(t) } }
async function fetchWeather() {
  const p = S.place
  try {
    const j = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(2)}&longitude=${p.lon.toFixed(2)}&hourly=temperature_2m,precipitation_probability,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,snow_depth&wind_speed_unit=ms&timeformat=unixtime&timezone=auto&past_days=1&forecast_days=10`)
    if (p !== S.place) return
    wx = j.hourly
    if (!p.tz && j.timezone) { p.tz = TZ.zone = j.timezone; save() }
    refresh()
  } catch (e) { wx = null }
}
function renderWeather() {
  const e = $("#wx"), i = wx ? Math.round((S.t / 1000 - wx.time[0]) / 3600) : -1
  if (!wx || i < 0 || i >= wx.time.length || wx.cloud_cover_low[i] == null) { e.hidden = true; return }
  const v = k => wx[k][i] ?? 0
  e.hidden = false
  e.innerHTML = [["低雲", v("cloud_cover_low") + "%"], ["中雲", v("cloud_cover_mid") + "%"], ["高雲", v("cloud_cover_high") + "%"], ["降水", v("precipitation_probability") + "%"], ["氣溫", deg(v("temperature_2m"))], ["風", Math.round(v("wind_speed_10m")) + " m/s"], ...(v("snow_depth") >= 0.01 ? [["積雪", Math.round(v("snow_depth") * 100) + " cm"]] : [])].map(([a, b]) => `<span><b>${esc(b)}</b>${a}</span>`).join("")
}
async function fetchElev(p) {
  try { const j = await getJSON(`https://api.open-meteo.com/v1/elevation?latitude=${p.lat.toFixed(5)}&longitude=${p.lon.toFixed(5)}`); if (Array.isArray(j.elevation)) { p.elev = Math.round(j.elevation[0]); save(); refresh() } } catch (e) {}
}

// ── 地圖 ──
let map, mk = {}, lines, pick = "place", tilesOK = false
const BASES = {
  gsi: ["國土地理院", "https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png", "地理院タイル", 18], photo: ["空照圖", "https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg", "地理院タイル", 18],
  osm: ["全球", "https://tile.openstreetmap.org/{z}/{x}/{y}.png", "© OpenStreetMap contributors", 19],
}
function initMap() {
  if (map) return
  map = L.map("map", { zoomControl: false, attributionControl: true }).setView([S.place.lat, S.place.lon], 13)
  map.attributionControl.setPrefix(false); lines = L.layerGroup().addTo(map)
  const pin = c => L.divIcon({ className: "", html: `<i class="pin ${c}"></i>`, iconSize: [34, 34], iconAnchor: [17, 31] })
  mk.place = L.marker([0, 0], { icon: pin("cam"), draggable: true, title: "相機位置" }).addTo(map)
  mk.target = L.marker([0, 0], { icon: pin("tgt"), draggable: true, title: "目標" })
  mk.place.on("dragend", e => moveTo("place", e.target.getLatLng())); mk.target.on("dragend", e => moveTo("target", e.target.getLatLng()))
  map.on("click", e => moveTo(pick, e.latlng)); map.on("moveend", drawLines)
  setBase(S.base)
}
function setBase(k) {
  S.base = BASES[k] ? k : "gsi"; const b = BASES[S.base]
  if (map.tiles) map.tiles.remove()
  tilesOK = false; $("#mapNote").hidden = true
  map.tiles = L.tileLayer(b[1], { attribution: b[2], maxZoom: b[3] }).addTo(map)
  map.tiles.on("tileload", () => { tilesOK = true; $("#mapNote").hidden = true }).on("tileerror", () => { if (!tilesOK) $("#mapNote").hidden = false })
  $$("#bases button").forEach(e => e.setAttribute("aria-pressed", e.dataset.v === S.base)); save()
}
function moveTo(who, ll) {
  const p = { lat: ll.lat, lon: wrap180(ll.lng) }
  if (who === "place") setPlace({ name: `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`, ...p, tz: S.place.tz && distance(p, S.place) < 150e3 ? S.place.tz : undefined })
  else setTarget({ ...p, name: S.target?.name || "目標", height: S.target?.height || 0 })
}
function syncMap(center) {
  if (!map) return
  mk.place.setLatLng([S.place.lat, S.place.lon])
  if (S.target) mk.target.setLatLng([S.target.lat, S.target.lon]).addTo(map); else mk.target.remove()
  if (center && !map.getBounds().contains([S.place.lat, S.place.lon])) map.setView([S.place.lat, S.place.lon])
  drawLines()
}
function drawLines() {
  lines.clearLayers()
  const info = dayInfo(S.t, S.place), o = observer(S.place), P = [S.place.lat, S.place.lon], b = map.getBounds(), R = clamp(map.distance(b.getNorthWest(), b.getSouthEast()) * 0.75, 300, 9e5)
  const ll = q => [q.lat, S.place.lon + wrap180(q.lon - S.place.lon)]
  const ray = (az, color, weight, dash, tip) => { const e = ll(destination(S.place, az, R)); const l = L.polyline([P, e], { color, weight, dashArray: dash, interactive: false }).addTo(lines); if (tip) L.marker(ll(destination(S.place, az, R * 0.3)), { interactive: false, icon: L.divIcon({ className: "", html: `<b class="tip" style="background:${color}">${tip}</b>`, iconSize: [0, 0] }) }).addTo(lines); return l }
  const L0 = cur(), aim = S.target ? bearing(S.place, S.target) : null
  if (aim != null) {
    const hw = angle(L0.w, L0.f) / 2, arc = Array.from({ length: 13 }, (_, i) => ll(destination(S.place, aim - hw + hw * i / 6, R)))
    L.polygon([P, ...arc], { stroke: false, fillColor: "#d9421f", fillOpacity: .13, interactive: false }).addTo(lines); L.polyline([P, [S.target.lat, S.target.lon]], { color: "#15171a", weight: 2, interactive: false }).addTo(lines)
  }
  const sunE = "#e08a00", moonE = "#4e5fb3"
  if (info.sun.rise) ray(bodyPos("Sun", info.sun.rise, o).az, sunE, 3, "8 6", "日出 " + hm(info.sun.rise)); if (info.sun.set) ray(bodyPos("Sun", info.sun.set, o).az, sunE, 3, "8 6", "日落 " + hm(info.sun.set))
  if (info.moon.rise) ray(bodyPos("Moon", info.moon.rise, o).az, moonE, 3, "3 6", "月出 " + hm(info.moon.rise)); if (info.moon.set) ray(bodyPos("Moon", info.moon.set, o).az, moonE, 3, "3 6", "月落 " + hm(info.moon.set))
  const s = bodyPos("Sun", S.t, o), m = bodyPos("Moon", S.t, o), c = corePos(S.t, o)
  if (s.alt > -0.3) ray(s.az, sunE, 5); if (m.alt > -0.3) ray(m.az, moonE, 5); if (c.alt > 0 && bodyPos("Sun", S.t, o, false).alt < -12) ray(c.az, "#0b7f86", 5, null, "銀心")
}

// ── 天象 ──
let calMonth = null
function renderAlmanac() {
  const info = dayInfo(S.t, S.place), o = observer(S.place), s = info.sun, noonAlt = s.noon ? bodyPos("Sun", s.noon, o).alt : null
  const ev = [[s.astroUp, "天文曙光開始", -18], [s.nautUp, "航海曙光開始", -12], [s.blueUp, "藍調時刻開始", -5.9], [s.goldUp, "黃金時刻開始", -3.9], [s.rise, `日出　${s.rise ? dir16(bodyPos("Sun", s.rise, o).az) : ""}`, 0], [s.dayUp, "黃金時刻結束", 7],
    [s.noon, `正午　高度 ${noonAlt == null ? "—" : deg(noonAlt)}`, 30], [s.dayDn, "黃金時刻開始", 5], [s.set, `日落　${s.set ? dir16(bodyPos("Sun", s.set, o).az) : ""}`, 0], [s.goldDn, "藍調時刻開始", -5], [s.blueDn, "藍調時刻結束", -7], [s.astroDn, "天色全暗", -18]].filter(e => e[0]).sort((a, b) => a[0] - b[0])
  $("#sunList").innerHTML = ev.map(e => `<li><button data-t="${e[0]}"><i style="background:${rgb(rampColor(e[2]))}"></i><b>${hm(e[0])}</b><span>${e[1]}</span></button></li>`).join("")
  $("#dayLen").textContent = s.rise && s.set ? `白天 ${Math.floor((s.set - s.rise) / HOUR)} 小時 ${Math.round((s.set - s.rise) / MIN) % 60} 分` : info.track[48].sun.alt > 0 ? "永晝" : "太陽整天不升起"
  const at = info.t0 + 21 * HOUR, m = moonPhase(at)
  $("#moonPic").innerHTML = moonSVG(m.angle, 128, S.place.lat < 0)
  $("#moonData").innerHTML = `<h3>${m.name} ${Math.round(m.lit * 100)}%</h3>` + kv([["月出", info.moon.rise ? `${hm(info.moon.rise)} ${dir16(bodyPos("Moon", info.moon.rise, o).az)}` : "今天沒有"], ["中天", info.moon.top ? `${hm(info.moon.top)} 高度 ${deg(bodyPos("Moon", info.moon.top, o).alt)}` : "今天沒有"], ["月落", info.moon.set ? `${hm(info.moon.set)} ${dir16(bodyPos("Moon", info.moon.set, o).az)}` : "今天沒有"], ["距離", `${Math.round(m.km / 100) * 100 >= 1e5 ? (m.km / 1e4).toFixed(1) + " 萬 km" : ""}`]])
  const c = coreWindow(S.t, S.place)
  $("#core").innerHTML = c.start && c.end - c.start >= 10 * MIN ? `<p class="big3"><span><b>${hm(c.start)}–${hm(c.end)}</b>可拍時段</span><span><b>${dir16(c.best.az)}</b>最高時方位</span><span><b>${deg(c.best.alt)}</b>最高高度</span></p><p>${c.moonShare < 0.05 ? "整段沒有月光干擾。" : c.moonShare > 0.95 ? `整段都有月亮（亮面 ${Math.round(m.lit * 100)}%）。` : `約 ${Math.round(c.moonShare * 100)}% 的時間有月亮（亮面 ${Math.round(m.lit * 100)}%）。`}</p>`
    : `<p>${c.dark < 0.1 ? "這一晚天色不會全暗，拍不到銀河核心。" : `這一晚全暗 ${c.dark.toFixed(1)} 小時，但核心沒有升到 5° 以上。`}${S.place.lat > 25 ? "北半球的核心季節約在 3 月到 10 月。" : ""}</p>`
  renderCalendar(); renderUpcoming()
}
const kv = a => `<dl>${a.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`
function renderCalendar() {
  const p = TZ.parts(S.t), k = [p.y, p.m, TZ.zone, S.place.lat < 0].join()
  if (calMonth !== k) {
    calMonth = k
    const n = new Date(Date.UTC(p.y, p.m, 0)).getUTCDate(), lead = new Date(Date.UTC(p.y, p.m - 1, 1)).getUTCDay()
    $("#calTitle").textContent = `${p.y} 年 ${p.m} 月`
    $("#cal").innerHTML = [...WEEK].map(d => `<span>${d}</span>`).join("") + `<i style="grid-column:span ${lead || 7}"${lead ? "" : " hidden"}></i>` + Array.from({ length: n }, (_, i) => { const a = Astronomy.MoonPhase(new Date(TZ.utc(p.y, p.m, i + 1, 21))); return `<button data-d="${i + 1}" aria-label="${p.m} 月 ${i + 1} 日">${moonSVG(a, 24, S.place.lat < 0)}<b>${i + 1}</b></button>` }).join("")
  }
  $$("#cal button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.d === p.d))
}
let upKey, upTimer
function renderUpcoming() {
  const k = [TZ.midnight(S.t), S.place.lat.toFixed(1), S.place.lon.toFixed(1)].join()
  if (k === upKey) return
  upKey = k; clearTimeout(upTimer)
  upTimer = setTimeout(() => {
    const from = TZ.midnight(S.t), o = observer(S.place), d0 = new Date(from), out = [], add = (t, n, s, c) => out.push({ t, n, s, c }), lim = from + 370 * DAY
    for (const [a, n] of [[0, "新月"], [180, "滿月"]]) for (let x = d0, i = 0; i < 13; i++) {
      const r = Astronomy.SearchMoonPhase(a, x, 40).date, km = Astronomy.Illumination("Moon", r).geo_dist * AU; x = new Date(+r + DAY)
      if (a === 180 && km < 360000) add(+r, "超級月亮", `滿月，距離 ${(km / 1e4).toFixed(1)} 萬 km`, "moon"); else if (i < 2) add(+r, n, a ? `距離 ${(km / 1e4).toFixed(1)} 萬 km` : "最適合拍星空", "moon")
    }
    for (const [n, lon, zhr, ra, dec] of SHOWERS) {
      const r = Astronomy.SearchSunLongitude(mod(lon + 0.38, 360), d0, 370); if (!r) continue
      const t = +r.date, h = TZ.parts(t).h, night = h < 12 ? TZ.midnight(t) + 2 * HOUR : TZ.midnight(t) + 26 * HOUR, alt = starPos(skyMatrix(night, o), eqVec(ra, dec)).alt
      add(t, `${n}流星雨極大`, `ZHR 約 ${zhr}，月面 ${Math.round(moonPhase(t).lit * 100)}%${alt < 10 ? "，此地輻射點很低" : ""}`, "mw")
    }
    let e = Astronomy.SearchLunarEclipse(d0)
    for (let i = 0; i < 6; i++) { const t = +e.peak.date; if (e.kind !== "penumbral" && t < from + 3 * 366 * DAY) { const a = bodyPos("Moon", t, o).alt; if (a > 0) { add(t, e.kind === "total" ? "月全食" : "月偏食", `食甚時月亮高度 ${deg(a)}`, "moon") } } e = Astronomy.NextLunarEclipse(e.peak) }
    try { const q = Astronomy.SearchLocalSolarEclipse(d0, o); add(+q.peak.time.date, { total: "日全食", annular: "日環食", partial: "日偏食" }[q.kind], `此地最大遮蔽 ${Math.round(q.obscuration * 100)}%，太陽高度 ${deg(q.peak.altitude)}`, "sun") } catch (x) {}
    const y = TZ.parts(from).y; for (const Y of [y, y + 1]) { const q = Astronomy.Seasons(Y); for (const [k, n] of [["mar_equinox", "春分"], ["jun_solstice", "夏至"], ["sep_equinox", "秋分"], ["dec_solstice", "冬至"]]) if (+q[k].date > from && +q[k].date < lim) add(+q[k].date, n, "", "sun") }
    out.sort((a, b) => a.t - b.t)
    $("#upcoming").innerHTML = out.map(e => `<li><button data-t="${e.t}">${icon[e.c === "mw" ? "core" : e.c]}<span><b>${e.n}</b><small>${ymd(e.t)} ${hm(e.t)}${e.s ? `　${e.s}` : ""}</small></span></button></li>`).join("")
  }, 60)
}

// ── 尋找時機 ──
let findRun = 0
function openFind() {
  const T = S.target
  $("#fAz").value = T ? bearing(S.place, T).toFixed(1) : 180
  const a = T ? targetAngle(S.place, T) : 0; $("#fMin").value = a.toFixed(1); $("#fMax").value = (a + 2).toFixed(1); $("#fFrom").value = isoDay(S.t)
  $("#fHint").textContent = T ? `已帶入目標「${T.name}」的方位與頂端仰角。` : "還沒設定目標，請直接填方位與高度。"
  $("#find").showModal()
}
async function runFind() {
  const id = ++findRun, v = i => +$("#" + i).value, [y, m, d] = ($("#fFrom").value || isoDay(S.t)).split("-").map(Number), body = $("#fBody").value, list = $("#fList"), go = $("#fGo")
  const bad = [v("fAz"), v("fMin"), v("fMax")].some(x => !isFinite(x)) || v("fMin") > v("fMax")
  if (bad) { $("#fStat").textContent = "高度的下限要小於上限。"; return }
  go.disabled = true; list.innerHTML = ""
  const show = r => list.innerHTML = r.slice(0, 200).map(x => `<li><button data-t="${x.t}"><b>${ymd(x.t)} ${hm(x.t)}</b><span>${PHASES[x.phase]}，高度 ${deg(x.alt, 1)}${x.moon ? `，${x.moon.name} ${Math.round(x.moon.lit * 100)}%` : ""}</span></button></li>`).join("")
  const r = await findAlignments({ body, place: { ...S.place }, az: mod(v("fAz"), 360), altMin: v("fMin"), altMax: v("fMax"), from: TZ.utc(y, m, d), days: v("fSpan"), light: $("#fLight").value, minLit: v("fLit") },
    (p, o) => { if (id === findRun) $("#fStat").textContent = `計算中 ${Math.round(p * 100)}%，找到 ${o.length} 次` }, () => id === findRun && $("#find").open)
  go.disabled = false
  if (!r) return
  $("#fStat").textContent = r.length ? `找到 ${r.length} 次，點一筆帶入規劃。` : "這段期間沒有符合的時刻。放寬高度範圍、拉長期間，或移動機位再試。"
  show(r)
}

// ── 地點 ──
function openPlaces() { $("#pStat").textContent = ""; listPlaces(); $("#places").showModal() }
function listPlaces(found) {
  const row = (p, i, k) => `<li><button data-${k}="${i}"><b>${esc(p.name)}</b><span>${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}</span></button><button class="mini" data-${k}t="${i}">設為目標</button></li>`
  const spots = SPOTS.map(([name, lat, lon, tz]) => ({ name, lat, lon, tz }))
  listPlaces.data = { f: found || [], m: S.pois, s: spots }
  $("#pList").innerHTML = (found ? `<h3>搜尋結果</h3><ul>${found.map((p, i) => row(p, i, "f")).join("")}</ul>` : "") + (S.pois.length ? `<h3>我的拍攝點</h3><ul>${S.pois.map((p, i) => row(p, i, "m")).join("")}</ul>` : "") + `<h3>內建地點（座標為約略位置）</h3><ul>${spots.map((p, i) => row(p, i, "s")).join("")}</ul>`
}
async function searchPlace() {
  const q = $("#pQ").value.trim(); if (!q) return
  const c = q.match(/^(-?\d+(?:\.\d+)?)\s*[,，\s]\s*(-?\d+(?:\.\d+)?)$/)
  if (c && Math.abs(c[1]) <= 89 && Math.abs(c[2]) <= 180) { listPlaces([{ name: q, lat: +c[1], lon: +c[2] }]); return }
  $("#pStat").textContent = "搜尋中…"
  const local = SPOTS.filter(s => s[0].includes(q)).map(([name, lat, lon, tz]) => ({ name, lat, lon, tz }))
  try {
    const j = await getJSON(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=zh-TW,ja&q=${encodeURIComponent(q)}`)
    listPlaces([...local, ...j.map(r => ({ name: r.name || String(r.display_name).split(",")[0], lat: +r.lat, lon: +r.lon }))]); $("#pStat").textContent = j.length || local.length ? "" : "找不到，換個關鍵字或直接輸入座標。"
  } catch (e) { listPlaces(local); $("#pStat").textContent = "目前連不到地名搜尋，可以直接輸入「緯度, 經度」。" }
}
function locate() {
  $("#pStat").textContent = "定位中…"
  if (!navigator.geolocation) { $("#pStat").textContent = "這個瀏覽器沒有定位功能。"; return }
  navigator.geolocation.getCurrentPosition(p => { setPlace({ name: "目前位置", lat: p.coords.latitude, lon: p.coords.longitude, elev: Math.round(p.coords.altitude || 0), tz: Intl.DateTimeFormat().resolvedOptions().timeZone }); $("#places").close() },
    () => $("#pStat").textContent = "無法取得位置。請允許定位，或直接輸入座標。", { enableHighAccuracy: true, timeout: 12000 })
}

// ── 計畫 ──
function renderPlans() {
  const ps = S.plans.map((p, i) => ({ ...p, i })).sort((a, b) => a.done - b.done || a.t - b.t)
  $("#planList").innerHTML = ps.length ? ps.map(p => {
    const z = TZ.zone; TZ.zone = p.place.tz || z; const when = `${ymd(p.t)} ${hm(p.t)}`; TZ.zone = z
    const g = x => new Date(x).toISOString().replace(/[-:]|\.\d+/g, "")
    const cal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(p.name)}&dates=${g(p.t - 30 * MIN)}/${g(p.t + 30 * MIN)}&location=${encodeURIComponent(`${p.place.lat.toFixed(5)},${p.place.lon.toFixed(5)}`)}&details=${encodeURIComponent(p.note || "")}`
    return `<li class="${p.done ? "done" : ""}"><label><input type="checkbox" data-done="${p.i}" ${p.done ? "checked" : ""} aria-label="完成 ${esc(p.name)}"></label><button data-open="${p.i}"><b>${esc(p.name)}</b><span>${when}　${esc(p.place.name)}${p.target ? " → " + esc(p.target.name) : ""}</span>${p.note ? `<small>${esc(p.note)}</small>` : ""}</button><a href="${esc(cal)}" target="_blank" rel="noopener">日曆</a><button class="mini" data-del="${p.i}">刪除</button></li>`
  }).join("") : `<li class="empty">還沒有計畫。在「規劃」選好地點和時間，按「儲存計畫」就會出現在這裡。</li>`
  $("#poiList").innerHTML = S.pois.length ? S.pois.map((p, i) => `<li><button data-goto="${i}"><b>${esc(p.name)}</b><span>${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}</span></button><button class="mini" data-poidel="${i}">刪除</button></li>`).join("") : `<li class="empty">按下面的按鈕，把目前規劃的地點存起來。</li>`
}
let undo
function removeItem(list, i) { const [x] = list.splice(i, 1); undo = () => { list.splice(i, 0, x); save(); renderPlans() }; save(); renderPlans(); const e = $("#toast"); toast("已刪除"); e.innerHTML = `已刪除 <button id="undo">復原</button>` }
const pack = () => JSON.stringify({ app: "koyomi", v: 1, plans: S.plans, pois: S.pois })
function importData(s) {
  try {
    const j = JSON.parse(s), ok = p => p && isFinite(p.lat) && isFinite(p.lon), num = p => ({ ...p, name: String(p.name || ""), lat: +p.lat, lon: +p.lon, elev: +p.elev || 0, height: +p.height || 0 })
    const plans = (j.plans || []).filter(p => isFinite(p.t) && ok(p.place)).map(p => ({ name: String(p.name || "計畫"), t: +p.t, note: String(p.note || ""), done: !!p.done, focal: +p.focal || S.focal, place: num(p.place), target: ok(p.target) ? num(p.target) : null })), pois = (j.pois || []).filter(ok).map(num)
    if (!plans.length && !pois.length) throw 0
    S.plans.push(...plans); S.pois.push(...pois); save(); renderPlans(); toast(`匯入 ${plans.length} 個計畫、${pois.length} 個地點`)
  } catch (e) { toast("內容格式不對，請貼上「複製備份」產生的文字") }
}

// ── 分頁與事件 ──
function show(tab) {
  S.tab = tab; save(); $$("main>section").forEach(e => e.hidden = e.id !== "t-" + tab); $$("nav button").forEach(e => e.setAttribute("aria-current", e.dataset.tab === tab ? "page" : "false"))
  $("header").hidden = tab === "tools" || tab === "plans"; $("main").scrollTop = 0
  if (tab === "tools") renderTools(); if (tab === "plans") renderPlans()
  tab === "ar" ? AR.start() : AR.stop(); refresh(); if (tab === "plan") setView(S.view)
}
function setView(v) {
  S.view = v; save(); $("#skyCv").hidden = v !== "sky"; $("#mapBox").hidden = v !== "map"; $$("#views button").forEach(e => e.setAttribute("aria-pressed", e.dataset.v === v))
  if (v === "map") { initMap(); map.invalidateSize(); syncMap(true) } renderPlan()
}
function applyTheme() {
  const r = document.documentElement; r.dataset.mode = S.red ? "dark" : S.theme; r.classList.toggle("red", S.red); $("#redBtn").setAttribute("aria-pressed", S.red)
  $$("#themes button").forEach(e => e.setAttribute("aria-pressed", e.dataset.v === S.theme))
}
function boot() {
  $$("nav button").forEach(b => b.onclick = () => show(b.dataset.tab))
  $("#tl").oninput = e => setTime(dayInfo(S.t, S.place).t0 + e.target.value * MIN)
  $("#prev").onclick = () => setTime(TZ.addDays(S.t, -1)); $("#nextD").onclick = () => setTime(TZ.addDays(S.t, 1))
  $("#dateIn").onchange = e => { const [y, m, d] = e.target.value.split("-").map(Number), p = TZ.parts(S.t); if (y) setTime(TZ.utc(y, m, d, p.h, p.mi)) }
  $("#nowBtn").onclick = () => { live = true; setTime(Date.now(), true) }
  $("#placeBtn").onclick = openPlaces; $("#pGo").onsubmit = e => { e.preventDefault(); searchPlace() }; $("#pHere").onclick = locate
  $("#pList").onclick = e => { const b = e.target.closest("button"); if (!b) return; for (const k of "fms") { if (b.dataset[k] != null) setPlace({ ...listPlaces.data[k][b.dataset[k]] }); else if (b.dataset[k + "t"] != null) setTarget({ ...listPlaces.data[k][b.dataset[k + "t"]] }); else continue; $("#places").close(); return } }
  $$("dialog").forEach(d => { d.onclick = e => { if (e.target === d) d.close() }; d.querySelectorAll("[data-close]").forEach(b => b.onclick = () => d.close()) })
  $$("#views button").forEach(b => b.onclick = () => setView(b.dataset.v)); $$("#bases button").forEach(b => b.onclick = () => setBase(b.dataset.v))
  $$("#picks button").forEach(b => b.onclick = () => { pick = b.dataset.v; $$("#picks button").forEach(x => x.setAttribute("aria-pressed", x === b)) })
  $("#tgtAdd").onclick = () => { openPlaces(); $("#pStat").textContent = "在清單按「設為目標」，或到地圖點選目標。" }
  $("#tgtDel").onclick = () => setTarget(null)
  $("#tName").onchange = e => { S.target.name = e.target.value.slice(0, 40) || "目標"; save() }
  for (const [id, f] of [["tElev", v => S.target.elev = v], ["tHeight", v => S.target.height = Math.max(0, v)], ["cElev", v => { S.place.elev = v; _days.clear() }]]) $("#" + id).oninput = e => { if (isFinite(e.target.valueAsNumber)) { f(e.target.valueAsNumber); save(); refresh() } }
  $("#findBtn").onclick = openFind; $("#fGo").onclick = runFind; $("#find").onclose = () => { findRun++; $("#fGo").disabled = false }
  $("#fBody").onchange = e => $("#fLitBox").hidden = e.target.value !== "Moon"
  $("#fList").onclick = e => { const b = e.target.closest("[data-t]"); if (b) { $("#find").close(); setTime(+b.dataset.t); $("main").scrollTop = 0; toast("已帶入這個時刻") } }
  for (const id of ["#sunList", "#upcoming"]) $(id).onclick = e => { const b = e.target.closest("[data-t]"); if (b) { live = false; S.t = +b.dataset.t; show("plan") } }
  $("#cal").onclick = e => { const b = e.target.closest("button"); if (b) { const p = TZ.parts(S.t); setTime(TZ.utc(p.y, p.m, +b.dataset.d, p.h, p.mi)) } }
  $("#calPrev").onclick = () => shiftMonth(-1); $("#calNext").onclick = () => shiftMonth(1)
  $("#saveBtn").onclick = () => { $("#sName").value = S.target ? `${S.target.name}` : S.place.name; $("#sNote").value = ""; $("#sWhen").textContent = `${ymd(S.t)} ${hm(S.t)}　${S.place.name}`; $("#saveDlg").showModal() }
  $("#sForm").onsubmit = e => { e.preventDefault(); S.plans.push({ name: $("#sName").value.trim() || S.place.name, note: $("#sNote").value.trim(), t: S.t, done: false, focal: S.focal, place: { ...S.place }, target: S.target && { ...S.target } }); save(); $("#saveDlg").close(); setTimeout(() => toast(canStore ? "已存到「計畫」" : "這個畫面無法保存資料，關閉後會消失"), 300) }
  $("#planList").onclick = e => { const b = e.target.closest("[data-open],[data-del],[data-done]"); if (!b) return; const q = b.dataset; if (q.done != null) { S.plans[q.done].done = b.checked; save(); renderPlans() } else if (q.del != null) removeItem(S.plans, +q.del); else { const p = S.plans[q.open]; S.t = p.t; live = false; if (p.focal) S.focal = p.focal; S.target = p.target && { ...p.target }; show("plan"); setPlace({ ...p.place }) } }
  $("#poiList").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.poidel != null) removeItem(S.pois, +b.dataset.poidel); else { show("plan"); setPlace({ ...S.pois[b.dataset.goto] }) } }
  $("#poiAdd").onclick = () => { const n = $("#poiName").value.trim() || S.place.name; S.pois.push({ ...S.place, name: n }); $("#poiName").value = ""; save(); renderPlans() }
  $("#toast").onclick = e => { if (e.target.id === "undo") { undo(); toast("已復原") } }
  $("#exp").onclick = async () => { $("#io").value = pack(); try { await navigator.clipboard.writeText(pack()); toast("備份文字已複製") } catch (e) { $("#io").select(); toast("請手動複製框裡的文字") } }
  $("#imp").onclick = () => importData($("#io").value)
  $$("#toolSeg button").forEach(b => b.onclick = () => { S.seg = b.dataset.v; save(); renderTools() })
  $("#redBtn").onclick = () => { S.red = !S.red; save(); applyTheme(); refresh() }
  $$("#themes button").forEach(b => b.onclick = () => { S.theme = b.dataset.v; save(); applyTheme(); refresh() })
  $("#camSel").innerHTML = Object.entries(CAMS).map(([k, c]) => `<option value="${k}">${c.n}</option>`).join(""); $("#camSel").value = S.cam; $("#camSel").onchange = e => pickCam(e.target.value)
  const ro = new ResizeObserver(() => { if (S.tab === "plan") renderPlan() }); ro.observe($("#skyCv")); ro.observe($("#tlCv"))
  matchMedia("(prefers-color-scheme:dark)").addEventListener("change", refresh)
  setInterval(() => { if (live && !document.hidden) setTime(Date.now(), true) }, 30e3)
  applyTheme(); AR.init(); show(S.tab); fetchWeather(); tickTimer()
  document.fonts?.ready.then(refresh)
  if ("serviceWorker" in navigator && location.hostname.endsWith("github.io")) navigator.serviceWorker.register("sw.js").catch(() => {})
}
function shiftMonth(n) { const p = TZ.parts(S.t), last = new Date(Date.UTC(p.y, p.m + n, 0)).getUTCDate(); setTime(TZ.utc(p.y, p.m + n, Math.min(p.d, last), p.h, p.mi)) }
function pickCam(k) { S.cam = k; const c = cam(), f = c.f || FOCALS; S.focal = f.reduce((a, b) => Math.abs(b - S.focal) < Math.abs(a - S.focal) ? b : a); S.N = clamp(S.N, c.minN, c.maxN); save(); $("#camSel").value = k; if (S.tab === "tools") renderTools(); refresh() }
