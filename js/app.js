// 旅圖 · J 版（唯讀）
// 行程：js/data.js　備忘錄：data/memo.json　每日餐食與備案：data/meals.json　伴手禮・甜點：data/gifts.json
(function () {
  "use strict";

  const DATA = window.TRAVEL_APP;
  const TRIP = DATA.trips.find((t) => t.id === DATA.activeTripId) || DATA.trips[0];
  const KIND = { food: "🍴", view: "⛰", stay: "🛏", move: "✈" };
  const STATUS = { todo: ["未預約", "st-todo"], done: ["已預約", "st-done"], none: ["不需預約", "st-none"] };
  const SLOT_ICON = { "早餐": "🌅", "早午餐": "🥐", "午餐": "🍱", "下午茶": "🍰", "晚餐": "🌙", "宵夜": "🏮" };

  const $ = (id) => document.getElementById(id);
  const app = $("app"), stage = $("stage"), sheet = $("sheet"), panel = $("panel");

  const S = { demo: "", day: 1, mode: "photo", sub: "cards", food: false, idx: 0, list: [], map: null, timer: null,
    memoTab: "packing", cat: "flight", lastSub: "cards", allView: "list", jump: 0, mf: { slot: "all", role: "all", day: 0 }, gf: { day: 0, tag: "all" } };
  let MEMO = null, MEALS = null, GIFTS = null, loadError = "";

  // ---------- helpers ----------
  function esc(v) {
    return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  const val = (v) => (v ? esc(v) : `<span class="blank">—</span>`);
  const pad2 = (n) => String(n).padStart(2, "0");
  const isLatin = (s) => /^[\x00-\x7F()（）]+$/.test(s);

  function place(name) {
    const p = DATA.places[name] || { photo: "assets/places/hero-hokkaido.jpg", lat: 43.06, lng: 141.35, kind: "view", label: "停留", blurb: name };
    return Object.assign({ name }, p);
  }
  function stay(s) {
    const m = /(\d+)時(\d+)分/.exec(s || "");
    if (!m) return s || "";
    const h = +m[1], min = +m[2];
    if (!h && !min) return "短暫停留";
    return (h ? h + "h" : "") + (h && min ? " " : "") + (min ? min + "m" : "");
  }
  function km(a, b) {
    const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(x));
  }
  const fmtKm = (d) => (d < 1 ? Math.round(d * 1000) + " m" : d.toFixed(d < 10 ? 1 : 0) + " km");
  // 今天（網址加 #today=2027-02-13 可模擬）
  const TODAY = (() => {
    const q = new URLSearchParams(location.hash.slice(1)).get("today");
    if (q) return q.replace(/-/g, "/");
    const t = new Date();
    return `${t.getFullYear()}/${pad2(t.getMonth() + 1)}/${pad2(t.getDate())}`;
  })();
  const todayDay = () => (TRIP.days.find((d) => d.date === TODAY) || {}).day || 0;
  const dayOf = (n) => TRIP.days.find((d) => d.day === n) || TRIP.days[0];
  const mapsLink = (p) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
  const searchLink = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

  function stops(n, foodOnly) {
    const d = dayOf(n);
    const list = d.stops.map((s, i) => {
      const p = place(s.place), prev = i ? place(d.stops[i - 1].place) : null;
      return Object.assign({}, s, { no: i + 1, p, food: p.kind === "food", leg: prev ? km(prev, p) : 0 });
    });
    return foodOnly ? list.filter((s) => s.food) : list;
  }
  const foodCount = (n) => stops(n).filter((s) => s.food).length;
  function dayCover(d) {
    const ps = d.stops.map((x) => place(x.place)).filter((p) => p.kind !== "stay" && p.kind !== "move");
    return (ps[0] || place(d.stops[d.stops.length - 1].place)).photo;
  }

  // ---------- memo / meals lookups ----------
  const memo = (k) => (MEMO && Array.isArray(MEMO[k]) ? MEMO[k] : []);
  const hotelOn = (n) => { const d = dayOf(n); return memo("hotels").find((h) => h.checkIn <= d.date && d.date < h.checkOut); };
  const checkoutOn = (n) => { const d = dayOf(n); return memo("hotels").find((h) => h.checkOut === d.date); };
  const resFor = (n, name) => memo("reservations").find((r) => r.day === n && r.place === name);
  const resOn = (n) => memo("reservations").filter((r) => r.day === n);
  const chartersOn = (n) => memo("charters").filter((c) => (c.days || []).includes(n));
  const flightsOn = (n) => memo("flights").filter((f) => f.date === dayOf(n).date);
  const mealDay = (n) => (MEALS && Array.isArray(MEALS.days) ? MEALS.days.find((d) => d.day === n) : null);
  function mainOptions(meal) {
    const opts = meal.options || [];
    const picks = opts.filter((o) => o.pick);
    if (picks.length) return picks;
    return opts.length === 1 ? opts : [];
  }
  const resPhoto = (r) => (DATA.places[r.place] && DATA.places[r.place].photo) || (MEALS && (foodOptions().find((o) => o.name === r.place && o.photo) || {}).photo) || TRIP.heroPhoto;
  // 可點的預約標籤：照片卡、時間軸、故事模式上點了直接跳出預約資訊
  function resBadge(n, name) {
    const r = resFor(n, name);
    return r ? `<span class="rtap" data-open="res:${memo("reservations").indexOf(r)}">${badge(r)}</span>` : "";
  }
  function badge(r) {
    if (!r) return "";
    const [label, cls] = STATUS[r.status] || STATUS.todo;
    return `<span class="status ${cls}">${r.status === "done" ? "✓ " : ""}${label}</span>`;
  }
  function nightsOf(h) {
    const a = new Date(h.checkIn.replace(/\//g, "-")), b = new Date(h.checkOut.replace(/\//g, "-"));
    return Math.max(0, Math.round((b - a) / 864e5)) || 0;
  }
  const code = (s) => ((s || "").match(/\b[A-Z]{3}\b/) || [""])[0];
  const city = (s) => (s || "").replace(/\b[A-Z]{3}\b/, "").trim();

  // ---------- map ----------
  function routeMap(el, list) {
    const map = L.map(el, { zoomControl: false, attributionControl: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, className: "tiles-soft" }).addTo(map);
    const pts = list.map((s) => [s.p.lat, s.p.lng]);
    if (pts.length > 1) L.polyline(pts, { color: "#121212", weight: 4, opacity: 0.9, dashArray: "1 9", lineCap: "round" }).addTo(map);
    const markers = list.map((s, i) => {
      const m = L.marker([s.p.lat, s.p.lng], {
        icon: L.divIcon({ className: "pin-wrap", html: `<div class="pin${s.food ? " is-food" : ""}">${s.no}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] })
      }).addTo(map);
      m.on("click", () => pick(i));
      return m;
    });
    // leave room for the floating header (top) and photo strip + tab bar (bottom)
    const fit = () => map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [36, 190], paddingBottomRight: [36, 250], maxZoom: 15 });
    fit();
    setTimeout(() => { map.invalidateSize(); fit(); }, 80);
    return {
      map,
      focus(i) {
        map.flyTo(pts[i], Math.max(map.getZoom(), 14), { duration: 0.6 });
        markers.forEach((m, j) => { const e = m.getElement(); if (e) e.classList.toggle("is-on", j === i); });
      }
    };
  }

  // ---------- shared pieces ----------
  const tag = (s) => `<span class="tag${s.food ? " food" : ""}">${KIND[s.p.kind] || ""} ${esc(s.p.label)}</span>`;
  const emptyFood = `<div class="empty"><b>🍙</b>這天沒有排餐廳<br/>關掉「只看美食」看完整行程</div>`;

  // 刊頭：每個分頁一個英文大字，副標固定
  function header(word) {
    return `<header class="head"><span class="headsp" aria-hidden="true"></span>
      <div class="title">${word || "DISCOVER"}<small>${esc(TRIP.region || "")} · ${TRIP.days.length} DAYS</small></div>
      <span class="headsp" aria-hidden="true"></span></header>`;
  }
  // 固定在上方的區塊（刊頭＋日期／分類篩選），捲動時刊頭會收起
  const topfix = (html) => `<div class="topfix">${html}</div>`;
  // 章節標題：英文 kicker + 中文大標 + 一行說明（全站共用）
  const lead = (kick, title, meta, right) => `<div class="dayline"><div><span class="kick">${kick}</span><h2>${title}</h2>${meta ? `<p>${meta}</p>` : ""}</div>${right || ""}</div>`;
  const WD_EN = { "日": "SUN", "一": "MON", "二": "TUE", "三": "WED", "四": "THU", "五": "FRI", "六": "SAT" };
  function dayPills() {
    const home = S.mode === "photo", ov = home && S.sub === "overview";
    const back = home ? ` data-sub="${ov ? S.lastSub : S.sub}"` : "";
    return `<div class="days" data-row>${home ? `<button class="day all${ov ? " on" : ""}" data-sub="overview" aria-label="全部天數"><b>ALL</b><span>${TRIP.days.length}天</span></button>` : ""}${TRIP.days.map((d) => `<button${back} class="day${d.day === S.day && !ov ? " on" : ""}${S.food && S.mode !== "meals" && !foodCount(d.day) ? " off" : ""}" data-day="${d.day}">
      <b>D${d.day}</b><span>${d.day === todayDay() ? "今天" : +d.date.slice(5, 7) + "/" + +d.date.slice(8)}</span></button>`).join("")}</div>`;
  }
  function dayChips(n) {
    const h = hotelOn(n), rs = resOn(n), cs = chartersOn(n), md = mealDay(n);
    const todo = rs.filter((r) => r.status === "todo").length;
    const out = [];
    const memoBtn = (cat) => `class="chip" data-mode="memo" data-tab="book" data-cat="${cat}" data-jump="${n}"`;
    if (md && (md.meals || []).length) out.push(`<button class="chip" data-mode="meals" data-day="${n}">🍽 今日 ${md.meals.length} 餐 · 看備案</button>`);
    else if (md && md.note) out.push(`<button class="chip" data-mode="meals" data-day="${n}">🍽 ${esc(md.note)}</button>`);
    const gn = giftItems().filter((o) => o.day === n).length;
    if (gn) out.push(`<button class="chip" data-mode="gift" data-day="${n}">🍰 ${gn} 樣甜點</button>`);
    out.push(h ? `<button ${memoBtn("stay")}>🛏 今晚 ${esc(h.name)}</button>` : `<span class="chip">✈ 返程日</span>`);
    if (rs.length) out.push(`<button ${memoBtn("res").replace('class="chip"', `class="chip${todo ? " warn" : ""}"`)}>📌 預約 ${rs.length - todo}/${rs.length}</button>`);
    cs.forEach((c) => out.push(`<button ${memoBtn("charter")}>🚐 ${esc(c.company || c.title || "包車")}${c.pickupTime ? ` · ${esc(c.pickupTime)} 接` : ""}</button>`));
    return `<div class="chips" data-row>${out.join("")}</div>`;
  }
  const ICON_CARDS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/></svg>`;
  const ICON_LIST = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="1.6"/><circle cx="6" cy="12" r="1.6"/><circle cx="6" cy="18" r="1.6"/><path d="M10 6h10M10 12h10M10 18h10"/></svg>`;
  // 首頁「ALL」：所有天數的照片卡格狀總覽
  function overviewAll() {
    const tog = `<div class="vtog"><button class="${S.allView === "grid" ? "on" : ""}" data-allview="grid" aria-label="照片格">${ICON_CARDS}</button><button class="${S.allView === "list" ? "on" : ""}" data-allview="list" aria-label="全部列表">${ICON_LIST}</button></div>`;
    const headLine = lead("ALL DAYS", "全部行程", `${TRIP.startDate.slice(5)} – ${TRIP.endDate.slice(5)} · ${TRIP.days.length} 天 · ${TRIP.days.reduce((n, d) => n + d.stops.length, 0)} 站`, tog);
    if (S.allView === "list") return [headLine, `<div class="alist">${TRIP.days.map((d) => `<section class="aday">
        <button class="adh" data-day="${d.day}" data-sub="${S.lastSub}"><b>D${d.day}</b><span><strong>${esc(d.title)}</strong><small>${d.date.slice(5)} 週${d.weekday} · ${d.stops.length} 站</small></span><i>›</i></button>
        ${stops(d.day).map((s, i) => `<button class="arow${s.food ? " food" : ""}" data-sday="${d.day}" data-sidx="${i}"><span class="at">${s.time}</span><span class="ath" style="background-image:url('${s.p.photo}')"></span><span class="an"><b>${esc(s.place)}</b><small>${esc(s.p.label)}</small></span></button>`).join("")}
      </section>`).join("")}</div>`];
    return [headLine, `<div class="dgrid">${TRIP.days.map((d, i) => {
        const list = stops(d.day), fc = foodCount(d.day), h = hotelOn(d.day);
        return `<button class="dcard" data-day="${d.day}" data-sub="${S.lastSub}" style="background-image:url('${dayCover(d)}');--d:${i * 35}ms">
          <span class="dn">D${d.day}</span><span class="dd">${d.date.slice(5).replace("/", ".")} 週${d.weekday}</span>
          <span class="dt2"><b>${esc(d.title)}</b><small>${list.length} 站${fc ? ` · 🍴${fc}` : ""}${h ? ` · 🛏 ${esc(h.name)}` : " · 返程"}</small></span></button>`;
      }).join("")}</div>`];
  }
  function dayHead() {
    const d = dayOf(S.day), fc = foodCount(d.day);
    return `${lead(`DAY ${pad2(d.day)} · ${d.date.slice(5).replace("/", ".")} ${WD_EN[d.weekday] || ""} · ${d.stops.length} STOPS`, esc(d.title), "", `<div class="vtog"><button class="${S.sub === "cards" ? "on" : ""}" data-sub="cards" aria-label="照片卡">${ICON_CARDS}</button><button class="${S.sub === "timeline" ? "on" : ""}" data-sub="timeline" aria-label="時間軸">${ICON_LIST}</button></div>`)}
      ${dayChips(S.day)}`;
  }

  // ---------- demo routing：#demo 列表、#demo=<檔名> 在網站內開 mock ----------
  const DEMOS = [
    ["整體風格（新）", [
      ["st-a-washi", "A · 和紙 Editorial", "暖白紙感＋墨色＋朱紅，襯線字；必帶是帳冊", "函館元町公園"],
      ["st-b-fjord", "B · Fjord 北海道藍", "冷白＋海軍藍＋珊瑚，粗黑體；必帶是行李吊牌", "小樽運河"],
      ["st-c-matcha", "C · Matcha Cream", "奶油底＋抹茶＋蜜桃，描邊貼紙感；必帶是便當格", "洞爺湖溫泉"]]],
    ["Trip Notes", [
      ["tn-a-wallet", "A · 票夾 Wallet", "票卡疊在一起，點一張展開", "洞爺溫莎度假SPA飯店"],
      ["tn-b-daybook", "B · 行程手帳 Day Book", "按天捲動，每天照片封面＋備忘", "函館山"],
      ["tn-c-bento", "C · 儀表板 Bento", "選天數，方塊看今晚住宿、航班、預約", "AMS TOWER"]]],
    ["美食地圖", [
      ["fm-a-sheet", "A · 地圖＋抽屜", "滿版地圖，下方卡片滑動看首選與備案", "大門橫丁"],
      ["fm-b-rail", "B · 時段軌道", "小地圖＋早到晚的時段軌道", "洞爺湖溫泉"],
      ["fm-c-atlas", "C · 全程美食圖鑑", "10 天所有餐廳，依城市上色", "狸小路商店街"]]],
    ["其他", [
      ["nf-compare", "六版並排比較", "適合用電腦看", "小樽運河"]]]
  ];
  const demoItem = (id) => { for (const [, items] of DEMOS) for (const it of items) if (it[0] === id) return it; return null; };
  function demoList() {
    return `<div class="pad"><div class="demohead"><button class="mback" data-mode="photo" aria-label="回行程">←</button><div><small>DEMO ROUTING</small><b>UI Mock 預覽</b></div></div>
      ${DEMOS.map(([g, items]) => `<h3 class="demog">${esc(g)}</h3><div class="demolist">${items.map(([id, t, d, ph]) => `
        <button class="democard" data-demo="${id}"><span class="ph" style="background-image:url('${place(ph).photo}')"></span>
          <span class="tx"><b>${esc(t)}</b><small>${esc(d)}</small><code>#demo=${id}</code></span><i>›</i></button>`).join("")}</div>`).join("")}
      <p class="hint">網址加 <code>#demo</code> 就能打開這頁。</p></div>`;
  }
  function demoView(id) {
    const it = demoItem(id);
    return `<div class="demoframe"><div class="demobar"><button data-demo="" aria-label="回 Demo 列表">← Demo</button><b>${esc(it ? it[1] : id)}</b>
      <a href="mocks/${encodeURIComponent(id)}.html" target="_blank" rel="noopener" aria-label="單獨開啟">↗</a></div>
      <iframe src="mocks/${encodeURIComponent(id)}.html" title="${esc(it ? it[1] : id)}"></iframe></div>`;
  }

  // ---------- views ----------
  const views = {
    demo() { return S.demo ? demoView(S.demo) : demoList(); },
    photo() {
      if (S.sub === "overview") { const [h, b] = overviewAll(); return `<div class="pad">${topfix(header() + dayPills() + h)}${b}</div>`; }
      let body;
      if (!S.list.length) body = emptyFood;
      else if (S.sub === "cards") body = `<div class="cards">${S.list.map((s, i) => `
        ${i > 0 && !S.food ? `<div class="legline">↓ 直線 ${fmtKm(s.leg)}</div>` : ""}
        <button class="card" data-detail="${i}" style="background-image:url('${s.p.photo}');--d:${i * 50}ms">
          ${tag(s)}${resFor(S.day, s.place) ? `<span class="cres">${resBadge(S.day, s.place)}</span>` : ""}
          <span class="no">STOP ${pad2(s.no)}</span><span class="go" aria-hidden="true">›</span>
          <div class="bottom"><div><h3>${esc(s.place)}</h3><p>${esc(s.p.blurb)}</p></div><div class="time"><b>${s.time}</b></div></div>
        </button>`).join("")}</div>`;
      else body = S.list.map((s, i) => `
        <div class="row${s.food ? " food" : ""}" style="--d:${i * 40}ms"><div class="t">${s.time}</div>
          <div class="body">${i > 0 && !S.food ? `<div class="leg">↓ 直線 ${fmtKm(s.leg)}</div>` : ""}
            <button class="tile" data-detail="${i}"><div class="thumb" style="background-image:url('${s.p.photo}')"></div>
            <div><span class="k${s.food ? " food" : ""}">${esc(s.p.label)}</span> ${resBadge(S.day, s.place)}<h4>${esc(s.place)}</h4><p>${esc(s.p.blurb)}</p></div></button></div></div>`).join("");
      return `<div class="pad">${topfix(header() + dayPills() + dayHead())}${body}</div>`;
    },

    map() {
      const d = dayOf(S.day), fc = foodCount(d.day);
      return `<div class="mapfull">
        ${S.list.length ? `<div class="lmap" id="lmap"></div><span class="osm">© OpenStreetMap</span>` : `<div class="mapempty">${emptyFood}</div>`}
        <div class="mtop">
          <div class="mbar"><button class="mback" data-mode="photo" aria-label="回行程">←</button><div class="mttl"><small>ROUTE · DAY ${pad2(d.day)} · ${S.list.length} STOPS</small><b>${esc(d.title)}</b></div>
            <button class="filter${S.food ? " on" : ""}" data-ffood>🍴 <em>${fc}</em></button></div>
          ${dayPills()}
        </div>
        ${S.list.length ? `<div class="mbottom">
          <a class="navfab" id="navlink" target="_blank" rel="noopener">導航到選取地點 ↗</a>
          <div class="mstrip" data-scroll>${S.list.map((s, i) => `<button class="mini" data-pick="${i}"><div class="thumb" style="background-image:url('${s.p.photo}')"></div>
            <div><b>${s.no}. ${esc(s.place)}</b><span>${s.time} · ${esc(s.p.label)}${i > 0 && !S.food ? ` · ${fmtKm(s.leg)}` : ""}</span></div></button>`).join("")}</div></div>` : ""}
      </div>`;
    },

    meals() {
      if (!MEALS) return `<div class="pad">${header("FOOD")}<div class="loaderr">${esc(loadError || "餐食資料讀取中…")}</div></div>`;
      const [top, body] = foodAtlas();
      return `<div class="pad">${topfix(header("FOOD") + top)}${body}</div>`;
    },

    gift() {
      if (!GIFTS) return `<div class="pad">${header("SWEETS")}<div class="loaderr">${esc(loadError || "資料讀取中…")}</div></div>`;
      const [top, body] = giftAtlas();
      return `<div class="pad">${topfix(header("SWEETS") + top)}${body}</div>`;
    },

    memo() {
      const items = memo("packing").reduce((n, g) => n + (g.items || []).length, 0);
      // 一排 tab：出發前必帶 + 機票、包車、住宿、預約、餐食
      const cnt = (k) => !MEMO ? "" : k === "charter" ? memo("charters").length : k === "flight" ? memo("flights").length : k === "res" ? memo("reservations").length : TRIP.days.reduce((n, d) => n + dayRows(d.day).filter((r) => r.cat === k).length, 0);
      const tabs = `<button class="${S.memoTab === "packing" ? "on" : ""}" data-tab="packing">🧳 出發前必帶 <em>${items}</em></button>` +
        CATS.map(([k, l]) => `<button class="${S.memoTab === "book" && S.cat === k ? "on" : ""}" data-cat="${k}">${l} <em>${cnt(k)}</em></button>`).join("");
      BOOK_TOP = "";
      const body = !MEMO ? `<div class="loaderr">${esc(loadError || "備忘錄讀取中…")}</div>` : S.memoTab === "packing" ? packingView() : bookView();
      return `<div class="pad">${topfix(`${header("NOTES")}
        <div class="ntab2" data-row>${tabs}</div>${BOOK_TOP}`)}
        <div class="nbody">${body}</div></div>`;
    }
  };

  // ---------- 美食圖鑑（全程，無地圖；點選後可開 Google 地圖） ----------
  const CITIES = [["函館", 41.78, 140.74], ["洞爺湖", 42.56, 140.83], ["登別", 42.47, 141.16], ["札幌", 43.06, 141.35], ["小樽", 43.19, 141.0]];
  const CITY_COLOR = { "函館": "#e48b6b", "洞爺湖": "#6b9be4", "登別": "#9b7be0", "札幌": "#3a9a64", "小樽": "#d4a017" };
  const APPROX = { "十字街銀座店": [41.7627, 140.7139], "函館站": [41.7738, 140.7268], "尼克斯海洋公園": [42.4573, 141.1795] };
  let OPTS = null;
  function foodOptions() {
    if (OPTS) return OPTS;
    const byPhoto = {};
    Object.keys(DATA.places).forEach((k) => { byPhoto[DATA.places[k].photo] = DATA.places[k]; });
    const nearest = (lat, lng) => CITIES.slice().sort((a, b) => Math.hypot(a[1] - lat, a[2] - lng) - Math.hypot(b[1] - lat, b[2] - lng))[0][0];
    OPTS = [];
    (MEALS.days || []).forEach((d) => (d.meals || []).forEach((m, si) => {
      const main = mainOptions(m), opts = m.options || [];
      opts.forEach((o, oi) => {
        let ll = o.lat && o.lng ? [o.lat, o.lng] : o.photo && byPhoto[o.photo] ? [byPhoto[o.photo].lat, byPhoto[o.photo].lng] : APPROX[o.area] || null;
        const lblCity = (CITIES.find(([c]) => (d.label || "").includes(c)) || [""])[0];
        const pickCity = opts.filter((x) => x !== o && x.photo && byPhoto[x.photo]).map((x) => nearest(byPhoto[x.photo].lat, byPhoto[x.photo].lng))[0];
        OPTS.push(Object.assign({}, o, {
          id: `${d.day}-${si}-${oi}`, day: d.day, slot: m.slot, si, oi,
          role: main.includes(o) ? (o.pick ? "pick" : "plan") : main.length ? "backup" : "cand",
          city: ll ? nearest(ll[0], ll[1]) : (o.area && pickCity) || lblCity || pickCity || "其他"
        }));
      });
    }));
    return OPTS;
  }
  const ROLE = { pick: "✓ 首選", plan: "安排", backup: "備案", cand: "候選" };
  const isMain = (o) => o.role === "pick" || o.role === "plan";
  const SLOT_EN = { "早餐": "BREAKFAST", "早午餐": "BRUNCH", "午餐": "LUNCH", "下午茶": "TEA TIME", "晚餐": "DINNER", "宵夜": "LATE NIGHT" };
  const SLOT_ORDER = ["早餐", "早午餐", "午餐", "下午茶", "晚餐", "宵夜"];
  const optQuery = (o) => o.name + (o.area ? " " + o.area : "");
  const noMap = (o) => !o.area && /超商|便利商店/.test(o.name);

  function foodAtlas() {
    const all = foodOptions(), F = S.mf;
    const base = all.filter((o) => !F.day || o.day === F.day);
    const inSlot = base.filter((o) => F.slot === "all" || o.slot === F.slot);
    const list = inSlot.filter((o) => F.role === "all" || (F.role === "pick" ? isMain(o) : !isMain(o)));
    const slots = SLOT_ORDER.filter((x) => all.some((o) => o.slot === x));
    const active = [F.day && `D${F.day}`, F.slot !== "all" && F.slot, F.role !== "all" && "首選"].filter(Boolean);
    const has = (n) => all.some((o) => o.day === n);
    const dates = `<div class="days fdays" data-row><button class="day all${F.day ? "" : " on"}" data-mf="day:0"><b>ALL</b><span>${all.length}間</span></button>${TRIP.days.map((d) => `<button class="day${F.day === d.day ? " on" : ""}${has(d.day) ? "" : " off"}" data-mf="day:${d.day}">
      <b>D${d.day}</b><span>${d.day === todayDay() ? "今天" : +d.date.slice(5, 7) + "/" + +d.date.slice(8)}</span></button>`).join("")}</div>`;
    const filters = `<div class="ff2">${dates}
      <div class="ffrow"><div class="ffslots" data-row>${[["all", "全部時段"], ...slots.map((x) => [x, x])].map(([k, l]) => `<button class="${F.slot === k ? "on" : ""}" data-mf="slot:${k}">${esc(l)}</button>`).join("")}</div>
        <button class="ffpick${F.role === "pick" ? " on" : ""}" data-mf="role:${F.role === "pick" ? "all" : "pick"}">只看首選</button></div>
    </div>`;
    const nd = (MEALS.days || []).filter((d) => !(d.meals || []).length && d.note && (!F.day || d.day === F.day) && F.slot === "all");
    const ng = []; // 連續且說明相同的天數合併成一張，例如 D7–D8
    nd.forEach((d) => { const last = ng[ng.length - 1]; if (last && last.note === d.note && last.to === d.day - 1) last.to = d.day; else ng.push({ from: d.day, to: d.day, note: d.note, label: d.label }); });
    const notes = ng.map((g) => `<div class="notecard slim"><span>🚌</span><div><b>D${g.from}${g.to > g.from ? "–D" + g.to : ""} 不用找餐廳</b>${esc(g.note)}</div></div>`).join("");
    // 雜誌菜單式：每天一張，時段一區，首選大字黑標、備案小字列在下面，不放每間餐廳的照片
    const days = [...new Set(list.map((o) => o.day))].sort((x, y) => x - y);
    const row = (o) => {
      const main = isMain(o), sub = [o.dish, o.area].filter(Boolean).map(esc).join(" · ");
      return `<button class="mrow ${main ? "main" : "bk"}" data-food="${o.id}"><span class="ml ${o.role}">${ROLE[o.role].replace("✓ ", "")}</span>
        <span class="mt"><b>${esc(o.name)}</b>${sub || o.when || o.note ? `<small>${o.when ? `<em class="mw">${esc(o.when)}</em>` : ""}${sub}${o.note ? ` <em class="mn">${esc(o.note)}</em>` : ""}</small>` : ""}</span><i>›</i></button>`;
    };
    const body = days.length ? days.map((dn) => {
      const l = list.filter((o) => o.day === dn), d = dayOf(dn), md = mealDay(dn) || {};
      const keys = [...new Set(l.map((o) => o.si))].sort((x, y) => x - y);
      return `<section class="mday"><div class="mdh"><b>D${dn}</b><div><span class="kick">${d.date.slice(5).replace("/", ".")} ${WD_EN[d.weekday] || ""}</span><h3>${esc(md.label || d.title)}</h3></div><small>${keys.length} 餐 · ${l.length} 間</small></div>
        ${keys.map((si) => {
          const g = l.filter((o) => o.si === si), allIn = all.filter((o) => o.day === dn && o.si === si);
          const mains = g.filter(isMain), rest = g.filter((o) => !isMain(o)), mainN = allIn.filter(isMain).length;
          const status = mainN ? (allIn.length > mainN ? `首選 ${mainN} · 備案 ${allIn.length - mainN}` : "尚無備案") : `尚未決定 · ${allIn.length} 個候選`;
          return `<div class="mslot"><div class="msh"><span class="mi">${SLOT_ICON[g[0].slot] || "🍽"}</span><b>${esc(g[0].slot)}</b><span class="kick">${SLOT_EN[g[0].slot] || ""}</span><small class="${mainN && allIn.length === mainN ? "nobk" : !mainN ? "undec" : ""}">${status}</small></div>
            ${mains.map(row).join("")}${rest.length ? `<div class="mbk">${rest.map(row).join("")}</div>` : ""}</div>`;
        }).join("")}</section>`;
    }).join("") : `<div class="empty"><b>🍽</b>${F.day && !has(F.day) ? `D${F.day} 還沒有排餐廳` : "沒有符合的餐廳"}<br/><button class="linkbtn" data-mf="reset">清除篩選</button></div>`;
    return [`${lead("FOOD ATLAS", "美食圖鑑", `${list.length} 間${active.length ? ` · 已篩選 <button class="fclear" data-mf="reset">清除</button>` : " · 點餐廳可開 Google 地圖"}`)}${filters}`, notes + body];
  }

  // ---------- 伴手禮・甜點：和美食圖鑑同一套雜誌菜單排版，按天 → 地點分區 ----------
  const GTAG = ["現吃", "外帶", "內用", "限定"];
  const GTAG_CLS = { "現吃": "eat", "外帶": "togo", "內用": "sit", "限定": "only" };
  function giftItems() {
    const out = [];
    ((GIFTS && GIFTS.days) || []).forEach((d) => (d.spots || []).forEach((sp, si) => (sp.items || []).forEach((it, ii) => out.push(Object.assign({}, it, { id: `${d.day}-${si}-${ii}`, day: d.day, si, spot: sp.spot })))));
    return out;
  }
  function giftAtlas() {
    const all = giftItems(), F = S.gf, gd = (n) => ((GIFTS && GIFTS.days) || []).find((d) => d.day === n) || {};
    const list = all.filter((o) => (!F.day || o.day === F.day) && (F.tag === "all" || o.tag === F.tag));
    const has = (n) => all.some((o) => o.day === n);
    const dates = `<div class="days fdays" data-row><button class="day all${F.day ? "" : " on"}" data-gf="day:0"><b>ALL</b><span>${all.length}樣</span></button>${TRIP.days.map((d) => `<button class="day${F.day === d.day ? " on" : ""}${has(d.day) ? "" : " off"}" data-gf="day:${d.day}">
      <b>D${d.day}</b><span>${d.day === todayDay() ? "今天" : +d.date.slice(5, 7) + "/" + +d.date.slice(8)}</span></button>`).join("")}</div>`;
    const tags = GTAG.filter((t) => all.some((o) => o.tag === t));
    const filters = `<div class="ff2">${dates}<div class="ffrow"><div class="ffslots" data-row>${[["all", "全部"], ...tags.map((t) => [t, t])].map(([k, l]) => `<button class="${F.tag === k ? "on" : ""}" data-gf="tag:${k}">${esc(l)}</button>`).join("")}</div></div></div>`;
    const active = F.day || F.tag !== "all";
    const row = (o) => `<button class="mrow main grow" data-gift="${o.id}"><span class="ml g-${GTAG_CLS[o.tag] || "eat"}">${esc(o.tag || "現吃")}</span>
      <span class="mt"><b>${esc(o.item)}</b><small>${esc(o.shop)}${o.note ? ` <em class="mn">${esc(o.note)}</em>` : ""}</small></span>${o.photo ? `<span class="gth" style="background-image:url('${esc(o.photo)}')"></span>` : "<i>›</i>"}</button>`;
    const days = [...new Set(list.map((o) => o.day))].sort((x, y) => x - y);
    const body = days.length ? days.map((dn) => {
      const l = list.filter((o) => o.day === dn), d = dayOf(dn), g = gd(dn);
      const keys = [...new Set(l.map((o) => o.si))].sort((x, y) => x - y);
      return `<section class="mday"><div class="mdh"><b>D${dn}</b><div><span class="kick">${d.date.slice(5).replace("/", ".")} ${WD_EN[d.weekday] || ""}</span><h3>${esc(g.label || d.title)}</h3></div><small>${l.length} 樣</small></div>
        ${g.intro ? `<p class="gintro">${esc(g.intro)}</p>` : ""}
        ${keys.map((si) => { const gg = l.filter((o) => o.si === si);
          return `<div class="mslot"><div class="msh"><span class="mi">📍</span><b>${esc(gg[0].spot)}</b><small>${gg.length} 樣</small></div>${gg.map(row).join("")}</div>`; }).join("")}</section>`;
    }).join("") : `<div class="empty"><b>🍰</b>${F.day && !has(F.day) ? `D${F.day} 沒有排甜點` : "沒有符合的項目"}<br/><button class="linkbtn" data-gf="reset">清除篩選</button></div>`;
    return [`${lead("SWEETS & GIFTS", "伴手禮・甜點", `${list.length} 樣${active ? ` · 已篩選 <button class="fclear" data-gf="reset">清除</button>` : " · 點項目可開 Google 地圖"}`)}${filters}`, body];
  }
  function giftSheet(id) {
    const o = giftItems().find((x) => x.id === id);
    if (!o) return "";
    const d = dayOf(o.day), q = o.shop + " " + (o.spot.includes(o.shop) ? "" : o.spot);
    const sib = giftItems().filter((x) => x.day === o.day && x.id !== o.id);
    return `<div class="sph2${o.photo ? "" : " nophoto"}" ${o.photo ? `style="background-image:url('${esc(o.photo)}')"` : `data-ico="🍰"`}><button class="x" data-close aria-label="關閉">✕</button></div>
      <div class="sin"><span class="tag food">${esc(o.tag || "現吃")}</span>${o.note ? ` <span class="status st-todo">${esc(o.note)}</span>` : ""}
        <h3>${esc(o.item)}</h3><p><b>${esc(o.shop)}</b></p>${o.desc ? `<p class="blurb">${esc(o.desc)}</p>` : ""}
        <div class="facts"><div><small>日期</small><b>D${o.day} · ${d.date.slice(5)}</b></div><div><small>地點</small><b>${esc(o.spot)}</b></div></div>
        <a class="btn" href="${searchLink(q.trim())}" target="_blank" rel="noopener">在 Google 地圖開啟 ↗</a>
        <p class="gq">搜尋「${esc(q.trim())}」</p>
        ${sib.length ? `<div class="sibs"><h4>同一天的其他甜點</h4>${sib.map((x) => `<button class="sib" data-gift="${x.id}"><span class="th${x.photo ? "" : " nophoto"}" ${x.photo ? `style="background-image:url('${esc(x.photo)}')"` : ""}></span><span><b>${esc(x.item)}</b><small>${esc(x.shop)} · ${esc(x.spot)}</small></span><i>›</i></button>`).join("")}</div>` : ""}
      </div>`;
  }

  function foodSheet(id) {
    const o = foodOptions().find((x) => x.id === id);
    if (!o) return "";
    const d = dayOf(o.day), sib = foodOptions().filter((x) => x.day === o.day && x.si === o.si && x.id !== o.id);
    const q = optQuery(o);
    return `<div class="sph2${o.photo ? "" : " nophoto"}" ${o.photo ? `style="background-image:url('${esc(o.photo)}')"` : `data-ico="${SLOT_ICON[o.slot] || "🍽"}"`}><button class="x" data-close aria-label="關閉">✕</button></div>
      <div class="sin"><span class="tag food">${ROLE[o.role]}</span>${o.when ? ` <span class="tag">${esc(o.when)}</span>` : ""}${o.note ? ` <span class="status st-todo">${esc(o.note)}</span>` : ""}
        <h3>${esc(o.name)}</h3>${o.dish ? `<p>${esc(o.dish)}</p>` : ""}
        <div class="facts"><div><small>日期</small><b>D${o.day} · ${d.date.slice(5)}</b></div><div><small>時段</small><b>${esc(o.slot)}</b></div><div><small>地點</small><b>${esc(o.area || o.city || "—")}</b></div></div>
        ${noMap(o) ? "" : `<a class="btn" href="${searchLink(q)}" target="_blank" rel="noopener">在 Google 地圖開啟 ↗</a>
        <p class="gq">搜尋「${esc(q)}」</p>`}
        ${sib.length ? `<div class="sibs"><h4>同時段其他選項</h4>${sib.map((x) => `<button class="sib" data-food="${x.id}"><span class="th${x.photo ? "" : " nophoto"}" ${x.photo ? `style="background-image:url('${esc(x.photo)}')"` : ""}></span><span><b>${esc(x.name)}</b><small>${ROLE[x.role]}${x.area ? " · " + esc(x.area) : ""}</small></span><i>›</i></button>`).join("")}</div>` : ""}
      </div>`;
  }

  // ---------- 票卡：機票、包車（不用照片，像實體票根） ----------
  const dash = (v) => (v ? esc(v) : `<span class="blank">—</span>`);
  const tixWrap = (cls, open, asDiv, band, main, stub) => {
    const el = asDiv ? "div" : "button";
    return `<${el} class="tix ${cls}"${asDiv ? "" : ` data-open="${open}"`}><div class="tband">${band}</div>
      <div class="tbody"><div class="tmain">${main}</div><div class="tstub">${stub}</div></div></${el}>`;
  };
  function flightTicket(f, i, asDiv) {
    const d = TRIP.days.find((x) => x.date === f.date);
    return tixWrap("fl", `flight:${i}`, asDiv,
      `<b>BOARDING PASS</b><span>${esc(f.direction)}${f.cabin ? " · " + esc(f.cabin) : ""}</span>`,
      `<div class="troute"><div><b>${esc(code(f.from)) || "—"}</b><small>${esc(city(f.from)) || "出發地"}</small></div>
        <i class="tline"><em>✈</em></i><div><b>${esc(code(f.to)) || "—"}</b><small>${esc(city(f.to)) || "目的地"}</small></div></div>
       <div class="tmeta"><div><small>日期</small><b>${esc(f.date.slice(5))}${d ? " 週" + d.weekday : ""}</b></div><div><small>航班</small><b>${dash(f.flightNo)}</b></div>
        <div><small>起飛</small><b>${dash(f.departure)}</b></div><div><small>抵達</small><b>${dash(f.arrival)}</b></div></div>`,
      `<small>飛行時間</small><b class="big">${f.duration ? esc(f.duration.replace(/\s*小時\s*/, "h").replace(/\s*分(鐘)?/, "m")) : "—"}</b><small>機型</small><b>${dash((f.aircraft || "").replace(/^Airbus\s+/i, ""))}</b>`);
  }
  function charterTicket(c, i, asDiv) {
    const ds = (c.days || []).slice().sort((a, b) => a - b);
    return tixWrap("ch", `charter:${i}`, asDiv,
      `<b>CHARTER</b><span>${ds.length ? ds.map((n) => "D" + n).join(" · ") : "未排日期"}</span>`,
      `<h4>${esc(c.company || c.title || "包車")}</h4>
       <div class="tpath"><div><i></i><small>上車</small><b>${dash(c.pickupPlace)}</b></div><div><i></i><small>下車</small><b>${dash(c.dropoffPlace)}</b></div></div>
       <div class="tmeta"><div><small>時數</small><b>${dash(c.hours)}</b></div><div><small>費用</small><b>${dash(c.price)}</b></div><div><small>超時</small><b>${dash(c.overtime)}</b></div><div><small>車型</small><b>${dash(c.vehicle)}</b></div></div>`,
      `<small>接送</small><b class="big">${c.pickupTime ? esc(c.pickupTime) : "—"}</b><small>預約編號</small>${c.bookingRef ? `<b>${esc(c.bookingRef)}</b>` : `<b class="todo">待補</b>`}`);
  }

  // ---------- Trip Notes：行程手帳 + 出發前必帶 ----------
  const CATS = [["flight", "✈ 機票"], ["charter", "🚐 包車"], ["stay", "🛏 住宿"], ["res", "📌 預約"]];
  const STAY_TINT = ["seg0", "seg1", "seg2"];
  function dayRows(n) {
    const d = dayOf(n), rows = [];
    flightsOn(n).forEach((f) => rows.push({ cat: "flight", ico: "✈", tix: flightTicket(f, memo("flights").indexOf(f)), t: `${f.direction}${f.flightNo ? " · " + f.flightNo : ""}`, s: `${f.from || "出發地"} → ${f.to || "目的地"}${f.departure ? " · " + f.departure + " 起飛" : ""}`, x: "", open: `flight:${memo("flights").indexOf(f)}` }));
    chartersOn(n).forEach((c) => rows.push({ cat: "charter", ico: "🚐", tix: charterTicket(c, memo("charters").indexOf(c)), t: `包車 · ${c.company || c.title || ""}`, s: [c.pickupTime && c.pickupTime + " 接", c.pickupPlace, c.vehicle].filter(Boolean).join(" · ") || "細節待補", x: "", open: `charter:${memo("charters").indexOf(c)}` }));
    const out = checkoutOn(n), h = hotelOn(n);
    if (out && (!h || h.name !== out.name)) rows.push({ cat: "stay", ico: "🧳", t: "退房", s: out.name, x: "", open: `hotel:${memo("hotels").indexOf(out)}` });
    if (h) rows.push({ cat: "stay", ico: "🛏", t: h.checkIn === d.date ? "入住" : "續住", s: `${h.name}${h.checkIn === d.date && h.checkInTime ? " · " + h.checkInTime + " 後" : ""}`, x: (h.todo && h.checkIn === d.date ? `<span class="status st-todo">待辦</span>` : "") + `<span class="th" style="background-image:url('${place(h.name).photo}')"></span>`, open: `hotel:${memo("hotels").indexOf(h)}` });
    resOn(n).forEach((r) => rows.push({ cat: "res", ico: "📌", t: r.place, s: `${r.type} · ${r.time}`, x: badge(r), open: `res:${memo("reservations").indexOf(r)}` }));
    const md = mealDay(n);
    if (md && (md.meals || []).length) md.meals.forEach((m, si) => {
      const mo = mainOptions(m), rest = (m.options || []).filter((o) => !mo.includes(o));
      rows.push({ cat: "food", ico: SLOT_ICON[m.slot] || "🍽", t: `${m.slot} · ${mo.length ? mo.map((o) => o.name).join("／") : "尚未決定"}`, s: rest.length ? `${mo.length ? "備案" : "候選"}：${rest.map((o) => o.name).join("、")}` : "尚無備案", x: "", open: `meal:${n}-${si}` });
    });
    else if (md && md.note) rows.push({ cat: "food", ico: "🍽", t: "餐食", s: md.note, x: "", open: "" });
    return rows;
  }
  function stayTimeline() {
    const hs = memo("hotels"), NN = TRIP.days.length - 1;
    if (!hs.length) return "";
    const at = (date) => TRIP.days.findIndex((d) => d.date === date);
    const night = Array(NN).fill(-1);
    hs.forEach((h, i) => { const st = at(h.checkIn); if (st >= 0) for (let k = 0; k < nightsOf(h); k++) if (st + k < NN) night[st + k] = i; });
    const td = todayDay(), tonight = td && td <= NN ? td - 1 : -1;
    const bars = hs.map((h, i) => { const st = at(h.checkIn), n = nightsOf(h);
      return st < 0 ? "" : `<button class="sbar2 ${STAY_TINT[i % 3]}" data-open="hotel:${i}" style="grid-column:${st + 1} / span ${n}">${n}晚</button>`; }).join("")
      + night.map((v, k) => (v < 0 ? `<span class="sgap" style="grid-column:${k + 1}">未訂</span>` : "")).join("");
    const ticks = TRIP.days.map((d, i) => `<span style="left:${(i / NN) * 100}%"${d.day === td ? ' class="on"' : ""}>D${d.day}</span>`).join("");
    const md = (date) => { const d = TRIP.days[at(date)]; return `${date.slice(5).replace("/", ".")}${d ? " 週" + d.weekday : ""}`; };
    return `<section class="staycard"><div class="sch"><div><span class="kick">STAYS</span><b>住宿時間軸</b></div><small>${night.filter((v) => v >= 0).length} / ${NN} 晚 · ${hs.length} 間</small></div>
      <div class="stl" style="--nn:${NN}">${tonight >= 0 ? `<em class="tonight" style="left:${((tonight + 0.5) / NN) * 100}%">今晚</em>` : ""}
        <div class="sgrid">${bars}</div><div class="sticks">${ticks}</div></div>
      </section>
      <div class="hlist">${hs.map((h, i) => { const n = nightsOf(h), tint = STAY_TINT[i % 3], wd = (date) => { const d = TRIP.days[at(date)]; return d ? "週" + d.weekday : ""; };
        return `<article class="hcard" data-open="hotel:${i}">
          <div class="hch"><i class="${tint}">${i + 1}</i><div><b>${esc(h.name)}</b><small>${esc([h.alias, h.platform].filter(Boolean).join(" · ")) || "&nbsp;"}</small></div><span class="nn"><b>${n}</b><small>晚</small></span></div>
          <div class="hio"><div><small>入住</small><b>${esc(h.checkIn.slice(5).replace("/", "."))}</b><em>${wd(h.checkIn)}${h.checkInTime ? " · " + esc(h.checkInTime) + " 後" : ""}</em></div><i>→</i>
            <div><small>退房</small><b>${esc(h.checkOut.slice(5).replace("/", "."))}</b><em>${wd(h.checkOut)}${h.checkOutTime ? " · " + esc(h.checkOutTime) + " 前" : ""}</em></div></div>
          ${h.address ? `<p class="haddr"><span>📍</span>${esc(h.address)}</p>` : `<p class="haddr none"><span>📍</span>地址待補</p>`}
          ${h.todo ? `<p class="htd"><b>入住前要做</b>${esc(h.todo)}</p>` : ""}
          <div class="hbtns">${h.url ? `<a href="${esc(h.url)}" target="_blank" rel="noopener">房源頁面 ↗</a>` : ""}<a href="${esc(h.mapUrl || mapsLink(place(h.name)))}" target="_blank" rel="noopener">地圖 ↗</a><span>詳細 ›</span></div></article>`; }).join("")}</div>`;
  }
  let BOOK_TOP = ""; // 行程手帳的分類 tag 與日期索引，放在 Notes 上方固定區
  function bookView() {
    const all = TRIP.days.map((d) => [d, dayRows(d.day)]);
    const count = (c) => all.reduce((n, [, r]) => n + r.filter((x) => x.cat === c).length, 0);
    const loose = memo("charters").filter((c) => !(c.days || []).length);
    const cats = CATS.map(([k, l]) => { const n = k === "all" ? "" : k === "charter" ? count(k) + loose.length : count(k);
      return `<button class="${S.cat === k ? "on" : ""}" data-cat="${k}">${l}${n !== "" ? ` <em>${n}</em>` : ""}</button>`; }).join("");
    const shown = all.map(([d, rows]) => [d, rows.filter((r) => r.cat === S.cat)]).filter(([, r]) => r.length);
    const looseHtml = loose.length && S.cat === "all" ? `<section class="bkloose"><h4>🚐 未排日期的包車</h4><p>在 memo.json 的 days 填入天數，就會出現在對應的日期</p>${loose.map((c) => charterTicket(c, memo("charters").indexOf(c))).join("")}</section>` : "";
    const sticky = "";
    BOOK_TOP = "";
    if (S.cat === "res") return `${lead("RESERVATIONS", "預約", "點卡片看人數、時間與備註")}${sticky}${resView()}`;
    // 機票、包車：直接列票卡，不用每日照片封面
    if (S.cat === "flight" || S.cat === "charter") {
      const list = S.cat === "flight" ? memo("flights").map((f, i) => flightTicket(f, i)) : memo("charters").map((c, i) => charterTicket(c, i));
      return `${lead(S.cat === "flight" ? "FLIGHTS" : "CHARTER", S.cat === "flight" ? "機票" : "包車", `${list.length} 張 · 點票卡看詳細`)}${sticky}
        <div class="tixlist">${list.length ? list.join("") : `<div class="empty">還沒有${S.cat === "flight" ? "機票" : "包車"}資料</div>`}</div>`;
    }
    if (S.cat === "stay") return stayTimeline();
    return `
      ${sticky}
      ${looseHtml}
      ${shown.length ? shown.map(([d, rows]) => `<section class="bkday" id="bk-d${d.day}">
        <div class="bkban" style="background-image:url('${dayCover(d)}')"><em>${d.date.slice(5)} 週${d.weekday}</em><b>DAY ${d.day}</b><h3>${esc(d.title)}</h3></div>
        <div class="bkrows">${rows.some((r) => r.tix) ? `<div class="bktix">${rows.filter((r) => r.tix).map((r) => r.tix).join("")}</div>` : ""}${rows.length ? rows.filter((r) => !r.tix).map((r) => `<button class="bkr c-${r.cat}"${r.open ? ` data-open="${r.open}"` : ""}><i>${r.ico}</i><span><b>${esc(r.t)}</b><small>${esc(r.s)}</small></span>${r.x}${r.open ? "<em>›</em>" : ""}</button>`).join("") : `<p class="bknone">沒有備忘</p>`}</div></section>`).join("")
        : `<div class="empty">沒有這類備忘</div>`}`;
  }
  function resView() {
    const rs = memo("reservations").map((r, i) => ({ r, i })).sort((a, b) => a.r.day - b.r.day || String(a.r.time).localeCompare(String(b.r.time)));
    if (!rs.length) return `<div class="empty">還沒有預約資料<br/>在 data/memo.json 的 reservations 加上</div>`;
    const by = (st) => rs.filter((x) => (x.r.status || "todo") === st);
    const todo = by("todo"), done = by("done"), none = by("none");
    const card = ({ r, i }) => { const d = dayOf(r.day);
      return `<button class="rcard${r.status === "todo" ? " todo" : ""}" data-open="res:${i}">
        <span class="rph" style="background-image:url('${resPhoto(r)}')"><b>D${r.day}</b></span>
        <span class="rtx"><em>${d.date.slice(5).replace("/", ".")} 週${d.weekday} · ${esc(r.time || "時間未定")}</em><b>${esc(r.place)}</b>
          <small>${[r.type, r.people].filter(Boolean).map(esc).join(" · ")}${r.people ? "" : " · 人數待補"}</small>${r.note ? `<i>${esc(r.note)}</i>` : ""}</span>
        ${badge(r)}</button>`; };
    const sec = (k, t, list) => (list.length ? `<section class="rsec"><h3><span class="kick">${k}</span>${t}<small>${list.length} 筆</small></h3><div class="rlist">${list.map(card).join("")}</div></section>` : "");
    return `<div class="rstat"><div class="todo"><b>${todo.length}</b><span>還沒訂</span></div><div class="done"><b>${done.length}</b><span>已訂好</span></div><div><b>${rs.length}</b><span>全部</span></div></div>
      ${sec("TO BOOK", "還沒訂", todo)}${sec("CONFIRMED", "已訂好", done)}${sec("NO BOOKING", "不需預約", none)}`;
  }
  const PACK_ICON = { "證件": "🛂", "保暖": "🧣", "電子": "🔌", "日用": "🧴", "藥品": "💊", "衣物": "👕" };
  function packingView() {
    const gs = memo("packing");
    if (!gs.length) return `<div class="empty">還沒有必帶物品<br/>在 data/memo.json 的 packing 加上清單</div>`;
    const total = gs.reduce((n, g) => n + (g.items || []).length, 0);
    const days = Math.ceil((new Date(TRIP.startDate.replace(/\//g, "-")) - new Date()) / 864e5);
    return `<section class="packhero" style="background-image:url('${TRIP.heroPhoto}')"><small>BEFORE YOU GO</small><h2>出發前<br/>必帶物品</h2>
        <div class="phstats"><div><b>${total}</b><span>項</span></div><div><b>${gs.length}</b><span>類</span></div>${days > 0 ? `<div><b>${days}</b><span>天後出發</span></div>` : ""}</div></section>
      <div class="packjump">${gs.map((g, i) => `<button data-jumppack="${i}"><span>${PACK_ICON[g.category] || "🎒"}</span>${esc(g.category)}</button>`).join("")}</div>
      ${gs.map((g, i) => `<section class="packcard t${i % 4}" id="pk-${i}"><div class="pkh"><span class="pki">${PACK_ICON[g.category] || "🎒"}</span><div><b>${esc(g.category)}</b><small>${(g.items || []).length} 項</small></div></div>
        <ol>${(g.items || []).map((t, j) => `<li><em>${String(j + 1).padStart(2, "0")}</em>${esc(t)}</li>`).join("")}</ol></section>`).join("")}`;
  }

  // 詳細資料（底部彈出）
  function infoSheet(key) {
    const [kind, id] = key.split(":");
    const x = (t) => `<div class="sin2"><button class="x2" data-close aria-label="關閉">✕</button>${t}</div>`;
    if (kind === "hotel") { const h = memo("hotels")[+id]; if (!h) return "";
      const link = (u, t, cls) => `<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
      return `<div class="sph2" style="background-image:url('${place(h.name).photo}')"><button class="x" data-close aria-label="關閉">✕</button></div><div class="sin"><span class="tag">🛏 住宿 · ${nightsOf(h)} 晚</span>${h.platform ? ` <span class="tag plat">${esc(h.platform)}</span>` : ""}<h3>${esc(h.name)}</h3>${h.alias ? `<p class="alias">${esc(h.alias)}</p>` : ""}
        <div class="dates"><div><small>入住</small><b>${esc(h.checkIn.slice(5))}</b><small>${h.checkInTime ? esc(h.checkInTime) + " 後" : "&nbsp;"}</small></div><i>→</i><div><small>退房</small><b>${esc(h.checkOut.slice(5))}</b><small>${h.checkOutTime ? esc(h.checkOutTime) + " 前" : "&nbsp;"}</small></div></div>
        ${h.todo ? `<div class="htodo"><b>入住前要做</b>${esc(h.todo)}</div>` : ""}
        <dl class="kv"><dt>訂房編號</dt><dd>${val(h.bookingRef)}</dd><dt>房型</dt><dd>${val(h.roomType)}</dd><dt>電話</dt><dd>${h.phone ? `<a href="tel:${esc(h.phone)}">${esc(h.phone)}</a>` : val("")}</dd><dt>地址</dt><dd>${val(h.address)}</dd>${h.mapCode ? `<dt>MAPCODE</dt><dd>${esc(h.mapCode)}</dd>` : ""}</dl>
        ${h.note ? `<p class="note">${esc(h.note)}</p>` : ""}
        <div class="hacts">${h.url ? link(h.url, "房源頁面 ↗", "btn") : ""}${link(h.mapUrl || mapsLink(place(h.name)), "Google 地圖 ↗", h.url ? "btn ghost" : "btn")}</div>
        ${h.guideUrl ? `<p class="gq">${link(h.guideUrl, "街區指南（房東推薦）↗", "rlink")}</p>` : ""}</div>`; }
    if (kind === "flight") { const f = memo("flights")[+id]; if (!f) return "";
      return x(`<span class="tag">✈ 機票</span><h3>${esc(f.direction)}${f.flightNo ? " · " + esc(f.flightNo) : ""}</h3>${flightTicket(f, +id, true)}
        <dl class="kv"><dt>航空公司</dt><dd>${val(f.airline)}</dd><dt>艙等</dt><dd>${val(f.cabin)}</dd><dt>機型</dt><dd>${val(f.aircraft)}</dd><dt>飛行時間</dt><dd>${val(f.duration)}</dd>
          <dt>出發航廈</dt><dd>${val(f.fromTerminal)}</dd><dt>抵達航廈</dt><dd>${val(f.toTerminal)}</dd><dt>行李</dt><dd>${val(f.baggage)}</dd></dl>${f.note ? `<p class="note">${esc(f.note)}</p>` : ""}`); }
    if (kind === "charter") { const c = memo("charters")[+id]; if (!c) return "";
      const ds = (c.days || []).slice().sort((a, b) => a - b);
      return x(`<span class="tag">🚐 包車</span><h3>${esc(c.company || c.title || "包車")}</h3>${charterTicket(c, +id, true)}
        <div class="daytags">${ds.length ? ds.map((n) => `<button data-day="${n}" data-mode="photo">D${n}</button>`).join("") : `<span>尚未指定日期（在 JSON 的 days 填入天數，例如 [3, 5]）</span>`}</div>
        <dl class="kv"><dt>電話</dt><dd>${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : val("")}</dd><dt>LINE</dt><dd>${val(c.line)}</dd><dt>費用</dt><dd>${val(c.price)}</dd><dt>超時費</dt><dd>${val(c.overtime)}</dd></dl>
        ${c.note ? `<p class="note">${esc(c.note)}</p>` : ""}`); }
    if (kind === "res") { const r = memo("reservations")[+id]; if (!r) return "";
      const d = dayOf(r.day), known = !!DATA.places[r.place], todo = r.status === "todo";
      return `<div class="sph2" style="background-image:url('${resPhoto(r)}')"></div><div class="sin"><span class="tag">📌 ${esc(r.type)}預約</span> ${badge(r)}<h3>${esc(r.place)}</h3>
        <div class="rfacts"><div><small>日期</small><b>${d.date.slice(5)}</b><em>D${r.day} · 週${d.weekday}</em></div><div><small>時間</small><b>${esc(r.time) || "—"}</b><em>&nbsp;</em></div><div><small>人數</small><b>${esc(r.people) || "—"}</b><em>${r.people ? "&nbsp;" : "待補"}</em></div></div>
        ${r.note ? `<div class="${todo ? "htodo" : "rnote"}">${todo ? "<b>注意</b>" : ""}${esc(r.note)}</div>` : ""}
        <dl class="kv"><dt>預約編號</dt><dd>${val(r.bookingRef)}</dd><dt>當天行程</dt><dd>D${r.day} ${esc(d.title)}</dd></dl>
        <div class="hacts">${r.url ? `<a class="btn" href="${esc(r.url)}" target="_blank" rel="noopener">預約頁面 ↗</a>` : ""}<a class="btn${r.url ? " ghost" : ""}" href="${known ? mapsLink(place(r.place)) : searchLink(r.place)}" target="_blank" rel="noopener">Google 地圖 ↗</a></div>
        <p class="gq"><button class="rlink" data-day="${r.day}" data-mode="photo">看 D${r.day} 的行程 →</button></p></div>`; }
    if (kind === "meal") { const [n, si] = id.split("-").map(Number), m = (mealDay(n).meals || [])[si]; if (!m) return "";
      const list = foodOptions().filter((o) => o.day === n && o.si === si).sort((a, b) => isMain(b) - isMain(a));
      return x(`<span class="tag food">${SLOT_ICON[m.slot] || "🍽"} D${n} · ${esc(m.slot)}</span><h3>${list.filter(isMain).length ? "首選與備案" : "候選餐廳"}</h3>
        <div class="sibs">${list.map((o) => `<button class="sib" data-food="${o.id}"><span class="th${o.photo ? "" : " nophoto"}" ${o.photo ? `style="background-image:url('${esc(o.photo)}')"` : ""}></span><span><b>${esc(o.name)}</b><small>${ROLE[o.role]}${o.dish ? " · " + esc(o.dish) : ""}${o.area ? " · " + esc(o.area) : ""}</small></span><i>›</i></button>`).join("")}</div>`); }
    return "";
  }

  // 景點詳情：結合原本故事模式的大照片設計，可左右滑或按上一站／下一站
  function detail(i) {
    const s = S.list[i];
    if (!s) return "";
    const r = resFor(S.day, s.place), prev = S.list[i - 1], next = S.list[i + 1], d = dayOf(S.day);
    return `<div class="dhero" style="background-image:url('${s.p.photo}')">
        ${prev ? `<button class="dz l" data-detail="${i - 1}" aria-label="上一站"><i>‹</i></button>` : ""}${next ? `<button class="dz r" data-detail="${i + 1}" aria-label="下一站"><i>›</i></button>` : ""}
        <div class="dbar">${S.list.map((x, j) => `<i class="${j < i ? "done" : j === i ? "now" : ""}${x.food ? " food" : ""}"></i>`).join("")}</div>
        <div class="dcap"><span class="dno">DAY ${pad2(d.day)} · STOP ${pad2(s.no)} / ${pad2(S.list.length)}</span>
          <h3 class="${isLatin(s.place) ? "lat" : ""}">${esc(s.place)}</h3>
          <div class="pills">${tag(s)}<span class="glass">${s.time}</span>${r ? resBadge(S.day, s.place) : ""}</div></div></div>
      <div class="sin"><p class="blurb">${esc(s.p.blurb)}</p>
        <div class="facts two"><div><small>抵達</small><b>${s.time}</b></div><div><small>距上一站</small><b>${s.no > 1 && !S.food ? fmtKm(s.leg) : "—"}</b></div></div>
        ${r ? `<button class="resv" data-open="res:${memo("reservations").indexOf(r)}"><div class="top"><span>📌 ${esc(r.type)}預約</span>${badge(r)}</div>
          <dl class="kv"><dt>時間</dt><dd>${val(r.time)}</dd><dt>人數</dt><dd>${val(r.people)}</dd>${r.note ? `<dt>備註</dt><dd>${esc(r.note)}</dd>` : ""}</dl><em>看預約詳細 ›</em></button>` : ""}
        <a class="btn" href="${mapsLink(s.p)}" target="_blank" rel="noopener">在 Google 地圖導航 ↗</a>
        <div class="dnav">${prev ? `<button data-detail="${i - 1}"><small>← 上一站</small><b>${esc(prev.place)}</b></button>` : "<span></span>"}${next ? `<button class="nx" data-detail="${i + 1}"><small>下一站 →</small><b>${esc(next.place)}</b></button>` : "<span></span>"}</div></div>`;
  }

  // ---------- render / control ----------
  function centerRows() {
    stage.querySelectorAll("[data-row]").forEach((row) => {
      const on = row.querySelector(".on");
      if (on) row.scrollLeft = on.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft - 40;
    });
  }

  function render(keepScroll) {
    clearTimeout(S.timer);
    if (S.map) { S.map.map.remove(); S.map = null; }
    S.list = stops(S.day, S.food);
    if (S.idx >= S.list.length) S.idx = 0;
    const y = stage.scrollTop;
    app.dataset.mode = S.mode;
    document.querySelectorAll(".tabbar [data-mode]").forEach((b) => b.classList.toggle("on", b.dataset.mode === S.mode));
    stage.innerHTML = views[S.mode]();
    app.classList.remove("navhide");
    stage.scrollTop = keepScroll ? y : 0;
    lastY = stage.scrollTop;
    syncTop();
    centerRows();
    if (S.jump && S.mode === "memo") { const el = $("bk-d" + S.jump); if (el) el.scrollIntoView({ block: "start" }); }
    S.jump = 0;
    const el = $("lmap");
    if (el && S.list.length) { S.map = routeMap(el, S.list); pick(S.idx, true); }
  }

  // 固定區高度給錨點跳轉用；捲下去收起刊頭（有緩衝，避免在臨界值來回跳）
  // 下方導覽列：往下捲收起、往上捲（或回到頂端）再出現
  let lastY = 0, settleUntil = 0;
  function syncNav() {
    const y = stage.scrollTop, dy = y - lastY;
    // 刊頭收起／展開時瀏覽器會自動修正捲動位置，這段時間的位移不算使用者捲動
    if (Date.now() < settleUntil) { lastY = y; return; }
    if (y < 40 || dy < -6) app.classList.remove("navhide");
    else if (dy > 6) app.classList.add("navhide");
    if (Math.abs(dy) > 6 || y < 40) lastY = y;
  }
  stage.addEventListener("scroll", syncNav, { passive: true });
  function syncTop() {
    const tf = stage.querySelector(".topfix");
    if (!tf) { app.classList.remove("scrolled"); return; }
    const y = stage.scrollTop, on = app.classList.contains("scrolled");
    if (!on && y > 60) { app.classList.add("scrolled"); settleUntil = Date.now() + 350; }
    else if (on && y < 8) { app.classList.remove("scrolled"); settleUntil = Date.now() + 350; }
    stage.style.setProperty("--topH", tf.offsetHeight + "px");
  }
  stage.addEventListener("scroll", syncTop, { passive: true });
  function pick(i, quiet) {
    S.idx = i;
    stage.querySelectorAll("[data-pick]").forEach((el) => el.classList.toggle("on", +el.dataset.pick === i));
    const nav = $("navlink");
    if (nav && S.list[i]) nav.href = mapsLink(S.list[i].p);
    if (S.map && !quiet) S.map.focus(i);
    const el = stage.querySelector(`[data-pick="${i}"]`), box = el && el.closest("[data-scroll]");
    if (box && !quiet) box.scrollTo({ left: box.scrollLeft + el.getBoundingClientRect().left - box.getBoundingClientRect().left - 12, behavior: "smooth" });
  }

  function openSheet(i) { S.didx = i; openPanel(detail(i), true); }
  // 詳細頁：滿版，上方固定標題列（標題取內容裡的 h3）
  function openPanel(html, swap) {
    if (!html) return;
    const wasOpen = sheet.classList.contains("open");
    clearTimeout(S.timer);
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    const h = tmp.querySelector("h3");
    panel.innerHTML = `<div class="phead"><button class="pclose" data-close aria-label="關閉">←</button><b>${esc(h ? h.textContent : "")}</b><span></span></div><div class="pbody">${html}</div>`;
    panel.scrollTop = 0;
    sheet.classList.add("open");
    // 已開著時換內容（上一站／下一站）：內容淡入，不重播整頁滑入
    if (wasOpen && swap) { const b = panel.querySelector(".pbody"); b.classList.add("swap"); }
  }
  function closeSheet() {
    sheet.classList.remove("open");
  }

  // 觸感回饋（支援的手機會輕震一下）與提示訊息
  const buzz = () => { try { navigator.vibrate && navigator.vibrate(8); } catch (_) {} };
  let toastT = 0;
  function toast(msg) {
    let el = $("toast");
    if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; el.setAttribute("role", "status"); app.appendChild(el); }
    el.textContent = msg;
    el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 1600);
  }

  document.addEventListener("click", (e) => {
    if (e.target === sheet) { closeSheet(); return; }
    if (e.target.closest("button, a[href], [data-open]")) buzz();
    if (e.target.closest("a[href]")) return; // 外部連結照常開啟，不觸發卡片

    const dm = e.target.closest("[data-demo]");
    if (dm) { location.hash = dm.dataset.demo ? "demo=" + dm.dataset.demo : "demo"; return; }
    const gi = e.target.closest("[data-gift]");
    if (gi) { openPanel(giftSheet(gi.dataset.gift)); return; }
    const gf = e.target.closest("[data-gf]");
    if (gf) {
      const [k, v] = gf.dataset.gf.split(":");
      if (k === "reset") S.gf = { day: 0, tag: "all" };
      else S.gf[k] = k === "day" ? +v : S.gf[k] === v ? "all" : v;
      render(true); return;
    }
    const fo = e.target.closest("[data-food]");
    if (fo) { openPanel(foodSheet(fo.dataset.food)); return; }
    const op = e.target.closest("[data-open]");
    if (op) { openPanel(infoSheet(op.dataset.open)); return; }
    const mf = e.target.closest("[data-mf]");
    if (mf) {
      const [k, v] = mf.dataset.mf.split(":");
      if (k === "reset") S.mf = { slot: "all", role: "all", day: 0 };
      else S.mf[k] = k === "day" ? +v : S.mf[k] === v && v !== "all" ? "all" : v;
      render(true);
      if (k === "role") toast(S.mf.role === "pick" ? "只看首選" : "顯示首選與備案");
      return;
    }
    const av = e.target.closest("[data-allview]");
    if (av) { S.allView = av.dataset.allview; render(); return; }
    const sv = e.target.closest("[data-sday]");
    if (sv) { S.day = +sv.dataset.sday; S.food = false; S.idx = 0; S.list = stops(S.day); openSheet(+sv.dataset.sidx); return; }
    const jt = e.target.closest("[data-jumpto],[data-jumppack]");
    if (jt) { const el = $(jt.dataset.jumpto ? "bk-d" + jt.dataset.jumpto : "pk-" + jt.dataset.jumppack); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    const t = e.target.closest("[data-close],[data-tab],[data-cat],[data-day],[data-mode],[data-sub],[data-ffood],[data-pick],[data-detail]");
    if (!t) return;
    const d = t.dataset;
    if (d.close != null) { closeSheet(); return; }
    if (sheet.classList.contains("open") && !t.closest("#panel [data-close]") && d.detail == null) sheet.classList.remove("open");
    if (d.tab) S.memoTab = d.tab;
    if (d.cat) { S.cat = d.cat; S.memoTab = "book"; }
    if (d.jump) S.jump = +d.jump;
    if (d.mode === "meals" && d.day) S.mf = { slot: "all", role: "all", day: +d.day };
    if (d.mode === "gift" && d.day) S.gf = { day: +d.day, tag: "all" };
    if (d.cat && !d.mode && !d.tab) { render(); return; }
    if (d.sub && d.day) { S.sub = d.sub; if (d.sub !== "overview") S.lastSub = d.sub; }
    if (d.day) { S.day = +d.day; S.idx = 0; }
    if (d.mode) { S.mode = d.mode; if (S.mode !== "demo" && /^#demo/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search); }
    if (d.tab || d.day || d.mode) { render(!d.mode && !!d.tab ? true : S.mode === "map" ? false : !!d.day && !d.mode); return; }
    if (d.sub) { S.sub = d.sub; if (d.sub !== "overview") S.lastSub = d.sub; render(d.sub !== "overview" && S.sub !== "overview"); return; }
    if (d.ffood != null) { S.food = !S.food; S.idx = 0; render(true); toast(S.food ? `🍴 只看美食 · ${S.list.length} 站` : "顯示全部行程"); return; }
    if (d.pick) { pick(+d.pick); return; }
    if (d.detail != null) openSheet(+d.detail);
  });

  // 詳情頁左右滑：換上一站／下一站
  let sx = null, sy = null;
  panel.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  panel.addEventListener("touchend", (e) => {
    if (sx == null || !panel.querySelector(".dhero")) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { const n = S.didx + (dx < 0 ? 1 : -1); if (S.list[n]) { buzz(); openSheet(n); } }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSheet();
    if (!sheet.classList.contains("open") || !panel.querySelector(".dhero")) return;
    const n = S.didx + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0);
    if (n !== S.didx && S.list[n]) openSheet(n);
  });

  // ---------- boot ----------
  $("splashBg").style.backgroundImage = `url('${TRIP.splashPhoto || TRIP.heroPhoto}')`;
  $("splashKicker").textContent = `Welcome to ${TRIP.name}`;
  $("splashSub").textContent = `${TRIP.subtitle}。${TRIP.startDate} – ${TRIP.endDate}`;
  $("go").onclick = () => $("splash").classList.add("out");

  const H = new URLSearchParams(location.hash.slice(1));
  if (H.get("day")) S.day = +H.get("day");
  else if (todayDay()) S.day = todayDay(); // 旅行中：直接開到今天
  else if (S.mode === "photo" && !H.get("sub")) S.sub = "overview"; // 不在旅行期間：開全部
  if (H.get("mode") && views[H.get("mode")]) S.mode = H.get("mode");
  else if (H.get("mode") === "story") S.sub = "cards"; // 故事模式已移除，舊連結開首頁
  if (H.get("sub")) S.sub = H.get("sub");
  if (H.get("all")) { S.sub = "overview"; S.allView = H.get("all") === "grid" ? "grid" : "list"; }
  if (H.get("tab") === "packing") S.memoTab = "packing";
  if (H.get("cat") && CATS.some(([k]) => k === H.get("cat"))) { S.cat = H.get("cat"); S.memoTab = "book"; }
  if (S.mode === "meals" && H.get("day")) S.mf.day = +H.get("day");
  if (H.get("food")) S.food = true;
  if (H.get("idx")) S.idx = +H.get("idx");
  if (H.has("skip") || H.has("mode") || H.has("demo")) $("splash").classList.add("out", "instant");
  function routeDemo() {
    const h = new URLSearchParams(location.hash.slice(1));
    if (!h.has("demo")) { if (S.mode === "demo") { S.mode = "photo"; render(); } return false; }
    S.mode = "demo"; S.demo = h.get("demo") || "";
    $("splash").classList.add("out", "instant");
    render();
    return true;
  }
  window.addEventListener("hashchange", routeDemo);
  if (H.has("demo")) S.mode = "demo", S.demo = H.get("demo") || "";

  render();
  const getJSON = (url) => fetch(url, { cache: "no-store" }).then((r) => { if (!r.ok) throw new Error(`${url} HTTP ${r.status}`); return r.json(); });
  Promise.allSettled([getJSON("data/memo.json"), getJSON("data/meals.json"), getJSON("data/gifts.json")]).then(([m, f, g]) => {
    if (m.status === "fulfilled") MEMO = m.value;
    if (f.status === "fulfilled") { MEALS = f.value; OPTS = null; }
    if (g.status === "fulfilled") GIFTS = g.value;
    const bad = [m, f, g].filter((x) => x.status === "rejected").map((x) => x.reason.message);
    if (bad.length) loadError = `資料讀取失敗：${bad.join("；")}。請確認 JSON 格式正確，並用本機伺服器開啟頁面。`;
    if (S.mode !== "story") render(true);
  });
})();
