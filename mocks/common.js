// Shared helpers for the three UI mocks. Reads the real trip from ../js/data.js.
(function () {
  const data = window.TRAVEL_APP;
  const trip = data.trips.find((t) => t.id === data.activeTripId) || data.trips[0];
  const ROOT = "../";

  const KIND = {
    food: { label: "美食", icon: "🍴" },
    view: { label: "風景", icon: "⛰" },
    stay: { label: "住宿", icon: "🛏" },
    move: { label: "交通", icon: "✈" }
  };

  function place(name) {
    const p = data.places[name] || {
      photo: "assets/places/hero-hokkaido.jpg",
      lat: 43.06,
      lng: 141.35,
      kind: "view",
      label: "停留",
      blurb: name
    };
    return Object.assign({ name, src: ROOT + p.photo }, p);
  }

  function esc(v) {
    return String(v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // "01時30分" -> "1h 30m", "00時00分" -> "短暫停留"
  function stay(s) {
    const m = /(\d+)時(\d+)分/.exec(s || "");
    if (!m) return s || "";
    const h = +m[1];
    const min = +m[2];
    if (!h && !min) return "短暫停留";
    return (h ? h + "h" : "") + (h && min ? " " : "") + (min ? min + "m" : "");
  }

  function km(a, b) {
    const R = 6371;
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const x =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  function fmtKm(d) {
    return d < 1 ? Math.round(d * 1000) + " m" : d.toFixed(d < 10 ? 1 : 0) + " km";
  }

  // Stops of a day, each enriched with its place, order number and leg distance from previous stop.
  function stops(dayNo, opts) {
    const day = trip.days.find((d) => d.day === dayNo) || trip.days[0];
    const list = day.stops.map((s, i) => {
      const p = place(s.place);
      const prev = i > 0 ? place(day.stops[i - 1].place) : null;
      return Object.assign({}, s, {
        no: i + 1,
        p,
        food: p.kind === "food",
        leg: prev ? km(prev, p) : 0
      });
    });
    return opts && opts.foodOnly ? list.filter((s) => s.food) : list;
  }

  function foodCount(dayNo) {
    return stops(dayNo).filter((s) => s.food).length;
  }

  function dayCover(day) {
    const s = day.stops.map((x) => place(x.place)).filter((p) => p.kind !== "stay" && p.kind !== "move");
    return (s[0] || place(day.stops[day.stops.length - 1].place)).src;
  }

  function mapsLink(p) {
    return "https://www.google.com/maps/search/?api=1&query=" + p.lat + "," + p.lng;
  }

  // Leaflet route map. Returns { map, focus(i) }.
  function routeMap(el, list, opt) {
    opt = opt || {};
    if (el._lmap) {
      el._lmap.remove();
      el._lmap = null;
    }
    const map = L.map(el, { zoomControl: false, attributionControl: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      className: opt.dark ? "tiles-dark" : "tiles-soft"
    }).addTo(map);
    const pts = list.map((s) => [s.p.lat, s.p.lng]);
    const markers = [];
    if (pts.length > 1) {
      L.polyline(pts, {
        color: opt.line || "#111",
        weight: 4,
        opacity: 0.9,
        dashArray: opt.dash || null,
        lineCap: "round"
      }).addTo(map);
    }
    list.forEach((s, i) => {
      const html = opt.photoPins
        ? `<div class="pin pin-photo${s.food ? " is-food" : ""}" style="background-image:url('${s.p.src}')"><b>${s.no}</b></div>`
        : `<div class="pin${s.food ? " is-food" : ""}">${s.no}</div>`;
      const size = opt.photoPins ? 44 : 28;
      const m = L.marker([s.p.lat, s.p.lng], {
        icon: L.divIcon({ className: "pin-wrap", html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
      }).addTo(map);
      if (opt.onPick) m.on("click", () => opt.onPick(i));
      markers.push(m);
    });
    if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.25), { maxZoom: 15 });
    else map.setView([43.06, 141.35], 7);
    el._lmap = map;
    setTimeout(() => map.invalidateSize(), 60);
    return {
      map,
      focus(i) {
        if (!pts[i]) return;
        map.flyTo(pts[i], Math.max(map.getZoom(), 14), { duration: 0.6 });
        markers.forEach((m, j) => {
          const e = m.getElement();
          if (e) e.classList.toggle("is-on", j === i);
        });
      }
    };
  }

  // Map styling shared by all mocks: own stacking context + tile tint.
  const css = document.createElement("style");
  css.textContent =
    ".leaflet-container{z-index:0;font:inherit}" +
    ".tiles-soft{filter:grayscale(.85) contrast(.95) brightness(1.04)}" +
    ".tiles-dark{filter:invert(1) hue-rotate(180deg) grayscale(1) brightness(.78) contrast(.9)}";
  document.head.appendChild(css);

  window.MOCK = { trip, place, esc, stay, km, fmtKm, stops, foodCount, dayCover, mapsLink, routeMap, KIND };
})();
