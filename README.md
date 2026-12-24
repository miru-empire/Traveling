# 旅圖 Travel Atlas

手機 WebView 用的旅遊行程表（雜誌風）。這個頁面**只能瀏覽、不能編輯**，所有資料都從檔案讀取。

- 照片／時間軸：每站都有照片，點一站開詳情（大照片、預約資訊、導航），可左右滑或按上一站／下一站。打開首頁會自動切到今天那一天；不在旅行期間就顯示「全部」
- 地圖：當日路線與站點
- 只看美食：篩出每天的餐廳
- 美食圖鑑：10 天所有餐廳（雜誌菜單式，首選黑標大字、備案小字），依日期、時段、首選篩選，點餐廳可開 Google 地圖（`data/meals.json`）
- 伴手禮・甜點：每天順路可吃可買的甜點，和美食圖鑑同樣排版，標 現吃／外帶／內用／限定，依日期、類型篩選（`data/gifts.json`）
- Trip Notes：預設開「出發前必帶」，同一排還有機票、包車、住宿（含住宿時間軸）、預約

## 開啟方式

備忘錄和餐食是用 `fetch` 讀 `data/memo.json`、`data/meals.json`、`data/gifts.json`，所以要用本機伺服器開，不能直接雙擊 `index.html`：

```powershell
python -m http.server 8080
```

瀏覽器打開 `http://localhost:8080`。網址後面可加參數直接開到某個畫面，例如 `#day=2`、`#mode=memo&cat=charter`（行程手帳只看包車；`cat` 可填 flight／charter／stay／res）、`#mode=memo&tab=packing`、`#mode=meals&day=2`、`#sub=overview`（首頁總覽）、`#today=2027-02-15`（模擬今天的日期，測試自動跳到當天用）、`#demo`（UI mock 列表）、`#demo=tn-a-wallet`（直接開某一版）。

## 更新資料

### 行程：`js/data.js`

`places` 是景點（照片、座標、類型），`trips[].days[].stops` 是每天的站點。要新增行程就在 `trips` 加一筆，並把 `activeTripId` 改成新行程的 `id`。

### 備忘錄：`data/memo.json`

改完存檔、重新整理頁面即可。沒填的欄位留空字串 `""`，頁面會顯示「—」。

| 區塊 | 說明 |
|---|---|
| `packing` | `[{ "category": "證件", "items": ["護照", ...] }]` |
| `flights` | `direction`、`date`、`airline`、`flightNo`、`from`／`to`（寫「城市 + 三碼機場代碼」，例如 `"函館 HKD"`，代碼會放大顯示）、`departure`、`arrival`、`bookingRef`、`seat`、`baggage`、`note` |
| `hotels` | `name` 要和 `js/data.js` 的景點名稱一樣（才抓得到照片）、`checkIn`／`checkOut`（`YYYY/MM/DD`，晚數會自動算）、`checkInTime`／`checkOutTime`、`alias`（房源名稱，顯示在標題下）、`bookingRef`、`platform`、`roomType`、`phone`、`address`、`mapCode`、`url`（房源頁面）、`mapUrl`（房東給的 Google 地圖連結，沒填就用座標）、`guideUrl`（街區指南）、`todo`（入住前要做的事，會用橘框標示，行程手帳入住那天出現「待辦」）、`note` |
| `reservations` | `day`（第幾天）、`time`、`place`（要和當天站點名稱一樣，才會顯示在照片卡上）、`type`、`status`、`people`、`bookingRef`、`note` |
| `charters` | `title`、`days`（第幾天，例如 `[3, 5]`，那幾天的行程頁會出現包車標籤）、`company`、`driver`、`phone`、`line`、`vehicle`、`seats`、`pickupTime`、`pickupPlace`、`dropoffPlace`、`hours`、`price`、`bookingRef`、`note` |

`status` 可以填：`"todo"`（未預約）、`"done"`（已預約）、`"none"`（不需預約）。要加第二台包車，就在 `charters` 陣列再複製一筆。

### 餐食與備案：`data/meals.json`

底部 🍴 分頁（或照片頁的「今日 N 餐 · 看備案」標籤）會讀這個檔。每一天一筆：

```json
{ "day": 2, "label": "函館", "note": "", "meals": [
  { "slot": "午餐", "options": [
    { "name": "麵廚房味彩", "dish": "鹽味拉麵", "area": "五稜郭公園", "pick": true, "photo": "assets/places/goryokaku.jpg" },
    { "name": "成吉思汗大黑屋", "area": "五稜郭公園" }
  ] }
] }
```

| 欄位 | 說明 |
|---|---|
| `slot` | 時段名稱：早餐、早午餐、午餐、下午茶、晚餐、宵夜（其他名稱也可以，只是沒有專屬圖示） |
| `pick` | `true` = 首選（大張照片卡），其他自動列為「備案」。可以有兩個首選（顯示成二選一）。都沒有 `pick` 且有多個選項時，該時段顯示「尚未決定」 |
| `when` | 條件式選項，例如 `"有去朝市"`／`"沒去朝市"`，該時段會改成左右並排 |
| `dish`、`area`、`note` | 招牌菜、地點、備註（例如 `"需預約"`，會用橘色標示） |
| `photo` | 選填，照片路徑；沒填會顯示色塊。每個選項右上角的 ↗ 會用「店名 + 地點」開 Google 地圖搜尋 |
| `note`（天） | 整天的說明，例如跟團日的「三餐全程由旅行團行程提供」，`meals` 留空陣列 |

只有一個選項的時段會標「尚無備案」，提醒還可以補。

## 其他資料夾

- `mocks/`：設計過程中的各版 UI mock。`mocks/nf-compare.html` 是 Trip Notes 與美食地圖各三版的比較頁（用真實資料）
- `legacy/`：換成 J 版之前的舊版 `index.html`、`style.css`、`app.js` 備份（只是備份，直接開路徑會壞）
