// Shared controller for the snow fusion mocks (D / E / F).
// Each page supplies its own templates; this file owns state, events, story timer and the route map.
(function () {
  const M = window.MOCK;

  function scrollIntoBox(box, el, axis) {
    if (!box || !el) return;
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (axis === "x") box.scrollTo({ left: box.scrollLeft + r.left - b.left - (b.width - r.width) / 2, behavior: "smooth" });
    else box.scrollTo({ top: box.scrollTop + r.top - b.top - 12, behavior: "smooth" });
  }

  function Fuse(cfg) {
    const S = { day: 1, mode: cfg.start || cfg.modes[0], food: false, idx: 0, list: [], map: null, liked: new Set(), timer: null };
    const app = cfg.app, stage = cfg.stage, sheet = cfg.sheet;

    const H = new URLSearchParams(location.hash.slice(1));
    if (H.get("day")) S.day = +H.get("day");
    if (H.get("mode")) S.mode = H.get("mode");
    if (H.get("food")) S.food = true;
    if (H.get("idx")) S.idx = +H.get("idx");

    function render() {
      clearTimeout(S.timer);
      S.list = M.stops(S.day, { foodOnly: S.food });
      if (S.idx >= S.list.length) S.idx = 0;
      app.dataset.mode = S.mode;
      app.classList.toggle("is-food", S.food);
      document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("on", b.dataset.mode === S.mode));
      document.querySelectorAll("[data-food]").forEach((b) => b.classList.toggle("on", S.food));
      stage.innerHTML = cfg.views[S.mode](S);
      if (cfg.dock) {
        cfg.dock.innerHTML = cfg.dockView(S);
        const row = cfg.dock.querySelector("[data-row]");
        scrollIntoBox(row, row && row.querySelector(".on"), "x");
      }
      const mapEl = stage.querySelector("#fmap");
      S.map = null;
      if (mapEl && S.list.length) {
        S.map = M.routeMap(mapEl, S.list, Object.assign({}, cfg.mapOpt, { onPick: (i) => pick(i) }));
        pick(S.idx, true);
      }
      if (S.mode === "story" && S.list.length) S.timer = setTimeout(() => step(1, true), cfg.storyMs || 6500);
      if (cfg.after) cfg.after(S);
    }

    function pick(i, quiet) {
      S.idx = i;
      stage.querySelectorAll("[data-pick]").forEach((el) => el.classList.toggle("on", +el.dataset.pick === i));
      const nav = stage.querySelector("#navlink");
      if (nav && S.list[i]) nav.href = M.mapsLink(S.list[i].p);
      if (S.map && !quiet) S.map.focus(i);
      if (!quiet) {
        const el = stage.querySelector(`[data-pick="${i}"]`);
        const box = el && el.closest("[data-scroll]");
        if (box) scrollIntoBox(box, el, box.dataset.scroll);
      }
    }

    function step(dir, auto) {
      const n = S.idx + dir;
      if (n >= 0 && n < S.list.length) { S.idx = n; render(); return; }
      const days = M.trip.days.filter((d) => !S.food || M.foodCount(d.day)).map((d) => d.day);
      const nd = days[days.indexOf(S.day) + dir];
      if (nd == null) return;
      S.day = nd;
      S.idx = dir > 0 ? 0 : M.stops(nd, { foodOnly: S.food }).length - 1;
      render();
    }

    function openSheet(s) {
      if (!sheet) return;
      sheet.querySelector("[data-panel]").innerHTML = cfg.detail(s, S);
      sheet.classList.add("open");
    }

    let sx = null, sy = null;
    stage.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      if (sx == null || S.mode !== "story") return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
      sx = null;
    });
    document.addEventListener("keydown", (e) => {
      if (S.mode !== "story") return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    });

    document.addEventListener("click", (e) => {
      if (sheet && e.target === sheet) { sheet.classList.remove("open"); return; }
      const t = e.target.closest("[data-day],[data-mode],[data-food],[data-step],[data-story],[data-pick],[data-like],[data-detail],[data-fno],[data-close]");
      if (!t) return;
      const d = t.dataset;
      if (d.close != null) { sheet.classList.remove("open"); return; }
      if (d.like) {
        S.liked.has(d.like) ? S.liked.delete(d.like) : S.liked.add(d.like);
        t.classList.toggle("on", S.liked.has(d.like));
        if (cfg.snow && S.liked.has(d.like)) cfg.snow.burst(e.clientX, e.clientY);
        return;
      }
      if (d.food != null) { S.food = !S.food; S.idx = 0; if (cfg.snow) cfg.snow.burst(e.clientX, e.clientY); render(); return; }
      if (d.day) { S.day = +d.day; S.idx = 0; render(); return; }
      if (d.mode) { S.mode = d.mode; render(); return; }
      if (d.step) { step(+d.step); return; }
      if (d.story) { S.idx = +d.story; S.mode = "story"; render(); return; }
      if (d.pick) { pick(+d.pick); return; }
      if (d.fno) { openSheet(M.stops(+d.fday).find((x) => x.no === +d.fno)); return; }
      if (d.detail) openSheet(S.list[+d.detail]);
    });

    render();
    return { S, render, pick };
  }

  window.Fuse = Fuse;
})();
