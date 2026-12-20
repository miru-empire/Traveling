// 整體風格 mock 共用渲染（首頁 / 地圖 / 美食 / Trip Notes＋必帶）
// 各版只換 CSS 與 window.ST.pack（必帶物品版型：ledger / tags / bento）
(function () {
  "use strict";
  const T = window.ST || {};
  NF.ready.then((N) => {
    const { TRIP, esc, place, dayOf, dayCover, SLOT_ICON } = N;
    const st = { tab: "home", day: 2, all: false, view: "cards", city: "all", note: "book" };
    const app = document.getElementById("app");
    const ICON = {
      home: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
      map: '<path d="m9 4-6 2.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
      food: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 21V3c-2 1.5-3 4-3 7s1 3 3 3"/>',
      notes: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'
    };
    const LBL = { home: "首頁", map: "地圖", food: "美食", notes: "手帳" };
    const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${ICON[k]}</svg>`;
    const kindLbl = { food: "美食", view: "風景", stay: "住宿", move: "交通" };
    const stayTxt = (s) => { const m = /(\d+)時(\d+)分/.exec(s || ""); if (!m) return ""; const h = +m[1], mi = +m[2]; return !h && !mi ? "短暫" : (h ? h + "h" : "") + (mi ? " " + mi + "m" : ""); };
    const todo = N.memo("reservations").filter((r) => r.status === "todo").length;

    const head = (title, kicker) => `<header class="hd"><div class="brand"><small>${kicker || "HOKKAIDO · 10 DAYS"}</small><h1>${title}</h1></div><span class="bell">🔔${todo ? `<i>${todo}</i>` : ""}</span></header>`;
    const dpills = (withAll) => `<nav class="dpills">${withAll ? `<button class="dp all${st.all ? " on" : ""}" data-all><b>ALL</b><span>10 天</span></button>` : ""}${TRIP.days.map((d) => `<button class="dp${!st.all && d.day === st.day ? " on" : ""}" data-day="${d.day}"><b>D${d.day}</b><span>${d.date.slice(5)}</span></button>`).join("")}</nav>`;

    function home() {
      if (st.all) return `${head(esc(TRIP.name))}${dpills(true)}<div class="dline"><div><h2>全部行程</h2><p>${TRIP.startDate.slice(5)} – ${TRIP.endDate.slice(5)} · 點一天看行程</p></div></div>
        <div class="grid">${TRIP.days.map((d) => `<button class="gc" data-day="${d.day}" style="background-image:url('${dayCover(d)}')"><span class="gn">D${d.day}</span><span class="gd">${d.date.slice(5)} 週${d.weekday}</span><span class="gt"><b>${esc(d.title)}</b><small>${d.stops.length} 站</small></span></button>`).join("")}</div>`;
      const d = dayOf(st.day), list = N.stops(st.day), h = N.hotelOn(st.day), md = N.mealDay(st.day), rs = N.resOn(st.day);
      const chips = [md && md.meals.length ? `🍽 ${md.meals.length} 餐 · 看備案` : md && md.note ? "🍽 團體供餐" : "", h ? `🛏 ${esc(h.name)}` : "✈ 返程日", rs.length ? `📌 預約 0/${rs.length}` : ""].filter(Boolean);
      const body = st.view === "cards"
        ? `<div class="cards">${list.map((s, i) => `<article class="pc${s.p.kind === "food" ? " food" : ""}" style="background-image:url('${s.p.photo}')"><span class="pc-tag">${kindLbl[s.p.kind] || ""}</span><span class="pc-no">${String(i + 1).padStart(2, "0")}</span>
            <div class="pc-cap"><div><h3>${esc(s.place)}</h3><p>${esc(s.p.blurb)}</p></div><div class="pc-time"><b>${s.time}</b><small>${stayTxt(s.stay)}</small></div></div></article>`).join("")}</div>`
        : `<div class="tl">${list.map((s) => `<div class="tr${s.p.kind === "food" ? " food" : ""}"><span class="tt">${s.time}</span><span class="tdot"></span><div class="tc"><span class="th" style="background-image:url('${s.p.photo}')"></span><div><small>${kindLbl[s.p.kind] || ""}</small><b>${esc(s.place)}</b></div></div></div>`).join("")}</div>`;
      return `${head(esc(TRIP.name))}${dpills(true)}
        <div class="dline"><div><h2>${esc(d.title)}</h2><p>${d.date.slice(5)} 週${d.weekday} · ${list.length} 站</p></div>
          <div class="tog"><button class="${st.view === "cards" ? "on" : ""}" data-view="cards">卡片</button><button class="${st.view === "tl" ? "on" : ""}" data-view="tl">時間軸</button></div></div>
        <div class="chips">${chips.map((c) => `<span class="chip">${c}</span>`).join("")}</div>${body}`;
    }

    function food() {
      const opts = N.options, cities = ["函館", "洞爺湖", "登別", "札幌", "小樽"].filter((c) => opts.some((o) => o.city === c));
      const list = opts.filter((o) => st.city === "all" || o.city === st.city);
      const main = (o) => o.role === "pick" || o.role === "plan";
      const groups = (st.city === "all" ? cities : [st.city]).map((c) => [c, list.filter((o) => o.city === c)]).filter(([, l]) => l.length);
      return `${head("FOOD ATLAS", "10 天 · " + opts.length + " 間餐廳")}
        <nav class="fcity">${[["all", "全部"], ...cities.map((c) => [c, c])].map(([k, l]) => `<button class="${st.city === k ? "on" : ""}" data-city="${k}">${l}<em>${k === "all" ? opts.length : opts.filter((o) => o.city === k).length}</em></button>`).join("")}</nav>
        ${groups.map(([c, l]) => `<section class="fsec"><h3>${c}</h3>${[...new Set(l.map((o) => o.day + "|" + o.si))].map((k) => {
          const [dn, si] = k.split("|").map(Number), g = l.filter((o) => o.day === dn && o.si === si).sort((a, b) => main(b) - main(a));
          return `<div class="fslot"><div class="fsh"><b>D${dn}</b><span>${SLOT_ICON[g[0].slot] || ""} ${esc(g[0].slot)}</span><small>${g.filter(main).length ? `備案 ${g.filter((o) => !main(o)).length}` : "未定"}</small></div>
            <div class="ftiles">${g.map((o) => `<a class="ft${main(o) ? " main" : ""}${o.photo ? "" : " nop"}" href="${N.searchLink(o.name + " " + (o.area || ""))}" target="_blank" rel="noopener" ${o.photo ? `style="background-image:url('${o.photo}')"` : ""}>
              <span class="fr">${main(o) ? "首選" : o.role === "cand" ? "候選" : "備案"}</span><span class="fc"><b>${esc(o.name)}</b><small>${esc(o.dish || o.area || "")}</small></span></a>`).join("")}</div></div>`;
        }).join("")}</section>`).join("")}`;
    }

    function book() {
      return TRIP.days.map((d) => {
        const rows = [];
        N.flightsOn(d.day).forEach((f) => rows.push(["✈", "機票 · " + f.direction, `${f.from || "出發地"} → ${f.to || "目的地"}`]));
        N.chartersOn(d.day).forEach((c) => rows.push(["🚐", "包車", c.company || c.title]));
        const h = N.hotelOn(d.day), out = N.checkoutOn(d.day);
        if (out && (!h || h.name !== out.name)) rows.push(["🧳", "退房", out.name]);
        if (h) rows.push(["🛏", h.checkIn === d.date ? "入住" : "續住", h.name]);
        N.resOn(d.day).forEach((r) => rows.push(["📌", r.place, `${r.type} · ${r.time} · 未預約`]));
        const md = N.mealDay(d.day);
        (md && md.meals || []).forEach((m) => { const mo = N.mainOptions(m); rows.push([SLOT_ICON[m.slot] || "🍽", `${m.slot} · ${mo.length ? mo.map((o) => o.name).join("／") : "未定"}`, `備案 ${m.options.length - mo.length}`]); });
        return `<section class="bday"><div class="bban" style="background-image:url('${dayCover(d)}')"><b>DAY ${d.day}</b><span>${d.date.slice(5)} 週${d.weekday}</span><h3>${esc(d.title)}</h3></div>
          <div class="brows">${rows.map(([i, t, s]) => `<div class="br"><i>${i}</i><div><b>${esc(t)}</b><small>${esc(s)}</small></div></div>`).join("")}</div></section>`;
      }).join("");
    }

    const PI = { "證件": "🛂", "保暖": "🧣", "電子": "🔌", "日用": "🧴" };
    function pack() {
      const gs = N.memo("packing"), total = gs.reduce((n, g) => n + g.items.length, 0);
      const days = Math.max(0, Math.ceil((new Date(TRIP.startDate.replace(/\//g, "-")) - new Date()) / 864e5));
      if (T.pack === "ledger") return `<section class="ledger"><div class="lhd"><div><small>PACKING LIST</small><h2>出發前<br/>必帶物品</h2></div><span class="stamp"><b>${total}</b>ITEMS</span></div>
        <p class="lsub">${TRIP.startDate} 出發 · 還有 ${days} 天</p>
        ${gs.map((g, i) => `<div class="lsec"><div class="lcat"><span>${String(i + 1).padStart(2, "0")}</span>${esc(g.category)}</div><ol>${g.items.map((t) => `<li><span>${esc(t)}</span></li>`).join("")}</ol></div>`).join("")}
        <p class="lfoot">— 共 ${gs.length} 類 ${total} 項 —</p></section>`;
      if (T.pack === "tags") return `<section class="tags"><div class="thero"><div><small>BEFORE YOU GO</small><h2>行李清單</h2><p>${days} 天後出發 · ${total} 項</p></div><span class="suit">🧳</span></div>
        <nav class="tjump">${gs.map((g) => `<span>${PI[g.category] || "🎒"} ${esc(g.category)} <em>${g.items.length}</em></span>`).join("")}</nav>
        ${gs.map((g) => `<article class="tag"><span class="hole"></span><div class="tgh"><span class="tic">${PI[g.category] || "🎒"}</span><div><b>${esc(g.category)}</b><small>${g.items.length} ITEMS</small></div></div><div class="tits">${g.items.map((t) => `<span>${esc(t)}</span>`).join("")}</div></article>`).join("")}</section>`;
      return `<section class="bento"><div class="bhero"><div><small>BEFORE YOU GO</small><h2>出發前<br/>必帶清單</h2></div><div class="bnum"><b>${total}</b><span>items</span></div></div>
        <div class="bgrid">${gs.map((g, i) => `<article class="bt b${i % 4}"><div class="btop"><span class="bic">${PI[g.category] || "🎒"}</span><em>${g.items.length}</em></div><h4>${esc(g.category)}</h4><ul>${g.items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></article>`).join("")}
          <article class="bt bcount"><b>${days}</b><span>天後出發</span><small>${TRIP.startDate}</small></article></div></section>`;
    }

    function notes() {
      const hs = N.memo("hotels");
      return `${head("TRIP NOTES", "行程手帳")}<div class="ntabs"><button class="${st.note === "book" ? "on" : ""}" data-note="book">行程手帳</button><button class="${st.note === "pack" ? "on" : ""}" data-note="pack">出發前必帶</button></div>
        ${st.note === "pack" ? pack() : `<nav class="ncat">${["全部", "✈ 機票", "🚐 包車", "🛏 住宿", "📌 預約", "🍽 餐食"].map((c, i) => `<span class="${i ? "" : "on"}">${c}</span>`).join("")}</nav>${book()}`}`;
    }

    let map = null;
    function mapView() {
      const d = dayOf(st.day);
      return `<div class="mapv"><div id="lm"></div><div class="mtop">${dpills(false)}<div class="mt"><b>${esc(d.title)}</b><small>D${d.day} · ${d.date.slice(5)}</small></div></div>
        <div class="mstrip">${N.stops(st.day).map((s, i) => `<div class="mini"><span style="background-image:url('${s.p.photo}')"></span><div><b>${i + 1}. ${esc(s.place)}</b><small>${s.time}</small></div></div>`).join("")}</div></div>`;
    }

    function render() {
      if (map) { map.remove(); map = null; }
      const v = { home, map: mapView, food, notes }[st.tab]();
      app.innerHTML = `<main class="scr${st.tab === "map" ? " fixed" : ""}" id="scr">${v}</main>
        <nav class="tb">${["home", "map", "food", "notes"].map((k) => `<button class="${st.tab === k ? "on" : ""}" data-tab="${k}">${svg(k)}<span>${LBL[k]}</span></button>`).join("")}</nav>`;
      const on = app.querySelector(".dp.on"); if (on) on.parentNode.scrollLeft = on.offsetLeft - 60;
      if (st.tab === "map") {
        const pts = N.stops(st.day).map((s) => [s.p.lat, s.p.lng]);
        map = L.map("lm", { zoomControl: false, attributionControl: false });
        N.tiles(map);
        L.polyline(pts, { color: getComputedStyle(document.body).getPropertyValue("--route") || "#111", weight: 4, dashArray: "1 9", lineCap: "round" }).addTo(map);
        pts.forEach((p, i) => L.marker(p, { icon: L.divIcon({ className: "", iconSize: [28, 28], iconAnchor: [14, 14], html: `<div class="pin">${i + 1}</div>` }) }).addTo(map));
        map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [30, 170], paddingBottomRight: [30, 220], maxZoom: 15 });
      }
    }
    app.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const d = b.dataset;
      if (d.tab) st.tab = d.tab;
      else if (d.all != null) st.all = true;
      else if (d.day) { st.day = +d.day; st.all = false; }
      else if (d.view) st.view = d.view;
      else if (d.city) st.city = d.city;
      else if (d.note) st.note = d.note;
      else return;
      const y = document.getElementById("scr").scrollTop;
      render();
      if (d.view || d.city || d.note) document.getElementById("scr").scrollTop = d.note ? 0 : y;
    });
    const H = new URLSearchParams(location.hash.slice(1));
    if (H.get("tab")) st.tab = H.get("tab");
    if (H.get("note")) st.note = H.get("note");
    if (H.has("all")) st.all = true;
    render();
  });
})();
