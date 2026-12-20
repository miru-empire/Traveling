(function () {
  const data = window.TRAVEL_APP;
  const trip = data.trips.find((item) => item.id === data.activeTripId) || data.trips[0];

  function placeInfo(name) {
    return data.places[name] || { photo: "../assets/places/hero-hokkaido.jpg", lat: 43.06, lng: 141.35, kind: "view", label: "停留", blurb: name };
  }

  function photoUrl(path) {
    return path.indexOf("../") === 0 ? path : "../" + path;
  }

  window.MOCK = {
    trip,
    state: { day: 2, mode: "photo", foodOnly: false },
    placeInfo,
    photoUrl,
    currentDay() {
      return trip.days.find((day) => day.day === this.state.day) || trip.days[0];
    },
    visibleStops() {
      const items = this.currentDay().stops.map((stop, index) => ({ stop, index }));
      if (!this.state.foodOnly) return items;
      return items.filter((item) => placeInfo(item.stop.place).kind === "food");
    },
    dayChips(activeDay) {
      return trip.days
        .map(
          (day) =>
            `<button class="chip${day.day === activeDay ? " is-active" : ""}" type="button" data-day="${day.day}">D${day.day}</button>`
        )
        .join("");
    },
    drawMap(el, items) {
      if (!el || !window.L) return null;
      const map = L.map(el, { zoomControl: false, attributionControl: false });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18 }).addTo(map);
      const latlngs = [];
      items.forEach(({ stop }, order) => {
        const info = placeInfo(stop.place);
        const point = [info.lat, info.lng];
        latlngs.push(point);
        L.marker(point, {
          icon: L.divIcon({
            className: "",
            html: '<div class="route-pin">' + (order + 1) + "</div>",
            iconSize: [28, 28],
            iconAnchor: [14, 14]
          })
        }).addTo(map);
      });
      if (latlngs.length > 1) L.polyline(latlngs, { color: "#111", weight: 4 }).addTo(map);
      if (latlngs.length) map.fitBounds(latlngs, { padding: [28, 28], maxZoom: 13 });
      setTimeout(() => map.invalidateSize(), 80);
      return map;
    }
  };
})();
