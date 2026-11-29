// Aviso de cookies: aparece até o visitante clicar em "Entendi".
(function () {
  var aviso = document.getElementById("aviso-cookies");
  var botao = document.getElementById("aviso-cookies-ok");
  if (!aviso || !botao) return;
  var visto = false;
  try { visto = localStorage.getItem("rc-aviso-cookies") === "ok"; } catch (e) {}
  if (!visto) aviso.hidden = false;
  botao.addEventListener("click", function () {
    aviso.hidden = true;
    try { localStorage.setItem("rc-aviso-cookies", "ok"); } catch (e) {}
  });
})();
