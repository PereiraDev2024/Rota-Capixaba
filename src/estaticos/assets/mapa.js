// Página /mapa/: todos os destinos no mapa, com filtro por região e lista lateral.
(function () {
  var el = document.getElementById("mapa-grande");
  var lista = document.getElementById("lista-mapa");
  if (!el || !window.L || !window.RCMapa) return;
  var mapa = RCMapa.criar(el).setView([-20.0, -40.6], 7);
  var marcadores = {};

  fetch("/assets/dados.json").then(function (r) { return r.json(); }).then(function (dados) {
    dados.destinos.forEach(function (d) {
      var html =
        '<div class="popup-destino">' +
        '<img src="' + d.foto + '" alt="" onerror="this.onerror=null;this.src=\'' + d.fotoGrande + '\'">' +
        "<strong>" + RCMapa.esc(d.nome) + "</strong>" +
        '<span class="small text-secondary">' + RCMapa.esc(d.municipio) + " · " + RCMapa.esc(d.regiao) + "</span>" +
        '<div class="d-flex gap-2 mt-2"><a class="btn btn-sm btn-outline-success" href="/destinos/' + d.id + '/">Ver destino</a>' +
        '<a class="btn btn-sm btn-destaque" href="/roteiro/?incluir=' + d.id + '">Montar roteiro</a></div></div>';
      marcadores[d.id] = { destino: d, marcador: L.marker([d.lat, d.lon], { icon: RCMapa.icone() }).bindPopup(html, { maxWidth: 240 }) };
    });

    function mostrar(regiao) {
      var visiveis = [];
      Object.keys(marcadores).forEach(function (id) {
        var m = marcadores[id];
        var ok = !regiao || m.destino.regiao === regiao;
        if (ok) { m.marcador.addTo(mapa); visiveis.push(m); } else { mapa.removeLayer(m.marcador); }
      });
      lista.innerHTML = visiveis.map(function (m) {
        var d = m.destino;
        return '<button type="button" class="item-lista-mapa" data-id="' + d.id + '">' +
          '<img src="' + d.foto + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'' + d.fotoGrande + '\'">' +
          "<span><strong>" + RCMapa.esc(d.nome) + "</strong><small>" + RCMapa.esc(d.municipio) + " · " + RCMapa.esc(d.regiao) + "</small></span></button>";
      }).join("");
      if (visiveis.length) {
        mapa.fitBounds(L.latLngBounds(visiveis.map(function (m) { return [m.destino.lat, m.destino.lon]; })).pad(0.25), { maxZoom: 11 });
      }
    }

    lista.addEventListener("click", function (e) {
      var botao = e.target.closest(".item-lista-mapa");
      if (!botao) return;
      var m = marcadores[botao.dataset.id];
      mapa.setView([m.destino.lat, m.destino.lon], 11);
      m.marcador.openPopup();
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    var chips = document.querySelectorAll("#filtros-mapa .chip");
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        chips.forEach(function (c) { c.classList.remove("ativo"); });
        chip.classList.add("ativo");
        mostrar(chip.dataset.regiao);
      });
    });
    mostrar("");
  });
})();
