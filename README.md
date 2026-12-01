# Rota Capixaba (MVP)

Site de turismo do Espírito Santo com montador de roteiros de um dia, mapa interativo, busca e filtros, preparado para SEO e Google AdSense. É um site estático: não tem banco de dados, login nem servidor, por isso é rápido e pode ser hospedado de graça.

## O que o site tem

- **Favoritos** (`/favoritos/`): destinos salvos localmente neste navegador.
- **Compartilhamento**: cada roteiro tem uma URL que restaura as paradas e os parâmetros usados.

- **Monte seu roteiro** (`/roteiro/`): o visitante informa de onde sai, a hora, o tempo disponível, o orçamento, o número de pessoas e o que gosta. O site monta até 3 roteiros que cabem no dia, com a ordem das paradas, os horários, o custo estimado (combustível e alimentação), o trajeto no mapa e um botão para abrir a rota no Google Maps. Também explica por que alguns destinos ficaram de fora.
- **Destinos** (`/destinos/`): cartões com foto, busca por nome e filtros por região e tipo de passeio.
- **Página de cada destino**: foto grande, texto, dicas, onde conferir as regras, mapa e destinos próximos.
- **Mapa** (`/mapa/`): todos os destinos no mapa, com filtro por região e lista lateral.
- **Guias**, **Sobre**, **Contato**, **Privacidade** e **Créditos das fotos**.

## Como rodar no computador

Precisa apenas do [Node.js](https://nodejs.org/). Não há dependências para instalar.

```bash
node build.mjs      # gera o site em dist/
node servir.mjs     # abre em http://localhost:8080
```

Depois de alterar qualquer arquivo em `src/`, rode `node build.mjs` de novo.

## Estrutura

```
site.config.json              domínio, e-mail de contato e AdSense
build.mjs                     gera o site em dist/
servir.mjs                    servidor local para testar
src/dados/destinos.json       os destinos (texto, coordenadas, foto, tipos)
src/dados/partidas.json       cidades de saída do montador de roteiro
src/layout.html               cabeçalho, menu, rodapé e metatags de SEO
src/destino.html              modelo da página de cada destino
src/paginas/                  início, listas, mapa, roteiro, guias e páginas institucionais
src/estaticos/assets/         CSS e JavaScript (filtros, mapa, montador de roteiro)
```

## Como adicionar um destino

Acrescente um item em `src/dados/destinos.json`, copiando um existente. Os campos principais:

- `id`: vira o endereço (`/destinos/<id>/`); use letras minúsculas e hífens.
- `regiao`: uma de `Grande Vitória`, `Litoral sul`, `Montanhas`, `Sul`, `Litoral norte`.
- `tipos`: entre `natureza`, `praia`, `historia`, `mirante`, `cidade`, `trilha`, `montanha`, `gastronomia`, `cachoeira`, `cultura`.
- `lat` e `lon`: coordenadas do local.
- `duracaoMin`: tempo sugerido no local, em minutos (usado pelo montador).
- `paragrafos` e `dicas`: o texto da página.
- `foto`: endereço da imagem, página de origem, autor e licença.

Rode `node build.mjs`. O destino aparece sozinho na lista, nos filtros, no mapa, no montador e no `sitemap.xml`.

Escreva textos próprios e use fotos com licença que permita o uso (as atuais são do Wikimedia Commons, com crédito na página e em `/creditos/`). Horários e preços mudam; prefira indicar a fonte oficial.

## Como o montador calcula

Tudo roda no navegador, com regras simples e explicadas na página:

- distâncias e tempos de carro vêm de `src/dados/rotas.json`, calculado pelas estradas reais do OpenStreetMap (roteador OSRM), sem trânsito;
- o tempo em cada lugar é o `duracaoMin` de cada destino, uma sugestão;
- 15 minutos de folga depois de cada visita;
- custo = combustível (distância total ÷ consumo × preço do litro) + alimentação por pessoa;
- entradas, pedágios e estacionamento não entram na conta, e o site avisa isso.

Quando um destino fica de fora, o site mostra a conta completa (ida + tempo no local + folga + volta, ou combustível + alimentação).

**Ao adicionar destinos ou cidades de saída**, rode `node atualizar-rotas.mjs` para recalcular a tabela de estradas (uma única consulta ao serviço público do OpenStreetMap) e depois `node build.mjs`. Se algum trecho faltar, o montador usa uma estimativa pela distância em linha reta.

## O que já está pronto para SEO

- Título e descrição próprios em cada página, endereços amigáveis e link canônico.
- `sitemap.xml` e `robots.txt` gerados automaticamente.
- Dados estruturados (schema.org): `TouristAttraction` com coordenadas, `Article` e trilha de navegação.
- Metatags para redes sociais (Open Graph) com a foto do destino.
- Páginas em HTML pronto (o conteúdo não depende de JavaScript para aparecer), responsivas e leves.

## Publicar de graça (Cloudflare Pages)

1. Crie um repositório no GitHub e envie esta pasta.
2. No [Cloudflare](https://dash.cloudflare.com/), vá em **Workers & Pages → Create → Pages → Connect to Git** e escolha o repositório.
3. Configure **Build command:** `node build.mjs` e **Build output directory:** `dist`.
4. O site fica em um endereço como `https://rota-capixaba.pages.dev`. Ajuste `dominio` em `site.config.json` para o endereço real e publique de novo.

O site fica sempre no ar; não "dorme" como servidores gratuitos.

## Ativar o Google AdSense

1. **Domínio próprio:** o AdSense trabalha com o domínio que você controla. Registre um domínio, conecte em **Custom domains** no Cloudflare Pages e atualize `dominio`.
2. **Conteúdo:** publique mais destinos e guias com texto original antes de pedir a análise.
3. **E-mail de contato:** preencha `emailContato` em `site.config.json`.
4. **Conta:** crie a conta no [AdSense](https://adsense.google.com/) (responsável com 18 anos ou mais) e adicione o site.
5. **Verificação:** copie o ID do editor (`ca-pub-...`) para `adsenseClient`. Isso inclui o script e a metatag de verificação e gera o `ads.txt`; deixe `adsenseSlotConteudo` vazio enquanto não for instalar um bloco.
6. Rode `node build.mjs` e publique para conectar o site à conta e solicitar a revisão. Só preencha `adsenseSlotConteudo` quando houver um bloco definido.
7. Peça a análise no AdSense. Pode levar de dias a semanas, e a aprovação não é garantida.

Os blocos manuais configurados por `adsenseSlotConteudo` aparecem só nas páginas de conteúdo (destinos e guias), nunca no montador, no mapa ou nas páginas institucionais. O script de identificação é incluído em todas as páginas; anúncios automáticos, se ativados na conta AdSense, dependem das configurações dessa conta.

## Pendências

- Escrever mais destinos e guias (meta: 15 a 20 páginas de conteúdo antes de pedir o AdSense).
- Revisar os textos e conferir as informações nas fontes oficiais.
- Preencher o e-mail de contato e o domínio.
- As fotos são carregadas direto do Wikimedia Commons; para produção, vale baixá-las e servir do próprio site, mantendo os créditos.
