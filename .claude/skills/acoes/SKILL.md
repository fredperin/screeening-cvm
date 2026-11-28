---
name: acoes
description: Seção Empresas › Brasil (ações) do Bloomberg de Pobre — empresas não financeiras, bancos, operacional, fatos relevantes e Visão do mercado. Manutenção do código (CVM, B3, IF.data) e análise das empresas com os dados já coletados. Usar no chat de Ações, quando o usuário digitar /acoes ou pedir para alterar ou analisar empresas brasileiras, bancos ou a bolsa brasileira.
---

# Seção Ações (Empresas › Brasil)

Leia também `CLAUDE.md` (regras gerais) e, quando o assunto for o tema, `secoes/acoes/plano-dados-setoriais-operacionais.md`.

## Arquivos da seção
- **Pipeline:** `pipeline/cvm_lote.py` (ZIPs ITR/DFP → Parquet), `src/cvm_itr.py` (leitura, 4º trimestre, ajustes),
  `pipeline/series_empresa.py` (séries, visões trimestral/semestral/anual/LTM, indicadores, capital de giro; **compartilhado com o S&P 500**
  em `pipeline/empresas_mundo.py`: conta nova só com `if coluna in v`), `pipeline/gerar_empresas.py` (JSON + Excel por empresa),
  `pipeline/mercado.py` (cotações e proventos B3/Yahoo, market cap), `pipeline/eventos.py` (IPE da CVM + consulta RAD do dia),
  `pipeline/ficha.py`, `pipeline/fre_textos.py`, `pipeline/resumos.py` (`conteudo/resumos/*.md`), `pipeline/calendario_resultados.py`,
  `pipeline/bancos.py` (IF.data do BC), `pipeline/operacional.py` (ONS, ANP, Fenabrave/BC, ANAC, Comex), `pipeline/validar.py`.
- **Config:** `config/empresas_selecionadas.csv` (universo de 251), `config/empresas_conferidas.json` (achados já examinados),
  `config/auditorias_empresas.json`.
- **Site:** `paginaEmpresas` (abas Visão do mercado, Notícias, Fatos relevantes, Empresas, Bancos, Operacional), `visaoMercadoEmpresas`,
  `tabelaEmpresas`, `linhasEmpresas`, `paginaOperacional`, `paginaEmpresa` e `desenhar*` (Indicadores, DreBalanco, Dividendos, Cotacao,
  Ajustes, Eventos, Negocio, Ficha), `abaFinanceiras`, `paginaBanco`, `tabelaCalendario` (em `site/assets/acoes.js` depois da divisão;
  antes, em `site/assets/app.js`).
- **Dados:** `site/dados/empresas.json`, `empresas/{id}.json`, `mercado.json`, `proventos/`, `eventos/`, `eventos_recentes.json`,
  `fichas/`, `negocio/`, `resumos/`, `bancos.json`, `bancos/`, `operacional.json`, `calendario_resultados.json`, `validacao.json`.

## Fontes e particularidades
- CVM ITR/DFP: consolidado sempre que existir com números; consolidado zerado é ignorado; escala trocada corrigida; 4º trimestre com
  documentos da mesma geração; reenvio com receita negativa descartado (registro em `cvm_itr.AJUSTES` → aba Histórico de ajustes).
- Fatos relevantes: o arquivo IPE de dados abertos chega com dias de atraso; os do dia vêm da consulta RAD (`eventos.atualizar_fatos_do_dia`,
  5x nos dias úteis pelo `pipeline/intradia.py`); código CVM "00650-5" = 6505; protocolo evita repetição.
- Mudar `series_empresa.py` regera todas as empresas do Brasil e do S&P 500 na próxima rodada (impressão digital do código).

## Regras e decisões já tomadas
- EBITDA = EBIT + D&A da DFC; nunca número ajustado de release. Bancos têm tela própria (IF.data).
- Aba Indicadores da empresa (2026-11-12): Resultado, Endividamento, Indicadores; um gráfico por linha, seletor trimestral/semestral/anual
  em cada um (no anual, ano não fechado = LTM); prazos médios na base do período (90/180/360 dias); modelo Fleuriet.
- DRE e balanço: linhas principais em âmbar; EBITDA como linha calculada abaixo do EBIT.
- Visão do mercado (2026-11-15): múltiplos agregados com e sem Petrobras e Vale, excluindo prejuízos (P/L) e EBITDA negativo
  (EV/EBITDA); setores das holdings unificados; setores com menos de 3 empresas fora da tabela de setores; prêmio de risco só com histórico.

## Pendentes da seção
- Painel de indicadores na aba Resultados (espaço reservado; lembrete 1).
- Bancos: juros por banco e métricas (lembrete 2) e seções da DRE dos bancos (lembrete 3).
- Histórico do valuation da bolsa (market cap de cada data) para o prêmio de risco; múltiplos históricos por empresa.
- (?) Dados da B3 (lembrete 6); dados operacionais: planilhas de RI, IBGE por segmento, releases por IA (lembrete 7).
- Revisar os achados ainda não examinados da verificação automática (lembrete 11); auditoria por amostra dos ITRs/DFPs (lembrete 12).

## Modo manutenção
1. Ler os arquivos envolvidos; apontar problemas antes de executar algo grande.
2. Testar com poucas empresas: `python -c "from pipeline.gerar_empresas import main; main(filtro={'WEGE3','MGLU3'}, excel=False)"`.
3. Protótipo no site local, `python -m pipeline.teste_telas`, publicar só com aprovação.

## Modo análise (leitura dos dados, não recomendação)
1. Base: JSON publicado no próprio site (`.../dados/empresas.json`, `.../dados/empresas/{ID}.json`, `.../dados/mercado.json`,
   `.../dados/eventos_recentes.json`). Indicar a data dos resultados e das cotações.
2. O que olhar: resultado do último trimestre contra o mesmo trimestre do ano anterior; margens e sua tendência; alavancagem e cobertura
   de juros; ciclo de caixa e estrutura financeira (efeito tesoura); múltiplos contra a mediana do setor; fatos relevantes recentes;
   pontos do validador. Na bolsa: múltiplos agregados, setores mais caros/baratos, empresas fora da nuvem ROE × P/VP.
3. Comparar com a análise anterior em `secoes/acoes/analises/`.
4. Salvar em `secoes/acoes/analises/AAAA-MM-DD.md` (data base, leituras principais, empresas fora do padrão, o que mudou, pontos de
   atenção). Sem recomendação de compra ou venda.

## Ao terminar um chat
Atualizar "Regras e decisões já tomadas" e "Pendentes da seção" desta skill.
