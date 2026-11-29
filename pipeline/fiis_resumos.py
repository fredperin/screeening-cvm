"""
Resumos dos documentos dos FIIs acompanhados (fatos relevantes, comunicados, assembleias, regulamento, ofertas) para o Histórico e o
Acompanhamento.

Os resumos são escritos com IA no chat de FIIs (skill fiis, guia `.claude/skills/fiis/resumos.md`) e guardados em
`secoes/fiis/resumos/{TICKER}.json` → {"documentos": {"<id do documento>": {"resumo": "...", "data": "AAAA-MM-DD", "tipo": "...",
"refs": ["AAAA-MM-DD ..."]}}}. O pipeline (`pipeline/fiis.py`) só lê esse arquivo e junta cada resumo ao acontecimento do Histórico;
documento sem resumo aparece como "sem resumo ainda".

Uso no chat (lista os documentos ainda sem resumo, com o texto de cada um, para resumir):
  py -m pipeline.fiis_resumos HGLG11 2026            documentos de 2026 sem resumo
  py -m pipeline.fiis_resumos HGLG11 2026 --todos    inclusive os já resumidos
  py -m pipeline.fiis_resumos HGLG11 2026 --max 4000 limite de caracteres de texto por documento (padrão 3500)
"""

import base64
import json
import logging
import re
import sys
from pathlib import Path

import requests

from pipeline import DIR_DADOS_SITE, DIR_INTERMEDIARIO

RAIZ = Path(__file__).resolve().parents[1]
DIR_RESUMOS = RAIZ / "secoes" / "fiis" / "resumos"
DIR_PDF = DIR_INTERMEDIARIO / "fiis" / "documentos_pdf"
URL_DOC = "https://fnet.bmfbovespa.com.br/fnet/publico/downloadDocumento?id={id}"
CABECALHO = {"User-Agent": "Mozilla/5.0 (R.V. Mapp; dados abertos)"}
# documentos que viram acontecimento do Histórico (o mesmo critério de pipeline/fiis.py, DOC_EVENTOS)
RESUMIR = r"^fato relevante|^comunicado|^assembleia|^regulamento|altera[cç][aã]o do regulamento|emiss[aã]o de cotas|an[uú]ncio de (in[ií]cio|encerramento)"


def carregar(ticker):
    try:
        return json.loads((DIR_RESUMOS / f"{ticker}.json").read_text(encoding="utf-8")).get("documentos") or {}
    except (OSError, ValueError):
        return {}


def texto_documento(id_doc, max_paginas=12):
    """Texto do documento do Fundos.NET (PDF; às vezes vem em base64 ou como HTML/XML). Cópia local do arquivo, baixado uma vez."""
    import pypdf
    logging.getLogger("pypdf").setLevel(logging.ERROR)
    DIR_PDF.mkdir(parents=True, exist_ok=True)
    arq = DIR_PDF / f"{id_doc}.bin"
    if not arq.exists():
        r = requests.get(URL_DOC.format(id=id_doc), headers=CABECALHO, timeout=120)
        r.raise_for_status()
        conteudo = r.content
        if not conteudo.lstrip().startswith((b"%PDF", b"<")):
            try:
                conteudo = base64.b64decode(conteudo)
            except ValueError:
                pass
        arq.write_bytes(conteudo)
    dados = arq.read_bytes()
    if dados.lstrip().startswith(b"%PDF"):
        import io
        leitor = pypdf.PdfReader(io.BytesIO(dados))
        texto = "\n".join((p.extract_text() or "") for p in leitor.pages[:max_paginas])
    else:
        texto = re.sub(r"<[^>]+>", " ", dados.decode("utf-8", "replace"))
    return re.sub(r"[ \t]+", " ", re.sub(r"\n\s*\n+", "\n", texto)).strip()


RUIDO = [r"docusign envelope id[^\n]*", r"corporativo \| interno", r"^\s*(gestor|administrador e|escriturador|atenciosamente,?|v\d{3})\s*$",
         r",?\s*inscrit[oa]s? no (cnpj|cadastro)[^,;)]*", r",?\s*com sede (na|no|em)[^;]*?(cep[^,]*,|,\s*(?=inscrit|neste|na qualidade))",
         r"devidamente autorizad[oa][^,]*?ato declarat[óo]rio[^,]*,( de [^,]*,)?", r"conforme alterada", r"\(“[^”]{1,40}”\)"]


def essencial(texto, limite=3000):
    """Texto sem a parte repetitiva (qualificação das partes, endereços, avisos em maiúsculas), com o começo, as frases que trazem
    valores (R$, %, m², cap rate, prazos) e o fim (atas trazem o resultado no fim)."""
    t = texto
    for p in RUIDO:
        t = re.sub(p, " ", t, flags=re.I | re.M)
    frases = [f.strip() for f in re.split(r"(?<=[.;:])\s+|\n", t) if f.strip()]
    frases = [f for f in frases if not (len(f) > 50 and sum(c.isupper() for c in f) / max(1, sum(c.isalpha() for c in f)) > 0.8)]
    texto_limpo = " ".join(frases)
    if len(texto_limpo) <= limite:
        return texto_limpo
    inicio = texto_limpo[: int(limite * 0.45)]
    fim = texto_limpo[-int(limite * 0.2):]
    meio = [f for f in frases if re.search(r"R\$|%|m²|cap rate|aprovad|reprovad|alugu|locat|prazo|vencimento|venda|aquisi", f, re.I)
            and f not in inicio and f not in fim]
    extra, total = [], 0
    for f in meio:
        if total + len(f) > limite * 0.35:
            break
        extra.append(f)
        total += len(f)
    return f"{inicio} […] {' '.join(extra)} […] {fim}"


DIR_ACOMP = RAIZ / "secoes" / "fiis" / "acompanhamento"
PAGINAS_RELATORIO = r"coment[aá]rios? d[ao]s? gest|coment[aá]rio do gestor|destaques do m[eê]s|principais atualiza|palavra do gestor"


def carregar_acompanhamento(ticker):
    try:
        return json.loads((DIR_ACOMP / f"{ticker}.json").read_text(encoding="utf-8")).get("meses") or {}
    except (OSError, ValueError):
        return {}


def texto_relatorio(id_doc, limite=9000):
    """Páginas do relatório gerencial com comentários da gestão, indicadores, resultado e locações (sem panorama de mercado)."""
    import io
    import pypdf
    texto_documento(id_doc)  # garante o arquivo local
    dados = (DIR_PDF / f"{id_doc}.bin").read_bytes()
    if not dados.lstrip().startswith(b"%PDF"):
        return essencial(texto_documento(id_doc), limite)
    paginas = [(p.extract_text() or "") for p in pypdf.PdfReader(io.BytesIO(dados)).pages]
    fora = r"panorama|cen[aá]rio de fiis|cen[aá]rio macro|gloss[aá]rio"
    marcadas = [i for i, t in enumerate(paginas) if re.search(PAGINAS_RELATORIO, t, re.I) and not re.search(fora, t[:400], re.I)]
    # formato CSHG (até jul/2024): o comentário do gestor começa na pág. 2 e continua na seguinte, sem título
    if re.search(r"\bCSHG\b", " ".join(paginas[:2])):
        marcadas = sorted(set(marcadas) | {i + 1 for i in marcadas if i + 1 < len(paginas) and not re.search(fora, paginas[i + 1], re.I)})
    escolhidas = [paginas[i] for i in marcadas]
    t = re.sub(r"\s+", " ", " || ".join(escolhidas or paginas[:6]))
    t = re.sub(r"Os avisos obrigatórios \(disclaimers\).*?Database: [\d/]+\)\.\s*\d*\s*-?", " ", t)
    return t[:limite]


def relatorios(ticker, ano, todos=False):
    f = json.loads((DIR_DADOS_SITE / "fiis" / f"{ticker}.json").read_text(encoding="utf-8"))
    feitos = carregar_acompanhamento(ticker)
    docs = [d for d in f.get("documentos") or [] if re.search(r"relat[óo]rio gerencial", d.get("tipo") or "", re.I)
            and (d.get("referencia") or d.get("data") or "").startswith(str(ano)) and (not d.get("status") or re.match(r"ativo", d["status"], re.I))]
    docs = sorted(docs, key=lambda x: x.get("referencia") or x.get("data") or "")
    return [d for d in docs if todos or (d.get("referencia") or "")[:7] not in feitos]


def pendentes(ticker, ano, todos=False):
    f = json.loads((DIR_DADOS_SITE / "fiis" / f"{ticker}.json").read_text(encoding="utf-8"))
    feitos = carregar(ticker)
    docs = [d for d in f.get("documentos") or [] if (d.get("data") or "").startswith(str(ano))
            and (not d.get("status") or re.match(r"ativo", d["status"], re.I))
            and re.search(RESUMIR, f"{d.get('categoria', '')} {d.get('tipo', '')}", re.I)]
    return [d for d in sorted(docs, key=lambda x: x.get("data") or "") if todos or str(d["id"]) not in feitos]


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    limite = int(sys.argv[sys.argv.index("--max") + 1]) if "--max" in sys.argv else 3500
    args = [a for a in args if a != str(limite)]
    tk, ano = args[0], args[1]
    if "--relatorios" in sys.argv:  # relatórios gerenciais do ano ainda sem resumo no Acompanhamento
        lista = relatorios(tk, ano, "--todos" in sys.argv)
        print(f"{tk} {ano}: {len(lista)} relatório(s) gerencial(is) a resumir")
        for d in lista:
            try:
                t = texto_relatorio(d["id"], limite if "--max" in sys.argv else 9000)
            except Exception as e:  # noqa: BLE001
                t = f"(não lido: {e!r})"
            print(f"\n##### {d['id']} | ref {d.get('referencia')} | entregue {d['data'][:10]}\n{t}")
        sys.exit(0)
    lista = pendentes(tk, ano, "--todos" in sys.argv)
    print(f"{tk} {ano}: {len(lista)} documento(s) a resumir")
    for d in lista:
        try:
            t = texto_documento(d["id"])
        except Exception as e:  # noqa: BLE001
            t = f"(não lido: {e!r})"
        t = essencial(t, limite)
        print(f"\n##### {d['id']} | {d['data'][:10]} | {d['categoria']} | {d.get('tipo') or ''} | ref {d.get('referencia') or ''}\n{t}")
