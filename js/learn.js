// 引導式教學與說明：在真的畫面上圈出要按的地方，做完一步才講下一步
// 練習前把狀態收進 S.bak，結束時還原；中途關掉 App，下次開啟會先還原
const KEEP = ["learn", "seen", "bak", "theme", "red", "timer"]
if (S.bak) { Object.assign(S, S.bak); delete S.bak; S.t = Date.now(); if (S.place.tz) TZ.zone = S.place.tz; save() }

const dayOf = () => isoDay(S.t), noon = () => { live = false; S.t = TZ.midnight(S.t) + 12 * HOUR }
const goTab = t => { if (S.tab !== t) show(t) }, goTools = (seg, tool) => { S.seg = seg; S.tool = tool || null; S.from = null; show("tools") }
const isPhone = () => /iPhone|iPad|Android/.test(navigator.userAgent), installed = () => navigator.standalone || matchMedia("(display-mode:standalone)").matches
const findLi = (list, text) => $$(list + " li").find(e => e.textContent.includes(text))

/* 每一步：
   el   要圈出的元件（選擇器或函式），沒有就放在畫面中央
   go   進入這一步前要準備好的畫面；dlg 是這一步所在的對話框
   done 使用者做到了沒有（s 是進入這一步時的記錄）；snap 產生 s；tap 表示按到就算
   auto 做到就直接到下一步；ok 是做到後的說明；free 表示可以試、也可以直接下一步 */
const LESSONS = [
  { id: "setup", n: "第一次設定", d: "地點、相機、夜視紅光", real: true, end: "地點和相機都設定好了。", steps: [
    { go: () => goTab("plan"), el: "#placeBtn", h: "你在哪裡拍", p: "所有時刻都照這個地點計算。按一下地點名稱。", done: () => $("#places").open, auto: 1 },
    { go: () => { goTab("plan"); if (!$("#places").open) openPlaces() }, dlg: "#places", el: "#places>div", low: 1, h: "選一個地點", p: "搜尋地名、按「使用目前位置」，或從清單挑一個。想維持原本的地點就跳過。", snap: () => S.place, done: s => S.place !== s, auto: 1 },
    { go: () => goTab("plans"), el: "#camSel", h: "選你的相機", p: "焦段、光圈和景深都會照這台相機換算。已經是你的相機，就直接下一步。", free: 1 },
    { go: () => goTab("plans"), el: "#redBtn", h: "拍星空前按這裡", p: "整個畫面會變成紅光，眼睛才能維持夜視。再按一次就恢復。" },
    { skip: () => installed() || !isPhone(), h: "放到主畫面", p: /Android/.test(navigator.userAgent) ? "在瀏覽器選單按「加到主畫面」，之後就能像一般 App 打開，沒有網路也能用。" : "在 Safari 按「分享」，再按「加入主畫面」，之後就能像一般 App 打開，沒有網路也能用。" },
  ] },
  { id: "light", n: "看懂今天的光", d: "天空、時間軸、地圖", end: "你已經會看光線了。拍照前拖一下時間軸，就知道幾點該到。", start: noon, steps: [
    { go: () => { goTab("plan"); setView("sky") }, el: "#skyCv", h: "這是轉一圈看到的天空", p: "實線是太陽今天的路徑，虛線是月亮，點線是銀河核心。左右代表方位，越上面代表越高。" },
    { go: () => goTab("plan"), el: ".tl", h: "把時間拖到橘色", p: "左右拖動時間軸。深藍是夜晚，藍是藍調時刻，橘是黃金時刻，淺藍是白天。", done: () => $("#phase").textContent.includes("黃金"), ok: "現在是黃金時刻，光線低又暖。上面的太陽也跟著移到地平線附近了。" },
    { go: () => goTab("plan"), el: ".nowrow", h: "下一段光還有多久", p: "大字是你選的時間，旁邊是這一刻的光線，還有下一段光幾點開始。" },
    { go: () => goTab("plan"), el: "#bodies", h: "太陽和月亮在哪個方向", p: "依序是方位、高度和狀態。高度是負的，就是還在地平線下。" },
    { go: () => goTab("plan"), el: "#nextD", h: "看看明天", p: "按 › 跳到後一天。", snap: dayOf, done: s => dayOf() !== s, ok: "整個畫面都換成那一天了。按中間的日期，可以直接選任何一天。" },
    { go: () => goTab("plan"), el: "#nowBtn", h: "回到現在", p: "按「現在」。", snap: () => { live = false; refresh() }, done: () => live, ok: "按鈕變成深色時，畫面會自動跟著時間走。" },
    { go: () => goTab("plan"), el: "#views", h: "換成地圖", p: "按「地圖」，從上往下看同樣的方向。", done: () => S.view === "map", ok: "線條是太陽和月亮升起、落下的方向。點地圖就能移動相機的位置。" },
  ] },
  { id: "sky", n: "查天象", d: "日出日落、月相、銀河", end: "想拍星空時，先來這一頁看月亮和銀河。", start: noon, steps: [
    { go: () => goTab("sky"), el: () => findLi("#sunList", "黃金時刻開始") || $("#sunList li"), h: "點一個時刻", p: "這裡列出今天每段光線的時刻。點圈起來的這一個試試。", done: () => S.tab === "plan", auto: 1 },
    { go: () => goTab("plan"), el: ".nowrow", h: "直接帶到規劃", p: "時間已經跳到那一刻，接著就能看方位、找機位或存計畫。" },
    { go: () => goTab("sky"), el: ".moonbox", h: "今晚的月亮", p: "亮面百分比、月出月落和方位。接近滿月時，月光會蓋掉星星。" },
    { go: () => goTab("sky"), el: "#cal", h: "挑一個月亮很細的日子", p: "在月曆上點另一天。", snap: dayOf, done: s => dayOf() !== s, ok: "選的日期會套用到整個 App。新月前後幾天最適合拍星空。" },
    { go: () => goTab("sky"), el: "#core", h: "銀河拍不拍得到", p: "這裡直接告訴你當晚的可拍時段和月光干擾。在日本和台灣，冬天看不到銀河核心是正常的。" },
    { go: () => goTab("sky"), el: () => $("#upcoming li"), h: "接下來一年", p: "新月、滿月、流星雨和日月食都列在這裡，點一筆就會跳到那一天。" },
  ] },
  { id: "guide", n: "用構圖指南", d: "看範例、套線、檢查照片", end: "不知道怎麼拍時，挑一個主題照著做就好。", start: () => { S.gl = true }, steps: [
    { go: () => goTools("guide"), el: "[data-id=g-portrait]", h: "選一個主題", p: "十個主題，每個有四種拍法。先按「人像」。", done: () => S.tool === "g-portrait", auto: 1 },
    { go: () => { if (S.tool !== "g-portrait" || S.tab !== "tools") goTools("guide", "g-portrait") }, el: "#toolBody .big3", h: "先照這組設定拍", p: "焦段和光圈已經照你的相機換算。拍一張看看，再慢慢調整。" },
    { go: () => { if (S.tool !== "g-portrait" || S.tab !== "tools") goTools("guide", "g-portrait") }, el: "#glBtn", h: "開關構圖線", p: "按一下，把照片上的線關掉。", snap: () => S.gl !== false, done: s => (S.gl !== false) !== s, ok: "關掉看原本的照片，打開看主角落在哪條線上。" },
    { go: () => { if (S.tool !== "g-portrait" || S.tab !== "tools") goTools("guide", "g-portrait") }, el: "[data-ar]", h: "帶著線去拍", p: "按「用相機對著構圖」。", done: () => S.tab === "ar", auto: 1 },
    { go: () => goTab("ar"), el: "#arCv", h: "線疊在取景框裡", p: "白框是這個焦段拍得到的範圍，黃線是構圖線。到現場開啟相機，就能照著線擺位置。" },
    { go: () => goTools("guide"), el: "[data-id=g-photo]", h: "拍完也能檢查", p: "選一張自己的照片，把線套上去看看。照片只在手機裡開啟，不會上傳。" },
  ] },
  { id: "ar", n: "用 AR 看天空", d: "環顧、對時間、校正方位", end: "到現場記得先平放 2 秒，再舉起手機。", start: noon, steps: [
    { go: () => goTab("ar"), el: "#arCv", h: "環顧四周", p: "手指在天空上左右拖動。", snap: () => $("#arPos").textContent, done: s => s && $("#arPos").textContent !== s, ok: "下方的文字是你正在看的方位和仰角。橘線是太陽的路徑，藍紫色虛線是月亮。" },
    { go: () => goTab("ar"), el: "#arTl", h: "快轉到傍晚", p: "拖動時間，看太陽會走到哪裡。", snap: () => S.t, done: s => Math.abs(S.t - s) > 30 * MIN, ok: "這樣就知道，等一下太陽會不會被建築擋住。" },
    { go: () => { goTab("ar"); if (bodyPos("Sun", S.t, observer(S.place)).alt < 3) { noon(); refresh() } }, el: "#arAim [data-v=Sun]", h: "對準太陽", p: "按「對準太陽」。", tap: 1, ok: "現在畫面轉向太陽。開啟相機後，這顆按鈕改成校正方位：把真的太陽放在畫面中央，再按一次。請看手機螢幕，不要直視太陽。" },
    { go: () => goTab("ar"), skip: () => $("#arGo").hidden, el: "#arGo", h: "到現場再按這裡", p: "開啟後，先把手機平放、頂端朝向要拍的方向 2 秒，再舉起來，方位才會準。" },
  ] },
  { id: "calc", n: "現場算曝光", d: "刻度盤、減光鏡、倒數", end: "其他工具的操作都一樣：滑刻度盤，看上面的大字。", start: () => { S.x = { ...S.x, exp: { n0: 8, t0: SHUTTERS.findIndex(s => s.label === "1/125"), i0: 100, n1: 8, i1: 100, nd: 0 } } }, steps: [
    { go: () => goTools("calc"), el: "[data-id=exp]", h: "打開一個工具", p: "右邊的紅字是目前的答案。按「ND 與等效曝光」。", done: () => S.tool === "exp", auto: 1 },
    { go: () => { if (S.tool !== "exp" || S.tab !== "tools") goTools("calc", "exp") }, el: "#out", h: "大字就是答案", p: "目前測光是 f/8、1/125 秒、ISO 100，還沒有加減光鏡。" },
    { go: () => { if (S.tool !== "exp" || S.tab !== "tools") goTools("calc", "exp") }, el: "#d4", h: "加上 10 級減光鏡", p: "想把水流拍成絲綢，快門要很慢。左右滑動刻度盤，停在「10 級」。", done: () => S.x.exp?.nd === 10, ok: () => `快門從 1/125 秒變成 ${$("#out strong")?.textContent || "8 秒"}，記得用腳架。` },
    { go: () => { if (S.tool !== "exp" || S.tab !== "tools") goTools("calc", "exp") }, el: "#tgo", h: "直接倒數", p: "用 B 快門長曝時按這裡，時間到會提醒你。倒數時請讓畫面保持開啟。" },
    { go: () => goTools("calc"), el: "#toolSeg", h: "還有八個工具", p: "景深、星點快門上限、星軌、縮時張數都在「計算工具」裡。" },
  ] },
  { id: "moon", n: "實戰：月亮落在電視塔旁", d: "設目標、找日子、存計畫", end: "換成你想拍的山或建築，步驟完全一樣。出發前一兩天看雲量，到現場用 AR 確認方位。",
    start: () => { S.target = null; S.place = { name: "圓山公園", lat: 43.0547, lon: 141.318, elev: 50, tz: "Asia/Tokyo" }; TZ.zone = "Asia/Tokyo"; _days.clear(); live = false; S.t = Date.now(); S.view = "sky" }, steps: [
    { go: () => goTab("plan"), el: "#placeBtn", h: "你站在圓山公園", p: "練習要找出月亮剛好升到札幌電視塔旁的日子。相機已經幫你放在西邊約 3 公里的圓山公園。" },
    { go: () => goTab("plan"), el: "#tgtAdd", skip: () => !!S.target, h: "設定要拍的東西", p: "按「選擇目標」。", done: () => $("#places").open, auto: 1 },
    { go: () => { goTab("plan"); if (!$("#places").open) openPlaces() }, dlg: "#places", el: () => findLi("#pList", "テレビ塔"), skip: () => !!S.target, h: "選電視塔", p: "按右邊的「設為目標」。按左邊的名稱，則會把相機移到那裡。", done: () => !!S.target, auto: 1 },
    { go: () => goTab("plan"), el: () => $("#tHeight").closest("label"), skip: () => !S.target, h: "填建物高度", p: "電視塔高 147 公尺，請輸入 147。", done: () => S.target?.height === 147, ok: "有了高度，才能算出塔頂的仰角。有網路時，海拔會自動帶入。" },
    { go: () => goTab("plan"), el: "#target", skip: () => !S.target, h: "塔在哪個方向", p: "這裡是方位、距離和塔頂仰角。最後一行告訴你，站多遠時月亮會和塔一樣高。" },
    { go: () => goTab("plan"), el: "#findBtn", h: "交給 App 找日子", p: "按「尋找時機」。", done: () => $("#find").open, auto: 1 },
    { go: () => { goTab("plan"); if (!$("#find").open) openFind(); $("#fSpan").value = "1096" }, dlg: "#find", el: () => $("#fLight").closest("label"), h: "限定光線", p: "方位和高度已經帶入。把「光線」改成「黃金或藍調」。", done: () => $("#fLight").value === "soft", ok: "這時天還有一點亮，塔和月亮都拍得清楚。" },
    { go: () => { goTab("plan"); if (!$("#find").open) openFind() }, dlg: "#find", el: "#fGo", h: "開始找", p: "會從今天往後找三年，請等幾秒。", done: () => !$("#fGo").disabled && (!!$("#fList li") || $("#fStat").textContent.includes("沒有")), auto: 1 },
    { go: () => { goTab("plan"); if (!$("#find").open) openFind() }, dlg: "#find", el: () => $("#fList li"), h: "選一個日子", p: "每一筆都是月亮到達塔頂附近的時刻。條件越嚴，結果越少。點第一筆。", skip: () => !$("#fList li"), done: () => !$("#find").open, auto: 1 },
    { go: () => { goTab("plan"); setView("sky") }, el: "#skyCv", h: "那一刻的天空", p: "時間已經跳過去了。月亮就在電視塔的方位上，高度也對得起來。" },
    { go: () => goTab("plan"), el: "#saveBtn", h: "存起來", p: "按「儲存計畫」。", done: () => $("#saveDlg").open, auto: 1 },
    { go: () => { goTab("plan"); if (!$("#saveDlg").open) $("#saveBtn").click() }, dlg: "#saveDlg", el: "#sForm", h: "可以加上備註", p: "寫下機位、器材或停車資訊，再按「儲存」。", snap: () => S.plans.length, done: s => S.plans.length > s, auto: 1 },
    { go: () => goTab("plans"), el: () => findLi("#planList", S.plans.at(-1)?.name || "") || $("#planList li"), h: "計畫都在這裡", p: "拍完打勾，按「日曆」可以加到 Google 日曆。練習的計畫會在結束後清掉。" },
  ] },
]

// ── 說明 ──
const HELP = [
  ["裝到手機上", "setup", "<p>iPhone：用 Safari 打開，按「分享」→「加入主畫面」。Android：在瀏覽器選單按「加到主畫面」。</p><p>開過一次之後，沒有網路也能用。離線時看不到地圖底圖、天氣、海拔和地名搜尋。</p>"],
  ["規劃：線條和顏色", "light", "<dl><div><dt>實線</dt><dd>太陽的路徑</dd></div><div><dt>虛線</dt><dd>月亮的路徑</dd></div><div><dt>點線</dt><dd>銀河核心的路徑</dd></div><div><dt>↑ ↓</dt><dd>升起與落下的時刻</dd></div><div><dt>時間軸下的藍紫線</dt><dd>月亮在天上</dd></div><div><dt>時間軸下的青綠線</dt><dd>銀河核心在天上</dd></div></dl><p>地圖上淡紅色的扇形，是目前焦段拍得到的範圍。天氣預報約涵蓋未來 10 天。</p>"],
  ["對準山、塔或建築", "moon", "<ol><li>設定目標，填上建物高度。</li><li>按「尋找時機」，選天體和光線。</li><li>點一個結果，再按「儲存計畫」。</li></ol><p>找不到結果時，放寬高度範圍、拉長期間，或往左右移動機位。</p>"],
  ["天象", "sky", "<p>當天的光線時刻、月相、銀河可拍時段，以及一年內的天文事件。點任何時刻都會帶到規劃畫面。</p>"],
  ["AR 方位不準", "ar", "<p>先把手機平放、頂端朝向要拍的方向 2 秒，再舉起來。</p><p>還是偏掉時，左右拖動畫面微調。也可以把真的太陽或月亮放在畫面中央，再按「對準太陽」或「月亮」。請看手機螢幕，不要直視太陽。</p><p>磁吸手機殼、車上和鐵橋旁都會干擾羅盤。</p>"],
  ["構圖指南", "guide", "<p>十個主題，每個四種拍法。構圖線可以疊在 AR 取景框，也可以套在自己的照片上。</p><p>「孩子與家庭」的示意圖可以換成你的照片，只存在這支手機，也不會進備份。</p>"],
  ["計算工具", "calc", "<dl>" + TOOLS.map(t => `<div><dt>${t.n}</dt><dd>${t.d}</dd></div>`).join("") + "</dl><p>結果都是起點，請以相機測光和試拍為準。</p>"],
  ["備份與換手機", null, "<p>計畫和拍攝點只存在這支手機的瀏覽器裡。清除瀏覽器資料就會消失。</p><p>到「計畫」按「複製備份」，把文字存到備忘錄，再到新手機貼上、按「匯入」。</p>"],
  ["使用前要知道", null, "<ul class=\"bad\"><li>山和建築不會擋住計算，日出日落以平坦的地平線為準。</li><li>內建地點的座標是約略位置，請在地圖上微調。</li><li>倒數時請讓畫面保持開啟，鎖定螢幕時提示音可能不會響。</li></ul>"],
  ["會傳送哪些資料", null, "<p>你的計畫和照片都不會上傳。查天氣和海拔時會送出座標，看地圖會送出地圖範圍，搜尋地名會送出關鍵字。</p>"],
]
const lessonFor = () => ({ plan: "light", sky: "sky", ar: "ar", plans: "moon", tools: isGuide() || (!S.tool && (S.seg || "guide") === "guide") ? "guide" : "calc" })[S.tab]
let helpTab = "learn"
function openHelp(tab = "learn", hello) { helpTab = tab; renderHelp(hello); if (!$("#help").open) $("#help").showModal(); $("#help").scrollTop = 0 }
function renderHelp(hello) {
  const d = S.learn || {}, here = lessonFor(), next = !d.setup ? "setup" : here, L = LESSONS.find(l => l.id === next)
  $("#helpT").textContent = hello ? "歡迎使用 KOYOMI" : "教學與說明"; $("#helpX").textContent = hello ? "先自己看看" : "關閉"; $("#helpSeg").hidden = !!hello
  $$("#helpSeg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === helpTab))
  $("#helpBody").innerHTML = helpTab === "learn" || hello
    ? `<p class="lead">${hello ? "它會告訴你光從哪裡來、什麼時候來。跟著畫面做一遍，就會用了。" : "在真的畫面上一步一步做。"}</p><button class="go wide" data-l="${L.id}">${hello ? "開始" : d.setup ? "這一頁的教學" : "從這裡開始"}：${L.n}</button>
      <ul class="tools">${LESSONS.map(l => `<li><button data-l="${l.id}"><span><b>${l.n}</b>${l.d}</span><output class="${d[l.id] ? "ok" : ""}">${d[l.id] ? "✓ 已完成" : l.steps.filter(s => !s.skip || s.el).length + " 步"}</output></button></li>`).join("")}</ul>
      <p class="note">${hello ? "之後按右上角的「？」，隨時可以再看。" : "練習時換的日期、地點和計畫，結束後都會恢復原狀。「第一次設定」會保留你選的地點和相機。"}</p>`
    : `<div class="faq">${HELP.map(([n, l, h]) => `<details><summary>${n}</summary>${h}${l ? `<button class="link" data-l="${l}">帶我做一次</button>` : ""}</details>`).join("")}</div>`
}

// ── 教學引擎 ──
const T = { on: false, L: null, i: 0, s: null, ok: false, tapped: false, down: false, raf: 0 }
const val = x => typeof x === "function" ? x() : x, step = () => T.L.steps[T.i]
const tourEl = () => { const e = val(step().el), n = typeof e === "string" ? $(e) : e; return n && n.getClientRects().length ? n : null }
function startLesson(id) {
  const L = LESSONS.find(l => l.id === id); if (!L) return
  $$("dialog[open]").forEach(d => d.close())
  if (!L.real) { const b = {}; for (const k in S) if (!KEEP.includes(k)) b[k] = S[k]; b.guide = S.guide || ""; b.gl = S.gl !== false; b.seg = S.seg || "guide"; b.from = S.from || null; S.bak = JSON.parse(JSON.stringify(b)); T.live = live; T.view = { ...AR.view }; clearTimeout(saveT); save(); L.start?.() }
  document.activeElement?.blur()
  T.on = true; document.body.classList.add("touring"); T.L = L; T.fin = false; S.seen = true; enter(0, 1); cancelAnimationFrame(T.raf); T.raf = requestAnimationFrame(tick)
}
function enter(i, dir) {
  const n = T.L.steps.length
  while (i >= 0 && i < n && T.L.steps[i].skip?.()) i += dir
  if (i < 0) return
  if (i >= n) return finish()
  T.i = i; const st = step(); T.ok = T.tapped = false; T.lost = 0; T.key = ""
  $$("dialog[open]").forEach(d => { if ("#" + d.id !== st.dlg) d.close() })
  st.go?.(); T.s = st.snap ? st.snap() : null; host(); paint()
  requestAnimationFrame(() => { tourEl()?.scrollIntoView({ block: st.low ? "start" : "center", behavior: "instant" }); $("#tourB").focus({ preventScroll: true }) })
}
// 對話框開著時外面不能按，所以教學要搬進對話框裡
function host() {
  const h = $("dialog[open]") || document.body, t = $("#tour")
  if (t.parentNode !== h) { t.removeAttribute("popover"); h.append(t) }
  t.hidden = false
  if (h !== document.body && t.showPopover) { t.setAttribute("popover", "manual"); try { t.showPopover() } catch (e) {} }
}
function paint() {
  const st = step(), last = !T.L.steps.slice(T.i + 1).some(s => !s.skip?.()), act = !!(st.done || st.tap) && !T.ok
  $("#tourN").textContent = `${T.L.n}　${T.i + 1} / ${T.L.steps.length}`; $("#tourH").textContent = T.ok ? "✓ " + st.h : st.h; $("#tourP").textContent = T.ok ? val(st.ok) : st.p
  $("#tourPrev").hidden = !T.L.steps.slice(0, T.i).some(s => !s.auto && !s.skip?.()); $("#tourNext").textContent = act ? "跳過這步" : last ? "完成" : "下一步"; $("#tourNext").className = act ? "btn" : "go"; $("#tourCover").hidden = !!(st.done || st.tap || st.free); $("#tourX").hidden = false
}
function tick() {
  if (!T.on) return
  T.raf = requestAnimationFrame(tick)
  if (T.fin) return place(null)
  const st = step(); if ((($("dialog[open]") || document.body)) !== $("#tour").parentNode) host()
  if (!T.ok && !T.down && (st.tap ? T.tapped : st.done?.(T.s))) { if (st.auto) return enter(T.i + 1, 1); T.ok = true; paint() }
  const e = tourEl()
  // 使用者離開了這一步的畫面：過一下就帶回來
  if (st.el && !e) { if (++T.lost === 40) { st.go?.(); host() } } else T.lost = 0
  place(e, st.low)
}
function place(e, low) {
  const W = innerWidth, H = innerHeight, r = e?.getBoundingClientRect(), b = $("#tourB"), bw = b.offsetWidth, bh = b.offsetHeight, key = [W, H, bw, bh, r && [r.left, r.top, r.width, r.height].map(Math.round)].join()
  if (key === T.key) return
  T.key = key; const s = $("#tourS"), g = $("#tourR"); g.hidden = !r
  if (!r) { s.style.clipPath = "none"; b.style.left = (W - bw) / 2 + "px"; b.style.top = Math.max(12, (H - bh) / 2) + "px"; return }
  const m = 6, x = Math.max(3, r.left - m), y = Math.max(3, r.top - m), x2 = Math.min(W - 3, r.right + m), y2 = Math.min(H - 3, r.bottom + m), w = Math.max(20, x2 - x), h = Math.max(20, y2 - y), q = Math.min(14, w / 2, h / 2)
  s.style.clipPath = `path(evenodd,"M0 0H${W}V${H}H0ZM${x + q} ${y}h${w - 2 * q}a${q} ${q} 0 0 1 ${q} ${q}v${h - 2 * q}a${q} ${q} 0 0 1 ${-q} ${q}h${2 * q - w}a${q} ${q} 0 0 1 ${-q} ${-q}v${2 * q - h}a${q} ${q} 0 0 1 ${q} ${-q}Z")`
  g.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${q}px`
  const below = H - y2 - 12, above = y - 12
  b.style.left = clamp((x + x2) / 2 - bw / 2, 12, W - bw - 12) + "px"
  b.style.top = (low ? H - bh - 12 : below >= bh + 8 ? y2 + 12 : above >= bh + 8 ? y - bh - 12 : below >= above ? H - bh - 12 : 12) + "px"
}
function finish() {
  S.learn = { ...S.learn, [T.L.id]: 1 }; const nx = LESSONS.find(l => !S.learn[l.id]); T.fin = true; T.next = nx; $$("dialog[open]").forEach(d => d.close()); host()
  $("#tourN").textContent = "完成"; $("#tourH").textContent = T.L.n; $("#tourP").textContent = T.L.end; $("#tourPrev").hidden = true; $("#tourCover").hidden = false
  $("#tourNext").className = "go"; $("#tourNext").textContent = nx ? `下一課：${nx.n.split("：")[0]}` : "開始使用"; T.key = ""; $("#tourB").focus({ preventScroll: true })
}
function endLesson() {
  T.on = false; document.body.classList.remove("touring"); cancelAnimationFrame(T.raf); $$("dialog[open]").forEach(d => d.close()); const t = $("#tour"); t.removeAttribute("popover"); document.body.append(t); t.hidden = true
  if (S.bak) {
    const b = S.bak; delete S.bak; Object.assign(S, b); live = T.live; S.t = live ? Date.now() : b.t; TZ.zone = S.place.tz || TZ.zone; _days.clear(); wx = null; AR.view = T.view
    $("#camSel").value = S.cam; $("#arFov").value = S.arFov; $("#arGuide").value = S.guide; $("#fLight").value = ""; $("#fSpan").value = "366"; $("#fList").innerHTML = ""; $("#fStat").textContent = ""; fetchWeather()
  }
  show(S.tab); save()
}
function bootLearn() {
  $$("[data-help]").forEach(b => b.onclick = () => openHelp())
  $$("#helpSeg button").forEach(b => b.onclick = () => { helpTab = b.dataset.v; renderHelp() })
  $("#helpBody").onclick = e => { const b = e.target.closest("[data-l]"); if (b) startLesson(b.dataset.l) }
  $("#help").addEventListener("close", () => { if (!S.seen) { S.seen = true; save() } })
  $("#tourNext").onclick = () => { if (!T.fin) return enter(T.i + 1, 1); const n = T.next; endLesson(); if (n) startLesson(n.id) }
  $("#tourPrev").onclick = () => { let i = T.i - 1; while (i > 0 && T.L.steps[i].auto) i--; enter(i, -1) }
  $("#tourX").onclick = endLesson
  const track = e => { if (!T.on || T.fin || e.target.closest?.("#tour")) return; if (e.type === "click" && tourEl()?.contains(e.target)) T.tapped = true; T.down = e.type === "pointerdown" }
  for (const n of ["pointerdown", "pointerup", "pointercancel", "click"]) addEventListener(n, track, true)
  addEventListener("keydown", e => { if (T.on && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endLesson() } }, true)
  if (!S.seen) openHelp("learn", true)
}
