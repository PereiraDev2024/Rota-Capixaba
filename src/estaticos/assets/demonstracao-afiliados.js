(function () {
  "use strict";
  document.querySelectorAll("[data-demo-afiliado]").forEach(function (botao) {
    var secao = botao.closest(".recomendacao-experiencia");
    var dialogo = secao && secao.querySelector("dialog");
    if (!dialogo) return;
    botao.addEventListener("click", function () {
      if (typeof dialogo.showModal === "function") dialogo.showModal();
      else dialogo.setAttribute("open", "");
    });
    dialogo.querySelectorAll("[data-fechar-demo]").forEach(function (fechar) {
      fechar.addEventListener("click", function () {
        if (typeof dialogo.close === "function") dialogo.close();
        else dialogo.removeAttribute("open");
      });
    });
    dialogo.addEventListener("click", function (evento) {
      if (evento.target === dialogo) dialogo.close();
    });
  });
})();
