# Rota Capixaba

Plataforma estática para descobrir destinos no Espírito Santo e planejar passeios de um dia. O projeto usa HTML, CSS e JavaScript no navegador e um gerador em Node.js; não exige banco de dados, conta de usuário ou dependências para o build.

## Funcionalidades

- **Destinos** (`/destinos/`): catálogo com busca sem diferença entre maiúsculas e acentos, filtros combináveis por região e tipo, e links para páginas detalhadas.
- **Mapa** (`/mapa/`): marcadores e lista sincronizados, filtro por região e busca por destino, município ou tipo. A lista continua disponível junto ao mapa.
- **Favoritos** (`/favoritos/`): salvos localmente no navegador. Não são sincronizados entre dispositivos.
- **Montador de roteiros** (`/roteiro/`): compara combinações de até três paradas dentro do tempo, orçamento e horários de funcionamento confirmados para a data selecionada. Mostra alertas para horários não confirmados, motivos de exclusão, horários estimados, custos, mapa, link compartilhável e abertura no Google Maps.
- **Data do passeio**: acompanha o link compartilhado. A linha do tempo indica quando uma estimativa ultrapassa a meia-noite e exibe a folga estimada de 15 minutos entre as visitas e o deslocamento seguinte.
- **Páginas de destino e guias**: conteúdo HTML indexável, fotos com créditos, fonte para conferir regras e links para locais próximos.
- **Páginas institucionais**: Sobre, Contato, Privacidade e Créditos das fotos.

O catálogo contém 11 destinos e dois guias editoriais. Eles são mantidos em arquivos locais; não há integração automática com serviços turísticos para atualizar horários, preços ou condições de acesso.

## Limites importantes do montador

- Horários são referências conferidas em fontes oficiais e podem mudar. O montador aplica grades semanais, fechamentos por data, exceções e temporadas cadastradas; só recomenda visita quando todo o tempo estimado cabe numa faixa confirmada. Locais sem horário confiável permanecem possíveis no roteiro, com aviso para conferência.
- Feriados reconhecidos pelo calendário recebem somente os horários especiais cadastrados; sem uma regra expressa, o funcionamento fica como não confirmado. O calendário municipal não é completo: registre feriados locais conhecidos em `feriadosLocais` e consulte a fonte oficial.
- Para destinos com entradas agendadas, o montador espera pelo próximo horário publicado e inclui a espera na duração do roteiro. Ele não verifica nem reserva vagas; o visitante precisa conferir disponibilidade e agendar na fonte oficial.
- Os tempos e as distâncias são uma referência de carro pelas estradas do OpenStreetMap, calculada pelo OSRM sem trânsito. Podem mudar por obras, trânsito, clima e condições da via.
- O traçado no mapa segue as estradas: ao exibir um roteiro, o site consulta o serviço público OSRM (routing.openstreetmap.de). Se o serviço não responder, aparece uma linha tracejada ligando os pontos. O botão Google Maps abre a rota para navegação.
- Convento da Penha: no período de verão cadastrado, quando o carro particular não pode subir, o roteiro soma uma subida a pé ou de van (tempo estimado).
- O cálculo de custo considera combustível e alimentação conforme os valores editáveis do formulário. Entradas, pedágios, estacionamento, manutenção e outros gastos não estão incluídos.
- O tempo sugerido em cada destino e a folga entre paradas são estimativas, não uma garantia de duração.

## Como executar

Requer Node.js. Não é necessário instalar pacotes.

```bash
node build.mjs
node servir.mjs
```

Abra `http://localhost:8080`. Para usar outra porta, defina a variável `PORT` antes de iniciar `servir.mjs`. O servidor local entrega os arquivos já gerados em `dist/`; rode o build novamente depois de alterar os arquivos de origem.

Execute `node --test` para validar as regras automatizadas do montador. `node --check src/estaticos/assets/roteiro.js` verifica a sintaxe do script do montador.

## Estrutura

```text
site.config.json                 domínio, e-mail e configuração do AdSense
build.mjs                        valida os dados e gera dist/
atualizar-rotas.mjs              recalcula a matriz de estradas via serviço OSRM público
servir.mjs                       servidor local para conferir dist/
src/dados/destinos.json          destinos, coordenadas, textos, fontes e créditos das fotos
src/dados/horarios.json          horários, exceções, restrições e fontes de funcionamento
src/dados/partidas.json          cidades de saída do montador
src/dados/rotas.json             distâncias e tempos entre pontos
src/layout.html                  estrutura comum, navegação e metadados
src/destino.html                 modelo das páginas de destino
src/paginas/                     páginas editoriais e institucionais
src/estaticos/assets/             CSS e JavaScript do site
```

## Manter o catálogo

1. Edite `src/dados/destinos.json` seguindo o formato dos demais itens. Use identificadores únicos em minúsculas e hífens, coordenadas verificadas, tipos conhecidos e uma fonte confiável.
2. Para cada destino, revise texto, dicas e dados de foto. Inclua página de origem, autor, licença e link da licença. Mantenha um registro em `horarios.json` para cada destino; só use `confirmada` com fonte pública identificável e data de conferência.
3. Ao adicionar ou remover destinos ou cidades de saída, execute `node atualizar-rotas.mjs` quando houver conexão com o serviço público de roteamento. Em seguida, rode `node build.mjs`.
4. Confira as páginas em `dist/` localmente antes de publicar.

O build valida campos obrigatórios, IDs repetidos, coordenadas, créditos, metadados das páginas, configurações e registros de horários. Quando faltar uma ligação na matriz rodoviária, o navegador usa uma estimativa por distância em linha reta; essa estimativa não deve ser tratada como navegação.

## SEO, desempenho e acessibilidade

- O build gera páginas HTML estáticas, endereços legíveis, canônicos, `sitemap.xml`, `robots.txt` e dados estruturados schema.org.
- A busca do catálogo ignora acentos. Os controles de filtro têm estado acessível por `aria-pressed`; resultados usam regiões de anúncio para leitores de tela.
- As imagens dos cartões são carregadas sob demanda. Bibliotecas visuais e fontes vêm de CDNs externos; mapas precisam de conexão para carregar os tiles do OpenStreetMap.
- Antes de publicar alterações visuais, confira navegação por teclado e telas estreitas, especialmente o mapa e o formulário de roteiro.

## Google AdSense

O `site.config.json` atual já contém um ID `adsenseClient`; confirme no painel do AdSense que ele pertence à conta responsável antes de publicar. `adsenseSlotConteudo` está vazio, então o projeto não gera blocos manuais. Com um cliente válido, o build inclui o script de identificação e gera `ads.txt`; anúncios automáticos podem depender das configurações feitas na conta Google.

Antes de solicitar revisão, configure um domínio que você controla e um e-mail de contato, publique conteúdo original suficiente, confira a política de privacidade e valide no próprio AdSense a propriedade do site e o estado de `ads.txt`. A configuração atual ainda usa o domínio `rota-capixaba.pages.dev` e não tem e-mail de contato.

O aviso simples de armazenamento local do site não é um gerenciador de consentimento para publicidade. Se o site servir anúncios personalizados a visitantes do Espaço Econômico Europeu, Reino Unido ou Suíça, o Google exige uma CMP certificada e integrada ao TCF para esse uso. Consulte os requisitos atuais do [Google AdSense](https://support.google.com/adsense/answer/13554116?hl=pt-BR) e avalie o alcance geográfico e as configurações de anúncios antes de habilitar campanhas.

## Publicar no Cloudflare Pages

1. Envie o projeto para um repositório Git.
2. Conecte o repositório ao Cloudflare Pages.
3. Configure o comando de build como `node build.mjs` e a pasta de saída como `dist`.
4. Se usar domínio próprio, atualize `dominio` em `site.config.json` para que canônicos, sitemap e links usem o endereço publicado.

## Próximos passos recomendados

- Acrescentar destinos e guias com revisão editorial e fontes oficiais, sem publicar conteúdo raso apenas para aumentar o catálogo.
- Rever periodicamente `src/dados/horarios.json`, em especial as restrições operacionais e exceções de feriados, que podem mudar sem aviso.
- Completar e revisar periodicamente os calendários municipais de feriados e as exceções sazonais com fontes oficiais.
- Revisar domínio, e-mail de contato, titularidade do ID do AdSense e necessidade de gestão de consentimento conforme a origem dos visitantes.
- Considerar servir localmente imagens e recursos estáveis, mantendo licenças e créditos, para reduzir dependência de serviços externos.
