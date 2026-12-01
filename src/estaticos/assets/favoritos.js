// Favoritos ficam apenas neste navegador; a lista pode ser removida pelo visitante.
(function () {
  var chave = "rc-destinos-favoritos";
  var cards = Array.prototype.slice.call(document.querySelectorAll(".item-destino"));
  var botoes = Array.prototype.slice.call(document.querySelectorAll("[data-favorito-id]"));
  var vazio = document.getElementById("favoritos-vazio");
  function ler() {
    try {
      var valor = JSON.parse(localStorage.getItem(chave) || "[]");
      return Array.isArray(valor) ? valor.filter(function (id) { return typeof id === "string"; }) : [];
    } catch (e) { return []; }
  }
  function gravar(ids) {
    try { localStorage.setItem(chave, JSON.stringify(ids)); return true; }
    catch (e) { return false; }
  }
  function atualizar() {
    var ids = ler();
    botoes.forEach(function (botao) {
      var ativo = ids.indexOf(botao.dataset.favoritoId) !== -1;
      botao.setAttribute("aria-pressed", String(ativo));
      if (botao.classList.contains("botao-favorito")) {
        botao.setAttribute("aria-label", (ativo ? "Remover " : "Adicionar ") + botao.dataset.nome + (ativo ? " dos favoritos" : " aos favoritos"));
        botao.innerHTML = '<i class="bi ' + (ativo ? "bi-heart-fill" : "bi-heart") + '" aria-hidden="true"></i>';
      } else {
        botao.innerHTML = '<i class="bi ' + (ativo ? "bi-heart-fill" : "bi-heart") + '" aria-hidden="true"></i> ' + (ativo ? "Salvo nos favoritos" : "Salvar nos favoritos");
      }
    });
    var paginaFavoritos = location.pathname === "/favoritos/";
    if (paginaFavoritos) {
      cards.forEach(function (card) { card.hidden = ids.indexOf(card.querySelector("[data-favorito-id]").dataset.favoritoId) === -1; });
      if (vazio) vazio.hidden = cards.some(function (card) { return !card.hidden; });
    }
  }
  botoes.forEach(function (botao) {
    if (botao.classList.contains("botao-favorito")) {
      botao.dataset.nome = botao.parentElement.querySelector(".cartao-titulo").textContent;
    }
    botao.addEventListener("click", function () {
      var ids = ler(), id = botao.dataset.favoritoId, indice = ids.indexOf(id);
      if (indice === -1) ids.push(id); else ids.splice(indice, 1);
      gravar(ids);
      atualizar();
    });
  });
  atualizar();
})();
