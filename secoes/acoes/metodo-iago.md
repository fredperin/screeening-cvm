# Método IAgo — avaliação da qualidade de empresas

Objetivo (pedido em 13/12/2026): ao final, transformar este método numa skill/agente chamado **IAgo**, que ajuda a avaliar a
**qualidade das empresas, dos negócios e do management** e mantém essas avaliações atualizadas. Até lá, cada etapa construída no
chat de Ações registra aqui o critério decidido. A skill só é criada quando o usuário pedir.

Princípios herdados da plataforma: número igual ao da fonte (ITR/DFP/FRE da CVM); nada de números "ajustados" de release
(EBITDA ajustado, lucro recorrente); leitura dos dados, não recomendação de compra ou venda; texto gerado por IA sempre
identificado, com a fonte e a versão do documento.

## 1. Trajetória (aba Negócio › Sobre a empresa) — definido em 13/12/2026

- **Fonte:** item 1.1 "Histórico do emissor" do Formulário de Referência mais recente (anotar ano, versão e data de entrega).
- **Formato:** linha do tempo cronológica, um marco por data (ano, década ou período), em `conteudo/trajetorias/{TICKER}.md`
  (`- <data> | <texto>`), com os fatos-chave em negrito. O texto original do formulário fica recolhido abaixo.
- **Manter** só o que explica como a empresa chegou até hoje: fundação e negócio original; mudanças de foco do negócio; entrada
  em segmentos/produtos novos; aquisições, vendas e fechamentos de unidades; internacionalização; mudanças de controle e de
  estrutura acionária; ofertas de ações, emissões de dívida relevantes e reestruturações; crises e como afetaram a empresa;
  tentativas que deram errado; capacidade de produção; resultado do último ano quando mostra uma virada (ex.: prejuízo e baixas).
- **Descartar:** adjetivos e autoelogio ("referência", "excelência"), prêmios e certificações, cultura e valores, ações de
  pandemia sem efeito no negócio, iniciativas genéricas de eficiência, e qualquer número ajustado (EBITDA ajustado etc.).
- **Não acrescentar** nada que não esteja no documento (sem explicações próprias sobre materiais, mercados etc.).
- **Números:** como a empresa informou no formulário, citados como dela ("segundo a empresa").
- **Atualização:** refazer quando sair FRE de ano novo ou quando uma versão nova mudar o item 1.1.

## 2. Negócio (aba Negócio › Negócio) — definido em 13/12/2026

- **Fonte:** itens 1.2 (atividades), 1.3 (segmentos, com a tabela de receita e resultado), 1.4 (produção, distribuição, mercados,
  sazonalidade, insumos) e, para localizar fábricas, 4.1 (fatores de risco costumam listar as cidades das fábricas).
- **Formato:** `conteudo/negocio/{TICKER}.md`, sempre os mesmos blocos e na mesma ordem:
  1. **Em uma frase** — o que vende, para quem e onde; mudanças recentes de perfil.
  2. **Unidades de negócio** — tabela: unidade | o que vende | para quem / canal (com números de clientes, pontos de venda etc.).
  3. **Receita e resultado por segmento** — a tabela oficial do item 1.3 (R$ mil, dois anos); % da receita e margem são cálculos
     do site. Dizer quantos segmentos a empresa divulga e citar pesos que aparecem só no texto, sem fazer contas para separar
     unidades. Destacar baixas de ativos e outros itens que distorcem o resultado. Ler: qual segmento dá o lucro.
  4. **Onde produz** — mapa: uma linha por unidade (país ISO, cidade, tipo, latitude e longitude da cidade, situação, o que faz).
     Tipos: fundição/fábrica principal, motores/montagem/equipamentos, centro de distribuição, bioplanta, escritório comercial
     (criar tipos novos conforme o setor). Unidades em construção entram com a situação "em construção".
  5. **Mercado e concorrência** — de que ciclo depende, contra quem compete, barreiras e duração das relações com clientes,
     participação de mercado informada, concentração de clientes.
  6. **Insumos e custos** — principais matérias-primas, como se forma o preço, exposição ao câmbio, energia, dependência de
     fornecedores.
  7. **Sazonalidade** — por unidade.
  8. **Como funciona cada operação** — detalhado, uma parte por vertical (processo produtivo passo a passo, produtos, acordos
     com parceiros, destino da produção), para quem quiser aprofundar.
- **Descartar:** adjetivos e autoelogio, contexto macro genérico (população mundial, dados do agro etc.), números ajustados.
- **Não acrescentar** fatos que não estão no formulário (conferir exemplos e detalhes técnicos antes de publicar).
- Os textos originais do formulário ficam recolhidos no fim da subseção.

- **Receita por país** (item 1.7): pelo país do **cliente**, não da fábrica; tabela com regiões e países, % e variação calculados
  pelo site; o mapa tem o modo "Receita por país" (cor pela participação). Mostra de que economias o resultado depende.
- **Patentes e marcas** (item 1.6, quadro de dependência de patentes e marcas): agrupar as patentes pela tecnologia que protegem e
  dizer onde está a diferenciação frente aos concorrentes; separar registros de pedidos; listar as marcas por negócio.

## 3. Plano de negócios (aba Negócio › Plano de negócios) — definido em 13/12/2026
Fontes: itens 1.11 a 1.15, 2.10, 3.1, 3.2 e 4.1 (covenants) do Formulário de Referência. Blocos fixos:
1. **Em uma frase**: para onde a empresa quer crescer e com que dinheiro.
2. **Contratos novos e receitas projetadas**: tabela (fato relevante, o que foi contratado, começo, receita no pico); deixar claro
   que são projeções da empresa e se ela informa desvio (item 3.2).
3. **Investimentos (capex)**: realizado dos dois últimos anos e orçamento do ano, por finalidade (expansão × manutenção × outros);
   variação calculada pelo site.
4. **Pesquisa e novos produtos**: gasto em P&D, patentes pedidas e projetos pela maturidade (TRL) quando a empresa informa.
5. **Aquisições, vendas e mudanças no negócio**: o que mudou nos últimos três anos (fatos antigos ficam na Trajetória).
6. **Como o plano será financiado**: fonte dos recursos, dívida, covenants e restrições (waivers, garantias, limite de dividendos).
Mesmo formato de arquivo do Negócio (conteudo/plano/{TICKER}.md), com tabelas "Colunas: a | b | c".

## 3b. Principais clientes (aba Negócio › Principais clientes) — definido em 13/12/2026
Fontes: itens 1.4 (canais), 1.5 (clientes acima de 10%), 2.1 (adiantamentos, provisão), 3.1 (clientes citados em fatos relevantes)
e 4.1 (riscos ligados a clientes). Blocos fixos:
1. **Em uma frase**: quão concentrada é a receita e quanto poder os clientes têm.
2. **Concentração da receita**: tabela do item 1.5 e variação de cada cliente contra os demais (cálculos do site).
3. **Quem são os clientes, por negócio**: tipo de cliente, canais, número de clientes ou pontos de venda; nomes **só quando a
   empresa os divulga** (fatos relevantes, formulário); nunca deduzir quem é o "Cliente A".
4. **Como é a relação**: duração, troca de fornecedor, entrega, adiantamentos, repasse de custos, risco de crédito.
5. **O que pode dar errado com os clientes**: perda de cliente grande, pressão de preço, recall, mudança de tecnologia.
Arquivo: conteudo/clientes/{TICKER}.md, mesmo formato dos outros blocos.

## 3c. Riscos e regulação (aba Negócio › Riscos e regulação) — definido em 13/12/2026
Fontes: itens 1.6 e 1.8 (regulação no Brasil e no exterior), 4.1 a 4.3 (riscos, os cinco principais, riscos de mercado), 4.4, 4.5 e
4.7 (processos e contingências). Blocos fixos:
1. **Em uma frase**: os riscos que mais pesam hoje e no longo prazo, e se o setor é regulado.
2. **Os cinco principais riscos, segundo a empresa** (item 4.2): tabela com o risco e o que significa na prática.
3. **Dívida e limites dos contratos**: covenants, waivers (tabela dos limites por período), garantias e restrições a dividendos e
   recompras.
4. **Riscos do negócio**: ciclo, tecnologia, operação, estratégia, baixas de ativos, pessoas, exterior, fornecedores.
5. **Riscos de mercado**: câmbio, insumos e energia, juros e crédito, com as sensibilidades que a empresa informa.
6. **Regulação**: se é setor regulado (concessão, tarifa) ou não; licenças; meio ambiente e passivos; regras que valem para os
   clientes; comércio internacional; carbono.
7. **Processos e contingências**: tabela por natureza (processos, valor, provisão), perda possível e remota, acordos com o
   Ministério Público, heranças de aquisições.
8. **Acionistas e dividendos**: controle, grandes acionistas e limites à distribuição.
- Descartar texto genérico de lei (como funciona o licenciamento em geral, multas máximas da lei) e ficar com o que é **da empresa**:
  valores, unidades, prazos, acordos.
- Em setores regulados (elétricas, saneamento, telecom, saúde, bancos), o bloco Regulação ganha peso: concessões, revisões
  tarifárias e regras do regulador (a detalhar setor a setor).
Arquivo: conteudo/riscos/{TICKER}.md.

## 4. Management (aba própria, ao lado de Negócio) — estrutura definida em 13/12/2026
Subseções: **Governança**, **Diretores e conselheiros**, **Remuneração**. Os comentários da administração ficam na aba **Comentários**, ao lado.

### 4a. Governança — definido em 13/12/2026
Fontes: itens 1.9 (ASG), 1.13 (acordos), 5.3 e 5.4 (integridade e mudanças), 6 (acionistas e grupo), 7.1 a 7.7 (órgãos,
composição, comitês, relações familiares, seguros), 9 (auditor) e 11 (partes relacionadas). Blocos fixos:
1. **Em uma frase**: quem manda de fato, qualidade da estrutura formal e o fato mais relevante recente.
2. **Quem são os donos**: tabela de acionistas relevantes, base acionária, controle e acordos, tipo de ação (voto).
3. **Conselho de administração**: tabela (nome, cargo, desde quando, vínculo informado). **Leitura**: independência de fato contra a
   classificação da empresa (vínculo com acionistas relevantes, governo, ex-executivos), diversidade.
4. **Comitês e conselho fiscal**: o que cada um faz e quem coordena; quem elegeu o conselho fiscal; autoavaliação.
5. **Diretoria executiva**: tabela (nome, cargo, desde quando, de onde veio); destacar trocas recentes e acúmulos de cargo.
6. **Controles, auditoria e conflitos**: auditor e rodízio, honorários de outros serviços, integridade, partes relacionadas, D&O.
7. **Grupo** (controladas e participações não integrais) e **Indicadores ASG** (tabela de três anos do item 1.9; dizer se o
   relatório é auditado).
- Nomes e cargos de administradores podem aparecer (são públicos no formulário); **nunca CPF**, data de nascimento ou endereço.
- A classificação "independente" é sempre a da empresa; a leitura aponta vínculos, sem julgar a pessoa.
Arquivo: conteudo/governanca/{TICKER}.md → site/dados/governanca_ia/{id}.json.

### 4b. Diretores e conselheiros — definido em 13/12/2026
Fontes: itens 7.3 (administradores e conselho fiscal) e 7.4 (membros de comitês). Blocos fixos:
1. **Em uma frase**: quem toca a empresa, há quanto tempo, de onde veio, e o peso dos acionistas nas cadeiras.
2. Listas enxutas ("Pessoas: Nome | Cargo | Desde") por grupo: **Diretoria executiva**, **Conselho (titulares)**,
   **Conselho (suplentes)**, **Conselho fiscal**, **Membros dos comitês que não são conselheiros**. O nome abre uma janela
   (70% da tela, fundo desfocado) com o currículo.
2b. Bloco **Currículos** (não aparece na página, só na janela): "### Nome", "Formação: ...", linhas
   "- período | empresa | cargo e principais feitos" do mais antigo ao mais recente ("—" sem data no formulário, "atual" quando
   ainda ocupa), e "Destaques: ..." só com o que o formulário diz. Formação = curso informado; sem curso, a profissão informada.
3. **Leitura**: experiência de casa da diretoria, trocas no comando, quantas pessoas vêm de cada acionista relevante (contar pelos
   vínculos escritos no formulário, como cálculo do site), pessoas do governo, condenações e relações familiares (7.5).
- Trajetória só com o que está no formulário, sem completar datas nem cargos por conta própria; na lista, o vínculo com acionista
  ou governo aparece na Leitura.
- Nunca CPF, data de nascimento nem idade.

### 4c. Remuneração — definido em 13/12/2026
Fonte: item 8 (8.1 política; 8.2 total por órgão, 3 anos + proposta do ano; 8.3 bônus alvo/máximo/pago; 8.4 e 8.9 a 8.11 plano de
ações; 8.13 ações detidas; 8.15 maior/média/menor; 8.16 indenizações), mais o lucro líquido da DFP para comparar. Blocos fixos:
Em uma frase; Quanto custa a administração (com lucro líquido); Do que é feita a remuneração da diretoria; Bônus por metas: alvo e
pago (pago ÷ alvo, cálculo do site); Quanto ganha cada um; Alinhamento com o acionista (ações detidas, plano, saída); Leitura
(remuneração × resultado, custo das trocas, alinhamento).
- Valores em R$ milhões com uma casa; nas tabelas usar hífen comum para negativos (o alinhamento numérico depende disso).

### 4d. Comentários (aba própria, ao lado de Management) — definido em 13/12/2026 (reorganizado no mesmo dia)
Um conjunto de 4 blocos **por período**, com títulos "PERÍODO › Bloco" (ex.: "3T26 › Resumo", "2025 › Números"); no site, no canto
superior esquerdo, um seletor Anual/Trimestral e uma lista única com os períodos daquele tipo (mais recente primeiro).
1. **Resumo**: o período em poucas linhas, incluindo a leitura (o que melhorou, o que piorou, o que a diretoria avisa).
2. **Números**: receita, margem bruta, EBITDA oficial (EBIT + D&A), lucro, caixa das operações, capex e dívida líquida (cálculo do
   site) contra o mesmo período do ano anterior, com variação (cálculo do site). Tirados do JSON publicado da empresa, os mesmos das
   abas Resultados e Indicadores. Margem em p.p.; variação "—" quando o sinal muda.
3. **Comentários**: o que a diretoria disse (trimestres: apresentações de resultados enviadas à CVM, IPE "Apresentações a
   analistas", baixando só as do ano e avisando o usuário; ano: item 2 do Formulário de Referência).
4. **Promessas e entregas**: tabela "Promessa | Quando | Meta | Entregue até o período", com nota quando a meta muda de nome.
- Números "ajustados" (EBITDA ajustado, alavancagem sobre ele) não entram; se a diretoria disser que um efeito é pontual, registrar.
- Transcrição de teleconferência só se o usuário aprovar, como fonte da empresa e sinalizada.
- **Leitura para o IAgo** (em todas as subseções de Management): alocação de capital, cumprir o que promete, alinhamento, estabilidade.

## 5. Como executar (lições práticas da TUPY3) — registrado em 13/12/2026
**Documentos (consultas à CVM só com autorização do usuário, poucas e espaçadas, avisando):**
- Links já estão no site: `site/dados/eventos/{ID}.json` (ou o publicado `dados/eventos/{ID}.json`). Formulário de Referência:
  categoria FRE, versão mais recente; apresentações: IPE "Apresentações a analistas" com o resultado de cada trimestre.
- Salvar cada download numa pasta própria no scratchpad; extrair texto com pypdf (`--- pag N` separando páginas) e trabalhar sobre o
  texto. Itens do FRE v11: 1 (negócio, 1.6 e 1.8 regulação), 2 (comentários dos diretores), 4 (riscos), 7 (administração; 7.3/7.4
  currículos), 8 (remuneração), 6 (acionistas).
- Números do quadro "Números" vêm do JSON publicado da empresa (`dados/empresas/{ID}.json`, séries `anual`/`trimestral`), os mesmos
  das abas Resultados e Indicadores. Contas detalhadas da DRE/DFC (ex.: "Outras despesas", ajustes da DFC) estão nos zips já baixados
  em `data/raw/` (`pipeline.cvm_lote.RAW_DIR`), sem consulta nova.

**Arquivos e geração:**
- Conteúdo em `conteudo/<pasta>/{ID}.md` (pastas: negocio, plano, clientes, riscos, governanca, diretores, remuneracao, comentarios;
  trajetória em `conteudo/trajetorias/`). Cabeçalho: `# Título`, `Fonte: ...`, `Atualizado em: AAAA-MM-DD`; cada bloco começa com `## `.
- Gerar: `python -X utf8 -c "from pipeline.resumos import gerar_negocios as g; g()"` → `site/dados/<pasta>_ia/{ID}.json`.
- Tabelas: linha `Colunas: a | b | c` e linhas `- a | b | c`. Coluna vira numérica (alinhada à direita) só se TODAS as células forem
  números: usar hífen comum "-" para negativos (nunca "−"), nada de palavras ("até", "cerca de") nas células numéricas; "p.p." é aceito.
  Use "—" para vazio.
- Listas de pessoas: bloco `Pessoas: Nome | Cargo | Desde`; currículos no bloco `## Currículos` (`### Nome`, `Formação:`,
  `- período | empresa | cargo e feitos`, `Destaques:`). Sem CPF, data de nascimento ou idade.
- Comentários: títulos "PERÍODO › Bloco" (3T26 › Resumo, 2025 › Números...), períodos do mais recente ao mais antigo.
- Itálico com asterisco único NÃO aparece no site: usar aspas ("ajustado", "impairment"). Negrito `**...**` funciona.
- Colunas de anos/períodos sempre do mais recente para o mais antigo (ex.: 2026 | 2025 | 2024 | 2023).

**Conferência local (site `rv-mapp`, porta 8765):**
- Testar numa aba nova do navegador (a aba "seed" é do usuário). Para pegar o app.js novo:
  `await fetch('assets/app.js?v=__VERSAO__',{cache:'reload'}); location.reload()`.
- Conferir: blocos aparecem, tabelas alinhadas sem estouro horizontal, links dos currículos abrem a janela.
- `python -X utf8 -m pipeline.teste_telas` (rodar em segundo plano, ~4–5 min); os 17 avisos de gráficos do FRED são esperados.

**Publicação (só com aprovação do usuário):** a pasta de trabalho fica num ramo com mudanças não publicadas de outros chats; nunca
`git add`/`commit` direto. Montar o commit sobre `origin/main` com um índice temporário:
1. `git fetch origin`; `export GIT_INDEX_FILE=<scratchpad>/idx`; `git read-tree origin/main`.
2. Para cada arquivo: `h=$(python -c "<lê o arquivo e troca CRLF por LF>" arq | git hash-object -w --stdin)`;
   `git update-index --add --cacheinfo 100644,$h,<caminho>`.
3. Arquivos comuns com mudanças de outros chats (`site/assets/app.js`, skills): partir de `git show origin/main:<arquivo>` e aplicar só
   a própria mudança por script (troca exata com `assert` de ocorrência única); conferir que a parte própria ficou igual à local.
4. **No Git Bash, `git show origin/main:<caminho>` pode virar caminho do Windows e sair VAZIO**: usar `MSYS_NO_PATHCONV=1 git show ...`
   e conferir `wc -l` do resultado antes de indexar (em 13/12/2026 a skill de Ações foi publicada vazia por isso e restaurada).
5. `git diff --cached --stat origin/main` (conferir que só os arquivos esperados mudaram, sem apagar linhas a mais); `git write-tree`;
   `git commit-tree <árvore> -p origin/main -m "..."` (mensagem termina com a linha de coautoria); `git push origin <commit>:refs/heads/main`.
- Vão ao repositório só os `.md` de `conteudo/` (e código/método); os JSON de `site/dados/*_ia/` são gerados pelo pipeline no GitHub Actions.

## 6. Setor: Shoppings (MULT3 e ALOS3 feitas em 13/12/2026; IGTI3 pendente)
**Como o negócio funciona:** a empresa é dona (muitas vezes em condomínio com sócios) de shoppings e aluga lojas. O lojista paga o
**maior entre um aluguel mínimo e uma porcentagem das vendas**, mais condomínio e fundo de promoção; para entrar, paga a **cessão de
direito de uso** (luvas). Receitas complementares: **estacionamento**, serviços (administração para os sócios), **mídia** e
**desenvolvimento imobiliário** (torres e residenciais no entorno, próprios como na Multiplan ou por incorporadoras parceiras como na
Allos). Contratos de 5 anos regidos pelo art. 54 da Lei do Inquilinato (renovação compulsória e revisão do aluguel na Justiça).
Sazonalidade: 4º trimestre forte (Natal, aluguel em dobro em dezembro).

**Indicadores do setor (todos são medidas da empresa, citar como "segundo a empresa", nunca como número contábil):**
- vendas dos lojistas e **SSS** (vendas nas mesmas lojas); **SSR** (aluguel nas mesmas lojas) e o índice de reajuste (IGP-M, IGP-DI
  ou IPCA); **ocupação**; **custo de ocupação** (aluguel + encargos ÷ vendas); **inadimplência** líquida; **NOI** e margem NOI;
  **FFO**; EBITDA "ajustado" (não usar no lugar do oficial); ABL própria e total; valor justo das propriedades e cap rate das vendas.
- As apresentações comparam com trimestres **pro forma** e sem o aluguel linear, às vezes com recortes ("ex-Tijuca"): dizer isso no
  texto, sem explicar o que a fonte não explica.

**Onde estão os dados:** FRE 1.2 a 1.4 (portfólio, ABL, participação em cada shopping, concorrência), 1.5 (nenhum cliente passa de 10%),
2.1 (receita por segmento, covenants, dívida), 2.10 (projetos de curto prazo, multiuso, metas ASG), 4.1 a 4.4 (riscos, processos acima
de um valor de corte, às vezes sem totais agregados), 6 (acionistas e acordo de acionistas), 7 e 8 (como nas demais); apresentações
trimestrais para os indicadores acima e para as entregas (expansões, inaugurações, vendas de participação).

**Blocos extras da página:**
- Mapa `## Onde estão os shoppings` (mesmo formato de "Onde produz"): `- BR | Nome (Cidade) | tipo | lat | lon | operando | texto`, com os
  tipos `shopping`, `outlet`, `escritorios` e `residencial` (em `TIPOS_UNIDADE` do app.js). Coordenadas aproximadas pela cidade.
- Negócio: tabela de comparação com os pares (shoppings, ABL própria, ABL total, participação média), "Como se forma o aluguel" e
  "Desenvolvimento imobiliário no entorno".
- Plano: tabela de **compras e vendas de participações** (data, shopping, fatia), como no formulário.
- Comentários: notas sobre EBITDA oficial × ajustado quando a diferença for grande e a fonte não explicar.

**Cuidados com os números do site neste setor:**
- **Capex:** a série automática só soma imobilizado e intangível; nos shoppings, o investimento está em **propriedades para
  investimento** (linhas "Aquisição/Pagamentos para aquisição de propriedades para investimento" da DFC; na Iguatemi, "Aquisições de
  Ativo Não Circulante"). Nos textos, somar as três linhas da DFC como "cálculo do site" (pendência do site: incluir na série).
- **Dívida:** a Allos registra empréstimos, financiamentos e debêntures em **"outras obrigações"** (2.01.05.02.05 e 2.02.02.02.07); a
  série de dívida bruta do site sai zerada e a dívida líquida e o EV saem errados (pendência do site). Nos textos, calcular com as
  contas certas e avisar.
- Conferir item a item o que não está no formulário nem nas apresentações (ex.: causas de variações, origem de executivos): na Allos,
  várias frases "óbvias" do setor não estavam nas fontes e foram retiradas.

## Próximas etapas do método (a definir com o usuário)
- Management: atualizar os trimestres a cada resultado novo (parte 4d).
- Qualidade dos números (margens, retorno, endividamento, geração de caixa ao longo do tempo).

## Projeto da skill IAgo (guardado em 13/12/2026 — desenvolver por partes, sem pressa)
**Escopo (13/12/2026): agente completo de investimentos**, com conhecimento de **Ações, FIIs, Economia (macro e juros) e ETFs**.
Este documento cobre a parte de **Ações**. As demais partes nascem nos chats de cada seção (FIIs no chat de FIIs; economia e juros
nos chats de Macro e Juros e Internacional; ETFs ainda sem seção no site) e, quando a skill for criada, passam a viver juntas numa
pasta comum (sugestão: `secoes/iago/`, um arquivo por classe de ativo), organizada pelo chat Geral.

Objetivo: a página da Tupy é o **modelo**; a skill IAgo lê o Formulário de Referência de cada empresa selecionada (~80, lista a
definir pelo usuário) e monta a página no mesmo formato, e depois a mantém atualizada.

**Princípio: aprendizado, não produção em massa.** O usuário quer usar o projeto como fonte de aprendizado sobre cada setor. Por isso:
- O trabalho anda **um setor por vez**, no ritmo do estudo do usuário; cada lote é um setor, feito aqui no chat (assinatura, sem API
  paga), discutindo o que importa naquele setor antes de escrever.
- A skill ganha **profundidade por setor**: para cada setor, uma parte própria do método com
  - como o negócio funciona e como se ganha dinheiro nele (cadeia, preço, custo, ciclo);
  - os indicadores que importam (ex.: mineração: produção, custo C1, preço realizado; shoppings: vendas/m², ocupação; elétricas:
    RAP, contratos, hidrologia; varejo: vendas mesmas lojas; saneamento: base de ativos regulatória, tarifa);
  - onde esses dados aparecem no FRE, no ITR/DFP e nos dados operacionais oficiais;
  - riscos e regulação típicos do setor;
  - blocos extras da página próprios do setor, sem mudar a estrutura comum.
- Bancos têm modelo próprio (outro formulário e outro negócio).

**Etapas** (cada uma só quando o usuário pedir):
1. Fechar o modelo: Riscos e regulação na Tupy.
2. Criar a skill IAgo (estrutura comum + conferência automática: todo número dos textos tem de aparecer no formulário ou ser
   "cálculo do site").
3. Setor piloto, depois os demais setores, um a um, registrando aqui a parte de cada setor.
4. Atualização: fila no pipeline (fato relevante ou FRE novo de uma empresa selecionada → entra na fila com o motivo); a skill,
   chamada no chat ou por rotina agendada, atualiza só o que mudou (contrato novo → Plano; compra/venda → Trajetória e Negócio;
   FRE novo → página inteira) e mostra a versão do formulário em que cada página se baseia.
5. Depois: parte de Diretores e Management (ver parte 4).
