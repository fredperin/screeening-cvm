---
name: macro-juros
description: Seções Economia › Brasil (conjuntura, atividade, inflação, expectativas Focus, política monetária, fiscal, crédito, câmbio, setor externo), Juros › Brasil e Agenda e notícias do Bloomberg de Pobre — manutenção do código (Banco Central, IBGE, Tesouro, B3, Comex) e análise da conjuntura com os dados já coletados. Usar no chat de Macro e Juros, quando o usuário digitar /macro-juros ou pedir para alterar ou analisar a economia brasileira, juros, curvas ou a agenda.
---

# Seção Macro e Juros (Brasil) + Agenda e notícias

Leia também `CLAUDE.md` (regras gerais) e `secoes/geral/sugestoes-painel.md` (itens de Macro ainda não feitos).

## Arquivos da seção
- **Pipeline:** `pipeline/macro.py` (SGS do BC, Focus, PNAD; bloco "Conjuntura": abertura e difusão do IPCA, câmbio real, IC-Br, Caged,
  IBC-Br por setor, renda, PIM/PMC/PMS do IBGE, juro real ex-ante), `pipeline/credito.py`, `pipeline/fiscal.py` (RTN, Receita, Dívida
  Pública, SICONFI), `pipeline/setor_externo.py` (BC + Comex Stat), `pipeline/tesouro.py` (oficial + tempo real), `pipeline/curva_di.py`
  (TaxaSwap da B3), `pipeline/planilhas.py` (macro.xlsx, juros.xlsx), `pipeline/agenda.py`, `pipeline/noticias.py`, `pipeline/eleicoes.py`,
  `pipeline/intradia.py` (Tesouro e notícias ao longo do dia).
- **Site:** `paginaMacro`, `desenharMacro`, `desenharConjuntura`, `BLOCOS_CONJUNTURA`, `leituraMacro`, `marcasMedia`, `base100`,
  `defsCredito`, `defsExterno`, `defsFiscal`, `defsEndividamento`, `cartoesFiscal`, `cartoesCredito`, `cartoesExterno`, `paginaJuros`,
  `paginaNoticias`, `paginaEleicoes` (em `site/assets/macro-juros.js` depois da divisão; antes, em `site/assets/app.js`).
- **Dados:** `site/dados/macro.json`, `credito.json`, `fiscal.json`, `setor_externo.json`, `tesouro.json`, `curva_di.json`, `agenda.json`,
  `noticias.json`, `eleicoes.json`.

## Fontes e particularidades
- SGS: cópia local em `data/raw/sgs`; nos dias comuns só os últimos 3 anos, série inteira 1x/semana; série que falha mantém a anterior.
- Nomes das séries conferidos no catálogo de dados abertos do BC. **27863 (bens industriais) e 27864 (alimentação no domicílio) do IPCA
  não estão no catálogo: só entram depois de conferidos no SGS.**
- IBGE (SIDRA) e Tesouro Transparente às vezes recusam o GitHub (servidores nos EUA) — lembrete 13.
- Swap DI 360 dias do BC parou em 2019; o juro real ex-ante usa a Selic média esperada para 12 meses (Focus anual interpolado) ÷ IPCA
  esperado 12 meses (Focus).
- Caged = variação do estoque de vínculos (SGS 28763); pode diferir do saldo oficial do Ministério do Trabalho.

## Regras e decisões já tomadas
- Expectativas: todos os anos que o Focus projeta.
- Conjuntura (2026-11-15): 18 indicadores, média de 10 anos; leitura colorida pelo sentido de cada indicador (inflação contra a meta de 3%,
  faixa 1,5–4,5%; Selic, juro real e câmbio sem cor); data em âmbar quando atrasada.
- Gráficos: botões nomeados por gráfico (sem transformação genérica); média histórica fixa só onde tem leitura (câmbio real, juro real,
  difusão); faixa da meta só nas visões de 12 meses; último valor na legenda; frase de leitura gerada pelos dados, sem opinião.

## Pendentes da seção
- Itens de Macro em `secoes/geral/sugestoes-painel.md` ainda não feitos (ex.: mais indicadores do Focus e tabela de revisões, Selic
  precificada na curva, inclinações da curva no tempo, decomposição da dívida, fluxo cambial, visão sazonal).
- Política fiscal: orçamento da União (previsto × executado) e Prisma Fiscal (lembrete 5).
- Conferir os códigos 27863 e 27864 do IPCA.

## Modo manutenção
1. Ler os arquivos envolvidos; apontar problemas antes de executar algo grande.
2. Rodar só o módulo mexido (`python -m pipeline.macro`, `python -m pipeline.fiscal` etc.); protótipo no site local.
3. `python -m pipeline.teste_telas` antes do push; publicar só com aprovação.

## Modo análise (leitura dos dados, não recomendação)
1. Base: JSON publicado no próprio site (`.../dados/macro.json`, `credito.json`, `fiscal.json`, `setor_externo.json`, `tesouro.json`,
   `curva_di.json`). Indicar a data de referência de cada indicador.
2. O que olhar: o painel de Conjuntura (o que está acima/abaixo da média e melhorando/piorando); inflação contra a meta (cheia, núcleos,
   serviços, difusão) e expectativas do Focus (revisões); juro real esperado; formato e deslocamento das curvas DI e do Tesouro; inflação
   implícita; resultado primário e dívida; crédito (concessões, inadimplência, spread); câmbio real e commodities.
3. Comparar com a análise anterior em `secoes/macro-juros/analises/`.
4. Salvar em `secoes/macro-juros/analises/AAAA-MM-DD.md` (data base, leituras principais, o que mudou, riscos a acompanhar e próximos
   eventos da agenda). Sem recomendação de investimento.

## Ao terminar um chat
Atualizar "Regras e decisões já tomadas" e "Pendentes da seção" desta skill.
