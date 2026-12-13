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

## 4. Diretores (parte nova, a construir depois das subseções da aba Negócio) — pedido em 13/12/2026
- **Perfis**: cada diretor e conselheiro relevante: cargo, currículo, por onde passou, tempo de casa, remuneração (itens 7 e 8 do FRE).
- **Comentários**: leitura dos resultados pela diretoria a cada trimestre (item 2 do FRE e releases) somada ao panorama de cada
  teleconferência de resultados.

## Próximas etapas do método (a definir com o usuário)
- Riscos e regulação (itens 1.6, 1.8 e 4.1 a 4.3, com a regulação num bloco próprio).
- Management e governança (controle, ASG 1.9, acordos de acionistas 1.13, histórico de decisões); ver parte 4.
- Qualidade dos números (margens, retorno, endividamento, geração de caixa ao longo do tempo).
