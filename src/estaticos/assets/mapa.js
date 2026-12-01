// Página /mapa/: todos os destinos no mapa, com filtro por região e lista lateral.
(function () {
  var el = document.getElementById("mapa-grande");
  var lista = document.getElementById("lista-mapa");
  var busca = document.getElementById("busca-mapa");
  var contador = document.getElementById("contador-mapa");
  if (!el) return;
  if (!window.L || !window.RCMapa) {
    el.innerHTML = '<p class="alert alert-warning m-3">O mapa não carregou. A lista de destinos do mapa também não está disponível neste navegador.</p>';
    return;
  }
  var mapa = RCMapa.criar(el).setView([-20.0, -40.6], 7);
  var marcadores = {};
  var regiaoAtiva = "";

  function normalizar(texto) {
    return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  fetch("/assets/dados.json").then(function (r) {
    if (!r.ok) throw new Error("Não foi possível carregar os destinos.");
    return r.json();
  }).then(function (dados) {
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

    function mostrar() {
      var termo = normalizar(busca ? busca.value.trim() : "");
      var visiveis = [];
      Object.keys(marcadores).forEach(function (id) {
        var m = marcadores[id];
        var d = m.destino;
        var indice = normalizar([d.nome, d.municipio, d.regiao, (d.tipos || []).join(" ")].join(" "));
        var ok = (!regiaoAtiva || d.regiao === regiaoAtiva) && (!termo || indice.indexOf(termo) !== -1);
        if (ok) { m.marcador.addTo(mapa); visiveis.push(m); } else { mapa.removeLayer(m.marcador); }
      });
      lista.innerHTML = visiveis.map(function (m) {
        var d = m.destino;
        return '<button type="button" class="item-lista-mapa" data-id="' + d.id + '">' +
          '<img src="' + d.foto + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'' + d.fotoGrande + '\'">' +
          "<span><strong>" + RCMapa.esc(d.nome) + "</strong><small>" + RCMapa.esc(d.municipio) + " · " + RCMapa.esc(d.regiao) + "</small></span></button>";
      }).join("");
      if (!visiveis.length) lista.innerHTML = '<p class="text-secondary p-3">Nenhum destino corresponde à busca e aos filtros.</p>';
      if (contador) contador.textContent = visiveis.length === 1 ? "1 destino no mapa" : visiveis.length + " destinos no mapa";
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
        chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
        regiaoAtiva = chip.dataset.regiao;
        mostrar();
      });
      chip.setAttribute("aria-pressed", String(chip.classList.contains("ativo")));
    });
    if (busca) {
      var q = new URLSearchParams(location.search).get("q");
      if (q) busca.value = q;
      busca.addEventListener("input", mostrar);
    }
    mostrar();
  }).catch(function () {
    lista.innerHTML = '<p class="alert alert-warning">Não foi possível carregar os destinos do mapa. Confira sua conexão e recarregue a página.</p>';
    el.setAttribute("aria-label", "Mapa indisponível: não foi possível carregar os destinos");
  });
})();
