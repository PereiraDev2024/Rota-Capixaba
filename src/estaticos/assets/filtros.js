// Busca e filtros da página de destinos.
(function () {
  var itens = Array.prototype.slice.call(document.querySelectorAll(".item-destino"));
  var busca = document.getElementById("busca");
  var contador = document.getElementById("contador");
  var vazio = document.getElementById("sem-resultado");
  var limpar = document.getElementById("limpar-filtros");
  var chips = Array.prototype.slice.call(document.querySelectorAll(".busca-filtros .chip"));
  if (!busca || !itens.length) return;

  function semAcento(t) {
    return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  }

  function aplicar() {
    var termo = semAcento(busca.value.trim());
    var regioes = chips.filter(function (c) { return c.dataset.regiao && c.classList.contains("ativo"); }).map(function (c) { return c.dataset.regiao; });
    var tipos = chips.filter(function (c) { return c.dataset.tipo && c.classList.contains("ativo"); }).map(function (c) { return c.dataset.tipo; });
    var visiveis = 0;
    itens.forEach(function (item) {
      var okBusca = !termo || semAcento(item.dataset.nome).indexOf(termo) !== -1;
      var okRegiao = !regioes.length || regioes.indexOf(item.dataset.regiao) !== -1;
      var tiposItem = item.dataset.tipos.split(" ");
      var okTipo = !tipos.length || tipos.some(function (t) { return tiposItem.indexOf(t) !== -1; });
      var mostrar = okBusca && okRegiao && okTipo;
      item.hidden = !mostrar;
      if (mostrar) visiveis++;
    });
    contador.textContent = visiveis === 1 ? "1 destino" : visiveis + " destinos";
    vazio.hidden = visiveis !== 0;
    limpar.hidden = !(termo || regioes.length || tipos.length);
  }

  chips.forEach(function (chip) {
    chip.setAttribute("aria-pressed", "false");
    chip.addEventListener("click", function () {
      chip.classList.toggle("ativo");
      chip.setAttribute("aria-pressed", chip.classList.contains("ativo") ? "true" : "false");
      aplicar();
    });
  });
  busca.addEventListener("input", aplicar);
  limpar.addEventListener("click", function () {
    busca.value = "";
    chips.forEach(function (c) { c.classList.remove("ativo"); c.setAttribute("aria-pressed", "false"); });
    aplicar();
  });

  var q = new URLSearchParams(location.search).get("q");
  if (q) busca.value = q;
  aplicar();
})();
