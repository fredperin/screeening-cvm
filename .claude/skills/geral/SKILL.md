---
name: geral
description: Parte comum e visual do Bloomberg de Pobre — menu e rotas, função de gráfico, estilo, layout, Downloads, Status, publicação (GitHub Actions/Pages), monitor, validador, comparador, teste de telas, agentes de manutenção e a integração com o Supabase. Usar no chat Geral e visual, quando o usuário digitar /geral ou pedir mudanças que afetam o site inteiro.
---

# Geral e visual (partes comuns)

Leia também `CLAUDE.md` (regras gerais) e `secoes/geral/sugestoes-painel.md` (varredura do painel de 2026-11-14 e o que falta).

## Arquivos
- **Site comum:** `site/index.html` (ordem dos scripts), `site/assets/comum.js` depois da divisão (utilidades, `dados`, `grafico`,
  `decorarPaineis`, painéis, busca) e `site/assets/main.js` (MENU, ROTAS, `desenharNav`, `iniciarMenu`, `rotear`, início); antes da
  divisão, tudo em `site/assets/app.js`. `site/assets/estilo.css`, `site/assets/explicativos.js` (textos do ⓘ de todas as seções),
  Downloads (`paginaDownloads`), Status (`paginaStatus`), Observações.
- **Pipeline comum:** `pipeline/__init__.py` (`sem_segredos`, `NOMES_SEGREDOS`), `pipeline/rede.py` (cliente único, ritmo por servidor),
  `pipeline/rodar.py` (orquestrador), `pipeline/monitor.py`, `pipeline/validar.py`, `pipeline/comparar.py`, `pipeline/teste_telas.py`,
  `pipeline/limpar_segredos.py`, `pipeline/intradia.py`.
- **Publicação:** `.github/workflows/rv-mapp.yml` (diária 06h30 + a cada push), `rv-mapp-telas.yml` (telas a cada push),
  `tesouro-intradia.yml` (5x por dia útil: Tesouro, notícias, fatos relevantes). Cache de dados do Actions: `data/raw`, `data/pipeline`,
  `site/dados`, `site/downloads`.
- **Manutenção:** `.claude/agents/` (auditor-atualizacao, revisor-visual, validador-dados, pesquisador-fontes, mantenedor) e a skill
  `checkup` (rotina quinzenal na nuvem, dias 1 e 16 às 09h, só relata).
- **Supabase (em andamento, iniciado em 2026-11-20):** `pipeline/supabase_sync.py`, `pipeline/cotahist.py`, `site/assets/supabase-config.js`,
  `supabase/migrations/`, `docs/supabase-cotahist.md`; `dados()` lê do Supabase quando configurado e cai no JSON estático.

## Convenções do site
- Script clássico (sem módulos): funções e `const` de nível superior são globais; a ordem no `index.html` importa
  (comum → seções → main). Versão nos arquivos pelo `__VERSAO__` (sed no workflow).
- Painéis: `.painel` com `data-info` (chave do ⓘ); `painelG(id, título, info)`; ⓘ, ⤓ (CSV) e ⛶ entram sozinhos em `decorarPaineis`.
- `grafico(el, {series, eixoEsq, eixoDir, xTempo, inicioTempo, deslizante, faixa, media, compacto, semLegenda, detalhe})`:
  último valor na legenda; na ponta da linha só com até 3 linhas afastadas; `faixa` = meta; `media` = média de 10 anos com banda.
- Cores em `COR`; datas dd/mm/aaaa; números com `num`, `pct`, `pctPronto`, `reais`, `vezes`.

## Regras e decisões já tomadas
- Menu lateral (abre e fecha no nome do site). Seções: Agenda e notícias; Economia (Brasil, Mundo); Empresas (Brasil, Mundo);
  Fundos imobiliários; Downloads.
- Sem painel de métricas de consultas no site; data/hora dentro do ⓘ.
- Teste de telas antes de todo push que mexe no site.

## Pendentes
- Dividir `site/assets/app.js` por seção (comum, acoes, fiis, macro-juros, internacional, main) — aprovado em 2026-11-28, aguardando a
  decisão sobre o trabalho do Supabase sem commit.
- Cores fixas por conceito no site inteiro; unidade em todos os eixos; menos eixo duplo de mesma unidade.
- Blindar o repositório no GitHub (o usuário faz; lembrete 4). Robustez das buscas (lembrete 13).
- Renomear o repositório para `bloomberg-de-pobre` (o usuário faz em Settings; depois atualizar o remote).

## Modo manutenção
Mudança comum afeta todas as seções: testar todas as telas (`python -m pipeline.teste_telas`), protótipo no site local, publicar só com
aprovação. Avisar os outros chats (via usuário) quando mudar a assinatura de `grafico` ou o menu.

## Ao terminar um chat
Atualizar "Regras e decisões já tomadas" e "Pendentes" desta skill.
