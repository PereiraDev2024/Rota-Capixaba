// Busca distâncias e tempos de carro pelas estradas reais (OpenStreetMap, roteador OSRM)
// entre todas as cidades de saída e todos os destinos, e salva em src/dados/rotas.json.
// Uso: node atualizar-rotas.mjs   (rode de novo só quando adicionar destinos ou cidades)
//
// Faz UMA consulta ao serviço público da FOSSGIS (routing.openstreetmap.de), que pede uso moderado.
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = dirname(fileURLToPath(import.meta.url));
const ler = (n) => JSON.parse(readFileSync(join(RAIZ, "src", "dados", n), "utf8"));
const partidas = ler("partidas.json").map((p) => ({ chave: "p:" + p.id, lat: p.lat, lon: p.lon }));
const destinos = ler("destinos.json").map((d) => ({ chave: "d:" + d.id, lat: d.lat, lon: d.lon }));
const pontos = [...partidas, ...destinos];

const coords = pontos.map((p) => `${p.lon},${p.lat}`).join(";");
const url = `https://routing.openstreetmap.de/routed-car/table/v1/driving/${coords}?annotations=duration,distance`;
const resposta = await fetch(url, { headers: { "User-Agent": "rota-capixaba-mvp/0.1 (script de build)" } });
if (!resposta.ok) throw new Error(`O roteador respondeu ${resposta.status}`);
const dados = await resposta.json();
if (dados.code !== "Ok") throw new Error(`O roteador respondeu ${dados.code}: ${dados.message || ""}`);

const km = dados.distances.map((linha) => linha.map((m) => (m == null ? null : Math.round(m / 100) / 10)));
const min = dados.durations.map((linha) => linha.map((s) => (s == null ? null : Math.ceil(s / 60))));

const saida = {
  fonte: "OpenStreetMap, calculado com OSRM (routing.openstreetmap.de). Tempos de carro sem trânsito.",
  consultadoEm: new Date().toISOString().slice(0, 10),
  pontos: pontos.map((p) => p.chave),
  km,
  min,
};
writeFileSync(join(RAIZ, "src", "dados", "rotas.json"), JSON.stringify(saida, null, 0) + "\n");

const i = (c) => saida.pontos.indexOf(c);
console.log(`Rotas salvas: ${pontos.length} pontos (${partidas.length} cidades, ${destinos.length} destinos).`);
console.log(`Exemplo: Vitória → Praia da Costa: ${km[i("p:vitoria")][i("d:praia-da-costa")]} km, ${min[i("p:vitoria")][i("d:praia-da-costa")]} min`);
console.log(`Exemplo: Vitória → Pedra Azul: ${km[i("p:vitoria")][i("d:pedra-azul")]} km, ${min[i("p:vitoria")][i("d:pedra-azul")]} min`);
const vazios = km.flat().filter((v) => v == null).length;
if (vazios) console.log(`Atenção: ${vazios} trechos sem rota encontrada; o site usará uma estimativa para eles.`);
