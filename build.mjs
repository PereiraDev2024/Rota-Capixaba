// Gera o site estático em dist/ a partir de src/.
// Uso: node build.mjs   (só precisa do Node.js, sem dependências)
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync, copyFileSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = dirname(fileURLToPath(import.meta.url));
const SRC = join(RAIZ, "src");
const DIST = join(RAIZ, "dist");
const cfg = JSON.parse(readFileSync(join(RAIZ, "site.config.json"), "utf8"));
const dominio = cfg.dominio.replace(/\/$/, "");
const layout = readFileSync(join(SRC, "layout.html"), "utf8");
const modeloDestino = readFileSync(join(SRC, "destino.html"), "utf8");
const destinos = JSON.parse(readFileSync(join(SRC, "dados", "destinos.json"), "utf8"));
const partidas = JSON.parse(readFileSync(join(SRC, "dados", "partidas.json"), "utf8"));
const rotas = JSON.parse(readFileSync(join(SRC, "dados", "rotas.json"), "utf8"));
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
    .replaceAll("{{D_LAT}}", String(d.lat))
    .replaceAll("{{D_LON}}", String(d.lon));
  paginas.push({
    tipo: "destino", titulo: d.titulo, descricao: d.descricao, caminho: `/destinos/${d.id}/`,
    migalhas: [["Destinos", "/destinos/"]], anuncio: true, scripts: ["leaflet", "destino"], destino: d,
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

const temAnuncio = Boolean(cfg.adsenseClient && cfg.adsenseSlotConteudo);
const blocoAnuncio = temAnuncio
  ? `<aside class="anuncio my-4" aria-label="Publicidade">
      <span class="anuncio-rotulo">Publicidade</span>
      <ins class="adsbygoogle" style="display:block" data-ad-client="${esc(cfg.adsenseClient)}" data-ad-slot="${esc(cfg.adsenseSlotConteudo)}" data-ad-format="auto" data-full-width-responsive="true"></ins>
      <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
    </aside>`
  : "";
const adsenseHead = cfg.adsenseClient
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
  roteiro: { corpo: `  <script src="/assets/roteiro.js"></script>` },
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
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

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
  const extras = (p.scripts || []).map((s) => SCRIPTS[s]);
  const html = layout
    .replaceAll("{{TITULO_COMPLETO}}", esc(p.tipo === "inicio" ? p.titulo : `${p.titulo} | ${cfg.nomeSite}`))
    .replaceAll("{{TITULO}}", esc(p.titulo))
    .replaceAll("{{DESCRICAO}}", esc(p.descricao))
    .replaceAll("{{URL}}", esc(url))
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
  const destino = p.caminho === "/" ? join(DIST, "index.html") : join(DIST, ...p.caminho.split("/").filter(Boolean), "index.html");
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, html);
}

// arquivos estáticos (CSS, JS, ícone, página 404)
for (const arq of arquivos(join(SRC, "estaticos"))) {
  const destino = join(DIST, relative(join(SRC, "estaticos"), arq));
  mkdirSync(dirname(destino), { recursive: true });
  copyFileSync(arq, destino);
}

// dados usados pelo mapa e pelo montador de roteiro
const dadosPublicos = {
  tipos: TIPOS,
  partidas,
  rotas,
  destinos: destinos.map((d) => ({
    id: d.id, nome: d.nome, municipio: d.municipio, regiao: d.regiao, tipos: d.tipos,
    lat: d.lat, lon: d.lon, duracaoMin: d.duracaoMin, resumo: d.resumo, foto: miniatura(d.foto.url), fotoGrande: d.foto.url,
  })),
};
writeFileSync(join(DIST, "assets", "dados.json"), JSON.stringify(dadosPublicos));

// sitemap.xml, robots.txt e ads.txt
const urls = paginas.map((p) => `  <url><loc>${dominio}${p.caminho}</loc><lastmod>${p.atualizado || cfg.atualizadoEm}</lastmod></url>`).join("\n");
writeFileSync(join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
writeFileSync(join(DIST, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${dominio}/sitemap.xml\n`);
if (cfg.adsenseClient) {
  const pub = cfg.adsenseClient.replace(/^ca-/, "");
  writeFileSync(join(DIST, "ads.txt"), `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`);
}

console.log(`Site gerado em dist/: ${paginas.length} páginas (${destinos.length} destinos, ${guias.length} guias).`);
console.log(cfg.adsenseClient ? "AdSense: configurado." : "AdSense: ainda não configurado (preencha adsenseClient em site.config.json).");
