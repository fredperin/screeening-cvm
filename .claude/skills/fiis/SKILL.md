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

## Pendentes da seção
- Varredura de aprofundamento (pedida em 2026-11-28): cap rate, valor por m², alavancagem, prazo e indexador dos contratos,
  concentração de locatários, histórico de P/VP e DY, spread DY − NTN-B no tempo, retorno total, comparação com o IFIX.
- Resumos de relatórios gerenciais por IA (no fim).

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
