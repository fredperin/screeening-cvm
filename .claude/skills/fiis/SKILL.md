---
name: fiis
description: Seção Fundos imobiliários (FIIs de tijolo) do Bloomberg de Pobre — manutenção do código (pipeline/fiis.py e as telas de FIIs) e análise dos fundos com os dados já coletados. Usar no chat de FIIs, quando o usuário digitar /fiis ou pedir para alterar, aprofundar ou analisar a seção de fundos imobiliários.
---

# Seção FIIs (fundos imobiliários de tijolo)

Leia também `CLAUDE.md` (regras gerais) e `secoes/fiis/plano-fiis.md` (plano, fontes testadas, andamento).

## Arquivos da seção
- **Pipeline:** `pipeline/fiis.py` (etapa `fiis` em `pipeline/rodar.py`; monitor `checar_fiis` em `pipeline/monitor.py`).
- **Site:** funções `paginaFiis`, `visaoFiis`, `comparativoFii`, `planilhaoFiis`, `paginaFii`, `ABAS_FII`, `FILTROS_DOC_FII`
  (em `site/assets/fiis.js` depois da divisão do site; antes, em `site/assets/app.js`). Textos do ⓘ: chaves `fii_*` em `site/assets/explicativos.js`.
- **Dados gerados:** `site/dados/fiis.json` (visão geral e planilhão), `site/dados/fiis/{TICKER}.json` (página do fundo),
  `site/downloads/fiis.xlsx` e `site/downloads/fiis/{TICKER}.xlsx`.
- **Cache:** `data/pipeline/fiis/` (ZIPs da CVM, `cotahist/` com os FIIs de cada pregão, `documentos/` por CNPJ, `avisos_rendimentos/` por id).
- **Rotas:** `#/on/fiis/visao`, `#/on/fiis/planilhao`, `#/on/fii/{TICKER}`.

## Fontes e particularidades
- **CVM, informe mensal** (`inf_mensal_fii_{ano}.zip`: geral, complemento, ativo_passivo) e **trimestral** (`inf_trimestral_fii_{ano}.zip`:
  imovel, imovel_renda_acabado_inquilino, geral). Ficar com a última `Versao`; campos do cadastro podem vir vazios no mês mais recente
  (usar o último preenchido); mandato vem do trimestral. ZIP baixado só quando a CVM republica (Last-Modified/tamanho).
- **B3, COTAHIST diário** (`COTAHIST_D{ddmmaaaa}.ZIP`): ticker pelo ISIN do informe da CVM, último fechamento oficial e liquidez
  (volume dos últimos 21 pregões ÷ 21). Cada dia é baixado uma vez e guardado só com os FIIs (CODBDI 12, mercado 010).
- **Fundos.NET:** lista de documentos (JSON com `X-Requested-With: XMLHttpRequest`; 300 na primeira carga, depois 40 por dia) e avisos
  estruturados "Rendimentos e Amortizações" em XML (`downloadDocumento?id=`; data-com, valor, pagamento por ticker; lidos uma vez; até 700
  por execução). Avisos inativos/cancelados ficam de fora.
- **Yahoo (não oficial):** só cotação semanal dos gráficos e rendimentos anteriores ao primeiro aviso lido (data-com estimada = dia útil
  antes da data ex).

## Regras e decisões já tomadas
- Universo de tijolo: cota na bolsa + informe mensal nos últimos 150 dias + imóveis físicos (`Direitos_Bens_Imoveis`) ≥ 50% do ativo +
  imóvel pronto para renda no trimestral + negócio na B3 no último mês (≈125 fundos em nov/2026). Papel, FoF e SPEs ficam de fora.
- Cálculos: P/VP = preço ÷ valor patrimonial da cota do último informe; DY 12m = rendimentos com data-com nos 12 meses do calendário até
  o mês da cotação ÷ preço; vacância física = Σ(área × vacância) ÷ área; inadimplência ponderada pela receita do imóvel.
- `checar_fundo`: avisos de vacância que parece taxa de ocupação (HSML11 e outros), percentuais > 100%, receita > 100%, salto de PL
  sem mudança de cotas. Número fica igual à fonte, com aviso; vacância marcada sai das medianas.
- Segmento = o da CVM ("Multicategoria" é grande). Filtro do planilhão é por administrador (a CVM não traz a gestora).
- Comparativo por segmento na Visão geral (▲/▼ contra a média, sem juízo de melhor/pior).
- Resumos de relatórios gerenciais por IA: adiados para depois da publicação do site (lembrete 14).
- **Conhecimento por setor (decidido em 2026-11-28):** cada setor tem abordagem própria (logística, lajes, shoppings, renda urbana etc.).
  As análises de fundos alimentam o conhecimento desta skill, sempre por setor: a abordagem do setor fica em `.claude/skills/fiis/setores/{setor}.md`
  (o que olhar, métricas próprias, faixas de referência aprendidas) e as análises em `secoes/fiis/analises/{setor}/{TICKER}-AAAA-MM-DD.md`.
  O setor de análise pode diferir do segmento da CVM (ex.: HGLG11 é "Multicategoria" na CVM e logística na análise). Primeiro fundo: HGLG11.
  O site lê `secoes/fiis/setores.json` (atribuição ticker → setor, correspondência segmento CVM → setor, "o que olhar" e análises
  registradas de cada setor): ao concluir uma análise, atualizar o `.md` do setor e esse JSON.
- **Página do fundo (estrutura decidida em 2026-11-28, sem cartões):** seções nesta ordem: Informações, Resumo (4 blocos, decididos em 2026-11-29),
  Acompanhamento (só fundos em `acompanhados` de `secoes/fiis/setores.json`; leitura mensal com IA de relatórios gerenciais, fatos relevantes,
  comunicados e assembleias; visões trimestral, semestral e anual acumulando 3, 6 e 12 meses), Histórico (acontecimentos em ordem cronológica,
  com seletor de período), Indicadores (financeiros e operacionais, com a mediana do setor), Carteira (imóveis, vacância, locatários, vencimentos,
  reajustes), Demonstrativos (DRE, BP e DFC do Fundos.NET, 4 anos + UDM, seletor de período; alavancagem) e Documentos (só ativos, do mais recente,
  filtro por tipo). Estrutura montada; as seções serão preenchidas uma a uma.
- **Seção Informações (campos escolhidos em 2026-11-28):** Identificação (nome, ticker, CNPJ, ISIN, início, prazo, exercício social, público-alvo),
  Classificação (segmento CVM, setor de análise, tipo de gestão), Prestadores (administrador e CNPJ; gestor e auditor do **informe anual de FII
  da CVM** — `inf_anual_fii_{ano}.zip`, arquivo `complemento`, último entregue; cobre 125 de 126 fundos), Taxas (administração e custódia em %
  do PL no mês, do informe mensal; taxa de performance pela palavra "performance/desempenho" na `Politica_Remuneracao` do informe anual, cujo
  texto também é mostrado), Cotas e cotistas (cotas, cotistas, PL, VP da cota, ativo, valor de mercado, liquidez e negócios por pregão),
  Política (objetivo e política de investimento: a preencher com IA sobre o regulamento; última alteração do regulamento pelo Fundos.NET) e
  Links (site, regulamento vigente, último relatório gerencial). Campo vazio aparece como "não informado". No informe trimestral o CNPJ do
  administrador pode vir errado (o do próprio fundo, caso HGLG11): usar o do informe mensal.
- **Seção Histórico (decidida em 2026-11-28):** todos os tipos de acontecimento, desde 2016 (primeiro ano dos informes estruturados de FII
  na CVM; 2015 não existe). Função `historico_fundo` em `pipeline/fiis.py` → `historico` no JSON do fundo: cada item tem `mes` (mês em que
  aconteceu), `grupo` (Imóveis, Cotas, Gestão e governança, Comunicação), `tipo`, `titulo`, `detalhe`, `fonte`, `data`, `doc` (id no
  Fundos.NET) e `ref` (mês e texto do acontecimento de origem, quando se liga a outro anterior — regra do usuário: cada movimentação fica no
  mês em que aconteceu, mesmo já divulgada antes; ex.: parcela recebida em junho citando a venda de maio). Fontes: trimestral
  (`aquisicao_imovel`/`terreno`, data = fim do trimestre; `alienacao_imovel`/`terreno`, data exata), anual (`ativo_adquirido` com valor e
  origem do dinheiro, em dezembro do ano; `ativo_transacao`; troca de gestor e mudança da `Politica_Remuneracao` entre informes anuais),
  mensal (emissão/redução pelo número de cotas, amortização, troca de administrador pelo CNPJ, nome e segmento) e Fundos.NET (fatos relevantes,
  AGO/AGE, regulamento, aprovação de emissão, início e encerramento de oferta — só documentos ativos). Tela: seletor de ano, de período
  (ano, trimestres, semestres) e de grupo, agrupado por mês. Parcelas de venda, datas exatas de aquisição e deliberações de assembleia virão
  da leitura por IA dos fatos relevantes (mesma estrutura, com `ref`).
- Profundidade: `INICIO_HISTORICO = 2016` vale para os informes mensal, trimestral e anual (todos baixados desde 2016) e para os documentos do
  Fundos.NET, com carga única dos antigos (`historico_documentos`, até `MAX_PAGINAS_HISTORICO` páginas por execução; CNPJs completos em
  `data/pipeline/fiis/documentos/_historico_completo.json`).
- **Seção Indicadores (escolhidos em 2026-11-28):** três blocos com seletor. **Financeiros**: rendimento (DY 12m sobre cotação e sobre VP,
  DY do último rendimento anualizado, último × média 12m, spread DY − NTN-B ~5 anos com série desde 2016, resultado por cota × rendimento por
  cota por trimestre, payout do semestre); preço e retorno (P/VP com média de 5 anos e faixa ±1 desvio via `marcasMedia`, cap rate implícito
  e do laudo, retorno total com rendimentos reinvestidos na cotação semanal da data-com em 12m/3a/5a/desde 2016 × CDI × IPCA × IFIX — IFIX
  sem fonte ainda); patrimônio e custo (PL, cotistas, variação do VP em 12m, reavaliação dos imóveis = `Ajuste_Justo_Investimento_Contabil`
  dos últimos 4 trimestres, taxa de administração efetiva = soma dos 12 meses, despesas do fundo = −`Total_Receitas_Despesas_Contabil` ÷
  receita de aluguel em 4 trimestres, passivo e dívida ÷ ativo). **Operacionais**: receita e crescimento 12m, receita por m² de ABL, SSR (IA),
  imóveis, ABL, vacância física e financeira (IA), inadimplência, WAULT aproximado pelas faixas de vencimento (meio de cada faixa; "acima de
  36 meses" = 36, por isso é piso), receita que vence em 12 e 24 meses, indexadores, concentração (maior imóvel, 5 maiores, maior setor).
  **Do setor**: indicadores próprios de cada setor (a preencher por IA/referência) e tabela dos fundos do setor. Cada indicador com mediana
  do setor e posição no setor (1º = maior; para vacância e inadimplência, 1º = menor) quando o dado existe para os pares.
  `fiis.json` ganhou `referencias` (CDI do mês composto do diário, IPCA do mês, NTN-B com juros semestrais mais perto de 5 anos no fim de
  cada mês; de `macro.json` e `site/dados/tesouro/`).
- **Seção Carteira (escolhida em 2026-11-28):** cinco blocos com seletor. **Imóveis**: tabela com local (cidade/UF por `local_imovel`, do
  endereço em texto livre), área, vacância, inadimplência, % da receita, laudo e valorização no ano (informe anual `ativo_valor_contabil`,
  ligado pelo nome com `_chave_imovel`), laudo por m², cap rate do laudo aproximado (% receita × receita anualizada ÷ laudo) e setores dos
  locatários por imóvel; imóveis em construção/para venda e terrenos (`terreno` do trimestral). **Vacância e inadimplência**: série do
  fundo, imóveis em destaque, vacância por imóvel no tempo (`vac_hist`, pelo nome), vacância financeira (IA). **Concentração**: curva
  acumulada por imóvel, por setor, por estado, por locatário (IA). **Contratos**: vencimentos, WAULT aproximado, 12/24 meses, indexadores,
  descrição; típicos × atípicos e reajustes/revisionais (IA). **Evolução**: entradas e saídas da lista de imóveis entre trimestrais
  (mudança de nome aparece como saída e entrada). Dados em `carteira` no JSON do fundo (`carteira_detalhe`).
- **Seção Demonstrativos (2026-11-28):** só fundos acompanhados. DRE, balanço e DFC resumidos lidos dos PDFs auditados (índice DFIN da
  CVM → Fundos.NET) por `pipeline/fiis_dfs.py`, com padrões de leitura em `secoes/fiis/padroes_dfs.json` mapeados com IA no chat e
  aplicados por regras no pipeline (sem custo de API); cada demonstração conferida contra os totais do PDF. Tudo em
  `.claude/skills/fiis/demonstrativos.md` (linhas resumidas, conferências, como mapear layout novo, layouts conhecidos). Tela com
  `tabelaDF` (mesma das ações/bancos), últimos 4 anos e seletor "Até"; alavancagem mensal da CVM para todos os fundos.
- **Resumos por IA (2026-11-28, opção A: escritos no chat, custo zero):** guia completo em `.claude/skills/fiis/resumos.md`.
  Histórico: cada fato relevante, comunicado, assembleia, regulamento e oferta desde 2016 tem resumo em `secoes/fiis/resumos/{TICKER}.json`
  (HGLG11: 311 documentos); o pipeline junta ao acontecimento (`resumo`), e documento de fundo acompanhado sem resumo mostra "resumo ainda
  não feito". Acompanhamento: um resumo por relatório gerencial mensal desde jan/2022 em `secoes/fiis/acompanhamento/{TICKER}.json`
  (`meses` → `doc`, `indicadores`, `rendimentos`, `locacoes`, `outros_fatos`, `gestor`, `sem_texto`), com ênfase em rendimentos,
  movimentos de locação e mudanças de contrato, fatos separados dos comentários e projeções do gestor; o pipeline grava em `acompanhamento`
  no JSON do fundo e a tela junta os meses do trimestre, semestre ou ano. HGLG11: 58 meses (jan/22–out/26); ago–out/24 e dez/24–abr/25
  são PDFs só com imagem (marcados `sem_texto`, só com o resultado por cota do gráfico).
- **Seção Resumo (escolhida em 2026-11-29, todos os itens da proposta):** quatro blocos. (1) **Situação atual**: P/VP, DY 12m, spread DY − NTN-B,
  cap rate implícito, rendimento mensal, receita de aluguel do trimestre, resultado ÷ rendimentos (4 trimestres), vacância física, receita com
  contrato vencendo em 12 meses e dívida ÷ ativo; cada linha com hoje, faixa de 5 anos (fins de trimestre), mediana do setor hoje, tendência dos
  últimos 5 trimestres e leitura em texto (posição na faixa, contra a mediana, subindo/caindo). (2) **Evolução**: um gráfico ECharts com 7
  painéis na mesma linha do tempo (P/VP, DY, cap rate, receita, vacância, vencendo 12m, dívida ÷ ativo), mediana do setor tracejada e, no topo,
  emissões de cotas, compras e vendas de imóveis do Histórico (dica lista o que entrou no trimestre). (3) **Sinais automáticos**: regras sobre
  os mesmos números com limites em `secoes/fiis/setores.json` → `limites_sinais` (geral) e `setores.{setor}.limites_sinais` (troca por setor;
  logística: vacância até 8%, dívida até 15%); vacância marcada com ⚠ fica fora. (4) **Posição no setor**: dispersão P/VP × DY dos fundos do
  setor com as medianas. Pipeline: `indicadores_trimestrais` → `indicadores_tri` no JSON do fundo (colunas por trimestre, desde o 1º informe
  trimestral guardado; cotação da semana do fim do trimestre pela Yahoo, não oficial; DY só quando os rendimentos da janela não têm lacuna
  maior que a habitual do fundo — `_lacuna_habitual`: 2 meses para quem paga todo mês, 6 para semestral — porque a série antiga da Yahoo tem
  meses faltando em 51 de 126 fundos); `medianas_trimestrais` → `setores[].historico` em `fiis.json` (mínimo de 3 fundos); `resumo` ganhou
  `spread`, `cobertura`, `vencendo_12m` e `divida_ativo` (e as medianas de hoje deles). Números existentes conferidos sem mudança (126 fundos).
  CSV dos dois gráficos feitos à mão: `el.csv()` (gancho em `baixarCsv`, parte comum).
- **Seção Valuation (protótipo de 2026-11-29, entre Indicadores e Carteira):** modelo de dividendos de Gordon, preço = D1 ÷ (k − g),
  D1 = rendimento mensal × 12 × (1 + g) (último rendimento ou média de 12 meses, seletor), k = NTN-B + yield acima da NTN-B (padrão: mediana
  do setor do DY 12m − NTN-B, arredondada a 0,25). Seletor **Real** (padrão; g real 0% = repasse integral da inflação; o IPCA só traduz g em
  repasse) e **Nominal** (NTN-B × (1 + IPCA esperado 12m do Focus, `macro.json` → `focus_ipca_12m`); g nominal, padrão = IPCA esperado).
  **NTN-B: sempre a mais longa sem cupom** (Tesouro IPCA+ / NTN-B Principal; hoje 2050) — regra do usuário: `ntnb_mais_longa` → `ntnb_longa` em
  `fiis.json` e série mensal em `referencias.ntnb_longa` (arquivos `tesouro-ipca-mais-AAAA`). Campos editáveis; sensibilidade yield acima da
  NTN-B (0,5 a 4 p.p.) × crescimento (real −2% a +1%; nominal 0% a 6%); gráfico mensal do yield implícito na cotação (sempre média de 12 meses,
  sem os picos dos extraordinários). Só front-end. Apresentado como "preço implícito pelo modelo", nunca preço-alvo. Próxima fase pedida pelo
  usuário: saúde do dividendo (receita recorrente) e repasse por setor.
- **Saúde do dividendo, camada 1 (protótipo de 2026-11-29):** `resultado_por_origem` (em `renda_trimestral`) separa o resultado financeiro do
  trimestre pelos grupos do informe trimestral: aluguel, `venda_imoveis` (receita − custo + estoque), `outras_imoveis`, `venda_tvm`, `tvm_outros`,
  `liquidez`, `ajuste_valor` (valor justo de imóveis, TVM e aplicações), `despesas_caixa` e `outros_resultado` (fecha com o total: conferido em
  2.668 trimestres de 126 fundos, nenhum com sobra acima de 2%). `recorrente` = total − venda de imóveis − venda de TVM − ajustes.
  `cobertura_recorrente` (4 trimestres) em `indicadores_tri`, no `resumo` e na mediana do setor. Telas: linha e sinal no Resumo; base
  "Resultado recorrente × 12" na Valuation (média por cota/mês dos 4 trimestres, com aviso de emissão de cotas no período); em Indicadores,
  linhas de cobertura, linha do recorrente por cota e gráfico do resultado por origem × rendimentos declarados. HGLG11: 0,93x (venda de imóveis
  R$ 44,5 mi em 4 trimestres). Camadas seguintes: não recorrentes dos relatórios gerenciais (multa, RMG, atrasados) com valor no Acompanhamento;
  reserva acumulada.
- **Decisão para o futuro (2026-11-29):** as seções Indicadores, Carteira e Demonstrativos dos fundos acompanhados passam a ser alimentadas
  pelas **planilhas de fundamentos divulgadas pela gestora** (RI). Carteira = misto: planilha da gestora + informes da CVM, usando o que cada
  um tem de melhor. HGLG11 não divulga planilha; protótipo feito com o **VISC11** (Vinci, set/26), que entrou nos acompanhados (setor Shoppings).
  Guia completo em `.claude/skills/fiis/planilhas.md`: leitor `pipeline/fiis_planilhas.py` + layout por gestora em `secoes/fiis/planilhas/layouts.json`
  → JSON versionado `secoes/fiis/planilhas/{TICKER}.json` → `site/dados/fiis/gestora/{TICKER}.json`; telas "Da gestora" em Indicadores e Carteira
  e "Resultado gerencial" em Demonstrativos. Números iguais aos da planilha; fonte e data-base no quadro e no ⓘ `fii_gestora`.
- **Reorganização das abas (2026-11-29, pedido do usuário: "páginas poluídas")** — estrutura mantida, conteúdo enxuto:
  Resumo = tabela de 8 indicadores (P/VP, DY, spread, cap rate implícito, recorrente ÷ rendimento, vacância, vencendo 12m, dívida ÷ ativo) +
  sinais (evolução saiu; dispersão do setor foi para a Valuation). Indicadores = Financeiros × Operacionais, cada um com UMA tabela
  (hoje · 12 meses atrás · faixa de 5 anos · mediana do setor) e até 4 gráficos; a planilha da gestora entra nas linhas (ocupação, SSR, SSS,
  custo de ocupação), sem aba "Da gestora". DY sobre o valor patrimonial fica (pedido do usuário). Carteira = Visão geral (quadro de hoje,
  imóveis e área, vacância e inadimplência, 10 maiores, vencimentos) × Ativos (uma linha por imóvel — da gestora quando houver planilha, com a
  da CVM em "detalhes"). **Clique no ativo abre a página do ativo** (pedido de 2026-11-29), com botão de voltar: na planilha da gestora,
  financeiro de 12 meses × 12 meses anteriores (receita, locação, aluguel mínimo e variável, estacionamento, custo, NOI caixa e competência,
  vendas; e na participação), por m², operacional (ocupação, SSS, SSR, inadimplência, desconto, custo de ocupação, fluxo de veículos), gráficos
  e laudo por ano com cap rate do laudo; pela CVM (todos os fundos), `imoveis[].hist` (vacância, % da receita, inadimplência e área por
  trimestre) e `laudo_hist` (laudo e valorização por ano, `laudos_por_ano`), com receita estimada do imóvel = % da receita × receita do trimestre.
  Fundos com planilha da gestora: a Visão geral abre com a **carteira total** (pedido de 2026-11-29): receita, aluguel, estacionamento, custo,
  NOI caixa e competência e vendas de 12 meses × 12 anteriores (linha "Total" da planilha, já na participação), receita de locação/m², NOI/m²,
  vendas/m², ocupação, SSR e SSS (ano contra ano), inadimplência, custo de ocupação e cap rate do laudo da carteira; gráficos de NOI 12m e
  NOI/m², receita/m² e SSR × IPCA, ocupação e inadimplência. Depois, a parte "Pelos informes à CVM".
  **NOI por m²** (pedido de 2026-11-29, comparar períodos com números diferentes de ativos): pela CVM = (aluguel caixa + outras dos imóveis) de
  4 trimestres ÷ área média (Indicadores operacionais e Carteira); com planilha da gestora = NOI caixa 12m na participação ÷ ABL própria média de
  12 meses (substitui a conta da CVM, que nos shoppings mistura área total com receita da participação: VISC11 R$ 245 × R$ 1.279).
  **Carteira × ativo (pedido de 2026-11-29):** na Visão geral, gráficos da carteira ponderada (linha "Total" da planilha) e, na página do ativo,
  os mesmos gráficos a 100% (`graficosGestora`): NOI com seletor NOI ou NOI/m² e mensal/trimestral/anual, SSR × IPCA, vendas com seletor
  vendas ou vendas/m² e período, SSS × IPCA, ocupação e inadimplência; a tabela da carteira total saiu. Ano corrente no anual = LTM
  (últimos 12 meses); SSR e SSS com opção "12 meses acumulados" (média das 12 variações mensais, cálculo do site). Diagnóstico no chat (não vai ao site):
  o aluguel pelo caixa do informe trimestral do VISC11 acompanha o NOI caixa da planilha (2021–2025: 1% a 3% abaixo por ano; trimestres de
  −8% a +6%, maiores em mudanças de carteira), não a soma das receitas dos shoppings.
  Vencimento dos contratos na Visão geral agrupado por ano (faixas de 3 meses somadas pelo ano em que terminam; último ano "até mês" e
  "mês/aa em diante"). Valuation = **sempre nominal** (pedido do usuário), tabela de 6 linhas com o
  IPCA esperado do Focus; gráfico, sensibilidade e dispersão do setor. Demonstrativos = **informe trimestral estruturado da CVM**
  (`demonstrativo_trimestral` → `demonstrativo` no JSON do fundo, 126 fundos): resultado pelo caixa e por competência linha a linha, visões
  trimestral/12 meses/anual, por cota, balanço resumido do informe mensal; a leitura dos PDFs anuais (`fiis_dfs`) foi desligada. Documentos =
  filtro de ano e mês de entrega. Acompanhamento padronizado fica para depois (usuário vai estruturar).
- **Rendimentos oficiais:** os avisos estruturados do Fundos.NET passam a ser lidos desde 2016 (`INICIO_AVISOS`), 700 por execução, dos mais
  recentes para os antigos (10.550 avisos ativos; 1.653 já em cache em 29/11/2026); a Yahoo só antes do primeiro aviso lido.
- **Planilhão (pedido de 2026-12-27):** só as colunas Fundo, Segmento, Gestora, Preço, Patrimônio, P/VP, Liquidez, DY 12m e Vacância, centralizadas.
  Filtros de PL mínimo e liquidez mínima (`CORTE_FII` em `app.js`; abre em R$ 350 mi e R$ 1 mi/dia), segmento e gestora; a busca por texto ignora
  os mínimos. Só a exibição muda: dados e medianas seguem com todos. RBRP11 fica fora do padrão pela liquidez (R$ 0,52 mi/dia em nov/26).
- **FATN11 incluído (pedido de 2026-12-27):** `inclusoes` em `secoes/fiis/setores.json` (CNPJ → ticker, `isin_b3`, aviso) deixa entrar fundo negociado
  na B3 que a administradora informa errado à CVM (bolsa = N, ISIN incompleto); os demais filtros seguem valendo e a página mostra o aviso.
  Lista caso a caso: os outros candidatos dos Pendentes só entram com pedido. Limite conhecido: o FATN11 informa 158 conjuntos comerciais com
  nomes repetidos (ex.: "Brasílio Machado"), e o histórico por imóvel, ligado pelo nome, mistura as unidades.
- Fonte alternativa para gestor, auditor e custodiante: cadastro de fundos da CVM (`dados/FI/CAD/DADOS/registro_fundo_classe.zip`;
  gestor em `registro_fundo`, auditor e custodiante em `registro_classe`); gestor só em 107 de 123 classes, por isso ficou o informe anual.
- Dados novos do trimestral da CVM no pipeline: `resultado_contabil_financeiro` (receita de aluguel, resultado, rendimentos declarados — estes vêm
  acumulados no semestre e o pipeline separa o trimestre; payout do semestre) e `complemento` (vencimento e indexador dos contratos).
  `precificacao`: cap rate implícito e do laudo, R$/m², passivo/ativo, dívida/ativo; com aviso (sai das medianas e do planilhão) quando
  imóveis prontos < 75% dos imóveis, receita ≤ 0, cap rate fora de 3–25% ou R$/m² fora de 200–30.000 (33 fundos em 28/11/2026).

## Pendentes da seção
- Repasse da inflação (proposto em 2026-11-29, usuário disse "agora não"): quadro na Valuation com rendimento ordinário por cota (mediana
  mensal de 12m) e resultado recorrente por cota deflacionados pelo IPCA, receita dos mesmos imóveis (% da receita por imóvel × receita do
  trimestre, mesma área) e indexadores; botão "crescimento real observado". Teste HGLG11: rendimento ordinário +7,7% (2022→hoje) × IPCA +19%
  (repasse ~40%, ~−2,4% real ao ano); receita por m² +57% × IPCA +36% (1T21→3T26).
- Receita dos mesmos imóveis (SSR aproximado pela CVM: % da receita por imóvel × receita do trimestre, mesmo imóvel e mesma área ano contra
  ano): o usuário quer olhar com calma (2026-11-29).
- (feito em 2026-11-29, ver acima) Rendimentos oficiais desde 2017: os avisos estruturados "Rendimentos e Amortizações" do Fundos.NET existem desde 2017 (HGLG11: 129) e já
  estão na lista de documentos; hoje só os últimos `MESES_AVISOS = 14` meses são lidos e o resto vem da Yahoo. Proposto ler todos, uma vez,
  com cache (carga espalhada por execuções, como `historico_documentos`), e aposentar a Yahoo nos rendimentos.
- Valuation de FIIs (discutido em 2026-11-29): base = resultado recorrente pelo caixa (equivalente ao FFO), não lucro contábil (inclui
  reavaliação a valor justo) nem só o distribuído; somar ou descontar a reserva por cota; triangular com valor patrimonial/cap rate implícito
  × laudo e custo de reposição, e com spread sobre a NTN-B.
- Universo: fundos de tijolo negociados na B3 ficam fora por erro no informe mensal (campo `Mercado_Negociacao_Bolsa` = N e/ou ISIN
  incompleto). Caso FATN11 (BRC Renda Corporativa, CNPJ 30.567.216/0001-02): bolsa = N desde nov/2024 e ISIN `BRFATNCTF` desde 2025.
  Outros candidatos a conferir: GZIT11, BROF11, TOPP11, RBRK11, PDBM11, ERPA11, BPML11, RENV11, IBBP11, GSFI11, MCLO11. Proposta (usuário
  disse "agora não" em 2026-11-29): COTAHIST como prova de negociação; ISIN pelas 4 letras só se único; aviso na página; mostrar a lista e
  o efeito nas medianas antes de publicar.
- Checagem automática no informe trimestral: aluguel zerado e "venda de imóveis" no lugar (VISC11 1T26) → aviso, para a cobertura recorrente
  pela CVM não sair distorcida (número continua o da fonte).
- Saúde do dividendo, camadas 2 e 3: não recorrentes com valor pelos relatórios gerenciais (fundos acompanhados) e reserva acumulada; repasse da inflação por setor na Valuation.
- Resumo: rever os limites dos sinais por setor a cada análise de setor (hoje só logística tem limites próprios).
- `checar_fundo` não marca a vacância invertida quando os imóveis vêm sem % da receita (XPML11: 91,8% em 1T26 e 3T26, 4–5% nos outros):
  incluir a regra de "todos os imóveis com vacância ≥ 80%" mesmo sem receita (muda medianas: conferir antes).
- Preencher, uma a uma, as seções da página do fundo: Acompanhamento
  (manter em dia a cada novo relatório; ler os 8 relatórios só em imagem de ago/24–abr/25 — precisa de OCR ou de renderizar a página para a IA
  ler; instalar `pymupdf` foi bloqueado, pedir ao usuário); Histórico (classificar acontecimentos: aquisição, venda, gestão, taxas, emissões; usar também `aquisicao_imovel`/`alienacao_imovel`
  do trimestral da CVM; carregar documentos mais antigos que os 300 iniciais); Informações (gestor e taxa de performance pelo regulamento);
  Indicadores (SSR, vacância financeira e os próprios de cada setor, pelos relatórios gerenciais; IFIX: pesquisar fonte); Carteira (concentração por locatário e mês de reajuste, pelos relatórios);
  Demonstrativos (UDM da DRE pelo informe trimestral; prazo e custo das dívidas pelas notas explicativas; mapear o layout de cada novo fundo acompanhado).
- Rever a faixa do cap rate de logística (mediana 13,2% em 28/11/2026 parece alta) na análise do HGLG11.
- Varredura de aprofundamento (pedida em 2026-11-28): cap rate, valor por m², alavancagem, prazo e indexador dos contratos,
  concentração de locatários, histórico de P/VP e DY, spread DY − NTN-B no tempo, retorno total, comparação com o IFIX.

## Modo manutenção
1. Ler os arquivos acima antes de propor; apontar problemas e sugerir antes de executar algo grande.
2. Protótipo no site local, ramo separado; rodar `python -m pipeline.fiis` (consulta as fontes no ritmo do `pipeline/rede.py`).
3. `python -m pipeline.teste_telas` antes do push; publicar só com aprovação.

## Modo análise (leitura dos dados, não recomendação)
1. Base: o JSON publicado (`https://fredperin.github.io/screeening-cvm/dados/fiis.json` e `.../dados/fiis/{TICKER}.json`) — é o próprio site,
   não consulta às fontes. Indicar a data dos dados (preço, informe mensal, trimestral).
2. O que olhar: P/VP e DY de cada fundo contra a mediana do segmento; spread DY − NTN-B; vacância e inadimplência (nível e tendência
   trimestral); rendimento recente contra a média de 12 meses (corte ou alta); queda de patrimônio; fatos relevantes recentes (Documentos);
   avisos da verificação automática; liquidez baixa.
3. Comparar com a análise anterior em `secoes/fiis/analises/` (o que mudou).
4. Salvar em `secoes/fiis/analises/AAAA-MM-DD.md`: data base dos dados, principais leituras, fundos fora do padrão (e por quê),
   o que mudou desde a última análise, pontos de atenção. Sem recomendação de compra ou venda.

## Ao terminar um chat
Atualizar "Regras e decisões já tomadas" e "Pendentes da seção" desta skill e o andamento em `secoes/fiis/plano-fiis.md`.
