// Servidor local simples para ver o site gerado em dist/.
// Uso: node servir.mjs   e abra http://localhost:8080
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIST = join(dirname(fileURLToPath(import.meta.url)), "dist");
const PORTA = Number(process.env.PORT) || 8080;
const TIPOS = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
};

createServer(async (req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let arquivo = normalize(join(DIST, caminho));
  if (!arquivo.startsWith(DIST)) { res.writeHead(403).end(); return; }
  try {
    if ((await stat(arquivo)).isDirectory()) arquivo = join(arquivo, "index.html");
    const dados = await readFile(arquivo);
    res.writeHead(200, { "Content-Type": TIPOS[extname(arquivo)] || "application/octet-stream" }).end(dados);
  } catch {
    const pagina404 = await readFile(join(DIST, "404.html")).catch(() => "Página não encontrada");
    res.writeHead(404, { "Content-Type": TIPOS[".html"] }).end(pagina404);
  }
}).listen(PORTA, () => console.log(`Site em http://localhost:${PORTA}`));
