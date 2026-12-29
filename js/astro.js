// 天文計算。底層用 astronomy-engine（MIT），這裡只做攝影需要的包裝。
const D2R = Math.PI / 180, R2D = 180 / Math.PI, MIN = 60e3, HOUR = 3600e3, DAY = 86400e3, AU = 149597870.7
const mod = (a, n) => ((a % n) + n) % n
const wrap180 = a => mod(a + 180, 360) - 180
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// ── 時區：所有時間以地點的時區顯示 ──
const TZ = {
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Tokyo", cache: {},
  parts(t) {
    const f = this.cache[this.zone] ||= new Intl.DateTimeFormat("en-US", { timeZone: this.zone, hourCycle: "h23",
      year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
    const o = {}
    for (const p of f.formatToParts(new Date(t))) if (p.type !== "literal") o[p.type] = +p.value
    return { y: o.year, m: o.month, d: o.day, h: o.hour, mi: o.minute, s: o.second }
  },
  utc(y, m, d, h = 0, mi = 0) {
    const want = Date.UTC(y, m - 1, d, h, mi)
    let t = want
    for (let i = 0; i < 3; i++) { const p = this.parts(t); t += want - Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) }
    return t
  },
  midnight(t) { const p = this.parts(t); return this.utc(p.y, p.m, p.d) },
  addDays(t, n) { const p = this.parts(t); return this.utc(p.y, p.m, p.d + n, p.h, p.mi) },
}
const p2 = n => String(n).padStart(2, "0")
const WEEK = "日一二三四五六"
const weekday = t => { const p = TZ.parts(t); return WEEK[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()] }
const hm = t => { if (t == null) return "—"; const p = TZ.parts(Math.round(t / MIN) * MIN); return `${p2(p.h)}:${p2(p.mi)}` }
const md = t => { const p = TZ.parts(t); return `${p.m}/${p.d}（${weekday(t)}）` }
const ymd = t => { const p = TZ.parts(t); return `${p.y}/${p.m}/${p.d}（${weekday(t)}）` }
const isoDay = t => { const p = TZ.parts(t); return `${p.y}-${p2(p.m)}-${p2(p.d)}` }

// ── 天體位置 ──
const GC = [17.7611, -29.0078]     // 銀河中心 J2000
const eqVec = (ra, dec) => { const c = Math.cos(dec * D2R); return [c * Math.cos(ra * 15 * D2R), c * Math.sin(ra * 15 * D2R), Math.sin(dec * D2R)] }
const observer = p => new Astronomy.Observer(p.lat, p.lon, p.elev || 0)
function bodyPos(body, t, o, refract = true) {
  const d = new Date(t), e = Astronomy.Equator(body, d, o, true, true)
  const h = Astronomy.Horizon(d, o, e.ra, e.dec, refract ? "normal" : null)
  return { az: h.azimuth, alt: h.altitude, km: e.dist * AU, dec: e.dec }
}
const skyMatrix = (t, o) => Astronomy.Rotation_EQJ_HOR(Astronomy.MakeTime(new Date(t)), o).rot
function starPos(rot, v) {          // rot: J2000 → 地平（x 北、y 西、z 天頂）
  const x = rot[0][0] * v[0] + rot[1][0] * v[1] + rot[2][0] * v[2]
  const y = rot[0][1] * v[0] + rot[1][1] * v[1] + rot[2][1] * v[2]
  const z = rot[0][2] * v[0] + rot[1][2] * v[1] + rot[2][2] * v[2]
  return { az: mod(Math.atan2(-y, x) * R2D, 360), alt: Math.asin(clamp(z, -1, 1)) * R2D }
}
const GCV = eqVec(...GC)
const corePos = (t, o) => starPos(skyMatrix(t, o), GCV)
const posOf = (body, t, o) => body === "Core" ? corePos(t, o) : bodyPos(body, t, o)
const moonDiameter = km => 2 * Math.asin(1737.4 / km) * R2D

// 銀河帶：銀經每 3 度一點（銀緯 0），寬度與亮度依離銀心遠近
let _mw
function milkyWay() {
  if (_mw) return _mw
  const g = Astronomy.Rotation_GAL_EQJ().rot
  return _mw = Array.from({ length: 121 }, (_, i) => {
    const l = (i * 3 - 180) * D2R, v = [Math.cos(l), Math.sin(l), 0]
    const e = [0, 1, 2].map(k => g[0][k] * v[0] + g[1][k] * v[1] + g[2][k] * v[2])
    const c = Math.abs(i * 3 - 180)
    return { v: e, l: i * 3 - 180, b: 0.25 + 0.75 * Math.exp(-((c / 45) ** 2)) }
  })
}

const PHASES = { day: "日間", golden: "黃金時刻", blue: "藍調時刻", nautical: "航海曙暮光", astro: "天文曙暮光", night: "夜晚" }
const lightPhase = a => a >= 6 ? "day" : a >= -4 ? "golden" : a >= -6 ? "blue" : a >= -12 ? "nautical" : a >= -18 ? "astro" : "night"
const DIRS = ["北", "北北東", "東北", "東北東", "東", "東南東", "東南", "南南東", "南", "南南西", "西南", "西南西", "西", "西北西", "西北", "北北西"]
const dir16 = az => DIRS[Math.round(az / 22.5) % 16]
const deg = (v, n = 0) => (v < 0 && +v.toFixed(n) !== 0 ? "−" : "") + Math.abs(v).toFixed(n) + "°"

// ── 一天的完整資料（以地點的日期為界）──
const _days = new Map()
function dayInfo(t, place) {
  const t0 = TZ.midnight(t), key = [t0, place.lat.toFixed(4), place.lon.toFixed(4), Math.round(place.elev || 0), TZ.zone].join()
  if (_days.has(key)) return _days.get(key)
  const p = TZ.parts(t0), t1 = TZ.utc(p.y, p.m, p.d + 1), o = observer(place), d0 = new Date(t0), span = (t1 - t0) / DAY
  const at = r => r && r.date.getTime() < t1 ? r.date.getTime() : null
  const sunAlt = (dir, a) => at(Astronomy.SearchAltitude("Sun", o, dir, d0, span, a))
  const rs = (b, dir) => at(Astronomy.SearchRiseSet(b, o, dir, d0, span))
  const sun = { rise: rs("Sun", 1), set: rs("Sun", -1), noon: at(Astronomy.SearchHourAngle("Sun", o, 0, d0).time) }
  for (const [k, a] of [["astro", -18], ["naut", -12], ["blue", -6], ["gold", -4], ["day", 6]]) { sun[k + "Up"] = sunAlt(1, a); sun[k + "Dn"] = sunAlt(-1, a) }
  const moon = { rise: rs("Moon", 1), set: rs("Moon", -1), top: at(Astronomy.SearchHourAngle("Moon", o, 0, d0).time) }
  const track = []
  for (let i = 0; i <= 96; i++) {
    const x = t0 + (t1 - t0) * i / 96
    track.push({ t: x, sun: bodyPos("Sun", x, o), moon: bodyPos("Moon", x, o), core: corePos(x, o) })
  }
  const info = { t0, t1, sun, moon, track }
  if (_days.size > 40) _days.clear()
  _days.set(key, info)
  return info
}
function moonPhase(t) {
  const d = new Date(t), a = Astronomy.MoonPhase(d), i = Astronomy.Illumination("Moon", d)
  const q = a / 90, r = Math.round(q), main = Math.abs(q - r) < 0.08
  const name = main ? ["新月", "上弦月", "滿月", "下弦月"][r % 4] : ["眉月", "盈凸月", "虧凸月", "殘月"][Math.floor(q) % 4]
  return { angle: a, lit: i.phase_fraction, name, km: i.geo_dist * AU }
}
// 當晚（正午到隔日正午）銀河核心的可拍時段：太陽 < -18°、核心 > 5°
function coreWindow(t, place) {
  const p = TZ.parts(t), a = TZ.utc(p.y, p.m, p.d, 12), b = TZ.utc(p.y, p.m, p.d + 1, 12), o = observer(place), step = 5 * MIN
  let start = null, end = null, best = null, moonUp = 0, n = 0, dark = 0
  for (let x = a; x <= b; x += step) {
    if (bodyPos("Sun", x, o, false).alt > -18) continue
    dark++
    const c = corePos(x, o)
    if (c.alt < 5) continue
    start ??= x; end = x; n++
    if (!best || c.alt > best.alt) best = { t: x, ...c }
    if (bodyPos("Moon", x, o).alt > 0) moonUp++
  }
  return { start, end, best, dark: dark * 5 / 60, moonShare: n ? moonUp / n : 0 }
}

// 海面地平線的俯角：目標頂端低於它就會被地球擋住
const horizonDip = cam => 0.0293 * Math.sqrt(Math.max(0, (cam.elev || 0) + 1.6))

// ── 尋找時機：天體通過指定方位、且高度在範圍內的時刻 ──
async function findAlignments({ body, place, az, altMin, altMax, from, days, light, minLit }, progress, alive = () => true) {
  const o = observer(place), out = [], step = 20 * MIN, end = from + days * DAY
  const diff = t => wrap180(posOf(body, t, o).az - az)
  let a = diff(from), n = 0
  for (let t = from; t < end; t += step) {
    const b = diff(t + step)
    if ((a < 0) !== (b < 0) && Math.abs(a) < 90 && Math.abs(b) < 90) {
      let lo = t, hi = t + step
      for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if ((diff(m) < 0) === (a < 0)) lo = m; else hi = m }
      const x = (lo + hi) / 2, pos = posOf(body, x, o)
      if (pos.alt >= altMin && pos.alt <= altMax) {
        const phase = lightPhase(bodyPos("Sun", x, o, false).alt), mp = body === "Moon" ? moonPhase(x) : null
        const okLight = !light || (light === "dark" ? phase === "night" : light === "soft" ? ["golden", "blue"].includes(phase) : phase === light)
        if (okLight && (!mp || mp.lit * 100 >= (minLit || 0))) out.push({ t: x, alt: pos.alt, phase, moon: mp })
      }
    }
    a = b
    if (++n % 360 === 0) { progress((t - from) / (end - from), out); await new Promise(r => setTimeout(r)); if (!alive()) return null }
  }
  return out
}

// ── 大地計算 ──
const EARTH = 6371008.8
function bearing(a, b) {
  const p1 = a.lat * D2R, p2_ = b.lat * D2R, dl = (b.lon - a.lon) * D2R
  return mod(Math.atan2(Math.sin(dl) * Math.cos(p2_), Math.cos(p1) * Math.sin(p2_) - Math.sin(p1) * Math.cos(p2_) * Math.cos(dl)) * R2D, 360)
}
function distance(a, b) {
  const s = Math.sin((b.lat - a.lat) * D2R / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin((b.lon - a.lon) * D2R / 2) ** 2
  return 2 * EARTH * Math.asin(Math.sqrt(s))
}
function destination(a, brg, m) {
  const d = m / EARTH, p = a.lat * D2R, q = brg * D2R
  const la = Math.asin(Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(q))
  const lo = a.lon * D2R + Math.atan2(Math.sin(q) * Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(la))
  return { lat: la * R2D, lon: wrap180(lo * R2D) }
}
// 目標頂端的仰角：含地球曲率與地面折射（k = 0.13）
function targetAngle(cam, tgt) {
  const d = distance(cam, tgt)
  if (d < 1) return 0
  const eye = (cam.elev || 0) + 1.6, top = (tgt.elev || 0) + (tgt.height || 0)
  return Math.atan2(top - eye - d * d * (1 - 0.13) / (2 * EARTH), d) * R2D
}
function declination(lat, lon) {
  const y = clamp((lat + 80) / 10, 0, 15.999), x = clamp((lon + 180) / 10, 0, 35.999), i = Math.floor(y), j = Math.floor(x), v = (a, b) => DECL[a * 37 + b]
  const mix = (a, b, k) => a + wrap180(b - a) * k
  return wrap180(mix(mix(v(i, j), v(i, j + 1), x - j), mix(v(i + 1, j), v(i + 1, j + 1), x - j), y - i))
}
