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

## Impedimento de rede (registrado em 25/12/2026, reconferido em 31/12/2026 — catorze execuções)

A rotina agendada não consegue avançar a fila (IGTI3 e KLBN3 são as próximas) porque nestas execuções em
nuvem os domínios `dados.cvm.gov.br` e `www.rad.cvm.gov.br` estão fora da lista de domínios permitidos.
Sem o Formulário de Referência não há como escrever o conteúdo sem inventar dado, então **nada foi escrito
em nenhuma das catorze execuções** (duas por dia, de 25/12/2026 a 31/12/2026, às 10h e às 16h).

Os três caminhos testados e o que cada um deu:

- **Shell (curl/python):** 403 do proxy para os dois domínios ("this session's network settings don't
  allow this host"), em todas as execuções. É o caminho que `pipeline/ficha.py` e `pipeline/fre_textos.py`
  usam.
- **Dados abertos por WebFetch:** a pasta `dados/CIA_ABERTA/DOC/FRE/DADOS/` só oferece 17 arquivos
  `.zip` (um por ano, de 2010 a 2026), nenhum `.csv` ou `.txt`. O WebFetch não descompacta ZIP, e dentro
  do pacote cada seção de texto ainda vem como PDF embutido num XML. Da quarta execução em diante o
  WebFetch passou a exigir autorização do usuário para as URLs da CVM (`PROVENANCE_REQUIRED`); como
  ninguém acompanha a execução agendada, o pedido expira sem resposta.
- **WebFetch do RAD em 29/12/2026:** devolveu `PROVENANCE_REQUIRED` — o pedido de autorização da URL
  expirou sem resposta, como esperado numa execução sem ninguém acompanhando.
- **Link vindo da busca (10ª execução, 29/12/2026 às 16h):** a página do recurso FRE 2026 em
  `dados.cvm.gov.br` abriu por WebFetch (link devolvido pela busca não pede autorização), mas confirma
  que o único arquivo oferecido é `fre_cia_aberta_2026.zip` — nenhum `.csv` ou `.txt`. Como o WebFetch
  não descompacta e o shell segue recusado no proxy, o caminho continua fechado.
- **RAD por WebFetch:** a página de leitura do FRE (`frmGerenciaPaginaFRE.aspx`) traz só o sumário dos
  itens 1 a 13 e os metadados do protocolo — o texto das seções não aparece nela. E não há como descobrir
  o `NumeroSequencialDocumento` certo de cada empresa sem enviar o formulário de consulta (POST), que o
  WebFetch não faz. A busca na web também não devolveu nenhum link do RAD que servisse de substituto.

**Para destravar:** liberar `dados.cvm.gov.br` e `www.rad.cvm.gov.br` em
claude.ai › Configurações › Capacidades (domínios permitidos). Com o shell liberado, o caminho normal do
projeto (baixar o ZIP do ano e extrair o XML) volta a funcionar e a fila anda sozinha.

Nas 11ª e 12ª execuções (30/12/2026, 10h e 16h) não se repetiu nenhum dos caminhos já descartados: só a
conferência do shell, que segue com 403 do proxy ("this session's network settings don't allow this host")
nos dois domínios. Os caminhos por WebFetch continuam fechados pelos motivos acima (ZIP não descompactado
e `PROVENANCE_REQUIRED` sem ninguém para autorizar).

**Recomendação (repetida desde a quinta execução): pausar a rotina agendada até a liberação dos
domínios.** Cada execução só reconfere o mesmo bloqueio, não escreve nada e gasta uma execução à toa.

- **13ª execução (31/12/2026, 10h):** WebFetch do RAD devolveu `PROVENANCE_REQUIRED` de novo (pedido de
  autorização expirou sem resposta). Também se conferiu que o repositório não guarda nenhum texto de FRE
  em cache (`data/` só tem o screening), então não há fonte local que substitua a CVM. Nada escrito.
- **14ª execução (31/12/2026, 16h):** só a conferência do shell, para não repetir caminho já descartado:
  os dois domínios seguem com 403 do proxy (`connect_rejected`, "this session's network settings don't
  allow this host"). O `/root/.ccr/README.md` classifica isso como negação de política, que não deve ser
  repetida. Nada escrito. A fila continua intacta: 6 empresas nomeadas (IGTI3, KLBN3, SUZB3, RANI3,
  TGMA3, FIQE3) mais os setores de petróleo e mineração.
- **15ª execução (01/01/2027, 10h):** shell com 403 nos dois domínios e WebFetch do RAD com
  `PROVENANCE_REQUIRED` outra vez. Nada escrito. Sem mudança desde 25/12/2026; a fila segue intacta.
- **16ª execução (01/01/2027, 16h):** shell com 403 do proxy nos dois domínios e WebFetch de
  `dados.cvm.gov.br` com `PROVENANCE_REQUIRED` (pedido de autorização expirou sem resposta, como em toda
  execução sem ninguém acompanhando). Nada escrito. Oito dias seguidos de bloqueio, de 25/12/2026 a
  01/01/2027; a fila segue intacta com 6 empresas nomeadas mais petróleo e mineração. A recomendação de
  pausar a rotina até a liberação dos domínios continua de pé.
- **17ª execução (02/01/2027, 10h):** mesmo bloqueio. WebFetch do RAD devolveu `PROVENANCE_REQUIRED`
  (pedido de autorização expirou sem resposta) e o shell segue com 403 do proxy nos dois domínios
  (`connect_rejected`). Nada escrito. Nove dias seguidos de bloqueio, de 25/12/2026 a 02/01/2027; a fila
  segue intacta com 6 empresas nomeadas (IGTI3, KLBN3, SUZB3, RANI3, TGMA3, FIQE3) mais os setores de
  petróleo e mineração. A recomendação de pausar a rotina até a liberação dos domínios continua de pé.
- **18ª execução (02/01/2027, 16h):** mesmo bloqueio. WebFetch do RAD devolveu `PROVENANCE_REQUIRED`
  (pedido de autorização expirou sem resposta) e o shell segue com 403 do proxy nos dois domínios
  (`connect_rejected`, "this session's network settings don't allow this host"). Nada escrito. Dez dias
  seguidos de bloqueio, de 25/12/2026 a 02/01/2027, em 18 execuções; a fila segue intacta com 6 empresas
  nomeadas (IGTI3, KLBN3, SUZB3, RANI3, TGMA3, FIQE3) mais os setores de petróleo e mineração. A
  recomendação de pausar a rotina agendada até a liberação dos domínios continua de pé.
