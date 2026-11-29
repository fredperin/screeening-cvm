# Resumos por IA dos documentos dos FIIs acompanhados

Escritos no chat de FIIs (sem API paga), a partir do texto oficial do documento no Fundos.NET, e guardados em arquivos JSON versionados.
O pipeline só lê os arquivos; nunca chama IA.

## Onde fica cada coisa

| O quê | Arquivo | Usado em |
|---|---|---|
| Fatos relevantes, comunicados, assembleias, regulamento, ofertas | `secoes/fiis/resumos/{TICKER}.json` → `documentos` → `"<id>": {data, tipo, titulo, resumo, refs?}` | Histórico (`historico_fundo` junta `resumo` e `titulo`) |
| Relatórios gerenciais mensais (desde jan/2022) | `secoes/fiis/acompanhamento/{TICKER}.json` → `meses` → `"AAAA-MM": {doc, indicadores, rendimentos[], locacoes[], outros_fatos[], gestor[], sem_texto?}` | Acompanhamento (`fundo["acompanhamento"]`) |

Código: `pipeline/fiis_resumos.py` (texto dos documentos, cópia local em `data/pipeline/fiis/documentos_pdf/{id}.bin`, baixada uma vez).

## Passo a passo no chat

1. Listar o que falta, com o texto:
   - documentos do Histórico: `PYTHONPATH=. python -m pipeline.fiis_resumos HGLG11 2026 --max 1500`
   - relatórios gerenciais: `PYTHONPATH=. python -m pipeline.fiis_resumos HGLG11 2026 --relatorios --max 6500`
   (`--todos` inclui os já resumidos). Gravar a saída num arquivo do scratchpad e ler.
2. Escrever os resumos num JSON de lote no scratchpad e juntar ao arquivo da seção com um script que faz `update` e reordena
   (um item por linha, para o diff ficar legível). Em JSON, `\b` de regex vira backspace: não usar barras invertidas no texto.
3. Rodar o pipeline (ou, para testar a tela, gravar só a chave no JSON do fundo em `site/dados/fiis/`).

## Regras de redação

- Português claro, frases curtas, números como estão no documento (R$/cota, %, m²), datas dd/mm/aaaa. Nada de recomendação.
- Relatório gerencial, com ênfase pedida pelo usuário em rendimentos, movimentos de locação e alterações de contrato:
  - `indicadores`: linha única com o que o relatório informa (vacância física e financeira, WALE, nº de imóveis e locatários, aluguel médio,
    alavancagem, P/VP ou cotas, DY). Só o que está no documento; nada calculado.
  - `rendimentos`: rendimento anunciado e data de pagamento; resultado e receita por cota; cada efeito não recorrente com valor; reserva.
  - `locacoes`: "Imóvel: entrada/saída/expansão/renovação/revisional de X (área)", vacância do mês, movimentos já mapeados.
  - `outros_fatos`: compras, vendas (preço, lucro, TIR), obras e avanço, emissões, dívida (volume, taxa, prazo), assembleias, troca de gestor.
  - `gestor`: guidance, projeções de vacância, opiniões e justificativas — sempre separado dos fatos.
- Documento do Histórico: o que o documento diz (o quê, quanto, quando, consequência), 1 a 4 frases; `refs` liga ao acontecimento anterior.
- PDF sem texto (relatório montado só com imagens, como os da Pátria de ago/2024 a abr/2025): marcar `"sem_texto": true` e aproveitar só o
  que houver em texto (ex.: série de resultado por cota do gráfico). Ler esses exige renderizar a página em imagem (pymupdf) ou OCR.

## Formatos dos relatórios do HGLG11 (para achar as páginas)

- CSHG (até jul/2024): "Comentários do Gestor" na pág. 2, continua na pág. 3 sem título; seções 1. Comentários, 2. Comercial, 3. Técnico,
  4. RI. `texto_relatorio` pega a página marcada e a seguinte e tira o aviso legal repetido.
- Pátria 1ª versão (ago/2024 a abr/2025): quase tudo em imagem; só nov/2024 tem texto.
- Pátria padronizado (mai/2025 em diante): "Comentários da Gestão (1/3…)" com RESULTADO & RENDIMENTOS, MOVIMENTAÇÕES DE LOCATÁRIOS,
  DESENVOLVIMENTO, ALAVANCAGEM; a partir de 2026 "Destaques do mês"/"Principais atualizações".
- O mês de referência no Fundos.NET às vezes vem errado (relatório de ago/2022 com referência 09/09/2022): usar o mês escrito no relatório.
