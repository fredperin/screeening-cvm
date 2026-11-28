"""
Demonstrações financeiras anuais dos FIIs acompanhados (lista `acompanhados` em secoes/fiis/setores.json): DRE, balanço e fluxo de caixa
resumidos, lidos dos PDFs auditados que a administradora entrega no Fundos.NET.

- Índice: CVM, dados abertos — `dfin_fii_{ano}.csv` (um documento por fundo e data de referência, com link do PDF e parecer do auditor).
- PDF: baixado uma vez (cópia em data/pipeline/fiis/dfs/), protegido contra edição (precisa de `pypdf` + `cryptography`).
- Leitura: páginas achadas pelo título; cada linha "rótulo [nota] valor_ano valor_ano_anterior" vira número; os rótulos são ligados às
  linhas resumidas pelos padrões de `secoes/fiis/padroes_dfs.json` (mapeados com IA no chat, a partir de um PDF de cada layout; ver a skill
  fiis). Cada demonstração é conferida contra os totais do próprio PDF; o que não fecha fica marcado e não vai para o site como certo.

Uso: py -m pipeline.fiis_dfs [TICKER]   (sem ticker: todos os acompanhados)
"""

import io
import json
import re
import sys
import unicodedata
from datetime import date
from pathlib import Path

import pandas as pd
import requests

from pipeline import DIR_DADOS_SITE, DIR_INTERMEDIARIO

DIR_CACHE = DIR_INTERMEDIARIO / "fiis" / "dfs"
RAIZ = Path(__file__).resolve().parents[1]
ARQ_SETORES = RAIZ / "secoes" / "fiis" / "setores.json"
ARQ_PADROES = RAIZ / "secoes" / "fiis" / "padroes_dfs.json"
URL_DFIN = "https://dados.cvm.gov.br/dados/FII/DOC/DFIN/DADOS/dfin_fii_{ano}.csv"
CABECALHO = {"User-Agent": "Mozilla/5.0 (R.V. Mapp; dados abertos)"}
INICIO = 2016
TITULOS = {"bp": r"balan[cç]os? patrimonia(l|is)", "dre": r"demonstra[cç](ao|oes) (dos|do) resultados?\b",
           "dfc": r"demonstra[cç](ao|oes) (dos|do) fluxos? de caixa"}
NUM = r"\(?-?[\d.]+(?:,\d+)?\)?|-"


def sem_acento(t):
    return "".join(c for c in unicodedata.normalize("NFKD", str(t or "")) if not unicodedata.combining(c)).lower()


def indice_dfin(cnpj):
    """Lista [{data_ref, versao, entrega, link, parecer}] das demonstrações do fundo, última versão de cada data de referência."""
    DIR_CACHE.mkdir(parents=True, exist_ok=True)
    linhas = []
    for ano in range(INICIO, date.today().year + 1):
        local = DIR_CACHE / f"dfin_fii_{ano}.csv"
        if not local.exists() or ano >= date.today().year - 1:  # anos recentes podem ganhar documentos novos
            r = requests.get(URL_DFIN.format(ano=ano), headers=CABECALHO, timeout=120)
            if r.status_code == 404:
                continue
            r.raise_for_status()
            local.write_bytes(r.content)
        d = pd.read_csv(local, sep=";", encoding="latin1", dtype=str).rename(columns={"CNPJ_Fundo": "CNPJ_Fundo_Classe"})  # nome antigo (até ~2023)
        linhas.append(d[d["CNPJ_Fundo_Classe"] == cnpj])
    d = pd.concat(linhas, ignore_index=True) if linhas else pd.DataFrame()
    if d.empty:
        return []
    d["Versao"] = pd.to_numeric(d["Versao"], errors="coerce")
    d = d.sort_values(["Data_Referencia", "Versao"]).drop_duplicates("Data_Referencia", keep="last")
    return [{"data_ref": r.Data_Referencia, "versao": int(r.Versao), "entrega": r.Data_Entrega, "link": r.Link_Download,
             "id": re.search(r"id=(\d+)", r.Link_Download).group(1), "parecer": r.Parecer_Auditor} for r in d.itertuples()]


def baixar_pdf(doc):
    arq = DIR_CACHE / f"{doc['id']}.pdf"
    if not arq.exists():
        r = requests.get(doc["link"], headers=CABECALHO, timeout=120)
        r.raise_for_status()
        conteudo = r.content
        if not conteudo.startswith(b"%PDF"):  # o Fundos.NET às vezes devolve o PDF em base64
            import base64
            conteudo = base64.b64decode(conteudo)
        arq.write_bytes(conteudo)
    return arq


def paginas_texto(arq):
    """Texto (modo layout) de cada página do PDF."""
    import pypdf
    leitor = pypdf.PdfReader(str(arq))
    return [p.extract_text(extraction_mode="layout") or "" for p in leitor.pages]


def achar_paginas(textos):
    """Página de cada demonstração pelo título no topo (com números). O balanço fica antes da DRE (até duas páginas: ativo e passivo)."""
    saida = {}
    for chave, padrao in TITULOS.items():
        for i, t in enumerate(textos):
            topo = sem_acento("\n".join(l for l in t.splitlines() if l.strip())[:900])
            if re.search(padrao, topo) and len(re.findall(r"\d{1,3}(?:\.\d{3})+", t)) > 8:
                saida.setdefault(chave, []).append(i)
    dre = (saida.get("dre") or [None])[0]
    saida["dre"] = saida.get("dre", [])[:1]
    saida["dfc"] = saida.get("dfc", [])[:1]
    saida["bp"] = [i for i in saida.get("bp", []) if dre is None or dre - 3 <= i < dre][:2]
    return saida


def para_numero(t):
    t = t.strip()
    if t in ("-", ""):
        return 0.0
    neg = t.startswith("(") or t.startswith("-")
    v = float(t.strip("()-").replace(".", "").replace(",", "."))
    return -v if neg else v


def linhas_valores(texto, colunas=2, corte=None, juntar=True):
    """[(rótulo, [valores...])] das linhas com números no fim. `corte` divide a linha em duas colunas (ativo | passivo) pela posição.
    `juntar`: junta o rótulo quebrado em duas linhas (True: DRE e DFC; "minuscula": só quando a continuação começa em minúscula, no
    balanço em duas colunas, onde rótulos curtos como "Circulante" vêm logo abaixo de títulos)."""
    saida = []
    pendente = ""
    for linha in texto.splitlines():
        partes = [linha[:corte], linha[corte:]] if corte else [linha]
        for parte in partes:
            m = re.match(rf"^(.*?)((?:\s+(?:{NUM})){{{colunas},}})\s*$", parte)
            if not m or not re.search(r"[A-Za-zÀ-ú]", m.group(1)):
                if parte.strip() and not re.search(r"\d", parte) and corte is None:
                    pendente = parte.strip()  # pode ser o começo de um rótulo quebrado em duas linhas
                continue
            proprio = m.group(1).strip()
            # rótulo quebrado: a linha anterior (sem números) só se junta quando esta continua a frase (começa em minúscula, é curta,
            # como "CRI", ou a anterior termina em hífen); senão a anterior era um título de grupo
            continua = proprio[:1].islower() or (juntar is True and (len(proprio.split()) <= 2 or pendente.rstrip().endswith(("-", "–"))))
            rotulo = f"{pendente} {proprio}" if juntar and corte is None and pendente and continua else proprio
            pendente = ""
            nums = re.findall(NUM, m.group(2))
            rotulo = re.sub(r"\s+\d+(?:\.\d+)*(?:\s*,\s*\d+)*\s*$", "", rotulo)  # tira a coluna "Nota"
            saida.append((re.sub(r"\s+", " ", rotulo), [para_numero(x) for x in nums]))
    return saida


def _casa(regras, rotulo):
    r = sem_acento(rotulo).strip()
    for padrao, chave in regras:
        if re.search(padrao, r):
            return chave
    return None


def _ignorar(lista, rotulo):
    r = sem_acento(rotulo).strip()
    return any(re.search(p, r) for p in lista)


def ler_dre(texto, P):
    """{0: ano, 1: ano anterior} → {chave: valor}; subitens das despesas do fundo em "despesas"; "confere" = soma das linhas igual
    ao lucro líquido do PDF."""
    vals = {0: {}, 1: {}}
    desp = {0: {}, 1: {}}
    total, soltas = {}, []
    itens = []
    for rotulo, nums in linhas_valores(texto):
        if len(nums) < 2 or re.fullmatch(r"(19|20)\d\d", str(int(nums[-2])) if nums[-2] == int(nums[-2]) else "") and nums[-1] == nums[-2] - 1:
            continue  # cabeçalho com os anos
        if re.search(P["total"], sem_acento(rotulo)):
            total = {0: nums[-2], 1: nums[-1]}
            continue
        itens.append((rotulo, nums[-2:]))
    # subtotal: linha cujo valor é a soma das linhas seguintes nas duas colunas (cabeçalhos de grupo com valor, em qualquer layout)
    subtotal = set()
    for i, (_, v) in enumerate(itens):
        s0 = s1 = 0
        for k in range(i + 1, len(itens)):
            s0 += itens[k][1][0]
            s1 += itens[k][1][1]
            if k > i + 1 and abs(s0 - v[0]) <= 1 and abs(s1 - v[1]) <= 1 and (v[0] or v[1]):
                subtotal.add(i)
                break
    for i, (rotulo, v) in enumerate(itens):
        if i in subtotal or _ignorar(P["ignorar"], rotulo):
            continue
        chave = _casa(P["linhas"], rotulo)
        if chave is None:
            soltas.append(rotulo)
            continue
        for j in (0, 1):
            if chave.startswith("despesa:"):
                nome = chave.split(":", 1)[1]
                desp[j][nome] = desp[j].get(nome, 0) + v[j]
                vals[j]["despesas_fundo"] = vals[j].get("despesas_fundo", 0) + v[j]
            else:
                vals[j][chave] = vals[j].get(chave, 0) + v[j]
    for j in (0, 1):
        soma = sum(vals[j].values())
        vals[j]["despesas"] = desp[j]
        vals[j]["lucro"] = total.get(j)
        vals[j]["confere"] = total.get(j) is not None and abs(soma - total[j]) <= 2
    return vals, soltas


def ler_bp(textos, P):
    """Balanço em duas colunas (ativo | passivo, cada uma com ano, % PL, ano anterior, % PL). "confere" = ativo = passivo + PL."""
    vals = {0: {}, 1: {}}
    soltas = []
    for texto in textos:
        linhas = texto.splitlines()
        corte = None
        for l in linhas:
            m = re.search(r"\bPassivo\b", l)
            if m and re.search(r"\bAtivo\b", l[:m.start()]):
                corte = m.start() - 2
                break
        lados = {"ativo": [], "passivo": []}
        pendente = {"ativo": "", "passivo": ""}
        for linha in linhas:
            # blocos separados por 2+ espaços; um bloco de texto depois de números abre outro item (ativo e passivo na mesma linha)
            itens, atual = [], None
            for m in re.finditer(r"\S+(?: \S+)*", linha):
                seg = m.group(0)
                eh_num = re.fullmatch(rf"(?:{NUM})(?: (?:{NUM}))*", seg)
                if not eh_num:
                    if atual and atual["nums"]:
                        itens.append(atual)
                        atual = None
                    if atual:
                        atual["rotulo"] += " " + seg
                    else:
                        atual = {"rotulo": seg, "pos": m.start(), "nums": []}
                elif atual:
                    atual["nums"] += [para_numero(x) for x in re.findall(NUM, seg)]
            if atual:
                itens.append(atual)
            for it in itens:
                lado = "passivo" if corte is not None and it["pos"] >= corte else "ativo"
                rot = re.sub(r"\s+\d+(?:[.,/ ]+\d+)*\s*$", "", it["rotulo"]).strip()  # tira a coluna "Nota" ("8", "5.1", "8 / 10")
                if not it["nums"]:
                    pendente[lado] = rot
                    continue
                if pendente[lado] and rot[:1].islower():  # continuação de um rótulo quebrado
                    rot = f"{pendente[lado]} {rot}"
                pendente[lado] = ""
                lados[lado].append((rot, it["nums"]))
        for lado, itens in lados.items():
            for rotulo, nums in itens:
                if len(nums) < 2:
                    continue
                v = (nums[-4], nums[-2]) if len(nums) >= 4 else (nums[-2], nums[-1])  # contando do fim: a coluna "Nota" pode vir antes
                r = sem_acento(rotulo).strip()
                if lado == "passivo" and any(re.search(p, r) for p in P["passivo_totais"]):
                    for j in (0, 1):
                        vals[j]["passivo_total"] = vals[j].get("passivo_total", 0) + v[j]
                    continue
                if _ignorar(P["ignorar"], rotulo):
                    continue
                chave = _casa(P[lado], rotulo)
                if chave is None:
                    soltas.append(rotulo)
                    continue
                for j in (0, 1):
                    vals[j][chave] = vals[j].get(chave, 0) + v[j]
    for j in (0, 1):
        x = vals[j]
        if x.get("ativo_total") is not None:
            x["outros_ativos"] = x["ativo_total"] - sum(x.get(k, 0) for k in ("caixa", "aplic_imob", "imoveis", "spe"))
        if x.get("passivo_total") is not None:
            x["outros_passivos"] = x["passivo_total"] - sum(x.get(k, 0) for k in ("obrig_aquisicao", "securitizacao", "rendimentos"))
        x["confere"] = (x.get("ativo_total") is not None and x.get("passivo_total") is not None and x.get("pl") is not None
                        and abs(x["ativo_total"] - x["passivo_total"] - x["pl"]) <= 2)
    return vals, soltas


def ler_dfc(texto, P):
    """Totais do FCO, FCInv e FCFin e as linhas principais; "outros" = total − linhas mostradas. "confere" = soma = variação do caixa."""
    vals = {0: {}, 1: {}}
    for rotulo, nums in linhas_valores(texto):
        if len(nums) < 2:
            continue
        chave = _casa(P["linhas"], rotulo)
        if chave:
            for j in (0, 1):
                vals[j][chave] = vals[j].get(chave, 0) + nums[-2:][j]
    for j in (0, 1):
        x = vals[j]
        if all(k in x for k in ("fco", "fcinv", "fcfin")):
            x["fco_outros"] = x["fco"] - x.get("alugueis", 0)
            x["fcinv_outros"] = x["fcinv"] - x.get("compra_imoveis", 0) - x.get("venda_imoveis", 0)
            x["fcfin_outros"] = x["fcfin"] - x.get("rendimentos_pagos", 0) - x.get("emissao", 0)
        x["confere"] = all(k in x for k in ("fco", "fcinv", "fcfin", "variacao")) and abs(x["fco"] + x["fcinv"] + x["fcfin"] - x["variacao"]) <= 2
    return vals


def layout_do_pdf(textos, padroes):
    tudo = sem_acento(" ".join(textos[:15]))
    for nome, L in padroes["layouts"].items():
        if all(re.search(p, tudo) for p in L["identifica"]):
            return nome, L
    return None, None


def demonstrativos_fundo(cnpj, padroes):
    """{anos: {ano: {dre, bp, dfc, fonte, parecer, link, entrega, layout}}, avisos}. Cada ano vem da demonstração do próprio ano (coluna
    atual); quando ela não fecha ou falta (página sem texto), da coluna "ano anterior" da demonstração seguinte."""
    import logging
    logging.getLogger("pypdf").setLevel(logging.ERROR)
    anos, avisos = {}, []
    for d in indice_dfin(cnpj):
        if not d["data_ref"].endswith("-12-31"):
            continue  # só exercícios encerrados em dezembro (demonstrações especiais, como a de troca de administrador, ficam de fora)
        ano = int(d["data_ref"][:4])
        try:
            textos = paginas_texto(baixar_pdf(d))
        except Exception as e:  # noqa: BLE001
            avisos.append(f"{ano}: PDF não lido ({e!r})"[:200])
            continue
        nome, L = layout_do_pdf(textos, padroes)
        if L is None:
            avisos.append(f"{ano}: layout não reconhecido — mapear um padrão novo (skill fiis, demonstrativos.md)")
            continue
        pg = achar_paginas(textos)
        vazio = {0: {}, 1: {}}
        dre, soltas_dre = ler_dre(textos[pg["dre"][0]], L["dre"]) if pg.get("dre") else (vazio, [])
        bp, soltas_bp = ler_bp([textos[i] for i in pg["bp"]], L["bp"]) if pg.get("bp") else ({0: {}, 1: {}}, [])
        dfc = ler_dfc(textos[pg["dfc"][0]], L["dfc"]) if pg.get("dfc") else {0: {}, 1: {}}
        for j, a in ((0, ano), (1, ano - 1)):
            atual = anos.setdefault(a, {})
            for nome_dem, dem in (("dre", dre), ("bp", bp), ("dfc", dfc)):
                if dem[j].get("confere") and (j == 0 or not (atual.get(nome_dem) or {}).get("confere")):
                    atual[nome_dem] = dem[j]
                    atual.setdefault("fonte", {})[nome_dem] = f"DF {ano}" + (" (coluna do ano anterior)" if j == 1 else "")
            if j == 0:
                atual.update({"parecer": d["parecer"], "link": d["link"], "entrega": d["entrega"], "layout": nome})
        for nome_dem, soltas in (("DRE", soltas_dre), ("balanço", soltas_bp if not bp[0].get("confere") else [])):
            if soltas:  # no balanço, linhas sem correspondência entram em "outros" (diferença); só viram aviso se o balanço não fechar
                avisos.append(f"{ano}: linhas da {nome_dem} sem correspondência no padrão: {'; '.join(soltas)[:300]}")
        for nome_dem, dem in (("DRE", dre), ("balanço", bp), ("DFC", dfc)):
            if not dem[0].get("confere"):
                avisos.append(f"{ano}: {nome_dem} não fecha com os totais do PDF")
    return {"anos": {str(a): v for a, v in sorted(anos.items()) if a >= INICIO - 1}, "avisos": avisos}


def gerar(tickers=None):
    """Demonstrações dos fundos acompanhados → site/dados/fiis/dfs/{TICKER}.json."""
    cfg = json.loads(ARQ_SETORES.read_text(encoding="utf-8"))
    padroes = json.loads(ARQ_PADROES.read_text(encoding="utf-8"))
    alvo = tickers or cfg.get("acompanhados") or []
    fiis = {f["ticker"]: f["cnpj"] for f in json.loads((DIR_DADOS_SITE / "fiis.json").read_text(encoding="utf-8"))["fundos"]}
    destino = DIR_DADOS_SITE / "fiis" / "dfs"
    destino.mkdir(parents=True, exist_ok=True)
    falhas = []
    for tk in alvo:
        if tk not in fiis:
            falhas.append(f"{tk}: fora do universo de FIIs de tijolo")
            continue
        try:
            r = demonstrativos_fundo(fiis[tk], padroes)
        except Exception as e:  # noqa: BLE001
            falhas.append(f"{tk}: {e!r}"[:200])
            continue
        r["gerado_em"] = date.today().isoformat()
        (destino / f"{tk}.json").write_text(json.dumps(r, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"✅ fiis_dfs {tk}: {len(r['anos'])} anos; {len(r['avisos'])} aviso(s)")
        for a in r["avisos"]:
            print("   ⚠️", a)
    return falhas


if __name__ == "__main__":
    sys.exit(1 if gerar(sys.argv[1:] or None) else 0)
