# Bloomberg de Pobre (projeto R.V. Mapp) — regras gerais

Site estilo terminal, de uso pessoal e custo zero: pipeline Python no GitHub Actions gera JSON e Excel estáticos e publica no GitHub Pages.
Repositório público `fredperin/screeening-cvm`; site `https://fredperin.github.io/screeening-cvm/`. O usuário é investidor de longo prazo na B3.

## Como o trabalho é dividido

Cinco chats, um por seção, cada um com a sua skill (digite a skill no início do chat):

| Chat | Skill | Cuida de |
|---|---|---|
| Geral e visual | `/geral` | menu, gráficos, cores, layout, publicação, monitor, teste de telas, agentes de manutenção, Supabase |
| Ações | `/acoes` | empresas Brasil, bancos, operacional, fatos relevantes, Visão do mercado |
| FIIs | `/fiis` | fundos imobiliários de tijolo |
| Macro e Juros | `/macro-juros` | Economia › Brasil (conjuntura, atividade, inflação, Focus, monetária, fiscal, crédito, câmbio, setor externo), Juros › Brasil e Agenda e notícias |
| Internacional | `/internacional` | Economia › Mundo, Juros › Mundo, S&P 500 e empresas dos EUA |

- Conhecimento de cada seção: `secoes/<seção>/` (planos, decisões) e as análises datadas em `secoes/<seção>/analises/AAAA-MM-DD.md`.
- `pipeline/` fica como está (um módulo por fonte/seção); a skill de cada seção diz quais arquivos são dela.
- Partes comuns (função `grafico`, menu e rotas, `pipeline/rodar.py`, workflows, monitor, teste de telas, `estilo.css`) afetam todas as
  seções: mudanças grandes nelas ficam no chat Geral; um chat de seção que precisar mexer nelas avisa antes. Dois chats não editam os
  mesmos arquivos ao mesmo tempo.
- Ao fim de cada chat de seção, atualizar as partes "Decisões" e "Pendentes" da skill da seção.

## Qualidade dos dados (valor central)

- **Número certo = igual ao da fonte.** Empresas: ITR/DFP da CVM, consolidado (individual só quando a empresa não consolida).
  Nunca usar EBITDA ajustado, lucro recorrente ou outro número "ajustado" de release; EBITDA = EBIT + D&A da DFC (Resolução CVM 156).
- Cálculos do site (múltiplos, médias, prazos etc.) sempre indicados como cálculo, com a fórmula no ⓘ.
- Erro na própria fonte não é corrigido por conta própria: o número fica igual ao da fonte, com aviso (ex.: FIIs que informam ocupação
  no campo de vacância). Não fazer conferência cruzada entre fontes independentes.
- Série com nome/código não confirmado na fonte não vai ao ar.
- Otimizações de consulta não podem mudar nenhum número; testar equivalência antes de publicar.
- Data/hora de atualização de cada gráfico dentro do botão ⓘ. Sem painel de métricas de consultas no site.

## Consultas às fontes

- O pipeline consulta as fontes oficiais pelo cliente único `pipeline/rede.py` (ritmo por servidor). A preocupação é não ser bloqueado e
  ficar com dados defasados.
- Para conferir se algo foi publicado: ler só o site publicado, nunca as fontes.
- Consultar CVM, BC, B3, SEC etc. fora do pipeline só para diagnóstico pontual, com poucas consultas, e avisar o usuário.
- Fontes oficiais e gratuitas. Yahoo só onde não há alternativa oficial, sempre sinalizado como não oficial.

## Segurança

- Repositório e site são públicos. Nunca publicar chaves: todo texto de erro passa por `pipeline.sem_segredos`; segredo novo entra em
  `NOMES_SEGREDOS` (`pipeline/__init__.py`) e no `env` da etapa "Ocultar chaves de acesso" dos workflows.
- Claude não cria contas nem digita senhas ou chaves: o usuário cadastra os secrets no GitHub (FRED_API_KEY, BLS_API_KEY,
  SEC_USER_AGENT, SUPABASE_SECRET_KEY). Nunca enviar o e-mail do usuário a serviços. Sem CPFs no site.

## Forma de trabalhar

- Antes de executar algo grande, apontar problemas e sugerir; mudanças de visual primeiro como protótipo no site local
  (`.claude/launch.json` → `rv-mapp`, porta 8765), num ramo separado, e só publicar com aprovação.
- Rodar `python -m pipeline.teste_telas` antes de todo push que mexe no site (os avisos dos gráficos do Mundo que dependem da chave do
  FRED são esperados localmente).
- Commit e push autorizados por alteração aprovada; mensagens terminam com a linha de coautoria indicada pelo sistema.
- Agentes (`.claude/agents/`) só quando o usuário pedir; exceção: o check-up quinzenal (skill `checkup`), que só relata.
- Análises de ativos são leitura dos dados (alto/baixo, melhorando/piorando, fora do padrão), não recomendação de investimento.
- Terminar cada resposta de alteração com a lista "📌 Lembretes pendentes" (memória `lembretes-futuros-plataforma`).
- Escrever em português, com termos de mercado claros; datas no formato dd/mm/aaaa no site.
