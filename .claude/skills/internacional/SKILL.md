---
name: internacional
description: Seções Economia › Mundo (Global, Mercados, Estados Unidos, Europa, China), Juros › Mundo e Empresas › Mundo (S&P 500 e empresas dos EUA pela SEC) do Bloomberg de Pobre — manutenção do código (FRED, BLS, BCE, Eurostat, FMI, Banco Mundial, SEC) e análise do cenário internacional com os dados já coletados. Usar no chat Internacional, quando o usuário digitar /internacional ou pedir para alterar ou analisar economia, juros ou empresas fora do Brasil.
---

# Seção Internacional (Mundo)

Leia também `CLAUDE.md` (regras gerais). Catálogo de séries para escolher: `docs/catalogo-series-mundo.html`
(artifact https://claude.ai/artifact/FZ3L8tTeoJga3VBTc3nWEq; lembrete 9).

## Arquivos da seção
- **Pipeline:** `pipeline/mundo.py` (Global do FMI/Banco Mundial, commodities do Banco Mundial, China, mercados), `pipeline/offshore.py`
  (Treasuries, Fed, BLS, BCE, Eurostat, juros do mundo, agenda e notícias de fora), `pipeline/empresas_mundo.py` (empresas do S&P 500
  pela SEC; usa `pipeline/series_empresa.py`, compartilhado com o Brasil), `pipeline/sp500.py` (soma do índice).
- **Site:** `paginaOffshore`, `desenharPaisOff`, `desenharGlobal`, `desenharMercados`, `paginaEmpresasMundo`, `desenharSP500`,
  `paginaEmpresaMundo` (em `site/assets/internacional.js` depois da divisão; antes, em `site/assets/app.js`).
- **Dados:** `site/dados/mundo.json`, `offshore.json`, `mundo_empresas.json`, `mundo_empresas/`, `sp500.json`, `agenda_offshore.json`,
  `noticias_offshore.json`.

## Fontes e particularidades
- Chaves: `FRED_API_KEY`, `BLS_API_KEY`, `SEC_USER_AGENT` (secrets do GitHub, cadastrados pelo usuário). Localmente sem chave do FRED
  os gráficos de EUA e Mercados ficam vazios no teste de telas — esperado. Erros passam por `sem_segredos` (incidente do BLS em 2026-10-20).
- SEC: até 10 consultas por segundo; companyfacts com fallback para o XBRL do próprio documento quando a base da SEC atrasa; setores
  aproximados do GICS pelo SIC com ajustes por ticker.
- Mudar `series_empresa.py` regera as 500 empresas na rodada seguinte (a refação semanal já faz isso).
- China: algumas séries interrompidas (desemprego urbano, produção industrial e varejo).

## Regras e decisões já tomadas
- Sem ADRs de empresas brasileiras no Mundo.
- S&P 500 fase 1 feita (2026-10-21); fase 2 (composição histórica pelas carteiras do SPY na SEC) a remarcar (lembrete 10).
- Página de cada empresa dos EUA: só Negócio e Documentos (números no S&P 500 e no tabelão).

## Pendentes da seção
- Escolher as séries do Catálogo do Mundo (lembrete 9).
- S&P 500 fase 2 (lembrete 10). BLS pelo FRED (lembrete 13).
- Itens de Mundo em `secoes/geral/sugestoes-painel.md` (painel de mercados global com retornos, alta frequência dos EUA, probabilidade
  de recessão pela curva, Global em ranking em vez de 20 linhas).

## Modo manutenção
1. Ler os arquivos envolvidos; apontar problemas antes de executar algo grande.
2. Rodar só o módulo mexido; protótipo no site local.
3. `python -m pipeline.teste_telas` antes do push; publicar só com aprovação.

## Modo análise (leitura dos dados, não recomendação)
1. Base: JSON publicado no próprio site (`.../dados/offshore.json`, `mundo.json`, `sp500.json`). Indicar a data de cada dado.
2. O que olhar: inflação e núcleos de EUA e Zona do Euro contra a meta de 2%; mercado de trabalho dos EUA; política do Fed e do BCE e o
   que as curvas precificam (inclinação 10a − 2a, juro real, inflação implícita); China; commodities; valuation do S&P 500 (P/L, FCF yield,
   margens); dólar global e spreads de crédito.
3. Comparar com a análise anterior em `secoes/internacional/analises/`.
4. Salvar em `secoes/internacional/analises/AAAA-MM-DD.md` (data base, leituras, o que mudou, riscos e próximos eventos).
   Sem recomendação de investimento.

## Ao terminar um chat
Atualizar "Regras e decisões já tomadas" e "Pendentes da seção" desta skill.
