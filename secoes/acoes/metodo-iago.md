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

## Próximas etapas do método (a definir com o usuário)
- Negócio (atividades, segmentos, produção): como a empresa ganha dinheiro.
- Plano de negócios, principais clientes, fatores de risco.
- Management e governança (controle, administração, remuneração, histórico de decisões).
- Qualidade dos números (margens, retorno, endividamento, geração de caixa ao longo do tempo).
