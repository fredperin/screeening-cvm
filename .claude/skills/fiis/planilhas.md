# Planilhas de fundamentos das gestoras (fundos acompanhados)

Decisão do usuário (2026-11-29): nos fundos acompanhados, Indicadores, Carteira e Demonstrativos usam a planilha de fundamentos que a
gestora divulga no RI (Carteira = misto com os informes da CVM). Primeiro fundo: VISC11 (Vinci; o HGLG11 não divulga planilha).

## Onde fica cada coisa

| O quê | Onde |
|---|---|
| Planilha original (xlsx, não versionada) | `data/pipeline/fiis/planilhas/{TICKER}-AAAA-MM.xlsx` |
| Como ler cada layout de gestora | `secoes/fiis/planilhas/layouts.json` (`fundos` → layout; `layouts` → abas e blocos pelo começo do título) |
| Dados extraídos (versionados, o pipeline só lê) | `secoes/fiis/planilhas/{TICKER}.json` |
| Publicado no site | `site/dados/fiis/gestora/{TICKER}.json` (carregado só nas abas que usam) e `fundo["gestora"]` com fonte e data-base |
| Código | `pipeline/fiis_planilhas.py` (`ler_planilha`, `carregar`); telas `indicadoresGestora`, `carteiraGestora`, `demonstrativosGestora` em `site/assets/app.js` |

## Atualizar (a cada planilha nova)

1. Salvar o xlsx em `data/pipeline/fiis/planilhas/`.
2. `PYTHONPATH=. python -m pipeline.fiis_planilhas VISC11 data/pipeline/fiis/planilhas/VISC11-AAAA-MM.xlsx` (grava o JSON e mostra data-base,
   ativos e tamanho). Se der erro de bloco ou de mês, a gestora mudou o layout: ajustar `layouts.json`.
3. Rodar o pipeline (ou o teste local) e conferir as três abas.

## Fundo novo / gestora nova

- Mapear o xlsx (abas, linhas de título, colunas de data, unidade) e criar um layout em `layouts.json`; incluir o fundo em `fundos` e em
  `acompanhados` de `secoes/fiis/setores.json`. Blocos são achados pelo começo do título (linha com '>' na coluna A no layout Vinci).
- Números iguais aos da planilha; frações ficam frações no JSON (a tela mostra %). Cálculos do site marcados no ⓘ (`fii_gestora`).

## Layout Vinci (VISC11), planilha de set/26

- Abas: Capa (31 shoppings: ABL, participação, ABL própria, local, administradora, % NOI), Resultado do Fundo (DRE gerencial mensal do
  ano corrente em R$ mil e R$/cota, recorrente × não recorrente, rendimento, reserva; acumulado do ano e desde o IPO), NOI Portfólio caixa e
  competência (mensal do ano e anual 2019+), Abertura NOI e Indicadores Operacionais (por shopping, mensal jan/16+, com linha "Total VISC11"
  ponderada), Laudos (anual 2017+ por shopping, 100% do ativo), Glossário.
- Erros da fonte vistos: na Capa, a coluna de localização está deslocada em parte da lista (ex.: RibeirãoShopping em "Maracanaú (CE)");
  RibeirãoShopping com NOI de 12m e laudo que dão cap rate de 63% (marcado com ⚠ e fora do total). Ficam como na fonte, com aviso.
- O informe trimestral da CVM do VISC11 traz, no 1T26, o aluguel (R$ 101 mi) no campo de venda de imóveis: a cobertura recorrente pela CVM
  sai 0,65x; a planilha da gestora não tem não recorrente no período.
