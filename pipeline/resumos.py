"""
Resumos aprofundados das empresas acompanhadas (opção 1 da Fase B).

Cada resumo é um arquivo Markdown versionado em conteudo/resumos/{TICKER}.md, escrito
sob demanda (a pedido do usuário) a partir do Formulário de Referência e de outros
documentos. Este módulo só converte para o site: site/dados/resumos/{id}.json.

Formato do .md: primeira linha "# Título"; linha opcional "Atualizado em: AAAA-MM-DD";
"## Seção", parágrafos, listas com "- " e **negrito**.
Também converte as linhas do tempo da trajetória (conteudo/trajetorias/{TICKER}.md → site/dados/trajetorias/{id}.json),
resumos do Histórico do Formulário de Referência escritos com IA no chat de Ações. Formato do .md: "Fonte: ...",
"Atualizado em: AAAA-MM-DD" e um evento por linha "- <data> | <texto com **negrito**>", em ordem cronológica.
E os resumos da subseção Negócio (conteudo/negocio/{TICKER}.md → site/dados/negocio_ia/{id}.json), em blocos "## Título":
"Unidades de negócio" (linhas "- unidade | o que vende | para quem"), "Receita e resultado por segmento" (linha "Anos: 2025 | 2024" e linhas
"- segmento | receita ano | receita ano anterior | resultado ano | resultado ano anterior", em R$ mil, como no formulário),
"Onde produz" (linhas "- país ISO | cidade | tipo | latitude | longitude | situação | descrição"), "Receita por país"
(linha "Anos:" e linhas "- ISO ou região/outros/total | nome | valor ano | valor ano anterior", em R$ mil), tabelas simples
(linha "Colunas: a | b | c" e linhas "- a | b | c") e os demais em texto. O Plano de negócios (conteudo/plano/{TICKER}.md →
site/dados/plano_ia/{id}.json) usa o mesmo formato.
Uso: py -m pipeline.resumos
"""

import html
import json
import re

from pipeline import DIR_DADOS_SITE, RAIZ

DIR_FONTE = RAIZ / "conteudo" / "resumos"
DIR_SITE = DIR_DADOS_SITE / "resumos"
DIR_FONTE_TRAJ = RAIZ / "conteudo" / "trajetorias"
DIR_SITE_TRAJ = DIR_DADOS_SITE / "trajetorias"
DIR_FONTE_NEG = RAIZ / "conteudo" / "negocio"
DIR_SITE_NEG = DIR_DADOS_SITE / "negocio_ia"
# subseções da aba Negócio escritas em blocos: pasta em conteudo/ → pasta em site/dados/
PASTAS_BLOCOS = {"negocio": "negocio_ia", "plano": "plano_ia", "clientes": "clientes_ia", "riscos": "riscos_ia", "governanca": "governanca_ia",
                 "diretores": "diretores_ia", "remuneracao": "remuneracao_ia", "comentarios": "comentarios_ia"}


def _inline(texto):
    t = html.escape(texto)
    return re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)


def markdown_para_html(md):
    titulo, atualizado, partes, lista, paragrafo = None, None, [], [], []

    def fechar():
        if paragrafo:
            partes.append(f"<p>{_inline(' '.join(paragrafo))}</p>")
            paragrafo.clear()
        if lista:
            partes.append("<ul>" + "".join(f"<li>{_inline(i)}</li>" for i in lista) + "</ul>")
            lista.clear()

    for linha in md.splitlines():
        l = linha.strip()
        if not l:
            fechar()
        elif l.startswith("# ") and titulo is None:
            titulo = l[2:].strip()
        elif l.lower().startswith("atualizado em:"):
            atualizado = l.split(":", 1)[1].strip()
        elif l.startswith("### "):
            fechar()
            partes.append(f"<h4>{_inline(l[4:])}</h4>")
        elif l.startswith("## "):
            fechar()
            partes.append(f"<h3>{_inline(l[3:])}</h3>")
        elif l.startswith(("- ", "* ")):
            if paragrafo:
                fechar()
            lista.append(l[2:])
        else:
            if lista:
                fechar()
            paragrafo.append(l)
    fechar()
    return titulo, atualizado, "\n".join(partes)


def gerar():
    DIR_SITE.mkdir(parents=True, exist_ok=True)
    gerados = set()
    for arq in sorted(DIR_FONTE.glob("*.md")) if DIR_FONTE.exists() else []:
        id_ = arq.stem.upper()
        titulo, atualizado, corpo = markdown_para_html(arq.read_text(encoding="utf-8"))
        (DIR_SITE / f"{id_}.json").write_text(json.dumps(
            {"id": id_, "titulo": titulo, "atualizado": atualizado, "html": corpo},
            ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        gerados.add(f"{id_}.json")
    for velho in DIR_SITE.glob("*.json"):  # resumo apagado da pasta conteudo/ sai do site
        if velho.name not in gerados:
            velho.unlink()
    print(f"✅ resumos aprofundados: {len(gerados)}")
    print(f"✅ linhas do tempo da trajetória: {gerar_trajetorias()}")
    print(f"✅ resumos da subseção Negócio: {gerar_negocios()}")
    return len(gerados)


def trajetoria_de_md(md):
    fonte, atualizado, eventos = None, None, []
    for linha in md.splitlines():
        l = linha.strip()
        if l.lower().startswith("fonte:"):
            fonte = l.split(":", 1)[1].strip()
        elif l.lower().startswith("atualizado em:"):
            atualizado = l.split(":", 1)[1].strip()
        elif l.startswith("- ") and "|" in l:
            data, texto = l[2:].split("|", 1)
            eventos.append({"data": data.strip(), "html": _inline(texto.strip())})
    return {"fonte": fonte, "atualizado": atualizado, "eventos": eventos}


def gerar_trajetorias():
    DIR_SITE_TRAJ.mkdir(parents=True, exist_ok=True)
    gerados = set()
    for arq in sorted(DIR_FONTE_TRAJ.glob("*.md")) if DIR_FONTE_TRAJ.exists() else []:
        id_ = arq.stem.upper()
        traj = trajetoria_de_md(arq.read_text(encoding="utf-8"))
        if not traj["eventos"]:
            continue
        (DIR_SITE_TRAJ / f"{id_}.json").write_text(json.dumps({"id": id_, **traj}, ensure_ascii=False, separators=(",", ":")),
                                                   encoding="utf-8")
        gerados.add(f"{id_}.json")
    for velho in DIR_SITE_TRAJ.glob("*.json"):  # trajetória apagada de conteudo/ sai do site
        if velho.name not in gerados:
            velho.unlink()
    return len(gerados)



def _celulas(linha):
    return [c.strip() for c in linha[2:].split("|")]


def negocio_de_md(md):
    fonte, atualizado, blocos, atual = None, None, [], None
    for linha in md.splitlines():
        l = linha.strip()
        if l.startswith("# ") and not blocos and atual is None:
            continue
        if atual is None and l.lower().startswith("fonte:"):
            fonte = l.split(":", 1)[1].strip()
        elif atual is None and l.lower().startswith("atualizado em:"):
            atualizado = l.split(":", 1)[1].strip()
        elif l.startswith("## "):
            atual = {"titulo": l[3:].strip(), "linhas": []}
            blocos.append(atual)
        elif atual is not None:
            atual["linhas"].append(linha)
    saida = []
    for b in blocos:
        titulo, linhas = b["titulo"], b["linhas"]
        tabela = [_celulas(l.strip()) for l in linhas if l.strip().startswith("- ") and "|" in l]
        resto = "\n".join(l for l in linhas if not (l.strip().startswith("- ") and "|" in l))
        bloco = {"titulo": titulo}
        colunas = next((l.split(":", 1)[1] for l in linhas if l.strip().lower().startswith("colunas:")), None)
        pessoas = next((l.split(":", 1)[1] for l in linhas if l.strip().lower().startswith("pessoas:")), None)
        anos = next((l.split(":", 1)[1] for l in linhas if l.strip().lower().startswith("anos:")), "")
        sem_meta = "\n".join(l for l in resto.splitlines() if not l.strip().lower().startswith(("colunas:", "anos:")))
        if titulo == "Currículos":
            # "### Nome", "Formação: ...", "- período | empresa | cargo e feitos", "Destaques: ..." (abre em janela no site)
            pessoas_cv, nota = [], []
            for l in linhas:
                t = l.strip()
                if t.startswith("### "):
                    pessoas_cv.append({"nome": t[4:].strip(), "formacao": "", "itens": [], "destaques": ""})
                elif not pessoas_cv:
                    if t: nota.append(t)
                elif t.lower().startswith("formação:"):
                    pessoas_cv[-1]["formacao"] = _inline(t.split(":", 1)[1].strip())
                elif t.lower().startswith("destaques:"):
                    pessoas_cv[-1]["destaques"] = _inline(t.split(":", 1)[1].strip())
                elif t.startswith("- ") and "|" in t:
                    pessoas_cv[-1]["itens"].append([_inline(c) for c in _celulas(t)])
            bloco.update(tipo="curriculos", pessoas=pessoas_cv)
            resto = "\n".join(nota)
        elif pessoas is not None:
            # lista enxuta de pessoas: "Pessoas: Nome | Cargo | Desde" e uma linha "- ..." por pessoa
            bloco.update(tipo="pessoas", campos=[c.strip() for c in pessoas.split("|")],
                         linhas=[[_inline(c) for c in t] for t in tabela])
            resto = "\n".join(l for l in sem_meta.splitlines() if not l.strip().lower().startswith("pessoas:"))
        elif colunas is not None:
            bloco.update(tipo="tabela", colunas=[_inline(c.strip()) for c in colunas.split("|")],
                         linhas=[[_inline(c) for c in t] for t in tabela])
            resto = sem_meta
        elif titulo == "Receita por país":
            bloco.update(tipo="paises", anos=[a.strip() for a in anos.split("|") if a.strip()],
                         linhas=[{"codigo": t[0], "nome": t[1], "valores": [int(v) for v in t[2:4]]} for t in tabela])
            resto = sem_meta
        elif titulo == "Unidades de negócio":
            bloco.update(tipo="unidades", linhas=[[_inline(c) for c in t] for t in tabela])
        elif titulo == "Receita e resultado por segmento":
            anos = next((l.split(":", 1)[1] for l in linhas if l.strip().lower().startswith("anos:")), "")
            resto = "\n".join(l for l in resto.splitlines() if not l.strip().lower().startswith("anos:"))
            bloco.update(tipo="segmentos", anos=[a.strip() for a in anos.split("|") if a.strip()],
                         linhas=[{"segmento": t[0], "valores": [int(v) for v in t[1:5]]} for t in tabela])
        elif titulo in ("Onde produz", "Onde estão os shoppings"):  # mapa de unidades (fábricas, shoppings...)
            bloco.update(tipo="mapa", pontos=[{"pais": t[0], "cidade": t[1], "tipo": t[2], "lat": float(t[3]), "lon": float(t[4]),
                                               "situacao": t[5], "html": _inline(t[6])} for t in tabela])
        else:
            bloco["tipo"] = "texto"
            resto = linhas and "\n".join(linhas) or ""
        bloco["html"] = markdown_para_html(resto)[2] if resto.strip() else ""
        saida.append(bloco)
    return {"fonte": fonte, "atualizado": atualizado, "blocos": saida}


def gerar_negocios():
    total = 0
    for fonte, destino in PASTAS_BLOCOS.items():
        dir_fonte, dir_site = RAIZ / "conteudo" / fonte, DIR_DADOS_SITE / destino
        dir_site.mkdir(parents=True, exist_ok=True)
        gerados = set()
        for arq in sorted(dir_fonte.glob("*.md")) if dir_fonte.exists() else []:
            id_ = arq.stem.upper()
            neg = negocio_de_md(arq.read_text(encoding="utf-8"))
            (dir_site / f"{id_}.json").write_text(json.dumps({"id": id_, **neg}, ensure_ascii=False, separators=(",", ":")),
                                                  encoding="utf-8")
            gerados.add(f"{id_}.json")
        for velho in dir_site.glob("*.json"):  # resumo apagado de conteudo/ sai do site
            if velho.name not in gerados:
                velho.unlink()
        total += len(gerados)
    return total

if __name__ == "__main__":
    gerar()
