"""Planilhas de fundamentos divulgadas pelas gestoras dos FIIs acompanhados.

A planilha (xlsx do RI) é lida no chat com `python -m pipeline.fiis_planilhas TICKER arquivo.xlsx`, seguindo o layout da gestora em
`secoes/fiis/planilhas/layouts.json`, e o resultado vai para `secoes/fiis/planilhas/{TICKER}.json` (versionado, pequeno). O pipeline só lê
esse JSON e publica em `site/dados/fiis/gestora/{TICKER}.json`. Números iguais aos da planilha (frações ficam frações; a tela converte).
"""
import json
import sys
from datetime import date, datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
DIR_PLANILHAS = RAIZ / "secoes" / "fiis" / "planilhas"
ARQ_LAYOUTS = DIR_PLANILHAS / "layouts.json"


def _num(v):
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def _r(v):
    """6 algarismos significativos: o JSON fica pequeno sem mudar o número que aparece na tela."""
    return None if v is None else float(f"{v:.6g}")


def _txt(v):
    return str(v).strip() if v is not None else ""


def _linhas(wb, aba):
    return [list(r) for r in wb[aba].iter_rows(values_only=True, max_col=220)]


def _cabecalho_datas(linhas, minimo=12):
    """Linha com as datas mensais (cabeçalho das abas por ativo): índice da linha e colunas com data."""
    for i, r in enumerate(linhas):
        cols = [j for j, v in enumerate(r) if isinstance(v, datetime)]
        if len(cols) >= minimo:
            return i, cols
    raise ValueError("cabeçalho de datas não encontrado")


def _blocos(linhas, colunas, rotulos, chave_coluna):
    """Blocos por ativo: linha com '>' na coluna A e título na B; abaixo, uma linha por ativo e a linha 'Total ...' (o portfólio)."""
    saida, atual = {}, None
    for r in linhas:
        if _txt(r[0]) == ">":
            titulo = _txt(r[1])
            achado = next((x for x in rotulos if titulo.lower().startswith(x[0].lower())), None)
            atual = None
            if achado:
                atual = {"titulo": titulo, "rotulo": achado[3] if len(achado) > 3 else titulo, "unidade": achado[2] if len(achado) > 2 else None,
                         "ativos": {}, "total": None}
                saida[achado[1]] = atual
            continue
        if atual is None:
            continue
        nome = _txt(r[1])
        valores = [_r(_num(r[j])) if j < len(r) else None for j in colunas]
        if not nome or not any(v is not None for v in valores):
            continue
        if nome.lower().startswith("total"):
            atual["total"] = valores
        else:
            atual["ativos"][nome] = valores
    return saida


def _tabela_rotulada(linhas, inicio, colunas):
    """Linhas com rótulo na coluna B e valores nas colunas dadas, do início até duas linhas vazias seguidas."""
    out, vazias = [], 0
    for r in linhas[inicio:]:
        nome = _txt(r[1])
        valores = [_r(_num(r[j])) if j < len(r) else None for j in colunas]
        if not nome and not any(v is not None for v in valores):
            vazias += 1
            if vazias >= 2:
                break
            continue
        vazias = 0
        if nome and any(v is not None for v in valores):
            out.append([nome.replace("  ", " "), valores])
    return out


def ler_planilha(ticker, caminho):
    import openpyxl
    cfg = json.loads(ARQ_LAYOUTS.read_text(encoding="utf-8"))
    fundo = cfg["fundos"][ticker]
    L = cfg["layouts"][fundo["layout"]]
    wb = openpyxl.load_workbook(caminho, data_only=True, read_only=True)
    out = {"ticker": ticker, "gestora": fundo["gestora"], "fonte": fundo.get("ri"), "arquivo": Path(caminho).name,
           "lido_em": date.today().isoformat()}

    # portfólio (capa)
    c = L["capa"]
    linhas = _linhas(wb, c["aba"])
    ini = next(i for i, r in enumerate(linhas) if any(_txt(v).startswith(c["cabecalho"]) for v in r))
    col = c["colunas"]
    port = []
    for r in linhas[ini + 1:]:
        nome = _txt(r[col["nome"]])
        if not nome or nome.lower().startswith("total"):
            break
        port.append({k: (_r(_num(r[j])) if k not in ("nome", "local", "administradora") else _txt(r[j])) for k, j in col.items()})
    out["portfolio"] = port

    # resultado do fundo: R$ mil e R$/cota (média mensal), meses do ano corrente + acumulados
    res = _linhas(wb, L["resultado"]["aba"])
    tabs = [i for i, r in enumerate(res) if _txt(r[1]).startswith(L["resultado"]["titulo"]) and any(isinstance(v, datetime) for v in r)]
    resultado = {}
    for nome_t, i in zip(("rs_mil", "rs_cota"), tabs):
        cab = res[i]
        meses = [j for j, v in enumerate(cab) if isinstance(v, datetime)]
        extras = [j for j, v in enumerate(cab) if isinstance(v, str) and j > 1 and v.strip()]
        fim = tabs[tabs.index(i) + 1] if tabs.index(i) + 1 < len(tabs) else len(res)
        corpo = _tabela_rotulada(res[:fim], i + 1, meses + extras)
        resultado[nome_t] = {"meses": [cab[j].date().isoformat() for j in meses], "acumulados": [_txt(cab[j]).split("\n")[0] for j in extras],
                             "linhas": [[n, v[:len(meses)], v[len(meses):]] for n, v in corpo]}
    out["resultado"] = resultado

    # NOI do portfólio (participação do fundo): mensal do ano e anual
    noi = {}
    for k, aba in L["noi_portfolio"].items():
        ls = _linhas(wb, aba)
        tabs_n = [i for i, r in enumerate(ls) if _txt(r[1]).startswith("NOI Portf")]
        d = {}
        for i in tabs_n:
            cab = ls[i]
            cols = [j for j, v in enumerate(cab) if isinstance(v, datetime) or (isinstance(v, int) and 2000 < v < 2100)]
            mensal = isinstance(cab[cols[0]], datetime)
            rot = [cab[j].date().isoformat() if mensal else str(cab[j]) for j in cols]
            d["mensal" if mensal else "anual"] = {"periodos": rot, "linhas": _tabela_rotulada(ls, i + 1, cols)}
        noi[k] = d
    out["noi_portfolio"] = noi

    # séries mensais por ativo (desde 2016)
    ativos, meses_ref = {}, None
    for aba, rotulos in L["ativos"].items():
        ls = _linhas(wb, aba)
        i, cols = _cabecalho_datas(ls)
        meses = [ls[i][j].date().isoformat()[:7] for j in cols]
        meses_ref = meses_ref or meses
        if meses != meses_ref:
            raise ValueError(f"{aba}: meses diferentes das outras abas")
        ativos.update(_blocos(ls, cols, rotulos, 1))
    # corta meses finais vazios em todas as séries
    ult = max((k for b in ativos.values() for s in [b["total"] or [], *b["ativos"].values()] for k, v in enumerate(s) if v is not None), default=-1)
    for b in ativos.values():
        b["ativos"] = {n: s[:ult + 1] for n, s in b["ativos"].items()}
        b["total"] = b["total"][:ult + 1] if b["total"] else None
    out["meses"] = meses_ref[:ult + 1]
    out["data_base"] = out["meses"][-1] if out["meses"] else None
    out["ativos"] = ativos

    # laudos por ano
    la = L["laudos"]
    ls = _linhas(wb, la["aba"])
    i = next(k for k, r in enumerate(ls) if sum(1 for v in r if isinstance(v, int) and 2000 < v < 2100) >= 3)
    cols = [j for j, v in enumerate(ls[i]) if isinstance(v, int) and 2000 < v < 2100]
    blocos = _blocos(ls, cols, [[t, k] for t, k in la["blocos"]], 1)
    out["laudos"] = {"anos": [ls[i][j] for j in cols], **{k: b["ativos"] for k, b in blocos.items()}}
    return out


def carregar(ticker):
    arq = DIR_PLANILHAS / f"{ticker}.json"
    try:
        return json.loads(arq.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


if __name__ == "__main__":
    t, caminho = sys.argv[1], sys.argv[2]
    dados = ler_planilha(t, caminho)
    destino = DIR_PLANILHAS / f"{t}.json"
    destino.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{destino.name}: data-base {dados['data_base']}, {len(dados['portfolio'])} ativos, {len(dados['ativos'])} séries por ativo, "
          f"{destino.stat().st_size / 1e3:.0f} KB")
