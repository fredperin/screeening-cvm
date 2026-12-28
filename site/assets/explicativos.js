"use strict";
/* Textos dos botões "ⓘ" de cada gráfico: o que o indicador mede, como é montado e de onde vem.
   Edite à vontade: cada chave é usada por um ou mais gráficos (atributo data-info do painel). */
window.EXPLICATIVOS = {
  ipca: {
    titulo: "IPCA — Índice Nacional de Preços ao Consumidor Amplo",
    html: `<p>É a <b>inflação oficial do Brasil</b>, usada pelo Conselho Monetário Nacional para a meta de inflação
      (meta contínua de 3% ao ano, com tolerância de 1,5 ponto para cima ou para baixo). Calculado pelo <b>IBGE</b>.</p>
      <h4>Como é montado</h4>
      <ul>
        <li><b>Quem:</b> famílias com renda de 1 a 40 salários mínimos, em 16 áreas (10 regiões metropolitanas mais Brasília,
          Goiânia, Campo Grande, Rio Branco, São Luís e Aracaju).</li>
        <li><b>O quê:</b> cerca de 380 subitens de consumo, com pesos tirados da Pesquisa de Orçamentos Familiares (POF).
          Os pesos se ajustam todo mês conforme os preços relativos mudam.</li>
        <li><b>Grupos (peso aproximado):</b> Alimentação e bebidas (~21%), Transportes (~20%), Habitação (~15%),
          Saúde e cuidados pessoais (~14%), Despesas pessoais (~10%), Educação (~6%), Comunicação (~5%), Vestuário (~5%)
          e Artigos de residência (~4%).</li>
        <li><b>Coleta:</b> preços do primeiro ao último dia do mês de referência; divulgação por volta do dia 10 do mês seguinte.</li>
      </ul>
      <h4>No gráfico</h4>
      <p>Barras: variação do mês. Linhas: acumulado em 12 meses (produto das 12 últimas variações) e média de 3 meses anualizada
        (veja o explicativo próprio). <b>IPCA-15:</b> mesma metodologia, mas com coleta do dia 16 do mês anterior ao dia 15 do mês
        de referência — funciona como prévia do IPCA.</p>
      <p class="sub">Fonte: IBGE, série 433 do SGS do Banco Central.</p>`,
  },
  nucleos: {
    titulo: "Núcleos de inflação do IPCA",
    html: `<p>Os núcleos tentam separar a <b>tendência</b> da inflação dos choques passageiros (alimentos in natura, combustíveis,
      energia, reajustes de preços administrados). São calculados pelo <b>Banco Central</b> a partir dos subitens do IPCA, e o Copom
      acompanha especialmente a média deles.</p>
      <h4>Cada núcleo</h4>
      <ul>
        <li><b>EX0 (exclusão):</b> retira alimentação no domicílio e preços monitorados (energia, combustíveis, planos de saúde,
          tarifas públicas etc.).</li>
        <li><b>EX2 e EX3 (exclusão):</b> ficam basicamente com os serviços e os bens industriais "subjacentes", deixando de fora os
          itens mais voláteis (alimentos e energia); o EX3 é o recorte mais restrito.</li>
        <li><b>MS (médias aparadas com suavização):</b> descarta, a cada mês, as variações extremas dos dois lados da distribuição
          (cerca de 20% do peso em cada ponta) e distribui ao longo de 12 meses os itens com reajuste concentrado.</li>
        <li><b>DP (dupla ponderação):</b> reduz o peso dos itens mais voláteis, combinando o peso do IPCA com o inverso da
          volatilidade de cada item.</li>
        <li><b>P55 (percentil 55):</b> a variação que fica no percentil 55 da distribuição ponderada das variações dos subitens.</li>
      </ul>
      <p><b>Média dos 5 núcleos</b> (EX0, EX3, MS, DP e P55): média simples mês a mês, calculada por este site — é a medida de
        tendência que o Banco Central costuma citar.</p>
      <p class="sub">Fonte: Banco Central (SGS: EX0 11427, EX2 27838, EX3 27839, MS 4466, DP 16122, P55 28750).</p>`,
  },
  mm3: {
    titulo: "Média de 3 meses anualizada",
    html: `<p>Mostra o <b>ritmo recente</b> da inflação em termos anuais. O acumulado em 12 meses demora a reagir; esta medida
      responde em 3 meses.</p>
      <h4>Conta</h4>
      <p>Acumula as variações dos últimos 3 meses e eleva à 4ª potência (4 trimestres no ano):
        <code>[(1+m₁)·(1+m₂)·(1+m₃)]⁴ − 1</code>.</p>
      <h4>Cuidado</h4>
      <p>É calculada <b>sem ajuste sazonal</b>. Meses com sazonalidade forte (educação e IPTU no início do ano, alimentos na
        entressafra, reajustes concentrados) inflam ou reduzem a leitura. Compare com o mesmo período de anos anteriores, ou
        prefira os núcleos, que já tiram parte desse efeito.</p>
      <p class="sub">Fonte: Cálculo do site a partir das séries mensais do IBGE (IPCA) e da FGV (IGP-M, INCC), via SGS do Banco Central.</p>`,
  },
  igpm: {
    titulo: "IGP-M — Índice Geral de Preços do Mercado",
    html: `<p>Índice da <b>FGV</b> que mistura preços no atacado, no varejo e na construção. Muito usado para reajustar
      <b>aluguéis</b> e contratos antigos (energia, telefonia, concessões).</p>
      <h4>Como é montado</h4>
      <ul>
        <li><b>IPA-M — preços ao produtor (60%):</b> commodities agrícolas e minerais, matérias-primas e bens industriais.
          Por isso reage muito a <b>câmbio e commodities</b> (minério, petróleo, soja, milho, carnes).</li>
        <li><b>IPC-M — preços ao consumidor (30%).</b></li>
        <li><b>INCC-M — custo da construção (10%).</b></li>
        <li><b>Coleta:</b> do dia 21 do mês anterior ao dia 20 do mês de referência; divulgação no fim do mês, com prévias decendiais.</li>
      </ul>
      <p class="sub">Fonte: FGV, série 189 do SGS do Banco Central.</p>`,
  },
  incc: {
    titulo: "INCC — Índice Nacional de Custo da Construção",
    html: `<p>Índice da <b>FGV</b> que mede o custo de construir habitações. Corrige o saldo de <b>imóveis comprados na planta</b>
      durante a obra e serve de termômetro de custos para incorporadoras e construtoras.</p>
      <h4>Como é montado</h4>
      <ul>
        <li><b>Componentes:</b> materiais e equipamentos, serviços e mão de obra (este último com forte efeito dos dissídios
          da construção civil, concentrados em alguns meses do ano).</li>
        <li><b>Abrangência:</b> 7 capitais (São Paulo, Rio de Janeiro, Belo Horizonte, Salvador, Recife, Porto Alegre e Brasília).</li>
        <li><b>Versões:</b> INCC-DI (mês civil, mostrado aqui) e INCC-M (de 21 a 20, que entra no IGP-M com peso de 10%).</li>
      </ul>
      <p class="sub">Fonte: FGV, série 192 do SGS do Banco Central.</p>`,
  },
  pib_tri: {
    titulo: "PIB trimestral",
    html: `<p>Produto Interno Bruto: valor de tudo o que a economia produz. Calculado pelo <b>IBGE</b> nas Contas Nacionais
      Trimestrais, divulgadas cerca de 60 dias depois do fim do trimestre.</p>
      <h4>Como é montado</h4>
      <ul>
        <li><b>Ótica da produção:</b> agropecuária, indústria e serviços, mais impostos.</li>
        <li><b>Ótica da demanda:</b> consumo das famílias, consumo do governo, investimento (FBCF), exportações menos importações.</li>
      </ul>
      <h4>No gráfico</h4>
      <p>Barras: variação contra o trimestre anterior, <b>com ajuste sazonal</b>. Linha: acumulado em 4 trimestres contra os 4
        anteriores (a "variação em 12 meses" que o IBGE divulga). Os números passados são revisados a cada divulgação.</p>
      <p class="sub">Fonte: IBGE, séries 22109 e 22099 do SGS do Banco Central.</p>`,
  },
  pib_anual: {
    titulo: "PIB anual",
    html: `<p>Resultado de <b>anos fechados</b>, conforme a divulgação oficial do IBGE. O número de cada ano sai junto com o
      PIB do 4º trimestre (no início de março) e é revisado depois, quando o IBGE publica as Contas Nacionais anuais.</p>
      <ul>
        <li><b>Barras:</b> crescimento real do ano (descontada a inflação).</li>
        <li><b>Linha:</b> PIB nominal, em reais correntes de cada ano.</li>
      </ul>
      <p class="sub">Fonte: IBGE, séries 7326 e 1207 do SGS do Banco Central.</p>`,
  },
  dre_resumida: {
    titulo: "DRE com análise vertical",
    html: `<p>Demonstração do resultado dos últimos 4 exercícios fechados e dos últimos 12 meses (LTM), em R$ milhões, com as
      linhas principais da DRE da CVM: receita, custos, resultado bruto, despesas operacionais, EBIT, resultado financeiro,
      lucro antes dos tributos, IR/CSLL e lucro líquido. Ao lado de cada valor, a <b>análise vertical (AV)</b>: quanto a linha
      representa da receita líquida (ex.: AV do resultado bruto = margem bruta).</p>
      <p>A depreciação e amortização fica embutida em custos e despesas (a CVM não a separa na DRE); o EBITDA está na aba Gráficos.</p>
      <p class="sub">Fonte: CVM — demonstrações financeiras padronizadas (DFP e ITR), consolidado.</p>`,
  },
  balanco_resumido: {
    titulo: "Balanço patrimonial com análise vertical",
    html: `<p>Balanço no fim de cada exercício (e do último trimestre, na coluna LTM), em R$ milhões, com as mesmas contas do Excel
      (padrão da CVM: circulante, não circulante e patrimônio líquido abertos no primeiro nível de detalhe) e a
      <b>análise vertical</b> em % do ativo total.</p>
      <p class="sub">Fonte: CVM — demonstrações financeiras padronizadas (DFP e ITR), consolidado.</p>`,
  },
  credito_saldo: {
    titulo: "Saldo da carteira de crédito",
    html: `<p>Estoque de todos os empréstimos e financiamentos do sistema financeiro no fim de cada mês, separado em
      <b>recursos livres</b> (taxas negociadas livremente: capital de giro, cartão, consignado, veículos) e <b>direcionados</b>
      (regras do governo sobre taxa ou destino: imobiliário com poupança/FGTS, rural, BNDES, microcrédito).
      A linha mostra o crescimento nominal em 12 meses.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Estatísticas monetárias e de crédito (Nota de Crédito), via SGS. Desde 2011.</p>`,
  },
  credito_pib: {
    titulo: "Crédito em % do PIB",
    html: `<p>Saldo da carteira dividido pelo PIB acumulado em 12 meses, a valores correntes: mede o tamanho do crédito
      na economia (aprofundamento financeiro).</p>
      <p class="sub">Fonte: Banco Central do Brasil — Nota de Crédito, via SGS.</p>`,
  },
  credito_concessoes: {
    titulo: "Concessões de crédito",
    html: `<p>Valor dos empréstimos e financiamentos <b>novos</b> contratados no mês (fluxo, não estoque), com ajuste sazonal
      do Banco Central — mostra o ritmo da oferta e da demanda por crédito antes de aparecer no saldo.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Nota de Crédito, concessões dessazonalizadas, via SGS.</p>`,
  },
  credito_juros: {
    titulo: "Juros, spread e custo do crédito",
    html: `<p><b>Taxa média:</b> juro médio das operações <b>contratadas no mês</b> (% a.a.). <b>Spread:</b> diferença entre essa taxa e
      o custo de captação do banco (pontos percentuais) — inclui inadimplência esperada, impostos, despesas e lucro.
      <b>ICC (Indicador de Custo do Crédito):</b> juro médio de <b>toda a carteira</b> em aberto, inclusive contratos antigos — reage mais
      devagar à Selic. A Selic meta aparece tracejada como referência.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Nota de Crédito, via SGS.</p>`,
  },
  credito_inadimplencia: {
    titulo: "Inadimplência e atrasos",
    html: `<p><b>Inadimplência:</b> % da carteira com parcelas atrasadas há <b>mais de 90 dias</b>. <b>Atraso de 15 a 90 dias:</b> % da carteira
      com atraso curto — costuma antecipar a inadimplência dos meses seguintes.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Nota de Crédito, via SGS.</p>`,
  },
  credito_prazo: {
    titulo: "Prazo médio da carteira",
    html: `<p>Prazo médio, em meses, das operações em aberto (do início ao vencimento), ponderado pelo saldo. Os direcionados
      (imobiliário, BNDES) têm prazos bem maiores que os livres.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Nota de Crédito, via SGS.</p>`,
  },
  credito_familias: {
    titulo: "Endividamento e comprometimento de renda das famílias",
    html: `<p><b>Endividamento:</b> dívida das famílias com o sistema financeiro dividida pela renda disponível acumulada em 12 meses
      (com e sem o crédito habitacional, que é de prazo longo). <b>Comprometimento de renda:</b> quanto da renda mensal vai para
      pagar as dívidas (juros + amortização), com ajuste sazonal.</p>
      <p>Saem com cerca de 2 meses de atraso, porque dependem da estimativa da renda das famílias.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Indicadores de endividamento e comprometimento de renda (RNDBF), via SGS.</p>`,
  },
  credito_modalidades: {
    titulo: "Modalidades de crédito",
    html: `<p>Saldo, taxa média de juros (crédito novo) e inadimplência (> 90 dias) das principais linhas. Use os botões para trocar
      o indicador e clique na legenda para esconder ou mostrar uma modalidade (o cartão rotativo e o cheque especial têm juros muito
      acima das demais e achatam o gráfico).</p>
      <p>Algumas modalidades tiveram mudanças de regra no período (ex.: consignado, cartão de crédito), que podem gerar degraus nas séries.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Nota de Crédito, via SGS.</p>`,
  },
  credito_pfpj: {
    titulo: "Pessoa física × pessoa jurídica",
    html: `<p>Saldo da carteira de crédito das famílias e das empresas. Detalhes de cada um nas abas Pessoa física e Pessoa jurídica.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Nota de Crédito, via SGS.</p>`,
  },
  externo_tc: {
    titulo: "Transações correntes e investimento direto",
    html: `<p><b>Transações correntes:</b> saldo de tudo o que o Brasil vende e compra do exterior em bens, serviços e rendas (juros, lucros e
      dividendos remetidos). Negativo = déficit, que precisa ser financiado com capital de fora. <b>Investimento direto no país (IDP):</b>
      capital estrangeiro aplicado em empresas no Brasil — a forma mais estável de financiar o déficit. Quando o IDP supera o déficit em
      transações correntes, o financiamento externo é considerado confortável. Ambos em 12 meses e em % do PIB.</p>
      <p class="sub">Fonte: Banco Central do Brasil — balanço de pagamentos (BPM6), SGS 23079, 24419, 22701 e 22885. IDP em % do PIB calculado
      pelo PIB em dólares implícito na série de transações correntes.</p>`,
  },
  externo_balanca: {
    titulo: "Balança comercial",
    html: `<p>Exportações e importações de bens no mês, em dólares (valor FOB, sem frete e seguro), e o saldo. Registro aduaneiro do
      governo, divulgado no começo do mês seguinte (antes do balanço de pagamentos do BC).</p>
      <p class="sub">Fonte: Comex Stat — Ministério do Desenvolvimento, Indústria, Comércio e Serviços (API oficial).</p>`,
  },
  externo_produtos: {
    titulo: "Exportações por produto",
    html: `<p>Valor exportado nos últimos 12 meses dos produtos que mais pesam para as empresas da B3: minério de ferro (Vale), petróleo
      (Petrobras, Prio), soja, farelo e milho (agronegócio e tradings), carnes (JBS, BRF, Minerva), celulose (Suzano, Klabin), açúcar e
      café, aço (Gerdau, Usiminas) e aviões (Embraer). Classificação pela posição de 4 dígitos do Sistema Harmonizado.</p>
      <p class="sub">Fonte: Comex Stat (API oficial).</p>`,
  },
  externo_destinos: {
    titulo: "Exportações por destino",
    html: `<p>Valor exportado nos últimos 12 meses para os principais compradores do Brasil. A China compra sobretudo minério, soja,
      petróleo e carnes; os EUA, petróleo, aço, aviões e manufaturados.</p>
      <p class="sub">Fonte: Comex Stat (API oficial); União Europeia pelo bloco econômico.</p>`,
  },
  externo_carteira: {
    titulo: "Investimento estrangeiro em carteira",
    html: `<p>Compras líquidas de estrangeiros em <b>ações</b> e <b>títulos de dívida</b> (públicos e privados) no Brasil, somadas em 12 meses.
      Positivo = entrada de recursos. É o capital mais volátil: entra e sai rápido conforme juros e risco.</p>
      <p class="sub">Fonte: Banco Central do Brasil — balanço de pagamentos (SGS 22924, 22927 e 22939).</p>`,
  },
  externo_reservas: {
    titulo: "Reservas internacionais",
    html: `<p>Dólares e outros ativos externos em poder do Banco Central (conceito liquidez, que inclui as linhas de swap), na posição do fim
      de cada mês. Funcionam como colchão contra crises cambiais.</p>
      <p class="sub">Fonte: Banco Central do Brasil (SGS 13982).</p>`,
  },
  fiscal_divida: {
    titulo: "Dívida pública: bruta (DBGG) e líquida (DLSP)",
    html: `<p><b>Dívida bruta do governo geral (DBGG):</b> tudo o que governo federal, INSS, estados e municípios devem
      (títulos, dívida bancária e externa), sem descontar ativos — inclui as operações compromissadas do Banco Central.
      É o conceito mais usado em comparações internacionais (metodologia do BC a partir de 2008).</p>
      <p><b>Dívida líquida do setor público (DLSP):</b> dívida do setor público consolidado (governos, Banco Central e estatais,
      exceto Petrobras, Eletrobras e bancos públicos) <b>menos os ativos</b>, como reservas internacionais e créditos
      com bancos públicos. Por isso cai quando o real se desvaloriza (as reservas valem mais em reais).</p>
      <p>Ambas em % do PIB acumulado em 12 meses, valores no fim de cada mês, publicadas cerca de 30 dias depois.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Estatísticas Fiscais (SGS 13762 e 4513).</p>`,
  },
  fiscal_resultado: {
    titulo: "Resultado primário, juros e resultado nominal",
    html: `<p><b>Resultado primário:</b> receitas menos despesas do governo <b>sem contar juros</b>. Positivo = superávit
      (sobra para pagar juros); negativo = déficit. <b>Juros nominais:</b> custo dos juros da dívida no período.
      <b>Resultado nominal</b> = primário − juros: é quanto a dívida precisou crescer para fechar as contas.</p>
      <p>Setor público consolidado, acumulado em 12 meses, em % do PIB, pelo critério "abaixo da linha" do BC
      (variação da dívida). O BC publica como NFSP (necessidade de financiamento: positivo = déficit); aqui o sinal está
      invertido para ler como resultado.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Estatísticas Fiscais, NFSP sem desvalorização cambial (SGS 5793, 5760 e 5727).</p>`,
  },
  fiscal_esferas: {
    titulo: "Resultado primário por esfera de governo",
    html: `<p>Quanto cada parte do setor público contribui para o resultado primário em 12 meses (% do PIB):
      <b>Governo Federal e Banco Central</b> (o "governo central", que inclui o INSS), <b>estados e municípios</b> e
      <b>empresas estatais</b> (exceto Petrobras, Eletrobras e bancos). As barras somam o total (linha).
      Positivo = superávit; negativo = déficit.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Estatísticas Fiscais (SGS 5783, 5786, 5789 e 5793).</p>`,
  },
  fiscal_dmf: {
    titulo: "Composição da dívida mobiliária federal",
    html: `<p>Participação de cada indexador no estoque de títulos públicos federais (posição em carteira):
      <b>Selic</b> (LFT, pós-fixados — sobem e descem com a Selic), <b>prefixados</b> (LTN e NTN-F),
      <b>IPCA</b> (NTN-B) e o restante (câmbio, IGP-M, TR e outros, hoje residuais).
      Quanto mais pós-fixada a dívida, mais o custo dela reage aos juros do Copom.</p>
      <p>O BC não publica a fatia do IPCA numa série própria: ela é calculada aqui por diferença (100% menos os demais
      indexadores), a partir de 2003.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Dívida mobiliária, participação por indexador (SGS 4173 a 4180).</p>`,
  },
  sp_cotacao: {
    titulo: "Cotação do S&P 500",
    html: `<p>Pontuação diária do índice S&P 500, as 500 maiores empresas americanas ponderadas pelo valor de mercado.</p>
      <p class="sub">Fonte: S&P Dow Jones Indices, pelo FRED (Fed de St. Louis), que publica os últimos 10 anos.</p>`,
  },
  sp_pl: {
    titulo: "P/L do S&P 500",
    html: `<p>Valor de mercado total das empresas do índice dividido pelo lucro total dos últimos 12 meses — a mesma conta da S&P para o
      P/L do índice (não é a média dos P/L de cada empresa). Toda semana: preço de cada ação × quantidade de ações informada à SEC
      (corrigida por desdobramentos), e o lucro dos 12 meses que já tinha sido divulgado naquela data (balanço conhecido cerca de 45 dias
      depois do fim do trimestre). Empresas com prejuízo entram na soma.</p>
      <p class="sub">Fontes: SEC EDGAR (lucro e ações em circulação), Yahoo Finance (cotações semanais, não oficial).</p>`,
  },
  sp_receita: {
    titulo: "Receita do S&P 500",
    html: `<p>Soma das receitas das empresas que estão hoje no índice, por ano-calendário ou por trimestre-calendário (o trimestre de cada
      empresa vai para o fim de trimestre mais próximo: o ano fiscal da Apple, por exemplo, fecha em setembro). Não é ponderada pelo peso
      no índice: o peso já é o tamanho da empresa. A linha é o crescimento contra 1 ano antes, sempre sobre o mesmo conjunto de empresas
      nos dois períodos (quem não tem dado num dos dois fica de fora da comparação). Anos: só empresas com os 4 trimestres.</p>
      <p>Composição atual: empresas que saíram do índice no passado não entram, o que favorece um pouco o crescimento passado. Começa em 2010,
      quando os balanços em formato de dados (XBRL) passam a existir na SEC.</p>
      <p class="sub">Fonte: SEC EDGAR — balanços dos 10-K e 10-Q (XBRL), somados por empresa.</p>`,
  },
  sp_ebitda: {
    titulo: "EBITDA do S&P 500",
    html: `<p>Soma do EBITDA (lucro operacional + depreciação e amortização) das empresas não financeiras do índice — bancos, seguradoras e
      corretoras não têm EBITDA. Mesmas regras da receita: ano ou trimestre-calendário, composição atual e crescimento sobre o mesmo
      conjunto de empresas.</p>
      <p class="sub">Fonte: SEC EDGAR — balanços dos 10-K e 10-Q (XBRL).</p>`,
  },
  sp_lucro: {
    titulo: "Lucro do S&P 500",
    html: `<p>Soma do lucro líquido de todas as empresas do índice (inclusive as com prejuízo). Mesmas regras da receita: ano ou
      trimestre-calendário, composição atual e crescimento sobre o mesmo conjunto de empresas.</p>
      <p class="sub">Fonte: SEC EDGAR — balanços dos 10-K e 10-Q (XBRL).</p>`,
  },
  sp_roe: {
    titulo: "ROE e ROIC do S&P 500",
    html: `<p><b>ROE</b> = lucro total de 12 meses ÷ patrimônio total. <b>ROIC</b> (só não financeiras) = lucro operacional de 12 meses
      × (1 − 21% de imposto) ÷ (patrimônio + dívida líquida). Soma sobre soma, como para o índice inteiro; a margem líquida (lucro ÷ receita)
      aparece tracejada para referência.</p>
      <p class="sub">Fonte: SEC EDGAR — balanços dos 10-K e 10-Q (XBRL).</p>`,
  },
  sp_capex: {
    titulo: "Capex do S&P 500",
    html: `<p>Soma dos investimentos em ativo imobilizado (capex) das empresas não financeiras do índice. Mesmas regras da receita.</p>
      <p class="sub">Fonte: SEC EDGAR — demonstração de fluxo de caixa dos 10-K e 10-Q (XBRL).</p>`,
  },
  sp_fcf: {
    titulo: "Fluxo de caixa livre do S&P 500",
    html: `<p>Soma do fluxo de caixa livre (caixa das operações − capex) das empresas não financeiras. O <b>FCF yield</b> é o fluxo de caixa
      livre de 12 meses dividido pelo valor de mercado dessas mesmas empresas: quanto o índice "rende" em caixa pelo preço atual.</p>
      <p class="sub">Fontes: SEC EDGAR (fluxo de caixa e ações em circulação), Yahoo Finance (cotações, não oficial).</p>`,
  },
  sp_divida: {
    titulo: "Endividamento do S&P 500",
    html: `<p>Soma da dívida líquida (empréstimos e financiamentos − caixa e aplicações) das empresas não financeiras, no fim de cada
      trimestre ou ano, e a relação dívida líquida ÷ EBITDA de 12 meses dessas empresas.</p>
      <p class="sub">Fonte: SEC EDGAR — balanços dos 10-K e 10-Q (XBRL).</p>`,
  },
  juros_bancos_centrais: {
    titulo: "Juros básicos dos bancos centrais",
    html: `<p>Taxa de política monetária de cada banco central (no Brasil, a Selic meta do Copom; nos EUA, o teto da banda dos Fed Funds;
      na Zona do Euro, a taxa de depósito do BCE), como cada um informa ao BIS. Os gráficos mostram a taxa em degraus: ela só muda
      nas reuniões de política monetária.</p>
      <p>Comparar o Brasil com outros emergentes (México, Chile, Colômbia, África do Sul, Índia…) mostra o diferencial de juros que atrai
      ou afasta o capital estrangeiro. A Turquia, com juro de dezenas de por cento, fica só na tabela para não achatar os gráficos.</p>
      <p class="sub">Fonte: BIS (Banco de Compensações Internacionais) — Central bank policy rates, série diária.</p>`,
  },
  juros_10a_paises: {
    titulo: "Juro de 10 anos por país",
    html: `<p>Rendimento médio no mês dos títulos do governo de 10 anos de cada país: a principal referência de custo de dinheiro de longo
      prazo e de risco de cada economia. Países cuja série parou de ser atualizada pela fonte ficam fora do gráfico.</p>
      <p class="sub">Fonte: OCDE — Key short-term economic indicators (juros de longo prazo, mensal).</p>`,
  },
  breakeven_eua: {
    titulo: "Inflação implícita de 10 anos (EUA)",
    html: `<p>Diferença entre o juro do Treasury nominal de 10 anos e o do TIPS de 10 anos (título protegido da inflação): é a inflação
      média que o mercado embute nos preços para os próximos 10 anos. Mesma ideia da inflação implícita do Tesouro Direto.</p>
      <p class="sub">Fonte: Tesouro dos EUA — curvas diárias nominal e real (cálculo: nominal − real, na mesma data).</p>`,
  },
  juros_euro_paises: {
    titulo: "Juro de 10 anos dos países da Zona do Euro",
    html: `<p>Rendimento médio no mês do título do governo de 10 anos de cada país, no critério que o BCE usa para medir a convergência
      dos juros entre os membros.</p>
      <p class="sub">Fonte: Banco Central Europeu — Long-term interest rate statistics for convergence purposes (IRS), mensal.</p>`,
  },
  spread_euro: {
    titulo: "Diferença de juros para a Alemanha",
    html: `<p>Juro de 10 anos de cada país menos o da Alemanha, a referência de menor risco da região. Quando esse diferencial (o "spread")
      dispara, o mercado está cobrando mais para financiar o país — foi o termômetro da crise do euro de 2011–2012.</p>
      <p class="sub">Fonte: Banco Central Europeu — Long-term interest rate statistics (IRS), mensal; cálculo: país − Alemanha.</p>`,
  },
  juros_china: {
    titulo: "Juros da China",
    html: `<p>Juro básico informado pelo Banco do Povo da China ao BIS e juros de mercado em médias mensais (interbancário de 3 meses e título
      do governo de 10 anos). Não há fonte oficial gratuita com a curva de juros diária da China; por isso os juros de mercado são mensais.</p>
      <p class="sub">Fontes: BIS — Central bank policy rates; OCDE — Key short-term economic indicators.</p>`,
  },
  fiscal_arrecadacao: {
    titulo: "Arrecadação federal por tributo",
    html: `<p>Tudo o que a União arrecada, separado por tributo: Imposto de Renda (pessoa física, empresas e retido na fonte),
      contribuição previdenciária, Cofins, PIS/Pasep, CSLL, IPI, impostos de importação e exportação, IOF e o que é administrado por
      outros órgãos. As barras somadas dão o total.</p>
      <p><b>Nominal</b> = valores correntes, como a Receita publica. <b>A preços de hoje</b> = cada mês corrigido pelo IPCA até o último mês
      disponível, para comparar anos diferentes sem o efeito da inflação. "Acumulado em 12 meses" tira a sazonalidade (o IR concentra
      pagamentos em março a maio, por exemplo).</p>
      <p class="sub">Fonte: Receita Federal — Arrecadação das receitas federais (dados abertos, por estado, somados para o Brasil); IPCA do IBGE pelo Banco Central (SGS 433).</p>`,
  },
  fiscal_arrecadacao_pib: {
    titulo: "Arrecadação federal em % do PIB e crescimento real",
    html: `<p>Arrecadação de 12 meses dividida pelo PIB de 12 meses (carga tributária federal) e o crescimento real: arrecadação dos
      últimos 12 meses a preços de hoje contra a dos 12 meses anteriores, também a preços de hoje.</p>
      <p class="sub">Fonte: Receita Federal — Arrecadação das receitas federais; Banco Central — PIB acumulado em 12 meses (SGS 4382) e IPCA (SGS 433).</p>`,
  },
  fiscal_tributos: {
    titulo: "Arrecadação federal por tributo — tabela",
    html: `<p>Valores do último mês publicado e dos últimos 12 meses, participação de cada tributo no total e crescimento real
      (12 meses a preços de hoje contra os 12 anteriores). O Imposto de Renda aparece também dividido em suas partes.</p>
      <p class="sub">Fonte: Receita Federal — Arrecadação das receitas federais (dados abertos); IPCA do IBGE pelo Banco Central.</p>`,
  },
  fiscal_receitas_rtn: {
    titulo: "Receita do Governo Central",
    html: `<p><b>Receita total</b> do Governo Central (Tesouro, Previdência e Banco Central) = receita líquida + transferências
      obrigatórias a estados e municípios (fundos de participação, royalties, salário-educação, Cide etc.). A <b>receita líquida</b>
      é o que fica com a União para pagar suas despesas.</p>
      <p class="sub">Fonte: Tesouro Nacional — Resultado do Tesouro Nacional (RTN), API Séries Temporais; PIB do Banco Central (SGS 4382).</p>`,
  },
  fiscal_nao_administradas: {
    titulo: "Receitas não administradas pela Receita Federal",
    html: `<p>Receitas da União que não são tributos: concessões e permissões (leilões de infraestrutura, petróleo, telecomunicações),
      dividendos das estatais, royalties e participações pela exploração de recursos naturais e demais receitas. Costumam oscilar
      bastante e ajudam a fechar o resultado em alguns anos.</p>
      <p class="sub">Fonte: Tesouro Nacional — Resultado do Tesouro Nacional (RTN), API Séries Temporais.</p>`,
  },
  fiscal_dividendos: {
    titulo: "Dividendos de estatais pagos à União",
    html: `<p>Dividendos e juros sobre capital próprio que as empresas controladas pela União pagaram ao Tesouro, por empresa, somados
      em 12 meses. Interessa ao acionista minoritário dessas empresas: mostra quanto o controlador depende desses pagamentos.</p>
      <p class="sub">Fonte: Tesouro Nacional — Resultado do Tesouro Nacional (RTN), API Séries Temporais.</p>`,
  },
  fiscal_despesa_grupos: {
    titulo: "Despesa do Governo Central por grupo",
    html: `<p>Despesa primária (sem juros) do Governo Central em 12 meses, nos grupos do Tesouro: <b>benefícios previdenciários</b>,
      <b>pessoal</b>, <b>outras obrigatórias</b> (BPC, abono e seguro-desemprego, precatórios, Fundeb, subsídios…), <b>obrigatórias com
      controle de fluxo</b> (Bolsa Família, parte de saúde e educação) e <b>discricionárias</b> do Executivo (o que o governo pode cortar).
      As barras somadas dão a despesa total.</p>
      <p class="sub">Fonte: Tesouro Nacional — Resultado do Tesouro Nacional (RTN), API Séries Temporais; PIB do Banco Central (SGS 4382).</p>`,
  },
  fiscal_resultado_central: {
    titulo: "Receita, despesa e resultado primário do Governo Central",
    html: `<p>Receita líquida e despesa total em 12 meses, em % do PIB, e o <b>resultado primário</b> (receita menos despesa, sem juros):
      positivo = superávit. É o conceito usado nas metas fiscais da União.</p>
      <p class="sub">Fonte: Tesouro Nacional — Resultado do Tesouro Nacional (RTN), API Séries Temporais; PIB do Banco Central (SGS 4382).</p>`,
  },
  fiscal_resultado_orgaos: {
    titulo: "Resultado primário do Governo Central por órgão",
    html: `<p>Resultado primário de 12 meses do Tesouro Nacional, da Previdência Social (contribuições menos benefícios do INSS)
      e do Banco Central. Positivo = superávit; a Previdência é deficitária e o Tesouro cobre a diferença.</p>
      <p class="sub">Fonte: Tesouro Nacional — Resultado do Tesouro Nacional (RTN), API Séries Temporais.</p>`,
  },
  fiscal_discricionarias: {
    titulo: "Despesas discricionárias por área",
    html: `<p>Gastos do Poder Executivo que não são obrigatórios por lei (custeio e investimento das áreas). São os primeiros a ser
      contingenciados quando a meta fiscal aperta.</p>
      <p class="sub">Fonte: Tesouro Nacional — Resultado do Tesouro Nacional (RTN), API Séries Temporais.</p>`,
  },
  fiscal_obrigatorias: {
    titulo: "Outras despesas obrigatórias",
    html: `<p>Despesas obrigatórias fora previdência e pessoal: BPC (benefício a idosos e pessoas com deficiência de baixa renda), abono
      salarial e seguro-desemprego, sentenças judiciais e precatórios, complemento da União ao Fundeb, subsídios, créditos
      extraordinários, compensação ao INSS pela desoneração da folha e demais.</p>
      <p class="sub">Fonte: Tesouro Nacional — Resultado do Tesouro Nacional (RTN), API Séries Temporais.</p>`,
  },
  fiscal_controle_fluxo: {
    titulo: "Obrigatórias com controle de fluxo",
    html: `<p>Despesas obrigatórias cujo ritmo de pagamento o Executivo programa ao longo do ano: Bolsa Família e parte das despesas
      de saúde e educação.</p>
      <p class="sub">Fonte: Tesouro Nacional — Resultado do Tesouro Nacional (RTN), API Séries Temporais.</p>`,
  },
  fiscal_investimento: {
    titulo: "Investimento do governo federal",
    html: `<p>Investimento (obras e equipamentos) pago pelo governo federal em 12 meses, em reais e em % do PIB.</p>
      <p class="sub">Fonte: Tesouro Nacional — Resultado do Tesouro Nacional (RTN, item de memorando), API Séries Temporais; PIB do Banco Central (SGS 4382).</p>`,
  },
  fiscal_dlsp_esferas: {
    titulo: "Dívida líquida do setor público por esfera",
    html: `<p>Dívida líquida do setor público (dívidas menos ativos financeiros) dividida entre Governo Federal e Banco Central, estados,
      municípios e empresas estatais. As barras somadas dão a dívida líquida total; valor negativo = credor líquido.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Estatísticas fiscais (SGS 4503, 4507, 4508, 4509 e 4513).</p>`,
  },
  fiscal_dpf: {
    titulo: "Dívida Pública Federal em mercado",
    html: `<p>Estoque da Dívida Pública Federal em poder do mercado (fora da carteira do Banco Central), somado título a título pelo
      indexador: <b>Selic</b> (LFT), <b>prefixado</b> (LTN e NTN-F), <b>IPCA</b> (NTN-B), <b>IGP-M</b> (NTN-C), <b>câmbio</b> (dívida externa)
      e demais títulos e contratos. Em "% do estoque", a participação de cada um.</p>
      <p class="sub">Fonte: Tesouro Nacional — Estoque da Dívida Pública Federal (Tesouro Transparente, posição mensal desde set/2017).</p>`,
  },
  fiscal_dpf_vencimentos: {
    titulo: "Vencimentos da Dívida Pública Federal",
    html: `<p>Quanto do estoque em mercado vence em cada ano, pelo valor de hoje dos títulos. Muito vencimento concentrado num ano
      significa mais dívida para rolar de uma vez.</p>
      <p class="sub">Fonte: Tesouro Nacional — Estoque da Dívida Pública Federal (Tesouro Transparente).</p>`,
  },
  fiscal_dpf_12m: {
    titulo: "Dívida Pública Federal que vence em 12 meses",
    html: `<p>Parcela do estoque em mercado com vencimento nos 12 meses seguintes a cada mês: indicador de risco de refinanciamento
      acompanhado pelo próprio Tesouro.</p>
      <p class="sub">Fonte: Tesouro Nacional — Estoque da Dívida Pública Federal (Tesouro Transparente).</p>`,
  },
  fiscal_tesouro_direto: {
    titulo: "Estoque do Tesouro Direto",
    html: `<p>Quanto as pessoas físicas têm aplicado em títulos públicos pelo Tesouro Direto, por tipo de título, no fim de cada mês.</p>
      <p class="sub">Fonte: Tesouro Nacional — Estoque do Tesouro Direto (Tesouro Transparente).</p>`,
  },
  fiscal_estados: {
    titulo: "Dívida e gasto com pessoal dos estados",
    html: `<p><b>Dívida consolidada líquida</b> (dívida menos caixa e haveres) em % da <b>receita corrente líquida</b>: o limite do Senado
      para estados é 200%. <b>Pessoal do Poder Executivo</b> em % da receita corrente líquida: limite de 49% pela Lei de Responsabilidade
      Fiscal. No gráfico, os seis estados mais endividados (fim de cada ano e quadrimestres do ano corrente).</p>
      <p class="sub">Fonte: Tesouro Nacional — SICONFI, Relatório de Gestão Fiscal (anexos 1 e 2), API de dados abertos.</p>`,
  },
  fiscal_capitais: {
    titulo: "Dívida e gasto com pessoal das capitais",
    html: `<p>Mesmos indicadores dos estados para as capitais: dívida consolidada líquida em % da receita corrente líquida (limite de 120%
      para municípios) e pessoal do Poder Executivo em % da receita corrente líquida (limite de 54%).</p>
      <p class="sub">Fonte: Tesouro Nacional — SICONFI, Relatório de Gestão Fiscal (anexos 1 e 2), API de dados abertos.</p>`,
  },
  fiscal_prazo: {
    titulo: "Prazo médio da dívida mobiliária federal",
    html: `<p>Prazo médio, em meses, dos títulos do Tesouro Nacional em circulação: quanto maior, menos dívida vence a cada ano
      e menor o risco de refinanciamento.</p>
      <p class="sub">Fonte: Banco Central do Brasil — Dívida mobiliária federal, prazo médio dos títulos emitidos (SGS 10618).</p>`,
  },
  desemprego_br: {
    titulo: "Desemprego (PNAD Contínua)",
    html: `<p>Taxa de desocupação das pessoas de 14 anos ou mais, medida pelo <b>IBGE</b> na PNAD Contínua, pesquisa com domicílios
      em todo o país (padrão da OIT: quem procurou trabalho e não encontrou).</p>
      <p><b>Trimestre móvel:</b> cada ponto é a média de três meses (por exemplo, jul-ago-set), datado pelo último mês. Por isso a série
        é suave e não mostra um mês isolado. Não tem ajuste sazonal: compare com o mesmo trimestre de anos anteriores.</p>
      <p class="sub">Fonte: IBGE — PNAD Contínua, tabela 6381 do SIDRA (reserva: série 24369 do SGS do Banco Central).</p>`,
  },
  ibcbr: {
    titulo: "IBC-Br — Índice de Atividade Econômica do Banco Central",
    html: `<p>Indicador <b>mensal</b> criado pelo Banco Central para acompanhar a atividade antes de o PIB sair. Usa dados de
      agropecuária, indústria, serviços e impostos. É chamado de "prévia do PIB", mas não é igual a ele: a metodologia é mais
      simples e os números divergem com frequência.</p>
      <p>Barras: variação contra o mês anterior, com ajuste sazonal. Linha: acumulado em 12 meses (sem ajuste).
        Divulgação cerca de 45 dias depois do mês de referência.</p>
      <p class="sub">Fonte: Banco Central, séries 24363 e 24364 do SGS.</p>`,
  },
  selic: {
    titulo: "Selic e CDI",
    html: `<ul>
        <li><b>Selic meta:</b> taxa básica de juros, definida pelo <b>Copom</b> em 8 reuniões por ano (a cada ~45 dias). É o principal
          instrumento do Banco Central para levar a inflação à meta.</li>
        <li><b>Selic efetiva:</b> taxa média das operações de um dia entre instituições, lastreadas em títulos públicos; o Banco
          Central opera para mantê-la colada à meta.</li>
        <li><b>CDI:</b> taxa média dos empréstimos de um dia entre bancos (calculada pela B3). Anda praticamente junto da Selic e
          é a referência da renda fixa privada (CDB, debêntures, fundos).</li>
      </ul>
      <p class="sub">Fonte: Banco Central, séries 432 e 4389 do SGS.</p>`,
  },
  cambio: {
    titulo: "Câmbio PTAX",
    html: `<p>Taxa de câmbio de referência calculada pelo <b>Banco Central</b>: média de 4 consultas feitas aos dealers de câmbio
      ao longo do dia. A PTAX de venda é a usada em contratos, balanços e na liquidação de derivativos.</p>
      <p class="sub">Fonte: Banco Central, séries 1 (dólar) e 21619 (euro) do SGS.</p>`,
  },
  focus: {
    titulo: "Boletim Focus",
    html: `<p>Pesquisa semanal do <b>Banco Central</b> com bancos, gestoras e consultorias. Cada gráfico mostra a
      <b>mediana</b> das projeções para cada ano que o Focus projeta (o ano corrente e os seguintes, hoje até 4 anos à frente), ao longo do tempo — dá para ver como as expectativas mudaram.</p>
      <p>Divulgado às segundas-feiras de manhã. Para a Selic, o valor é o esperado para o fim de cada ano.</p>
      <p class="sub">Fonte: Banco Central (API Olinda de expectativas de mercado).</p>`,
  },
  curva_di: {
    titulo: "Curva DI x Pré",
    html: `<p>Taxas de juros prefixadas que o mercado negocia para cada prazo, tiradas dos contratos de swap DI x Pré da
      <b>B3</b> (fim do dia). Indicam quanto o mercado espera de CDI médio até cada vencimento, mais um prêmio de risco.</p>
      <ul>
        <li>Curva <b>inclinada para cima</b>: mercado espera juros maiores à frente (ou pede mais prêmio no longo prazo).</li>
        <li>Curva <b>invertida</b>: mercado espera cortes da Selic.</li>
      </ul>
      <p>Prazos em anos de 252 dias úteis. As linhas comparam hoje com 1 semana, 1 mês, 6 meses e 1 ano atrás.</p>
      <p class="sub">Fonte: B3, arquivo "Taxas de Mercado para Swaps".</p>`,
  },
  di_ipca: {
    titulo: "Curva DI x IPCA (juro real)",
    html: `<p>Taxa <b>real</b> (acima do IPCA) negociada em swaps DI x IPCA na B3, para cada prazo. Junto com a curva prefixada,
      mostra quanto da taxa nominal é juro real e quanto é inflação esperada mais prêmio.</p>
      <p>Prazos curtos (menos de 3 meses) ficam de fora porque oscilam com o IPCA do mês corrente.</p>
      <p class="sub">Fonte: B3, arquivo "Taxas de Mercado para Swaps".</p>`,
  },
  tesouro_pre: {
    titulo: "Tesouro prefixado",
    html: `<p>Taxa de compra dos títulos prefixados no <b>Tesouro Direto</b>, por prazo até o vencimento. Usa o título sem cupom
      (LTN) e, nos prazos onde ele não existe, o título com juros semestrais (NTN-F).</p>
      <p class="sub">Fonte oficial: Tesouro Nacional (Tesouro Transparente), com 1 a 2 dias úteis de atraso; "último oficial" é a data de referência.</p>`,
  },
  tesouro_ipca: {
    titulo: "Tesouro IPCA+",
    html: `<p>Taxa <b>real</b> (acima do IPCA) dos títulos IPCA+ no Tesouro Direto, por prazo. Usa o título sem cupom
      (NTN-B Principal) e, nos prazos onde ele não existe, o título com juros semestrais (NTN-B).</p>
      <p class="sub">Fonte: Tesouro Nacional (Tesouro Transparente).</p>`,
  },
  inflacao_implicita: {
    titulo: "Inflação implícita",
    html: `<p>A inflação que <b>iguala</b> o retorno de um prefixado e de um IPCA+ de mesmo prazo:
      <code>(1 + taxa prefixada) ÷ (1 + taxa real) − 1</code>. Também chamada de breakeven.</p>
      <p>Não é exatamente a expectativa de inflação: inclui um prêmio pelo risco de a inflação surpreender e diferenças de liquidez
        entre os títulos.</p>
      <p>Calculada em cada vencimento do IPCA+ e de cada prefixado dentro da faixa de prazos em que existem os dois tipos de título
        (a outra curva é interpolada linearmente nesse prazo, sem extrapolar). Antes do IPCA+ mais curto e depois do prefixado mais
        longo (hoje cerca de 10 anos) não há como calcular.</p>
      <p class="sub">Fonte: Cálculo do site com as taxas oficiais do Tesouro Direto (Tesouro Transparente).</p>`,
  },
  vertices: {
    titulo: "Taxas DI por prazo",
    html: `<p>Taxas da curva DI (prefixada e real) em prazos fixos, interpoladas linearmente entre os vértices negociados.
      Facilita comparar a mesma maturidade em datas diferentes.</p>
      <p class="sub">Fonte: B3, arquivo "Taxas de Mercado para Swaps"; interpolação do site.</p>`,
  },
  titulos: {
    titulo: "Títulos do Tesouro Direto",
    html: `<h4>Os títulos</h4>
      <ul>
        <li><b>Prefixado (LTN)</b> e <b>Prefixado com juros semestrais (NTN-F):</b> taxa fixa definida na compra.</li>
        <li><b>IPCA+ (NTN-B Principal)</b> e <b>IPCA+ com juros semestrais (NTN-B):</b> IPCA mais uma taxa real.</li>
        <li><b>Selic (LFT):</b> acompanha a Selic; a taxa mostrada é o ágio ou deságio sobre ela.</li>
        <li><b>Renda+ e Educa+:</b> IPCA+ com pagamento em parcelas mensais a partir de uma data (aposentadoria ou estudos).</li>
        <li><b>IGP-M+ com juros semestrais (NTN-C):</b> IGP-M mais uma taxa real.</li>
      </ul>
      <p>PU = preço unitário. Variação em pontos-base (1 bp = 0,01 ponto percentual): taxa subindo = preço caindo.</p>
      <h4>O botão de referência</h4>
      <ul>
        <li><b>Oficial (data base):</b> taxa e preço de compra da manhã da data de referência, nos dados abertos do Tesouro Nacional.
          Publicados com 1 a 2 dias úteis de atraso — por isso a data aparece no botão. A variação compara com a curva de 1 semana antes.</li>
        <li><b>Tempo real (não oficial):</b> as taxas que o site do Tesouro Direto pratica agora, repreçadas ao longo do dia.
          Lidas de um endereço interno do site, sem documentação nem garantia; cada taxa só é publicada se o preço for positivo e
          ficar a no máximo 1 ponto percentual da última taxa oficial. Atualizado 3 vezes por dia útil. "vs. oficial" compara com a data base.</li>
      </ul>
      <p>O histórico que abre ao clicar num título é sempre o oficial.</p>
      <p class="sub">Fontes: oficial — Tesouro Nacional, dados abertos do Tesouro Transparente (Preço e Taxa do Tesouro Direto);
        tempo real — site do Tesouro Direto (não oficial).</p>`,
  },
  ust_curva: {
    titulo: "Curva de Treasuries (EUA)",
    html: `<p>Rendimento dos títulos do Tesouro americano por prazo, de 1 mês a 30 anos (curva "par", calculada pelo próprio
      <b>Tesouro dos EUA</b> no fechamento de cada dia útil). É a referência de juros livre de risco do mundo.</p>
      <p>As linhas comparam hoje com 1 semana, 1 mês, 6 meses e 1 ano atrás. Curva invertida (curto acima do longo) costuma indicar
        expectativa de cortes de juros e, historicamente, antecedeu recessões.</p>
      <p class="sub">Fonte: U.S. Department of the Treasury — Daily Treasury Par Yield Curve Rates.</p>`,
  },
  ust_real: {
    titulo: "Curva real (TIPS)",
    html: `<p>Juro <b>acima da inflação</b> dos títulos americanos indexados ao CPI (TIPS), de 5 a 30 anos. A diferença entre a curva
      nominal e a real no mesmo prazo é a inflação implícita americana (breakeven).</p>
      <p class="sub">Fonte: U.S. Department of the Treasury — Daily Treasury Par Real Yield Curve Rates.</p>`,
  },
  ust_hist: {
    titulo: "Treasuries ao longo do tempo",
    html: `<p>Histórico diário dos prazos de 2, 10 e 30 anos e do 10 anos real (TIPS). A <b>inclinação 10a − 2a</b> é a diferença entre
      o 10 e o 2 anos: negativa = curva invertida.</p>
      <p class="sub">Fonte: U.S. Department of the Treasury — Daily Treasury Par Yield Curve Rates.</p>`,
  },
  fed_funds: {
    titulo: "Fed Funds e SOFR",
    html: `<ul>
        <li><b>Meta dos Fed Funds:</b> banda definida pelo FOMC (8 reuniões por ano) para os empréstimos de um dia entre bancos.</li>
        <li><b>EFFR:</b> taxa efetiva desses empréstimos, calculada pelo Fed de Nova York; fica dentro da banda.</li>
        <li><b>SOFR:</b> taxa de um dia com lastro em Treasuries (compromissadas); substituiu a Libor como referência em dólar.</li>
      </ul><p class="sub">Fonte: Federal Reserve Bank of New York (API oficial de taxas de referência).</p>`,
  },
  bce_juros: {
    titulo: "BCE: taxas de depósito e de refinanciamento e €STR",
    html: `<ul>
        <li><b>Taxa de depósito:</b> a taxa básica da Zona do Euro na prática — quanto os bancos recebem ao deixar recursos no BCE.</li>
        <li><b>Refinanciamento (MRO):</b> taxa das operações principais em que o BCE empresta aos bancos por uma semana; desde 2024 fica
          0,15 ponto acima da taxa de depósito.</li>
        <li><b>€STR:</b> taxa média dos empréstimos de um dia sem garantia entre bancos da Zona do Euro, calculada pelo BCE.</li>
      </ul><p class="sub">Fonte: Banco Central Europeu (ECB Data Portal, API oficial).</p>`,
  },
  curva_euro: {
    titulo: "Curva de juros da Zona do Euro (AAA)",
    html: `<p>Curva estimada pelo <b>BCE</b> a partir dos títulos de governos da Zona do Euro com nota AAA (como Alemanha e Holanda):
      taxas à vista por prazo. É a referência de juros longos em euro, comparável à curva de Treasuries.</p>
      <p class="sub">Fonte: Banco Central Europeu (ECB Data Portal, yield curves).</p>`,
  },
  pib_eua: {
    titulo: "PIB dos EUA",
    html: `<p>Produto interno bruto real (descontada a inflação) calculado pelo <b>BEA</b>. Os EUA divulgam a variação do trimestre contra o
      anterior <b>anualizada</b> (o ritmo do trimestre projetado para um ano inteiro) — por isso os números parecem maiores que os do
      Brasil e da Europa, que mostram a variação tri/tri simples. A linha mostra o crescimento contra o mesmo trimestre do ano anterior.</p>
      <p class="sub">Fonte: FRED (Fed de St. Louis), séries A191RL1Q225SBEA e GDPC1 do BEA.</p>`,
  },
  producao_eua: {
    titulo: "Produção industrial dos EUA",
    html: `<p>Índice de produção da indústria (transformação, mineração e energia elétrica e gás), calculado pelo <b>Federal Reserve</b>,
      com ajuste sazonal. Barras: variação no mês; linha: variação em 12 meses.</p>
      <p class="sub">Fonte: FRED (Fed de St. Louis), série INDPRO do Federal Reserve.</p>`,
  },
  varejo_eua: {
    titulo: "Vendas no varejo dos EUA",
    html: `<p>Vendas do varejo e de serviços de alimentação, em dólares correntes (<b>nominal</b>, sem descontar a inflação), com ajuste
      sazonal, apuradas pelo <b>Census Bureau</b>. Barras: variação no mês; linha: variação em 12 meses.</p>
      <p class="sub">Fonte: FRED (Fed de St. Louis), série RSAFS do Census Bureau.</p>`,
  },
  confianca_eua: {
    titulo: "Confiança do consumidor (Michigan)",
    html: `<p>Índice de sentimento do consumidor da <b>Universidade de Michigan</b> (base 100 = 1º tri de 1966), a partir de entrevistas
      mensais sobre finanças pessoais e expectativas para a economia. Abaixo de 80 costuma indicar pessimismo.</p>
      <p class="sub">Fonte: FRED (Fed de St. Louis), série UMCSENT da Universidade de Michigan.</p>`,
  },
  pce_eua: {
    titulo: "Inflação do PCE",
    html: `<p>Índice de preços dos gastos de consumo pessoal (<b>PCE</b>), calculado pelo <b>BEA</b>. É a medida que o <b>Fed usa na meta de
      2%</b>. Difere do CPI porque cobre mais gastos (inclusive os pagos por terceiros, como planos de saúde), tem pesos que mudam com o
      consumo e dá menos peso a aluguel — por isso costuma ficar abaixo do CPI. O núcleo exclui alimentos e energia.</p>
      <p class="sub">Fonte: FRED (Fed de St. Louis), séries PCEPI e PCEPILFE do BEA.</p>`,
  },
  juro_real_eua: {
    titulo: "Juro real ex-post nos EUA",
    html: `<p>Teto da banda do Fed Funds vigente no fim de cada mês descontado da inflação dos 12 meses anteriores:
      <code>(1 + juro) ÷ (1 + inflação) − 1</code>, pelo CPI e pelo núcleo do PCE (a medida preferida do Fed).</p>
      <p class="sub">Fonte: cálculo do site com dados do Fed de Nova York, BLS e FRED.</p>`,
  },
  producao_euro: {
    titulo: "Produção industrial da Zona do Euro",
    html: `<p>Volume de produção da indústria (extrativa, transformação e energia; sem construção). Barras: variação no mês com ajuste sazonal;
      linha: 12 meses, ajustada por dias úteis.</p>
      <p class="sub">Fonte: Eurostat, tabela sts_inpr_m (EA21).</p>`,
  },
  varejo_euro: {
    titulo: "Vendas no varejo da Zona do Euro",
    html: `<p>Volume (descontada a inflação) das vendas do comércio varejista, exceto veículos. Barras: variação no mês com ajuste sazonal;
      linha: 12 meses, ajustada por dias úteis.</p>
      <p class="sub">Fonte: Eurostat, tabela sts_trtu_m (EA21).</p>`,
  },
  juro_real_euro: {
    titulo: "Juro real ex-post na Zona do Euro",
    html: `<p>Taxa de depósito do BCE (a taxa de referência da política monetária desde 2019) vigente no fim de cada mês descontada da
      inflação (HICP) dos 12 meses anteriores: <code>(1 + juro) ÷ (1 + inflação) − 1</code>.</p>
      <p class="sub">Fonte: cálculo do site com dados do BCE e do Eurostat.</p>`,
  },
  empresas_mundo: {
    titulo: "Empresas do S&P 500",
    html: `<p>As cerca de 500 maiores empresas listadas nos EUA, pela carteira diária do <b>SPY</b> (fundo da State Street que replica o S&P 500 —
      a lista oficial do índice é paga). Demonstrações e indicadores vêm dos dados XBRL que cada empresa entrega à <b>SEC</b> nos relatórios 10-K
      (anual) e 10-Q (trimestral); cotações do Yahoo Finance (não oficial). Valores em US$; indicadores pelos últimos 12 meses.</p>
      <p class="sub">Fontes: SEC EDGAR (companyfacts e submissions), State Street SPDR (carteira do SPY), Yahoo Finance.</p>`,
  },
  documentos_sec: {
    titulo: "Documentos entregues à SEC",
    html: `<p><b>8-K:</b> comunicado de fato relevante, com os itens informados pela empresa (ex.: 2.02 = resultado do período, 1.01 = contrato
      relevante, 5.02 = mudança de diretores, 8.01 = outros eventos). <b>10-K:</b> relatório anual auditado. <b>10-Q:</b> relatório trimestral.
      <b>DEF 14A:</b> convocação da assembleia anual.</p>
      <p class="sub">Fonte: SEC EDGAR (submissions), com link para cada documento.</p>`,
  },
  demonstracoes_sec: {
    titulo: "Demonstrações como divulgadas à SEC",
    html: `<p>Demonstração do resultado, balanço e fluxo de caixa do último 10-K (anual, com 3 anos de resultado e 2 de balanço) ou do último 10-Q
      (trimestral, com o trimestre e o acumulado do ano), exatamente com as linhas, os nomes e a abertura que a empresa divulgou — em inglês, pelo
      plano de contas americano (US-GAAP). A análise vertical (AV) usa a receita total na DRE e o ativo total no balanço.</p>
      <p class="sub">Fonte: SEC EDGAR — tabelas que a SEC gera a partir do XBRL de cada relatório ("Financial Report").</p>`,
  },
  dividendos_mundo: {
    titulo: "Dividendos e recompras",
    html: `<p>Nos EUA, boa parte do retorno ao acionista vem de <b>recompras de ações</b>, além dos dividendos. As barras somam os dois, pelo caixa
      efetivamente pago no exercício (demonstração do fluxo de caixa); a linha mostra o payout (dividendos ÷ lucro). O dividendo por ação é o
      declarado no exercício.</p>
      <p class="sub">Fonte: SEC EDGAR (XBRL dos 10-K).</p>`,
  },
  pib_china: {
    titulo: "PIB da China",
    html: `<p>Crescimento real do PIB chinês: contra o mesmo trimestre do ano anterior (o número que o governo divulga e compara com a meta
      anual, ~5%) e tri/tri com ajuste sazonal. Os dados são do <b>NBS</b> (escritório de estatísticas da China), repassados à OCDE.</p>
      <p class="sub">Fonte: OCDE, Key Short-Term Economic Indicators (dados do NBS).</p>`,
  },
  descontinuada_china: {
    titulo: "Séries da China sem continuidade",
    html: `<p><b>Valor adicionado da indústria</b> (produção industrial) e <b>vendas no varejo</b>: variação contra o mesmo mês do ano anterior.
      <b>Desemprego urbano:</b> pesquisa do NBS nas cidades (total e jovens de 16 a 24 anos).</p>
      <p>Estas séries vêm do <b>espelho gratuito</b> dos dados do NBS mantido pelo DBnomics, que guarda só os últimos 13 meses e
      <b>parou de atualizar em fevereiro de 2026</b>. O site oficial do NBS bloqueia acesso automatizado e a OCDE não repassa essas séries
      de forma estável. Em janeiro e fevereiro o NBS divulga só o acumulado dos dois meses.</p>
      <p class="sub">Fonte: NBS (Escritório Nacional de Estatísticas da China), via DBnomics — série interrompida.</p>`,
  },
  comercio_china: {
    titulo: "Comércio exterior da China",
    html: `<p>Variação em 12 meses do valor, em dólares, das exportações e importações de mercadorias — termômetro da demanda externa pela
      indústria chinesa e da demanda chinesa por commodities (minério, petróleo, soja).</p>
      <p class="sub">Fonte: OCDE, Key Short-Term Economic Indicators (dados da alfândega chinesa).</p>`,
  },
  antecedente_china: {
    titulo: "Indicador antecedente e confiança — China",
    html: `<p><b>Indicador antecedente composto (OCDE):</b> antecipa em 6 a 9 meses as viradas do ciclo; acima de 100 e subindo indica
      crescimento acima da tendência. <b>Confiança:</b> pesquisas com consumidores (índice) e empresas (saldo de respostas).</p>
      <p class="sub">Fonte: OCDE, Key Short-Term Economic Indicators.</p>`,
  },
  cpi_china: {
    titulo: "Inflação ao consumidor da China",
    html: `<p>Índice de preços ao consumidor (CPI) calculado pelo NBS. A meta informal do governo é de cerca de 3% ao ano; nos últimos anos a
      China conviveu com inflação perto de zero (risco de deflação).</p>
      <p class="sub">Fonte: OCDE, Key Short-Term Economic Indicators (dados do NBS).</p>`,
  },
  juros_china: {
    titulo: "Juros na China",
    html: `<p><b>Curto prazo:</b> taxa interbancária de 3 meses. <b>Longo prazo:</b> rendimento do título do governo de 10 anos.
      O Banco do Povo da China usa várias taxas (LPR, 7-day reverse repo), que não têm série oficial gratuita em dia; estas mostram a direção
      da política monetária.</p>
      <p class="sub">Fonte: OCDE, Key Short-Term Economic Indicators.</p>`,
  },
  cambio_china: {
    titulo: "Câmbio — yuan por dólar",
    html: `<p>Média mensal de yuans (CNY) por dólar. Subindo = yuan se desvalorizando.</p>
      <p class="sub">Fonte: OCDE, Key Short-Term Economic Indicators.</p>`,
  },
  global_fmi: {
    titulo: "Indicadores globais (FMI)",
    html: `<p>Dados anuais do <b>World Economic Outlook</b> do FMI para os principais países, com <b>projeções</b> para o ano corrente e os
      próximos (revistas em abril e outubro). Crescimento do PIB real, inflação média do ano, desemprego, dívida bruta e resultado nominal do
      governo (% do PIB) e saldo em conta corrente (% do PIB). Mundo, avançadas e emergentes são agregados do próprio FMI.</p>
      <p>Os botões <b>Desenvolvidos</b> e <b>Em desenvolvimento</b> tiram ou recolocam no gráfico os países de cada grupo (emergentes em linha
      tracejada); clicar no nome de um país na legenda tira só ele — útil, por exemplo, para esconder a inflação da Argentina e da Turquia,
      que achata as demais. A Coreia do Sul está entre os emergentes, como nos índices de mercado; o FMI a classifica como economia avançada.</p>
      <p class="sub">Fonte: FMI, World Economic Outlook (DataMapper API).</p>`,
  },
  acoes_eua: {
    titulo: "Bolsas americanas",
    html: `<p><b>S&P 500:</b> as 500 maiores empresas dos EUA. <b>Nasdaq Composite:</b> todas as ações da Nasdaq, com peso grande de tecnologia.
      Pontos no fechamento diário, sem dividendos.</p>
      <p class="sub">Fonte: FRED (Fed de St. Louis), séries SP500 (S&P Dow Jones Indices, só 10 anos) e NASDAQCOM.</p>`,
  },
  vix: {
    titulo: "VIX",
    html: `<p>Volatilidade que o mercado de opções espera para o S&P 500 nos próximos 30 dias (% ao ano). Acima de 30 costuma indicar estresse;
      abaixo de 15, calmaria.</p>
      <p class="sub">Fonte: FRED (Fed de St. Louis), série VIXCLS da Cboe.</p>`,
  },
  petroleo: {
    titulo: "Petróleo Brent e WTI",
    html: `<p><b>Brent:</b> referência do Mar do Norte, usada pela Petrobras e pela maior parte do mundo. <b>WTI:</b> referência dos EUA.
      Preço à vista diário em dólares por barril.</p>
      <p class="sub">Fonte: FRED (Fed de St. Louis), séries DCOILBRENTEU e DCOILWTICO da EIA (Departamento de Energia dos EUA).</p>`,
  },
  commodities: {
    titulo: "Commodities (Banco Mundial)",
    html: `<p>Preços médios mensais em dólares das principais commodities, compilados pelo <b>Banco Mundial</b> ("Pink Sheet"), com o mesmo
      critério desde 1960. Úteis para acompanhar o que importa para as exportadoras da B3: minério de ferro (Vale), petróleo (Petrobras),
      soja e milho (agronegócio), café e açúcar. Celulose não faz parte da base.</p>
      <p class="sub">Fonte: Banco Mundial, Commodity Price Data (Pink Sheet), mensal.</p>`,
  },
  dolar_global: {
    titulo: "Dólar global",
    html: `<p>Índice amplo do dólar calculado pelo <b>Federal Reserve</b>: valor do dólar contra as moedas dos principais parceiros comerciais
      dos EUA, ponderado pelo comércio (jan/2006 = 100). Subindo = dólar se fortalecendo no mundo.</p>
      <p class="sub">Fonte: FRED (Fed de St. Louis), série DTWEXBGS do Federal Reserve.</p>`,
  },
  spreads_credito: {
    titulo: "Spreads de crédito",
    html: `<p>Prêmio, em pontos percentuais, que as empresas americanas pagam acima dos Treasuries: <b>high yield</b> (empresas com nota abaixo de
      grau de investimento) e <b>grau de investimento</b>. Abrem em momentos de estresse e fecham quando o apetite por risco aumenta.</p>
      <p class="sub">Fonte: FRED (Fed de St. Louis), índices ICE BofA (BAMLH0A0HYM2 e BAMLC0A0CM).</p>`,
  },
  bitcoin: {
    titulo: "Bitcoin",
    html: `<p>Preço do bitcoin em dólares na Coinbase, diário.</p>
      <p class="sub">Fonte: FRED (Fed de St. Louis), série CBBTCUSD da Coinbase.</p>`,
  },
  cpi_eua: {
    titulo: "CPI — inflação ao consumidor dos EUA",
    html: `<p>Índice de preços ao consumidor urbano (CPI-U), calculado pelo <b>BLS</b>. O <b>núcleo</b> exclui alimentos e energia.
      O Fed persegue 2% ao ano, mas medido pelo PCE (deflator do consumo), que costuma ficar um pouco abaixo do CPI.</p>
      <p>Barras: variação mensal com ajuste sazonal. Linhas: acumulado em 12 meses (sem ajuste).</p>
      <p class="sub">Fonte: U.S. Bureau of Labor Statistics (API oficial), séries CUUR0000SA0, CUUR0000SA0L1E, CUSR0000SA0 e CUSR0000SA0L1E.</p>`,
  },
  emprego_eua: {
    titulo: "Payroll e desemprego (EUA)",
    html: `<ul>
        <li><b>Payroll:</b> vagas formais criadas no mês fora do setor agrícola (pesquisa com empresas), em milhares. Sai na primeira
          sexta-feira do mês, no relatório Employment Situation, e é revisado nos dois meses seguintes.</li>
        <li><b>Desemprego:</b> taxa da pesquisa com domicílios, com ajuste sazonal.</li>
      </ul><p class="sub">Fonte: U.S. Bureau of Labor Statistics (séries CES0000000001 e LNS14000000).</p>`,
  },
  hicp: {
    titulo: "HICP — inflação da Zona do Euro",
    html: `<p>Índice Harmonizado de Preços ao Consumidor, calculado pelo <b>Eurostat</b> com a mesma metodologia em todos os países.
      É a medida da meta de 2% do BCE. O <b>núcleo</b> exclui energia, alimentos, álcool e fumo.</p>
      <p>Desde 2026 o HICP usa a nova classificação de consumo (ECOICOP ver. 2); a série inclui o histórico recalculado.</p>
      <p class="sub">Fonte: Eurostat (prc_hicp_minr).</p>`,
  },
  desemprego_euro: {
    titulo: "Desemprego na Zona do Euro",
    html: `<p>Taxa de desemprego com ajuste sazonal, padrão da OIT, para os 21 países da Zona do Euro (com a Bulgária, desde 2026).</p>
      <p class="sub">Fonte: Eurostat (une_rt_m).</p>`,
  },
  pib_euro: {
    titulo: "PIB da Zona do Euro",
    html: `<p>Crescimento real do PIB: barras contra o trimestre anterior (com ajuste sazonal) e linha contra o mesmo trimestre do ano anterior.</p>
      <p class="sub">Fonte: Eurostat (namq_10_gdp).</p>`,
  },
  juros_mundo: {
    titulo: "Juros básicos comparados",
    html: `<ul>
        <li><b>Selic meta</b> (Copom, Banco Central do Brasil).</li>
        <li><b>Fed Funds</b>: o Fed define uma banda de 0,25 ponto; o gráfico usa o teto da banda.</li>
        <li><b>BCE</b>: taxa de depósito, a que na prática ancora os juros de curto prazo na Zona do Euro.</li>
      </ul>
      <p>O <b>diferencial</b> (Selic menos a taxa de fora) é o "carry": quanto mais alto, maior o atrativo de aplicar em reais —
        com o risco de câmbio e de crédito do Brasil.</p>
      <p class="sub">Fontes: Banco Central (SGS), Fed de Nova York, BCE.</p>`,
  },
  juro_real_mundo: {
    titulo: "Juro real ex-post comparado",
    html: `<p>Para cada país, a taxa básica vigente no fim do mês descontada da inflação acumulada em 12 meses:
      <code>(1 + taxa básica) ÷ (1 + inflação 12m) − 1</code>. Mostra quão apertada está a política monetária em cada lugar,
      olhando para a inflação que já aconteceu.</p>
      <p class="sub">Brasil: Selic e IPCA. EUA: teto dos Fed Funds e CPI. Zona do Euro: depósito do BCE e HICP.</p>
      <p class="sub">Fonte: Cálculo do site com Banco Central (Selic, IPCA), Fed de Nova York (Fed Funds), BLS (CPI), BCE (depósito) e Eurostat (HICP).</p>`,
  },
  curvas_mundo: {
    titulo: "Curvas de juros comparadas",
    html: `<ul>
        <li><b>Brasil:</b> curva DI x Pré da B3 (até 10 anos), fim do dia.</li>
        <li><b>EUA:</b> curva par de Treasuries do Tesouro americano (até 30 anos).</li>
        <li><b>Zona do Euro:</b> curva à vista dos títulos AAA estimada pelo BCE (até 30 anos).</li>
      </ul>
      <p>As três são nominais, cada uma na sua moeda. As datas de referência aparecem na legenda.</p>
      <p class="sub">Fonte: B3 (DI x Pré), U.S. Department of the Treasury (Treasuries) e Banco Central Europeu (curva AAA).</p>`,
  },
  pib_nominal_mundo: {
    titulo: "PIB nominal em US$",
    html: `<p>Tamanho de cada economia em dólares correntes, por ano, segundo o World Economic Outlook do FMI (indicador NGDPD). Os anos a partir do corrente são projeções do FMI.</p>
      <p><b>Per capita</b> (botão): PIB em dólares correntes dividido pela população, também do FMI (indicador NGDPDPC). Mostra o nível de renda média de cada país, e não o tamanho da economia.</p>
      <p>Como é em dólar corrente, a variação do câmbio também mexe no valor.</p>
      <p>Fonte: FMI, World Economic Outlook (API DataMapper).</p>`,
  },
  oper_energia: {
    titulo: "Energia elétrica (ONS)",
    html: `<p>Dados abertos do Operador Nacional do Sistema Elétrico (ONS):</p>
      <ul><li><b>Carga</b>: consumo de energia mais as perdas, em MW médios por mês, por subsistema; o SIN é a soma dos quatro. O mês corrente só entra depois de fechado.</li>
      <li><b>Energia armazenada (EAR)</b>: quanto os reservatórios das hidrelétricas guardam, em % da capacidade máxima, por dia. A do SIN é a soma da energia armazenada ÷ a soma das capacidades.</li>
      <li><b>Custo marginal de operação (CMO)</b>: custo de produzir mais 1 MWh na semana, por subsistema. É a base do preço de curto prazo (PLD), que a CCEE publica mas não permite baixar automaticamente.</li></ul>
      <p>Ligado a geradoras, transmissoras e distribuidoras: chuva e reservatórios mexem com o risco hidrológico e o preço da energia; a carga, com o volume distribuído.</p>`,
  },
  oper_petroleo: {
    titulo: "Petróleo e gás (ANP)",
    html: `<p>Produção mensal de petróleo e de gás natural no Brasil, dos dados abertos da Agência Nacional do Petróleo (ANP), separada em mar e terra.</p>
      <p>Convertida para a unidade usual do setor: petróleo em mil barris por dia (m³ × 6,28981 ÷ dias do mês) e gás em milhões de m³ por dia (mil m³ ÷ dias do mês ÷ 1.000).</p>
      <p>A ANP publica os meses futuros zerados; eles ficam de fora.</p>`,
  },
  oper_combustiveis: {
    titulo: "Distribuição de combustíveis (ANP)",
    html: `<p>Vendas mensais das distribuidoras por produto, em mil m³, dos dados abertos da ANP (soma de todos os estados).</p>
      <p><b>Ciclo Otto</b> = gasolina C + etanol hidratado, o combustível dos carros. Diesel acompanha a atividade de transporte e agro; QAV, a aviação.</p>
      <p>Ligado a Vibra, Ultrapar (Ipiranga), Raízen e Cosan.</p>`,
  },
  oper_veiculos: {
    titulo: "Emplacamentos de veículos (Fenabrave)",
    html: `<p>Vendas de veículos novos pelas concessionárias (emplacamentos), por tipo, em unidades por mês. Dado da Fenabrave, republicado pelo Banco Central
      (séries SGS 7384 a 7389).</p><p>Ligado a locadoras (frota e venda de seminovos), autopeças e fabricantes de carrocerias e implementos.</p>`,
  },
  oper_aviacao: {
    titulo: "Aviação (ANAC)",
    html: `<p>Dados estatísticos do transporte aéreo da Agência Nacional de Aviação Civil (ANAC), voo a voo, somados por mês. Só voos regulares de empresas brasileiras.</p>
      <ul><li><b>Passageiros pagos</b>: embarques pagos (sem os gratuitos).</li>
      <li><b>RPK</b> (demanda): passageiros pagos × quilômetros voados. <b>ASK</b> (oferta): assentos × quilômetros voados.</li>
      <li><b>Taxa de ocupação</b> = RPK ÷ ASK do mês. <b>Participação</b> = RPK da empresa ÷ RPK de todas as empresas brasileiras.</li></ul>
      <p>Cada grupo soma suas empresas no arquivo da ANAC: Azul com a Azul Conecta; LATAM com a TAM.</p>`,
  },
  oper_commodities: {
    titulo: "Commodities exportadas (Comex Stat)",
    html: `<p>Exportações brasileiras por produto (posição de 4 dígitos do Sistema Harmonizado), do Comex Stat, do Ministério do Desenvolvimento:</p>
      <ul><li><b>Volume</b>: peso líquido exportado no mês, em mil toneladas.</li>
      <li><b>Preço implícito</b>: valor exportado (FOB, em US$) ÷ peso do mesmo mês, em US$ por tonelada. É o preço médio que o Brasil recebeu, não a cotação
        internacional (que é paga), e muda também com o mix de qualidade e de destinos.</li></ul>`,
  },
  fii_universo: {
    titulo: "Quais fundos entram (FIIs de tijolo)",
    html: `<p>Entram os fundos imobiliários que, ao mesmo tempo:</p>
      <ul><li>têm cota negociada na bolsa e tiveram negócio na B3 no último mês (arquivo oficial de cotações, COTAHIST);</li>
      <li>entregaram o informe mensal à CVM nos últimos 5 meses;</li>
      <li>têm imóveis físicos (terrenos e imóveis prontos, em construção ou para venda) somando pelo menos <b>metade do ativo</b>;</li>
      <li>informaram ao menos um imóvel pronto para renda no informe trimestral.</li></ul>
      <p>Ficam de fora os fundos de papel (CRI), os fundos de fundos e os que só têm participação em sociedades (SPEs), que não informam imóvel por imóvel.</p>
      <p class="sub">Fonte: CVM (informes mensal e trimestral de FII, dados abertos) e B3 (COTAHIST).</p>`,
  },
  fii_segmentos: {
    titulo: "Segmentos dos FIIs de tijolo",
    html: `<p>Segmento como a administradora informa à CVM no informe mensal (Logística, Escritórios, Shoppings, Varejo, Hospital, Hotel, Residencial,
      Multicategoria e Outros). "Multicategoria" reúne fundos com imóveis de mais de um tipo.</p>
      <p>Cada coluna é a <b>mediana</b> dos fundos do segmento (o fundo do meio da fila), que não se deixa levar por um fundo fora da curva.
      Spread = mediana do DY 12m − taxa real da NTN-B de ~5 anos. Vacância marcada com ⚠ (valor que parece ser taxa de ocupação) fica fora da mediana.</p>
      <p class="sub">Fonte: CVM, B3 e Fundos.NET; cálculos do site.</p>`,
  },
  fii_spread: {
    titulo: "Dividend yield × NTN-B",
    html: `<p>Compara o rendimento dos FIIs com o juro real pago pelo Tesouro IPCA+ (NTN-B), a referência mais usada para o setor: os aluguéis costumam ser
      corrigidos pela inflação, como o principal da NTN-B.</p>
      <ul><li><b>DY 12m</b>: soma dos rendimentos por cota com data-com nos últimos 12 meses ÷ cotação atual (mediana dos fundos do segmento).</li>
      <li><b>NTN-B</b>: taxa real do título IPCA+ com vencimento mais perto de 5 anos, na curva oficial do Tesouro (a mesma da seção Juros), na data indicada.</li></ul>
      <p>O DY dos FIIs é isento de IR para a pessoa física (nas regras atuais); a NTN-B paga IR. A comparação é bruta.</p>
      <p class="sub">Fonte: Fundos.NET (avisos de rendimentos), B3 (cotação) e Tesouro Transparente (NTN-B).</p>`,
  },
  fii_pvp: {
    titulo: "P/VP",
    html: `<p><b>Cotação ÷ valor patrimonial da cota.</b> O valor patrimonial (patrimônio líquido ÷ cotas) é o informado pela administradora à CVM no informe mensal;
      os imóveis entram nele pelo valor justo dos laudos de avaliação.</p>
      <p>P/VP abaixo de 1,0x: o mercado paga menos que o valor contábil dos imóveis (desconto); acima de 1,0x: paga mais (prêmio).
      No gráfico do fundo, cada semana usa o valor patrimonial do último informe mensal já existente naquela data.</p>
      <p class="sub">Fonte: CVM (valor patrimonial), B3 (cotação atual) e Yahoo (cotação semanal do gráfico, não oficial).</p>`,
  },
  fii_comparativo: {
    titulo: "Comparativo por segmento",
    html: `<p>Escolha um segmento: aparecem todos os fundos dele, com a <b>média</b> e a <b>mediana</b> do segmento no topo.</p>
      <p>Em cada indicador, ▲ marca o fundo acima da média simples do segmento e ▼ abaixo. As cores só indicam o lado, sem dizer se é melhor ou pior.</p>
      <p>P/VP e DY 12m: cotação oficial da B3 e rendimentos dos avisos do Fundos.NET. Vacância e inadimplência: último informe trimestral à CVM.
      Patrimônio: último informe mensal. Liquidez: volume financeiro médio por pregão no último mês (COTAHIST da B3).</p>`,
  },
  fii_planilhao: {
    titulo: "Planilhão de FIIs de tijolo",
    html: `<p><b>Filtros</b>: patrimônio líquido e liquidez mínimos (a tela abre em R$ 350 milhões e R$ 1 milhão por pregão), segmento e gestora. Só mudam o que aparece
      na lista: as medianas dos setores continuam com todos os fundos.</p>
      <ul><li><b>Preço</b>: último fechamento no arquivo oficial de cotações da B3 (COTAHIST, mercado à vista).</li>
      <li><b>P/VP</b>: preço ÷ valor patrimonial da cota do último informe mensal à CVM.</li>
      <li><b>DY 12m</b>: rendimentos por cota com data-com nos últimos 12 meses ÷ preço. Os rendimentos vêm dos avisos estruturados do Fundos.NET;
        enquanto os avisos de 12 meses não foram todos lidos, os mais antigos vêm da Yahoo (a página do fundo diz a fonte).</li>
      <li><b>Patrimônio</b>: último informe mensal à CVM. <b>Gestora</b>: informe anual à CVM.</li>
      <li><b>Liquidez/dia</b>: volume financeiro negociado nos últimos 21 pregões ÷ 21.</li>
      <li><b>Vacância física</b>: área vaga ÷ área total dos imóveis prontos para renda. Do último informe trimestral à CVM.</li></ul>
      <p>⚠ = valor como informado, mas com inconsistência apontada pela verificação automática (veja a página do fundo).</p>`,
  },
  fii_cadastro: {
    titulo: "Dados do fundo",
    html: `<p>Cadastro do fundo como a administradora informa à CVM no informe mensal (quando o campo vem vazio no mês mais recente, vale o último preenchido).
      Mandato vem do informe trimestral. Patrimônio líquido e número de cotistas: série mensal do informe mensal.</p>
      <p class="sub">Fonte: CVM — informe mensal de FII (dados abertos); liquidez: B3 (COTAHIST).</p>`,
  },
  fii_composicao: {
    titulo: "Composição do ativo e do passivo",
    html: `<p>Itens do ativo e do passivo do último informe mensal à CVM, agrupados: imóveis prontos, em construção e para venda, terrenos, participação em
      sociedades (SPEs), cotas de outros FIIs, CRI/CRA, LCI/LCA, caixa e renda fixa (necessidades de liquidez) e valores a receber.</p>
      <p>No passivo, as obrigações por aquisição de imóveis e de securitização de recebíveis são as "dívidas" do fundo (imóvel comprado a prazo ou aluguel
      antecipado com CRI).</p><p class="sub">Fonte: CVM — informe mensal de FII, arquivo de ativo e passivo.</p>`,
  },
  fii_cotacao: {
    titulo: "Cotação × valor patrimonial da cota",
    html: `<p>Linha azul: cotação de fechamento semanal (Yahoo, não oficial, sem ajuste por rendimentos). Linha âmbar: valor patrimonial da cota informado à CVM
      a cada mês. A distância entre as duas é o P/VP.</p><p>A cotação dos cartões e do P/VP atual é a oficial da B3 (COTAHIST).</p>`,
  },
  fii_dy: {
    titulo: "Rendimentos e dividend yield",
    html: `<ul><li><b>Rendimentos</b>: valor por cota do aviso estruturado "Rendimentos e Amortizações" que a administradora entrega no Fundos.NET
        (data-com, valor e data de pagamento). Antes do primeiro aviso lido pelo site, a Yahoo (data ex, não oficial).</li>
      <li><b>DY 12m</b>: rendimentos com data-com nos 12 meses até a data da cotação ÷ cotação. No gráfico, o DY de cada mês usa a cotação do fim daquele mês.</li>
      <li>Amortizações (devolução de capital) não entram no DY.</li></ul>`,
  },
  fii_vacancia: {
    titulo: "Vacância física e inadimplência",
    html: `<p>Calculadas a partir dos imóveis prontos para renda do informe trimestral à CVM:</p>
      <ul><li><b>Vacância física</b> = soma de (área × vacância de cada imóvel) ÷ área total.</li>
      <li><b>Inadimplência</b> = média da inadimplência dos imóveis, ponderada pela participação de cada um na receita do fundo.</li></ul>
      <p>Vacância financeira (aluguel que deixa de entrar) não é informada à CVM imóvel por imóvel; aparece nos relatórios gerenciais (aba Documentos).</p>`,
  },
  fii_rentabilidade: {
    titulo: "Rentabilidade informada à CVM",
    html: `<ul><li><b>Dividend yield do mês</b>: rendimento do mês como percentual, como a administradora informa à CVM.</li>
      <li><b>Rentabilidade efetiva</b>: rendimento do mês somado à variação do valor patrimonial da cota, como informado.</li>
      <li><b>Rentabilidade patrimonial</b>: variação do valor patrimonial da cota no mês.</li></ul>
      <p>As bases de cálculo podem variar entre administradoras; por isso o DY dos cartões e do planilhão é o calculado pelo site com a cotação.</p>
      <p class="sub">Fonte: CVM — informe mensal de FII.</p>`,
  },
  fii_carteira: {
    titulo: "Carteira de imóveis",
    html: `<p><b>Página do ativo</b>: clique num imóvel da aba Ativos. Pela CVM (todos os fundos): participação na receita, vacância, inadimplência e área por trimestre
      (informe trimestral), receita estimada do imóvel = % da receita × receita de aluguel do trimestre (cálculo do site) e laudo por ano (informe anual, ligado pelo nome).
      Pela planilha da gestora (quando houver): financeiro e operacional do ativo mês a mês e laudos.</p>
      <p><b>Vencimento por ano</b>: as faixas de 3 meses do informe trimestral somadas pelo ano em que terminam, contadas da data do informe (cálculo do site).</p>
      <ul><li><b>Imóveis</b>: área, vacância, inadimplência, participação na receita e setores dos locatários de cada imóvel (informe trimestral à CVM);
        valor do laudo e valorização no ano (informe anual, ligado ao imóvel pelo nome); laudo por m² = valor ÷ área; cap rate do laudo (aproximado) =
        % da receita do imóvel × receita de aluguel anualizada do fundo ÷ valor do laudo.</li>
      <li><b>Local</b>: cidade e estado lidos no endereço (texto livre); quando o endereço não traz o estado, fica "não identificado".</li>
      <li><b>Concentração</b>: por imóvel (com a curva acumulada), por setor dos locatários e por estado.</li>
      <li><b>Evolução</b>: imóveis que entraram ou saíram da lista entre um informe trimestral e o seguinte.</li></ul>
      <p class="sub">Fontes: CVM — informes trimestral e anual de FII.</p>`,
  },
  fii_documentos: {
    titulo: "Documentos (Fundos.NET)",
    html: `<p>Lista dos documentos entregues pela administradora no Fundos.NET (sistema da B3 usado pela CVM): fatos relevantes, relatórios gerenciais,
      avisos de rendimentos, comunicados, informes, ofertas e assembleias. O link abre o documento oficial.</p>
      <p>Na primeira carga o site guarda os 300 mais recentes; depois junta os novos a cada atualização.</p>`,
  },
  fii_preco_implicito: {
    titulo: "Cap rate e preço por m² (cálculo do site)",
    html: `<p>Quanto o preço da cota paga pelos imóveis prontos para renda:</p>
      <ul><li><b>Imóveis pelo preço</b> = valor de mercado (cotação × cotas) + passivo − caixa, títulos, cotas de outros FIIs e recebíveis
        − participação em sociedades (SPEs) − imóveis em construção, para venda e terrenos (esses pelo valor contábil).</li>
      <li><b>Cap rate implícito</b> = receita de aluguel contábil do último trimestre × 4 ÷ imóveis pelo preço.
        <b>Cap rate do laudo</b> = a mesma receita ÷ valor dos imóveis prontos no informe mensal (laudo de avaliação).</li>
      <li><b>Preço por m²</b> = imóveis pelo preço (ou do laudo) ÷ área dos imóveis prontos para renda do informe trimestral.</li></ul>
      <p>É aproximado: usa a receita bruta de aluguel (sem descontar despesas dos imóveis), anualiza um só trimestre e junta datas diferentes
      (composição do informe mensal, receita do trimestral). A receita das SPEs não aparece como aluguel, por isso elas saem da conta.
      Cap rate implícito acima do laudo = o mercado paga pelos imóveis menos do que o laudo diz que valem.</p>
      <p class="sub">Fontes: CVM — informes mensal (ativo e passivo) e trimestral (resultado e imóveis); B3 — cotação.</p>`,
  },
  fii_renda_trimestral: {
    titulo: "Receita, resultado e distribuição",
    html: `<ul><li><b>Receita de aluguel</b>: contábil (competência) e a recebida no caixa no trimestre, como informadas no trimestral à CVM.</li>
      <li><b>Resultado do trimestre</b>: resultado líquido pelo caixa, a base legal da distribuição (o FII distribui ao menos 95% do resultado do semestre).</li>
      <li><b>Rendimentos declarados</b>: a CVM traz o valor acumulado no semestre; o site separa o trimestre subtraindo o trimestre anterior.</li>
      <li><b>Distribuído ÷ resultado</b>: percentual do resultado do semestre declarado como rendimento, como informado. Acima de 100% = distribuiu
        mais do que gerou (usou reserva ou ganho de venda).</li>
      <li><b>Resultado por cota por mês</b> = resultado do último trimestre ÷ cotas ÷ 3, para comparar com o rendimento mensal.</li></ul>
      <p class="sub">Fonte: CVM — informe trimestral de FII (resultado contábil e financeiro).</p>`,
  },
  fii_contratos: {
    titulo: "Contratos de locação",
    html: `<ul><li><b>Prazo até o vencimento</b>: % da receita do fundo cujos contratos vencem em cada faixa, como a administradora informa no trimestral.
        Receita que vence logo é risco de renovação (aluguel menor ou vacância), mas também chance de revisão para cima.</li>
      <li><b>Indexador</b>: % da receita corrigida por IPCA, IGP-M, INPC ou INCC.</li>
      <li><b>Descrição</b>: texto da administradora sobre contratos típicos (lei do inquilinato, revisão a cada 3 anos) e atípicos (prazo longo,
        multa alta, sem revisão).</li></ul>
      <p class="sub">Fonte: CVM — informe trimestral de FII (complemento). Nem todo fundo preenche.</p>`,
  },
  fii_retorno: {
    titulo: "Retorno total",
    html: `<p>Quanto rendeu quem comprou a cota no início do período e reinvestiu cada rendimento na própria cota: cotação semanal (Yahoo, não oficial)
      e rendimentos por data-com, reinvestidos na cotação da semana. Não desconta imposto nem custos de negociação.</p>
      <p>CDI e IPCA acumulados nos meses do período (Banco Central e IBGE). O IFIX (índice de FIIs da B3) entra quando a fonte for definida.</p>`,
  },
  fii_prestadores: {
    titulo: "Prestadores de serviço",
    html: `<ul><li><b>Administrador</b>: responsável legal pelo fundo perante a CVM (informe mensal).</li>
      <li><b>Gestor</b>: quem decide a compra e a venda dos imóveis e dos demais ativos. Vem do último informe anual entregue à CVM.</li>
      <li><b>Auditor independente</b>: audita as demonstrações financeiras anuais (informe anual).</li></ul>
      <p class="sub">Fontes: CVM — informes mensal e anual de FII (dados abertos).</p>`,
  },
  fii_taxas: {
    titulo: "Taxas e custos",
    html: `<ul><li><b>Taxa de administração e custódia no mês</b>: despesa do mês como percentual do patrimônio, como informado no informe mensal.
        O valor anual é aproximado (× 12): a taxa contratual pode ser calculada sobre o valor de mercado, e não sobre o patrimônio.</li>
      <li><b>Taxa de performance</b>: o site procura a palavra "performance" (ou "desempenho") na política de remuneração do informe anual.</li>
      <li><b>Política de remuneração</b>: texto do informe anual, com a taxa contratual e a base de cálculo.</li></ul>`,
  },
  fii_regulamento: {
    titulo: "Política e regulamento",
    html: `<p>O objetivo e a política de investimento estão no regulamento (documento em PDF); a leitura por IA será feita depois.
      A última alteração é o documento mais recente do tipo Regulamento ou Instrumento de Alteração do Regulamento entre os ativos no Fundos.NET.</p>`,
  },
  fii_indicadores_fin: {
    titulo: "Indicadores financeiros",
    html: `<ul><li><b>Rendimento mensal</b>: aviso de rendimentos (estruturado) do Fundos.NET, pela data-com. Antes do primeiro aviso lido, Yahoo (não oficial).</li>
      <li><b>DY 12m</b> = rendimentos com data-com nos 12 meses ÷ cotação; <b>sobre o valor patrimonial</b> = os mesmos rendimentos ÷ valor patrimonial da cota (informe mensal).</li>
      <li><b>Spread</b> = DY 12m − taxa real da NTN-B de ~5 anos.</li>
      <li><b>Resultado recorrente ÷ rendimentos</b> = resultado do caixa dos 4 últimos trimestres sem venda de imóveis, de títulos e ajustes ÷ rendimentos declarados.</li>
      <li><b>P/VP</b> = cotação ÷ valor patrimonial da cota; <b>dívida ÷ ativo</b> = obrigações por aquisição de imóveis e de securitização ÷ ativo total.</li>
      <li><b>Retorno total</b>: cotação semanal com os rendimentos reinvestidos na semana da data-com, contra CDI e IPCA.</li></ul>
      <p>Colunas: hoje, 12 meses atrás, menor e maior valor em 5 anos (fins de trimestre ou meses) e mediana dos fundos do setor de análise. Cálculos do site.</p>
      <p class="sub">Fonte: Fundos.NET, B3, CVM, Tesouro, Banco Central e IBGE; Yahoo (cotação semanal dos gráficos e rendimentos antigos, não oficial).</p>`,
  },
  fii_indicadores_op: {
    titulo: "Indicadores operacionais",
    html: `<ul><li><b>Vacância física</b>: média ponderada pela área dos imóveis prontos; <b>inadimplência</b>: ponderada pela receita (informe trimestral).</li>
      <li><b>Receita de aluguel</b> do trimestre (competência) e <b>por m²</b> = receita × 4 ÷ área.</li>
      <li><b>NOI por m²</b> (para comparar períodos com números diferentes de imóveis): pela CVM, NOI dos imóveis de 4 trimestres pelo caixa (aluguel recebido + outras
        receitas e despesas dos imóveis, sem venda e reavaliação) ÷ área média dos 4 trimestres; com planilha da gestora, NOI caixa de 12 meses na participação ÷ ABL
        própria média dos 12 meses. Cálculos do site. Em fundos com participação parcial nos imóveis (shoppings), a área informada à CVM é a total do imóvel, por isso
        nesses fundos vale a conta da gestora.</li>
      <li><b>Receita vencendo em 12 meses</b> e <b>prazo médio dos contratos</b> (aproximado pelo meio de cada faixa de vencimento; acima de 36 meses conta como 36).</li>
      <li>Nos fundos com planilha de fundamentos da gestora: <b>ocupação</b>, <b>SSR</b> (aluguel nas mesmas lojas), <b>SSS</b> (vendas nas mesmas lojas) e <b>custo de ocupação</b>,
        como na planilha; SSR e SSS comparados com o IPCA de 12 meses.</li></ul>
      <p class="sub">Fonte: CVM (informe trimestral) e planilha da gestora; cálculos do site.</p>`,
  },
  fii_gestora: {
    titulo: "Planilha de fundamentos da gestora",
    html: `<p>Nos fundos acompanhados, quando a gestora divulga uma <b>planilha de fundamentos</b> no RI, o site lê a planilha e mostra os números como estão nela:
      resultado do fundo (recorrente, não recorrente, rendimento e reserva por cota), NOI do portfólio pelo regime de caixa e de competência, e, por ativo e mês,
      participação do fundo, NOI, receita, aluguel mínimo e variável, estacionamento, vendas, ocupação, vendas e aluguel nas mesmas lojas (SSS e SSR), inadimplência,
      desconto, custo de ocupação e laudos de avaliação.</p>
      <ul><li>Valores "100% do ativo" são do shopping inteiro; a participação do fundo vem da própria planilha. "Total" = linha total da planilha (ponderada pela participação).</li>
      <li>Frações da planilha aparecem em %. Cálculos do site estão marcados: NOI de 12 meses (soma dos 12 últimos meses), NOI na participação (× participação) e
        cap rate do laudo (NOI caixa de 12 meses ÷ laudo mais recente, ambos de 100% do ativo).</li>
      <li>O demonstrativo gerencial da gestora não é auditado e fica separado das demonstrações financeiras auditadas; as fontes não são comparadas entre si.</li>
      <li>SSS e SSR comparados com o IPCA acumulado em 12 meses (IBGE): mostra se o aluguel dos mesmos espaços acompanha a inflação.</li>
      <li>Carteira = linha "Total" da planilha (na participação do fundo); página do ativo = o shopping a 100%. Trimestral e anual = soma dos meses; no ano corrente,
        incompleto, o anual usa os últimos 12 meses (LTM); por m² = valor do período ÷ área média dos meses (ABL própria na carteira, ABL total no ativo). SSR e SSS
        "12 meses acumulados" = média das 12 variações mensais ano contra ano. Cálculos do site.</li>
      <li>O "aluguel" que o fundo informa à CVM no informe trimestral corresponde, na prática, ao NOI caixa repassado pelos shoppings (não à soma das receitas dos
        shoppings); as duas fontes diferem em datas e ajustes e não são comparadas no site.</li></ul>
      <p class="sub">Fonte: planilha de fundamentos da gestora (data-base no título de cada quadro) e IBGE (IPCA); cálculos do site indicados acima.</p>`,
  },
  fii_resultado_origem: {
    titulo: "Resultado por origem e resultado recorrente",
    html: `<p>Resultado do trimestre pelo caixa (o que serve de base para a distribuição de 95% dos FIIs), separado pelos grupos que a administradora informa
      no informe trimestral à CVM:</p>
      <ul><li><b>Aluguel</b>: receita de aluguel recebida.</li>
      <li><b>Aplicações, títulos e outras receitas</b>: CRI, LCI, cotas de outros FIIs, caixa, outras receitas e despesas dos imóveis (manutenção) e o que não cabe nos grupos.</li>
      <li><b>Venda de imóveis</b> (receita de venda − custo, inclusive imóveis em estoque), <b>venda de títulos e cotas</b> e <b>ajustes a valor justo</b>: não recorrentes.</li>
      <li><b>Despesas do fundo</b>: taxa de administração, custódia, auditoria, honorários e outras.</li></ul>
      <p><b>Resultado recorrente</b> (cálculo do site) = resultado do trimestre − venda de imóveis − venda de títulos e cotas − ajustes a valor justo.
      <b>Cobertura recorrente</b> = resultado recorrente dos 4 últimos trimestres ÷ rendimentos declarados nos mesmos trimestres. Abaixo de 1,0x, parte do
      rendimento veio de resultado não recorrente ou de reserva. Lucro na venda de imóveis é receita legítima pela regra dos FIIs; aqui só se separa o que tende
      a se repetir do que não tende.</p>
      <p>Itens não recorrentes que a CVM não separa (multa rescisória, renda mínima garantida, atrasados recebidos, antecipações) ficam no recorrente; nos fundos
      acompanhados, aparecem no Acompanhamento. Por cota: trimestre com emissão de cotas tem cotas novas antes da renda dos imóveis comprados, e o valor por cota fica menor.</p>
      <p class="sub">Fonte: CVM (informe trimestral, resultado financeiro); cálculos do site.</p>`,
  },
  fii_valuation: {
    titulo: "Valuation: modelo de dividendos (Gordon), nominal",
    html: `<p><b>Preço pelo modelo = rendimento base × 12 × (1 + g) ÷ (k − g)</b>, o modelo de desconto de dividendos com crescimento constante (Gordon), em termos nominais.</p>
      <ul><li><b>Rendimento base</b>: último rendimento anunciado (aviso de rendimentos do Fundos.NET), média dos 12 meses ou resultado recorrente por cota (média dos 4 últimos
        trimestres, sem venda de imóveis, de títulos e ajustes).</li>
      <li><b>k = retorno exigido</b> = (1 + taxa real da NTN-B mais longa sem cupom — Tesouro IPCA+ de maior vencimento na curva oficial) × (1 + IPCA esperado em 12 meses no
        Focus) − 1 + yield acima da NTN-B. Padrão do yield: mediana do setor do DY 12m − NTN-B.</li>
      <li><b>g = crescimento do dividendo</b>; padrão = IPCA esperado (repasse integral da inflação). Repasse = g ÷ IPCA esperado.</li>
      <li><b>Yield acima da NTN-B implícito</b>: o prêmio que faz o modelo dar a cotação.</li></ul>
      <p>O modelo só vale com k maior que g e supõe crescimento constante para sempre; veja a sensibilidade. Cálculo do site com premissas escolhidas: não é preço-alvo nem
        recomendação. Rendimento isento de IR para a pessoa física nas regras atuais; a NTN-B paga IR (comparação bruta).</p>
      <p class="sub">Fonte: Fundos.NET (rendimentos), B3 (cotação), Tesouro (NTN-B) e Banco Central (Focus); cálculos do site.</p>`,
  },

  fii_valuation_hist: {
    titulo: "Valuation: yield implícito no tempo",
    html: `<p>Em cada mês, o yield acima da NTN-B que a cotação do fim do mês embute pelo modelo de Gordon, com a média mensal dos rendimentos de 12 meses (o último
      rendimento faria picos nos meses de extraordinário) e a NTN-B mais longa sem cupom com taxa naquele mês. Real: crescimento real 0% (rendimento × 12 ÷ cotação −
      NTN-B real). Nominal: crescimento = IPCA esperado (Focus) do mês e NTN-B corrigida por ele.</p>
      <p>Mostra se o mercado está pedindo mais ou menos prêmio sobre o título público do que no passado. Meses com menos de 10 rendimentos na janela ficam de fora
      (a linha liga os pontos vizinhos).</p>
      <p class="sub">Fonte: Fundos.NET e Yahoo (rendimentos antigos e cotação semanal, não oficial), Tesouro Transparente (NTN-B) e Banco Central (Focus); cálculos do site.</p>`,
  },
  fii_resumo_situacao: {
    titulo: "Resumo: situação atual",
    html: `<p>Cada linha compara o número de hoje com o <b>próprio fundo nos últimos 5 anos</b> (menor e maior valor nos fins de trimestre) e com a
      <b>mediana dos fundos de tijolo do mesmo setor de análise</b> hoje. A coluna 12 meses mostra os últimos 5 fins de trimestre.</p>
      <ul><li><b>P/VP</b> = cotação ÷ valor patrimonial da cota do informe mensal. Hoje com a cotação oficial da B3; nos trimestres, com a cotação da última semana
        do trimestre (Yahoo, não oficial).</li>
      <li><b>DY 12m</b> = rendimentos por cota com data-com nos 12 meses do calendário até o mês ÷ cotação.</li>
      <li><b>Spread</b> = DY 12m − taxa real do Tesouro IPCA+ com juros semestrais (NTN-B) de vencimento mais perto de 5 anos (hoje: curva oficial do Tesouro;
        nos trimestres: taxa do fim do mês).</li>
      <li><b>Cap rate implícito</b> = receita de aluguel do trimestre × 4 ÷ (valor de mercado + passivo − caixa, títulos, cotas de FII, recebíveis, SPEs e imóveis
        em obra, à venda ou terrenos). Fica em branco quando a conta perde sentido (veja os avisos em Indicadores).</li>
      <li><b>Rendimento mensal</b>: último aviso de rendimento; <b>receita de aluguel</b>: informe trimestral à CVM (contábil).</li>
      <li><b>Resultado ÷ rendimentos</b> = soma do resultado financeiro dos 4 últimos trimestres ÷ soma dos rendimentos declarados nos mesmos trimestres
        (informe trimestral). Abaixo de 1,0x o fundo distribuiu mais do que gerou no período.</li>
      <li><b>Resultado recorrente ÷ rendimentos</b> = o mesmo, tirando do resultado a venda de imóveis, a venda de títulos e cotas e os ajustes a valor justo
        (veja o ⓘ do gráfico de resultado por origem em Indicadores).</li>
      <li><b>Vacância física</b>: média ponderada pela área dos imóveis prontos (informe trimestral).</li>
      <li><b>Receita vencendo em 12 meses</b> = soma das faixas de vencimento dos contratos até 12 meses, em % da receita (informe trimestral).</li>
      <li><b>Dívida ÷ ativo</b> = (obrigações por aquisição de imóveis + obrigações de securitização de recebíveis) ÷ ativo total (informe mensal).</li></ul>
      <p>Medianas do setor só com ao menos 3 fundos com o número; vacância marcada com ⚠ fica fora. A leitura (alto, baixo, subindo, caindo) é uma descrição dos
        números, não recomendação.</p>
      <p class="sub">Fonte: CVM (informes mensal e trimestral), B3 (cotação de hoje), Fundos.NET (rendimentos), Tesouro (NTN-B) e Yahoo (cotação semanal, não oficial); cálculos do site.</p>`,
  },
  fii_resumo_evolucao: {
    titulo: "Resumo: evolução",
    html: `<p>Os mesmos indicadores da tabela, trimestre a trimestre, um gráfico embaixo do outro na mesma linha do tempo: assim dá para ver a causa junto do efeito
      (por exemplo, a receita subindo depois de uma emissão de cotas e das compras feitas com o dinheiro).</p>
      <ul><li><b>Linha cheia</b>: o fundo. <b>Tracejada</b>: mediana dos fundos de tijolo do mesmo setor em cada trimestre (com ao menos 3 fundos).</li>
      <li><b>Topo</b>: emissões de cotas (aumento do número de cotas no informe mensal), compras e vendas de imóveis (informe trimestral), as mesmas do Histórico.
        Passe o mouse num trimestre para ver o que aconteceu nele.</li></ul>
      <p>Fórmulas no ⓘ da tabela de situação atual. A barra de baixo muda o período (abre nos últimos 5 anos; a série começa no primeiro trimestre com informe trimestral guardado).</p>
      <p class="sub">Fonte: CVM, Fundos.NET, Tesouro e Yahoo (cotação semanal, não oficial); cálculos do site.</p>`,
  },
  fii_resumo_sinais: {
    titulo: "Resumo: sinais automáticos",
    html: `<p>Regras simples aplicadas aos mesmos números, para apontar o que está fora do padrão do fundo ou acima dos limites usados para o setor:</p>
      <ul><li>P/VP fora da faixa de 5 anos; vacância na menor ou na maior marca de 5 anos, ou acima do limite do setor;</li>
      <li>aumento ou redução do rendimento mensal nos últimos 12 meses (a partir da variação indicada);</li>
      <li>resultado de 4 trimestres que não cobre os rendimentos declarados;</li>
      <li>receita de aluguel com variação grande em 12 meses; receita com contrato vencendo em 12 meses acima do limite;</li>
      <li>dívida ÷ ativo acima do limite ou bem acima da mediana do setor; spread DY − NTN-B abaixo do mínimo.</li></ul>
      <p>Cores: vermelho = limite rompido ou piora; âmbar = fora do padrão, a acompanhar; verde = melhora ou dentro do limite; cinza = informação.
        Os limites ficam por setor no arquivo de setores da seção (abordagem do setor na análise) e aparecem embaixo do quadro. É leitura dos dados, não recomendação.</p>`,
  },
  fii_resumo_setor: {
    titulo: "Resumo: posição no setor",
    html: `<p>P/VP (eixo horizontal) × DY 12m (eixo vertical) de todos os fundos de tijolo do mesmo setor de análise, com o fundo em destaque e as medianas do setor
      tracejadas. Fundos à direita negociam mais caros em relação ao patrimônio; mais acima pagam mais rendimento em relação à cotação.</p>
      <p>Cotação oficial da B3, valor patrimonial do último informe mensal e rendimentos dos avisos do Fundos.NET. Fora do gráfico: P/VP acima de 2x ou DY acima de 25%.</p>
      <p class="sub">Fonte: B3, CVM e Fundos.NET; cálculos do site.</p>`,
  },
  fii_acompanhamento: {
    titulo: "Acompanhamento",
    html: `<p>Só para os fundos monitorados. Resumo de cada relatório gerencial mensal (desde jan/2022), escrito com IA a partir do texto oficial do
      documento no Fundos.NET, em quatro partes: rendimentos e resultado; locações e contratos (entradas, saídas, renovações, revisionais); outros fatos
      (compras, vendas, obras, emissões, dívida, assembleias); e comentários e projeções do gestor, separados dos fatos.</p>
      <p>Os números são os informados pelo gestor no relatório (por cota, regime caixa), não cálculos do site. A visão trimestral junta os 3 meses do
      período; a semestral, os 6; a anual, os 12. Relatórios publicados só como imagem (sem texto legível) ficam sinalizados.</p>
      <p>O mês de cada documento é o de referência informado no Fundos.NET (ou, sem ele, o da entrega). Fatos relevantes, comunicados e assembleias
      estão resumidos na aba Histórico.</p>`,
  },
  fii_historico: {
    titulo: "Histórico",
    html: `<p>Acontecimentos do fundo desde 2016, cada um no mês em que aconteceu. Quando um acontecimento se liga a outro anterior, a linha
      "ligado a" aponta o mês de origem (exemplo: encerramento de uma oferta ligado ao início; investimento do ano ligado à aquisição do imóvel).</p>
      <ul><li><b>Imóveis</b>: aquisições (informe trimestral; o mês é o do fim do trimestre), vendas com data exata (trimestral), investimentos do ano
        com valor e origem do dinheiro (informe anual).</li>
      <li><b>Cotas</b>: emissões e reduções (mudança no número de cotas do informe mensal), amortizações, aprovação de emissões e início e
        encerramento de ofertas (Fundos.NET).</li>
      <li><b>Gestão e governança</b>: troca de administrador, de nome ou de segmento (informe mensal), troca de gestor e mudança da política de
        remuneração (informe anual), transações com partes relacionadas, assembleias e alterações do regulamento.</li>
      <li><b>Fatos relevantes</b>: lista com link; o resumo e a classificação por IA virão depois.</li></ul>`,
  },
  fii_operacional: {
    titulo: "Indicadores operacionais",
    html: `<ul><li><b>ABL</b>: área bruta locável, aqui a soma da área dos imóveis prontos para renda do informe trimestral à CVM.</li>
      <li><b>Receita anualizada por m² de ABL</b> = receita de aluguel contábil do trimestre × 4 ÷ ABL (cálculo do site).</li>
      <li><b>SSR</b> (same store rent): variação do aluguel nos mesmos imóveis, sem aquisições e vendas. Não vem na CVM; virá dos relatórios gerenciais.</li></ul>`,
  },
  fii_demonstrativos: {
    titulo: "Demonstrativos (informe trimestral à CVM)",
    html: `<p>Resultado de cada trimestre como a administradora informou no <b>informe trimestral à CVM</b>, linha a linha, em dois regimes:</p>
      <ul><li><b>Pelo caixa</b> (resultado financeiro): o que entrou e saiu de caixa; é a base da distribuição de 95% do resultado do semestre.</li>
      <li><b>Por competência</b> (contábil): inclui receitas e despesas do período ainda não recebidas ou pagas e o ajuste a valor justo dos imóveis (reavaliação).</li></ul>
      <p>Grupos: imóveis para renda (aluguel, manutenção, venda, reavaliação), imóveis em estoque, títulos e cotas (CRI, LCI, cotas de FII), aplicações de liquidez,
      despesas do fundo (taxa de administração, custódia, auditoria etc.). Visões: trimestral, 12 meses (soma de 4 trimestres) e anual (ano em curso marcado "até").
      Por cota = valor ÷ cotas no fim do período (cálculo do site). Rendimentos declarados: a CVM informa o acumulado do semestre; o site separa o trimestre.</p>
      <p><b>Balanço resumido</b>: ativo e passivo por grupo e patrimônio líquido do informe mensal à CVM do último mês de cada período.</p>
      <p>Não são demonstrações auditadas e não há fluxo de caixa formal nem notas explicativas. Erros de preenchimento da administradora ficam como na fonte.
      Nos fundos com planilha de fundamentos, o resultado gerencial da gestora aparece em quadro separado.</p>
      <p class="sub">Fonte: CVM (informes trimestral e mensal de FII, dados abertos).</p>`,
  },

  fii_alavancagem: {
    titulo: "Alavancagem",
    html: `<ul><li><b>Passivo ÷ ativo</b> = (ativo − patrimônio líquido) ÷ ativo, do informe mensal à CVM.</li>
      <li><b>Dívida ÷ ativo</b>: obrigações por aquisição de imóveis e de securitização de recebíveis (CRI lastreado nos aluguéis) ÷ ativo.</li></ul>`,
  },
  fii_setor_analise: {
    titulo: "Setor de análise",
    html: `<p>Cada setor tem uma forma própria de análise: logística, lajes corporativas, shoppings e renda urbana olham indicadores diferentes.
      O setor de análise é o segmento informado à CVM ou, quando ele é genérico (como "Multicategoria"), o setor atribuído na análise do fundo.</p>
      <p>"O que olhar" resume os pontos do setor; as análises registradas são leituras dos dados, não recomendação de compra ou venda.</p>`,
  },
  fatos_relevantes: {
    titulo: "Fatos relevantes recentes",
    html: `<p>Fatos relevantes entregues à CVM pelas empresas acompanhadas, do mais recente para o mais antigo, com link para o documento oficial.</p>
      <ul><li><b>Ao longo do dia</b> (5 vezes nos dias úteis: 08h15, 10h15, 13h15, 17h15 e 20h15, além da atualização diária): consulta de documentos da CVM (RAD),
        a mesma usada no site da CVM, com a hora da entrega.</li>
      <li><b>Histórico</b>: arquivo de dados abertos da CVM (IPE), que chega com alguns dias de atraso.</li></ul>
      <p>O agendador gratuito do GitHub pode atrasar uma rodada; o horário da última busca aparece na nota.</p>`,
  },
  divida_prazo: {
    titulo: "Dívida de curto e de longo prazo",
    html: `<p>Empréstimos, financiamentos e debêntures como a empresa informa à CVM: <b>curto prazo</b> = passivo circulante (conta 2.01.04, vence em até
      12 meses); <b>longo prazo</b> = passivo não circulante (conta 2.02.01). A linha mostra quanto da dívida vence em até 12 meses.</p>
      <p>Muita dívida no curto prazo com pouco caixa indica risco de refinanciamento.</p>`,
  },
  divida_capital: {
    titulo: "Dívida líquida sobre capital e sobre patrimônio",
    html: `<ul><li><b>Dívida líquida / capital</b> = dívida líquida ÷ (dívida líquida + patrimônio líquido): quanto do capital empregado vem de terceiros.</li>
      <li><b>Dívida líquida / PL</b> = dívida líquida ÷ patrimônio líquido.</li></ul>
      <p>Saldos do fim de cada período. Valores negativos = a empresa tem mais caixa que dívida. Com o seletor "+ Arrendamentos", a dívida inclui o IFRS 16.</p>`,
  },
  cobertura_juros: {
    titulo: "Índice de cobertura de juros",
    html: `<p><b>EBIT ÷ despesas financeiras</b>: quantas vezes o lucro operacional paga o custo da dívida. Abaixo de 1x, o resultado operacional não cobre as despesas financeiras.</p>
      <p>Barras: o próprio período (trimestre, semestre ou ano). Linha: últimos 12 meses. As despesas financeiras da CVM (conta 3.06.02) incluem juros,
      variação cambial e monetária e outros encargos, não só juros.</p>`,
  },
  liquidez: {
    titulo: "Índices de liquidez",
    html: `<ul><li><b>Corrente</b> = ativo circulante ÷ passivo circulante.</li>
      <li><b>Seca</b> = (ativo circulante − estoques) ÷ passivo circulante.</li>
      <li><b>Imediata</b> = (caixa + aplicações financeiras) ÷ passivo circulante.</li>
      <li><b>Geral</b> = (ativo circulante + realizável a longo prazo) ÷ (passivo circulante + passivo não circulante).</li></ul>
      <p>Saldos do balanço no fim de cada período (contas padronizadas da CVM). Acima de 1x: os ativos considerados cobrem as obrigações.</p>`,
  },
  ciclo_caixa: {
    titulo: "Prazos médios e ciclo de caixa",
    html: `<ul><li><b>Prazo de recebimento</b> = contas a receber ÷ receita líquida × dias.</li>
      <li><b>Prazo de estocagem</b> = estoques ÷ custo dos produtos vendidos × dias.</li>
      <li><b>Prazo de pagamento</b> = fornecedores ÷ custo × dias.</li>
      <li><b>Ciclo operacional</b> = estocagem + recebimento; <b>ciclo de caixa</b> = ciclo operacional − pagamento (dias entre pagar o fornecedor e receber do cliente).</li></ul>
      <p>O seletor muda a base: trimestral = saldo ÷ fluxo do trimestre × 90 dias; semestral = × 180; anual = fluxo do ano × 360, e o ano ainda não fechado usa os
      últimos 12 meses × 360. Saldos do fim do período (não médios). Empresa sem estoque (serviços) fica com prazo de estocagem zero.</p>`,
  },
  capital_giro: {
    titulo: "Capital de giro, necessidade de capital de giro e saldo de tesouraria",
    html: `<p>Modelo Fleuriet, com as contas da CVM:</p>
      <ul><li><b>Capital de giro (CDG)</b> = ativo circulante − passivo circulante (igual a patrimônio líquido + passivo não circulante − ativo não circulante).</li>
      <li><b>Necessidade de capital de giro (NCG)</b> = ativo circulante operacional (sem caixa e aplicações) − passivo circulante operacional (sem empréstimos de curto prazo).</li>
      <li><b>Saldo de tesouraria (T)</b> = caixa e aplicações − empréstimos de curto prazo = CDG − NCG.</li></ul>
      <p><b>Efeito tesoura</b>: quando a NCG cresce mais rápido que o CDG, a empresa financia o giro com dívida de curto prazo e o saldo de tesouraria fica
      cada vez mais negativo.</p>`,
  },
  estrutura_financeira: {
    titulo: "Estrutura financeira (Fleuriet)",
    html: `<p>Classificação pelo sinal do capital de giro (CDG), da necessidade de capital de giro (NCG) e do saldo de tesouraria (T):</p>
      <ul><li><b>1 Excelente</b> (CDG +, NCG −, T +) · <b>2 Sólida</b> (+, +, +) · <b>3 Insatisfatória</b> (+, +, −)</li>
      <li><b>4 Péssima</b> (−, +, −) · <b>5 Muito ruim</b> (−, −, −) · <b>6 Alto risco</b> (−, −, +)</li></ul>
      <p>É uma leitura simplificada: setores como varejo e serviços têm NCG negativa por natureza (recebem antes de pagar).</p>`,
  },
  conjuntura: {
    titulo: "Painel de conjuntura",
    html: `<p>Uma linha por indicador: último valor, valor de 3 e de 12 meses antes, média dos últimos 10 anos e a posição do valor atual frente a essa média
      (marcador à esquerda = abaixo; à direita = acima; cada quarto da barra = 1 desvio-padrão).</p>
      <p><b>Leitura e cor</b>: verde = melhor que a média de 10 anos, vermelho = pior, considerando o sentido de cada indicador (desemprego maior é pior;
      crescimento maior é melhor). Inflação é comparada com a <b>meta de 3%</b> (faixa de 1,5% a 4,5%), não com a média. Selic, juro real e câmbio ficam sem cor:
      mais alto ou mais baixo não é, por si, melhor ou pior. Data em âmbar = dado mais antigo que os demais do bloco.</p>`,
  },
  pim_pmc_pms: {
    titulo: "Indústria, varejo e serviços (IBGE)",
    html: `<p>Pesquisas mensais do IBGE com índice de volume com ajuste sazonal (2022=100): <b>PIM-PF</b> (produção industrial, indústria geral),
      <b>PMC</b> (volume de vendas do varejo restrito) e <b>PMS</b> (volume de serviços). "Contra 12 meses antes" compara o índice dessazonalizado do mês
      com o de um ano antes.</p><p class="sub">Fonte: IBGE (SIDRA, tabelas 8888, 8880 e 5906).</p>`,
  },
  ibcbr_setores: {
    titulo: "IBC-Br por setor",
    html: `<p>Abertura do IBC-Br (prévia mensal do PIB calculada pelo Banco Central) em agropecuária, indústria e serviços. Acumulado em 12 meses
      contra os 12 meses anteriores (índices observados).</p><p class="sub">Fonte: Banco Central (SGS 29601, 29603, 29605).</p>`,
  },
  caged: {
    titulo: "Emprego formal (Novo Caged)",
    html: `<p>Variação mensal do <b>estoque de vínculos formais</b> (com carteira assinada) que o Banco Central publica a partir do Novo Caged.
      Pode diferir do "saldo" divulgado pelo Ministério do Trabalho no mês, porque o estoque incorpora declarações entregues fora do prazo.</p>
      <p class="sub">Fonte: Banco Central (SGS 28763), a partir do Novo Caged (Ministério do Trabalho).</p>`,
  },
  renda_familias: {
    titulo: "Renda disponível das famílias",
    html: `<p>Renda nacional disponível bruta das famílias, deflacionada pelo IPCA e dessazonalizada (média móvel trimestral), calculada pelo Banco Central.
      Variação contra 12 meses antes.</p><p class="sub">Fonte: Banco Central (SGS 29027).</p>`,
  },
  ipca_abertura: {
    titulo: "Abertura do IPCA",
    html: `<ul><li><b>Serviços</b>: mais ligados ao mercado de trabalho e à inércia; o Copom acompanha de perto.</li>
      <li><b>Livres</b>: preços definidos pelo mercado. <b>Administrados</b> (monitorados): energia, combustíveis, planos de saúde, tarifas.</li></ul>
      <p>Gráficos pequenos na <b>mesma escala</b>, para comparar os grupos sem linhas cruzadas. A faixa verde é o intervalo da meta (1,5% a 4,5%, centro 3%),
      só na visão de 12 meses. Bens industriais e alimentação no domicílio entram quando o código da série for conferido no Banco Central.</p>
      <p class="sub">Fonte: IBGE, séries do Banco Central (SGS 10844, 11428 e 4449).</p>`,
  },
  ipca_difusao: {
    titulo: "Índice de difusão",
    html: `<p>Percentual dos itens do IPCA que subiram de preço no mês. Difusão alta (acima de 60%) indica alta espalhada, mais difícil de reverter;
      difusão baixa indica alta concentrada em poucos itens.</p><p class="sub">Fonte: Banco Central (SGS 21379).</p>`,
  },
  focus12: {
    titulo: "Inflação esperada para 12 meses",
    html: `<p>Mediana do Focus para o IPCA dos próximos 12 meses (série suavizada), contra o IPCA realizado nos últimos 12 meses. A distância mostra se o
      mercado espera que a inflação suba ou caia; a faixa verde é a meta.</p><p class="sub">Fonte: Banco Central (Focus, API Olinda).</p>`,
  },
  cambio_real: {
    titulo: "Câmbio real efetivo",
    html: `<p>Índice do Banco Central que compara o real com as moedas dos principais parceiros comerciais, descontada a inflação de cada país.
      <b>Alta = real mais desvalorizado</b> (exportação mais competitiva); queda = real mais valorizado. A linha tracejada é a média de 10 anos e a faixa cinza,
      ±1 desvio-padrão: fora da faixa, o câmbio está longe do seu padrão recente.</p><p class="sub">Fonte: Banco Central (SGS 11752).</p>`,
  },
  icbr: {
    titulo: "Índice de Commodities Brasil (IC-Br)",
    html: `<p>Preços em reais das commodities relevantes para a inflação brasileira, ponderados pelo Banco Central, em três grupos: agropecuária, metal
      e energia. Antecipa pressões na inflação de alimentos e de bens industriais.</p><p class="sub">Fonte: Banco Central (SGS 27574 a 27577).</p>`,
  },
  tabela_empresas: {
    titulo: "Tabela de empresas",
    html: `<p>Clique no título da coluna para ordenar. Filtros de setor e numéricos (P/L máximo, ROE mínimo, dívida líquida/EBITDA máxima) se combinam.</p>
      <ul><li><b>P/L</b> = market cap ÷ lucro dos últimos 12 meses. <b>EV/EBITDA</b> = (market cap + dívida líquida) ÷ EBITDA de 12 meses.</li>
      <li><b>P/VP</b> = market cap ÷ patrimônio líquido. <b>FCF yield</b> = fluxo de caixa livre de 12 meses ÷ market cap.</li></ul>
      <p>Market cap: cotação de hoje × ações (B3). Resultados: CVM (consolidado).</p>`,
  },
  valuation_setores: {
    titulo: "Valuation da bolsa e por setor",
    html: `<p>Cartões: múltiplos da soma das empresas não financeiras acompanhadas (Σ market cap ÷ Σ lucro etc.), que pesam cada empresa pelo seu tamanho.
      Prêmio de risco = lucro/preço da bolsa (inverso do P/L) menos o juro real da NTN-B de cerca de 10 anos.</p>
      <p>Tabela: medianas por setor, para comparar setores sem que um caso extremo distorça.</p>`,
  },
  valuation_dispersao: {
    titulo: "ROE × P/VP",
    html: `<p>Cada ponto é uma empresa (tamanho = market cap). Em geral, quem tem ROE maior negocia a P/VP maior. Empresas muito acima da nuvem estão caras
      para o retorno que entregam hoje (ou o mercado espera melhora); muito abaixo, baratas (ou com riscos que o ROE não mostra).</p>`,
  },
  juro_real: {
    titulo: "Juro real esperado e realizado",
    html: `<ul><li><b>Esperado (ex-ante)</b>: Selic média esperada para os próximos 12 meses ÷ IPCA esperado para os próximos 12 meses, ambos do Focus. A Selic média
        esperada é uma aproximação: trajetória linear da Selic de hoje até a mediana do Focus para o fim deste ano e daí até a mediana para o fim do ano seguinte.
        É a medida que importa para a política monetária: mostra quão apertados os juros estarão à frente.</li>
      <li><b>Realizado (ex-post)</b>: Selic meta ÷ IPCA dos últimos 12 meses.</li></ul>
      <p>A linha tracejada é a média de 10 anos do juro esperado; a faixa cinza, ±1 desvio-padrão.</p>
      <p class="sub">Fonte: Banco Central (Selic e Focus, API Olinda) e IBGE (IPCA).</p>`,
  },
  historico_ajustes: {
    titulo: "Histórico de ajustes",
    html: `<p>Mostra, para esta empresa, tudo o que foi feito para os números ficarem iguais ao que ela divulgou à CVM:</p>
      <ul><li><b>Ajustes aplicados</b>: correções automáticas do pipeline (escala marcada errada no envio, individual no lugar de consolidado zerado, 4º trimestre
        calculado com o ano e os 9 meses do mesmo conjunto de documentos quando há reapresentação, reenvio com erro descartado).</li>
      <li><b>Pontos do validador</b>: checagens automáticas sem IA; quando um ponto já foi examinado, aparece o motivo (por exemplo, "igual à fonte").</li>
      <li><b>Conferências manuais</b>: números conferidos contra o ITR/DFP publicado no RI da empresa.</li></ul>
      <p>Não se usam números "ajustados" de release (EBITDA ajustado, lucro recorrente): só o que está no ITR/DFP.</p>`,
  },
  inflacao_mundo: {
    titulo: "Inflação comparada",
    html: `<ul>
        <li><b>Brasil:</b> IPCA (IBGE), meta contínua de 3%; núcleos = média dos 5 núcleos do Banco Central.</li>
        <li><b>EUA:</b> CPI (BLS). O Fed persegue 2% medido pelo PCE, que costuma ficar um pouco abaixo do CPI; núcleo sem alimentos e energia.</li>
        <li><b>Zona do Euro:</b> HICP (Eurostat), meta de 2% do BCE; núcleo sem energia, alimentos, álcool e fumo.</li>
      </ul>
      <p>"Distância da meta" = inflação em 12 meses menos a meta de cada banco central (para os EUA, 2% aplicado ao CPI, como aproximação).</p>
      <p class="sub">Fonte: IBGE e Banco Central (IPCA e núcleos), U.S. Bureau of Labor Statistics (CPI) e Eurostat (HICP).</p>`,
  },
  pib_mundo: {
    titulo: "PIB comparado",
    html: `<p>Crescimento real contra um ano antes. Brasil: acumulado em 4 trimestres contra os 4 anteriores (IBGE).
      Zona do Euro: trimestre contra o mesmo trimestre do ano anterior (Eurostat). EUA entram quando houver a chave do FRED.</p>
      <p class="sub">Fonte: IBGE (via SGS do Banco Central) e Eurostat (namq_10_gdp).</p>`,
  },
  desemprego_mundo: {
    titulo: "Desemprego comparado",
    html: `<p>Taxas com ajuste sazonal: EUA (BLS) e Zona do Euro (Eurostat). O desemprego do Brasil (PNAD Contínua, IBGE) entra em seguida.
      As metodologias são próximas (padrão da OIT), mas não idênticas.</p>
      <p class="sub">Fonte: U.S. Bureau of Labor Statistics (LNS14000000), Eurostat (une_rt_m) e IBGE (PNAD Contínua, tabela 6381).</p>`,
  },
  eleicoes: {
    titulo: "Eleições — Presidente",
    html: `<p>Resultado oficial da eleição presidencial, nos arquivos públicos de divulgação do <b>Tribunal Superior Eleitoral</b>.
      Durante a apuração o TSE atualiza os arquivos; o cartão "apurado" mostra o % de seções já totalizadas.</p>
      <ul>
        <li><b>% válidos:</b> votos do candidato ÷ votos válidos (sem brancos e nulos) — é o critério da Constituição para vencer.</li>
        <li><b>2º turno:</b> quando ninguém passa de 50% dos válidos no 1º turno, os dois mais votados disputam o 2º.</li>
        <li><b>Por estado:</b> o mais votado e o segundo colocado em cada UF.</li>
      </ul>
      <p>Pesquisas eleitorais não entram: o TSE registra as pesquisas, mas os números são divulgados pelos institutos.</p>
      <p><b>Quando aparece:</b> a aba entra sozinha em ano de eleição federal (pelo calendário do TSE) e sai 15 dias depois
        da última votação.</p>
      <p class="sub">Fonte: TSE — Divulgação de Resultados (resultados.tse.jus.br).</p>`,
  },
  calendario_resultados: {
    titulo: "Calendário de resultados",
    html: `<p>Quando cada empresa da lista deve divulgar o próximo balanço (ITR trimestral ou DFP anual).</p>
      <ul>
        <li><b>Prazo legal:</b> ITR até 45 dias depois do fim do trimestre; DFP até 3 meses depois do fim do exercício.</li>
        <li><b>Data estimada ("est."):</b> a data em que a empresa entregou o mesmo período no ano anterior, um ano depois (mesmo dia
          da semana) e limitada ao prazo legal. Empresas costumam repetir o calendário, mas a data oficial é a que cada uma anuncia
          no seu calendário de eventos corporativos.</li>
        <li><b>Atrasado:</b> o prazo legal passou e a entrega ainda não aparece na CVM.</li>
      </ul>
      <p class="sub">Fonte: CVM — índice de documentos ITR e DFP dos dados abertos (data de entrega de cada documento); estimativa do site.</p>`,
  },
  ifdata: {
    titulo: "IF.data — dados das instituições financeiras",
    html: `<p>Relatórios trimestrais que o <b>Banco Central</b> publica para cada instituição supervisionada: resumo, balanço, DRE,
      capital e carteira de crédito. Os números são do <b>conglomerado prudencial</b> (o grupo que o BC supervisiona como um todo)
      ou da instituição independente — podem diferir um pouco do balanço consolidado em IFRS que o banco publica.</p>
      <ul>
        <li><b>Segmento (S1 a S5):</b> enquadramento prudencial pelo porte em relação ao PIB e pela atuação internacional; S1 são os maiores.
          Quando o cadastro do BC traz o segmento em branco (caso do Bradesco), o site o calcula pela regra da Resolução 4.553 com a exposição
          total e os ativos no exterior do relatório de Segmentação, e marca "seg. calculado".</li>
        <li><b>Tipo:</b> banco comercial/múltiplo, de investimento, de desenvolvimento, não bancária de crédito, mercado de capitais ou instituição de pagamento.</li>
        <li><b>Layout novo desde 2025:</b> com a Resolução CMN 4.966, o plano de contas mudou; o detalhe vem desde o 1º tri de 2025 e o
          histórico longo (desde 2015) fica com as linhas que existem nos dois layouts.</li>
        <li><b>Resultado:</b> o BC informa o trimestre em março e setembro e o semestre em junho e dezembro; o site separa o 2º e o 4º trimestres.</li>
      </ul>
      <p class="sub">Fonte: Banco Central do Brasil — IF.data (API Olinda), dados oficiais.</p>`,
  },
  ifdata_4966: {
    titulo: "O que mudou em 2025: Resolução CMN 4.966",
    html: `<p>Em <b>1º de janeiro de 2025</b> entrou em vigor a <b>Resolução CMN 4.966/2021</b>, complementada pela <b>Resolução BCB 352/2023</b>.
      Ela aproxima a contabilidade dos bancos brasileiros do padrão internacional <b>IFRS 9</b>. Como as regras mudaram, o Banco Central
      reorganizou o IF.data: os relatórios a partir da data-base de março de 2025 têm outro formato, e por isso o site mostra o
      detalhe das demonstrações e das carteiras só desde o 1º trimestre de 2025.</p>
      <h4>Principais mudanças</h4>
      <ul>
        <li><b>Provisão por perda esperada:</b> antes (Resolução 2.682), o banco classificava cada operação em níveis de risco de AA a H,
          com provisão mínima por nível — um modelo de perda <i>incorrida</i>. Agora a provisão é pela <b>perda esperada</b>: o banco estima
          o que deve perder já na concessão do crédito e revisa a estimativa quando o risco do cliente piora (estágios 1, 2 e 3).</li>
        <li><b>Ativos problemáticos:</b> conceito novo para operações com atraso acima de 90 dias ou com indício de que não serão pagas
          (como reestruturações). Para eles o banco deixa de reconhecer os juros como receita enquanto o problema durar.</li>
        <li><b>Carteiras C1 a C5:</b> o Banco Central passou a agrupar as operações por tipo e garantia, da C1 (garantias mais fortes)
          à C5 (sem garantia), com provisões mínimas que crescem com o atraso. Substituem, no IF.data, a carteira por nível de risco AA–H.</li>
        <li><b>Classificação dos ativos financeiros:</b> pelo modelo de negócio — custo amortizado, valor justo no resultado ou valor justo
          no patrimônio —, como no IFRS 9.</li>
        <li><b>Juros pela taxa efetiva:</b> tarifas e custos ligados à concessão do crédito passam a ser reconhecidos ao longo do prazo da
          operação, junto com os juros.</li>
        <li><b>Novo plano de contas (Cosif):</b> o balanço e a DRE do IF.data ganharam linhas novas — perda esperada destacada por tipo de
          ativo, transações de pagamento, ajustes de variação cambial e de hedge — e outras deixaram de existir.</li>
      </ul>
      <h4>Efeito na comparação</h4>
      <p>Números de 2024 para trás e de 2025 em diante não são diretamente comparáveis: a provisão, a receita de juros e o patrimônio
        dos bancos foram recalculados na transição (o ajuste inicial foi lançado no patrimônio). Por isso o histórico longo do site
        (desde 2015) usa só as linhas que existem nos dois formatos — ativo total, carteira, captações, patrimônio, lucro e Basileia.</p>
      <p class="sub">Fontes: Resolução CMN 4.966/2021 e Resolução BCB 352/2023 (Banco Central do Brasil); IF.data — Banco Central.</p>`,
  },
  capital_banco: {
    titulo: "Capital regulatório (Basileia)",
    html: `<ul>
        <li><b>Patrimônio de Referência (PR):</b> capital que conta para a regulação = Nível I (capital principal + complementar) + Nível II.</li>
        <li><b>RWA:</b> ativos ponderados pelo risco (crédito, mercado e operacional) — o "tamanho do risco" do banco.</li>
        <li><b>Índice de Basileia:</b> PR ÷ RWA. O mínimo exigido é 8% mais o adicional de conservação (2,5%), ou seja, 10,5%, além
          de adicionais para os bancos sistêmicos; o gráfico marca 10,5%.</li>
        <li><b>Índice de Capital Principal:</b> o capital de melhor qualidade ÷ RWA. <b>Razão de alavancagem:</b> Nível I ÷ exposição total, sem ponderar risco.</li>
      </ul>
      <p class="sub">Fonte: Banco Central do Brasil — IF.data, relatório Informações de Capital.</p>`,
  },
  historico_banco: {
    titulo: "Histórico desde 2015",
    html: `<p>Linhas do relatório Resumo do IF.data que existem tanto no layout antigo quanto no novo: ativo total, carteira de crédito,
      captações, patrimônio líquido, lucro líquido e índice de Basileia. O lucro é trimestral (o 2º e o 4º trimestres saem por diferença do semestre).</p>
      <p class="sub">Fonte: Banco Central do Brasil — IF.data, relatório Resumo.</p>`,
  },
  dfs_banco: {
    titulo: "Demonstrações financeiras (IF.data)",
    html: `<p>Balanço e DRE no layout do IF.data desde 2025, na estrutura da planilha de rating de emissores bancários.</p>
      <ul>
        <li><b>Receitas da intermediação financeira:</b> rendas de aplicações interfinanceiras, de TVM, de crédito, de arrendamento, de outras
          operações de crédito, derivativos e outros resultados de intermediação.</li>
        <li><b>Resultado da intermediação:</b> antes da perda esperada (PDD). <b>Resultado líquido da intermediação:</b> depois da PDD.</li>
        <li><b>Seletor:</b> trimestre, semestre, ano ou LTM (soma dos 4 últimos trimestres); o balanço mostra o saldo no fim de cada período.</li>
      </ul>
      <p class="sub">Fonte: Banco Central do Brasil — IF.data, relatórios Ativo, Passivo e Demonstração de Resultado.</p>`,
  },
  carteira_banco: {
    titulo: "Carteira de crédito",
    html: `<ul>
        <li><b>Prazo:</b> soma das modalidades de PF e PJ por faixa (vencido há mais de 15 dias e a vencer por prazo).</li>
        <li><b>C1 a C5:</b> classificação das carteiras na Resolução CMN 4.966 — da C1 (menor risco, com garantias mais fortes) à C5.</li>
        <li><b>Inadimplência</b> e <b>ativos problemáticos</b> como divulgados pelo BC, em % da carteira total.</li>
        <li><b>Indexador, região, porte do tomador e modalidades</b> (consignado, veículos, habitação, cartão, rural, capital de giro, comércio exterior etc.).</li>
      </ul>
      <p class="sub">Fonte: Banco Central do Brasil — IF.data, relatórios de carteira de crédito ativa.</p>`,
  },
  receita: {
    titulo: "Receita líquida",
    html: `<p>Vendas de produtos e serviços já descontados impostos sobre vendas, devoluções e abatimentos (linha 3.01 da DRE
      entregue à CVM). A linha mostra o crescimento contra o mesmo período do ano anterior.</p>
      <p class="sub">Fonte: CVM — demonstrações financeiras (ITR e DFP) entregues pela empresa.</p>`,
  },
  lucro_bruto: {
    titulo: "Lucro bruto e margem bruta",
    html: `<p>Receita líquida menos o custo dos produtos ou serviços vendidos. Margem bruta = lucro bruto ÷ receita.
      Bancos e seguradoras não têm essa linha no mesmo formato.</p>
      <p class="sub">Fonte: CVM — demonstrações financeiras (ITR e DFP).</p>`,
  },
  ebitda: {
    titulo: "EBITDA",
    html: `<p>Lucro antes de juros, impostos, depreciação e amortização: <code>EBIT + D&amp;A</code>. Aproxima a geração de caixa
      operacional antes de investimentos e capital de giro.</p>
      <p>A D&amp;A não é conta padronizada da CVM: é somada a partir das linhas da DFC cuja descrição fala em depreciação,
        amortização ou exaustão (as linhas usadas aparecem nas notas da página). Sem essas linhas, EBITDA = EBIT.</p>
      <p class="sub">Fonte: CVM — DRE e DFC (ITR e DFP); D&amp;A somada pelo site a partir das descrições da DFC.</p>`,
  },
  ebit: {
    titulo: "EBIT",
    html: `<p>Resultado antes do resultado financeiro e dos tributos sobre o lucro (linha 3.05 da DRE). Margem EBIT = EBIT ÷ receita.</p>
      <p class="sub">Fonte: CVM — demonstrações financeiras (ITR e DFP).</p>`,
  },
  lucro_liquido: {
    titulo: "Lucro líquido",
    html: `<p>Resultado final do período (consolidado) depois de resultado financeiro e impostos. Margem líquida = lucro líquido ÷ receita.</p>
      <p class="sub">Fonte: CVM — demonstrações financeiras (ITR e DFP).</p>`,
  },
  resultado_financeiro: {
    titulo: "Resultado financeiro",
    html: `<p>Receitas financeiras (rendimento do caixa, variação cambial ativa) menos despesas financeiras (juros da dívida,
      variação cambial passiva, encargos de arrendamento). As barras ficam empilhadas no mesmo ponto; a linha é o saldo.</p>
      <p class="sub">Fonte: CVM — demonstrações financeiras (ITR e DFP).</p>`,
  },
  retorno: {
    titulo: "ROE e ROIC (últimos 12 meses)",
    html: `<ul>
        <li><b>ROE:</b> lucro líquido dos últimos 12 meses ÷ patrimônio líquido no fim do período.</li>
        <li><b>ROIC:</b> EBIT dos últimos 12 meses × (1 − 34%) ÷ (dívida líquida + patrimônio líquido) no fim do período.
          A alíquota de 34% (IR + CSLL) é uma simplificação.</li>
      </ul>
      <p class="sub">Fonte: Cálculo do site com as demonstrações da CVM (ITR e DFP).</p>`,
  },
  fluxo_caixa: {
    titulo: "Fluxo de caixa (DFC)",
    html: `<ul>
        <li><b>FCO:</b> caixa gerado pelas operações.</li>
        <li><b>FCI:</b> caixa usado em investimentos (capex, aquisições) ou recebido em vendas de ativos.</li>
        <li><b>FCFi:</b> caixa de financiamentos: captações, amortizações, dividendos e recompras.</li>
        <li><b>Soma:</b> FCO + FCI + FCFi = variação do caixa no período (antes da variação cambial sobre o caixa).</li>
      </ul>
      <p>FCF (fluxo de caixa livre), usado nos indicadores = FCO − capex.</p>
      <p class="sub">Fonte: CVM — Demonstração dos Fluxos de Caixa (ITR e DFP).</p>`,
  },
  endividamento: {
    titulo: "Endividamento",
    html: `<ul>
        <li><b>Dívida bruta sem IFRS 16:</b> empréstimos, financiamentos e debêntures de curto e longo prazo.</li>
        <li><b>Arrendamentos (IFRS 16):</b> aluguéis, frota, aeronaves etc. registrados como passivo desde 2019; identificados
          pela descrição das linhas do balanço.</li>
        <li><b>Dívida líquida:</b> dívida bruta − (caixa + aplicações financeiras).</li>
        <li><b>Dív. líquida / EBITDA:</b> quantos anos de EBITDA (últimos 12 meses) pagariam a dívida líquida.</li>
      </ul>
      <p class="sub">Fonte: CVM — balanço patrimonial (ITR e DFP); EBITDA calculado pelo site.</p>`,
  },
  dividendos_dfc: {
    titulo: "Dividendos e JCP pagos (DFC) e payout",
    html: `<p>Caixa <b>efetivamente pago</b> a acionistas no ano, pelas linhas da DFC de dividendos e juros sobre capital próprio.
      Payout = pagos no ano ÷ lucro líquido do ano. Como o pagamento costuma ocorrer no ano seguinte ao lucro, o payout de um
      ano isolado pode passar de 100%.</p>
      <p class="sub">Fonte: CVM — Demonstração dos Fluxos de Caixa (DFP).</p>`,
  },
  proventos_acao: {
    titulo: "Proventos por ação e dividend yield",
    html: `<p>Dividendos e JCP <b>anunciados</b> por ação, somados pelo ano da data-com (fonte B3). O DY de cada ano soma,
      provento a provento, o valor ÷ preço de fechamento na data-com.</p>
      <p class="sub">Fonte: B3 — proventos em dinheiro e preço de fechamento na data-com.</p>`,
  },
  cotacao: {
    titulo: "Cotação semanal",
    html: `<p>Preço de fechamento semanal dos últimos 10 anos, sem ajuste por proventos. Fonte: Yahoo Finance (não oficial).</p>`,
  },
};
