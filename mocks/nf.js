// Trip Notes / 美食地圖 mock 共用：讀真實資料（js/data.js、data/memo.json、data/meals.json）
// 每個 mock 頁面都用 <base href="../">，所以路徑一律從專案根目錄算。
(function () {
  "use strict";
  const DATA = window.TRAVEL_APP;
  const TRIP = DATA.trips.find((t) => t.id === DATA.activeTripId) || DATA.trips[0];
  const esc = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const val = (v) => (v ? esc(v) : `<span class="blank">—</span>`);
  const place = (name) => Object.assign({ name }, DATA.places[name] || { photo: TRIP.heroPhoto, lat: 43.06, lng: 141.35, kind: "view", label: "停留", blurb: "" });
  const dayOf = (n) => TRIP.days.find((d) => d.day === n) || TRIP.days[0];
  const stops = (n) => dayOf(n).stops.map((s) => Object.assign({}, s, { p: place(s.place) }));
  const dayCover = (d) => { const ps = d.stops.map((x) => place(x.place)).filter((p) => p.kind !== "stay" && p.kind !== "move"); return (ps[0] || place(d.stops[0].place)).photo; };
  const SLOT_ICON = { "早餐": "🌅", "早午餐": "🥐", "午餐": "🍱", "下午茶": "🍰", "晚餐": "🌙", "宵夜": "🏮" };
  const STATUS = { todo: ["未預約", "st-todo"], done: ["已預約", "st-done"], none: ["不需預約", "st-none"] };
  const badge = (r) => { if (!r) return ""; const [l, c] = STATUS[r.status] || STATUS.todo; return `<span class="status ${c}">${l}</span>`; };
  const searchLink = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  const mapsLink = (p) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
  function km(a, b) {
    const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(x));
  }
  const fmtKm = (d) => (d < 1 ? Math.round(d * 1000) + " m" : d.toFixed(d < 10 ? 1 : 0) + " km");

  // 餐廳座標：先用照片對應到 js/data.js 的景點；沒有照片的用約略位置（mock 用，正式版建議在 meals.json 加 lat/lng）
  const byPhoto = {};
  Object.keys(DATA.places).forEach((k) => { byPhoto[DATA.places[k].photo] = DATA.places[k]; });
  const APPROX = {
    "十字街銀座店": [41.7627, 140.7139], "函館站": [41.7738, 140.7268], "尼克斯海洋公園": [42.4573, 141.1795],
    "迴轉壽司 Toriton": [43.0686, 141.3505], "根室花丸": [43.0683, 141.3512]
  };
  const CITY = [["函館", 41.78, 140.74], ["洞爺湖", 42.56, 140.83], ["登別", 42.47, 141.16], ["札幌", 43.06, 141.35], ["小樽", 43.19, 141.0]];
  const cityOf = (lat, lng) => CITY.slice().sort((a, b) => Math.hypot(a[1] - lat, a[2] - lng) - Math.hypot(b[1] - lat, b[2] - lng))[0][0];

  function build(MEMO, MEALS) {
    const memo = (k) => (MEMO && Array.isArray(MEMO[k]) ? MEMO[k] : []);
    const mealDay = (n) => (MEALS.days || []).find((d) => d.day === n);
    const mainOptions = (m) => { const o = m.options || [], p = o.filter((x) => x.pick); return p.length ? p : o.length === 1 ? o : []; };
    // 攤平成餐廳清單（含座標、時段、首選/備案）
    const options = [];
    (MEALS.days || []).forEach((d) => (d.meals || []).forEach((m, si) => {
      const main = mainOptions(m), seen = {};
      (m.options || []).forEach((o, oi) => {
        let ll = o.lat && o.lng ? [o.lat, o.lng] : null;
        if (!ll && o.photo && byPhoto[o.photo]) ll = [byPhoto[o.photo].lat, byPhoto[o.photo].lng];
        if (!ll) ll = APPROX[o.area] || APPROX[o.name] || null;
        if (ll) { // 同地點的選項散開一點，地圖上才點得到
          const k = ll.join(","), i = (seen[k] = (seen[k] || 0) + 1) - 1;
          if (i) ll = [ll[0] + Math.sin(i * 2.1) * 0.0007 * Math.ceil(i / 3 + 0.3), ll[1] + Math.cos(i * 2.1) * 0.0009 * Math.ceil(i / 3 + 0.3)];
        }
        options.push(Object.assign({}, o, {
          day: d.day, slot: m.slot, si, oi, id: `${d.day}-${si}-${oi}`,
          role: main.includes(o) ? (o.pick ? "pick" : "plan") : main.length ? "backup" : "cand",
          lat: ll && ll[0], lng: ll && ll[1], city: ll ? cityOf(ll[0], ll[1]) : "",
          ico: SLOT_ICON[m.slot] || "🍽"
        }));
      });
    }));
    return {
      memo, mealDay, mainOptions, options,
      hotelOn: (n) => { const d = dayOf(n); return memo("hotels").find((h) => h.checkIn <= d.date && d.date < h.checkOut); },
      checkoutOn: (n) => memo("hotels").find((h) => h.checkOut === dayOf(n).date),
      resOn: (n) => memo("reservations").filter((r) => r.day === n),
      chartersOn: (n) => memo("charters").filter((c) => (c.days || []).includes(n)),
      flightsOn: (n) => memo("flights").filter((f) => f.date === dayOf(n).date),
      nights: (h) => Math.round((new Date(h.checkOut.replace(/\//g, "-")) - new Date(h.checkIn.replace(/\//g, "-"))) / 864e5)
    };
  }

  const tabbar = (on) => `<nav class="mtabbar">${[["story", '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="m10.5 9 4 3-4 3z" fill="currentColor"/>'],
    ["map", '<path d="m9 4-6 2.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>'],
    ["meals", '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 21V3c-2 1.5-3 4-3 7s1 3 3 3"/>'],
    ["memo", '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>']]
    .map(([k, d]) => `<span class="${k === on ? "on" : ""}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${d}</svg></span>`).join("")}</nav>`;

  function tiles(map) {
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, className: "tiles-soft" }).addTo(map);
  }

  const get = (u) => fetch(u, { cache: "no-store" }).then((r) => r.json());
  window.NF = {
    DATA, TRIP, esc, val, place, dayOf, stops, dayCover, SLOT_ICON, badge, searchLink, mapsLink, km, fmtKm, tabbar, tiles,
    ready: Promise.all([get("data/memo.json"), get("data/meals.json")]).then(([m, f]) => Object.assign(window.NF, build(m, f)))
  };
})();
