# KOYOMI 攝影曆

手機用的攝影規劃網頁 App：太陽、月亮、銀河的位置與時刻、對齊時機搜尋、AR 天空，以及九個攝影計算工具。

## 部署到 GitHub Pages
1. 把這個資料夾的全部內容放到 repo 根目錄。
2. Settings → Pages → Deploy from a branch → `main` / root。
3. 用 iPhone Safari 打開網址，分享 → 加入主畫面。

相機、羅盤、定位只有在 https 網址上才能用。

## 檔案
- `js/astro.js` 天文與大地計算　`js/calc.js` 攝影公式　`js/data.js` 亮星、磁偏角、內建地點、流星雨
- `js/app.js` 規劃、天象、計畫　`js/tools.js` 計算工具　`js/ar.js` AR　`js/draw.js` 繪圖
- 更新程式後，把 `sw.js` 的 `koyomi-1` 改成下一號，離線快取才會換新。

## 使用的資源
astronomy-engine 2.1.19（MIT）、Leaflet 1.9.4（BSD-2）、國土地理院地圖、OpenStreetMap、Nominatim、Open-Meteo。
查詢天氣、海拔與地名時，會把座標或關鍵字傳給對應服務；計畫與地點只存在瀏覽器內。
