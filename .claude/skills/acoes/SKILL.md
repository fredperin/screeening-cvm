---
name: acoes
description: Seção Empresas › Brasil (ações) do Bloomberg de Pobre — empresas não financeiras, bancos, operacional, fatos relevantes e Visão do mercado. Manutenção do código (CVM, B3, IF.data) e análise das empresas com os dados já coletados. Usar no chat de Ações, quando o usuário digitar /acoes ou pedir para alterar ou analisar empresas brasileiras, bancos ou a bolsa brasileira.
---

# Seção Ações (Empresas › Brasil)

Objetivo final (13/12/2026): o método construído aqui vira a skill/agente **IAgo** (qualidade da empresa, do negócio e do management,
atualizada sempre). Registrar cada critério decidido em `secoes/acoes/metodo-iago.md`; criar a skill só quando o usuário pedir.

Leia também `CLAUDE.md` (regras gerais) e, quando o assunto for o tema, `secoes/acoes/plano-dados-setoriais-operacionais.md`.

## Arquivos da seção
- **Pipeline:** `pipeline/cvm_lote.py` (ZIPs ITR/DFP → Parquet), `src/cvm_itr.py` (leitura, 4º trimestre, ajustes),
  `pipeline/series_empresa.py` (séries, visões trimestral/semestral/anual/LTM, indicadores, capital de giro; **compartilhado com o S&P 500**
  em `pipeline/empresas_mundo.py`: conta nova só com `if coluna in v`), `pipeline/gerar_empresas.py` (JSON + Excel por empresa),
  `pipeline/mercado.py` (cotações e proventos B3/Yahoo, market cap), `pipeline/eventos.py` (IPE da CVM + consulta RAD do dia),
  `pipeline/ficha.py`, `pipeline/fre_textos.py`, `pipeline/resumos.py` (`conteudo/resumos/*.md`), `pipeline/calendario_resultados.py`,
  `pipeline/bancos.py` (IF.data do BC), `pipeline/operacional.py` (ONS, ANP, Fenabrave/BC, ANAC, Comex), `pipeline/validar.py`.
- **Config:** `config/empresas_selecionadas.csv` (universo de 251), `config/empresas_conferidas.json` (achados já examinados),
  `config/auditorias_empresas.json`.
- **Site:** `paginaEmpresas` (abas Visão do mercado, Notícias, Fatos relevantes, Empresas, Bancos, Operacional), `visaoMercadoEmpresas`,
  `tabelaEmpresas`, `linhasEmpresas`, `paginaOperacional`, `paginaEmpresa` e `desenhar*` (Indicadores, DreBalanco, Dividendos, Cotacao,
  Ajustes, Eventos, Negocio, Ficha), `abaFinanceiras`, `paginaBanco`, `tabelaCalendario` (em `site/assets/acoes.js` depois da divisão;
  antes, em `site/assets/app.js`).
- **Dados:** `site/dados/empresas.json`, `empresas/{id}.json`, `mercado.json`, `proventos/`, `eventos/`, `eventos_recentes.json`,
  `fichas/`, `negocio/`, `resumos/`, `bancos.json`, `bancos/`, `operacional.json`, `calendario_resultados.json`, `validacao.json`.

## Fontes e particularidades
- CVM ITR/DFP: consolidado sempre que existir com números; consolidado zerado é ignorado; escala trocada corrigida; 4º trimestre com
  documentos da mesma geração; reenvio com receita negativa descartado (registro em `cvm_itr.AJUSTES` → aba Histórico de ajustes).
- Fatos relevantes: o arquivo IPE de dados abertos chega com dias de atraso; os do dia vêm da consulta RAD (`eventos.atualizar_fatos_do_dia`,
  5x nos dias úteis pelo `pipeline/intradia.py`); código CVM "00650-5" = 6505; protocolo evita repetição.
- Mudar `series_empresa.py` regera todas as empresas do Brasil e do S&P 500 na próxima rodada (impressão digital do código).

## Regras e decisões já tomadas
- EBITDA = EBIT + D&A da DFC; nunca número ajustado de release. Bancos têm tela própria (IF.data). Confirmado em 13/12/2026: sem
  série de "outras despesas" nem aproximação do ajustado; o que está em "outras" pode ser explicado em texto (nota explicativa) na aba Comentários.
- Aba Indicadores da empresa (2026-11-12): Resultado, Endividamento, Indicadores; um gráfico por linha, seletor trimestral/semestral/anual
  em cada um (no anual, ano não fechado = LTM); prazos médios na base do período (90/180/360 dias); modelo Fleuriet.
- DRE e balanço: linhas principais em âmbar; EBITDA como linha calculada abaixo do EBIT.
- Aba Negócio da empresa (2026-12-13): subseções Sobre a empresa (ficha + Histórico), Negócio (atividades, segmentos, produção),
  Plano de negócios, Principais clientes, Fatores de risco; um painel por trecho do FRE. Link do FRE abre a página de leitura do RAD
  (`linkLeituraFRE`; o link dos dados abertos baixa o pacote XML) e "PDF" ao lado (a CVM gera o PDF com captcha; sem link direto).
  Sobre a empresa tem a **Trajetória** (linha do tempo resumida com IA do item 1.1 do FRE, `conteudo/trajetorias/{TICKER}.md`,
  convertida por `pipeline/resumos.py`; critérios em `secoes/acoes/metodo-iago.md`); o Histórico original fica recolhido.
  Site da empresa continua o institucional do FCA (site de RI: a CVM não tem campo próprio; deixado como está a pedido do usuário).
- Setor de shoppings no método IAgo (2026-12-13): MULT3 e ALOS3 com todas as abas (Negócio, Management, Comentários), parte
  "6. Setor: Shoppings" em `secoes/acoes/metodo-iago.md`. Mapa "Onde estão os shoppings" usa os tipos `shopping`, `outlet`,
  `escritorios` e `residencial` (`TIPOS_UNIDADE` no app.js; título aceito em `pipeline/resumos.py`). NOI, FFO, SSS, SSR, ocupação e
  EBITDA "ajustado" só como medida da empresa; capex e dívida dos textos calculados com as contas certas da DFC/balanço ("cálculo do site").
- Visão do mercado (2026-11-15): múltiplos agregados com e sem Petrobras e Vale, excluindo prejuízos (P/L) e EBITDA negativo
  (EV/EBITDA); setores das holdings unificados; setores com menos de 3 empresas fora da tabela de setores; prêmio de risco só com histórico.

## Pendentes da seção
- Aba Negócio da TUPY3 como modelo (13/12/2026): Sobre a empresa (Trajetória), Negócio (mapa, receita por país, patentes), Plano
  de negócios, Principais clientes e Riscos e regulação, todos no ar (modelo completo). Demais empresas só pela skill IAgo.
- Abas Management (Governança, Diretores e conselheiros, Remuneração) e Comentários (por período: Anual/Trimestral) da TUPY3 (13/12/2026)
  (listas "Pessoas:" com currículo em janela pelo bloco "Currículos"); trimestres de 2026 (apresentações enviadas à CVM) e quadro de promessas e entregas; atualizar a cada resultado.
- Shoppings (13/12/2026): MULT3 e ALOS3 escritas, aguardando revisão do usuário para publicar; **IGTI3 fica para o próximo chat**
  (FRE e apresentações do 2T26 e 3T26 já baixados no scratchpad desta sessão, que pode ter sido limpo; o ITR do 3T26 da Iguatemi não
  estava no zip local).
- Séries do site para shoppings: (a) capex sem "propriedades para investimento" (e "Aquisições de Ativo Não Circulante" na IGTI3);
  (b) dívida bruta da ALOS3 zerada porque os empréstimos e debêntures estão em "outras obrigações" (2.01.05.02.05 e 2.02.02.02.07),
  o que deixa dívida líquida, EV e EV/EBITDA errados. Ambos mexem em `series_empresa.py` (regera tudo; avisar antes).
- **Fila do método IAgo** (25/12/2026): ordem das empresas em `secoes/acoes/fila-iago.md` (feitas: TUPY3, MULT3, ALOS3;
  na fila: IGTI3, KLBN3/KLBN11, SUZB3, RANI3, TGMA3, FIQE3 e depois petróleo e mineração). O nome do arquivo de `conteudo/`
  é o **id do site** (primeiro ticker da linha do CSV): Klabin é `KLBN3.md`, não KLBN11.
- **Rotina agendada de conteúdo bloqueada por rede** (25/12/2026): na execução em nuvem o shell não alcança
  `dados.cvm.gov.br` nem `www.rad.cvm.gov.br` (403 do proxy) e o pacote do FRE é ZIP com XML, que o WebFetch não abre;
  a consulta do RAD é formulário com POST, então também não dá para achar o documento atual por WebFetch. Sem FRE, a rotina
  não escreve nada (nada de dado inventado). Liberar os dois domínios em claude.ai › Configurações › Capacidades.
  Reconferido em 31/12/2026 (16h): **catorze execuções seguidas sem escrever nada**, pelos dois caminhos (shell com 403
  `connect_rejected` e WebFetch pedindo autorização que ninguém responde). O `/root/.ccr/README.md` trata o 403 do proxy como
  negação de política, que não se repete. **Recomendação (desde a quinta execução): pausar a rotina agendada até a liberação
  dos domínios** — cada execução só reconfere o mesmo bloqueio. Histórico completo em `secoes/acoes/fila-iago.md`.
- **Projeto IAgo guardado** (secoes/acoes/metodo-iago.md, fim): skill que replica o modelo para ~80 empresas, um setor por vez,
  com profundidade por setor e no ritmo de aprendizado do usuário; não começar sem pedido.
- Aba Negócio: texto completo do FRE (hoje trechos de 3.000 caracteres) e limpeza dos defeitos do PDF; seções novas (comentários dos diretores etc.); resumo por IA.
- Painel de indicadores na aba Resultados (espaço reservado; lembrete 1).
- Bancos: juros por banco e métricas (lembrete 2) e seções da DRE dos bancos (lembrete 3).
- Histórico do valuation da bolsa (market cap de cada data) para o prêmio de risco; múltiplos históricos por empresa.
- (?) Dados da B3 (lembrete 6); dados operacionais: planilhas de RI, IBGE por segmento, releases por IA (lembrete 7).
- Revisar os achados ainda não examinados da verificação automática (lembrete 11); auditoria por amostra dos ITRs/DFPs (lembrete 12).

## Modo manutenção
1. Ler os arquivos envolvidos; apontar problemas antes de executar algo grande.
2. Testar com poucas empresas: `python -c "from pipeline.gerar_empresas import main; main(filtro={'WEGE3','MGLU3'}, excel=False)"`.
3. Protótipo no site local, `python -m pipeline.teste_telas`, publicar só com aprovação.

## Modo análise (leitura dos dados, não recomendação)
1. Base: JSON publicado no próprio site (`.../dados/empresas.json`, `.../dados/empresas/{ID}.json`, `.../dados/mercado.json`,
   `.../dados/eventos_recentes.json`). Indicar a data dos resultados e das cotações.
2. O que olhar: resultado do último trimestre contra o mesmo trimestre do ano anterior; margens e sua tendência; alavancagem e cobertura
   de juros; ciclo de caixa e estrutura financeira (efeito tesoura); múltiplos contra a mediana do setor; fatos relevantes recentes;
   pontos do validador. Na bolsa: múltiplos agregados, setores mais caros/baratos, empresas fora da nuvem ROE × P/VP.
3. Comparar com a análise anterior em `secoes/acoes/analises/`.
4. Salvar em `secoes/acoes/analises/AAAA-MM-DD.md` (data base, leituras principais, empresas fora do padrão, o que mudou, pontos de
   atenção). Sem recomendação de compra ou venda.

## Ao terminar um chat
Atualizar "Regras e decisões já tomadas" e "Pendentes da seção" desta skill.
