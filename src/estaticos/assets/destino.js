// Mapa pequeno na página de cada destino.
(function () {
  var el = document.getElementById("mapa-pequeno");
  if (!el || !window.L || !window.RCMapa) return;
  var lat = parseFloat(el.dataset.lat), lon = parseFloat(el.dataset.lon);
  var mapa = RCMapa.criar(el).setView([lat, lon], 11);
  L.marker([lat, lon], { icon: RCMapa.icone() }).addTo(mapa).bindPopup("<strong>" + RCMapa.esc(el.dataset.nome) + "</strong>");
})();
