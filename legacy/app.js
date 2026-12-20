(function () {
  const data = window.TRAVEL_APP;
  const app = document.getElementById("app");
  const scroll = document.getElementById("scroll");
  const splash = document.getElementById("splash");
  const tripSheet = document.getElementById("tripSheet");
  const tripList = document.getElementById("tripList");
  const placeSheet = document.getElementById("placeSheet");
  const placeSheetCard = document.getElementById("placeSheetCard");

  const state = {
    day: 1,
    mode: "photo",
    foodOnly: false,
    liked: new Set(),
    map: null,
    list: []
  };

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getTrip() {
    return data.trips.find((trip) => trip.id === data.activeTripId) || data.trips[0];
  }

  function placeInfo(name) {
    return (
      data.places[name] || {
        photo: "assets/places/hero-hokkaido.jpg",
        lat: 43.06,
        lng: 141.35,
        kind: "view",
        label: "停留",
        blurb: name
      }
    );
  }

  function stayText(stay) {
    const match = /(\d+)時(\d+)分/.exec(stay || "");
    if (!match) return stay || "";
    const hours = Number(match[1]);
    const mins = Number(match[2]);
    if (!hours && !mins) return "短暫停留";
    return (hours ? hours + "h" : "") + (hours && mins ? " " : "") + (mins ? mins + "m" : "");
  }

  function km(a, b) {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const x =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(x));
  }

  function fmtKm(distance) {
    return distance < 1 ? Math.round(distance * 1000) + " m" : distance.toFixed(distance < 10 ? 1 : 0) + " km";
  }

  function currentDay(trip) {
    return trip.days.find((day) => day.day === state.day) || trip.days[0];
  }

  function foodCount(day) {
    return day.stops.filter((stop) => placeInfo(stop.place).kind === "food").length;
  }

  function dayStops(day, foodOnly) {
    return day.stops
      .map((stop, index) => {
        const info = placeInfo(stop.place);
        const prev = index > 0 ? placeInfo(day.stops[index - 1].place) : null;
        return {
          stop,
          index,
          no: index + 1,
          info,
          food: info.kind === "food",
          leg: prev ? km(prev, info) : 0
        };
      })
      .filter((item) => !foodOnly || item.food);
  }

  function destroyMap() {
    if (state.map) {
      state.map.remove();
      state.map = null;
    }
  }

  function renderTripList() {
    tripList.innerHTML = data.trips
      .map(
        (trip) => `
        <button class="trip-option" type="button" data-trip="${escapeHtml(trip.id)}">
          <strong>${escapeHtml(trip.name)}</strong>
          <span>${escapeHtml(trip.startDate)} – ${escapeHtml(trip.endDate)} · ${trip.days.length} 日</span>
        </button>`
      )
      .join("");
  }

  function renderDays(trip) {
    return `
      <nav class="days" aria-label="行程天數">
        ${trip.days
          .map((day) => {
            const md = day.date.slice(5).replace("/", ".");
            return `
              <button class="day${day.day === state.day ? " on" : ""}" type="button" data-day="${day.day}">
                ${foodCount(day) ? "<i></i>" : ""}
                <b>D${day.day}</b>
                <span>${md} ${escapeHtml(day.weekday)}</span>
              </button>`;
          })
          .join("")}
      </nav>`;
  }

  function dayHead(day, count) {
    const foods = foodCount(day);
    return `
      <div class="dayhead">
        <div>
          <h2>${escapeHtml(day.title)}</h2>
          <p>${escapeHtml(day.date)} 週${escapeHtml(day.weekday)} · ${
            state.foodOnly ? count + " 間餐廳" : day.stops.length + " 站"
          }${foods && !state.foodOnly ? " · " + foods + " 間餐廳" : ""}</p>
        </div>
        <button class="filter${state.foodOnly ? " on" : ""}" id="foodToggle" type="button">
          只看美食 <em>${foods}</em>
        </button>
      </div>`;
  }

  function emptyFood() {
    return `<div class="empty">這天沒有排餐廳<br/>關掉「只看美食」看完整行程</div>`;
  }

  function photoView(list) {
    if (!list.length) return emptyFood();
    return `
      <div class="cards">
        ${list
          .map(
            (item) => `
            <button class="card" type="button" data-place="${escapeHtml(item.stop.place)}" data-day="${state.day}" style="background-image:url('${item.info.photo}')">
              <span class="tag${item.food ? " food" : ""}">${escapeHtml(item.info.label)}</span>
              <span class="no">STOP ${String(item.no).padStart(2, "0")}</span>
              <span class="heart${state.liked.has(item.stop.place) ? " on" : ""}" data-like="${escapeHtml(item.stop.place)}">${
                state.liked.has(item.stop.place) ? "♥" : "♡"
              }</span>
              <div class="bottom">
                <div>
                  <h3>${escapeHtml(item.stop.place)}</h3>
                  <p>${escapeHtml(item.info.blurb)}</p>
                </div>
                <div class="time">
                  <b>${escapeHtml(item.stop.time)}</b>
                  <span>${escapeHtml(stayText(item.stop.stay))}</span>
                </div>
              </div>
            </button>`
          )
          .join("")}
      </div>`;
  }

  function timelineView(list) {
    if (!list.length) return emptyFood();
    return `
      <div class="tl">
        ${list
          .map(
            (item, order) => `
            <div class="row${item.food ? " food" : ""}">
              <div class="t">${escapeHtml(item.stop.time)}<small>${escapeHtml(stayText(item.stop.stay))}</small></div>
              <div class="body">
                ${order > 0 && !state.foodOnly ? `<div class="leg">↓ 直線 ${fmtKm(item.leg)}</div>` : ""}
                <button class="tile" type="button" data-place="${escapeHtml(item.stop.place)}" data-day="${state.day}">
                  <div class="thumb" style="background-image:url('${item.info.photo}')"></div>
                  <div>
                    <span class="k${item.food ? " food" : ""}">${escapeHtml(item.info.label)}</span>
                    <h4>${escapeHtml(item.stop.place)}</h4>
                    <p>${escapeHtml(item.info.blurb)}</p>
                  </div>
                </button>
              </div>
            </div>`
          )
          .join("")}
      </div>`;
  }

  function mapView(list) {
    if (!list.length) return emptyFood();
    return `
      <div class="mapwrap">
        <div class="lmap" id="dayMap"></div>
        <div class="strip" id="strip">
          ${list
            .map(
              (item, order) => `
              <button class="mini" type="button" data-pick="${order}">
                <div class="thumb" style="background-image:url('${item.info.photo}')"></div>
                <div>
                  <b>${item.no}. ${escapeHtml(item.stop.place)}</b>
                  <span>${escapeHtml(item.stop.time)} · ${escapeHtml(item.info.label)}</span>
                </div>
              </button>`
            )
            .join("")}
        </div>
      </div>`;
  }

  function foodView(trip) {
    const groups = trip.days
      .map((day) => ({ day, list: dayStops(day, true) }))
      .filter((group) => group.list.length);
    const total = groups.reduce((sum, group) => sum + group.list.length, 0);
    return `
      <div class="dayhead">
        <div>
          <h2>每日餐廳</h2>
          <p>${groups.length} 天有排美食 · 共 ${total} 間</p>
        </div>
      </div>
      ${groups
        .map(
          ({ day, list }) => `
          <section class="fday">
            <h4><b>D${day.day}</b>${day.date.slice(5)} 週${escapeHtml(day.weekday)} · ${escapeHtml(day.title)}</h4>
            <div class="fgrid">
              ${list
                .map(
                  (item) => `
                  <button class="fcard" type="button" data-place="${escapeHtml(item.stop.place)}" data-day="${day.day}" style="background-image:url('${item.info.photo}')">
                    <span class="tag food">${escapeHtml(item.stop.time)}</span>
                    <div>
                      <b>${escapeHtml(item.stop.place)}</b>
                      <span>${escapeHtml(stayText(item.stop.stay))}</span>
                    </div>
                  </button>`
                )
                .join("")}
            </div>
          </section>`
        )
        .join("")}`;
  }

  function numberedIcon(order, food) {
    return L.divIcon({
      className: "pin-wrap",
      html: '<div class="pin' + (food ? " is-food" : "") + '">' + order + "</div>",
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
  }

  function drawMap(list) {
    destroyMap();
    const mapEl = document.getElementById("dayMap");
    if (!mapEl || !window.L || !list.length) return;
    const map = L.map(mapEl, { zoomControl: false, attributionControl: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18 }).addTo(map);
    const latlngs = [];
    list.forEach((item) => {
      const point = [item.info.lat, item.info.lng];
      latlngs.push(point);
      const marker = L.marker(point, { icon: numberedIcon(item.no, item.food) }).addTo(map);
      marker.bindPopup(
        "<strong>" + item.no + ". " + escapeHtml(item.stop.place) + "</strong><br>" + item.stop.time
      );
      marker.on("click", () => pickStop(list.indexOf(item)));
    });
    if (latlngs.length > 1) {
      L.polyline(latlngs, { color: "#121212", weight: 4, opacity: 0.88, dashArray: "1 9" }).addTo(map);
    }
    map.fitBounds(latlngs, { padding: [36, 36], maxZoom: 14 });
    state.map = map;
    setTimeout(() => map.invalidateSize(), 80);
  }

  function pickStop(index) {
    document.querySelectorAll(".mini").forEach((mini, order) => {
      mini.classList.toggle("on", order === index);
    });
    const mini = document.querySelector('.mini[data-pick="' + index + '"]');
    if (mini) mini.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    const item = state.list[index];
    if (state.map && item) state.map.flyTo([item.info.lat, item.info.lng], Math.max(state.map.getZoom(), 14), { duration: 0.5 });
  }

  function render(trip) {
    destroyMap();
    document.title = "旅圖 · " + trip.name;
    document.getElementById("splashBg").style.backgroundImage = "url('" + trip.heroPhoto + "')";
    document.getElementById("splashCopy").textContent =
      trip.subtitle + "。" + trip.startDate + " – " + trip.endDate + "，每一站都有照片、地圖與美食清單。";
    document.querySelector(".avatar").style.backgroundImage = "url('" + trip.heroPhoto + "')";
    document.getElementById("foodJump").classList.toggle("is-on", state.mode === "food" || state.foodOnly);

    document.querySelectorAll("#tabbar button").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.mode === state.mode);
    });

    if (state.mode === "food") {
      app.innerHTML = foodView(trip);
      return;
    }

    const day = currentDay(trip);
    state.list = dayStops(day, state.foodOnly);
    app.innerHTML = renderDays(trip) + dayHead(day, state.list.length) +
      (state.mode === "timeline" ? timelineView(state.list) : state.mode === "map" ? mapView(state.list) : photoView(state.list));
    if (state.mode === "map" && state.list.length) {
      drawMap(state.list);
      pickStop(0);
    }
  }

  function openPlace(name, dayNo) {
    const trip = getTrip();
    const day = trip.days.find((item) => item.day === dayNo) || currentDay(trip);
    const stop = day.stops.find((item) => item.place === name);
    const info = placeInfo(name);
    placeSheetCard.innerHTML = `
      <div class="ph" style="background-image:url('${info.photo}')"></div>
      <div class="in">
        <span class="tag${info.kind === "food" ? " food" : ""}">${escapeHtml(info.label)}</span>
        <h2>${escapeHtml(name)}</h2>
        <p>${escapeHtml(info.blurb)}</p>
        <div class="facts">
          <div><small>抵達</small><b>${stop ? escapeHtml(stop.time) : "--"}</b></div>
          <div><small>停留</small><b>${stop ? escapeHtml(stayText(stop.stay)) : "--"}</b></div>
          <div><small>行程日</small><b>D${day.day}</b></div>
        </div>
        <a class="solid-btn" href="https://www.google.com/maps/search/?api=1&query=${info.lat},${info.lng}" target="_blank" rel="noopener">在 Google 地圖導航</a>
      </div>`;
    placeSheet.hidden = false;
  }

  document.getElementById("startBrowse").addEventListener("click", () => {
    splash.classList.add("out");
  });

  document.getElementById("tripSwitch").addEventListener("click", () => {
    renderTripList();
    tripSheet.hidden = false;
  });
  document.getElementById("closeSheet").addEventListener("click", () => {
    tripSheet.hidden = true;
  });
  tripSheet.addEventListener("click", (event) => {
    if (event.target === tripSheet) tripSheet.hidden = true;
    const option = event.target.closest("[data-trip]");
    if (!option) return;
    data.activeTripId = option.dataset.trip;
    tripSheet.hidden = true;
    state.day = 1;
    render(getTrip());
  });
  placeSheet.addEventListener("click", (event) => {
    if (event.target === placeSheet) placeSheet.hidden = true;
  });

  document.getElementById("foodJump").addEventListener("click", () => {
    state.mode = "food";
    state.foodOnly = false;
    render(getTrip());
    scroll.scrollTo({ top: 0 });
  });

  document.getElementById("tabbar").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-mode]");
    if (!btn) return;
    state.mode = btn.dataset.mode;
    if (state.mode !== "food") state.foodOnly = false;
    render(getTrip());
    scroll.scrollTo({ top: 0 });
  });

  app.addEventListener("click", (event) => {
    const like = event.target.closest("[data-like]");
    if (like) {
      event.stopPropagation();
      const name = like.dataset.like;
      if (state.liked.has(name)) state.liked.delete(name);
      else state.liked.add(name);
      like.classList.toggle("on", state.liked.has(name));
      like.textContent = state.liked.has(name) ? "♥" : "♡";
      return;
    }
    const dayBtn = event.target.closest("[data-day].day");
    if (dayBtn) {
      state.day = Number(dayBtn.dataset.day);
      render(getTrip());
      scroll.scrollTo({ top: 0 });
      return;
    }
    if (event.target.closest("#foodToggle")) {
      state.foodOnly = !state.foodOnly;
      render(getTrip());
      return;
    }
    const pick = event.target.closest("[data-pick]");
    if (pick) {
      pickStop(Number(pick.dataset.pick));
      return;
    }
    const card = event.target.closest("[data-place]");
    if (card) openPlace(card.dataset.place, Number(card.dataset.day || state.day));
  });

  render(getTrip());
})();
