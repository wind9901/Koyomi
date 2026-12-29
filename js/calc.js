// 攝影計算（純函數）
const CAMS = {
  q343: { n: "Leica Q3 43", w: 36, h: 24, px: 9520, fixed: 43, f: [43, 60, 75, 90, 120, 150], minN: 2, maxN: 16, mb: 70, mech: 1 / 2000, max: 120 },
  q3: { n: "Leica Q3", w: 36, h: 24, px: 9520, fixed: 28, f: [28, 35, 50, 75, 90], minN: 1.7, maxN: 16, mb: 70, mech: 1 / 2000, max: 120 },
  ff24: { n: "全片幅 24MP", w: 36, h: 24, px: 6000, minN: 1.2, maxN: 22, mb: 30 },
  ff45: { n: "全片幅 45MP", w: 36, h: 24, px: 8256, minN: 1.2, maxN: 22, mb: 50 },
  ff61: { n: "全片幅 61MP", w: 36, h: 24, px: 9504, minN: 1.2, maxN: 22, mb: 70 },
  apsc: { n: "APS-C 26MP", w: 23.5, h: 15.6, px: 6240, minN: 1.2, maxN: 22, mb: 30 },
  mft: { n: "M4/3 20MP", w: 17.3, h: 13, px: 5184, minN: 1.2, maxN: 22, mb: 22 },
}
const FOCALS = [10, 12, 14, 16, 18, 20, 24, 28, 35, 40, 43, 50, 60, 70, 85, 100, 135, 150, 200, 300, 400, 500, 600, 800]
const APERTURES = [1.2, 1.4, 1.7, 2, 2.2, 2.5, 2.8, 3.2, 3.5, 4, 4.5, 5, 5.6, 6.3, 7.1, 8, 9, 10, 11, 13, 14, 16, 18, 20, 22]
const ISOS = [50, 100, 125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250, 1600, 2000, 2500, 3200, 4000, 5000, 6400, 8000, 10000, 12800, 16000, 20000, 25600]
const FAST = [16000, 13000, 10000, 8000, 6400, 5000, 4000, 3200, 2500, 2000, 1600, 1250, 1000, 800, 640, 500, 400, 320, 250, 200, 160, 125, 100, 80, 60, 50, 40, 30, 25, 20, 15, 13, 10, 8, 6, 5, 4, 3, 2.5, 2]
const SLOW = [0.6, 0.8, 1, 1.3, 1.6, 2, 2.5, 3, 4, 5, 6, 8, 10, 13, 15, 20, 25, 30]
const SHUTTERS = [...FAST.map(d => ({ v: 1 / d, label: `1/${d}` })), ...SLOW.map(s => ({ v: s, label: `${s}s` }))]
// 標稱值對應的精確值（1/3 級），避免累積誤差
const third = (v, base = 1) => base * 2 ** (Math.round(Math.log2(v / base) * 3) / 3)
const trueN = n => Math.sqrt(2) ** (Math.round(Math.log2(n * n) * 3) / 3)
const trueT = t => third(t)
const DISTANCES = [0.27, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.5, 1.8, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 40, 50, 70, 100, 200, 500]

function fmtTime(s) {
  if (!isFinite(s)) return "—"
  if (s < 0.45) return `1/${nominalFast(1 / s)}`
  if (s < 10) return `${+s.toFixed(1)} 秒`
  if (s < 60) return `${Math.round(s)} 秒`
  s = Math.round(s)
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = s % 60
  return h ? `${h} 小時 ${m} 分` : r ? `${m} 分 ${r} 秒` : `${m} 分`
}
const nominalFast = d => d > 20000 ? Math.round(d / 1000) * 1000 : FAST.reduce((a, b) => Math.abs(Math.log(b / d)) < Math.abs(Math.log(a / d)) ? b : a)
function fmtDist(m) {
  if (!isFinite(m)) return "∞"
  if (m < 1) return `${(m * 100).toFixed(m < 0.1 ? 1 : 0)} cm`
  if (m < 10) return `${m.toFixed(2)} m`
  if (m < 100) return `${m.toFixed(1)} m`
  if (m < 10000) return `${Math.round(m).toLocaleString("en-US")} m`
  return `${(m / 1000).toFixed(1)} km`
}

// 鏡頭設定 → 光學焦距、裁切、等效感光元件
function lens(cam, focal) {
  const f = cam.fixed || focal, crop = cam.fixed ? focal / cam.fixed : 1
  return { f, crop, w: cam.w / crop, h: cam.h / crop, coc: 0.03 * (cam.w / 36) / crop, px: cam.px / crop, pitch: cam.w * 1000 / cam.px, eq: focal * (cam.fixed ? 1 : 36 / cam.w) }
}
const eqShutter = (t, n0, i0, n1, i1, nd) => trueT(t) * (trueN(n1) / trueN(n0)) ** 2 * (third(i0, 100) / third(i1, 100)) * 2 ** nd
function dof(f, N, coc, s) {        // f, coc: mm；s: m
  const S = s * 1000, n = trueN(N), H = f * f / (n * coc) + f
  const near = S * (H - f) / (H + S - 2 * f), far = S < H ? S * (H - f) / (H - S) : Infinity
  return { H: H / 1000, near: near / 1000, far: far / 1000, total: (far - near) / 1000 }
}
const angle = (size, f) => 2 * Math.atan(size / (2 * f)) * R2D
const npf = (N, f, pitch, dec, k = 1) => k * (16.856 * trueN(N) + 0.0997 * f + 13.713 * pitch) / (f * Math.max(0.05, Math.cos(dec * D2R)))
const expFromEV = (ev, N, iso) => trueN(N) ** 2 / 2 ** ev * 100 / third(iso, 100)

const SCENES = [
  ["銀河、星空（無月）", -7], ["微弱極光", -6], ["滿月下的地景", -3], ["明亮極光、滿月雪景", -2], ["藍調時刻末", 2],
  ["城市夜景遠眺", 3], ["街燈下的街道", 5], ["室內燈光", 6], ["霓虹街道、夜市", 8], ["日落後的天空", 10],
  ["弦月月面", 12], ["陰天、晴天陰影、日落", 12], ["滿月月面、薄雲", 14], ["晴天直射", 15], ["晴天雪景、沙灘", 16],
]
