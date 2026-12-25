# Fila do método IAgo — empresas a escrever

Ordem de trabalho das páginas qualitativas (abas Negócio, Management e Comentários) pelo método de
`secoes/acoes/metodo-iago.md`. Cada empresa só entra como concluída quando os arquivos de `conteudo/`
(trajetorias, negocio, plano, clientes, riscos, governanca, diretores, remuneracao, comentarios) estiverem escritos.

O nome do arquivo é o **id da empresa no site**, que é o primeiro ticker da linha de
`config/empresas_selecionadas.csv` (`pipeline/gerar_empresas.id_empresa`): por isso Klabin é `KLBN3.md`
e Iguatemi é `IGTI3.md`, mesmo que a unit negociada seja KLBN11 ou IGTI11.

## Concluídas
- [x] TUPY3 — Tupy S.A. — 13/12/2026 (modelo completo)
- [x] MULT3 — Multiplan — 13/12/2026 (escrita; aguardava revisão do usuário)
- [x] ALOS3 — Allos — 13/12/2026 (escrita; aguardava revisão do usuário)

## Na fila
- [ ] IGTI3 — Iguatemi S.A. — CNPJ 60.543.816/0001-93 (shoppings)
- [ ] KLBN3 (unit KLBN11) — Klabin S.A. — CNPJ 89.637.490/0001-45 (papel e celulose)
- [ ] SUZB3 — Suzano S.A. — CNPJ 16.404.287/0001-55 (papel e celulose)
- [ ] RANI3 — Irani Papel e Embalagem S.A. — CNPJ 92.791.243/0001-03 (papel e celulose)
- [ ] TGMA3 — Tegma Gestão Logística S.A. — CNPJ 02.351.144/0001-18 (logística)
- [ ] FIQE3 — Unifique Telecomunicações S.A. — CNPJ 02.255.187/0001-08 (telecom)
- [ ] Petróleo: escolher as empresas em `config/empresas_selecionadas.csv` por liquidez e acrescentar
      nomeadamente aqui antes de começar o setor.
- [ ] Mineração: mesmo critério, depois do setor de petróleo.

## Antes de escrever cada setor
Registrar em `secoes/acoes/metodo-iago.md` a parte do setor (como o negócio ganha dinheiro, indicadores
próprios, onde os dados aparecem no FRE/ITR, riscos e regulação, blocos extras da página), como já foi
feito na parte "6. Setor: Shoppings".

## Impedimento registrado em 25/12/2026
A rotina agendada não conseguiu avançar IGTI3 e KLBN3: nesta execução em nuvem os domínios
`dados.cvm.gov.br` e `www.rad.cvm.gov.br` estão fora da lista de domínios permitidos do shell
(curl/python voltam com 403 do proxy) e o pacote do FRE é um ZIP com XML, que o WebFetch não abre.
Sem o Formulário de Referência não há como escrever o conteúdo sem inventar dado, então nada foi escrito.
Para destravar: liberar os dois domínios em claude.ai › Configurações › Capacidades (domínios permitidos).

Reconferido em 25/12/2026 (segunda execução agendada do dia): o bloqueio continua igual. O shell volta
403 do proxy para `dados.cvm.gov.br` e `www.rad.cvm.gov.br`; por WebFetch a pasta
`dados/CIA_ABERTA/DOC/FRE/DADOS/` só oferece arquivos `.zip` (um por ano, de 2010 a 2026), que o WebFetch
não descompacta, e não há no RAD uma URL direta de leitura do FRE que dispense a consulta por formulário.
Enquanto os dois domínios não forem liberados, a fila não anda: nenhuma empresa nova foi escrita.
