"""
Fundos imobiliários de tijolo (plano em secoes/fiis/plano-fiis.md): visão geral do mercado, planilhão e página de cada fundo.

Universo: FII com cota negociada na bolsa, informe mensal recente, imóveis físicos (terrenos e imóveis prontos, em construção
ou para venda) somando pelo menos metade do ativo, imóvel pronto para renda no informe trimestral e negócio na B3 no último mês.
Fundos de papel (CRI), fundos de fundos e os que só têm participação em sociedades (SPEs) ficam de fora.

Fontes (gratuitas, sem chave):
- CVM, dados abertos — informe mensal de FII (cadastro, patrimônio, cotas, valor patrimonial da cota, cotistas, DY e rentabilidade
  do mês, composição do ativo e do passivo) e informe trimestral (imóveis: área, vacância, inadimplência, % da receita; locatários
  por setor). Cada ZIP só é baixado de novo quando a CVM o republica.
- B3 — arquivo oficial diário de cotações (COTAHIST_D): ticker de cada ISIN, último fechamento e volume negociado (liquidez).
  Cada dia é baixado uma vez e guardado só com as linhas de FII.
- Fundos.NET (B3) — lista de documentos de cada fundo (aba Documentos) e avisos estruturados "Rendimentos e Amortizações"
  (XML: data-com, valor por cota e pagamento), que são a fonte dos rendimentos. Cada aviso é lido uma vez só.
- Yahoo (não oficial, sinalizado): cotação semanal de 10 anos (gráficos) e rendimentos anteriores ao primeiro aviso lido (data ex).

Cálculos (sempre indicados no site): P/VP = preço ÷ valor patrimonial da cota do último informe mensal; DY 12m = rendimentos com data
nos últimos 12 meses ÷ preço; vacância física = área vaga ÷ área dos imóveis prontos para renda; inadimplência = média dos imóveis
ponderada pela participação de cada um na receita; liquidez = volume financeiro médio por pregão no último mês.

Saídas: site/dados/fiis.json (visão geral e planilhão), site/dados/fiis/{TICKER}.json (página do fundo),
site/downloads/fiis.xlsx (seção) e site/downloads/fiis/{TICKER}.xlsx (cada fundo).
Uso: py -m pipeline.fiis
"""

import io
import json
import statistics
import sys
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pandas as pd
import requests

from pipeline import DIR_DADOS_SITE, DIR_DOWNLOADS_SITE, DIR_INTERMEDIARIO, sem_segredos

ARQ = DIR_DADOS_SITE / "fiis.json"
DIR_FUNDOS = DIR_DADOS_SITE / "fiis"
ARQ_XLSX = DIR_DOWNLOADS_SITE / "fiis.xlsx"
DIR_XLSX = DIR_DOWNLOADS_SITE / "fiis"
DIR_CACHE = DIR_INTERMEDIARIO / "fiis"
DIR_COTAHIST = DIR_CACHE / "cotahist"
ARQ_META = DIR_CACHE / "arquivos.json"
ARQ_SETORES = Path(__file__).resolve().parents[1] / "secoes" / "fiis" / "setores.json"  # setor de análise (skill fiis)
FUSO_BR = timezone(timedelta(hours=-3))
CABECALHO = {"User-Agent": "Mozilla/5.0 (R.V. Mapp; dados abertos)"}

URL_MENSAL = "https://dados.cvm.gov.br/dados/FII/DOC/INF_MENSAL/DADOS/inf_mensal_fii_{ano}.zip"
URL_TRIMESTRAL = "https://dados.cvm.gov.br/dados/FII/DOC/INF_TRIMESTRAL/DADOS/inf_trimestral_fii_{ano}.zip"
URL_ANUAL = "https://dados.cvm.gov.br/dados/FII/DOC/INF_ANUAL/DADOS/inf_anual_fii_{ano}.zip"
URL_FNET = ("https://fnet.bmfbovespa.com.br/fnet/publico/pesquisarGerenciadorDocumentosDados?d=0&s={inicio}&l={qtd}"
            "&o[0][dataEntrega]=desc&cnpjFundo={cnpj}")
URL_DOC_FNET = "https://fnet.bmfbovespa.com.br/fnet/publico/exibirDocumento?id={id}"
URL_XML_FNET = "https://fnet.bmfbovespa.com.br/fnet/publico/downloadDocumento?id={id}"
DIR_AVISOS = DIR_CACHE / "avisos_rendimentos"
INICIO_AVISOS = "2016-01-01"  # avisos estruturados de rendimentos lidos desde o início (fonte oficial do rendimento mensal; a Yahoo só antes do 1º aviso)
MAX_AVISOS_EXECUCAO = 700   # primeira carga espalhada em algumas execuções (os mais recentes primeiro)
DIR_DOCS = DIR_CACHE / "documentos"
DOCS_INICIAIS = 300         # primeira carga: os 300 documentos mais recentes de cada fundo
DOCS_DIARIOS = 40           # depois, só a primeira página (os mais recentes) a cada atualização
MAX_PAGINAS_HISTORICO = 600  # carga dos documentos antigos (até 2016), espalhada em execuções: páginas de 100 por execução
ARQ_DOCS_HISTORICO = DIR_DOCS / "_historico_completo.json"  # CNPJs cujo histórico de documentos já chegou a 2016 (ou ao primeiro)
URL_COTAHIST = "https://bvmf.bmfbovespa.com.br/InstDados/SerHist/COTAHIST_D{ddmmaaaa}.ZIP"
INICIO_HISTORICO = 2016     # primeiro ano dos informes estruturados de FII na CVM (mensal, trimestral e anual)
INICIO_MENSAL = INICIO_HISTORICO  # histórico mensal (valor patrimonial, PL, cotistas) e acontecimentos desde 2016
PREGOES_LIQUIDEZ = 21       # liquidez = média do último mês de pregões
MAX_DIAS_INFORME = 150      # fundo sem informe mensal há mais tempo fica de fora (encerrado ou inadimplente com a CVM)
MIN_IMOVEIS_ATIVO = 0.5     # imóveis físicos ≥ 50% do ativo


# ---------------- downloads ----------------
def _meta():
    try:
        return json.loads(ARQ_META.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def baixar_cvm(url, nome, meta):
    """ZIP da CVM com cópia local: baixa de novo só quando a CVM o republica (Last-Modified/tamanho). None = ano não publicado."""
    DIR_CACHE.mkdir(parents=True, exist_ok=True)
    local = DIR_CACHE / nome
    try:
        cab = requests.head(url, headers=CABECALHO, timeout=60)
    except requests.RequestException:
        if local.exists():
            return local  # sem resposta: fica a cópia anterior (o monitor vigia a defasagem)
        raise
    if cab.status_code == 404:
        return None
    cab.raise_for_status()
    assinatura = f"{cab.headers.get('Last-Modified')}|{cab.headers.get('Content-Length')}"
    if local.exists() and meta.get(nome) == assinatura:
        return local
    print(f"📥 {nome}: baixando (novo ou republicado pela CVM)")
    r = requests.get(url, headers=CABECALHO, timeout=300)
    r.raise_for_status()
    zipfile.ZipFile(io.BytesIO(r.content)).testzip()  # arquivo íntegro antes de substituir a cópia
    local.write_bytes(r.content)
    meta[nome] = assinatura
    return local


def _ler(zip_path, prefixo, ano):
    with zipfile.ZipFile(zip_path) as z:
        nome = f"{prefixo}_{ano}.csv"
        if nome not in z.namelist():
            return pd.DataFrame()
        return pd.read_csv(io.BytesIO(z.read(nome)), sep=";", encoding="latin1", dtype=str)


def _ultima_versao(d, linhas_multiplas=False):
    """Fica com a última Versao de cada (fundo, data). Arquivos com várias linhas por informe (imóveis, locatários) mantêm
    todas as linhas da última versão."""
    if d.empty:
        return d
    d = d.copy()
    d["Versao"] = pd.to_numeric(d["Versao"], errors="coerce").fillna(0)
    chave = ["CNPJ_Fundo_Classe", "Data_Referencia"]
    if linhas_multiplas:
        return d[d["Versao"] == d.groupby(chave)["Versao"].transform("max")]
    return d.sort_values(chave + ["Versao"]).drop_duplicates(chave, keep="last")


def informes_cvm(meta):
    hoje = date.today()
    mensal = {"geral": [], "complemento": [], "ativo_passivo": []}
    for ano in range(INICIO_MENSAL, hoje.year + 1):
        z = baixar_cvm(URL_MENSAL.format(ano=ano), f"inf_mensal_fii_{ano}.zip", meta)
        if z is None:
            continue
        for k in mensal:
            mensal[k].append(_ler(z, f"inf_mensal_fii_{k}", ano))
    mensal = {k: _ultima_versao(pd.concat(v, ignore_index=True)) for k, v in mensal.items()}
    tri = {"geral": [], "imovel": [], "imovel_renda_acabado_inquilino": [], "complemento": [], "resultado_contabil_financeiro": [],
           "aquisicao_imovel": [], "alienacao_imovel": [], "aquisicao_terreno": [], "alienacao_terreno": [], "terreno": []}
    for ano in range(INICIO_HISTORICO, hoje.year + 1):
        z = baixar_cvm(URL_TRIMESTRAL.format(ano=ano), f"inf_trimestral_fii_{ano}.zip", meta)
        if z is None:
            continue
        for k in tri:
            tri[k].append(_ler(z, f"inf_trimestral_fii_{k}", ano))
    tri = {k: _ultima_versao(pd.concat(v, ignore_index=True), linhas_multiplas=k not in ("geral", "complemento", "resultado_contabil_financeiro")) for k, v in tri.items()}
    anual = {"complemento": [], "ativo_adquirido": [], "ativo_transacao": [], "ativo_valor_contabil": []}
    for ano in range(INICIO_HISTORICO, hoje.year + 1):
        z = baixar_cvm(URL_ANUAL.format(ano=ano), f"inf_anual_fii_{ano}.zip", meta)
        if z is not None:
            for k in anual:
                anual[k].append(_ler(z, f"inf_anual_fii_{k}", ano))
    anual = {k: _ultima_versao(pd.concat(v, ignore_index=True), linhas_multiplas=k != "complemento") if v else pd.DataFrame()
             for k, v in anual.items()}
    return mensal, tri, anual


# ---------------- B3: arquivo diário de cotações (COTAHIST) ----------------
def _ler_cotahist(conteudo):
    """Linhas de FII (CODBDI 12) do mercado à vista: ticker, ISIN, fechamento e volume do dia."""
    with zipfile.ZipFile(io.BytesIO(conteudo)) as z:
        texto = z.read(z.namelist()[0]).decode("latin1")
    linhas = []
    for l in texto.splitlines():
        if l[:2] != "01" or l[10:12] != "12" or l[24:27] != "010":
            continue
        linhas.append({"ticker": l[12:24].strip(), "isin": l[230:242], "fechamento": int(l[108:121]) / 100,
                       "negocios": int(l[147:152]), "volume": int(l[170:188]) / 100})
    return linhas


def cotahist(meta):
    """Últimos PREGOES_LIQUIDEZ pregões: um arquivo por dia, baixado uma vez e guardado só com os FIIs.
    Dia sem arquivo há mais de 4 dias = sem pregão (feriado), não é pedido de novo."""
    DIR_COTAHIST.mkdir(parents=True, exist_ok=True)
    sem_pregao = set(meta.get("sem_pregao", []))
    hoje = date.today()
    dias, falhas, d = [], [], hoje
    while len(dias) < PREGOES_LIQUIDEZ and (hoje - d).days <= 50:
        if d.weekday() < 5 and d.isoformat() not in sem_pregao:
            arq = DIR_COTAHIST / f"{d.isoformat()}.json"
            if not arq.exists():
                try:
                    r = requests.get(URL_COTAHIST.format(ddmmaaaa=d.strftime("%d%m%Y")), headers=CABECALHO, timeout=60)
                    if r.status_code == 404 or (r.ok and not r.content.startswith(b"PK")):
                        if (hoje - d).days > 4:
                            sem_pregao.add(d.isoformat())
                    else:
                        r.raise_for_status()
                        arq.write_text(json.dumps(_ler_cotahist(r.content)), encoding="utf-8")
                except (requests.RequestException, zipfile.BadZipFile, ValueError) as e:
                    falhas.append(f"COTAHIST {d.isoformat()}: {e!r}"[:200])
            if arq.exists():
                dias.append((d.isoformat(), json.loads(arq.read_text(encoding="utf-8"))))
        d -= timedelta(days=1)
    meta["sem_pregao"] = sorted(x for x in sem_pregao if (hoje - date.fromisoformat(x)).days <= 60)
    for velho in DIR_COTAHIST.glob("*.json"):  # o cache guarda só ~2 meses
        if (hoje - date.fromisoformat(velho.stem)).days > 70:
            velho.unlink()
    return sorted(dias), falhas


def negocios_por_ticker(dias):
    """ticker -> {isin, preco, data_preco, liquidez (volume médio por pregão no período, dias sem negócio contam 0)}."""
    if not dias:
        return {}
    saida = {}
    for data, linhas in dias:
        for x in linhas:
            s = saida.setdefault(x["ticker"], {"isin": x["isin"], "volume": 0.0, "negocios": 0})
            s["volume"] += x["volume"]
            s["negocios"] += x["negocios"]
            s["preco"], s["data_preco"] = x["fechamento"], data  # dias em ordem: fica o último fechamento
    for s in saida.values():
        s["liquidez"] = s.pop("volume") / len(dias)
        s["negocios_dia"] = s["negocios"] / len(dias)
    return saida


# ---------------- Fundos.NET: documentos e fatos relevantes ----------------
def _data_fnet(s):
    """'30/10/2026 17:31' -> '2026-10-30 17:31'; '10/2026' -> '2026-10'."""
    s = (s or "").strip()
    try:
        if len(s) >= 10 and s[2] == "/" and s[5] == "/":
            return f"{s[6:10]}-{s[3:5]}-{s[:2]}{s[10:]}"
        if len(s) == 7 and s[2] == "/":
            return f"{s[3:]}-{s[:2]}"
    except IndexError:
        pass
    return s or None


def documentos_fnet(cnpj):
    """Lista de documentos do fundo no Fundos.NET, com cópia local: a primeira vez traz os DOCS_INICIAIS mais recentes; depois,
    só a primeira página, juntada à cópia pelo id do documento. Falha -> fica a cópia anterior (e o erro volta para o chamador)."""
    DIR_DOCS.mkdir(parents=True, exist_ok=True)
    arq = DIR_DOCS / f"{cnpj.replace('.', '').replace('/', '').replace('-', '')}.json"
    try:
        guardado = json.loads(arq.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        guardado = []
    alvo = DOCS_DIARIOS if guardado else DOCS_INICIAIS
    novos = []
    for inicio in range(0, alvo, 100):
        r = requests.get(URL_FNET.format(inicio=inicio, qtd=min(100, alvo - inicio), cnpj=arq.stem),
                         headers={**CABECALHO, "X-Requested-With": "XMLHttpRequest"}, timeout=60)
        r.raise_for_status()
        pagina = r.json().get("data") or []
        novos += [{"id": x["id"], "data": _data_fnet(x.get("dataEntrega")), "referencia": _data_fnet(x.get("dataReferencia")),
                   "categoria": (x.get("categoriaDocumento") or "").strip(), "tipo": (x.get("tipoDocumento") or "").strip(),
                   "especie": (x.get("especieDocumento") or "").strip(), "assunto": (x.get("assuntos") or "").strip() if isinstance(x.get("assuntos"), str) else "",
                   "status": (x.get("descricaoStatus") or "").strip()} for x in pagina]
        if len(pagina) < 100:
            break
    por_id = {d["id"]: d for d in guardado} | {d["id"]: d for d in novos}
    docs = sorted(por_id.values(), key=lambda d: (d["data"] or "", d["id"]), reverse=True)
    arq.write_text(json.dumps(docs, ensure_ascii=False), encoding="utf-8")
    return docs


def _pagina_fnet(cnpj_dig, inicio, qtd):
    r = requests.get(URL_FNET.format(inicio=inicio, qtd=qtd, cnpj=cnpj_dig), headers={**CABECALHO, "X-Requested-With": "XMLHttpRequest"}, timeout=60)
    r.raise_for_status()
    return [{"id": x["id"], "data": _data_fnet(x.get("dataEntrega")), "referencia": _data_fnet(x.get("dataReferencia")),
             "categoria": (x.get("categoriaDocumento") or "").strip(), "tipo": (x.get("tipoDocumento") or "").strip(),
             "especie": (x.get("especieDocumento") or "").strip(),
             "assunto": (x.get("assuntos") or "").strip() if isinstance(x.get("assuntos"), str) else "",
             "status": (x.get("descricaoStatus") or "").strip()} for x in (r.json().get("data") or [])]


def historico_documentos(universo, documentos, falhas):
    """Carga única dos documentos antigos de cada fundo (até 2016 ou o primeiro documento), de 100 em 100 a partir do fim da cópia local,
    com limite de páginas por execução (o restante fica para as próximas). Marca o CNPJ como completo ao chegar ao fim."""
    try:
        completos = set(json.loads(ARQ_DOCS_HISTORICO.read_text(encoding="utf-8")))
    except (OSError, ValueError):
        completos = set()
    paginas = 0
    for cnpj, _ in universo:
        dig = "".join(ch for ch in cnpj if ch.isdigit())
        if dig in completos or paginas >= MAX_PAGINAS_HISTORICO:
            continue
        docs = documentos.get(cnpj) or []
        inicio = max(len(docs) - DOCS_DIARIOS, 0)  # sobreposição: documentos novos empurram a lista
        try:
            while paginas < MAX_PAGINAS_HISTORICO:
                pagina = _pagina_fnet(dig, inicio, 100)
                paginas += 1
                docs = docs + pagina
                inicio += 100
                if len(pagina) < 100 or min((d["data"] or "9999") for d in pagina) < f"{INICIO_HISTORICO}-01-01":
                    completos.add(dig)
                    break
        except Exception as e:  # noqa: BLE001
            falhas.append(sem_segredos(f"Fundos.NET (histórico) {cnpj}: {e!r}")[:200])
        por_id = {d["id"]: d for d in docs}
        documentos[cnpj] = sorted(por_id.values(), key=lambda d: (d["data"] or "", d["id"]), reverse=True)
        (DIR_DOCS / f"{dig}.json").write_text(json.dumps(documentos[cnpj], ensure_ascii=False), encoding="utf-8")
    ARQ_DOCS_HISTORICO.write_text(json.dumps(sorted(completos)), encoding="utf-8")
    faltam = sum(1 for c, _ in universo if "".join(ch for ch in c if ch.isdigit()) not in completos)
    print(f"Fundos.NET, documentos antigos: {paginas} página(s) nesta execução; {faltam} fundo(s) ainda sem o histórico completo")


def _documentos_com_cache(cnpj):
    try:
        return documentos_fnet(cnpj), None
    except Exception as e:  # noqa: BLE001
        arq = DIR_DOCS / f"{cnpj.replace('.', '').replace('/', '').replace('-', '')}.json"
        try:
            docs = json.loads(arq.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            docs = []
        return docs, f"Fundos.NET {cnpj}: {e!r}"[:200]


# ---------------- Fundos.NET: rendimentos oficiais (avisos estruturados) ----------------
def _aviso_rendimento(d):
    return d["categoria"].startswith("Aviso aos Cotistas - Estruturado") and "Rendimento" in d["tipo"] and d["status"].startswith("Ativo")


def ler_aviso(id_doc):
    """XML do aviso estruturado 'Rendimentos e Amortizações': lista de {ticker, tipo, data_com, valor, pagamento, referencia}.
    Cada aviso é baixado uma vez só (documento entregue não muda; correção vem em documento novo)."""
    import xml.etree.ElementTree as ET
    DIR_AVISOS.mkdir(parents=True, exist_ok=True)
    arq = DIR_AVISOS / f"{id_doc}.json"
    if arq.exists():
        return json.loads(arq.read_text(encoding="utf-8"))
    r = requests.get(URL_XML_FNET.format(id=id_doc), headers=CABECALHO, timeout=60)
    r.raise_for_status()
    raiz = ET.fromstring(r.content)
    saida = []
    for prov in raiz.iter("Provento"):
        ticker = (prov.findtext("CodNegociacao") or "").strip().upper()
        for no in prov:
            if no.tag not in ("Rendimento", "Amortizacao"):
                continue
            valor = (no.findtext("ValorProvento") or "").strip().replace(",", ".")
            try:
                valor = float(valor)
            except ValueError:
                continue
            saida.append({"ticker": ticker, "tipo": "rendimento" if no.tag == "Rendimento" else "amortizacao",
                          "data_com": (no.findtext("DataBase") or "").strip()[:10] or None, "valor": valor,
                          "pagamento": (no.findtext("DataPagamento") or "").strip()[:10] or None,
                          "referencia": (no.findtext("PeriodoReferencia") or "").strip() or None})
    arq.write_text(json.dumps(saida, ensure_ascii=False), encoding="utf-8")
    return saida


def rendimentos_oficiais(universo, documentos, falhas):
    """ticker -> {"rendimentos": [[data-com, R$/cota, pagamento, id do aviso]], "amortizacoes": [...], "desde": data do aviso mais
    antigo lido}. Só avisos ativos (o reenviado substitui o anterior, que fica inativo)."""
    corte = INICIO_AVISOS
    pendentes = []
    for cnpj, ticker in universo:
        for d in documentos.get(cnpj) or []:
            if _aviso_rendimento(d) and (d["data"] or "") >= corte and not (DIR_AVISOS / f"{d['id']}.json").exists():
                pendentes.append(d)
    pendentes.sort(key=lambda d: d["data"] or "", reverse=True)  # os mais recentes primeiro; o histórico chega em algumas execuções
    if len(pendentes) > MAX_AVISOS_EXECUCAO:
        print(f"Avisos de rendimentos: {len(pendentes)} a ler; {MAX_AVISOS_EXECUCAO} nesta execução, o resto nas próximas")
    erros = 0
    for d in pendentes[:MAX_AVISOS_EXECUCAO]:
        try:
            ler_aviso(d["id"])
        except Exception as e:  # noqa: BLE001
            erros += 1
            if erros <= 3:
                falhas.append(sem_segredos(f"aviso de rendimentos {d['id']}: {e!r}")[:200])
    saida = {}
    for cnpj, ticker in universo:
        avisos = [d for d in documentos.get(cnpj) or [] if _aviso_rendimento(d) and (d["data"] or "") >= corte
                  and (DIR_AVISOS / f"{d['id']}.json").exists()]
        rend, amort = {}, {}
        for d in sorted(avisos, key=lambda d: d["data"] or ""):  # o aviso mais novo para a mesma data-com prevalece
            for x in json.loads((DIR_AVISOS / f"{d['id']}.json").read_text(encoding="utf-8")):
                if x["ticker"] != ticker or not x["data_com"]:
                    continue
                (rend if x["tipo"] == "rendimento" else amort)[x["data_com"]] = [x["data_com"], x["valor"], x["pagamento"], d["id"]]
        if rend or amort:
            saida[ticker] = {"rendimentos": [rend[k] for k in sorted(rend)], "amortizacoes": [amort[k] for k in sorted(amort)],
                             "desde": min(d["data"][:10] for d in avisos)}
    return saida


# ---------------- Yahoo (não oficial): cotação semanal e rendimentos ----------------
def yahoo(ticker):
    """(cotacao semanal {datas, fechamento}, rendimentos [[data ex, R$/cota], ...]). Usa o cache incremental das ações."""
    from pipeline.mercado import DIR_YAHOO, historico_yahoo
    _, cotacao = historico_yahoo(ticker)
    try:
        guardado = json.loads((DIR_YAHOO / f"{ticker}.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        guardado = {}
    return cotacao or guardado.get("cotacao") or {}, guardado.get("proventos") or []


# ---------------- montagem ----------------
def _num(s):
    return pd.to_numeric(s, errors="coerce")


def _r(v, casas=4):
    return None if v is None or pd.isna(v) else round(float(v), casas)


def _lista(serie, casas=4):
    return [_r(v, casas) for v in serie]


def _texto(v):
    return None if v is None or (isinstance(v, float) and pd.isna(v)) or str(v).strip() in ("", "-", "nan") else str(v).strip()


ATIVO_ITENS = [("Imóveis prontos para renda", ["Imoveis_Renda_Acabados"]), ("Imóveis em construção para renda", ["Imoveis_Renda_Construcao"]),
               ("Imóveis para venda", ["Imoveis_Venda_Acabados", "Imoveis_Venda_Construcao"]), ("Terrenos", ["Terrenos"]),
               ("Outros direitos reais", ["Outros_Direitos_Reais"]),
               ("Participação em sociedades (SPEs)", ["Acoes_Sociedades_Atividades_FII", "Cotas_Sociedades_Atividades_FII"]),
               ("Cotas de outros FIIs", ["FII"]), ("CRI / CRA", ["CRI", "CRI_CRA"]), ("LCI / LCA", ["LCI", "LCI_LCA"]),
               ("Caixa e renda fixa", ["Total_Necessidades_Liquidez"]),
               ("Aluguéis e vendas a receber", ["Contas_Receber_Aluguel", "Contas_Receber_Venda_Imoveis", "Outros_Valores_Receber"])]
PASSIVO_ITENS = [("Obrigações por aquisição de imóveis", ["Obrigacoes_Aquisicao_Imoveis"]),
                 ("Obrigações de securitização de recebíveis", ["Obrigacoes_Securitizacao_Recebiveis"]),
                 ("Rendimentos a distribuir", ["Rendimentos_Distribuir"]),
                 ("Adiantamentos (aluguéis e vendas)", ["Adiantamento_Alugueis", "Adiantamento_Venda_Imoveis"]),
                 ("Taxas a pagar (administração e performance)", ["Taxa_Administracao_Pagar", "Taxa_Performance_Pagar"]),
                 ("Provisões para contingências", ["Provisoes_Contigencias"]), ("Derivativos", ["Instrumentos_Financeiros_Derivativos"]),
                 ("Outros valores a pagar", ["Outros_Valores_Pagar"])]


def composicao(linha):
    v = lambda cols: float(sum(_num(pd.Series([linha.get(c)])).fillna(0).iloc[0] for c in cols))  # noqa: E731
    return {"data": linha["Data_Referencia"], "ativo": [[n, v(c)] for n, c in ATIVO_ITENS],
            "passivo": [[n, v(c)] for n, c in PASSIVO_ITENS], "total_passivo": v(["Total_Passivo"])}


def trimestral_imoveis(im):
    """Por data do informe trimestral: nº de imóveis prontos para renda, área, vacância física e inadimplência ponderada."""
    saida = []
    for data, x in im.groupby("Data_Referencia"):
        area = x["Area"].where(x["Area"] > 0)
        rec = x["Percentual_Receitas_FII"].where(x["Percentual_Receitas_FII"] > 0)
        vac = (area * x["Percentual_Vacancia"]).sum() / area.sum() * 100 if area.sum() > 0 else None
        ina = (rec * x["Percentual_Inadimplencia"]).sum() / rec.sum() * 100 if rec.sum() > 0 else None
        saida.append({"data": data, "imoveis": int(len(x)), "area": _r(area.sum(), 0), "vacancia_fisica": _r(vac, 2),
                      "inadimplencia": _r(ina, 2)})
    return saida


def _mediana(v):
    v = [x for x in v if x is not None]
    return round(statistics.median(v), 4) if v else None


def _media(v):
    v = [x for x in v if x is not None]
    return round(sum(v) / len(v), 4) if v else None


def ntnb_5_anos():
    """Taxa real do Tesouro IPCA+ (NTN-B) mais perto de 5 anos, da curva oficial do Tesouro já usada em Juros."""
    arq = DIR_DADOS_SITE / "tesouro.json"
    if not arq.exists():
        return None
    t = json.loads(arq.read_text(encoding="utf-8"))
    curva = (t.get("curvas") or {}).get("hoje") or {}
    pontos = [p for p in curva.get("ipca") or [] if p.get("taxa") is not None]
    if not pontos:
        return None
    p = min(pontos, key=lambda p: abs(p["anos"] - 5))
    return {"taxa": p["taxa"], "vencimento": p["vencimento"], "titulo": p.get("titulo"), "data": curva.get("data")}


def ntnb_mais_longa():
    """NTN-B sem cupom (Tesouro IPCA+, NTN-B Principal) de vencimento mais longo na curva oficial do Tesouro (Valuation dos FIIs)."""
    arq = DIR_DADOS_SITE / "tesouro.json"
    if not arq.exists():
        return None
    t = json.loads(arq.read_text(encoding="utf-8"))
    curva = (t.get("curvas") or {}).get("hoje") or {}
    pontos = [p for p in curva.get("ipca") or [] if p.get("taxa") is not None and "semestrais" not in (p.get("titulo") or "").lower()]
    if not pontos:
        return None
    p = max(pontos, key=lambda p: p["anos"])
    return {"taxa": p["taxa"], "vencimento": p["vencimento"], "titulo": p.get("titulo"), "data": curva.get("data")}


# ---------------- setor de análise, renda, contratos e preço implícito ----------------
def carregar_setores():
    try:
        return json.loads(ARQ_SETORES.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def setor_de(ticker, segmento, cfg):
    """Setor de análise: atribuição feita na análise (secoes/fiis/setores.json) ou o segmento da CVM pela tabela de correspondência."""
    if ticker in (cfg.get("atribuicoes") or {}):
        return cfg["atribuicoes"][ticker], "análise"
    return (cfg.get("segmento_cvm") or {}).get(segmento or "", segmento or "Não informado"), "CVM"


def renda_trimestral(res):
    """Por trimestre (informe trimestral à CVM): receita de aluguel (contábil e pelo caixa), resultado do trimestre pelo caixa e
    rendimentos declarados no trimestre. A CVM traz os rendimentos declarados acumulados no semestre: quando o resultado acumulado
    é maior que o do trimestre (2º trimestre do semestre), o declarado no trimestre é o acumulado menos o do trimestre anterior."""
    if res is None or res.empty:
        return []
    saida, decl_ant = [], None
    for _, r in res.sort_values("Data_Referencia").iterrows():
        v = lambda k: _num(pd.Series([r.get(k)])).iloc[0]  # noqa: E731
        tri_res, acum, decl = v("Resultado_Trimestral_Liquido_Financeiro"), v("Resultado_Financeiro_Liquido_Acumulado"), v("Rendimentos_Declarados")
        segundo = bool(pd.notna(acum) and pd.notna(tri_res) and abs(acum - tri_res) > max(abs(tri_res) * 0.01, 1))
        decl_tri = decl - decl_ant if segundo and pd.notna(decl) and decl_ant is not None and pd.notna(decl_ant) else (None if segundo else decl)
        decl_ant = None if segundo else decl
        payout = v("Percentual_Resultado_Financeiro_Liquido_Declarado")
        saida.append({"data": r["Data_Referencia"], "receita_aluguel": _r(v("Receita_Aluguel_Investimento_Contabil"), 0),
                      "receita_aluguel_caixa": _r(v("Receita_Aluguel_Investimento_Financeiro"), 0),
                      "resultado": _r(tri_res, 0), "distribuido": _r(decl_tri, 0),
                      "despesas": _r(-v("Total_Receitas_Despesas_Contabil"), 0) if pd.notna(v("Total_Receitas_Despesas_Contabil")) else None,
                      "reavaliacao": _r(v("Ajuste_Justo_Investimento_Contabil"), 0),
                      "payout_semestre": _r(payout * 100, 1) if segundo and pd.notna(payout) else None,
                      **resultado_por_origem(v, tri_res)})
    return saida


def resultado_por_origem(v, total):
    """Resultado do trimestre pelo caixa separado por origem (grupos do informe trimestral) e o resultado recorrente (cálculo do site):
    total − venda de imóveis (receita − custo, inclusive imóveis em estoque) − venda de títulos e cotas − ajustes a valor justo.
    `outros_resultado` fecha a conta com o total informado (derivativos e o que não couber nos grupos)."""
    if total is None or pd.isna(total):
        return {}
    z = lambda k: float(v(k)) if pd.notna(v(k)) else 0.0  # noqa: E731
    aluguel = z("Receita_Aluguel_Investimento_Financeiro")
    venda_inv = z("Receita_Venda_Investimento_Financeiro") + z("Custo_Investimento_Financeiro")
    ajuste = z("Ajuste_Justo_Investimento_Financeiro") + z("Ajuste_Justo_TVM_Financeiro") + z("Ajuste_Justo_Aplicacao_Financeiro")
    partes = {
        "venda_imoveis": venda_inv + z("Resultado_Liquido_Estoque_Financeiro"),
        "outras_imoveis": z("Resultado_Liquido_Renda_Investimento_Financeiro") - aluguel - venda_inv - z("Ajuste_Justo_Investimento_Financeiro"),
        "venda_tvm": z("Resultado_Venda_TVM_Financeiro"),
        "tvm_outros": z("Resultado_Liquido_TVM_Financeiro") - z("Resultado_Venda_TVM_Financeiro") - z("Ajuste_Justo_TVM_Financeiro"),
        "liquidez": z("Resultado_Liquido_Recurso_Liquidez_Financeiro") - z("Ajuste_Justo_Aplicacao_Financeiro"),
        "ajuste_valor": ajuste,
        "despesas_caixa": z("Total_Receitas_Despesas_Financeiro"),
    }
    partes["outros_resultado"] = total - aluguel - sum(partes.values())
    partes["recorrente"] = total - partes["venda_imoveis"] - partes["venda_tvm"] - ajuste
    return {k: _r(x, 0) for k, x in partes.items()}


def _faixa(col):
    k = col.split("_Faixa_")[-1]
    if k == "Ate_3Meses":
        return "até 3 meses"
    if k == "Acima_36Meses":
        return "acima de 36 meses"
    if k == "Indeterminado":
        return "prazo indeterminado"
    a, b = k.replace("Meses", "").split("a")
    return f"{a} a {b} meses"


def contratos(cpl):
    """Último informe trimestral: % da receita por prazo até o vencimento dos contratos e por indexador, e a descrição dos contratos."""
    if cpl is None or cpl.empty:
        return None
    r = cpl.sort_values("Data_Referencia").iloc[-1]
    pc = lambda c: _r(_num(pd.Series([r.get(c)])).iloc[0] * 100, 2)  # noqa: E731
    venc = [[_faixa(c), pc(c)] for c in cpl.columns if c.startswith("Percentual_Vencimento_Receita_FII_Faixa_")]
    idx = [[c.split("_")[-1].replace("IGPM", "IGP-M"), pc(c)] for c in cpl.columns if c.startswith("Percentual_Indexador_Receita_FII_")]
    if not any(v for _, v in venc):
        venc = []
    return {"data": r["Data_Referencia"], "vencimentos": venc, "indexadores": [x for x in idx if x[1]],
            "descricao": _texto(r.get("Caracteristicas_Contratuais"))}


NAO_IMOBILIARIOS = ("Cotas de outros FIIs", "CRI / CRA", "LCI / LCA", "Caixa e renda fixa", "Aluguéis e vendas a receber")
OUTROS_IMOVEIS = ("Imóveis em construção para renda", "Imóveis para venda", "Terrenos", "Outros direitos reais")
MIN_PRONTOS_CAP = 0.75      # cap rate só faz sentido com ao menos 75% dos imóveis prontos para renda (fora SPEs e obras)
CAP_FAIXA = (3, 25)         # cap rate implícito plausível (%); fora disso o número leva aviso
M2_FAIXA = (200, 30000)     # preço implícito por m² plausível (R$)


def _ativo_divida(comp):
    """Ativo total (soma dos itens do ativo) e dívida (obrigações por aquisição de imóveis + securitização de recebíveis)."""
    divida = sum(v for k, v in comp["passivo"] if k in ("Obrigações por aquisição de imóveis", "Obrigações de securitização de recebíveis"))
    return sum(dict(comp["ativo"]).values()), divida


def precificacao(comp, preco, cotas, renda, area):
    """Quanto o preço da cota paga pelos imóveis prontos para renda (cálculo do site, aproximado):
    valor de mercado + passivo − ativos que não são imóveis (caixa, títulos, cotas de FII, recebíveis) − participação em SPEs −
    outros imóveis (em construção, para venda, terrenos), pelo valor contábil. Cap rate = receita de aluguel contábil do último
    trimestre × 4 ÷ esse valor (implícito) ou ÷ o valor dos imóveis prontos no informe mensal (laudo). A receita das SPEs não
    aparece como aluguel, por isso as SPEs saem da conta."""
    if not (preco and cotas and comp):
        return None
    a = dict(comp["ativo"])
    vm = preco * cotas
    nao_imob = sum(a.get(k, 0) for k in NAO_IMOBILIARIOS)
    spe = a.get("Participação em sociedades (SPEs)", 0)
    outros = sum(a.get(k, 0) for k in OUTROS_IMOVEIS)
    laudo = a.get("Imóveis prontos para renda", 0)
    passivo = comp["total_passivo"] or 0
    implicito = vm + passivo - nao_imob - spe - outros
    ult = renda[-1] if renda else {}
    receita_anual = ult["receita_aluguel"] * 4 if ult.get("receita_aluguel") else None
    ativo_total, divida = _ativo_divida(comp)
    ok = implicito > 0 and laudo > 0
    cap_i = receita_anual / implicito * 100 if ok and receita_anual else None
    m2_i = implicito / area if ok and area else None
    # verificação: o número fica na página do fundo com o aviso, mas sai das medianas e do planilhão
    alertas = []
    total_imoveis = laudo + spe + outros
    if total_imoveis and laudo / total_imoveis < MIN_PRONTOS_CAP:
        alertas.append(f"Só {laudo / total_imoveis * 100:.0f}% dos imóveis estão prontos para renda (o resto está em obra, à venda, em terrenos "
                       "ou em SPEs): o valor que sobra para os imóveis prontos fica pequeno e o cap rate perde sentido.")
    if receita_anual is None or receita_anual <= 0:
        alertas.append("Receita de aluguel do trimestre zerada ou negativa no informe trimestral (estorno, renegociação ou fundo sem renda).")
    elif cap_i is not None and not (CAP_FAIXA[0] <= cap_i <= CAP_FAIXA[1]):
        alertas.append(f"Cap rate implícito de {cap_i:.1f}% fora da faixa de {CAP_FAIXA[0]}% a {CAP_FAIXA[1]}%: receita do trimestre fora do comum "
                       "ou composição do ativo que o cálculo não capta.")
    alerta_m2 = m2_i is not None and not (M2_FAIXA[0] <= m2_i <= M2_FAIXA[1])
    if alerta_m2:
        alertas.append(f"Preço implícito de R$ {m2_i:,.0f} por m² fora da faixa de R$ {M2_FAIXA[0]} a R$ {M2_FAIXA[1]:,}: a área informada à CVM "
                       "pode estar em outra unidade ou incompleta.".replace(",", "."))
    cap_ok = not [a for a in alertas if not a.startswith("Preço implícito")]
    return {"alertas": alertas, "cap_valido": cap_ok, "m2_valido": cap_ok and not alerta_m2,"data_composicao": comp["data"], "data_receita": ult.get("data"), "valor_mercado": _r(vm, 0), "passivo": _r(passivo, 0),
            "nao_imobiliarios": _r(nao_imob, 0), "spe": _r(spe, 0), "outros_imoveis": _r(outros, 0),
            "imoveis_implicito": _r(implicito, 0), "imoveis_laudo": _r(laudo, 0), "receita_anual": _r(receita_anual, 0),
            "cap_implicito": _r(cap_i, 2),
            "cap_laudo": _r(receita_anual / laudo * 100, 2) if ok and receita_anual else None,
            "m2_implicito": _r(m2_i, 0), "m2_laudo": _r(laudo / area, 0) if ok and area else None,
            "passivo_ativo": _r(passivo / ativo_total * 100, 2) if ativo_total else None,
            "divida_ativo": _r(divida / ativo_total * 100, 2) if ativo_total else None, "divida": _r(divida, 0)}


VENC_12M = ("Ate_3Meses", "3a6Meses", "6a9Meses", "9a12Meses")  # faixas de vencimento dos contratos até 12 meses
CAMPOS_TRI = ("pvp", "dy12", "spread", "cap_implicito", "cobertura", "cobertura_recorrente", "vencendo_12m", "divida_ativo", "passivo_ativo",
              "vacancia")
FIM_TRIMESTRE = {"03": "31", "06": "30", "09": "30", "12": "31"}
MIN_FUNDOS_MEDIANA = 3      # mediana do setor num trimestre só com ao menos 3 fundos com o número


def _janela_completa(janela, ano, mes, lacuna_max):
    """Rendimentos dos 12 meses sem lacuna maior que a habitual do fundo (lacuna_max meses): a série antiga da Yahoo tem meses
    faltando em vários fundos, e sem esta checagem o DY do trimestre sairia baixo ou zero."""
    if not janela:
        return False
    n = lambda d: int(d[:4]) * 12 + int(d[5:7])  # noqa: E731
    fim = ano * 12 + mes
    meses = sorted({n(r[0]) for r in janela})
    pontos = [fim - 12] + meses + [fim + 1]
    return all(b - a <= lacuna_max for a, b in zip(pontos, pontos[1:]))


def _lacuna_habitual(rend):
    """Intervalo habitual entre pagamentos (mediana, em meses): fundo mensal aceita até 2 meses sem data-com; semestral, até 6."""
    meses = sorted({int(r[0][:4]) * 12 + int(r[0][5:7]) for r in rend})
    gaps = [b - a for a, b in zip(meses, meses[1:])]
    return 2 if gaps and statistics.median(gaps) < 3 else 6


def indicadores_trimestrais(renda, tri, ap, mensal, cpl, cotacao, rendimentos, ntnb5):
    """Indicadores no fim de cada trimestre, para a faixa de 5 anos, a tendência e as medianas do setor no tempo (Resumo do fundo).
    Mesmas fórmulas dos números de hoje: P/VP e DY 12m com a cotação da última semana do trimestre (série semanal da Yahoo, não
    oficial: o arquivo da B3 só é guardado para o último mês), spread = DY 12m − NTN-B ~5 anos do fim do mês, cap rate implícito
    e dívida ÷ ativo pela mesma conta de precificacao com o informe mensal do fim do trimestre, cobertura = resultado ÷ rendimentos
    declarados nos 4 trimestres (informe trimestral), receita vencendo em 12 meses = soma das faixas até 12 meses do informe trimestral."""
    tri_por = {x["data"]: x for x in tri}
    renda_por = {x["data"]: x for x in renda}
    datas = sorted(d for d in set(tri_por) | set(renda_por) if d[5:7] in ("03", "06", "09", "12"))
    if not datas:
        return None
    ap_mes = {r["Data_Referencia"][:7]: r for _, r in ap.sort_values("Data_Referencia").iterrows()} if ap is not None and not ap.empty else {}
    idx_mes = {d[:7]: i for i, d in enumerate(mensal["datas"])}
    cpl_por = {r["Data_Referencia"]: r for _, r in cpl.iterrows()} if cpl is not None and not cpl.empty else {}
    ntnb_mes = dict(ntnb5 or [])
    semanas = list(zip(cotacao.get("datas") or [], cotacao.get("fechamento") or []))
    rend = sorted(rendimentos or [])
    lacuna = _lacuna_habitual(rend)
    renda_ord = [renda_por[d] for d in sorted(renda_por)]
    out = {k: [] for k in ("datas",) + CAMPOS_TRI}
    for q in datas:
        y, m = int(q[:4]), q[5:7]
        i = idx_mes.get(q[:7])
        vp = mensal["vp_cota"][i] if i is not None else None
        cotas = mensal["cotas"][i] if i is not None else None
        inicio_sem = (date.fromisoformat(q) - timedelta(days=14)).isoformat()
        precos = [p for d, p in semanas if inicio_sem < d <= q and p]
        preco = precos[-1] if precos else None
        corte = f"{y - 1}-{m}-99"
        janela = [r for r in rend if corte < r[0] <= q]
        r12 = sum(r[1] for r in janela) if _janela_completa(janela, y, int(m), lacuna) else None
        dy = r12 / preco * 100 if r12 is not None and preco else None
        ntnb = ntnb_mes.get(q[:7])
        linha = ap_mes.get(q[:7])
        comp = composicao(linha) if linha is not None else None
        rq = renda_por.get(q)
        pi = precificacao(comp, preco, cotas, [rq], (tri_por.get(q) or {}).get("area")) if comp and rq else None
        if comp:
            at, dv = _ativo_divida(comp)
            pa, da = (comp["total_passivo"] or 0) / at * 100 if at else None, dv / at * 100 if at else None
        else:
            pa = da = None
        ult4 = [x for x in renda_ord if x["data"] <= q][-4:]
        cob = None
        if len(ult4) == 4 and all(x["resultado"] is not None and x["distribuido"] is not None for x in ult4):
            dist = sum(x["distribuido"] for x in ult4)
            cob = sum(x["resultado"] for x in ult4) / dist if dist > 0 else None
        cob_rec = None  # resultado recorrente ÷ rendimentos declarados nos 4 trimestres
        if len(ult4) == 4 and all(x.get("recorrente") is not None and x["distribuido"] is not None for x in ult4):
            dist = sum(x["distribuido"] for x in ult4)
            cob_rec = sum(x["recorrente"] for x in ult4) / dist if dist > 0 else None
        venc = None
        r = cpl_por.get(q)
        if r is not None:
            vals = [_num(pd.Series([r.get(f"Percentual_Vencimento_Receita_FII_Faixa_{k}")])).iloc[0] for k in VENC_12M]
            todas = [c for c in cpl.columns if c.startswith("Percentual_Vencimento_Receita_FII_Faixa_")]
            tem = any(pd.notna(_num(pd.Series([r.get(c)])).iloc[0]) and _num(pd.Series([r.get(c)])).iloc[0] > 0 for c in todas)
            venc = sum(v for v in vals if pd.notna(v)) * 100 if tem else None
        valores = {"pvp": preco / vp if preco and vp else None, "dy12": dy, "spread": dy - ntnb if dy is not None and ntnb is not None else None,
                   "cap_implicito": pi["cap_implicito"] if pi and pi["cap_valido"] else None, "cobertura": cob, "cobertura_recorrente": cob_rec,
                   "vencendo_12m": venc,
                   "divida_ativo": da, "passivo_ativo": pa, "vacancia": (tri_por.get(q) or {}).get("vacancia_fisica")}
        fim = f"{q[:8]}{FIM_TRIMESTRE[m]}"  # alguns informes trazem 30/03 em vez de 31/03: a data do trimestre fica padronizada
        if out["datas"] and out["datas"][-1] == fim:
            for k in ("datas",) + CAMPOS_TRI:
                out[k].pop()
        out["datas"].append(fim)
        for k in CAMPOS_TRI:
            out[k].append(_r(valores[k], 4 if k in ("pvp", "cobertura", "cobertura_recorrente") else 2))
    return out


def medianas_trimestrais(series):
    """Mediana do setor em cada trimestre, só com ao menos MIN_FUNDOS_MEDIANA fundos com o número."""
    datas = sorted({d for s in series for d in s["datas"]})
    out = {"datas": datas}
    for k in CAMPOS_TRI:
        por = {}
        for s in series:
            for d, v in zip(s["datas"], s[k]):
                if v is not None:
                    por.setdefault(d, []).append(v)
        out[k] = [_mediana(por[d]) if len(por.get(d, [])) >= MIN_FUNDOS_MEDIANA else None for d in datas]
    return out


# ---------------- demonstrativos: informe trimestral estruturado (resultado) e informe mensal (balanço) ----------------
CHAVES_DRE = ("Receita_Aluguel_Investimento", "Despesa_Manutencao_Investimento", "Receita_Venda_Investimento", "Custo_Investimento",
              "Ajuste_Justo_Investimento", "Outras_Receitas_Despesas_Investimento", "Resultado_Liquido_Renda",
              "Receita_Venda_Estoque", "Custo_Estoque", "Ajuste_Realizacao_Estoque", "Outras_Receitas_Despesas_Estoque", "Resultado_Liquido_Estoque",
              "Receita_Juros_TVM", "Ajuste_Justo_TVM", "Resultado_Venda_TVM", "Outras_Receitas_Despesas_TVM", "Resultado_Liquido_TVM",
              "Resultado_Liquido_Total", "Receita_Juros_Aplicacao", "Ajuste_Justo_Aplicacao", "Resultado_Venda_Aplicacao",
              "Outras_Receitas_Despesas_Aplicacao", "Resultado_Liquido_Recurso_Liquidez", "Resultado_Liquido_Derivativos",
              "Taxa_Administracao", "Taxa_Desempenho", "Despesa_Consultoria_Especializada", "Despesa_Empresa_Especializada",
              "Despesa_Formador_Mercado", "Despesa_Custodia", "Despesa_Auditoria_Independente", "Despesa_Representantes_Cotistas",
              "Taxa_Imposto_Contribuicao", "Despesa_Comissoes_Emolumentos", "Despesa_Honorarios_Defesas", "Despesa_Contratos_Seguros",
              "Despesa_Avaliacoes", "Taxa_Ingresso_Saida_Cotista", "Despesa_Registro_Cartorio", "Outras_Receitas_Depesas",
              "Total_Receitas_Despesas", "Resultado_Trimestral_Liquido")


def _coluna_dre(chave, base):
    """Nome da coluna no informe trimestral (o grupo de imóveis muda de nome entre competência e caixa)."""
    if chave == "Resultado_Liquido_Renda":
        return "Resultado_Liquido_Renda_Contabil" if base == "Contabil" else "Resultado_Liquido_Renda_Investimento_Financeiro"
    return f"{chave}_{base}"


def demonstrativo_trimestral(res, ap, mensal, renda):
    """Resultado de cada trimestre pelo regime de competência e pelo caixa, linha a linha como no informe trimestral à CVM, e balanço
    resumido no fim de cada trimestre (informe mensal: ativo e passivo por grupo, patrimônio líquido). Números como a administradora
    informou; só as linhas com algum valor no fundo."""
    if res is None or res.empty:
        return None
    res = res.sort_values("Data_Referencia")
    datas = res["Data_Referencia"].tolist()
    saida = {"datas": datas, "competencia": {}, "caixa": {}}
    for base, nome in (("Contabil", "competencia"), ("Financeiro", "caixa")):
        for k in CHAVES_DRE:
            c = _coluna_dre(k, base)
            if c not in res.columns:
                continue
            v = _lista(_num(res[c]), 0)
            if any(x for x in v):
                saida[nome][k] = v
    por = {x["data"]: x for x in renda}
    saida["rendimentos_declarados"] = [(por.get(d) or {}).get("distribuido") for d in datas]
    # balanço no fim de cada trimestre
    if ap is not None and not ap.empty:
        ap_mes = {r["Data_Referencia"][:7]: r for _, r in ap.sort_values("Data_Referencia").iterrows()}
        idx = {d[:7]: i for i, d in enumerate(mensal["datas"])}
        comps = [(d, composicao(ap_mes[d[:7]])) for d in datas if d[:7] in ap_mes]
        bal = {"datas": [d for d, _ in comps], "total_passivo": [_r(c["total_passivo"], 0) for _, c in comps],
               "pl": [mensal["pl"][idx[d[:7]]] if d[:7] in idx else None for d, _ in comps]}
        for grupo in ("ativo", "passivo"):
            nomes = [k for k, _ in comps[0][1][grupo]] if comps else []
            col = {k: [_r(dict(c[grupo]).get(k), 0) for _, c in comps] for k in nomes}
            bal[grupo] = {k: v for k, v in col.items() if any(v)}
        saida["balanco"] = bal
    return saida


# ---------------- histórico: acontecimentos do fundo mês a mês ----------------
def _sem_acento(t):
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFKD", str(t or "")) if not unicodedata.combining(c)).lower()


def _norm(t):
    return " ".join("".join(c if c.isalnum() else " " for c in _sem_acento(t)).split())


PALAVRAS_GENERICAS = {"aquisicao", "alienacao", "venda", "hglg", "fracao", "galpao", "galpoes", "imovel", "imoveis", "condominio", "logistico",
                      "logistica", "centro", "distribuicao", "parte", "parcela", "de", "do", "da", "dos", "das", "e"}


def _chave_imovel(nome):
    """Palavras que identificam o imóvel (sem prefixos e termos genéricos); a numeração conta ("06" = "G06" = "6"), para não ligar
    galpões diferentes do mesmo condomínio."""
    import re
    chave = set()
    for t in _norm(nome).split():
        m = re.fullmatch(r"g?0*(\d+)", t)
        if m:
            chave.add("#" + m.group(1))
        elif len(t) >= 3 and t not in PALAVRAS_GENERICAS:
            chave.add(t)
    return chave


def _mesmo_imovel(a, b):
    """Mesmo imóvel com nomes diferentes: mesmas palavras (uma contida na outra ou metade em comum) ou o mesmo nome sem espaços."""
    k, o = _chave_imovel(a), _chave_imovel(b)
    if not k or not o:
        return False
    if "".join(sorted(t for t in k if not t.startswith("#"))) and "".join(t for t in _norm(a).split() if t not in PALAVRAS_GENERICAS) ==             "".join(t for t in _norm(b).split() if t not in PALAVRAS_GENERICAS):
        return True
    num_k, num_o = {t for t in k if t.startswith("#")}, {t for t in o if t.startswith("#")}
    if num_k and num_o and num_k != num_o:
        return False
    return k <= o or o <= k or len(k & o) / len(k | o) >= 0.5


def _achar_aquisicao(nome, aquisicoes):
    return next((v for v in aquisicoes.values() if _mesmo_imovel(nome, v[1])), None)


def _mi(v):
    v = _num(pd.Series([v])).iloc[0]
    return None if pd.isna(v) else f"R$ {v / 1e6:,.1f} mi".replace(",", "X").replace(".", ",").replace("X", ".")


def _pct(v, casas=1):
    v = _num(pd.Series([v])).iloc[0]
    return None if pd.isna(v) else f"{v * 100:.{casas}f}%".replace(".", ",")


def _m2(v):
    v = _num(pd.Series([v])).iloc[0]
    return None if pd.isna(v) or v <= 0 else f"{v:,.0f} m²".replace(",", ".")


def _tri_rot(data):
    return f"{(int(data[5:7]) - 1) // 3 + 1}T{data[2:4]}"


def _ev(mes, grupo, tipo, titulo, detalhe="", fonte="", data=None, doc=None, ref=None):
    return {"mes": mes, "data": data, "grupo": grupo, "tipo": tipo, "titulo": titulo, "detalhe": detalhe, "fonte": fonte, "doc": doc, "ref": ref}


DOC_EVENTOS = [  # (regex sobre "categoria tipo", grupo, tipo do acontecimento)
    (r"^fato relevante", "Comunicação", "Fato relevante"),
    (r"^comunicado", "Comunicação", "Comunicado ao mercado"),
    (r"^assembleia.*\bago\b", "Gestão e governança", "Assembleia ordinária (AGO)"),
    (r"^assembleia", "Gestão e governança", "Assembleia extraordinária (AGE)"),
    (r"^regulamento|altera[cç][aã]o do regulamento", "Gestão e governança", "Alteração do regulamento"),
    (r"emiss[aã]o de cotas", "Cotas", "Aprovação de emissão de cotas"),
    (r"an[uú]ncio de in[ií]cio", "Cotas", "Início de oferta de cotas"),
    (r"an[uú]ncio de encerramento", "Cotas", "Encerramento de oferta de cotas"),
]


def historico_fundo(cnpj, fundo, h, comp):
    """Acontecimentos do fundo desde 2016, cada um no mês em que aconteceu ("mes"). Quando o acontecimento se liga a outro anterior
    (encerramento de uma oferta, investimento do ano em um imóvel comprado antes), "ref" aponta o mês e o texto do acontecimento de origem.
    Fontes: informes trimestral (aquisições e vendas de imóveis e terrenos), anual (investimentos do ano, transações com partes
    relacionadas, gestor e política de remuneração) e mensal (cotas, amortizações, administrador, nome e segmento) da CVM, e os documentos
    do Fundos.NET (fatos relevantes, assembleias, regulamento, emissões e ofertas)."""
    import re
    from pipeline.fiis_resumos import carregar as carregar_resumos
    resumos = carregar_resumos(fundo["cadastro"]["ticker"])
    ev = []
    F_TRI, F_ANUAL, F_MENSAL, F_FNET = "CVM — informe trimestral", "CVM — informe anual", "CVM — informe mensal", "Fundos.NET"

    # imóveis e terrenos: aquisições (data = trimestre do informe) e vendas (data exata)
    aquisicoes = {}
    for chave, nome_tipo in (("aquisicao_imovel", "Aquisição de imóvel"), ("aquisicao_terreno", "Aquisição de terreno")):
        d = h.get(chave)
        if d is None or d.empty:
            continue
        for _, r in d.sort_values("Data_Referencia").iterrows():
            nome = _texto(r.get("Nome_Imovel")) or _texto(r.get("Endereco")) or "sem nome"
            k = _norm(nome)
            if k in aquisicoes:  # o mesmo imóvel repetido em informes seguintes
                continue
            mes = r["Data_Referencia"][:7]
            det = [x for x in (_texto(r.get("Endereco")) if nome != _texto(r.get("Endereco")) else None, _m2(r.get("Area")),
                               f"{_pct(r.get('Percentual_Imovel_Total_Investido') or r.get('Percentual_Terreno_Total_Investido'))} do total investido"
                               if _pct(r.get("Percentual_Imovel_Total_Investido") or r.get("Percentual_Terreno_Total_Investido")) else None) if x]
            det.append(f"informada no trimestral do {_tri_rot(r['Data_Referencia'])} (a data exata está no fato relevante)")
            aquisicoes[k] = (mes, nome)
            ev.append(_ev(mes, "Imóveis", nome_tipo, nome, " · ".join(det), F_TRI))
    vendas = set()
    for chave, nome_tipo in (("alienacao_imovel", "Venda de imóvel"), ("alienacao_terreno", "Venda de terreno")):
        d = h.get(chave)
        if d is None or d.empty:
            continue
        for _, r in d.sort_values("Data_Referencia").iterrows():
            nome = _texto(r.get("Nome_Imovel")) or _texto(r.get("Endereco")) or "sem nome"
            data = _texto(r.get("Data_Alienacao"))
            k = (_norm(nome), data)
            if k in vendas:
                continue
            vendas.add(k)
            mes = (data or r["Data_Referencia"])[:7]
            pl = _pct(r.get("Percentual_Imovel_PL") or r.get("Percentual_Terreno_PL"))
            det = [x for x in (_m2(r.get("Area")), f"{pl} do patrimônio" if pl else None, _texto(r.get("Outras_Caracteristicas_Relevantes"))) if x]
            orig = _achar_aquisicao(nome, aquisicoes)
            ref = {"mes": orig[0], "texto": f"aquisição informada no {_tri_rot(orig[0] + '-28')} ({orig[1]})"} if orig else None
            ev.append(_ev(mes, "Imóveis", nome_tipo, nome, " · ".join(det), F_TRI, data=data, ref=ref))

    # informe anual: investimentos do ano (valor e origem do dinheiro) e transações com partes relacionadas
    d = h.get("ativo_adquirido")
    if d is not None and not d.empty:
        financeiro = re.compile(r"^\s*(cotas? de fii|cotas? de fundo|fii\b|cri\b|cra\b|lci\b|lca\b|cdb\b|lf\b|deb[eê]nture|t[ií]tulo|fundo)", re.I)
        fin = d[d["Nome_Ativo"].fillna("").str.match(financeiro)]
        for ano, x in fin.groupby(fin["Data_Referencia"].str[:4]):
            total = _num(x["Montante_Investido"]).sum()
            maiores = x.assign(v=_num(x["Montante_Investido"])).sort_values("v", ascending=False).head(5)
            ev.append(_ev(f"{ano}-12", "Imóveis", "Aplicações financeiras no ano", f"{len(x)} aplicação(ões) em cotas de FII e títulos: {_mi(total)} em {ano}",
                          "maiores: " + "; ".join(f"{_texto(r.Nome_Ativo)} ({_mi(r.v)})" for r in maiores.itertuples()), F_ANUAL))
        d = d[~d.index.isin(fin.index)]
        for _, r in d.iterrows():
            ano = r["Data_Referencia"][:4]
            nome = _texto(r.get("Nome_Ativo")) or "ativo sem nome"
            valor = _mi(r.get("Montante_Investido"))
            orig = _achar_aquisicao(nome, aquisicoes)
            ref = {"mes": orig[0], "texto": f"aquisição informada no {_tri_rot(orig[0] + '-28')} ({orig[1]})"} if orig else None
            det = " · ".join(x for x in (f"origem do dinheiro: {_texto(r.get('Origem_Recursos')).lower()}" if _texto(r.get("Origem_Recursos")) else None,
                                         _texto(r.get("Objetivos"))) if x)
            ev.append(_ev(f"{ano}-12", "Imóveis", "Investimento no ano", f"{nome}: {valor or 'valor não informado'} investidos em {ano}", det, F_ANUAL, ref=ref))
    d = h.get("ativo_transacao")
    if d is not None and not d.empty:
        d = d.assign(mes=d["Data_Transacao"].fillna(d["Data_Referencia"]).str[:7], v=_num(d["Valor_Envolvido"]),
                     nat=d["Natureza_Transacao"].fillna("").str.strip().str.lower(), atv=d["Ativo_Negociado"].fillna("ativo").str.strip())
        for (mes, atv, nat), x in d.groupby(["mes", "atv", "nat"]):
            contra = sorted({c for c in x["Contraparte"].dropna().str.strip() if c})
            datas = sorted(x["Data_Transacao"].dropna())
            det = " · ".join(y for y in (f"{len(x)} operação(ões) de {nat or 'natureza não informada'}" if len(x) > 1 else nat,
                                         f"total {_mi(x['v'].sum())}" if x["v"].notna().any() else None,
                                         f"contraparte: {', '.join(contra)[:160]}" if contra else None,
                                         f"assembleia de {_texto(x['Data_Assembleia'].dropna().iloc[0])}" if x["Data_Assembleia"].notna().any() else None) if y)
            ev.append(_ev(mes, "Gestão e governança", "Transação com parte relacionada", atv, det, F_ANUAL, data=datas[0] if len(datas) == 1 else None))

    # informe mensal: cotas, amortizações
    M = fundo["mensal"]
    for i in range(1, len(M["datas"])):
        a, b, mes = M["cotas"][i - 1], M["cotas"][i], M["datas"][i][:7]
        if a and b and b != a:
            dif = b - a
            if dif > 0:
                ev.append(_ev(mes, "Cotas", "Emissão de cotas", f"+{dif:,.0f} cotas".replace(",", "."),
                              f"de {a:,.0f} para {b:,.0f} cotas ({dif / a * 100:+.1f}%)".replace(",", "X").replace(".", ",").replace("X", "."), F_MENSAL))
            elif abs(dif) / a > 0.001:
                ev.append(_ev(mes, "Cotas", "Redução do número de cotas", f"{dif:,.0f} cotas".replace(",", "."),
                              f"de {a:,.0f} para {b:,.0f} cotas (resgate, grupamento ou correção do informe)".replace(",", "."), F_MENSAL))
    for i, v in enumerate(M.get("amortizacao") or []):
        if v and v > 0:
            ev.append(_ev(M["datas"][i][:7], "Cotas", "Amortização de cotas", f"{v:.2f}% do valor da cota".replace(".", ","), "devolução de capital aos cotistas", F_MENSAL))

    # informe mensal: troca de administrador, de nome e de segmento
    g = h.get("geral_mensal")
    if g is not None and not g.empty:
        ant = None
        for _, r in g.sort_values("Data_Referencia").iterrows():
            atual = {"adm": "".join(ch for ch in str(r.get("CNPJ_Administrador") or "") if ch.isdigit()), "adm_nome": _texto(r.get("Nome_Administrador")),
                     "nome": _texto(r.get("Nome_Fundo_Classe")), "seg": _texto(r.get("Segmento_Atuacao"))}
            mes = r["Data_Referencia"][:7]
            if ant:
                if atual["adm"] and ant["adm"] and atual["adm"] != ant["adm"]:
                    ev.append(_ev(mes, "Gestão e governança", "Troca de administrador", f"{ant['adm_nome']} → {atual['adm_nome']}", "", F_MENSAL))
                limpa = lambda t: re.sub(r"\b(responsabilidade limitada|fii|fundo de investimento imobiliario)\b", "", _norm(t)).strip()  # noqa: E731
                if atual["nome"] and ant["nome"] and limpa(atual["nome"]) != limpa(ant["nome"]):
                    ev.append(_ev(mes, "Gestão e governança", "Mudança de nome", f"{ant['nome']} → {atual['nome']}", "", F_MENSAL))
                if atual["seg"] and ant["seg"] and atual["seg"] != ant["seg"]:
                    ev.append(_ev(mes, "Gestão e governança", "Mudança de segmento na CVM", f"{ant['seg']} → {atual['seg']}", "", F_MENSAL))
            ant = {k: v or (ant or {}).get(k) for k, v in atual.items()}

    # informe anual: troca de gestor e mudança da política de remuneração (taxas)
    an = h.get("anual")
    if an is not None and not an.empty:
        ant = None
        for _, r in an.sort_values("Data_Referencia").iterrows():
            ano = r["Data_Referencia"][:4]
            atual = {"gestor": "".join(ch for ch in str(r.get("CNPJ_Gestor") or "") if ch.isdigit()), "gestor_nome": _texto(r.get("Nome_Gestor")),
                     "pol": _texto(r.get("Politica_Remuneracao"))}
            if ant:
                if atual["gestor"] and ant["gestor"] and atual["gestor"] != ant["gestor"]:
                    ev.append(_ev(f"{ano}-12", "Gestão e governança", "Troca de gestor", f"{ant['gestor_nome']} → {atual['gestor_nome']}",
                                  f"notada no informe anual de {ano} (a data exata está nos fatos relevantes e nas assembleias)", F_ANUAL,
                                  ref={"mes": f"{ant['ano']}-12", "texto": f"gestor no informe anual de {ant['ano']}: {ant['gestor_nome']}"}))
                if atual["pol"] and ant["pol"] and _norm(atual["pol"]) != _norm(ant["pol"]):
                    ev.append(_ev(f"{ano}-12", "Gestão e governança", "Mudança da política de remuneração (taxas)",
                                  "texto da política de remuneração mudou no informe anual", f"Antes ({ant['ano']}): {ant['pol'][:400]} · Depois ({ano}): {atual['pol'][:400]}",
                                  F_ANUAL, ref={"mes": f"{ant['ano']}-12", "texto": f"política do informe anual de {ant['ano']}"}))
            ant = {**{k: v or (ant or {}).get(k) for k, v in atual.items()}, "ano": ano}

    # Fundos.NET: documentos que registram acontecimentos (só os ativos)
    inicios = []
    for doc in sorted(fundo.get("documentos") or [], key=lambda x: (x.get("data") or "", x["id"])):
        if doc.get("status") and not re.match(r"ativo", doc["status"], re.I):
            continue
        texto = f"{doc.get('categoria', '')} {doc.get('tipo', '')}"
        for padrao, grupo, tipo in DOC_EVENTOS:
            if re.search(padrao, texto, re.I):
                data = (doc.get("data") or "")[:10]
                ref = None
                if tipo == "Início de oferta de cotas":
                    inicios.append(data)
                elif tipo == "Encerramento de oferta de cotas" and inicios:
                    ref = {"mes": inicios[-1][:7], "texto": f"oferta iniciada em {inicios[-1][8:10]}/{inicios[-1][5:7]}/{inicios[-1][:4]}"}
                e = _ev(data[:7], grupo, tipo, doc.get("tipo") or doc.get("categoria"), doc.get("assunto") or "", F_FNET, data=data, doc=doc["id"], ref=ref)
                r = resumos.get(str(doc["id"]))
                if r:  # resumo escrito com IA no chat (secoes/fiis/resumos/{TICKER}.json)
                    e["resumo"] = r.get("resumo")
                    if r.get("titulo"):
                        e["titulo"] = r["titulo"]
                elif fundo.get("acompanhado"):
                    e["resumo"] = None  # acompanhado e ainda sem resumo: o site avisa
                ev.append(e)
                break

    for e in ev:
        if e["tipo"] == "Emissão de cotas" and not e["ref"]:
            t = int(e["mes"][:4]) * 12 + int(e["mes"][5:7]) - 1 - 6  # até 6 meses antes da emissão
            antes = [i for i in inicios if f"{t // 12}-{t % 12 + 1:02d}" <= i[:7] <= e["mes"]]
            if antes:
                e["ref"] = {"mes": antes[-1][:7], "texto": f"oferta iniciada em {antes[-1][8:10]}/{antes[-1][5:7]}/{antes[-1][:4]}"}

    ordem = {"Imóveis": 0, "Cotas": 1, "Gestão e governança": 2, "Comunicação": 3}
    ev = [e for e in ev if e["mes"] and e["mes"] >= f"{INICIO_HISTORICO}-01"]
    ev.sort(key=lambda e: (e["mes"], ordem.get(e["grupo"], 9), e["data"] or ""), reverse=False)
    return ev[::-1]


def referencias_mercado():
    """Séries mensais desde 2016 para comparar com os fundos, a partir de dados que o site já publica: CDI do mês (macro.json, CDI diário
    anualizado → retorno composto de cada mês), IPCA do mês (macro.json) e taxa real do Tesouro IPCA+ com juros semestrais (NTN-B) mais
    perto de 5 anos em cada fim de mês (site/dados/tesouro/*.json)."""
    saida = {"cdi_mes": [], "ipca_mes": [], "ntnb5": [], "ntnb_longa": []}
    try:
        m = json.loads((DIR_DADOS_SITE / "macro.json").read_text(encoding="utf-8"))["series"]
        por_mes = {}
        for d, v in zip(m["cdi"]["datas"], m["cdi"]["valores"]):
            if v is not None and d >= f"{INICIO_HISTORICO}-01-01":
                por_mes.setdefault(d[:7], []).append((1 + v / 100) ** (1 / 252))
        saida["cdi_mes"] = [[k, round((float(pd.Series(f).prod()) - 1) * 100, 4)] for k, f in sorted(por_mes.items())]
        saida["ipca_mes"] = [[d[:7], v] for d, v in zip(m["ipca"]["datas"], m["ipca"]["valores"]) if v is not None and d >= f"{INICIO_HISTORICO}-01-01"]
    except (OSError, ValueError, KeyError) as e:
        print("⚠️ fiis: CDI e IPCA indisponíveis para comparação:", e)
    titulos = []
    for arq in (DIR_DADOS_SITE / "tesouro").glob("tesouro-ipca-mais-com-juros-semestrais-*.json"):
        try:
            t = json.loads(arq.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        ult = {}
        for d, v in zip(t.get("datas") or [], t.get("taxa_compra") or []):
            if v is not None:
                ult[d[:7]] = v  # último dia de cada mês
        titulos.append((t["vencimento"], ult))
    for mes in sorted({k for _, u in titulos for k in u if k >= f"{INICIO_HISTORICO}-01"}):
        alvo = date(int(mes[:4]) + 5, int(mes[5:7]), 15).isoformat()
        cands = [(abs((date.fromisoformat(venc) - date.fromisoformat(alvo)).days), u[mes]) for venc, u in titulos if mes in u]
        if cands:
            saida["ntnb5"].append([mes, min(cands)[1]])
    principal = []  # Tesouro IPCA+ sem cupom (NTN-B Principal): para a NTN-B mais longa da Valuation
    for arq in (DIR_DADOS_SITE / "tesouro").glob("tesouro-ipca-mais-[0-9]*.json"):
        try:
            t = json.loads(arq.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        ult = {}
        for d, v in zip(t.get("datas") or [], t.get("taxa_compra") or []):
            if v is not None:
                ult[d[:7]] = v
        principal.append((t["vencimento"], ult))
    for mes in sorted({k for _, u in principal for k in u if k >= f"{INICIO_HISTORICO}-01"}):
        venc, taxa = max((venc, u[mes]) for venc, u in principal if mes in u)  # vencimento mais longo com taxa no fim do mês
        saida["ntnb_longa"].append([mes, taxa, venc[:4]])
    return saida


# ---------------- carteira: detalhe por imóvel ----------------
def laudos_por_ano(vc_hist, nome):
    """[[ano, valor do laudo, valorização %]] do imóvel nos informes anuais à CVM (ativo a valor contábil), pelo nome."""
    if vc_hist is None or vc_hist.empty:
        return []
    out = []
    for data, x in vc_hist.groupby("Data_Referencia"):
        for r in x.itertuples():
            if _mesmo_imovel(nome, _texto(r.Nome_Ativo)):
                v = _num(pd.Series([r.Valor])).iloc[0]
                z = _num(pd.Series([r.Percentual_Valorizacao_Desvalorizacao])).iloc[0]
                out.append([data[:4], _r(v, 0), _r(z * 100, 2) if pd.notna(z) else None])
                break
    return out
UFS = {"AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR",
       "SC", "SP", "SE", "TO"}
ESTADOS = {"acre": "AC", "alagoas": "AL", "amapa": "AP", "amazonas": "AM", "bahia": "BA", "ceara": "CE", "distrito federal": "DF",
           "espirito santo": "ES", "goias": "GO", "maranhao": "MA", "mato grosso do sul": "MS", "mato grosso": "MT", "minas gerais": "MG",
           "para": "PA", "paraiba": "PB", "parana": "PR", "pernambuco": "PE", "piaui": "PI", "rio de janeiro": "RJ", "rio grande do norte": "RN",
           "rio grande do sul": "RS", "rondonia": "RO", "roraima": "RR", "santa catarina": "SC", "sao paulo": "SP", "sergipe": "SE", "tocantins": "TO"}


def local_imovel(endereco):
    """(cidade, UF) pelo endereço em texto livre: a última sigla de estado separada por vírgula, hífen ou barra; sem sigla, o nome do estado.
    A cidade é o trecho logo antes da sigla. Pode não achar (None)."""
    import re
    t = str(endereco or "")
    partes = [p.strip() for p in re.split(r"[,/\-–]", t) if p.strip()]
    for i in range(len(partes) - 1, -1, -1):
        m = re.fullmatch(r"([A-Za-z]{2})(?:\s+\d{5}-?\d{3})?\.?", partes[i])
        if m and m.group(1).upper() in UFS and (m.group(1).isupper() or i == len(partes) - 1):
            cidade = partes[i - 1] if i > 0 and not re.search(r"\d", partes[i - 1]) else None
            return cidade, m.group(1).upper()
    s = _sem_acento(t)
    for nome, uf in sorted(ESTADOS.items(), key=lambda x: -len(x[0])):
        if re.search(rf"\b{nome}\b", s) and not (nome == "para" and not re.search(r"\bestado do para\b|,\s*para\s*$", s)):
            return None, uf
    return None, None


def carteira_detalhe(imoveis, im, inq, cart):
    """Enriquece cada imóvel pronto para renda do último trimestral com cidade/UF, setores dos locatários, valor do laudo e valorização
    (informe anual, ligados pelo nome) e vacância trimestral desde 2016; devolve também os outros imóveis (em construção, para venda),
    os terrenos e as entradas e saídas de imóveis entre trimestrais."""
    i_ult = inq[inq["Data_Referencia"] == inq["Data_Referencia"].max()] if inq is not None and not inq.empty else pd.DataFrame()
    vc = cart.get("valor")
    laudos, laudo_ano = [], None
    if vc is not None and not vc.empty:
        vc = vc[vc["Data_Referencia"] == vc["Data_Referencia"].max()]
        laudo_ano = vc["Data_Referencia"].max()[:4]
        laudos = [(_texto(r.Nome_Ativo), _num(pd.Series([r.Valor])).iloc[0], _num(pd.Series([r.Percentual_Valorizacao_Desvalorizacao])).iloc[0])
                  for r in vc.itertuples()]
    usados = set()
    mesmo = _mesmo_imovel
    # vacância por imóvel desde 2016, seguindo o imóvel quando o nome muda entre trimestrais
    hist, nome_atual = {}, {}
    for data, x in im.groupby("Data_Referencia"):
        for r in x.itertuples():
            n = _norm(r.Nome_Imovel)
            if n not in nome_atual:
                nome_atual[n] = next((nome_atual[v] for v in nome_atual if mesmo(v, n)), n)
            hist.setdefault(nome_atual[n], []).append([data, _r(r.Percentual_Vacancia * 100, 2), _r(r.Percentual_Receitas_FII * 100, 2),
                                                      _r(r.Percentual_Inadimplencia * 100, 2), _r(r.Area, 0)])
    for imv in imoveis:
        imv["cidade"], imv["uf"] = local_imovel(imv["endereco"])
        if not i_ult.empty:
            x = i_ult[i_ult["Nome_Imovel"].map(_norm) == _norm(imv["nome"])]
            imv["setores"] = sorted([[_texto(r.Setor_Atuacao) or "Não informado", _r(_num(pd.Series([r.Percentual_Receita_Imovel])).iloc[0] * 100, 1)]
                                     for r in x.itertuples()], key=lambda z: -(z[1] or 0))
        par = next(((j, nome, valor, valz) for j, (nome, valor, valz) in enumerate(laudos) if j not in usados and _mesmo_imovel(imv["nome"], nome)), None)
        if par:
            usados.add(par[0])
            imv["laudo"], imv["laudo_nome"] = _r(par[2], 0), par[1]
            imv["valorizacao"] = _r(par[3] * 100, 2) if pd.notna(par[3]) else None
        h = hist.get(nome_atual.get(_norm(imv["nome"]), _norm(imv["nome"])), [])
        imv["vac_hist"] = [x[:2] for x in h]
        # evolução do imóvel por trimestre (informe trimestral): vacância, % da receita do fundo, inadimplência e área
        imv["hist"] = {"datas": [x[0] for x in h], "vacancia": [x[1] for x in h], "receita": [x[2] for x in h], "inadimplencia": [x[3] for x in h],
                       "area": [x[4] for x in h]}
        # laudo por ano (informe anual, ativo_valor_contabil), ligado pelo nome
        imv["laudo_hist"] = laudos_por_ano(cart.get("valor"), imv["nome"])
    sem_par = [nome for j, (nome, _, _) in enumerate(laudos) if j not in usados]
    # outros imóveis e terrenos (último trimestral)
    todos = cart.get("todos")
    outros = []
    if todos is not None and not todos.empty:
        t = todos[todos["Data_Referencia"] == todos["Data_Referencia"].max()]
        t = t[~t["Classe"].str.contains("renda acabados", case=False, na=False)]
        pc = lambda v: _r(_num(pd.Series([v])).iloc[0] * 100, 1)  # noqa: E731
        outros = [{"classe": _texto(r.Classe), "nome": _texto(r.Nome_Imovel), "endereco": _texto(r.Endereco), "area": _r(_num(pd.Series([r.Area])).iloc[0], 0),
                   "obra_realizada": pc(r.Percentual_Conclusao_Obras_Realizado), "obra_prevista": pc(r.Percentual_Conclusao_Obras_Previsto),
                   "custo_realizado": _r(_num(pd.Series([r.Custo_Construcao_Realizado])).iloc[0], 0), "custo_previsto": _r(_num(pd.Series([r.Custo_Construcao_Previsto])).iloc[0], 0),
                   "locado": pc(r.Percentual_Locado), "vendido": pc(r.Percentual_Vendido)} for r in t.itertuples()]
    ter = cart.get("terreno")
    terrenos = []
    if ter is not None and not ter.empty:
        t = ter[ter["Data_Referencia"] == ter["Data_Referencia"].max()]
        terrenos = [{"endereco": _texto(r.Endereco), "area": _r(_num(pd.Series([r.Area])).iloc[0], 0),
                     "pct_pl": _r(_num(pd.Series([r.Percentual_Terreno_PL])).iloc[0] * 100, 2)} for r in t.itertuples()]
    # entradas e saídas de imóveis prontos para renda entre trimestrais (pelo nome informado)
    movimentos, ant = [], None
    for data, x in im.groupby("Data_Referencia"):
        nomes = {_norm(n): _texto(n) for n in x["Nome_Imovel"]}
        if ant is not None:
            ent = [k for k in nomes if k not in ant]
            sai = [k for k in ant if k not in nomes]
            renomeados = []
            for k in list(ent):  # nome novo que corresponde a um nome que saiu: o mesmo imóvel renomeado
                par = next((v for v in sai if mesmo(k, v)), None)
                if par:
                    renomeados.append(f"{ant[par]} → {nomes[k]}")
                    ent.remove(k)
                    sai.remove(par)
            if ent or sai or renomeados:
                movimentos.append({"data": data, "entradas": [nomes[k] for k in ent], "saidas": [ant[k] for k in sai],
                                   "renomeados": renomeados, "imoveis": len(nomes)})
        ant = nomes
    return {"laudo_ano": laudo_ano, "laudos_sem_par": sem_par, "outros_imoveis": outros, "terrenos": terrenos, "movimentos": movimentos[::-1]}


def gerar():
    meta = _meta()
    falhas = []
    mensal, tri, anual = informes_cvm(meta)
    dias, f_cot = cotahist(meta)
    falhas += f_cot
    negocios = negocios_por_ticker(dias)
    anterior = json.loads(ARQ.read_text(encoding="utf-8")) if ARQ.exists() else {}
    if not negocios:
        falhas.append("COTAHIST da B3 indisponível: tickers do universo anterior e preços da Yahoo")

    g, comp, ap = mensal["geral"], mensal["complemento"], mensal["ativo_passivo"]
    # cadastro: último valor preenchido de cada campo (o mês mais recente pode vir com campos vazios)
    g = g.sort_values(["CNPJ_Fundo_Classe", "Data_Referencia"])
    cad = g.groupby("CNPJ_Fundo_Classe").agg(lambda s: s.dropna().iloc[-1] if s.notna().any() else None)
    mandato_tri = tri["geral"].sort_values("Data_Referencia").dropna(subset=["Mandato"]).groupby("CNPJ_Fundo_Classe")["Mandato"].last() \
        if not tri["geral"].empty else pd.Series(dtype=str)
    ap_ult = ap.sort_values("Data_Referencia").groupby("CNPJ_Fundo_Classe").last()
    comp_ult = comp.sort_values("Data_Referencia").groupby("CNPJ_Fundo_Classe").last()

    im_todos = tri["imovel"]
    im = im_todos[im_todos["Classe"].str.contains("renda acabados", case=False, na=False)].copy()
    for k in ("Area", "Percentual_Vacancia", "Percentual_Inadimplencia", "Percentual_Receitas_FII"):
        im[k] = _num(im[k])
    com_imovel_pronto = set(im["CNPJ_Fundo_Classe"])

    # ---------------- universo de tijolo ----------------
    limite_informe = (date.today() - timedelta(days=MAX_DIAS_INFORME)).isoformat()
    tickers_anteriores = {f["cnpj"]: f["ticker"] for f in anterior.get("fundos", [])}
    por_isin = {}
    for t, s in negocios.items():
        if s["negocios"] > 0 and (s["isin"] not in por_isin or s["liquidez"] > negocios[por_isin[s["isin"]]]["liquidez"]):
            por_isin[s["isin"]] = t
    # fundos negociados na B3 que a administradora informa errado à CVM (bolsa = N, ISIN incompleto): lista conferida caso a caso
    inclusoes = carregar_setores().get("inclusoes") or {}
    universo, fora = [], {"sem_bolsa": 0, "informe_antigo": 0, "pouco_imovel": 0, "sem_imovel_pronto": 0, "sem_negocio": 0}
    for cnpj, c in cad.iterrows():
        inc = inclusoes.get(cnpj)
        if c.get("Mercado_Negociacao_Bolsa") != "S" and not inc:
            fora["sem_bolsa"] += 1
            continue
        if cnpj not in comp_ult.index or comp_ult.loc[cnpj, "Data_Referencia"] < limite_informe:
            fora["informe_antigo"] += 1
            continue
        ativo = _num(pd.Series([comp_ult.loc[cnpj, "Valor_Ativo"]])).iloc[0]
        imoveis = _num(pd.Series([ap_ult.loc[cnpj, "Direitos_Bens_Imoveis"]])).iloc[0] if cnpj in ap_ult.index else None
        if not (ativo and ativo > 0 and imoveis and imoveis / ativo >= MIN_IMOVEIS_ATIVO):
            fora["pouco_imovel"] += 1
            continue
        if cnpj not in com_imovel_pronto:
            fora["sem_imovel_pronto"] += 1
            continue
        ticker = por_isin.get(c.get("Codigo_ISIN")) if negocios else tickers_anteriores.get(cnpj)
        if not ticker and inc and negocios:
            ticker = por_isin.get(inc["isin_b3"])
        if not ticker:
            fora["sem_negocio"] += 1
            continue
        universo.append((cnpj, ticker))
    print(f"FIIs de tijolo: {len(universo)} fundos; fora: {fora}")

    with ThreadPoolExecutor(max_workers=4) as ex:
        mercado_yahoo = dict(zip([t for _, t in universo], ex.map(lambda ct: yahoo(ct[1]), universo)))
    documentos = {}
    for cnpj, _ in universo:  # em série: o Fundos.NET é consultado no ritmo de pipeline/rede.py
        documentos[cnpj], erro = _documentos_com_cache(cnpj)
        if erro:
            falhas.append(sem_segredos(erro))
    historico_documentos(universo, documentos, falhas)
    oficiais = rendimentos_oficiais(universo, documentos, falhas)
    ntnb = ntnb_5_anos()
    cfg_setores = carregar_setores()
    referencias = referencias_mercado()

    # ---------------- cada fundo ----------------
    DIR_FUNDOS.mkdir(parents=True, exist_ok=True)
    hoje_iso = date.today().isoformat()
    inq = tri["imovel_renda_acabado_inquilino"]
    fundos, gerados = [], set()
    comp = comp.sort_values("Data_Referencia")
    comp_por = dict(tuple(comp.groupby("CNPJ_Fundo_Classe")))
    im_por = dict(tuple(im.groupby("CNPJ_Fundo_Classe")))
    inq_por = dict(tuple(inq.groupby("CNPJ_Fundo_Classe"))) if not inq.empty else {}
    res_por = dict(tuple(tri["resultado_contabil_financeiro"].groupby("CNPJ_Fundo_Classe"))) if not tri["resultado_contabil_financeiro"].empty else {}
    cpl_por = dict(tuple(tri["complemento"].groupby("CNPJ_Fundo_Classe"))) if not tri["complemento"].empty else {}
    ap_por = dict(tuple(ap.groupby("CNPJ_Fundo_Classe")))
    series_setor = {}  # indicadores trimestrais de cada fundo, para as medianas do setor no tempo
    agrupar = lambda d: dict(tuple(d.groupby("CNPJ_Fundo_Classe"))) if not d.empty else {}  # noqa: E731
    anual_hist = agrupar(anual["complemento"])
    anual_por = {c: x.sort_values("Data_Referencia").iloc[-1] for c, x in anual_hist.items()}
    cart_src = {"todos": agrupar(im_todos), "terreno": agrupar(tri["terreno"]), "valor": agrupar(anual["ativo_valor_contabil"])}
    hist_cvm = {k: agrupar(tri[k]) for k in ("aquisicao_imovel", "alienacao_imovel", "aquisicao_terreno", "alienacao_terreno")}
    hist_cvm |= {"ativo_adquirido": agrupar(anual["ativo_adquirido"]), "ativo_transacao": agrupar(anual["ativo_transacao"]),
                 "anual": anual_hist, "geral_mensal": agrupar(g)}
    for cnpj, ticker in universo:
        try:
            fundo, linha = montar_fundo(cnpj, ticker, cad.loc[cnpj], mandato_tri.get(cnpj), comp_por[cnpj], ap_ult.loc[cnpj],
                                        im_por[cnpj], inq_por.get(cnpj), negocios.get(ticker), mercado_yahoo.get(ticker) or ({}, []), oficiais.get(ticker), hoje_iso,
                                        res_por.get(cnpj), cpl_por.get(cnpj), ntnb, cfg_setores, anual_por.get(cnpj),
                                        {k: v.get(cnpj) for k, v in cart_src.items()}, ap_por.get(cnpj), referencias["ntnb5"])
        except Exception as e:  # noqa: BLE001 — um fundo com problema não derruba os outros
            falhas.append(sem_segredos(f"{ticker}: {e!r}")[:300])
            continue
        fundo["documentos"] = documentos.get(cnpj) or []
        if fundo.get("indicadores_tri"):
            s_tri = dict(fundo["indicadores_tri"])
            if linha["aviso_vacancia"]:  # vacância marcada fica fora das medianas, como nas de hoje
                s_tri["vacancia"] = [None] * len(s_tri["datas"])
            series_setor.setdefault(linha["setor"], []).append(s_tri)
        fundo["historico"] = historico_fundo(cnpj, fundo, {k: v.get(cnpj) for k, v in hist_cvm.items()}, comp_por[cnpj])
        if fundo.get("acompanhado"):  # leitura mensal dos relatórios gerenciais, escrita com IA no chat (secoes/fiis/acompanhamento)
            from pipeline.fiis_resumos import carregar_acompanhamento
            fundo["acompanhamento"] = carregar_acompanhamento(ticker)
            from pipeline.fiis_planilhas import carregar as carregar_planilha  # planilha de fundamentos da gestora (secoes/fiis/planilhas)
            pl = carregar_planilha(ticker)
            if pl:
                (DIR_FUNDOS / "gestora").mkdir(parents=True, exist_ok=True)
                (DIR_FUNDOS / "gestora" / f"{ticker}.json").write_text(json.dumps(pl, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
                fundo["gestora"] = {k: pl.get(k) for k in ("gestora", "fonte", "arquivo", "data_base", "lido_em")}
        (DIR_FUNDOS / f"{ticker}.json").write_text(json.dumps(fundo, ensure_ascii=False, separators=(",", ":"), allow_nan=False),
                                                   encoding="utf-8")
        exportar_fundo(fundo)
        fundos.append(linha)
        gerados.add(ticker)
    for velho in DIR_FUNDOS.glob("*.json"):  # fundo que saiu do universo (encerrado, virou papel, deixou de negociar)
        if velho.stem not in gerados:
            velho.unlink()
            (DIR_XLSX / f"{velho.stem}.xlsx").unlink(missing_ok=True)

    fundos.sort(key=lambda f: -(f["pl"] or 0))
    segmentos = {}
    for f in fundos:
        segmentos.setdefault(f["segmento"] or "Não informado", []).append(f)
    por_segmento = [{"segmento": s, "fundos": len(fs), "pl": sum(f["pl"] or 0 for f in fs),
                     **{f"mediana_{k}": _mediana([f[k] for f in fs if not (k == "vacancia" and f["aviso_vacancia"])])
                        for k in ("pvp", "dy12", "vacancia", "inadimplencia")}}
                    for s, fs in sorted(segmentos.items(), key=lambda x: -sum(f["pl"] or 0 for f in x[1]))]
    por_setor = {}
    for f in fundos:
        por_setor.setdefault(f["setor"], []).append(f)
    setores = [{"setor": s, "fundos": len(fs), "pl": sum(f["pl"] or 0 for f in fs),
                **{f"mediana_{k}": _mediana([f[k] for f in fs if not (k == "vacancia" and f["aviso_vacancia"])])
                   for k in ("pvp", "dy12", "vacancia", "inadimplencia", "cap_implicito", "cap_laudo", "m2_implicito", "passivo_ativo",
                             "spread", "cobertura", "cobertura_recorrente", "vencendo_12m", "divida_ativo")},
                "historico": medianas_trimestrais(series_setor.get(s, []))}
               for s, fs in sorted(por_setor.items(), key=lambda x: -sum(f["pl"] or 0 for f in x[1]))]
    dy_med = _mediana([f["dy12"] for f in fundos])
    saida = {
        "gerado_em": datetime.now(FUSO_BR).isoformat(timespec="minutes"),
        "pregoes": [dias[0][0], dias[-1][0]] if dias else None,
        "mercado": {"fundos": len(fundos), "pl": sum(f["pl"] or 0 for f in fundos),
                    "valor_mercado": sum(f["valor_mercado"] or 0 for f in fundos),
                    "cotistas": sum(f["cotistas"] or 0 for f in fundos), "liquidez": sum(f["liquidez"] or 0 for f in fundos),
                    "mediana_pvp": _mediana([f["pvp"] for f in fundos]), "mediana_dy12": dy_med,
                    "mediana_vacancia": _mediana([f["vacancia"] for f in fundos if not f["aviso_vacancia"]]),
                    "media_ponderada_pvp": (sum(f["valor_mercado"] or 0 for f in fundos if f["pvp"]) /
                                            sum(f["pl"] or 0 for f in fundos if f["pvp"])) if any(f["pvp"] for f in fundos) else None},
        "ntnb": ntnb, "ntnb_longa": ntnb_mais_longa(), "referencias": referencias, "spread_dy_ntnb": round(dy_med - ntnb["taxa"], 2) if dy_med is not None and ntnb else None,
        "segmentos": por_segmento, "setores": setores, "fundos": fundos, "fora_do_universo": fora, "falhas": falhas,
        "fontes": {"cvm": "CVM — informes mensal e trimestral de FII (dados abertos)",
                   "b3": "B3 — arquivo diário de cotações (COTAHIST)", "fnet": "Fundos.NET (B3) — documentos entregues pela administradora", "yahoo": "Yahoo Finance (cotação semanal e rendimentos, não oficial)"},
    }
    ARQ_META.parent.mkdir(parents=True, exist_ok=True)
    ARQ_META.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    ARQ.write_text(json.dumps(saida, ensure_ascii=False, separators=(",", ":"), allow_nan=False), encoding="utf-8")
    exportar_secao(saida)
    # demonstrativos: lidos do informe trimestral estruturado (demonstrativo_trimestral); a leitura dos PDFs anuais (fiis_dfs) foi desligada
    print(f"✅ fiis: {len(fundos)} fundos de tijolo; {len(falhas)} falha(s)")
    for f in falhas[:20]:
        print("   ⚠️", f)
    return falhas


def _data_com_pela_ex(data_ex):
    """A Yahoo registra a data ex (primeiro pregão sem direito); a data-com é o dia útil anterior (feriados não descontados)."""
    d = date.fromisoformat(data_ex[:10]) - timedelta(days=1)
    while d.weekday() >= 5:
        d -= timedelta(days=1)
    return d.isoformat()


def juntar_rendimentos(oficial, yahoo_prov):
    """Rendimentos por cota: os avisos oficiais do Fundos.NET (data-com) e, antes do primeiro aviso lido, a Yahoo (não oficial;
    data-com = dia útil anterior à data ex). Cada item: [data-com, R$/cota, fonte, pagamento]."""
    yahoo_prov = [[_data_com_pela_ex(d), v] for d, v in yahoo_prov]
    if not oficial or not oficial["rendimentos"]:
        return [[d, v, "yahoo", None] for d, v in yahoo_prov]
    inicio = oficial["rendimentos"][0][0]
    antes = [[d, v, "yahoo", None] for d, v in yahoo_prov if d < inicio]
    return antes + [[d, v, "fnet", pg] for d, v, pg, _ in oficial["rendimentos"]]


def montar_fundo(cnpj, ticker, c, mandato_tri, cm, a, im, inq, neg, yh, oficial, hoje_iso, res=None, cpl=None, ntnb=None, cfg_setores=None, anual=None, cart=None, ap_hist=None, ntnb5=None):
    cotacao_y, prov_yahoo = yh
    rendimentos = juntar_rendimentos(oficial, prov_yahoo)
    cm = cm[cm["Data_Referencia"] >= f"{INICIO_MENSAL}-01-01"]
    n = lambda k: _num(cm[k])  # noqa: E731
    mensal = {"datas": cm["Data_Referencia"].tolist(), "pl": _lista(n("Patrimonio_Liquido"), 0), "ativo": _lista(n("Valor_Ativo"), 0),
              "cotas": _lista(n("Cotas_Emitidas"), 0), "vp_cota": _lista(n("Valor_Patrimonial_Cotas"), 4),
              "cotistas": _lista(n("Total_Numero_Cotistas"), 0), "dy_mes": _lista(n("Percentual_Dividend_Yield_Mes") * 100, 3),
              "rent_efetiva": _lista(n("Percentual_Rentabilidade_Efetiva_Mes") * 100, 3),
              "rent_patrimonial": _lista(n("Percentual_Rentabilidade_Patrimonial_Mes") * 100, 3),
              "taxa_adm": _lista(n("Percentual_Despesas_Taxa_Administracao") * 100, 4),
              "custodia": _lista(n("Percentual_Despesas_Agente_Custodiante") * 100, 5),
              "amortizacao": _lista(n("Percentual_Amortizacao_Cotas_Mes") * 100, 3)}
    u = len(mensal["datas"]) - 1
    tri = trimestral_imoveis(im)
    ult_data = im["Data_Referencia"].max()
    ult = im[im["Data_Referencia"] == ult_data].sort_values("Percentual_Receitas_FII", ascending=False)
    imoveis = [{"nome": _texto(r.Nome_Imovel), "endereco": _texto(r.Endereco), "area": _r(r.Area, 2),
                "vacancia": _r(r.Percentual_Vacancia * 100, 2), "inadimplencia": _r(r.Percentual_Inadimplencia * 100, 2),
                "receita": _r(r.Percentual_Receitas_FII * 100, 2)} for r in ult.itertuples()]
    setores = []
    if inq is not None and not inq.empty:
        i = inq[inq["Data_Referencia"] == inq["Data_Referencia"].max()]
        s = (_num(i["Percentual_Receitas_FII"]).groupby(i["Setor_Atuacao"].fillna("Não informado").str.strip()).sum() * 100)
        setores = [[k, _r(v, 2)] for k, v in s.sort_values(ascending=False).items() if v > 0]
        setores_data = i["Data_Referencia"].max()
    else:
        setores_data = None
    carteira = carteira_detalhe(imoveis, im, inq, cart or {})

    # preço oficial (COTAHIST) ou, sem ele, o último fechamento semanal da Yahoo
    if neg:
        preco, data_preco, fonte_preco = neg["preco"], neg["data_preco"], "B3 (COTAHIST)"
    elif cotacao_y.get("fechamento"):
        preco, data_preco, fonte_preco = cotacao_y["fechamento"][-1], cotacao_y["datas"][-1], "Yahoo (não oficial)"
    else:
        preco = data_preco = fonte_preco = None
    vp = mensal["vp_cota"][u] if u >= 0 else None
    # 12 meses do calendário até o mês da cotação: data-com de out/2026 a nov/2025 para cotação de out/2026
    ref = date.fromisoformat(data_preco or hoje_iso)
    corte = f"{ref.year - 1}-{ref.month:02d}-99"
    janela = [r for r in rendimentos if corte < r[0] <= (data_preco or hoje_iso)]
    r12 = sum(r[1] for r in janela) if rendimentos else None
    fontes_janela = {r[2] for r in janela}
    fonte_dy = {frozenset({"fnet"}): "Fundos.NET", frozenset({"yahoo"}): "Yahoo"}.get(frozenset(fontes_janela),
                                                                                       "Fundos.NET e Yahoo" if janela else None)
    ult_rend = rendimentos[-1] if rendimentos else None
    t = tri[-1] if tri else {}
    avisos = checar_fundo(imoveis, mensal)
    inc = ((cfg_setores or {}).get("inclusoes") or {}).get(cnpj)
    if inc:
        avisos.append({"tipo": "cadastro_bolsa", "texto": inc["aviso"]})
    cotas = mensal["cotas"][u] if u >= 0 else None
    cadastro = {"nome": _texto(c.get("Nome_Fundo_Classe")), "ticker": ticker, "cnpj": cnpj, "isin": _texto(c.get("Codigo_ISIN")),
                "administrador": _texto(c.get("Nome_Administrador")), "cnpj_administrador": _texto(c.get("CNPJ_Administrador")),
                "segmento": _texto(c.get("Segmento_Atuacao")), "mandato": _texto(mandato_tri) or _texto(c.get("Mandato")),
                "gestao": _texto(c.get("Tipo_Gestao")), "publico": _texto(c.get("Publico_Alvo")),
                "inicio": _texto(c.get("Data_Funcionamento")), "prazo": _texto(c.get("Prazo_Duracao")),
                "exclusivo": _texto(c.get("Fundo_Exclusivo")), "site": _texto(c.get("Site")), "email": _texto(c.get("Email")),
                "data_prazo": _texto(c.get("Data_Prazo_Duracao")), "exercicio_social": _texto(c.get("Encerramento_Exercicio_Social"))}
    an = anual if anual is not None else {}
    cadastro.update({"gestor": _texto(an.get("Nome_Gestor")), "cnpj_gestor": _texto(an.get("CNPJ_Gestor")),
                     "auditor": _texto(an.get("Nome_Auditor_Independente")), "politica_remuneracao": _texto(an.get("Politica_Remuneracao")),
                     "informe_anual": _texto(an.get("Data_Referencia"))})
    setor, origem_setor = setor_de(ticker, cadastro["segmento"], cfg_setores or {})
    cadastro["setor"], cadastro["origem_setor"] = setor, origem_setor
    renda = renda_trimestral(res)
    comp_fundo = composicao(a)
    preco_imp = precificacao(comp_fundo, preco, cotas, renda, t.get("area"))
    info_setor = ((cfg_setores or {}).get("setores") or {}).get(setor) or {}
    ind_tri = indicadores_trimestrais(renda, tri, ap_hist, mensal, cpl, cotacao_y, rendimentos, ntnb5)
    limites = {k: v for k, v in {**((cfg_setores or {}).get("limites_sinais") or {}), **(info_setor.get("limites_sinais") or {})}.items()
               if not k.startswith("_")}
    fundo = {"gerado_em": hoje_iso, "cadastro": cadastro, "renda": renda, "contratos": contratos(cpl), "precificacao": preco_imp,
             "ntnb": ntnb, "acompanhado": ticker in ((cfg_setores or {}).get("acompanhados") or []), "setor_analise": {"setor": setor, "origem": origem_setor, "o_que_olhar": info_setor.get("o_que_olhar") or [],
                                             "analises": [x for x in info_setor.get("analises") or [] if x.get("ticker") == ticker],
                                             "limites_sinais": limites},
             "indicadores_tri": ind_tri, "demonstrativo": demonstrativo_trimestral(res, ap_hist, mensal, renda),
 "mensal": mensal, "composicao": comp_fundo, "trimestral": tri,
             "imoveis": imoveis, "imoveis_data": ult_data, "setores_inquilinos": setores, "setores_data": setores_data, "carteira": carteira,
             "preco": {"valor": preco, "data": data_preco, "fonte": fonte_preco,
                       "liquidez": _r(neg["liquidez"], 0) if neg else None, "negocios": neg["negocios"] if neg else None,
                       "negocios_dia": _r(neg["negocios_dia"], 0) if neg else None},
             "cotacao": {"datas": cotacao_y.get("datas") or [], "fechamento": cotacao_y.get("fechamento") or []},
             "rendimentos": rendimentos, "amortizacoes": (oficial or {}).get("amortizacoes") or [], "fonte_dy": fonte_dy,
             "avisos": avisos}
    pi = preco_imp or {}
    cap_ok, m2_ok = pi.get("cap_valido"), pi.get("m2_valido")
    linha = {"ticker": ticker, "cnpj": cnpj, "nome": cadastro["nome"], "segmento": cadastro["segmento"], "setor": setor, "gestor": cadastro["gestor"],
             "cap_implicito": pi.get("cap_implicito") if cap_ok else None, "cap_laudo": pi.get("cap_laudo") if cap_ok else None,
             "m2_implicito": pi.get("m2_implicito") if m2_ok else None, "alerta_preco": bool(pi.get("alertas")),
             "passivo_ativo": pi.get("passivo_ativo"), "administrador": cadastro["administrador"],
             "gestao": cadastro["gestao"], "mandato": cadastro["mandato"], "preco": preco, "data_preco": data_preco, "fonte_preco": fonte_preco,
             "vp_cota": vp, "pvp": _r(preco / vp, 4) if preco and vp else None,
             "dy12": _r(r12 / preco * 100, 2) if r12 is not None and preco else None,
             "ult_rend": ult_rend[1] if ult_rend else None, "ult_rend_data": ult_rend[0] if ult_rend else None,
             "ult_rend_pagamento": ult_rend[3] if ult_rend else None, "fonte_dy": fonte_dy,
             "pl": mensal["pl"][u] if u >= 0 else None, "valor_mercado": _r(preco * cotas, 0) if preco and cotas else None,
             "cotistas": mensal["cotistas"][u] if u >= 0 else None, "liquidez": _r(neg["liquidez"], 0) if neg else None,
             "vacancia": t.get("vacancia_fisica"), "inadimplencia": t.get("inadimplencia"), "imoveis": t.get("imoveis"), "area": t.get("area"),
             "mes_ref": mensal["datas"][u] if u >= 0 else None, "tri_ref": t.get("data"),
             "aviso_vacancia": any(a["tipo"] == "vacancia_invertida" for a in avisos), "avisos": len(avisos)}
    # números de hoje que entram nas medianas do setor do Resumo (spread com a NTN-B de hoje; cobertura e receita vencendo do último trimestre)
    ult_tri = lambda k: next((v for v in reversed((ind_tri or {}).get(k) or []) if v is not None), None)  # noqa: E731
    linha["spread"] = _r(linha["dy12"] - ntnb["taxa"], 2) if linha["dy12"] is not None and ntnb else None
    linha["divida_ativo"] = pi.get("divida_ativo")
    linha["cobertura"] = ult_tri("cobertura")
    linha["cobertura_recorrente"] = ult_tri("cobertura_recorrente")
    k = contratos(cpl)
    linha["vencendo_12m"] = _r(sum(v or 0 for f_, v in k["vencimentos"] if f_ in ("até 3 meses", "3 a 6 meses", "6 a 9 meses", "9 a 12 meses")), 2)         if k and k["vencimentos"] else None
    fundo["resumo"] = linha
    return fundo, linha


def checar_fundo(imoveis, mensal):
    """Inconsistências no que a administradora informou à CVM. O número continua igual ao da fonte; o site mostra o aviso
    e a vacância marcada fica fora das medianas."""
    avisos = []
    com_receita = [i for i in imoveis if (i["receita"] or 0) > 0 and i["vacancia"] is not None]
    if com_receita and all(i["vacancia"] >= 80 for i in com_receita):
        avisos.append({"tipo": "vacancia_invertida", "texto": "Todos os imóveis que geram receita aparecem com vacância de 80% ou mais: "
                       "a administradora parece ter informado a taxa de ocupação no campo de vacância do informe trimestral."})
    if any((i["vacancia"] or 0) > 100 or (i["inadimplencia"] or 0) > 100 for i in imoveis):
        avisos.append({"tipo": "percentual_acima_100", "texto": "Há imóvel com vacância ou inadimplência acima de 100% no informe trimestral."})
    soma = sum(i["receita"] or 0 for i in imoveis)
    if imoveis and soma > 101:
        avisos.append({"tipo": "receita_acima_100", "texto": f"A participação dos imóveis na receita soma {soma:.1f}% no informe trimestral."})
    pl, cotas = mensal["pl"], mensal["cotas"]
    for k in range(1, len(pl)):
        if pl[k] and pl[k - 1] and cotas[k] and cotas[k - 1] and cotas[k] == cotas[k - 1] and abs(pl[k] / pl[k - 1] - 1) > 0.3:
            avisos.append({"tipo": "salto_pl", "texto": f"Patrimônio líquido variou {(pl[k] / pl[k - 1] - 1) * 100:+.0f}% em "
                           f"{mensal['datas'][k][:7]} sem mudança no número de cotas (informe mensal): pode ser reavaliação dos imóveis "
                           "(laudo), venda de imóvel ou erro no informe."})
    return avisos


# ---------------- Excel ----------------
def exportar_fundo(f):
    DIR_XLSX.mkdir(parents=True, exist_ok=True)
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as w:
        pd.DataFrame([f["cadastro"]]).T.rename(columns={0: "valor"}).to_excel(w, sheet_name="Cadastro")
        pd.DataFrame(f["mensal"]).rename(columns={
            "datas": "data", "pl": "patrimonio_liquido", "vp_cota": "valor_patrimonial_cota", "dy_mes": "dy_mes_%",
            "rent_efetiva": "rentabilidade_efetiva_%", "rent_patrimonial": "rentabilidade_patrimonial_%", "taxa_adm": "taxa_adm_%",
            "amortizacao": "amortizacao_%"}).to_excel(w, sheet_name="Informe mensal (CVM)", index=False)
        pd.DataFrame(f["trimestral"]).to_excel(w, sheet_name="Vacância e inadimplência", index=False)
        if f.get("renda"):
            pd.DataFrame(f["renda"]).to_excel(w, sheet_name="Renda trimestral (CVM)", index=False)
        if f.get("precificacao"):
            pd.DataFrame([f["precificacao"]]).T.rename(columns={0: "valor"}).to_excel(w, sheet_name="Preço implícito (cálculo)")
        if f.get("contratos") and f["contratos"]["vencimentos"]:
            pd.DataFrame(f["contratos"]["vencimentos"] + [["indexador " + k, v] for k, v in f["contratos"]["indexadores"]],
                         columns=["item", "%_receita"]).to_excel(w, sheet_name="Contratos", index=False)
        pd.DataFrame(f["imoveis"]).drop(columns=["setores", "vac_hist", "hist", "laudo_hist"], errors="ignore").to_excel(w, sheet_name=f"Imóveis {f['imoveis_data']}"[:31], index=False)
        pd.DataFrame(f["setores_inquilinos"], columns=["setor", "%_receita"]).to_excel(w, sheet_name="Locatários por setor", index=False)
        pd.DataFrame(f["rendimentos"], columns=["data_com_ou_ex", "rendimento_por_cota", "fonte", "pagamento"]).to_excel(
            w, sheet_name="Rendimentos", index=False)
        pd.DataFrame({"data": f["cotacao"]["datas"], "fechamento": f["cotacao"]["fechamento"]}).to_excel(w, sheet_name="Cotação semanal (Yahoo)", index=False)
    (DIR_XLSX / f"{f['cadastro']['ticker']}.xlsx").write_bytes(buf.getvalue())


def exportar_secao(saida):
    if not saida["fundos"]:
        return
    ARQ_XLSX.parent.mkdir(parents=True, exist_ok=True)
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as w:
        pd.DataFrame(saida["fundos"]).to_excel(w, sheet_name="Planilhão", index=False)
        pd.DataFrame(saida["segmentos"]).to_excel(w, sheet_name="Segmentos (medianas)", index=False)
        pd.DataFrame([{"fonte": k, "descricao": v} for k, v in saida["fontes"].items()] +
                     [{"fonte": "gerado_em", "descricao": saida["gerado_em"]}]).to_excel(w, sheet_name="Fontes", index=False)
    ARQ_XLSX.write_bytes(buf.getvalue())


if __name__ == "__main__":
    sys.exit(1 if gerar() and not ARQ.exists() else 0)
