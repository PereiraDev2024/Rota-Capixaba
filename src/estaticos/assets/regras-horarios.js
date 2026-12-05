(function (root) {
  function pascoa(ano) {
    var a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
    var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    var mes = Math.floor((h + l - 7 * m + 114) / 31), dia = (h + l - 7 * m + 114) % 31 + 1;
    return new Date(ano, mes - 1, dia, 12);
  }
  function isoLocal(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function feriadoNacionalOuEstadual(data) {
    var d = new Date(data + "T12:00:00"), ano = d.getFullYear(), md = data.slice(5), p = pascoa(ano);
    var fixos = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"];
    var offsets = [-2, 60, 8]; // Paixão de Cristo, Corpus Christi e Nossa Senhora da Penha (ES)
    return fixos.indexOf(md) !== -1 || offsets.some(function (n) { var x = new Date(p); x.setDate(x.getDate() + n); return isoLocal(x) === data; });
  }
  function horarioNoDia(destino, data) {
    var h = destino && destino.horario;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data || "")) return { estado: "nao_confirmado", motivo: "Data inválida para verificar o funcionamento." };
    var dataObj = new Date(data + "T12:00:00");
    if (Number.isNaN(dataObj.getTime()) || isoLocal(dataObj) !== data) return { estado: "nao_confirmado", motivo: "Data inválida para verificar o funcionamento." };
    if (!h) return { estado: "nao_confirmado", motivo: "Horário de funcionamento não confirmado; consulte a fonte oficial antes de viajar." };
    if ((h.fechamentos || []).indexOf(data) !== -1) return { estado: "fechado", motivo: "Fechado nesta data específica." };
    var excecao = h.excecoes && h.excecoes[data];
    if (excecao && excecao.fechado) return { estado: "fechado", motivo: excecao.motivo || "Fechado nesta data." };
    if (excecao && excecao.faixas) return { estado: "aberto", faixas: excecao.faixas, entradas: excecao.entradas || h.entradas, temporada: null,
      limiteAcessoMin: excecao.limiteAcessoMin ?? h.limiteAcessoMin, restricoes: excecao.restricoes || h.restricoes || "", fonte: excecao.fonte || h.fonte };
    // Espaço público sem horário de funcionamento (por exemplo, praias)
    if (h.situacao === "acesso_livre") return { estado: "livre", restricoes: h.restricoes || "", fonte: h.fonte };
    var feriadoMunicipal = (h.feriadosLocais || []).some(function (f) { return f.mesDia === data.slice(5); });
    if (feriadoNacionalOuEstadual(data) || feriadoMunicipal) {
      if (h.feriados) return { estado: "aberto", faixas: h.feriados, entradas: h.entradas, limiteAcessoMin: h.limiteAcessoMin, restricoes: h.restricoes || "", fonte: h.fonte };
      return { estado: "nao_confirmado", motivo: "Funcionamento neste feriado não confirmado; consulte a fonte oficial.", fonte: h.fonte };
    }
    var sazonal = (h.temporadas || []).find(function (s) { return data >= s.inicio && data <= s.fim; });
    var temporadaFaixas = sazonal && sazonal.dias && sazonal.dias[String(new Date(data + "T12:00:00").getDay())];
    if (temporadaFaixas && temporadaFaixas.length) return { estado: "aberto", faixas: temporadaFaixas, temporada: sazonal,
      entradas: sazonal.entradas || h.entradas, limiteAcessoMin: sazonal.limiteAcessoMin ?? h.limiteAcessoMin,
      restricoes: sazonal.restricoes || h.restricoes || "", fonte: sazonal.fonte || h.fonte };
    if (h.situacao !== "confirmada") return { estado: "nao_confirmado", motivo: "Horário de funcionamento não confirmado; consulte a fonte oficial antes de viajar.", fonte: h.fonte };
    var dia = String(dataObj.getDay());
    var faixas = excecao && excecao.faixas || (sazonal && sazonal.dias && sazonal.dias[dia]) || h.dias[dia] || [];
    if (!faixas.length) return { estado: "fechado", motivo: (excecao && excecao.motivo) || "Fechado neste dia da semana, segundo a grade confirmada." };
    return { estado: "aberto", faixas: faixas, entradas: h.entradas, temporada: sazonal || null, fonte: h.fonte,
      limiteAcessoMin: (excecao && excecao.limiteAcessoMin) ?? (sazonal && sazonal.limiteAcessoMin) ?? h.limiteAcessoMin,
      restricoes: sazonal && sazonal.restricoes || h.restricoes || "" };
  }
  function avaliarVisita(destino, chegada, duracao, dataBase) {
    var data = new Date(dataBase + "T12:00:00");
    data.setDate(data.getDate() + Math.floor(chegada / 1440));
    var iso = isoLocal(data);
    var info = horarioNoDia(destino, iso);
    if (info.estado !== "aberto") return Object.assign(info, { data: iso });
    var inicio = ((chegada % 1440) + 1440) % 1440, inicioVisita = chegada;
    if (info.entradas && info.entradas.length) {
      var proximaEntrada = info.entradas.find(function (min) { return min >= inicio; });
      if (proximaEntrada == null) return Object.assign(info, { data: iso, chegada: inicio, compativel: false,
        motivo: "A chegada prevista ocorre depois do último horário de entrada agendada." });
      inicioVisita = Math.floor(chegada / 1440) * 1440 + proximaEntrada;
    }
    var horaInicio = ((inicioVisita % 1440) + 1440) % 1440, fim = horaInicio + duracao;
    var limiteAcesso = info.limiteAcessoMin;
    var cabe = (limiteAcesso == null || horaInicio <= limiteAcesso) && info.faixas.some(function (f) { return horaInicio >= f[0] && fim <= f[1]; });
    return Object.assign(info, { data: iso, chegada: inicio, inicioVisitaMin: inicioVisita, esperaMin: inicioVisita - chegada,
      saida: fim, compativel: cabe,
      motivo: cabe ? "" : (limiteAcesso != null && horaInicio > limiteAcesso ? "A chegada prevista ultrapassa o horário limite de acesso." : "O período estimado da visita não cabe no horário de funcionamento.") });
  }
  // Quando o carro particular não pode subir até o local no horário de chegada (ex.: Convento da Penha
  // no verão), devolve o tempo extra de subida a pé ou de van. Sem restrição, devolve null.
  function subidaSemCarro(destino, chegada, dataBase) {
    var h = destino && destino.horario;
    if (!h || !/^\d{4}-\d{2}-\d{2}$/.test(dataBase || "")) return null;
    var data = new Date(dataBase + "T12:00:00");
    data.setDate(data.getDate() + Math.floor(chegada / 1440));
    var iso = isoLocal(data), dia = String(data.getDay());
    var s = (h.temporadas || []).find(function (t) { return iso >= t.inicio && iso <= t.fim && t.subidaSemCarro; });
    var regra = s ? s.subidaSemCarro : h.subidaSemCarro;
    if (!regra) return null;
    var limite = regra.carroAteMin && regra.carroAteMin[dia];
    var hora = ((chegada % 1440) + 1440) % 1440;
    if (limite != null && hora <= limite) return null;
    return { minutos: regra.minutos, texto: regra.texto, fonte: (s && s.fonte) || h.fonte };
  }
  var api = { horarioNoDia: horarioNoDia, avaliarVisita: avaliarVisita, feriadoNacionalOuEstadual: feriadoNacionalOuEstadual, subidaSemCarro: subidaSemCarro };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RCHorarios = api;
})(typeof window !== "undefined" ? window : globalThis);
