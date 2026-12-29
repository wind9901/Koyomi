// 構圖指南：主題、拍法、範例照片與構圖線
const GUIDES = [["", "無"], ["thirds", "三分"], ["center", "中央"], ["diag", "對角線"], ["tri", "三角形"], ["spiral", "螺旋"], ["frame", "框中框"], ["r169", "16:9"], ["r11", "1:1"]]
// 任意大小畫面的構圖線（SVG 路徑，示意圖、AR 與照片共用）
function guidePaths(k, W, H) {
  const l = (a, b, c, d) => `M${a * W} ${b * H}L${c * W} ${d * H}`, box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`
  if (k === "thirds") return [l(1 / 3, 0, 1 / 3, 1), l(2 / 3, 0, 2 / 3, 1), l(0, 1 / 3, 1, 1 / 3), l(0, 2 / 3, 1, 2 / 3)]
  if (k === "center") return [l(.5, 0, .5, 1), l(0, .5, 1, .5)]
  if (k === "diag") { const f = (x, y, dx, dy) => { const t = (x * dx + y * dy) / (dx * dx + dy * dy); return [t * dx, t * dy] }, [a, b] = f(W, 0, W, H); return [l(0, 0, 1, 1), l(1, 0, 0, 1), `M${W} 0L${a} ${b}`, `M0 ${H}L${W - a} ${H - b}`] }
  if (k === "tri") return [`M${W * .5} ${H * .16}L${W * .86} ${H * .86}H${W * .14}Z`]
  if (k === "frame") return [box(W * .16, H * .14, W * .68, H * .72)]
  if (k === "r169" || k === "r11") { const r = k === "r11" ? 1 : W > H ? 16 / 9 : 9 / 16, w = Math.min(W, H * r), h = w / r; return [box((W - w) / 2, (H - h) / 2, w, h)] }
  if (k === "spiral") {
    // 黃金矩形逐次切出正方形，拉伸到畫面比例；直幅時轉置
    const G = (1 + Math.sqrt(5)) / 2, port = H > W, sx = (port ? H : W) / G, sy = port ? W : H, pt = (x, y) => port ? `${y * sy} ${x * sx}` : `${x * sx} ${y * sy}`
    let x = 0, y = 0, w = G, h = 1, d = `M${pt(0, 1)}`; const sq = []
    for (let i = 0; i < 8; i++) {
      const s = Math.min(w, h), m = i % 4, arc = (ex, ey) => d += `A${port ? s * sy : s * sx} ${port ? s * sx : s * sy} 0 0 ${port ? 0 : 1} ${pt(ex, ey)}`
      if (m === 0) { arc(x + s, y); sq.push(`M${pt(x + s, y)}L${pt(x + s, y + h)}`); x += s; w -= s }
      else if (m === 1) { arc(x + w, y + s); sq.push(`M${pt(x, y + s)}L${pt(x + w, y + s)}`); y += s; h -= s }
      else if (m === 2) { arc(x + w - s, y + h); sq.push(`M${pt(x + w - s, y)}L${pt(x + w - s, y + h)}`); w -= s }
      else { arc(x, y + h - s); sq.push(`M${pt(x, y + h - s)}L${pt(x + w, y + h - s)}`); h -= s }
    }
    return [d, ...sq.slice(0, 5)]
  }
  return []
}

// ── 示意圖的零件（橫幅 300×200、直幅 200×300）──
let _gid = 0
const Q = {
  r: (x, y, w, h, c, e = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" ${e}/>`,
  c: (x, y, r, c, e = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${e}/>`,
  e: (x, y, a, b, c, e = "") => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" ${e}/>`,
  p: (d, c, e = "") => `<path d="${d}" fill="${c}" ${e}/>`,
  l: (d, c, w = 2, e = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${e}/>`,
  sky(W, H, ...cs) { const i = "g" + ++_gid; return `<linearGradient id="${i}" x2="0" y2="1">${cs.map((c, k) => `<stop offset="${k / (cs.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>` + Q.r(0, 0, W, H, `url(#${i})`) },
  man(x, y, h, c = "#c8452b", o = {}) {
    const k = o.kid ? .11 : .078, r = h * k, s = o.skin || "#efc3a0", q = v => +(v * h).toFixed(2), sh = 1 - 2 * k - .02
    if (o.flat) return Q.c(x, y - h + r, r, c) + Q.p(`M${x - q(.12)} ${y - q(sh - .04)}q${q(.12)} ${-q(.07)} ${q(.24)} 0l${q(.02)} ${q(.38)}h${-q(.28)}Z`, c) + Q.r(x - q(.1), y - q(.5), q(.085), q(.5), c) + Q.r(x + q(.015), y - q(.5), q(.085), q(.5), c)
    return Q.r(x - q(.095), y - q(.48), q(.08), q(.48), o.leg || "#2c3444", `rx="${q(.02)}"`) + Q.r(x + q(.015), y - q(.48), q(.08), q(.48), o.leg || "#2c3444", `rx="${q(.02)}"`) + Q.p(`M${x - q(.12)} ${y - q(sh - .04)}q${q(.12)} ${-q(.07)} ${q(.24)} 0l${q(.025)} ${q(.4)}h${-q(.29)}Z`, c) + Q.c(x, y - h + r, r, o.back ? o.hair || "#33251e" : s) + (o.back ? "" : Q.p(`M${x - r * 1.05} ${y - h + r}a${r * 1.05} ${r * 1.05} 0 0 1 ${r * 2.1} 0q${-r} ${-r * .7} ${-r * 2.1} 0Z`, o.hair || "#33251e"))
  },
  tree: (x, y, h, c) => Q.l(`M${x} ${y}V${y - h * .6}M${x} ${y - h * .35}L${x + h * .15} ${y - h * .55}`, "#4a3a30", h * .05) + Q.c(x, y - h * .72, h * .28, c) + Q.c(x - h * .2, y - h * .55, h * .19, c) + Q.c(x + h * .2, y - h * .56, h * .2, c),
  cam: (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">` + Q.r(-11, -7, 22, 14, "#15171a", 'rx="2"') + Q.c(0, 0, 5, "#59616e") + Q.r(4, -10, 5, 4, "#15171a") + "</g>",
}
const H_ = (...a) => ["h", a.join("")], V_ = (...a) => ["v", a.join("")]

// 每個主題：設定（eq 為等效焦距）、光線、常見失誤、拍法。拍法的 ov 是示意圖上的重點線
const THEMES = [
  { id: "portrait", n: "人像", tip: "先看背景乾不乾淨，再看人。", eq: 75, N: 2, t: "1/250 以上", iso: "自動", ev: "0", light: "gold", tools: [["comp", "算站位", { h: .6, fill: 75, ori: "v" }], ["dof", "看景深", { s: 2 }]],
    bad: ["在關節處裁切，像是脖子、手肘、膝蓋、腳踝。改裁在大腿或上臂中段。", "樹枝、電線桿或地平線剛好穿過頭部。左右移一步就能避開。", "43mm 貼很近拍臉，鼻子會顯大。退後一點再裁切。"],
    r: [
      { n: "眼睛放在上三分線", g: "thirds", ph: "v", by: "Jeremy Bishop", ov: "M0 100H200", why: "看照片的人會先找眼睛，放高一點，畫面就有重心。", how: ["直拍，讓離鏡頭較近的眼睛落在上方三分線。", "頭頂只留一點空間，不要把臉放在正中央。", "對焦在較近的那隻眼睛。"] },
      { n: "視線前方留空間", g: "thirds", ph: "h", by: "Aleks Dahlberg", ov: "M146 92H262M250 84L263 92L250 100", why: "人看向哪裡，觀眾就跟著看過去。前方留白會有呼吸感，擠在邊緣則顯得壓迫。", how: ["橫拍，人放在左或右三分之一。", "空間留在臉朝向的那一側。", "想表現緊張或孤立時，可以故意反過來。"] },
      { n: "環境人像", g: "thirds", ph: "h", by: "Uğur Gürcüoğlu", ov: "M120 40H276V197H120Z", why: "把工作的地方、家裡或街道一起拍進來，環境會說出這個人是誰。", how: ["退後一步，讓環境至少佔畫面的一半。", "光圈縮到 f/4 至 f/5.6，讓背景看得出是哪裡。", "拿掉和故事無關的雜物。"], N: 4 },
      { n: "用前景框住人", g: "frame", ph: "h", by: "Allef Vinicius", ov: "M74 34H190V178H74Z", why: "模糊的葉子、窗框或門框能遮住雜物，也把視線推向人。", how: ["鏡頭貼近樹葉或窗邊，人站遠一點。", "開大光圈，前景就會化成色塊。", "確認對焦在人身上，不是前景。"] },
    ] },
  { id: "kids", n: "孩子與家庭", tip: "蹲下來，拍互動，不要一直喊看鏡頭。", eq: 43, N: 2.8, t: "1/500 以上", iso: "自動", ev: "0", light: "gold", tools: [["comp", "算站位", { h: 1.2, fill: 65, ori: "v" }], ["dof", "看景深", { s: 2 }]],
    bad: ["站著往下拍，孩子頭大腳小，背景只剩地板。", "快門太慢，手腳糊掉。跑跳時用 1/1000。", "等笑容才按快門。低頭專心的樣子往往更好看。"],
    r: [
      { n: "蹲到孩子的高度", g: "thirds", s: () => H_(Q.sky(300, 200, "#bfe0ee", "#e8f2e4"), Q.r(0, 128, 300, 72, "#9cc27a"), Q.tree(272, 134, 92, "#5f9a55"), Q.tree(36, 132, 60, "#7bb069"), Q.man(112, 184, 104, "#f0b429", { kid: 1, leg: "#4a6fa5" }), Q.c(176, 172, 13, "#e4572e"), Q.cam(222, 104, 1.3)), ov: "M204 104H132M140 97l-9 7 9 7", why: "鏡頭和眼睛一樣高，就進入孩子的世界，背景也會變成天空和樹。", how: ["單膝跪地，鏡頭對齊孩子的眼睛。", "讓孩子做事，不要站好。", "用連拍，挑動作最開的一張。"] },
      { n: "三個人排成三角形", g: "tri", s: () => H_(Q.sky(300, 200, "#f3e2cf", "#eccfae"), Q.r(0, 160, 300, 40, "#cfa27c"), Q.man(122, 186, 142, "#33506b"), Q.man(188, 186, 128, "#c8452b", { hair: "#5b3a26" }), Q.man(154, 186, 84, "#f0b429", { kid: 1, leg: "#4a6fa5" })), ov: "M122 40L232 188H76Z", why: "頭排成一直線像證件照，高低錯開才有家人的感覺。", how: ["請大人坐下、蹲下，或把孩子抱起來。", "讓身體互相碰到，縮小空隙。", "光圈縮到 f/4 以上，前後的臉才都清楚。"], N: 4 },
      { n: "小小的人，大大的世界", g: "thirds", s: () => H_(Q.sky(300, 200, "#7fc0e0", "#d8eef2"), Q.p("M0 150Q80 118 170 140T300 126V200H0Z", "#e7d7a8"), Q.r(0, 128, 300, 8, "#4d9fc0", 'opacity=".55"'), Q.man(204, 164, 34, "#e4572e", { kid: 1, back: 1 }), Q.e(70, 46, 34, 9, "#fff", 'opacity=".9"'), Q.e(96, 40, 22, 8, "#fff", 'opacity=".9"')), ov: "M190 126H218V168H190Z", why: "孩子在大場景裡很小，照片就有了探險的味道，長大後看特別有感覺。", how: ["退後，讓孩子只佔畫面高度的五分之一。", "找乾淨的背景，像沙灘、雪地、草原。", "讓衣服顏色和背景有對比。"] },
      { n: "拍背影和他看到的東西", g: "center", s: () => H_(Q.sky(300, 200, "#1f3553", "#2f6d8c"), Q.r(20, 14, 260, 132, "#3f9cb5"), Q.p("M70 70q26-22 52 0q-26 22-52 0ZM66 58l12 12-12 12Z", "#f2a541"), Q.p("M190 44q20-16 40 0q-20 16-40 0ZM234 34l-8 10 8 10Z", "#f7e08b"), Q.p("M196 104q16-12 32 0q-16 12-32 0ZM232 96l-7 8 7 8Z", "#ef6f53"), Q.r(0, 146, 300, 54, "#16263a"), Q.man(132, 190, 88, "#101a28", { kid: 1, flat: 1 }), Q.man(172, 190, 72, "#101a28", { kid: 1, flat: 1 })), ov: "M150 118V40M142 52l8-13 8 13", why: "看得到孩子在看什麼，比正面笑臉更有故事，也能保護隱私。", how: ["站在正後方，讓人剪影壓在亮的地方。", "水族館、車窗、煙火都適合。", "對亮處測光，人自然變暗。"] },
    ] },
  { id: "land", n: "風景", tip: "想清楚哪裡是主角，再決定天空留多少。", eq: 28, N: 8, t: "上腳架就不限", iso: "100", ev: "0", light: "gold", tools: [["hyper", "查超焦距"], ["exp", "算 ND 快門"]],
    bad: ["地平線歪掉。開啟相機的水平儀。", "什麼都想拍進來，結果沒有主角。拿掉一樣東西再看看。", "一到就拍。先走一圈，蹲低和站高各試一次。"],
    r: [
      { n: "前景、中景、遠景", g: "thirds", ph: "h", by: "Ales Krivec", ov: "M8 150H292M8 98H292M8 52H292", why: "三層距離疊在一起，平面的照片就有了深度。", how: ["找一塊石頭、花或水窪當前景，蹲低靠近。", "用 f/8 到 f/11，對焦在超焦距。", "讓前景的線條指向遠方的主角。"] },
      { n: "用線條帶進畫面", g: "diag", ph: "h", by: "Ján Jakub Naništa", ov: "M98 200C88 180 62 166 80 153C91 146 96 143 97 139", why: "路、溪流、柵欄會牽著眼睛走到主角。", how: ["站到線條的起點，讓它從畫面角落進來。", "線的盡頭要有東西，一座山或一棟房子。", "S 形比直線柔和，直線比較有力。"] },
      { n: "地平線放高或放低", g: "thirds", ph: "h", by: "Grace Caadiang", ov: "M0 133H300", why: "放在正中間會把畫面切成兩半，看的人不知道該看哪裡。", how: ["雲好看，地平線放在下三分線。", "地面好看，放在上三分線。", "只有倒影對稱時，才放正中央。"] },
      { n: "放一個人當比例尺", g: "thirds", ph: "h", by: "Jakob Owens", ov: "M136 144H170V198H136Z", why: "瀑布、懸崖有多大，沒有人在旁邊就看不出來。", how: ["請人站到安全的地方，衣服顏色和背景要分得開。", "人要很小，而且背景乾淨。", "讓人看向風景，不要看鏡頭。"] },
    ] },
  { id: "snow", n: "雪景", tip: "雪是最大的留白，東西越少越好看。", eq: 50, N: 8, t: "1/250 以上", iso: "100–400", ev: "+0.7 到 +1", light: "gold", tools: [["exp", "等效曝光"], ["comp", "算站位", { h: 1.7, fill: 30, ori: "h" }]],
    bad: ["照相機的測光，雪拍成灰色。加 0.7 到 1 級曝光。", "雪地已經被踩亂才拍。先拍再走進去。", "回到室內馬上拿出相機會結露。先留在包裡回溫。"],
    r: [
      { n: "一棵樹，其他都留白", g: "thirds", ph: "h", by: "Brigitta Schneiter", ov: "M200 46V153M20 153H280", why: "大片空白讓主角更突出，也傳達安靜和寒冷。", how: ["找落單的樹、小屋或柵欄。", "主角放在三分線上，其他什麼都不要。", "陰天時雪和天空會融在一起，效果更好。"] },
      { n: "只留一個顏色", g: "thirds", ph: "h", by: "Pete Bellis", ov: "M156 116H186V138H156Z", why: "雪地幾乎沒有顏色，一件紅外套或一扇暖黃的窗會馬上抓住視線。", how: ["請被拍的人穿紅、黃或橘色，只有口紅或圍巾也夠。", "檢查畫面裡沒有第二個鮮豔的東西。", "傍晚的燈光配藍色的雪也很好。"] },
      { n: "低角度的光拉出層次", g: "diag", ph: "h", by: "Jaxon Stevens", ov: "M38 116C70 128 108 138 110 148C104 160 84 160 88 165C104 174 120 180 126 190", why: "太陽低的時候從旁邊照，雪面起伏和影子才會出現。正午拍只剩一片白。", how: ["在日出後或日落前一小時拍。", "讓太陽在你的左邊或右邊，不要在背後。", "讓影子或河岸斜著穿過畫面。"] },
      { n: "用深色背景襯出落雪", g: "thirds", ph: "h", by: "freestocks.org", ov: "M6 26H136V128H6Z", why: "白雪落在白天空前面看不見，背景要夠暗才會浮出來。", how: ["以樹林、深色房子或夜空當背景。", "1/250 秒拍出雪點，1/30 秒拍出雪絲。", "開小閃燈，近處的雪會變成大光點。"] },
    ] },
  { id: "sunset", n: "日出日落", tip: "太陽是背景，還需要一個主角。", eq: 43, N: 8, t: "依測光", iso: "100", ev: "−0.7", light: "gold", tools: [["fov", "太陽、月亮有多大"], ["exp", "算 ND 快門"]],
    bad: ["太陽下山就收工。之後 15 分鐘的天色常常更好。", "畫面只有天空和太陽，沒有主角。", "太陽還高時用光學觀景窗直視它，會傷眼睛。"],
    r: [
      { n: "剪影", g: "thirds", ph: "h", by: "Igor Kasalovic", ov: "M100 55H135V148H100Z", why: "人變成黑色輪廓，姿勢和形狀就是全部。", how: ["對天空測光，讓人自然變暗。", "手腳分開，輪廓才看得懂。", "鏡頭放低，讓人整個襯在天空上。"] },
      { n: "太陽放在三分點", g: "thirds", ph: "h", by: "Cody Weiher", ov: "M193 0V200M0 66H300", why: "太陽偏一邊，另一邊就能放船、樹或人，兩者會互相平衡。", how: ["太陽放右邊，主角就放左邊。", "縮到 f/11 至 f/16，太陽會出現星芒。", "太陽碰到地平線前後幾分鐘最好拍。"] },
      { n: "倒影對稱", g: "center", ph: "h", by: "Johannes Plenio", ov: "M0 100H300", why: "水面平靜時，上下對稱會很有力。這是地平線放中間的好時機。", how: ["清晨風最小，水面最平。", "鏡頭放低，貼近水面。", "雨後的水窪也能拍出倒影。"] },
      { n: "轉身看背後", g: "thirds", ph: "h", by: "Nathan Anderson", ov: "M41 111L120 88L155 85L202 103L267 85L300 95", why: "夕陽會把對面的山、雲和建築染成粉紅色，通常沒有人在拍。", how: ["太陽下山前後，每五分鐘回頭看一次。", "滿月前後，月亮會在日落時從對面升起。", "用較長焦段把染色的部分裁近。"] },
    ] },
  { id: "stars", n: "星空銀河", tip: "地景決定照片好不好看，星空決定亮不亮。", eq: 24, N: 2, t: "依星點上限", iso: "3200–6400", ev: "0", light: "night", tools: [["spot", "星點快門上限"], ["trail", "模擬星軌"], ["scene", "查起始曝光", { s: 0, iso: 6400 }]],
    bad: ["自動對焦找不到星星。手動對焦，放大看亮星，調到最小。", "忘了關手機螢幕和頭燈，毀了自己和別人的夜視。", "只拍星星，沒有地景。先在天黑前找好前景。"],
    r: [
      { n: "銀河配一個地面主角", g: "thirds", ph: "h", by: "Allen Cai", ov: "M67 0C80 45 84 90 92 134M156 94V168", why: "銀河像一道光落在燈塔、樹或小屋上，天和地就連起來了。", how: ["用「規劃」查銀河核心幾點走到主角旁邊或上方。", "橫拍讓兩者並排，直拍讓銀河立在主角上方。", "地景和星空可以分開曝光再合成。"] },
      { n: "地面只留一小條", g: "thirds", ph: "h", by: "Rodrigo Soares", ov: "M0 168H300", why: "晚上地面多半是黑的，留太多只會佔掉星空。", how: ["把地平線壓到畫面下方四分之一以內。", "用山形或樹的輪廓當邊界。", "試拍一張看黑色面積，再調整角度。"] },
      { n: "人站在星空下", g: "thirds", ph: "h", by: "Greg Rakozy", ov: "M70 54H156V198H70Z", why: "有人在，星空就有了大小，也有了故事。", how: ["請人站在稜線上，整個輪廓襯著天空。", "曝光時完全不動，頭燈只亮一兩秒。", "退後讓人變小，星空會更大；貼近拍背影，人就是主角。"] },
      { n: "北極星同心圓", g: "center", ph: "h", by: "Nathan Anderson", ov: "M153 102m-26 0a26 26 0 1 0 52 0a26 26 0 1 0-52 0M153 102m-62 0a62 62 0 1 0 124 0a62 62 0 1 0-124 0", why: "星星繞著北極星轉，圓心正下方放主角，所有線條都會指向它。", how: ["用 AR 找到北極星，再移動自己對齊主角。", "連拍一小時以上，每張 30 秒，後製疊起來。", "先用「星軌模擬」看弧度夠不夠長。"] },
    ] },
  { id: "night", n: "城市夜景", tip: "最好的夜景在天還沒全黑的時候。", eq: 35, N: 8, t: "1 到 15 秒", iso: "100", ev: "−0.3", light: "blue", tools: [["exp", "等效曝光"], ["scene", "查起始曝光", { s: 5, iso: 100 }]],
    bad: ["天空全黑才開始拍，建築輪廓消失。", "上了腳架還開高 ISO。降到 100，讓快門變長。", "按快門時晃到。用 2 秒自拍。"],
    r: [
      { n: "等天空變深藍", g: "thirds", ph: "h", by: "Davide Cantelli", ov: "M244 18V90M0 90H300", why: "日落後約 20 到 40 分鐘，天空和燈光一樣亮，兩邊都有細節。", how: ["先查藍調時刻，提早 30 分鐘到。", "架好腳架，每兩分鐘拍一張。", "回家再挑天空和燈光最平衡的那張。"] },
      { n: "車軌當引導線", g: "diag", ph: "h", by: "Kyle Murfin", ov: "M89 200C130 182 186 168 180 142C174 120 150 108 120 94", why: "長曝光把車燈變成線，帶著眼睛走進城市。", how: ["站在天橋或安全的人行道，不要站車道。", "快門 8 到 15 秒，等一整批車經過。", "太亮就縮光圈，或加 ND。"] },
      { n: "雨後的倒影", g: "thirds", ph: "h", by: "Todd Diemer", ov: "M158 110H294V194H158Z", why: "濕的路面把招牌顏色加倍，平凡的街也會發光。", how: ["把相機放低，離水面越近倒影越完整。", "等撐傘的人走進顏色裡。", "手持時用 f/2，快門 1/125。"], N: 2 },
      { n: "讓一盞燈當主角", g: "thirds", ph: "h", by: "Khachik Simonian", ov: "M103 23L40 190H165Z", why: "黑暗會幫你藏起雜物，光照到哪裡，主角就在哪裡。", how: ["找到一處光，沒有人也能拍，有人走進來更好。", "對光照到的地方測光，讓四周全黑。", "手持用 f/2、ISO 1600 到 3200。"], N: 2 },
    ] },
  { id: "street", n: "街拍", tip: "先找好舞台，再等演員。", eq: 43, N: 8, t: "1/500 以上", iso: "自動", ev: "−0.3", light: "gold", tools: [["dof", "查區域對焦", { s: 3 }], ["hyper", "查超焦距"]],
    bad: ["邊走邊拍，什麼都差一點。找到好背景就停五分鐘。", "離太遠。再往前走兩步。", "拍到讓人難堪的畫面。對方介意就刪掉，並遵守當地規定。"],
    r: [
      { n: "等人走進光裡", g: "thirds", ph: "h", by: "Bulkan Evcimen", ov: "M137 0H230L160 126L142 160H95V76Z", why: "陽光從大樓縫隙照下來，就是天然的聚光燈。", how: ["找到明暗分明的地方，對亮處測光。", "先構好圖，等人走到光的中央。", "一個人最好，兩個人就等下一次。"] },
      { n: "框中框", g: "frame", ph: "h", by: "Himanshu Singh Gurjar", ov: "M71 42H229V136H71Z", why: "門、拱廊、車窗會把主角圈起來，也擋掉旁邊的雜亂。", how: ["退到門內或柱子後面，讓框填滿四周。", "對框裡的亮處測光，框會變成深色。", "主角不要碰到框的邊。"] },
      { n: "前中後都有內容", g: "thirds", ph: "h", by: "Henrique Félix", ov: "M242 110L121 114L142 60", why: "近處的背影、中間的路口、遠處的樓，一層一層把人帶進去。", how: ["站在人來人往的路口，不要跟著人走。", "用 f/8，把對焦固定在 3 公尺左右。", "等前後的人彼此不重疊的瞬間。"] },
      { n: "讓影子當主角", g: "center", ph: "h", by: "Redd Angelo", ov: "M111 108L148 134L180 95", why: "不拍臉，影子也能把關係說完。太陽低的時候，影子比人更有戲。", how: ["鏡頭往下壓，把臉留在畫面外。", "等影子彼此分開，形狀才看得懂。", "日出後或日落前兩小時影子最長。"] },
    ] },
  { id: "arch", n: "建築", tip: "先站正，再考慮變化。", eq: 28, N: 8, t: "依測光", iso: "100–400", ev: "0", light: "blue", tools: [["comp", "算站位", { h: 20, fill: 80, ori: "v" }], ["fov", "看拍得進多寬"]],
    bad: ["相機稍微往上仰，柱子變歪。要嘛完全水平，要嘛大膽仰拍。", "偏離中軸一點點，對稱就毀了。用腳步微調。", "正面順光，牆面沒有立體感。等側光。"],
    r: [
      { n: "站在中軸線上", g: "center", ph: "v", by: "Harry Sandhu", ov: "M100 0V300", why: "對稱的建築就該對稱地拍，莊重又安定。", how: ["找到地磚或門的中線，站上去。", "左右對準就好，稍微仰拍也要維持中線垂直。", "檢查左右兩邊留的空間一樣寬。"] },
      { n: "抬頭看，線條匯聚", g: "tri", ph: "v", by: "Jonathan Denney", ov: "M0 210L41 104M100 300V104M200 207L163 104", why: "既然會變形，就把它變成主題。樓會像往天空衝。", how: ["走到大樓轉角下，把相機往上仰。", "讓轉角的稜線落在正中間，兩側對稱。", "起霧或雲低的日子，樓頂會消失在白色裡。"] },
      { n: "重複之中的不同", g: "thirds", ph: "h", by: "Loic Djim", ov: "M184 116H217V156H184Z", why: "整排窗戶會形成節奏，一扇亮著的窗就成了主角。", how: ["用長一點的焦段，讓窗戶填滿整個畫面。", "正對牆面，線條才會平行。", "找出不一樣的那一格，放在三分點。"], eq: 90 },
      { n: "用樓梯的曲線", g: "spiral", ph: "h", by: "chuttersnap", ov: "M217 80A105 97 0 0 1 8 90A78 60 0 0 1 164 101A60 52 0 0 1 44 119A44 44 0 0 1 131 131A32 30 0 0 1 72 134", why: "螺旋會把視線一圈一圈帶到中心。", how: ["從最頂層往下拍，或躺在底層往上拍。", "中心偏到畫面一側，更有動感。", "等一個人走上樓梯再按。"] },
    ] },
  { id: "food", n: "美食與靜物", tip: "靠窗坐，關掉頭頂的燈。", eq: 60, N: 4, t: "1/125 以上", iso: "自動", ev: "+0.3", light: "", tools: [["dof", "看景深", { s: .4 }], ["comp", "算站位", { h: .2, fill: 60, ori: "h" }]],
    bad: ["頭頂燈和窗光混在一起，白盤子變黃。", "手機或自己的影子蓋在餐點上。換個方向坐。", "光圈全開，只有一根麵清楚。縮到 f/4。"],
    r: [
      { n: "正上方俯拍", g: "thirds", ph: "h", by: "Anthony Delanoix", ov: "M100 0V200M200 0V200M0 67H300M0 133H300", why: "圓碗、方盤變成單純的圖形，適合整桌料理。", how: ["相機和桌面完全平行。", "主菜放在三分點，配角圍著它。", "留一點桌面，不要塞滿。"] },
      { n: "45 度，排成三角形", g: "tri", ph: "h", by: "PICSELI", ov: "M46 108L229 54L162 165Z", why: "這是坐在桌前看食物的角度，最自然。三個高度會讓畫面穩定。", how: ["高的放後面，矮的放前面。", "三樣東西不要排成一直線。", "對焦在主菜最前面的邊緣。"] },
      { n: "只拍一半", g: "diag", ph: "v", by: "Lizette Carrasco", ov: "M0 100C60 72 120 78 160 118C212 172 216 250 178 300", why: "把碗裁掉一部分，看的人會自己補完，也更看得到細節。", how: ["靠近，讓主菜超出畫面的一角。", "把最好看的配料留在三分點。", "裁就裁多一點，只切掉一點會像失誤。"] },
      { n: "窗光從旁邊來", g: "thirds", ph: "h", by: "Filipa Campos", ov: "M20 40L90 96M78 94l12 2-3-12", why: "側光讓熱氣、油亮和紋理都看得見。正面光和閃燈會把它們照平。", how: ["坐在窗邊，讓光從左後方或側面來。", "暗的那一側放張白紙反光。", "拍熱氣時，背景要暗。"] },
    ] },
]

// ── 畫面 ──
const isGuide = () => (S.tool || "").startsWith("g-")
const pickFocal = eq => { const c = cam(), f = c.f || FOCALS, e = x => c.fixed ? x : x * 36 / c.w; return f.reduce((a, b) => Math.abs(Math.log(e(b) / eq)) < Math.abs(Math.log(e(a) / eq)) ? b : a) }
const pickN = n => { const a = apertures(); return a[near(a, n)] }
THEMES.forEach(t => t.r.forEach((r, i) => { r.id = `${t.id}-${i + 1}` }))
// 有照片的拍法（ph 是方向）用 img/guide 裡的照片；其他用示意圖，也可以換成使用者自己的照片
const orient = r => r.ph || r.s()[0], mine = {}
function scene(r, lines = S.gl !== false, cls = "") {
  const own = mine[r.id], o = own ? "h" : orient(r), W = o === "h" ? 300 : 200, H = o === "h" ? 200 : 300
  const body = own || r.ph ? `<rect width="${W}" height="${H}" fill="#8886"/><image href="${own || `img/guide/${r.id}.webp`}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>` : r.s()[1]
  return `<svg class="scn ${o} ${cls}" viewBox="0 0 ${W} ${H}"${cls === "th" ? ' preserveAspectRatio="xMidYMid slice"' : ""} role="img" aria-label="${r.n}${own ? "，我的照片" : r.ph ? "範例照片" : "示意圖"}">${body}${lines ? `<g class="gl"><path d="${own ? guidePaths(r.g, W, H).join("") : r.ov}"/></g>` : ""}</svg>`
}
// 自己的範例照片縮小後存在這支手機（IndexedDB），不上傳
const mineDB = (mode, f) => new Promise((ok, no) => { const q = indexedDB.open("koyomi-guide", 1); q.onupgradeneeded = () => q.result.createObjectStore("ph"); q.onerror = () => no(q.error); q.onsuccess = () => { const d = q.result, x = d.transaction("ph", mode), r = f(x.objectStore("ph")); x.oncomplete = () => { d.close(); ok(r && r.result) }; x.onerror = x.onabort = () => { d.close(); no(x.error) } } })
async function loadMine() { try { const k = await mineDB("readonly", o => o.getAllKeys()), v = await mineDB("readonly", o => o.getAll()); k.forEach((x, i) => { mine[x] = v[i] }); if (k.length && S.tab === "tools" && (isGuide() || !S.tool) && S.tool !== "g-photo") renderTools() } catch (e) {} }
async function setMine(id, file) {
  const u = URL.createObjectURL(file)
  try {
    const im = new Image(); im.src = u; await im.decode()
    const k = Math.min(1, 1200 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height)
    mine[id] = c.toDataURL("image/jpeg", .82)
  } catch (e) { return toast("這個檔案打不開，請換一張 JPG 或 HEIC") } finally { URL.revokeObjectURL(u) }
  try { await mineDB("readwrite", o => o.put(mine[id], id)); toast("已換成你的照片，只存在這支手機") } catch (e) { toast("照片已換上，但這個瀏覽器無法保存，關閉後會消失") }
}
const guideList = () => `<ul class="themes">${THEMES.map(t => `<li><button data-id="g-${t.id}">${scene(t.r[0], false, "th")}<b>${t.n}</b></button></li>`).join("")}</ul><button class="btn wide" data-id="g-photo">把構圖線套在我的照片上</button>`
function lightTimes(kind) {
  let s = dayInfo(S.t, S.place).sun; const now = S.t, f = s => kind === "gold" ? [s.dayDn, s.goldDn] : kind === "blue" ? [s.goldDn, s.blueDn] : [s.astroDn, null]
  let [a, b] = f(s), d = "今天"; if (!a || now > (b || a + 4 * HOUR)) { [a, b] = f(dayInfo(TZ.addDays(TZ.midnight(S.t), 1) + 12 * HOUR, S.place).sun); d = "隔天" }
  return a ? { a, text: `${d}${{ gold: "傍晚黃金時刻", blue: "傍晚藍調時刻", night: "全暗" }[kind]} ${hm(a)}${b ? "–" + hm(b) : " 起"}` } : null
}
function renderTheme(el) {
  if (S.tool === "g-photo") return renderPhoto(el)
  const t = THEMES.find(x => "g-" + x.id === S.tool); if (!t) { S.tool = null; return renderTools() }
  const f = pickFocal(t.eq), n = pickN(t.N), L = t.light && lightTimes(t.light), sh = t.id === "stars" ? `${fmtTime(npf(n, lens(cam(), f).f, lens(cam(), f).pitch, 30, 2))}以內` : t.t
  $("#toolTitle").textContent = t.n
  el.innerHTML = `<p class="lead">${t.tip}</p>
    <h3>${cam().n} 起始設定</h3>${stats([[f + "mm", "焦段"], ["f/" + n, "光圈"], [sh, "快門"], [t.iso, "ISO"], [t.ev, "曝光補償"]])}
    ${L ? `<button class="link" id="gLight">${esc(S.place.name)}${L.text}</button>` : ""}
    <div class="chips">${t.tools.map((x, i) => `<button class="btn" data-k="${i}">${x[1]}</button>`).join("")}</div>
    <div class="gh"><h2>拍法</h2><button class="btn" id="glBtn" aria-pressed="${S.gl !== false}">構圖線：${S.gl !== false ? "開" : "關"}</button></div>
    ${t.r.map((r, i) => `<article class="rec ${mine[r.id] ? "h" : orient(r)}">${scene(r)}<div><h3>${r.n}</h3><p>${r.why}</p><ol>${r.how.map(x => `<li>${x}</li>`).join("")}</ol>${r.N || r.eq ? `<p class="note">這個拍法建議 ${r.eq ? pickFocal(r.eq) + "mm、" : ""}f/${pickN(r.N || t.N)}。</p>` : ""}<button class="link" data-ar="${i}">用相機對著構圖</button>${r.ph ? "" : mine[r.id] ? `<button class="link" data-unmine="${r.id}">換回示意圖</button>` : `<label class="link swap">換成我的照片<input type="file" accept="image/*" data-mine="${r.id}"></label>`}</div></article>`).join("")}
    <h2>常見失誤</h2><ul class="bad">${t.bad.map(b => `<li>${b}</li>`).join("")}</ul>
    <p class="note">${t.r[0].ph ? `照片：${[...new Set(t.r.map(r => r.by))].join("、")}（Unsplash，CC0）` : "這個主題用示意圖，可以換成你家的照片。照片只存在這支手機，不會上傳。"}</p>`
  const redraw = () => { const y = $("main").scrollTop; renderTools(); $("main").scrollTop = y }
  el.querySelectorAll("[data-mine]").forEach(b => b.onchange = async () => { if (b.files[0]) { await setMine(b.dataset.mine, b.files[0]); redraw() } })
  el.querySelectorAll("[data-unmine]").forEach(b => b.onclick = () => { delete mine[b.dataset.unmine]; mineDB("readwrite", o => o.delete(b.dataset.unmine)).catch(() => {}); redraw() })
  if (L) $("#gLight").onclick = () => { live = false; S.t = L.a; show("plan") }
  $("#glBtn").onclick = () => { S.gl = S.gl === false; save(); redraw() }
  el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { const [id, , p] = t.tools[b.dataset.k]; S.focal = f; S.N = n; if (p) S.x[id] = { ...S.x[id], ...p }; S.from = S.tool; S.tool = id; save(); $("main").scrollTop = 0; renderTools() })
  el.querySelectorAll("[data-ar]").forEach(b => b.onclick = () => { const r = t.r[b.dataset.ar]; S.guide = r.g; S.focal = pickFocal(r.eq || t.eq); show("ar"); $("#arGuide").value = r.g; toast(`${r.n}：已套用「${GUIDES.find(g => g[0] === r.g)[1]}」構圖線`) })
}
// 把構圖線疊在自己的照片上：照片只在瀏覽器裡開啟，不上傳
let photoURL
function renderPhoto(el) {
  $("#toolTitle").textContent = "套在我的照片上"
  el.innerHTML = `<p class="lead">選一張照片，看看主角落在哪裡。</p><label class="go file">選擇照片<input id="phIn" type="file" accept="image/*"></label><div class="ph" id="ph"${photoURL ? "" : " hidden"}><img id="phImg" alt="你選的照片"><svg id="phSvg" aria-hidden="true"></svg></div><div class="chips" id="phG" role="group" aria-label="構圖線">${GUIDES.slice(1).map(g => `<button class="btn" data-g="${g[0]}">${g[1]}</button>`).join("")}</div><p class="note">照片只在這支手機裡開啟，不會上傳。</p>`
  const img = $("#phImg"), k = () => S.phg || "thirds"
  const draw = () => { const w = img.naturalWidth, h = img.naturalHeight; if (!w) return; $("#phSvg").setAttribute("viewBox", `0 0 ${w} ${h}`); $("#phSvg").innerHTML = ["#000", "#fff"].map((c, i) => `<path d="${guidePaths(k(), w, h).join("")}" fill="none" stroke="${c}" stroke-opacity="${i ? 1 : .45}" stroke-width="${Math.max(w, h) / (i ? 300 : 120)}"/>`).join(""); $$("#phG button").forEach(b => b.setAttribute("aria-pressed", b.dataset.g === k())) }
  img.onload = () => { $("#ph").hidden = false; draw() }; img.onerror = () => { $("#ph").hidden = true; toast("這個檔案打不開，請換一張 JPG 或 HEIC") }
  if (photoURL) img.src = photoURL
  $("#phIn").onchange = e => { const f = e.target.files[0]; if (!f) return; if (photoURL) URL.revokeObjectURL(photoURL); img.src = photoURL = URL.createObjectURL(f) }
  $("#phG").onclick = e => { const b = e.target.closest("button"); if (b) { S.phg = b.dataset.g; save(); draw() } }
  $$("#phG button").forEach(b => b.setAttribute("aria-pressed", b.dataset.g === k()))
}
loadMine()
