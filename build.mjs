// Gera o site estático em dist/ a partir de src/.
// Uso: node build.mjs   (só precisa do Node.js, sem dependências)
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync, copyFileSync, existsSync, renameSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = dirname(fileURLToPath(import.meta.url));
const SRC = join(RAIZ, "src");
const DIST = join(RAIZ, "dist");
const STAGING = join(RAIZ, ".dist-staging");
const BACKUP = join(RAIZ, ".dist-backup");
const cfg = JSON.parse(readFileSync(join(RAIZ, "site.config.json"), "utf8"));
const dominio = cfg.dominio.replace(/\/$/, "");
const layout = readFileSync(join(SRC, "layout.html"), "utf8");
const modeloDestino = readFileSync(join(SRC, "destino.html"), "utf8");
const destinos = JSON.parse(readFileSync(join(SRC, "dados", "destinos.json"), "utf8"));
const horarios = JSON.parse(readFileSync(join(SRC, "dados", "horarios.json"), "utf8"));
const recomendacoes = JSON.parse(readFileSync(join(SRC, "dados", "recomendacoes.json"), "utf8"));
const partidas = JSON.parse(readFileSync(join(SRC, "dados", "partidas.json"), "utf8"));
const rotas = JSON.parse(readFileSync(join(SRC, "dados", "rotas.json"), "utf8"));
const errosValidacao = [];
const exigir = (ok, mensagem) => { if (!ok) errosValidacao.push(mensagem); };
exigir(typeof cfg.nomeSite === "string" && cfg.nomeSite.trim(), "site.config.json: nomeSite obrigatÃ³rio.");
try { exigir(new URL(cfg.dominio).protocol === "https:", "site.config.json: dominio deve ser HTTPS."); }
catch { exigir(false, "site.config.json: dominio invÃ¡lido."); }
exigir(!cfg.emailContato || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cfg.emailContato), "site.config.json: emailContato invÃ¡lido.");
exigir(!cfg.adsenseClient || /^ca-pub-\d{16}$/.test(cfg.adsenseClient), "site.config.json: adsenseClient deve usar ca-pub- seguido de 16 dÃ­gitos.");
exigir(!cfg.adsenseSlotConteudo || /^\d+$/.test(cfg.adsenseSlotConteudo), "site.config.json: adsenseSlotConteudo deve conter apenas dÃ­gitos.");
exigir(!cfg.adsenseSlotConteudo || Boolean(cfg.adsenseClient), "site.config.json: adsenseClient é obrigatório quando adsenseSlotConteudo está preenchido.");
exigir(/^\d{4}-\d{2}-\d{2}$/.test(cfg.atualizadoEm || "") && !Number.isNaN(Date.parse(cfg.atualizadoEm)), "site.config.json: atualizadoEm deve ser uma data YYYY-MM-DD vÃ¡lida.");
exigir(Array.isArray(destinos) && destinos.length > 0, "destinos.json: esperado ao menos um destino.");
exigir(Array.isArray(partidas) && partidas.length > 0, "partidas.json: esperado ao menos uma cidade de saÃ­da.");
const idsDestino = new Set();
for (const d of destinos) {
  exigir(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.id || ""), `Destino com id invÃ¡lido: ${d.id || "(vazio)"}.`);
  exigir(!idsDestino.has(d.id), `Id de destino duplicado: ${d.id}.`); idsDestino.add(d.id);
  exigir(d.nome && d.municipio && d.regiao && Array.isArray(d.tipos) && d.tipos.length, `Destino ${d.id}: campos bÃ¡sicos incompletos.`);
  exigir(Number.isFinite(d.lat) && d.lat >= -90 && d.lat <= 90 && Number.isFinite(d.lon) && d.lon >= -180 && d.lon <= 180, `Destino ${d.id}: coordenadas invÃ¡lidas.`);
  exigir(Number.isFinite(d.duracaoMin) && d.duracaoMin > 0, `Destino ${d.id}: duracaoMin invÃ¡lida.`);
  exigir(d.foto && /^https:\/\//.test(d.foto.url || "") && d.foto.pagina && d.foto.autor && d.foto.licenca && d.foto.licencaUrl, `Destino ${d.id}: dados de foto/crÃ©dito incompletos.`);
  exigir(d.fonte && d.fonte.nome && Array.isArray(d.paragrafos) && d.paragrafos.length && Array.isArray(d.dicas), `Destino ${d.id}: fonte, parÃ¡grafos ou dicas incompletos.`);
}
exigir(Array.isArray(recomendacoes), "recomendacoes.json: esperado uma lista.");
const idsRecomendacao = new Set();
for (const r of recomendacoes) {
  exigir(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id || "") && !idsRecomendacao.has(r.id), `Recomendação com id inválido ou duplicado: ${r.id || "(vazio)"}.`);
  idsRecomendacao.add(r.id);
  exigir(r.destinoId && idsDestino.has(r.destinoId) && r.categoria && r.plataforma && r.nome && r.descricao && r.imagem?.src && r.imagem?.alt && r.fonte?.url && /^https:\/\//.test(r.fonte.url), `Recomendação ${r.id}: campos obrigatórios/fonte inválidos.`);
  exigir(r.modo === "demonstracao" && r.urlComercial === "", `Recomendação ${r.id}: demonstração não pode conter URL comercial.`);
}
const idsPartida = new Set();
for (const p of partidas) {
  exigir(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id || "") && !idsPartida.has(p.id), `Cidade de saÃ­da com id invÃ¡lido ou duplicado: ${p.id || "(vazio)"}.`);
  idsPartida.add(p.id);
  exigir(Number.isFinite(p.lat) && Number.isFinite(p.lon), `Cidade de saÃ­da ${p.id}: coordenadas invÃ¡lidas.`);
}
exigir(Array.isArray(rotas.pontos) && Array.isArray(rotas.km) && Array.isArray(rotas.min) && rotas.km.length === rotas.pontos.length && rotas.min.length === rotas.pontos.length, "rotas.json: matrizes incompatÃ­veis.");
if (Array.isArray(rotas.pontos)) rotas.pontos.forEach((_, i) => {
  exigir(Array.isArray(rotas.km[i]) && rotas.km[i].length === rotas.pontos.length, `rotas.json: linha km ${i} invÃ¡lida.`);
  exigir(Array.isArray(rotas.min[i]) && rotas.min[i].length === rotas.pontos.length, `rotas.json: linha min ${i} invÃ¡lida.`);
});
if (errosValidacao.length) throw new Error("Falha na validaÃ§Ã£o de entrada:\n- " + errosValidacao.join("\n- "));
const kmEstrada = (chaveA, chaveB) => {
  const a = rotas.pontos.indexOf(chaveA), b = rotas.pontos.indexOf(chaveB);
  return a >= 0 && b >= 0 ? rotas.km[a][b] : null;
};

export const TIPOS = {
  natureza: "Natureza", praia: "Praia", historia: "História", mirante: "Mirante", cidade: "Cidade",
  trilha: "Trilha", montanha: "Montanha", gastronomia: "Gastronomia", cachoeira: "Cachoeira", cultura: "Cultura",
};
const REGIOES = ["Grande Vitória", "Litoral sul", "Montanhas", "Sul", "Litoral norte"];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dataBR = (iso) => { const [a, m, d] = iso.split("-"); return `${d}/${m}/${a}`; };
const miniatura = (url) => url.replace("/1280px-", "/500px-");
const horas = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? " " + (min % 60) + " min" : ""}` : `${min} min`);

function arquivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? arquivos(p) : [p];
  });
}

// ---------- páginas escritas à mão ----------
const paginas = arquivos(join(SRC, "paginas"))
  .filter((p) => p.endsWith(".html"))
  .map((arquivo) => {
    const bruto = readFileSync(arquivo, "utf8");
    const m = bruto.match(/^<!--meta\s*([\s\S]*?)-->\s*/);
    if (!m) throw new Error(`Página sem bloco <!--meta --> : ${arquivo}`);
    const meta = JSON.parse(m[1]);
    const rel = relative(join(SRC, "paginas"), arquivo).split(sep).join("/");
    const caminho = rel === "index.html" ? "/" : "/" + rel.replace(/index\.html$/, "").replace(/\.html$/, "/");
    return { ...meta, caminho, corpo: bruto.slice(m[0].length) };
  });
const caminhos = new Set();
for (const p of paginas) {
  exigir(Boolean(p.titulo && p.descricao), `PÃ¡gina ${p.caminho}: tÃ­tulo e descriÃ§Ã£o obrigatÃ³rios.`);
  exigir(!p.publicado || (/^\d{4}-\d{2}-\d{2}$/.test(p.publicado) && !Number.isNaN(Date.parse(p.publicado))), `PÃ¡gina ${p.caminho}: data publicado invÃ¡lida.`);
  exigir(!p.atualizado || (/^\d{4}-\d{2}-\d{2}$/.test(p.atualizado) && !Number.isNaN(Date.parse(p.atualizado))), `PÃ¡gina ${p.caminho}: data atualizado invÃ¡lida.`);
  exigir(!caminhos.has(p.caminho), `Caminho duplicado: ${p.caminho}.`); caminhos.add(p.caminho);
  exigir((p.scripts || []).every((s) => ["leaflet", "destino", "filtros", "mapa", "roteiro", "horarios"].includes(s)), `PÃ¡gina ${p.caminho}: script desconhecido.`);
}
for (const d of destinos) {
  const caminho = `/destinos/${d.id}/`;
  exigir(!caminhos.has(caminho), `Caminho de destino duplicado: ${caminho}.`);
  caminhos.add(caminho);
  exigir(Boolean(horarios[d.id]) && ["confirmada", "nao_confirmada", "acesso_livre"].includes(horarios[d.id].situacao), `Horários ausentes ou inválidos para ${d.id}.`);
}
exigir(Object.keys(horarios).length === destinos.length, "horarios.json deve ter um registro para cada destino.");
for (const [id, h] of Object.entries(horarios)) {
  const faixasValidas = (lista) => Array.isArray(lista) && lista.every((f) => Array.isArray(f) && f.length === 2 && Number.isInteger(f[0]) && Number.isInteger(f[1]) && f[0] >= 0 && f[1] <= 1440 && f[0] < f[1]);
  exigir(Boolean(h.fonte?.url && /^https:\/\//.test(h.fonte.url) && h.fonte.nome), `Horários de ${id}: fonte HTTPS identificável obrigatória.`);
  exigir(/^\d{4}-\d{2}-\d{2}$/.test(h.verificadoEm || "") && !Number.isNaN(Date.parse(h.verificadoEm)), `Horários de ${id}: verificadoEm inválido.`);
  exigir(Object.entries(h.dias || {}).every(([dia, faixas]) => /^[0-6]$/.test(dia) && faixasValidas(faixas)), `Horários de ${id}: grade semanal inválida.`);
  exigir((h.entradas === undefined || (Array.isArray(h.entradas) && h.entradas.length > 0 && h.entradas.every((n, i, a) => Number.isInteger(n) && n >= 0 && n < 1440 && (!i || n > a[i - 1])))), `Horários de ${id}: horários de entrada inválidos.`);
  exigir((h.feriados === undefined || faixasValidas(h.feriados)) && (h.fechamentos || []).every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)), `Horários de ${id}: feriados ou fechamentos inválidos.`);
  exigir((h.feriadosLocais || []).every((f) => /^\d{2}-\d{2}$/.test(f.mesDia) && f.fonte?.url && f.verificadoEm), `Horários de ${id}: feriado municipal sem fonte ou formato válido.`);
  exigir(Object.entries(h.excecoes || {}).every(([data, ex]) => /^\d{4}-\d{2}-\d{2}$/.test(data) && (ex.fechado === true || (faixasValidas(ex.faixas) && ex.faixas.length > 0)) && (ex.entradas === undefined || (Array.isArray(ex.entradas) && ex.entradas.every((n, i, a) => Number.isInteger(n) && n >= 0 && n < 1440 && (!i || n > a[i - 1]))))), `Horários de ${id}: exceção de data inválida.`);
  exigir((h.temporadas || []).every((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.inicio) && /^\d{4}-\d{2}-\d{2}$/.test(s.fim) && Object.entries(s.dias || {}).every(([dia, faixas]) => /^[0-6]$/.test(dia) && faixasValidas(faixas)) && (s.entradas === undefined || (Array.isArray(s.entradas) && s.entradas.every((n, i, a) => Number.isInteger(n) && n >= 0 && n < 1440 && (!i || n > a[i - 1]))))), `Horários de ${id}: temporada inválida.`);
}
if (errosValidacao.length) throw new Error("Falha na validaÃ§Ã£o de pÃ¡ginas:\n- " + errosValidacao.join("\n- "));

// ---------- páginas de destino geradas a partir dos dados ----------
for (const d of destinos) {
  const tags = d.tipos.map((t) => `<span class="etiqueta">${esc(TIPOS[t])}</span>`).join(" ");
  const fonte = d.fonte.url
    ? `<a href="${esc(d.fonte.url)}" rel="noopener">${esc(d.fonte.nome)}</a>`
    : esc(d.fonte.nome);
  const vizinhos = destinos
    .filter((o) => o.id !== d.id)
    .map((o) => ({ o, km: kmEstrada("d:" + d.id, "d:" + o.id) ?? distanciaKm(d, o) * 1.3 }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 3)
    .map(({ o, km }) => `<li><a href="/destinos/${o.id}/">${esc(o.nome)}</a> <span class="text-secondary small">· ${Math.round(km)} km de carro</span></li>`)
    .join("");
  const corpo = modeloDestino
    .replaceAll("{{D_NOME}}", esc(d.nome))
    .replaceAll("{{D_ID}}", esc(d.id))
    .replaceAll("{{D_MUNICIPIO}}", esc(d.municipio))
    .replaceAll("{{D_REGIAO}}", esc(d.regiao))
    .replaceAll("{{D_RESUMO}}", esc(d.resumo))
    .replaceAll("{{D_FOTO}}", esc(d.foto.url))
    .replaceAll("{{D_CREDITO}}", `Foto: <a href="${esc(d.foto.pagina)}" rel="noopener">${esc(d.foto.autor)}</a>, <a href="${esc(d.foto.licencaUrl)}" rel="noopener">${esc(d.foto.licenca)}</a>, via Wikimedia Commons`)
    .replaceAll("{{D_PARAGRAFO1}}", esc(d.paragrafos[0]))
    .replaceAll("{{D_PARAGRAFO2}}", esc(d.paragrafos[1] || ""))
    .replaceAll("{{D_DICAS}}", d.dicas.map((t) => `<li>${esc(t)}</li>`).join(""))
    .replaceAll("{{D_TAGS}}", tags)
    .replaceAll("{{D_DURACAO}}", horas(d.duracaoMin))
    .replaceAll("{{D_FONTE}}", fonte)
    .replaceAll("{{D_VIZINHOS}}", vizinhos)
    .replaceAll("{{RECOMENDACAO_EXPERIENCIA}}", recomendacoes.filter((r) => r.destinoId === d.id).map((r) => {
      const fatos = r.informacoes.map((f) => `<li>${esc(f)}</li>`).join("");
      return `<section class="recomendacao-experiencia" aria-labelledby="recomendacao-${esc(r.id)}"><div class="recomendacao-imagem"><img src="${esc(r.imagem.src)}" alt="${esc(r.imagem.alt)}" width="720" height="420" loading="lazy"></div><div class="recomendacao-conteudo"><span class="rotulo-demonstracao">Demonstração acadêmica · sem parceria comercial</span><h2 id="recomendacao-${esc(r.id)}">${esc(r.nome)}</h2><p class="mb-2">${esc(r.descricao)}</p><p class="small text-secondary mb-2">Exemplo de plataforma: <strong>${esc(r.plataforma)}</strong> · ${esc(r.categoria)}</p><ul class="recomendacao-fatos">${fatos}</ul><p class="small text-secondary">Dados consultados na <a href="${esc(r.fonte.url)}" rel="noopener noreferrer">página pública da experiência</a>. Disponibilidade e detalhes podem mudar.</p><button class="btn btn-destaque" type="button" data-demo-afiliado="${esc(r.id)}">Simular indicação</button></div><dialog class="modal-demonstracao" aria-labelledby="dialog-titulo-${esc(r.id)}"><div class="modal-demonstracao-cabecalho"><h2 id="dialog-titulo-${esc(r.id)}">Demonstração de afiliados</h2><button type="button" class="btn-fechar-demo" data-fechar-demo aria-label="Fechar mensagem">×</button></div><p>Esta é uma demonstração do modelo de afiliados do Rota Capixaba.</p><p>Em uma versão comercial, você seria direcionado à plataforma responsável pela experiência através de um link de afiliado. Caso uma reserva qualificada fosse realizada, o Rota Capixaba poderia receber uma comissão.</p><p class="mb-0">Nesta versão acadêmica, nenhuma reserva, venda ou comissão é realizada.</p></dialog></section>`;
    }).join(""))
    .replaceAll("{{D_HORARIO}}", (() => {
      const h = horarios[d.id], dias = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
      const formatarFaixas = (faixas) => faixas.map(([a, b]) => `${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}–${String(Math.floor(b / 60)).padStart(2, "0")}:${String(b % 60).padStart(2, "0")}`).join(" e ");
      const linhas = Object.entries(h.dias).map(([dia, faixas]) => `${dias[Number(dia)]}: ${formatarFaixas(faixas)}`).join("; ");
      const temporada = (h.temporadas || []).map((s) => {
        const grade = Object.entries(s.dias || {}).map(([dia, faixas]) => `${dias[Number(dia)]}: ${formatarFaixas(faixas)}`).join("; ");
        const inicioBR = s.inicio.split("-").reverse().join("/"), fimBR = s.fim.split("-").reverse().join("/");
        return `<p><strong>Horário especial (${esc(inicioBR)} a ${esc(fimBR)}):</strong> ${esc(grade)}.</p><p class="small text-secondary mb-1">${esc(s.restricoes || "")}</p><p class="small mb-2">Fonte: <a href="${esc(s.fonte.url)}" rel="noopener">${esc(s.fonte.nome)}</a> · conferido em ${esc(s.verificadoEm)}</p>`;
      }).join("");
      const fonte = `<p class="small mb-0">Fonte do horário regular: <a href="${esc(h.fonte.url)}" rel="noopener">${esc(h.fonte.nome)}</a> · conferido em ${esc(h.verificadoEm)}</p>`;
      const feriadosLocais = (h.feriadosLocais || []).map((f) => `<p class="small mb-1">Feriado municipal (${esc(f.mesDia.split("-").reverse().join("/"))}): ${esc(f.nome)}. <a href="${esc(f.fonte.url)}" rel="noopener">Calendário oficial</a> · conferido em ${esc(f.verificadoEm)}</p>`).join("");
      return `<p>${h.situacao === "confirmada" ? `Horário regular: ${esc(linhas)}` : h.situacao === "acesso_livre" ? "Acesso livre: espaço público, sem horário de funcionamento." : "Horário não confirmado."}</p>${temporada}<p class="small text-secondary mb-1">${esc(h.restricoes || "")}</p>${feriadosLocais}${fonte}`;
    })())
    .replaceAll("{{D_LAT}}", String(d.lat))
    .replaceAll("{{D_LON}}", String(d.lon));
  paginas.push({
    tipo: "destino", titulo: d.titulo, descricao: d.descricao, caminho: `/destinos/${d.id}/`,
    migalhas: [["Destinos", "/destinos/"]], anuncio: true, scripts: ["leaflet", "destino", "horarios", ...(recomendacoes.some((r) => r.destinoId === d.id) ? ["demonstracao-afiliados"] : [])], destino: d,
    imagem: d.foto.url, corpo,
  });
}

function distanciaKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const guias = paginas.filter((p) => p.tipo === "guia").sort((a, b) => b.publicado.localeCompare(a.publicado));

// ---------- blocos gerados ----------
function cartaoDestino(d) {
  const tags = d.tipos.slice(0, 3).map((t) => `<span class="etiqueta">${esc(TIPOS[t])}</span>`).join("");
  return `
      <div class="col-sm-6 col-lg-4 item-destino" data-nome="${esc((d.nome + " " + d.municipio).toLowerCase())}" data-regiao="${esc(d.regiao)}" data-tipos="${esc(d.tipos.join(" "))}">
        <a class="cartao-foto h-100" href="/destinos/${d.id}/">
          <span class="cartao-foto-img"><img src="${esc(miniatura(d.foto.url))}" data-full="${esc(d.foto.url)}" onerror="this.onerror=null;this.src=this.dataset.full" alt="${esc(d.nome)}" loading="lazy" width="500" height="333"></span>
          <span class="cartao-foto-corpo">
            <span class="cartao-rotulo"><i class="bi bi-geo-alt" aria-hidden="true"></i> ${esc(d.municipio)} · ${esc(d.regiao)}</span>
            <span class="cartao-titulo">${esc(d.nome)}</span>
            <span class="cartao-texto">${esc(d.resumo)}</span>
            <span class="d-flex flex-wrap gap-1 mt-auto pt-2">${tags}</span>
          </span>
        </a>
        <button type="button" class="botao-favorito" data-favorito-id="${esc(d.id)}" aria-label="Adicionar ${esc(d.nome)} aos favoritos" aria-pressed="false"><i class="bi bi-heart" aria-hidden="true"></i></button>
      </div>`;
}
const cartoesTodos = `<div class="row g-4" id="grade-destinos">${destinos.map(cartaoDestino).join("")}\n    </div>`;
const destaques = ["convento-da-penha", "pedra-azul", "paulo-cesar-vinha", "itaunas", "santa-teresa", "cachoeira-da-fumaca"]
  .map((id) => destinos.find((d) => d.id === id)).filter(Boolean);
const cartoesDestaque = `<div class="row g-4">${destaques.map(cartaoDestino).join("")}\n    </div>`;
const listaGuias = `<div class="row g-4">${guias.map((g) => `
      <div class="col-md-6">
        <a class="cartao h-100" href="${g.caminho}">
          <span class="cartao-icone"><i class="bi ${g.icone || "bi-journal-text"}" aria-hidden="true"></i></span>
          <span class="cartao-rotulo">Guia</span>
          <span class="cartao-titulo">${esc(g.titulo)}</span>
          <span class="cartao-texto">${esc(g.resumo)}</span>
        </a>
      </div>`).join("")}\n    </div>`;
const filtroRegioes = REGIOES.map((r) => `<button type="button" class="chip" data-regiao="${esc(r)}">${esc(r)}</button>`).join("");
const filtroTipos = Object.entries(TIPOS).map(([k, v]) => `<button type="button" class="chip" data-tipo="${k}">${esc(v)}</button>`).join("");
const opcoesPartida = partidas.map((p) => `<option value="${p.id}">${esc(p.nome)}</option>`).join("");
const opcoesTipo = Object.entries(TIPOS).map(([k, v]) => `
            <input type="checkbox" class="btn-check" id="pref-${k}" value="${k}" name="pref" autocomplete="off">
            <label class="btn btn-sm btn-outline-success rounded-pill" for="pref-${k}">${esc(v)}</label>`).join("");
const creditos = `<ul class="list-unstyled creditos">${destinos.map((d) => `
        <li><strong>${esc(d.nome)}:</strong> <a href="${esc(d.foto.pagina)}" rel="noopener">${esc(d.foto.autor)}</a>, licença <a href="${esc(d.foto.licencaUrl)}" rel="noopener">${esc(d.foto.licenca)}</a>, via Wikimedia Commons.</li>`).join("")}
      </ul>`;

const temContaAdsense = /^ca-pub-\d{16}$/.test(cfg.adsenseClient || "");
const temBlocoAnuncio = temContaAdsense && /^\d+$/.test(cfg.adsenseSlotConteudo || "");
const blocoAnuncio = temBlocoAnuncio
  ? `<aside class="anuncio my-4" aria-label="Publicidade">
      <span class="anuncio-rotulo">Publicidade</span>
      <ins class="adsbygoogle" style="display:block" data-ad-client="${esc(cfg.adsenseClient)}" data-ad-slot="${esc(cfg.adsenseSlotConteudo)}" data-ad-format="auto" data-full-width-responsive="true"></ins>
      <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
    </aside>`
  : "";
const adsenseHead = temContaAdsense
  ? `  <meta name="google-adsense-account" content="${esc(cfg.adsenseClient)}">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(cfg.adsenseClient)}" crossorigin="anonymous"></script>`
  : "";
const contato = cfg.emailContato
  ? `<a href="mailto:${esc(cfg.emailContato)}">${esc(cfg.emailContato)}</a>`
  : "<strong>(o e-mail de contato ainda não foi configurado)</strong>";

const SCRIPTS = {
  leaflet: {
    head: `  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">`,
    corpo: `  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>\n  <script src="/assets/mapa-base.js"></script>`,
  },
  destino: { corpo: `  <script src="/assets/destino.js"></script>` },
  filtros: { corpo: `  <script src="/assets/filtros.js"></script>` },
  mapa: { corpo: `  <script src="/assets/mapa.js"></script>` },
  horarios: { corpo: `  <script src="/assets/regras-horarios.js"></script>` },
  roteiro: { corpo: `  <script src="/assets/roteiro.js"></script>` },
  "demonstracao-afiliados": { corpo: `  <script src="/assets/demonstracao-afiliados.js"></script>` },
};

function migalhas(p) {
  if (!p.migalhas) return "";
  const itens = [["Início", "/"], ...p.migalhas, [p.titulo, null]];
  const lis = itens.map(([nome, url]) => url
    ? `<li class="breadcrumb-item"><a href="${url}">${esc(nome)}</a></li>`
    : `<li class="breadcrumb-item active" aria-current="page">${esc(nome)}</li>`).join("");
  return `<nav aria-label="Você está em" class="migalhas"><div class="container"><ol class="breadcrumb small mb-0 py-2">${lis}</ol></div></nav>`;
}

function jsonld(p, url) {
  const grafo = [];
  if (p.tipo === "inicio") {
    grafo.push({ "@type": "WebSite", name: cfg.nomeSite, url: dominio + "/", inLanguage: "pt-BR" });
  } else if (p.tipo === "destino") {
    const d = p.destino;
    grafo.push({
      "@type": "TouristAttraction", name: d.nome, description: d.descricao, url, image: d.foto.url,
      geo: { "@type": "GeoCoordinates", latitude: d.lat, longitude: d.lon },
      address: { "@type": "PostalAddress", addressLocality: d.municipio, addressRegion: "ES", addressCountry: "BR" },
    });
  } else if (p.tipo === "guia") {
    grafo.push({
      "@type": "Article", headline: p.titulo, description: p.descricao, url, inLanguage: "pt-BR",
      datePublished: p.publicado, dateModified: p.atualizado || p.publicado,
      author: { "@type": "Organization", name: cfg.nomeSite },
      publisher: { "@type": "Organization", name: cfg.nomeSite },
    });
  } else {
    grafo.push({ "@type": "WebPage", name: p.titulo, description: p.descricao, url, inLanguage: "pt-BR" });
  }
  if (p.migalhas) {
    const itens = [["Início", "/"], ...p.migalhas, [p.titulo, p.caminho]];
    grafo.push({
      "@type": "BreadcrumbList",
      itemListElement: itens.map(([nome, u], i) => ({ "@type": "ListItem", position: i + 1, name: nome, item: dominio + u })),
    });
  }
  return JSON.stringify({ "@context": "https://schema.org", "@graph": grafo }).replace(/</g, "\\u003c");
}

// ---------- monta dist/ ----------
if (!existsSync(DIST) && existsSync(BACKUP)) renameSync(BACKUP, DIST);
if (existsSync(DIST) && existsSync(BACKUP)) rmSync(BACKUP, { recursive: true, force: true });
rmSync(STAGING, { recursive: true, force: true });
mkdirSync(STAGING, { recursive: true });

for (const p of paginas) {
  const url = dominio + p.caminho;
  let corpo = p.corpo
    .replaceAll("{{CARTOES_DESTINOS}}", cartoesTodos)
    .replaceAll("{{CARTOES_DESTAQUE}}", cartoesDestaque)
    .replaceAll("{{LISTA_GUIAS}}", listaGuias)
    .replaceAll("{{FILTRO_REGIOES}}", filtroRegioes)
    .replaceAll("{{FILTRO_TIPOS}}", filtroTipos)
    .replaceAll("{{OPCOES_PARTIDA}}", opcoesPartida)
    .replaceAll("{{OPCOES_TIPO}}", opcoesTipo)
    .replaceAll("{{CREDITOS}}", creditos)
    .replaceAll("{{TOTAL_DESTINOS}}", String(destinos.length))
    .replaceAll("{{ANUNCIO}}", p.anuncio ? blocoAnuncio : "")
    .replaceAll("{{CONTATO}}", contato)
    .replaceAll("{{ATUALIZADO}}", dataBR(p.atualizado || cfg.atualizadoEm));
  corpo = migalhas(p) + "\n" + corpo;
  const extras = (p.scripts || []).map((s) => {
    if (!SCRIPTS[s]) throw new Error(`Script desconhecido "${s}" em ${p.caminho}.`);
    return SCRIPTS[s];
  });
  const html = layout
    .replaceAll("{{TITULO_COMPLETO}}", esc(p.tipo === "inicio" ? p.titulo : `${p.titulo} | ${cfg.nomeSite}`))
    .replaceAll("{{TITULO}}", esc(p.titulo))
    .replaceAll("{{DESCRICAO}}", esc(p.descricao))
    .replaceAll("{{URL}}", esc(url))
    .replaceAll("{{ROBOTS}}", p.noindex ? "noindex, follow" : "index, follow")
    .replaceAll("{{IMAGEM}}", esc(p.imagem || destinos[0].foto.url))
    .replaceAll("{{OG_TIPO}}", p.tipo === "guia" ? "article" : "website")
    .replaceAll("{{ADSENSE_HEAD}}", adsenseHead)
    .replaceAll("{{EXTRA_HEAD}}", extras.map((s) => s.head || "").filter(Boolean).join("\n"))
    .replaceAll("{{EXTRA_SCRIPTS}}", extras.map((s) => s.corpo || "").filter(Boolean).join("\n"))
    .replaceAll("{{JSONLD}}", jsonld(p, url))
    .replaceAll("{{CONTEUDO}}", corpo)
    .replaceAll("{{NOME_SITE}}", esc(cfg.nomeSite))
    .replaceAll("{{ANO}}", cfg.atualizadoEm.slice(0, 4));
  const sobra = html.match(/\{\{[A-Z_0-9]+\}\}/);
  if (sobra) throw new Error(`Marcador não substituído em ${p.caminho}: ${sobra[0]}`);
  const destino = p.caminho === "/" ? join(STAGING, "index.html") : join(STAGING, ...p.caminho.split("/").filter(Boolean), "index.html");
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, html);
}

// arquivos estáticos (CSS, JS, ícone, página 404)
for (const arq of arquivos(join(SRC, "estaticos"))) {
  const destino = join(STAGING, relative(join(SRC, "estaticos"), arq));
  mkdirSync(dirname(destino), { recursive: true });
  if (arq.endsWith(`${sep}404.html`)) {
    writeFileSync(destino, readFileSync(arq, "utf8").replace("{{ADSENSE_HEAD}}", adsenseHead));
  } else {
    copyFileSync(arq, destino);
  }
}

// dados usados pelo mapa e pelo montador de roteiro
const dadosPublicos = {
  tipos: TIPOS,
  partidas,
  rotas,
  destinos: destinos.map((d) => ({
    id: d.id, nome: d.nome, municipio: d.municipio, regiao: d.regiao, tipos: d.tipos,
    lat: d.lat, lon: d.lon, duracaoMin: d.duracaoMin, resumo: d.resumo, foto: miniatura(d.foto.url), fotoGrande: d.foto.url, horario: horarios[d.id],
  })),
};
writeFileSync(join(STAGING, "assets", "dados.json"), JSON.stringify(dadosPublicos));

// sitemap.xml, robots.txt e ads.txt
const urls = paginas.filter((p) => !p.noindex).map((p) => `  <url><loc>${dominio}${p.caminho}</loc>${p.atualizado || p.publicado || cfg.atualizadoEm ? `<lastmod>${p.atualizado || p.publicado || cfg.atualizadoEm}</lastmod>` : ""}${p.imagem ? `<image:image><image:loc>${esc(p.imagem)}</image:loc></image:image>` : ""}</url>`).join("\n");
writeFileSync(join(STAGING, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>\n`);
writeFileSync(join(STAGING, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${dominio}/sitemap.xml\n`);
if (temContaAdsense) {
  const pub = cfg.adsenseClient.replace(/^ca-/, "");
  writeFileSync(join(STAGING, "ads.txt"), `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`);
}
else { rmSync(join(STAGING, "ads.txt"), { force: true }); }

if (existsSync(DIST)) renameSync(DIST, BACKUP);
try { renameSync(STAGING, DIST); }
catch (erro) {
  if (existsSync(BACKUP) && !existsSync(DIST)) renameSync(BACKUP, DIST);
  throw erro;
}
if (existsSync(BACKUP)) rmSync(BACKUP, { recursive: true, force: true });

console.log(`Site gerado em dist/: ${paginas.length} páginas (${destinos.length} destinos, ${guias.length} guias).`);
console.log(temContaAdsense ? "AdSense: conta configurada." : "AdSense: ainda não configurado (preencha adsenseClient em site.config.json).");
console.log(temBlocoAnuncio ? "Blocos de anúncio: configurados." : "Blocos de anúncio: ainda não configurados.");
