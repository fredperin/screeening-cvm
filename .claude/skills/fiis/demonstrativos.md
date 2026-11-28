# Demonstrativos financeiros dos FIIs (DRE, balanço e DFC)

Só para os fundos **acompanhados** (`acompanhados` em `secoes/fiis/setores.json`); não para a indústria inteira (decisão do usuário,
2026-11-28). HGLG11 foi o fundo de teste.

## Como funciona
- `pipeline/fiis_dfs.py` (chamado no fim de `pipeline/fiis.py`; à mão: `py -m pipeline.fiis_dfs HGLG11`).
- Índice: CVM `dados/FII/DOC/DFIN/DADOS/dfin_fii_{ano}.csv` (desde 2016; até ~2023 a coluna é `CNPJ_Fundo`, depois
  `CNPJ_Fundo_Classe`): link do PDF no Fundos.NET e parecer do auditor. Só exercícios encerrados em 31/12 (demonstrações especiais,
  como a de troca de administrador, ficam de fora).
- PDF baixado uma vez (`data/pipeline/fiis/dfs/{id}.pdf`); vem protegido (AES): precisa de `pypdf` e `cryptography`.
- Páginas achadas pelo título ("Balanços patrimoniais", "Demonstrações dos resultados", "Demonstrações dos fluxos de caixa"); o balanço
  fica até 3 páginas antes da DRE.
- Leitura:
  - **DRE e DFC**: uma coluna; os dois últimos números da linha são ano e ano anterior (a coluna "Nota" fica antes). Rótulo quebrado em
    duas linhas é juntado quando a continuação começa em minúscula, é curta (ex.: "CRI") ou a linha anterior termina em hífen.
  - **Subtotais da DRE detectados sozinhos**: linha cujo valor é a soma das linhas seguintes nas duas colunas (cabeçalho de grupo com valor).
  - **Balanço em duas colunas** (ativo | passivo na mesma linha): blocos separados por 2+ espaços; lado decidido pela posição do rótulo
    em relação ao título "Passivo"; valores contados do fim (ano, % PL, ano anterior, % PL). Linhas sem padrão entram em "outros"
    (diferença para o total).
- **Conferência** (o ano só vai para o site se fechar): DRE = soma das linhas igual ao lucro líquido do PDF; balanço = ativo = passivo + PL;
  DFC = FCO + FCInv + FCFin = variação do caixa. Ano que não fecha (ou página em imagem) vem da coluna "ano anterior" do PDF seguinte.
- Saída: `site/dados/fiis/dfs/{TICKER}.json` → `anos[ano] = {dre, bp, dfc, fonte, parecer, link, entrega, layout}` e `avisos`.

## Linhas resumidas (decididas com o usuário)
- **DRE**: receita de aluguéis (com PDD); multas contratuais (linha própria desde 2026-11-28: no HGLG11 somaram R$ 115 mi em 2020); despesas com imóveis; **= resultado de propriedades**; venda de imóveis; SPEs;
  correção das obrigações por aquisição de imóveis; ajuste a valor justo dos imóveis; aplicações financeiras; **= resultado do fundo antes
  das despesas**; despesas do fundo (▸ abre: taxa de administração, performance, consultoria, auditoria e custódia, taxas B3/CVM, outras);
  **= lucro líquido**; lucro sem o ajuste a valor justo.
- **Balanço**: caixa e liquidez; aplicações imobiliárias (FII, CRI, LCI); imóveis; SPEs; outros ativos; ativo total; obrigações por
  aquisição de imóveis; securitização; rendimentos a distribuir; outros passivos; passivo total; PL; dívida = aquisição + securitização.
- **DFC**: FCO (aluguéis recebidos; outras receitas e despesas = FCO − aluguéis); FCInv (compra de imóveis; venda de imóveis; outros =
  diferença); FCFin (rendimentos pagos; emissão de cotas; outros = diferença); variação e saldo do caixa.
- Formatação igual à das ações/bancos (`tabelaDF`: árvore com ▸, Expandir, (%), ∆P). Últimos 4 anos com seletor "Até" para anos anteriores.

## Mapear um layout novo (IA no chat, regras no pipeline)
Quando o pipeline avisar "layout não reconhecido" ou "não fecha com os totais do PDF" para um fundo acompanhado:
1. Abrir o PDF (`data/pipeline/fiis/dfs/{id}.pdf`) e ler as páginas da DRE, do balanço e da DFC (`paginas_texto` + `achar_paginas`).
2. Comparar os rótulos com o padrão existente em `secoes/fiis/padroes_dfs.json`. Se for o mesmo modelo com rótulos novos, acrescentar as
   expressões no layout existente; se for outro modelo, criar um layout novo com `identifica` (texto que só esse modelo tem).
3. Expressões são aplicadas sobre o rótulo **sem acento e em minúsculas**; a primeira que casa vence. No JSON, `\b` precisa ser escrito
   `\\b` (senão vira backspace — erro já cometido em 2026-11-28).
4. Rodar `py -m pipeline.fiis_dfs TICKER` até não sobrar aviso de "não fecha"; registrar abaixo o layout e as particularidades.

## Layouts conhecidos
- **propriedades_para_investimento** — HGLG11, 2016–2025 (Credit Suisse Hedging-Griffo até 2024, Banco Genial depois; mesmo modelo).
  Particularidades: balanço de 2016, 2017 e 2019 é imagem (sem texto) → 2017 e 2019 vêm do PDF seguinte, 2016 fica sem balanço;
  DFC de 2025 tem R$ 1.353,5 mi que as linhas não detalham (provável integralização de cotas em imóveis na emissão de nov/25) → aparece em
  "outros" do FCInv e do FCFin; títulos públicos (LFT) até 2021; "Despesa financeira com obrigações por aquisição de imóvel" até 2017.
