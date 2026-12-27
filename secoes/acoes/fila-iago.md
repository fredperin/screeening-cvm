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

## Impedimento de rede (registrado em 25/12/2026, reconferido pela última vez em 27/12/2026 — seis execuções)

A rotina agendada não consegue avançar a fila (IGTI3 e KLBN3 são as próximas) porque nesta execução em
nuvem os domínios `dados.cvm.gov.br` e `www.rad.cvm.gov.br` estão fora da lista de domínios permitidos.
Sem o Formulário de Referência não há como escrever o conteúdo sem inventar dado, então nada foi escrito
em nenhuma das seis execuções (duas em 25/12/2026, duas em 26/12/2026 e duas em 27/12/2026).

Os três caminhos testados e o que cada um deu:

- **Shell (curl/python):** 403 do proxy para os dois domínios ("this session's network settings don't
  allow this host"). É o caminho que `pipeline/ficha.py` e `pipeline/fre_textos.py` usam.
- **Dados abertos por WebFetch:** a pasta `dados/CIA_ABERTA/DOC/FRE/DADOS/` só oferece 17 arquivos
  `.zip` (um por ano, de 2010 a 2026), nenhum `.csv` ou `.txt`. O WebFetch não descompacta ZIP, e dentro
  do pacote cada seção de texto ainda vem como PDF embutido num XML.
- **RAD por WebFetch:** a página de leitura do FRE (`frmGerenciaPaginaFRE.aspx`) traz só o sumário dos
  itens 1 a 13 e os metadados do protocolo — o texto das seções não aparece nela. E não há como descobrir
  o `NumeroSequencialDocumento` certo de cada empresa sem enviar o formulário de consulta (POST), que o
  WebFetch não faz; os números que aparecem em busca são de outras empresas.

**Para destravar:** liberar `dados.cvm.gov.br` e `www.rad.cvm.gov.br` em
claude.ai › Configurações › Capacidades (domínios permitidos). Com o shell liberado, o caminho normal do
projeto (baixar o ZIP do ano e extrair o XML) volta a funcionar e a fila anda sozinha.

Na quarta execução (26/12/2026, 16h) surgiu um impedimento a mais: o WebFetch, que antes pelo menos abria
a pasta de dados abertos, passou a exigir autorização do usuário para a URL da CVM. Como a execução é
agendada e ninguém está acompanhando, o pedido expirou sem resposta e nem esse caminho ficou disponível.

Na quinta execução (27/12/2026, 10h) o WebFetch voltou a abrir a pasta de dados abertos, mas o conteúdo
segue sendo só os 17 `.zip` — ou seja, não muda nada: continua sem caminho para o texto do FRE. O shell
recebeu de novo 403 do proxy para os dois domínios.

Enquanto isso, cada execução agendada só reconfere o bloqueio e não escreve nada. **Recomendação: pausar a
rotina até a liberação dos domínios**, para não gastar execuções à toa.

Na sexta execução (27/12/2026, 16h) o bloqueio continua, e agora pelos dois caminhos ao mesmo tempo: o
shell recebeu de novo 403 do proxy em `dados.cvm.gov.br`, e o WebFetch para essa mesma URL foi recusado
por falta de autorização do usuário (`PROVENANCE_REQUIRED`) — como ninguém acompanha a execução agendada,
o pedido expirou sem resposta. A busca na web por um endereço de leitura do FRE da Iguatemi também não
devolveu nenhum link do RAD que pudesse ser aberto no lugar. Nada foi escrito.
