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

## Próximas etapas do método (a definir com o usuário)
- Plano de negócios, principais clientes, fatores de risco.
- Management e governança (controle, administração, remuneração, histórico de decisões).
- Qualidade dos números (margens, retorno, endividamento, geração de caixa ao longo do tempo).
