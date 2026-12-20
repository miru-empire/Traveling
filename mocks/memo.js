// Trip memo: packing list, reservations, hotels, flights.
// Pre-filled from the itinerary (hotels / reservable stops / airport times); everything else is left
// blank for the traveller to fill in, and saved in localStorage so every mock shares the same memo.
(function () {
  const M = window.MOCK, T = M.trip, esc = M.esc;
  const KEY = "travel-memo:" + T.id;

  const PACKING = [
    ["證件", ["護照", "機票／電子機票", "住宿確認信", "日幣現金", "信用卡", "旅遊保險資料"]],
    ["保暖", ["發熱衣", "防風防水外套", "毛帽、手套、圍巾", "防滑鞋或鞋底冰爪", "暖暖包", "厚襪子"]],
    ["電子", ["手機充電線", "行動電源", "網卡／eSIM", "轉接頭（日本為 A 型插座）"]],
    ["日用", ["常備藥", "乳液、護唇膏", "環保袋", "小包面紙"]]
  ];

  const nextDate = (i) => (T.days[i + 1] ? T.days[i + 1].date : "");

  function deriveHotels() {
    let cur = null;
    const runs = [];
    T.days.forEach((d, i) => {
      if (i === T.days.length - 1) return; // last day: flying home
      const stay = d.stops.map((s) => s.place).filter((p) => M.place(p).kind === "stay").pop();
      if (stay) cur = stay;
      if (!cur) return;
      const last = runs[runs.length - 1];
      if (last && last.name === cur) { last.nights++; last.checkout = nextDate(i); }
      else runs.push({ name: cur, checkin: d.date, checkout: nextDate(i), nights: 1, inDay: d.day });
    });
    return runs.map((r, i) => Object.assign({ id: "h" + i, conf: "", via: "", room: "", time: "", phone: "", note: "" }, r));
  }

  function deriveReservations() {
    const out = [];
    T.days.forEach((d) => d.stops.forEach((s) => {
      const p = M.place(s.place);
      const reservable = p.kind === "food" || (p.kind === "move" && !/機場|Airport|HKD/.test(s.place));
      if (!reservable) return;
      out.push({ id: `r${d.day}-${s.place}`, day: d.day, date: d.date, time: s.time, place: s.place,
        type: p.kind === "food" ? "餐廳" : "票券／活動", status: "todo", people: "", conf: "", note: "" });
    }));
    return out;
  }

  function defaults() {
    const first = T.days[0], last = T.days[T.days.length - 1];
    const firstStop = first.stops[0], lastStop = last.stops[last.stops.length - 1];
    let n = 0;
    return {
      packing: PACKING.flatMap(([cat, items]) => items.map((text) => ({ id: "p" + n++, cat, text, done: false }))),
      flights: [
        { id: "f0", dir: "去程", date: first.date, from: "", to: "函館 HKD", airline: "", no: "", dep: "", arr: "", pnr: "", seat: "", bag: "", note: `行程 ${firstStop.time} 從${firstStop.place}出發` },
        { id: "f1", dir: "回程", date: last.date, from: "新千歲 CTS", to: "", airline: "", no: "", dep: "", arr: "", pnr: "", seat: "", bag: "", note: `行程 ${lastStop.time} 抵達${lastStop.place}` }
      ],
      hotels: deriveHotels(),
      reservations: deriveReservations()
    };
  }

  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) { /* ignore */ }
    return defaults();
  }

  const MEMO = { data: load(), tab: "packing", rerender: () => {}, sheet: null };
  MEMO.save = () => { try { localStorage.setItem(KEY, JSON.stringify(MEMO.data)); } catch (e) { /* ignore */ } };

  const STATUS = { todo: ["未預約", "todo"], done: ["已預約", "done"], none: ["不需預約", "none"] };
  const NEXT = { todo: "done", done: "none", none: "todo" };
  const code = (s) => ((s || "").match(/\b[A-Z]{3}\b/) || [""])[0];
  const city = (s) => (s || "").replace(/\b[A-Z]{3}\b/, "").trim();
  const blank = (v) => (v ? esc(v) : `<span class="m-blank">待填</span>`);

  MEMO.stats = () => {
    const d = MEMO.data;
    return {
      pack: [d.packing.filter((x) => x.done).length, d.packing.length],
      res: [d.reservations.filter((x) => x.status !== "todo").length, d.reservations.length],
      hotels: [d.hotels.filter((h) => h.conf).length, d.hotels.length, d.hotels.reduce((n, h) => n + h.nights, 0)],
      flights: [d.flights.filter((f) => f.no).length, d.flights.length]
    };
  };
  MEMO.pending = () => { const s = MEMO.stats(); return (s.res[1] - s.res[0]) + (s.hotels[1] - s.hotels[0]) + (s.flights[1] - s.flights[0]); };

  MEMO.hotelOn = (dayNo) => {
    const d = T.days.find((x) => x.day === dayNo);
    return MEMO.data.hotels.find((h) => d && h.checkin <= d.date && d.date < h.checkout);
  };
  MEMO.resFor = (dayNo, place) => MEMO.data.reservations.find((r) => r.day === dayNo && r.place === place);
  MEMO.badge = (dayNo, place) => {
    const r = MEMO.resFor(dayNo, place);
    if (!r) return "";
    const [label, cls] = STATUS[r.status];
    return `<span class="m-status m-${cls}" data-mstatus="${esc(r.id)}">${r.status === "done" ? "✓ " : ""}${label}</span>`;
  };

  // ---------- HTML ----------
  const TABS = [["packing", "必帶物品"], ["res", "預約"], ["hotels", "住宿"], ["flights", "機票"]];

  MEMO.html = {
    tabs() {
      return `<div class="m-tabs">${TABS.map(([k, l]) => `<button class="${MEMO.tab === k ? "on" : ""}" data-mtab="${k}">${l}</button>`).join("")}</div>`;
    },
    summary(mode) {
      const s = MEMO.stats();
      const tile = (k, icon, title, big, sub) => `<button class="m-tile" data-mtab="${k}"${mode ? ` data-mode="${mode}"` : ""}>
        <span class="m-ico">${icon}</span><b>${title}</b><em>${big}</em><small>${sub}</small></button>`;
      return `<div class="m-summary">
        ${tile("packing", "🧳", "必帶物品", `${s.pack[0]}/${s.pack[1]}`, "已打包")}
        ${tile("res", "🍽", "預約", `${s.res[0]}/${s.res[1]}`, "已處理")}
        ${tile("hotels", "🛏", "住宿", `${s.hotels[1]} 間`, `${s.hotels[2]} 晚 · ${s.hotels[0]} 筆已填編號`)}
        ${tile("flights", "✈", "機票", `${s.flights[1]} 段`, `${s.flights[0]} 段已填航班`)}
      </div>`;
    },
    body() { return MEMO.html[MEMO.tab](); },
    packing() {
      const s = MEMO.stats();
      const cats = [...new Set(MEMO.data.packing.map((p) => p.cat))];
      return `<div class="m-progress"><span style="width:${(s.pack[0] / Math.max(s.pack[1], 1)) * 100}%"></span></div>
        <p class="m-hint">${s.pack[0]} / ${s.pack[1]} 件已打包</p>
        ${cats.map((c) => `<section class="m-group"><h4>${esc(c)}</h4>${MEMO.data.packing.filter((p) => p.cat === c).map((p) => `
          <div class="m-check${p.done ? " done" : ""}"><button class="m-box" data-mpack="${p.id}" aria-label="勾選">${p.done ? "✓" : ""}</button>
          <span>${esc(p.text)}</span><button class="m-del" data-mdel="${p.id}" aria-label="刪除">✕</button></div>`).join("")}</section>`).join("")}
        <button class="m-add" data-madd>＋ 新增物品</button>`;
    },
    res() {
      const days = [...new Set(MEMO.data.reservations.map((r) => r.day))];
      return `<p class="m-hint">點狀態可切換：未預約 → 已預約 → 不需預約</p>` + days.map((dn) => {
        const d = T.days.find((x) => x.day === dn);
        return `<section class="m-group"><h4>Day ${dn} · ${d.date.slice(5)} 週${d.weekday}</h4>${MEMO.data.reservations.filter((r) => r.day === dn).map((r) => {
          const p = M.place(r.place), [label, cls] = STATUS[r.status];
          return `<div class="m-row"><span class="m-th" style="background-image:url('${p.src}')"></span>
            <div class="m-main"><b>${esc(r.place)}</b><small>${r.type} · ${r.time}${r.people ? ` · ${esc(r.people)} 人` : ""}${r.conf ? ` · #${esc(r.conf)}` : ""}</small></div>
            <span class="m-status m-${cls}" data-mstatus="${esc(r.id)}">${r.status === "done" ? "✓ " : ""}${label}</span>
            <button class="m-edit" data-medit="reservations:${esc(r.id)}" aria-label="編輯">✎</button></div>`;
        }).join("")}</section>`;
      }).join("");
    },
    hotels() {
      return MEMO.data.hotels.map((h) => {
        const p = M.place(h.name);
        return `<article class="m-card m-hotel"><div class="m-ph" style="background-image:url('${p.src}')"><span>${h.nights} 晚</span></div>
          <div class="m-in"><h4>${esc(h.name)}</h4>
          <div class="m-dates"><div><small>入住</small><b>${h.checkin.slice(5)}</b><small>${blank(h.time)}</small></div><i>→</i><div><small>退房</small><b>${h.checkout.slice(5)}</b></div></div>
          <dl><dt>訂房編號</dt><dd>${blank(h.conf)}</dd><dt>平台</dt><dd>${blank(h.via)}</dd><dt>房型</dt><dd>${blank(h.room)}</dd><dt>電話</dt><dd>${blank(h.phone)}</dd></dl>
          ${h.note ? `<p class="m-note">${esc(h.note)}</p>` : ""}
          <button class="m-btn" data-medit="hotels:${h.id}">編輯訂房資訊</button></div></article>`;
      }).join("");
    },
    flights() {
      return MEMO.data.flights.map((f) => `<article class="m-card m-ticket">
        <div class="m-thead"><span class="m-dir">${f.dir}</span><span>${f.date} · ${blank(f.airline)} ${f.no ? esc(f.no) : ""}</span></div>
        <div class="m-route"><div><b>${code(f.from) || "—"}</b><small>${esc(city(f.from)) || "出發地待填"}</small><em>${blank(f.dep)}</em></div>
          <div class="m-plane"><i></i>✈<i></i></div>
          <div><b>${code(f.to) || "—"}</b><small>${esc(city(f.to)) || "目的地待填"}</small><em>${blank(f.arr)}</em></div></div>
        <div class="m-stub"><div><small>訂位代號</small><b>${blank(f.pnr)}</b></div><div><small>座位</small><b>${blank(f.seat)}</b></div><div><small>行李</small><b>${blank(f.bag)}</b></div></div>
        <p class="m-note">${esc(f.note)}</p>
        <button class="m-btn" data-medit="flights:${f.id}">編輯航班</button></article>`).join("");
    },
    dayStrip(dayNo) {
      const h = MEMO.hotelOn(dayNo);
      const rs = MEMO.data.reservations.filter((r) => r.day === dayNo);
      const todo = rs.filter((r) => r.status === "todo").length;
      return `<div class="m-daystrip">
        ${h ? `<button class="m-chip" data-medit="hotels:${h.id}">🛏 今晚 ${esc(h.name)}${h.conf ? " ✓" : ""}</button>` : `<span class="m-chip">✈ 返程日</span>`}
        ${rs.length ? `<button class="m-chip${todo ? " warn" : ""}" data-mtab="res" data-mode="memo">🍽 預約 ${rs.length - todo}/${rs.length}</button>` : ""}
      </div>`;
    }
  };

  // ---------- editing ----------
  const FIELDS = {
    flights: [["date", "日期"], ["airline", "航空公司"], ["no", "航班號碼"], ["from", "出發（城市 + 機場代碼）"], ["to", "抵達（城市 + 機場代碼）"], ["dep", "起飛時間"], ["arr", "抵達時間"], ["pnr", "訂位代號"], ["seat", "座位"], ["bag", "行李額度"], ["note", "備註"]],
    hotels: [["conf", "訂房編號"], ["via", "訂房平台"], ["room", "房型"], ["time", "入住時間"], ["phone", "電話"], ["note", "備註"]],
    reservations: [["status", "狀態"], ["people", "人數"], ["conf", "預約編號"], ["note", "備註"]]
  };
  const TITLE = { flights: (x) => `${x.dir}航班`, hotels: (x) => x.name, reservations: (x) => x.place };

  function openForm(html) {
    if (!MEMO.sheet) return;
    MEMO.sheet.querySelector("[data-panel]").innerHTML = `<div class="m-form">${html}</div>`;
    MEMO.sheet.classList.add("open");
  }
  function closeForm() { if (MEMO.sheet) MEMO.sheet.classList.remove("open"); }

  function editForm(type, id) {
    const item = MEMO.data[type].find((x) => x.id === id);
    if (!item) return;
    openForm(`<h3>${esc(TITLE[type](item))}</h3>${FIELDS[type].map(([k, l]) => k === "status"
      ? `<label>${l}<select name="status">${Object.entries(STATUS).map(([v, [t]]) => `<option value="${v}"${item.status === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>`
      : `<label>${l}<input name="${k}" value="${esc(item[k] || "")}" /></label>`).join("")}
      <div class="m-actions"><button class="m-ghost" data-close>取消</button><button class="m-save" data-msave="${type}:${esc(id)}">儲存</button></div>`);
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-mtab],[data-mpack],[data-mdel],[data-madd],[data-mstatus],[data-medit],[data-msave],[data-mreset]");
    if (!t) return;
    const d = t.dataset, D = MEMO.data;
    if (d.mtab) { MEMO.tab = d.mtab; if (d.mode == null) MEMO.rerender(); return; }
    if (d.mpack) { const p = D.packing.find((x) => x.id === d.mpack); p.done = !p.done; MEMO.save(); MEMO.rerender(); return; }
    if (d.mdel) { D.packing = D.packing.filter((x) => x.id !== d.mdel); MEMO.save(); MEMO.rerender(); return; }
    if (d.mstatus) { e.stopPropagation(); const r = D.reservations.find((x) => x.id === d.mstatus); r.status = NEXT[r.status]; MEMO.save(); MEMO.rerender(); return; }
    if (d.medit) { e.stopPropagation(); const i = d.medit.indexOf(":"); editForm(d.medit.slice(0, i), d.medit.slice(i + 1)); return; }
    if (d.madd != null) {
      const cats = [...new Set(D.packing.map((p) => p.cat))];
      openForm(`<h3>新增必帶物品</h3><label>物品<input name="text" placeholder="例如：自拍棒" /></label>
        <label>分類<select name="cat">${cats.map((c) => `<option>${esc(c)}</option>`).join("")}<option>其他</option></select></label>
        <div class="m-actions"><button class="m-ghost" data-close>取消</button><button class="m-save" data-msave="packing:new">加入</button></div>`);
      return;
    }
    if (d.msave) {
      const form = t.closest(".m-form"), vals = {};
      form.querySelectorAll("[name]").forEach((el) => { vals[el.name] = el.value.trim(); });
      const i = d.msave.indexOf(":"), type = d.msave.slice(0, i), id = d.msave.slice(i + 1);
      if (type === "packing") { if (vals.text) D.packing.push({ id: "p" + Date.now(), cat: vals.cat, text: vals.text, done: false }); }
      else Object.assign(D[type].find((x) => x.id === id), vals);
      MEMO.save(); closeForm(); MEMO.rerender();
      return;
    }
    if (d.mreset != null && confirm("清除所有備忘錄內容，回到預設？")) { MEMO.data = defaults(); MEMO.save(); MEMO.rerender(); }
  }, true);

  // ---------- base styles (themed by each page through CSS variables) ----------
  const css = document.createElement("style");
  css.textContent = `
  .m-tabs{display:flex;gap:6px;padding:4px;border-radius:99px;background:var(--m-soft);margin:0 0 16px}
  .m-tabs button{flex:1;height:38px;border-radius:99px;font-size:13px;font-weight:600;color:var(--m-mute)}
  .m-tabs button.on{background:var(--m-card);color:var(--m-ink);box-shadow:0 2px 8px rgba(0,0,0,.08)}
  .m-summary{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .m-tile{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:14px;border-radius:var(--m-r);background:var(--m-card);text-align:left;box-shadow:0 1px 0 var(--m-line)}
  .m-tile .m-ico{width:36px;height:36px;border-radius:12px;background:var(--m-soft);display:grid;place-items:center;font-size:17px;margin-bottom:8px}
  .m-tile b{font-size:13px;color:var(--m-mute);font-weight:500}
  .m-tile em{font-style:normal;font-family:var(--m-head);font-size:24px;color:var(--m-ink)}
  .m-tile small{font-size:11px;color:var(--m-mute)}
  .m-progress{height:8px;border-radius:8px;background:var(--m-soft);overflow:hidden}
  .m-progress span{display:block;height:100%;background:var(--m-accent);border-radius:8px;transition:width .4s}
  .m-hint{font-size:12px;color:var(--m-mute);margin:8px 2px 14px}
  .m-group{margin-bottom:18px}
  .m-group h4{margin:0 0 8px;font-family:var(--m-head);font-size:15px;color:var(--m-ink)}
  .m-check{display:flex;align-items:center;gap:12px;padding:11px 12px;background:var(--m-card);border-radius:14px;margin-bottom:6px;font-size:14px;color:var(--m-ink)}
  .m-check span{flex:1}
  .m-check.done span{color:var(--m-mute);text-decoration:line-through}
  .m-box{width:24px;height:24px;border-radius:8px;border:1.5px solid var(--m-line2,#cfd3d8);color:var(--m-accent-ink);font-size:13px;font-weight:700;display:grid;place-items:center;flex:0 0 auto}
  .m-check.done .m-box{background:var(--m-accent);border-color:var(--m-accent)}
  .m-del{color:var(--m-mute);font-size:12px;opacity:.5}
  .m-add{width:100%;height:46px;border-radius:14px;border:1.5px dashed var(--m-line2,#cfd3d8);color:var(--m-mute);font-weight:600;font-size:14px}
  .m-row{display:flex;align-items:center;gap:10px;padding:8px;background:var(--m-card);border-radius:16px;margin-bottom:6px}
  .m-th{flex:0 0 48px;height:48px;border-radius:12px;background:center/cover}
  .m-main{flex:1;min-width:0}
  .m-main b{display:block;font-size:14px;color:var(--m-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .m-main small{font-size:11.5px;color:var(--m-mute)}
  .m-status{flex:0 0 auto;font-size:11.5px;font-weight:600;padding:5px 10px;border-radius:99px;cursor:pointer;white-space:nowrap}
  .m-todo{background:#fff1e6;color:#c2560c}.m-done{background:#e5f6ec;color:#1f8a4c}.m-none{background:#eef0f3;color:#7a828c}
  .m-edit{width:32px;height:32px;border-radius:10px;background:var(--m-soft);color:var(--m-ink);font-size:14px;flex:0 0 auto}
  .m-card{background:var(--m-card);border-radius:var(--m-r);overflow:hidden;margin-bottom:14px;box-shadow:0 1px 0 var(--m-line)}
  .m-hotel .m-ph{height:130px;background:center/cover;position:relative}
  .m-hotel .m-ph span{position:absolute;right:10px;top:10px;background:var(--m-card);color:var(--m-ink);font-size:12px;font-weight:600;padding:4px 10px;border-radius:99px}
  .m-in{padding:14px 16px 16px}
  .m-in h4{margin:0 0 10px;font-family:var(--m-head);font-size:18px;color:var(--m-ink)}
  .m-dates{display:flex;align-items:center;gap:12px;background:var(--m-soft);border-radius:14px;padding:10px 14px;margin-bottom:12px}
  .m-dates div{flex:1}.m-dates i{font-style:normal;color:var(--m-mute)}
  .m-dates small{display:block;font-size:11px;color:var(--m-mute)}.m-dates b{font-size:18px;color:var(--m-ink)}
  .m-card dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0 0 12px;font-size:13px}
  .m-card dt{color:var(--m-mute)}.m-card dd{margin:0;color:var(--m-ink);text-align:right}
  .m-blank{color:var(--m-mute);opacity:.6;font-weight:400}
  .m-note{font-size:12px;color:var(--m-mute);margin:0 0 12px}
  .m-btn{width:100%;height:42px;border-radius:12px;background:var(--m-soft);color:var(--m-ink);font-weight:600;font-size:13px}
  .m-ticket{padding:16px}
  .m-thead{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--m-mute)}
  .m-dir{background:var(--m-accent);color:var(--m-accent-ink);padding:3px 10px;border-radius:99px;font-weight:600}
  .m-route{display:flex;align-items:center;justify-content:space-between;margin:14px 0}
  .m-route > div:not(.m-plane){min-width:84px}
  .m-route > div:last-child{text-align:right}
  .m-route b{display:block;font-family:var(--m-head);font-size:30px;color:var(--m-ink);letter-spacing:.5px}
  .m-route small{display:block;font-size:11.5px;color:var(--m-mute)}
  .m-route em{font-style:normal;font-size:13px;font-weight:600;color:var(--m-ink)}
  .m-plane{flex:1;display:flex;align-items:center;gap:6px;color:var(--m-accent);padding:0 8px}
  .m-plane i{flex:1;border-top:1.5px dashed var(--m-line2,#cfd3d8)}
  .m-stub{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;border-top:1.5px dashed var(--m-line2,#cfd3d8);padding-top:12px;margin-bottom:10px}
  .m-stub small{display:block;font-size:11px;color:var(--m-mute)}.m-stub b{font-size:14px;color:var(--m-ink)}
  .m-daystrip{display:flex;gap:6px;flex-wrap:wrap}
  .m-chip{font-size:12px;font-weight:600;padding:7px 12px;border-radius:99px;background:var(--m-card);color:var(--m-ink);box-shadow:0 1px 0 var(--m-line);max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .m-chip.warn{background:#fff1e6;color:#c2560c}
  .m-form h3{margin:4px 0 14px;font-family:var(--m-head);font-size:20px;color:var(--m-ink)}
  .m-form label{display:block;font-size:12px;color:var(--m-mute);margin-bottom:10px}
  .m-form input,.m-form select{display:block;width:100%;margin-top:4px;height:44px;border-radius:12px;border:1px solid var(--m-line2,#d9dde2);background:var(--m-card);padding:0 12px;font:inherit;font-size:15px;color:var(--m-ink)}
  .m-form{max-height:70vh;overflow-y:auto;padding:6px 4px}
  .m-actions{display:flex;gap:8px;margin-top:14px}
  .m-actions button{flex:1;height:48px;border-radius:99px;font-weight:600}
  .m-ghost{background:var(--m-soft);color:var(--m-ink)}.m-save{background:var(--m-accent);color:var(--m-accent-ink)}
  .m-reset{display:block;margin:20px auto 0;font-size:12px;color:var(--m-mute);text-decoration:underline}
  `;
  document.head.appendChild(css);

  window.MEMO = MEMO;
})();
