// Funções comuns dos mapas (Leaflet + OpenStreetMap).
window.RCMapa = {
  criar: function (elemento, opcoes) {
    var mapa = L.map(elemento, Object.assign({ scrollWheelZoom: false }, opcoes || {}));
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(mapa);
    mapa.on("focus", function () { mapa.scrollWheelZoom.enable(); });
    mapa.on("blur", function () { mapa.scrollWheelZoom.disable(); });
    return mapa;
  },
  icone: function (texto, classe) {
    return L.divIcon({
      className: "",
      html: '<span class="pino ' + (classe || "") + '"><b>' + (texto || '<i class="bi bi-geo-alt-fill"></i>') + "</b></span>",
      iconSize: [34, 34],
      iconAnchor: [17, 34],
      popupAnchor: [0, -30],
    });
  },
  esc: function (t) {
    return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  },
};
