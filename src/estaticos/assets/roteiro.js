// Montador de roteiro: monta até 3 opções de passeio de um dia que cabem no tempo e no orçamento.
// Tudo roda no navegador, a partir de /assets/dados.json.
(function () {
  var form = document.getElementById("form-roteiro");
  var saidaResultado = document.getElementById("resultado");
  var elMapa = document.getElementById("mapa-roteiro");
  var erro = document.getElementById("erro-form");
  if (!form) return;
  var botaoMontar = form.querySelector('button[type="submit"]');
  botaoMontar.disabled = true;
  botaoMontar.textContent = "Carregando destinos...";

  // Distâncias e tempos de estrada vêm de src/dados/rotas.json (estradas reais do OpenStreetMap,
  // calculadas com OSRM, sem trânsito). Só se faltar algum trecho usamos a estimativa abaixo.
  var FATOR_ESTRADA = 1.3;   // estimativa de reserva: a estrada é mais longa que a linha reta
  var VELOCIDADE_KMH = 55;   // estimativa de reserva: média entre cidade e rodovia
  var MARGEM_MIN = 15;       // folga depois de cada visita (estacionar, fotos, banheiro)
  var MAX_PARADAS = 3;

  var dados = null, mapa = null, camada = null, opcoesAtuais = [];
  var parametros = new URLSearchParams(location.search);
  var incluir = parametros.get("incluir");
  var roteiroCompartilhado = parametros.get("roteiro");

  function dataHojeLocal() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function dataValida(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    var partes = iso.split("-").map(Number);
    var data = new Date(partes[0], partes[1] - 1, partes[2]);
    return data.getFullYear() === partes[0] && data.getMonth() === partes[1] - 1 && data.getDate() === partes[2];
  }
  document.getElementById("data-passeio").value = parametros.get("data") || dataHojeLocal();

  fetch("/assets/dados.json").then(function (r) {
    if (!r.ok) throw new Error("Falha HTTP ao carregar os dados.");
    return r.json();
  }).then(function (d) {
    if (!d || !Array.isArray(d.partidas) || !Array.isArray(d.destinos) || !d.rotas) throw new Error("Dados de roteiro inválidos.");
    dados = d;
    botaoMontar.disabled = false;
    botaoMontar.textContent = "Montar roteiro";
    dados.partidas.forEach(function (p) { p.chave = "p:" + p.id; });
    dados.destinos.forEach(function (x) { x.chave = "d:" + x.id; });
    if (incluir) {
      var alvo = dados.destinos.find(function (x) { return x.id === incluir; });
      if (alvo) {
        var aviso = document.createElement("div");
        aviso.className = "alert alert-success py-2 small d-flex justify-content-between align-items-center";
        aviso.innerHTML = '<span><i class="bi bi-pin-angle-fill me-1"></i>Incluindo <strong>' + esc(alvo.nome) + "</strong></span>" +
          '<button type="button" class="btn-close btn-sm" aria-label="Não incluir"></button>';
        aviso.querySelector("button").addEventListener("click", function () { incluir = null; aviso.remove(); });
        form.insertBefore(aviso, form.firstChild);
        // Partida mais próxima do destino escolhido, para já sugerir algo que caiba
        var maisPerto = dados.partidas.slice().sort(function (a, b) { return trecho(a, alvo).min - trecho(b, alvo).min; })[0];
        document.getElementById("partida").value = maisPerto.id;
      } else {
        incluir = null;
      }
    }
    if (roteiroCompartilhado) restaurarCompartilhamento();
  }).catch(function () {
    erro.textContent = "Não foi possível carregar os dados do montador. Confira sua conexão e recarregue a página.";
    erro.hidden = false;
    botaoMontar.disabled = true;
    botaoMontar.textContent = "Montador indisponível";
  });

  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  // Distância (km) e tempo (min) de carro entre dois pontos
  function trecho(a, b) {
    var r = dados.rotas, i = r.pontos.indexOf(a.chave), j = r.pontos.indexOf(b.chave);
    if (i >= 0 && j >= 0 && r.km[i][j] != null && r.min[i][j] != null) return { km: r.km[i][j], min: r.min[i][j], real: true };
    var R = 6371, rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    var h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.pow(Math.sin(dLon / 2), 2);
    var dist = 2 * R * Math.asin(Math.sqrt(h)) * FATOR_ESTRADA;
    return { km: dist, min: Math.ceil(dist / VELOCIDADE_KMH * 60), real: false };
  }
  function hora(min) {
    var m = ((Math.round(min) % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  }
  function infoDia(min, dataBase) {
    var dias = Math.floor(min / 1440);
    if (dias <= 0) return "";
    var data = new Date(dataBase + "T12:00:00");
    data.setDate(data.getDate() + dias);
    var dataBR = String(data.getDate()).padStart(2, "0") + "/" + String(data.getMonth() + 1).padStart(2, "0");
    return (dias === 1 ? "+1 dia" : "+" + dias + " dias") + ", " + dataBR;
  }
  function horaComDia(min, dataBase) {
    var dia = infoDia(min, dataBase);
    return hora(min) + (dia ? " (" + dia + ")" : "");
  }
  function duracao(min) {
    var h = Math.floor(min / 60), m = Math.round(min % 60);
    return h ? h + "h" + (m ? String(m).padStart(2, "0") : "") : m + " min";
  }
  function reais(v) { return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }

  function lerEntrada() {
    var v = function (id) { return document.getElementById(id).value; };
    var e = {
      partida: dados.partidas.find(function (p) { return p.id === v("partida"); }),
      dataPasseio: v("data-passeio"),
      saida: v("saida"),
      horas: parseFloat(v("horas")),
      orcamento: parseFloat(v("orcamento")),
      pessoas: parseInt(v("pessoas"), 10),
      consumo: parseFloat(v("consumo")),
      litro: parseFloat(v("litro")),
      comida: parseFloat(v("comida")),
      prefs: Array.prototype.map.call(form.querySelectorAll('input[name="pref"]:checked'), function (c) { return c.value; }),
    };
    var problemas = [];
    if (!/^\d{2}:\d{2}$/.test(e.saida) || Number(e.saida.slice(0, 2)) > 23 || Number(e.saida.slice(3, 5)) > 59) problemas.push("Informe um horário de saída válido.");
    if (!e.partida) problemas.push("Escolha uma cidade de saída válida.");
    if (!dataValida(e.dataPasseio)) problemas.push("Informe uma data de passeio válida.");
    if (!(e.horas >= 2 && e.horas <= 16)) problemas.push("O tempo disponível deve ficar entre 2 e 16 horas.");
    if (!(e.orcamento >= 0)) problemas.push("O orçamento não pode ser negativo.");
    if (!(e.pessoas >= 1 && e.pessoas <= 8)) problemas.push("O número de pessoas deve ficar entre 1 e 8.");
    if (!(e.consumo >= 3 && e.consumo <= 30) || !(e.litro >= 1 && e.litro <= 15) || !(e.comida >= 0 && e.comida <= 10000)) problemas.push("Confira os custos de referência.");
    e.problemas = problemas;
    var partes = e.saida.split(":");
    e.saidaMin = parseInt(partes[0], 10) * 60 + parseInt(partes[1], 10);
    return e;
  }

  // Calcula um roteiro para uma ordem específica de destinos
  function simular(ordem, e) {
    var t = e.saidaMin, distanciaTotal = 0, paradas = [], anterior = e.partida, visita = 0, estrada = 0, incompatibilidade = null;
    ordem.forEach(function (d) {
      var tr = trecho(anterior, d), dist = tr.km, min = tr.min;
      distanciaTotal += dist; estrada += min; t += min;
      // Se o carro não pode subir até o local neste horário, soma a subida a pé ou de van
      var subida = window.RCHorarios.subidaSemCarro(d, t, e.dataPasseio);
      if (subida) t += subida.minutos;
      var funcionamento = window.RCHorarios.avaliarVisita(d, t, d.duracaoMin, e.dataPasseio);
      if (!incompatibilidade && (funcionamento.estado === "fechado" || (funcionamento.estado === "aberto" && !funcionamento.compativel))) incompatibilidade = { destino: d, funcionamento: funcionamento };
      var inicioVisita = funcionamento.inicioVisitaMin == null ? t : funcionamento.inicioVisitaMin;
      paradas.push({ destino: d, chegada: t, inicioVisita: inicioVisita, esperaMin: funcionamento.esperaMin || 0,
        saida: inicioVisita + d.duracaoMin, km: dist, minEstrada: min, funcionamento: funcionamento, subida: subida });
      visita += d.duracaoMin;
      t = inicioVisita + d.duracaoMin + MARGEM_MIN;
      anterior = d;
    });
    var volta = trecho(anterior, e.partida), distVolta = volta.km, minVolta = volta.min;
    distanciaTotal += distVolta; estrada += minVolta;
    var retorno = t + minVolta;
    var combustivel = distanciaTotal / e.consumo * e.litro;
    var alimentacao = e.comida * e.pessoas;
    return {
      ordem: ordem, paradas: paradas, retorno: retorno, totalMin: retorno - e.saidaMin,
      km: distanciaTotal, minVolta: minVolta, kmVolta: distVolta,
      estrada: estrada, visita: visita,
      combustivel: combustivel, alimentacao: alimentacao, custo: combustivel + alimentacao,
      incompatibilidade: incompatibilidade,
    };
  }

  function permutacoes(lista, tamanho) {
    if (tamanho === 1) return lista.map(function (x) { return [x]; });
    var saida = [];
    lista.forEach(function (x, i) {
      var resto = lista.slice(0, i).concat(lista.slice(i + 1));
      permutacoes(resto, tamanho - 1).forEach(function (p) { saida.push([x].concat(p)); });
    });
    return saida;
  }

  function montar(e) {
    var limite = e.horas * 60;
    var candidatos = dados.destinos.filter(function (d) {
      if (d.id === incluir) return true;
      return !e.prefs.length || d.tipos.some(function (t) { return e.prefs.indexOf(t) !== -1; });
    });
    var melhoresPorConjunto = {};
    for (var n = 1; n <= MAX_PARADAS; n++) {
      permutacoes(candidatos, Math.min(n, candidatos.length)).forEach(function (ordem) {
        if (ordem.length !== n) return;
        if (incluir && !ordem.some(function (d) { return d.id === incluir; })) return;
        var r = simular(ordem, e);
        if (r.incompatibilidade) return;
        if (r.totalMin > limite || r.custo > e.orcamento) return;
        var chave = ordem.map(function (d) { return d.id; }).sort().join("|");
        var atual = melhoresPorConjunto[chave];
        if (!atual || r.totalMin < atual.totalMin) melhoresPorConjunto[chave] = r;
      });
    }
    var viaveis = Object.keys(melhoresPorConjunto).map(function (k) {
      var r = melhoresPorConjunto[k];
      var cobertas = {};
      r.ordem.forEach(function (d) { d.tipos.forEach(function (t) { if (e.prefs.indexOf(t) !== -1) cobertas[t] = true; }); });
      r.prefsAtendidas = Object.keys(cobertas).length;
      r.aproveitamento = r.visita / r.totalMin;
      r.ids = k.split("|");
      return r;
    });
    viaveis.sort(function (a, b) {
      return (b.ordem.length - a.ordem.length) || (b.prefsAtendidas - a.prefsAtendidas) ||
        (b.aproveitamento - a.aproveitamento) || (a.totalMin - b.totalMin);
    });
    // Escolhe até 3 opções variadas: evita repetir um roteiro contido em outro já escolhido
    var escolhidos = [];
    viaveis.forEach(function (r) {
      if (escolhidos.length >= 3) return;
      var repetido = escolhidos.some(function (x) { return r.ids.every(function (id) { return x.ids.indexOf(id) !== -1; }); });
      if (!repetido) escolhidos.push(r);
    });
    // Por que alguns destinos ficaram de fora
    var usados = {};
    escolhidos.forEach(function (r) { r.ids.forEach(function (id) { usados[id] = true; }); });
    var fora = candidatos.filter(function (d) { return !usados[d.id]; }).map(function (d) {
      var sozinho = simular([d], e);
      var ida = sozinho.paradas[0].minEstrada;
      var motivo;
      if (sozinho.incompatibilidade) {
        motivo = sozinho.incompatibilidade.destino.id === d.id ? sozinho.incompatibilidade.funcionamento.motivo : "Outro destino do roteiro ficaria fechado ou fora do horário.";
      } else if (sozinho.totalMin > limite) {
        motivo = "Não cabe nas " + duracao(limite) + " que você informou: " + duracao(ida) + " de ida + " +
          duracao(d.duracaoMin) + " no local (tempo sugerido) + " + MARGEM_MIN + " min de folga + " +
          duracao(sozinho.minVolta) + " de volta = " + duracao(sozinho.totalMin) + ".";
      } else if (sozinho.custo > e.orcamento) {
        motivo = "Passa do orçamento de " + reais(e.orcamento) + ": combustível " + reais(sozinho.combustivel) +
          " + alimentação " + reais(sozinho.alimentacao) + " = " + reais(sozinho.custo) + ".";
      } else {
        motivo = "Cabe no seu dia, mas não entrou nas melhores combinações.";
      }
      return { destino: d, motivo: motivo, cabe: !sozinho.incompatibilidade && sozinho.totalMin <= limite && sozinho.custo <= e.orcamento };
    });
    return { opcoes: escolhidos, fora: fora };
  }

  function linkGoogleMaps(r, e) {
    var p = function (x) { return x.lat + "," + x.lon; };
    var url = "https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=" + p(e.partida) + "&destination=" + p(e.partida);
    url += "&waypoints=" + r.ordem.map(p).join("%7C");
    return url;
  }

  function renderizar(res, e) {
    opcoesAtuais = res.opcoes;
    if (!res.opcoes.length) {
      saidaResultado.innerHTML =
        '<div class="estado-vazio"><i class="bi bi-emoji-neutral"></i><p class="fw-bold mb-1">Nenhum roteiro coube no seu dia</p>' +
        '<p class="small text-secondary mb-0">Tente aumentar o tempo ou o orçamento, sair de outra cidade ou tirar alguma preferência.</p></div>' +
        renderizarFora(res.fora);
      elMapa.hidden = true;
      var acoesSemRoteiro = document.getElementById("acoes-mapa");
      if (acoesSemRoteiro) acoesSemRoteiro.hidden = true;
      return;
    }
    var html = '<p class="text-secondary small mb-2">' + res.opcoes.length + (res.opcoes.length === 1 ? " roteiro encontrado" : " roteiros encontrados") +
      " para " + esc(e.dataPasseio.split("-").reverse().join("/")) + ", saindo de " + esc(e.partida.nome) + " às " + esc(e.saida) + ".</p>";
    html += '<div class="opcoes" role="tablist">';
    res.opcoes.forEach(function (r, i) {
      html += '<article class="opcao' + (i === 0 ? " ativa" : "") + '" data-indice="' + i + '">' +
        '<header class="opcao-topo">' +
        '<span class="opcao-num">Opção ' + (i + 1) + "</span>" +
        "<h2>" + r.ordem.map(function (d) { return esc(d.nome); }).join(" <i class=\"bi bi-arrow-right-short\"></i> ") + "</h2>" +
        '<div class="opcao-numeros">' +
        '<span><i class="bi bi-clock"></i> ' + duracao(r.totalMin) + "</span>" +
        '<span><i class="bi bi-cash-coin"></i> ' + reais(r.custo) + "</span>" +
        // soma dos trechos já arredondados, para bater com os quilômetros mostrados na linha do tempo
        '<span><i class="bi bi-car-front"></i> ' + (r.paradas.reduce(function (s, p) { return s + Math.round(p.km); }, 0) + Math.round(r.kmVolta)) + " km</span>" +
        '<span><i class="bi bi-house-door"></i> volta às ' + horaComDia(r.retorno, e.dataPasseio) + "</span>" +
        "</div></header>" +
        '<ol class="linha-tempo">' +
        '<li><span class="lt-hora">' + hora(e.saidaMin) + '</span><span class="lt-texto">Saída de ' + esc(e.partida.nome) + "</span></li>";
      r.paradas.forEach(function (p) {
        var diaChegada = infoDia(p.chegada, e.dataPasseio);
        var entradaAgendada = p.esperaMin ? ' <span class="small d-block text-secondary">Aguarda ' + duracao(p.esperaMin) + ' pela próxima entrada (' + hora(p.inicioVisita) + '); a vaga precisa ser reservada.</span>' : "";
        html += '<li class="lt-trecho"><span class="lt-hora"></span><span class="lt-texto"><i class="bi bi-car-front"></i> ' +
          duracao(p.minEstrada) + " de estrada · " + Math.round(p.km) + " km</span></li>" +
          (p.subida ? '<li class="lt-trecho"><span class="lt-hora"></span><span class="lt-texto"><i class="bi bi-person-walking"></i> ' +
            duracao(p.subida.minutos) + " de subida a pé ou de van · " + esc(p.subida.texto) +
            ' <a href="' + esc(p.subida.fonte.url) + '" target="_blank" rel="noopener">fonte oficial</a></span></li>' : "") +
          '<li class="lt-parada"><span class="lt-hora">' + hora(p.chegada) + '</span><span class="lt-texto"><a href="/destinos/' + p.destino.id + '/">' +
          esc(p.destino.nome) + "</a> <span class=\"text-secondary\">· " + duracao(p.destino.duracaoMin) + " no local</span>" +
          (p.funcionamento.estado === "nao_confirmado" ? ' <span class="badge text-bg-warning">horário não confirmado</span>' : "") +
          (p.funcionamento.estado === "livre" ? ' <span class="badge text-bg-success">acesso livre</span>' +
            (p.funcionamento.restricoes ? ' <span class="small d-block text-secondary">' + esc(p.funcionamento.restricoes) + "</span>" : "") : "") +
          (p.funcionamento.estado === "aberto" && p.funcionamento.restricoes ? ' <span class="small d-block text-secondary">' + esc(p.funcionamento.restricoes) + ' · <a href="' + esc(p.funcionamento.fonte.url) + '" target="_blank" rel="noopener">fonte oficial</a></span>' : "") +
          (p.funcionamento.estado === "nao_confirmado" ? ' <span class="small d-block text-secondary">Consulte a <a href="' + esc(p.destino.horario.fonte.url) + '" target="_blank" rel="noopener">fonte oficial</a> antes de viajar.</span>' : "") +
          entradaAgendada +
          (diaChegada ? ' <span class="lt-data">(' + esc(diaChegada) + ")</span>" : "") + "</span></li>" +
          '<li class="lt-trecho"><span class="lt-hora"></span><span class="lt-texto"><i class="bi bi-hourglass-split"></i> ' + MARGEM_MIN + " min de folga estimada</span></li>";
      });
      var diaRetorno = infoDia(r.retorno, e.dataPasseio);
      html += '<li class="lt-trecho"><span class="lt-hora"></span><span class="lt-texto"><i class="bi bi-car-front"></i> ' +
        duracao(r.minVolta) + " de estrada · " + Math.round(r.kmVolta) + " km</span></li>" +
        '<li><span class="lt-hora">' + hora(r.retorno) + '</span><span class="lt-texto">Chegada em ' + esc(e.partida.nome) +
        (diaRetorno ? ' <span class="lt-data">(' + esc(diaRetorno) + ")</span>" : "") + "</span></li></ol>" +
        '<div class="opcao-custos"><span>Combustível: ' + reais(r.combustivel) + "</span><span>Alimentação: " + reais(r.alimentacao) +
        "</span><span>Por pessoa: " + reais(r.custo / e.pessoas) + "</span></div>" +
        '<div class="d-flex flex-wrap gap-2 mt-3">' +
        '<button type="button" class="btn btn-sm btn-outline-success ver-mapa" data-indice="' + i + '"><i class="bi bi-map"></i> Ver no mapa</button>' +
        '<button type="button" class="btn btn-sm btn-outline-success compartilhar-roteiro" data-indice="' + i + '"><i class="bi bi-share"></i> Compartilhar</button>' +
        '<a class="btn btn-sm btn-destaque" target="_blank" rel="noopener" href="' + linkGoogleMaps(r, e) + '"><i class="bi bi-google"></i> Abrir no Google Maps</a>' +
        "</div></article>";
    });
    html += "</div>" + renderizarFora(res.fora);
    saidaResultado.innerHTML = html;
    desenharMapa(res.opcoes[0], e);

    saidaResultado.querySelectorAll(".ver-mapa").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = parseInt(b.dataset.indice, 10);
        saidaResultado.querySelectorAll(".opcao").forEach(function (o) { o.classList.toggle("ativa", o.dataset.indice === String(i)); });
        desenharMapa(opcoesAtuais[i], e);
        elMapa.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
    saidaResultado.querySelectorAll(".compartilhar-roteiro").forEach(function (b) {
      b.addEventListener("click", function () { compartilhar(opcoesAtuais[parseInt(b.dataset.indice, 10)], e, b); });
    });
  }

  function urlCompartilhamento(r, e) {
    var q = new URLSearchParams();
    q.set("roteiro", r.ordem.map(function (d) { return d.id; }).join(","));
    q.set("data", e.dataPasseio);
    q.set("partida", e.partida.id); q.set("saida", e.saida); q.set("horas", String(e.horas));
    q.set("orcamento", String(e.orcamento)); q.set("pessoas", String(e.pessoas));
    q.set("consumo", String(e.consumo)); q.set("litro", String(e.litro)); q.set("comida", String(e.comida));
    if (e.prefs.length) q.set("prefs", e.prefs.join(","));
    return location.origin + "/roteiro/?" + q.toString();
  }
  function compartilhar(r, e, botao) {
    var url = urlCompartilhamento(r, e);
    function concluido(texto) { botao.innerHTML = '<i class="bi bi-check2"></i> ' + texto; }
    function copiar() {
      if (!navigator.clipboard || !navigator.clipboard.writeText) { concluido("Copie o link abaixo"); return; }
      navigator.clipboard.writeText(url).then(function () { concluido("Link copiado"); }).catch(function () { concluido("Copie o link abaixo"); });
    }
    // Sempre deixa o link visível: a API de compartilhamento pode não estar disponível
    // ou não abrir uma folha nativa em navegadores incorporados.
    mostrarLink(url, botao);
    if (navigator.share) {
      navigator.share({ title: "Meu roteiro pela Rota Capixaba", url: url })
        .then(function () { concluido("Roteiro compartilhado"); })
        .catch(function (erro) { if (erro && erro.name !== "AbortError") copiar(); });
    } else { copiar(); }
  }
  function mostrarLink(url, botao) {
    var campo = botao.parentNode.querySelector(".link-compartilhamento");
    if (!campo) {
      campo = document.createElement("input");
      campo.type = "url"; campo.readOnly = true;
      campo.className = "form-control form-control-sm mt-2 link-compartilhamento";
      campo.setAttribute("aria-label", "Link para compartilhar o roteiro");
      botao.parentNode.appendChild(campo);
    }
    campo.value = url; campo.focus(); campo.select();
    return campo;
  }
  function restaurarCompartilhamento() {
    var ids = roteiroCompartilhado.split(",");
    var partidaId = parametros.get("partida");
    var partida = dados.partidas.find(function (p) { return p.id === partidaId; });
    var destinosSelecionados = ids.map(function (id) { return dados.destinos.find(function (d) { return d.id === id; }); });
    if (ids.length < 1 || ids.length > MAX_PARADAS || !partida || destinosSelecionados.some(function (d) { return !d; }) || new Set(ids).size !== ids.length) {
      erro.textContent = "Este link de roteiro está incompleto ou desatualizado. Monte um novo roteiro para compartilhar.";
      erro.hidden = false; return;
    }
    [["partida", "partida"], ["saida", "saida"], ["horas", "horas"], ["orcamento", "orcamento"], ["pessoas", "pessoas"], ["consumo", "consumo"], ["litro", "litro"], ["comida", "comida"], ["data", "data-passeio"]].forEach(function (par) {
      var valor = parametros.get(par[0]); if (valor !== null) document.getElementById(par[1]).value = valor;
    });
    document.getElementById("partida").value = partida.id;
    var prefs = (parametros.get("prefs") || "").split(",");
    form.querySelectorAll('input[name="pref"]').forEach(function (c) { c.checked = prefs.indexOf(c.value) !== -1; });
    var e = lerEntrada();
    if (e.problemas.length) {
      erro.textContent = "Os parâmetros neste link são inválidos. Ajuste os valores e monte outro roteiro.";
      erro.hidden = false; return;
    }
    var roteiro = simular(destinosSelecionados, e);
    if (e.problemas.length || roteiro.incompatibilidade || roteiro.totalMin > e.horas * 60 || roteiro.custo > e.orcamento) {
      erro.textContent = "Este roteiro não cabe mais nos parâmetros compartilhados. Ajuste os valores e monte outro roteiro.";
      erro.hidden = false; return;
    }
    renderizar({ opcoes: [roteiro], fora: [] }, e);
  }

  function renderizarFora(fora) {
    if (!fora.length) return "";
    return '<details class="fora mt-3"><summary>Por que alguns destinos ficaram de fora (' + fora.length + ")</summary><ul>" +
      fora.map(function (f) {
        return "<li><strong>" + esc(f.destino.nome) + ":</strong> " + esc(f.motivo) +
          (f.cabe ? ' <a href="/roteiro/?incluir=' + f.destino.id + '">Montar com ele</a>' : "") + "</li>";
      }).join("") + "</ul></details>";
  }

  function desenharMapa(r, e) {
    elMapa.hidden = false;
    // Botão sob o mapa: abre no Google Maps a rota que está sendo mostrada
    var acoes = document.getElementById("acoes-mapa");
    if (acoes) {
      acoes.hidden = false;
      document.getElementById("abrir-maps").href = linkGoogleMaps(r, e);
      document.getElementById("acoes-mapa-texto").textContent =
        "Opção " + (opcoesAtuais.indexOf(r) + 1) + ": " + r.ordem.map(function (d) { return d.nome; }).join(" → ");
    }
    if (!window.L) {
      elMapa.innerHTML = '<p class="alert alert-warning m-3">O roteiro foi montado, mas o mapa não carregou. Tente recarregar a página para ver o trajeto.</p>';
      return;
    }
    if (!mapa) mapa = RCMapa.criar(elMapa);
    if (camada) mapa.removeLayer(camada);
    camada = L.layerGroup().addTo(mapa);
    var pontos = [[e.partida.lat, e.partida.lon]];
    L.marker([e.partida.lat, e.partida.lon], { icon: RCMapa.icone('<i class="bi bi-house-door-fill"></i>', "pino-casa") })
      .bindPopup("Saída: " + esc(e.partida.nome)).addTo(camada);
    r.ordem.forEach(function (d, i) {
      pontos.push([d.lat, d.lon]);
      L.marker([d.lat, d.lon], { icon: RCMapa.icone(String(i + 1)) }).bindPopup("<strong>" + (i + 1) + ". " + esc(d.nome) + "</strong>").addTo(camada);
    });
    pontos.push([e.partida.lat, e.partida.lon]);
    // Linha provisória (tracejada) enquanto o traçado pelas estradas é carregado
    var provisoria = L.polyline(pontos, { color: "#0e6b62", weight: 3, opacity: 0.5, dashArray: "6 8" }).addTo(camada);
    setTimeout(function () { mapa.invalidateSize(); mapa.fitBounds(L.latLngBounds(pontos).pad(0.2)); }, 50);

    var camadaDesteRoteiro = camada;
    tracadoEstrada(pontos).then(function (linha) {
      // Ignora se o visitante já trocou de roteiro ou se o serviço não respondeu
      if (camada !== camadaDesteRoteiro || !linha) return;
      camada.removeLayer(provisoria);
      L.polyline(linha, { color: "#ffffff", weight: 8, opacity: 0.9 }).addTo(camada);
      L.polyline(linha, { color: "#0e6b62", weight: 5, opacity: 0.95 }).addTo(camada);
      mapa.fitBounds(L.latLngBounds(linha).pad(0.12));
    });
  }

  // Traçado real pelas estradas (OpenStreetMap + roteador OSRM do serviço público da FOSSGIS).
  // Uma consulta por roteiro exibido, guardada em memória para não repetir.
  // Se falhar, o mapa continua com a linha tracejada.
  var cacheTracados = {};
  function tracadoEstrada(pontos) {
    var coords = pontos.map(function (p) { return p[1].toFixed(5) + "," + p[0].toFixed(5); }).join(";");
    if (cacheTracados[coords]) return Promise.resolve(cacheTracados[coords]);
    var url = "https://routing.openstreetmap.de/routed-car/route/v1/driving/" + coords + "?overview=full&geometries=geojson";
    return fetch(url)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || j.code !== "Ok" || !j.routes || !j.routes[0]) return null;
        var linha = j.routes[0].geometry.coordinates.map(function (c) { return [c[1], c[0]]; });
        cacheTracados[coords] = linha;
        return linha;
      })
      .catch(function () { return null; });
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!dados) return;
    var e = lerEntrada();
    if (e.problemas.length) {
      erro.innerHTML = e.problemas.map(esc).join("<br>");
      erro.hidden = false;
      return;
    }
    erro.hidden = true;
    renderizar(montar(e), e);
    if (window.innerWidth < 992) saidaResultado.scrollIntoView({ behavior: "smooth", block: "start" });
  });
})();
