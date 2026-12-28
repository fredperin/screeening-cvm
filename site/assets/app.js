"use strict";

/* ============ utilidades ============ */
const COR = {
  ambar: "#f0b429", verde: "#3fb950", vermelho: "#f85149", azul: "#388bfd", ciano: "#39c5cf",
  roxo: "#a371f7", cinza: "#8b949e", texto: "#c9d1d9", borda: "#263040", grade: "#1b2430",
};
const PALETA_DATAS = ["#f0b429", "#39c5cf", "#a371f7", "#3fb950", "#8b949e", "#db61a2"];
const cache = {};
const graficos = [];
const app = document.getElementById("app");

const ARQUIVOS_PAGINA = new Set();  // arquivos de dados usados pela tela aberta (para o ⓘ dizer de onde vem cada gráfico)
async function dados(caminho) {
  if (caminho !== "dados/atualizacoes.json") ARQUIVOS_PAGINA.add(caminho);
  if (!cache[caminho]) {
    cache[caminho] = fetch(caminho, { cache: "no-cache" }).then((r) => {
      if (!r.ok) throw new Error(`${caminho}: HTTP ${r.status}`);
      return r.json();
    });
  }
  return cache[caminho];
}

const num = (v, casas = 1) =>
  v == null || !isFinite(v) ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

let MOEDA = "R$";  // as páginas das empresas do Mundo trocam para US$ (volta a R$ a cada navegação)
function reais(v, casas = 1) {
  if (v == null || !isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a >= 1e12) return `${MOEDA} ${num(v / 1e12, casas)} tri`;
  if (a >= 1e9) return `${MOEDA} ${num(v / 1e9, casas)} bi`;
  if (a >= 1e6) return `${MOEDA} ${num(v / 1e6, casas)} mi`;
  if (a >= 1e3) return `${MOEDA} ${num(v / 1e3, casas)} mil`;
  return `${MOEDA} ${num(v, 2)}`;
}
const pct = (v, casas = 1) => (v == null || !isFinite(v) ? "—" : `${num(v * 100, casas)}%`);
const pctPronto = (v, casas = 2) => (v == null || !isFinite(v) ? "—" : `${num(v, casas)}%`);
const vezes = (v) => (v == null || !isFinite(v) ? "—" : `${num(v, 2)}x`);
const classeSinal = (v) => (v == null ? "" : v >= 0 ? "pos" : "neg");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBR = (iso) => (iso ? iso.split("-").reverse().join("/") : "—");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function rotuloPeriodo(iso, visao, mesFim = 12) {
  const [a, m] = iso.split("-").map(Number);
  if (visao === "anual") return mesFim === 12 ? String(a) : `${MESES[m - 1]}/${String(a).slice(2)}`;
  return `${MESES[m - 1]}/${String(a).slice(2)}`;
}

function limparGraficos() {
  while (graficos.length) graficos.pop().dispose();
}
window.addEventListener("resize", () => graficos.forEach((g) => g.resize()));

/* ============ gráficos ============ */
function eixoValor(tipo, posicao) {
  const fmt = {
    reais: (v) => (v === 0 ? "0" : reais(v, 0).replace(`${MOEDA} `, "")),
    pct: (v) => `${num(v * 100, 0)}%`,
    pctPronto: (v) => `${num(v, 1)}%`,
    vezes: (v) => `${num(v, 1)}x`,
    preco: (v) => num(v, 2),
    numero: (v) => num(v, 2),
    inteiro: (v) => num(v, 0),
  }[tipo];
  return {
    type: "value", position: posicao,
    axisLabel: { color: COR.cinza, formatter: fmt, fontFamily: "JetBrains Mono" },
    splitLine: { show: posicao === "left", lineStyle: { color: COR.grade } },
    axisLine: { show: true, lineStyle: { color: COR.borda } }, scale: tipo !== "reais",
  };
}

function formatar(tipo, v) {
  return { reais: reais, pct: pct, pctPronto: pctPronto, vezes: vezes, preco: (x) => num(x, 2), numero: (x) => num(x, 2), inteiro: (x) => num(x, 0) }[tipo](v);
}

/**
 * series: [{nome, valores, tipo:"bar"|"line", eixo:"esq"|"dir", cor}]
 * eixoEsq/eixoDir: "reais" | "pct" | "pctPronto" | "vezes" | "preco"
 */
function grafico(el, { rotulos, series, eixoEsq = "reais", eixoDir = null, xTempo = false, xNome = null, degrau = false,
  janela = 24, inicioTempo = null, deslizante = false, limitesEsq = null, detalhe = null, faixa = null, media = false, semLegendaValor = false, semLegenda = false, compacto = false }) {
  // último valor de cada série: na legenda (até 6 séries) e na ponta da linha só quando há até 3 linhas que terminam afastadas
  const ultimoDe = (s) => { for (let i = s.valores.length - 1; i >= 0; i--) { const x = s.valores[i], v = Array.isArray(x) ? x[1] : x; if (v != null && isFinite(v)) return v; } return null; };
  const ultimos = series.map(ultimoDe), fmtS = (s, v) => formatar(s.eixo === "dir" ? eixoDir : eixoEsq, v);
  const linhas = series.map((s, j) => j).filter((j) => series[j].tipo === "line" && !series[j].area && ultimos[j] != null && series[j].eixo !== "dir");
  let rotuloFim = !compacto && xTempo && linhas.length >= 1 && linhas.length <= 3 && series.length <= 3;
  if (rotuloFim && linhas.length > 1) {
    const todos = linhas.flatMap((j) => series[j].valores.map((x) => (Array.isArray(x) ? x[1] : x))).filter((v) => v != null && isFinite(v));
    const faixaY = Math.max(...todos) - Math.min(...todos) || 1, fins = linhas.map((j) => ultimos[j]).sort((a, b) => a - b);
    rotuloFim = fins.every((v, i) => i === 0 || (v - fins[i - 1]) / faixaY > 0.07);
  }
  const legendaValor = !semLegendaValor && series.length <= 6;
  const mm = media && series.length ? marcasMedia(series[0].valores) : null;
  // a faixa da meta vai na série de 12 meses (quando houver barras mensais no outro eixo) ou na primeira
  const jFaixa = faixa ? Math.max(0, series.findIndex((s) => /12/.test(s.nome))) : -1;
  const g = echarts.init(el, null, { renderer: "canvas" });
  graficos.push(g);
  const eixosY = [{ ...eixoValor(eixoEsq, "left"), ...(limitesEsq ? { min: limitesEsq[0], max: limitesEsq[1], scale: false } : {}) }];
  if (eixoDir) eixosY.push(eixoValor(eixoDir, "right"));
  g.setOption({
    backgroundColor: "transparent",
    textStyle: { fontFamily: "JetBrains Mono" },
    grid: compacto ? { left: 42, right: 10, top: 10, bottom: 24 } : { left: 64, right: (eixoDir ? 64 : 24) + (rotuloFim ? 58 : 0), top: semLegenda ? 12 : 36, bottom: deslizante ? 70 : 48 },
    legend: { show: !semLegenda, top: 0, type: "scroll", textStyle: { color: COR.texto, fontSize: 11 }, itemHeight: 8, itemGap: 14, pageTextStyle: { color: COR.cinza },
      formatter: (nome) => { const j = series.findIndex((s) => s.nome === nome); return legendaValor && j >= 0 && ultimos[j] != null ? `${nome} · ${fmtS(series[j], ultimos[j])}` : nome; } },
    tooltip: {
      trigger: "axis", backgroundColor: "#151c25", borderColor: COR.borda, textStyle: { color: COR.texto, fontSize: 12 },
      valueFormatter: undefined,
      formatter: (itens) => {
        const cab = xTempo ? dataBR(new Date(itens[0].axisValue).toISOString().slice(0, 10)) : itens[0].axisValueLabel;
        // do maior para o menor valor; sem valor no ponto, no fim
        const valorDe = (i) => { const v = Array.isArray(i.value) ? i.value[1] : i.value; return v == null || !isFinite(v) ? -Infinity : Number(v); };
        itens = [...itens].sort((a, b) => valorDe(b) - valorDe(a));
        return [cab, ...itens.map((i) => {
          const s = series[i.seriesIndex];
          const v = Array.isArray(i.value) ? i.value[1] : i.value;
          return `${i.marker} ${s.nome}: <b>${formatar(s.eixo === "dir" ? eixoDir : eixoEsq, v)}</b>${detalhe ? detalhe(i.seriesIndex, i.dataIndex) : ""}`;
        })].join("<br>");
      },
    },
    xAxis: xTempo
      ? { type: "time", ...(compacto ? { splitNumber: 3 } : {}), axisLabel: { color: COR.cinza, hideOverlap: true }, axisLine: { lineStyle: { color: COR.borda } }, splitLine: { show: false } }
      : xNome
        ? { type: "value", name: xNome, nameLocation: "middle", nameGap: 28, nameTextStyle: { color: COR.cinza }, axisLabel: { color: COR.cinza }, axisLine: { lineStyle: { color: COR.borda } }, splitLine: { show: false }, scale: true }
        : { type: "category", data: rotulos, axisLabel: { color: COR.cinza, hideOverlap: true }, axisLine: { lineStyle: { color: COR.borda } } },
    yAxis: eixosY,
    dataZoom: xTempo
      ? (inicioTempo ? [{ type: "inside", startValue: inicioTempo },
        ...(deslizante ? [{ type: "slider", startValue: inicioTempo, height: 16, bottom: 30, borderColor: COR.borda, textStyle: { color: COR.cinza },
          fillerColor: "rgba(240,180,41,.15)", dataBackground: { lineStyle: { color: COR.cinza }, areaStyle: { color: "#1b2430" } } }] : [])] : [])
      : rotulos && rotulos.length > janela && !xNome ? [{ type: "inside", start: Math.max(0, 100 - (janela / rotulos.length) * 100), end: 100 }] : [],
    series: series.map((s, j) => ({
      name: s.nome, type: s.tipo || "bar", data: s.valores, yAxisIndex: s.eixo === "dir" ? 1 : 0,
      itemStyle: { color: s.cor }, lineStyle: { color: s.cor, width: 2, type: s.tracejado ? "dashed" : "solid" },
      symbol: s.tipo === "line" && !xTempo && s.valores.length < 40 ? "circle" : "none", symbolSize: 4,
      connectNulls: true, barMaxWidth: 28, step: degrau && s.tipo === "line" ? "end" : false, smooth: false, stack: s.pilha,
      ...(s.area ? { areaStyle: { color: s.cor, opacity: 0.85 }, lineStyle: { width: 0 } } : {}),
      ...(rotuloFim && linhas.includes(j) ? { endLabel: { show: true, color: s.cor, fontSize: 11, fontFamily: "JetBrains Mono",
        formatter: (p) => formatar(s.eixo === "dir" ? eixoDir : eixoEsq, Array.isArray(p.value) ? p.value[1] : p.value) } } : {}),
      ...(faixa && j === jFaixa ? { markArea: { silent: true, itemStyle: { color: "rgba(63,185,80,.08)" }, data: [[{ yAxis: faixa.de }, { yAxis: faixa.ate }]] },
        markLine: { silent: true, symbol: "none", lineStyle: { type: "dashed", color: COR.verde, opacity: 0.6 },
          label: { color: COR.verde, formatter: faixa.rotulo || "" }, data: [{ yAxis: faixa.ref }] } } : {}),
      ...(mm && j === 0 ? { markLine: { silent: true, symbol: "none", lineStyle: { type: "dashed", color: COR.cinza },
          label: { color: COR.cinza, position: "insideStartTop", formatter: `média de 10 anos: ${formatar(eixoEsq, mm.m)}` }, data: [{ yAxis: mm.m }] },
        markArea: { silent: true, itemStyle: { color: "rgba(139,148,158,.10)" }, data: [[{ yAxis: mm.m - mm.dp }, { yAxis: mm.m + mm.dp }]] } } : {}),
    })),
  });
  if (series.length >= MUITAS_SERIES) botaoTodasSeries(el);
  return g;
}

// Gráficos com muitas séries: botão ☑ para desmarcar todas (e escolher na legenda) ou marcar todas de novo
const MUITAS_SERIES = 6;
function botaoTodasSeries(el) {
  const painel = el.closest(".painel"), titulo = painel && painel.querySelector("h2");
  if (!titulo || painel.querySelector('[data-acao="todas"]')) return;
  let caixa = titulo.querySelector(".ferramentas");
  if (!caixa) { titulo.insertAdjacentHTML("beforeend", '<span class="ferramentas"></span>'); caixa = titulo.querySelector(".ferramentas"); }
  caixa.insertAdjacentHTML("afterbegin", '<button data-acao="todas" title="Desmarcar todas as séries (depois escolha na legenda) ou marcar todas de novo">☑</button>');
}
function alternarTodasSeries(painel) {
  painel.querySelectorAll(".grafico").forEach((el) => {
    const g = echarts.getInstanceByDom(el); if (!g) return;
    const op = g.getOption(), marcadas = (op.legend && op.legend[0] && op.legend[0].selected) || {};
    const todas = op.series.every((s) => marcadas[s.name] !== false);
    g.dispatchAction({ type: todas ? "legendInverseSelect" : "legendAllSelect" });
  });
}

/* ============ ferramentas dos painéis: explicativo, download e tela cheia ============ */
// Todo painel com gráfico ganha os botões ⤓ (CSV) e ⛶ (tela cheia); com data-info, também o ⓘ
function decorarPaineis(raiz = app) {
  raiz.querySelectorAll(".painel").forEach((p) => {
    if (p.dataset.decorado) return;
    const titulo = p.querySelector("h2");
    const temGrafico = p.querySelector(".grafico");
    const temInfo = p.dataset.info && window.EXPLICATIVOS && window.EXPLICATIVOS[p.dataset.info];
    if (!titulo || (!temGrafico && !temInfo)) return;
    p.dataset.decorado = "1";
    const botoes = [];
    if (temInfo) botoes.push(`<button data-acao="info" title="O que é e como é calculado">ⓘ</button>`);
    if (temGrafico) botoes.push(`<button data-acao="csv" title="Baixar a série histórica completa (CSV, abre no Excel)">⤓</button>`,
      `<button data-acao="tela" title="Tela cheia (Esc para sair)">⛶</button>`);
    const caixa = titulo.querySelector(".ferramentas");
    if (caixa) caixa.insertAdjacentHTML("beforeend", botoes.join(""));
    else titulo.insertAdjacentHTML("beforeend", `<span class="ferramentas">${botoes.join("")}</span>`);
  });
}

// Painel que fica sozinho na sua linha (numa grade de 2 colunas) ocupa a largura toda
function ajustarGrades(raiz = app) {
  raiz.querySelectorAll(".grade").forEach((g) => {
    if (g.matches(".grade-3, .grade-empilhada, .grade-noticias")) return;
    const itens = [...g.children].filter((el) => el.classList.contains("painel") && getComputedStyle(el).display !== "none");
    let aberto = null;  // painel na 1ª coluna esperando par
    itens.forEach((el) => {
      el.classList.remove("sozinho");
      if (el.classList.contains("largo")) { if (aberto) aberto.classList.add("sozinho"); aberto = null; return; }
      aberto = aberto ? null : el;
    });
    if (aberto) aberto.classList.add("sozinho");
  });
}

function redimensionar(painel) {
  requestAnimationFrame(() => painel.querySelectorAll(".grafico").forEach((el) => { const g = echarts.getInstanceByDom(el); if (g) g.resize(); }));
}

function alternarTelaCheia(painel) {
  const ativo = painel.classList.toggle("tela-cheia");
  document.body.classList.toggle("sem-rolagem", ativo);
  const b = painel.querySelector('[data-acao="tela"]');
  if (b) b.textContent = ativo ? "✕" : "⛶";
  redimensionar(painel);
}

function fecharTelaCheia() {
  document.querySelectorAll(".painel.tela-cheia").forEach(alternarTelaCheia);
}

function nomeArquivo(texto) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w]+/g, "_").replace(/^_|_$/g, "").toLowerCase() || "serie";
}

// Exporta todas as séries do gráfico (histórico completo, não só a janela visível), separador ";" e vírgula decimal
function baixarCsv(painel) {
  const titulo = ((painel.querySelector("h2") || {}).firstChild || {}).textContent || "serie";
  const blocos = [];
  painel.querySelectorAll(".grafico").forEach((el) => {
    if (typeof el.csv === "function") { blocos.push(el.csv()); return; }  // gráfico montado à mão que define a própria tabela
    const g = echarts.getInstanceByDom(el);
    if (!g) return;
    const op = g.getOption(), eixo = op.xAxis[0];
    const series = op.series.filter((s) => s.data && s.data.length);
    const nomeX = eixo.type === "time" ? "Data" : eixo.type === "value" ? eixo.name || "x" : "Período";
    const linhas = new Map();
    series.forEach((s, j) => s.data.forEach((ponto, i) => {
      const par = Array.isArray(ponto) ? ponto : [eixo.data ? eixo.data[i] : i, ponto && typeof ponto === "object" ? ponto.value : ponto];
      if (!linhas.has(par[0])) linhas.set(par[0], []);
      linhas.get(par[0])[j] = par[1];
    }));
    const chaves = [...linhas.keys()];
    if (eixo.type !== "category") chaves.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const fmt = (v) => (v == null || v === "" || !isFinite(v) ? "" : String(v).replace(".", ","));
    blocos.push([[nomeX, ...series.map((s) => s.name)].join(";"),
      ...chaves.map((x) => [typeof x === "number" ? fmt(x) : x, ...series.map((_, j) => fmt(linhas.get(x)[j]))].join(";"))].join("\r\n"));
  });
  if (!blocos.length) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + blocos.join("\r\n\r\n")], { type: "text/csv;charset=utf-8" }));
  a.download = `${nomeArquivo(titulo.trim())}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// Data mais recente com valor nos gráficos do painel (eixo de tempo); `mensal`/`trimestral` pelo espaçamento das datas
function dadoMaisRecente(painel) {
  let max = null;
  const datas = new Set(), pontos = [];
  painel.querySelectorAll(".grafico").forEach((el) => {
    const g = echarts.getInstanceByDom(el);
    if (!g) return;
    const op = g.getOption();
    const eixo = op.xAxis && op.xAxis[0];
    // eixo de tempo ([data, valor]) ou de categorias que são datas (rótulos AAAA-MM-DD)
    const rotulosData = eixo && eixo.type === "category" && (eixo.data || []).length && /^\d{4}-\d{2}-\d{2}/.test(String(eixo.data[eixo.data.length - 1]));
    if (!eixo || (eixo.type !== "time" && !rotulosData)) return;
    op.series.forEach((s) => (s.data || []).forEach((p0, i) => {
      const p = rotulosData ? [eixo.data[i], p0 && typeof p0 === "object" && !Array.isArray(p0) ? p0.value : p0] : p0;
      if (!Array.isArray(p) || p[1] == null || p[0] == null) return;
      const d = typeof p[0] === "number" ? new Date(p[0]).toISOString().slice(0, 10) : String(p[0]).slice(0, 10);
      datas.add(d);
      pontos.push([d, p[1]]);
      if (!max || d > max) max = d;
    }));
  });
  if (!max) return null;
  const valores = pontos.filter((p) => p[0] === max).map((p) => p[1]);
  const todas = [...datas];
  const dia1 = todas.length > 2 && todas.every((d) => d.slice(8, 10) === "01");
  const tri = dia1 && todas.every((d) => ["01", "04", "07", "10"].includes(d.slice(5, 7)));
  const mes = Number(max.slice(5, 7));
  const rotulo = tri ? `${Math.floor((mes - 1) / 3) + 1}º tri/${max.slice(0, 4)}` : dia1 ? `${MESES[mes - 1]}/${max.slice(0, 4)}` : dataBR(max);
  return { data: max, rotulo, valores };
}

// Se o arquivo tem uma série que termina na data `d` com um dos `valores` do gráfico (para saber de qual arquivo
// veio o gráfico quando dois arquivos da tela terminam na mesma data)
function contemSerie(obj, d, valores, nivel = 0) {
  if (!obj || typeof obj !== "object" || nivel > 6) return false;
  if (!Array.isArray(obj)) {
    const eixo = ["datas", "periodos"].find((e) => Array.isArray(obj[e]) && obj[e].length);
    if (eixo && String(obj[eixo][obj[eixo].length - 1]).slice(0, 10) === d) {
      const n = obj[eixo].length;
      const listas = Object.values(obj).flatMap((v) => (Array.isArray(v) ? [v] : v && typeof v === "object" ? Object.values(v).filter(Array.isArray) : []));
      // o gráfico pode mostrar o valor em outra escala (ex.: US$ milhões do arquivo × 1 milhão no gráfico)
      const igual = (a, x) => [1, 1e3, 1e6, 1e9, 100, 0.01].some((k) => Math.abs(a * k - x) <= 1e-6 * Math.max(1, Math.abs(x)));
      if (listas.some((l) => l.length === n && typeof l[n - 1] === "number" && valores.some((x) => igual(l[n - 1], x)))) return true;
    }
  }
  return Object.values(obj).some((v) => v && typeof v === "object" && contemSerie(v, d, valores, nivel + 1));
}

const ARQUIVO_POR_PREFIXO = [["externo_", "setor_externo.json"], ["credito_", "credito.json"], ["fiscal_", "macro.json"]];

// Gráficos sem eixo de datas (curvas de juros por prazo): arquivo de origem e data de referência da curva
const FONTE_CURVAS = { curva_di: "curva_di.json", di_ipca: "curva_di.json", tesouro_ipca: "tesouro.json", tesouro_pre: "tesouro.json",
  inflacao_implicita: "tesouro.json", ust_curva: "offshore.json", ust_real: "offshore.json", curva_euro: "offshore.json",
  fiscal_dpf_vencimentos: "fiscal.json" };
function referenciaDaCurva(j, chave) {
  if (!j) return null;
  if (chave === "fiscal_dpf_vencimentos") return (j.vencimentos_dpf || {}).data || null;
  if (j.data_base) return j.data_base;
  if (j.curvas && j.curvas.hoje) return j.curvas.hoje.data;
  const T = j.treasuries || {}, C = (j.bce || {}).curva || {};
  if (chave.startsWith("ust")) return ((T[chave === "ust_real" ? "real" : "nominal"] || {}).hoje || {}).data || null;
  return (C.hoje || {}).data || C.data || null;
}

// Data e hora no horário de Brasília (o pipeline grava em UTC ou com fuso; só a data quando não há hora)
function dataHoraCompleta(iso) {
  if (!iso) return "—";
  if (iso.length <= 10) return dataBR(iso);
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit" }).format(d).replace(",", " às");
}
// Etapa da atualização que gera cada arquivo (status.json registra se ela consultou a fonte com sucesso)
const etapaDoArquivo = (a) => (a.startsWith("tesouro") ? "tesouro" : a.startsWith("proventos/") ? "mercado"
  : a.startsWith("mundo_empresas") ? "empresas_mundo" : a.replace(/\.json$/, ""));

// Bloco "Atualização" do ⓘ: dado mais recente do gráfico, quando chegou ao site e quando a fonte foi verificada.
// Fora: demonstrativos e formulários (empresas e bancos), que mudam poucas vezes por ano.
async function blocoAtualizacao(painel) {
  if (!painel) return "";
  const naEmpresa = /^#\/(on|off)\/(empresa|banco)\//.test(location.hash);
  if (naEmpresa && !/cotac|provento/.test(painel.dataset.info || "")) return "";
  let ult = dadoMaisRecente(painel), arq = null, achado = null;
  const reg = await dados("dados/atualizacoes.json").catch(() => null);
  if (!ult) {
    const fonte = FONTE_CURVAS[painel.dataset.info];
    if (!fonte) return "";
    const ref = referenciaDaCurva(await dados(`dados/${fonte}`).catch(() => null), painel.dataset.info);
    ult = { data: ref, rotulo: ref ? dataBR(ref) : "—" };
    arq = fonte;
  } else {
    const usados = [...ARQUIVOS_PAGINA].map((c) => c.replace(/^dados\//, "")).filter((c) => reg && reg.chegadas[c]);
    const candidatos = usados.filter((a) => ult.data in reg.chegadas[a]);
    for (const a of candidatos) {
      if (candidatos.length === 1 || contemSerie(await dados(`dados/${a}`).catch(() => null), ult.data, ult.valores)) { achado = a; break; }
    }
    if (!achado && candidatos.length) {
      // gráfico com valores calculados (somas, acumulados): o arquivo sai do nome do explicativo; na dúvida, sem "chegou"
      const pref = (ARQUIVO_POR_PREFIXO.find(([p]) => (painel.dataset.info || "").startsWith(p)) || [])[1];
      achado = candidatos.includes(pref) ? pref : null;
    }
    arq = achado || (usados.length === 1 ? usados[0] : null);
  }
  let verificacao = "";
  if (arq) {
    const st = await dados("dados/status.json").catch(() => null);
    const etapa = etapaDoArquivo(arq);
    const info = st && st.etapas ? st.etapas[etapa] : null;
    const intradia = st && st.etapas ? st.etapas[`${etapa}_intradia`] : null;  // Tesouro e notícias: 3x por dia útil
    let quando = info && info.ok ? st.atualizado_em : null;
    if (intradia && intradia.ok && (!quando || new Date(intradia.em) > new Date(quando))) quando = intradia.em;
    if (quando) verificacao = `<li>Última verificação na fonte: <b>${dataHoraCompleta(quando)}</b></li>`;
    else if (info) verificacao = `<li>A fonte não respondeu na última atualização (${dataHoraCompleta(st.atualizado_em)}): o gráfico mostra o último dado recebido</li>`;
  }
  const chegou = achado && reg ? reg.chegadas[achado][ult.data] : undefined;
  const linhas = [`<li>Dado mais recente: <b>${ult.rotulo}</b></li>`];
  if (chegou !== undefined) linhas.push(`<li>Chegou ao site: <b>${chegou ? dataHoraCompleta(chegou) : `antes de ${dataBR(reg.desde.slice(0, 10))}`}</b></li>`);
  if (verificacao) linhas.push(verificacao);
  return `<h3>Atualização</h3><ul>${linhas.join("")}</ul>`;
}

async function abrirExplicativo(chave, painel = null) {
  const e = (window.EXPLICATIVOS || {})[chave];
  if (!e) return;
  const m = document.getElementById("modal");
  m.innerHTML = `<div class="modal-caixa" role="dialog" aria-modal="true" aria-label="${esc(e.titulo)}">
    <div class="modal-topo"><h2>${esc(e.titulo)}</h2><button data-fechar title="Fechar (Esc)">✕</button></div>
    <div class="resumo">${e.html}<div class="atualizacao"></div></div></div>`;
  m.hidden = false;
  const alvo = m.querySelector(".atualizacao");
  try { alvo.innerHTML = await blocoAtualizacao(painel); } catch (_) { /* sem o bloco, o explicativo continua */ }
}
function fecharModal() { document.getElementById("modal").hidden = true; }

app.addEventListener("click", (ev) => {
  const b = ev.target.closest(".ferramentas button");
  if (!b) return;
  ev.stopPropagation();
  const painel = b.closest(".painel");
  if (b.dataset.acao === "info") abrirExplicativo(painel.dataset.info, painel);
  else if (b.dataset.acao === "csv") baixarCsv(painel);
  else if (b.dataset.acao === "tela") alternarTelaCheia(painel);
  else if (b.dataset.acao === "todas") alternarTodasSeries(painel);
});
document.getElementById("modal").addEventListener("click", (ev) => {
  if (ev.target.id === "modal" || ev.target.closest("[data-fechar]")) fecharModal();
});
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { fecharModal(); fecharTelaCheia(); } });

/* ============ busca / comando ============ */
let INDICE = [];
async function iniciarBusca() {
  INDICE = await dados("dados/empresas.json").catch(() => []);
  const entrada = document.getElementById("comando");
  const caixa = document.getElementById("sugestoes");
  let sel = 0, achados = [];
  const normal = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
  function mostrar() {
    const q = normal(entrada.value.trim());
    if (!q) { caixa.classList.remove("aberta"); return; }
    const nota = (e) => (e.tickers.some((t) => t === q) ? 0 : e.tickers.some((t) => t.startsWith(q)) ? 1 : normal(e.nome).startsWith(q) ? 2 : 3);
    achados = INDICE.filter((e) => e.tickers.some((t) => t.startsWith(q)) || normal(e.nome).includes(q))
      .sort((a, b) => nota(a) - nota(b) || a.nome.localeCompare(b.nome)).slice(0, 12);
    sel = 0;
    caixa.innerHTML = achados.map((e, i) =>
      `<div data-id="${esc(e.id)}" class="${i === 0 ? "sel" : ""}"><span>${esc(e.tickers.join(" / "))}</span><small>${esc(e.nome)}</small></div>`).join("");
    caixa.classList.toggle("aberta", achados.length > 0);
  }
  function ir(id) { entrada.value = ""; caixa.classList.remove("aberta"); location.hash = `#/on/empresa/${id}`; }
  entrada.addEventListener("input", mostrar);
  entrada.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      sel = (sel + (ev.key === "ArrowDown" ? 1 : -1) + achados.length) % Math.max(achados.length, 1);
      [...caixa.children].forEach((d, i) => d.classList.toggle("sel", i === sel));
    } else if (ev.key === "Enter" && achados[sel]) ir(achados[sel].id);
    else if (ev.key === "Escape") caixa.classList.remove("aberta");
  });
  caixa.addEventListener("mousedown", (ev) => { const d = ev.target.closest("[data-id]"); if (d) ir(d.dataset.id); });
  entrada.addEventListener("blur", () => setTimeout(() => caixa.classList.remove("aberta"), 150));
}

/* ============ roteamento ============ */
// Mesmas seções, na mesma ordem, nos dois lados: #/on/<seção>/<detalhe> e #/off/<seção>/<detalhe>
// Brasil e Mundo abrem em Notícias e agenda (a antiga página Início repetia o que vem nas seções); "noticias" fica como endereço
const SECOES = [["", "Notícias e agenda"], ["macro", "Macro"], ["juros", "Juros"], ["empresas", "Empresas"], ["downloads", "Downloads"]];
const ROTAS = {
  on: { banco: (p) => paginaBanco(p), "": () => paginaNoticias("on"), noticias: (p) => (p === "eleicoes" ? paginaEleicoes() : paginaNoticias("on")), macro: paginaMacro, juros: paginaJuros, empresas: paginaEmpresas, empresa: paginaEmpresa, downloads: paginaDownloads },
  off: Object.fromEntries(SECOES.map(([k]) => [k, (p) => paginaOffshore(k, p)])),
};
// Agenda e notícias: uma página só, com Brasil e Mundo juntos (endereços antigos de cada lado e dos Gráficos levam a ela)
ROTAS.cons = { "": () => paginaNoticias("cons"), noticias: () => paginaNoticias("cons") };
ROTAS.on[""] = ROTAS.off[""] = ROTAS.off.noticias = () => paginaNoticias("cons");
ROTAS.on.noticias = (p) => (p === "eleicoes" ? paginaEleicoes() : paginaNoticias("cons"));
ROTAS.on.fiis = (p) => paginaFiis(p);
ROTAS.on.fii = (p) => paginaFii(p);
ROTAS.off.empresas = (p) => paginaEmpresasMundo(p);
ROTAS.off.empresa = (p) => paginaEmpresaMundo(p);
const ROTAS_ANTIGAS = { agenda: "noticias" };  // endereços de antes da divisão Onshore/Offshore

// Menu lateral (abre e fecha no nome do site): Agenda e notícias; Economia (Brasil e Mundo: Macro e Juros);
// Empresas (Brasil: Informações, Notícias, Fatos relevantes, Empresas, Bancos; Mundo: S&P 500, Empresas);
// Fundos imobiliários (Visão geral, Planilhão); Downloads (Brasil e Mundo)
const MENU = [
  { titulo: "Agenda e notícias", href: "#/cons", chave: "cons|" },
  { titulo: "Economia", grupos: [
    ["Brasil", [["Macro", "#/on/macro", "on|macro"], ["Juros", "#/on/juros", "on|juros"]]],
    ["Mundo", [["Macro", "#/off/macro", "off|macro"], ["Juros", "#/off/juros", "off|juros"]]]] },
  { titulo: "Empresas", grupos: [
    ["Brasil", [["Visão do mercado", "#/on/empresas/mercado", "on|empresas|mercado"], ["Notícias", "#/on/empresas/manchetes", "on|empresas|manchetes"],
      ["Fatos relevantes", "#/on/empresas/fatos", "on|empresas|fatos"], ["Empresas", "#/on/empresas/tabela", "on|empresas|tabela"],
      ["Bancos", "#/on/empresas/financeiras", "on|empresas|financeiras"], ["Operacional", "#/on/empresas/operacional", "on|empresas|operacional"]]],
    ["Mundo", [["S&P 500", "#/off/empresas/sp500", "off|empresas|sp500"], ["Empresas", "#/off/empresas/empresas", "off|empresas|empresas"]]]] },
  { titulo: "Fundos imobiliários", grupos: [[null, [["Visão geral", "#/on/fiis/visao", "on|fiis|visao"], ["Planilhão", "#/on/fiis/planilhao", "on|fiis|planilhao"]]]] },
  { titulo: "Downloads", grupos: [[null, [["Brasil", "#/on/downloads", "on|downloads"], ["Mundo", "#/off/downloads", "off|downloads"]]]] },
];

function desenharNav(lado, secao, parametro) {
  let atual = `${lado}|${secao}`;
  if (lado === "cons" || secao === "" || secao === "noticias") atual = "cons|";
  if (secao === "empresas" && lado === "on" && parametro === "noticias") parametro = "fatos";
  if (secao === "empresas") {
    const validas = lado === "on" ? ABAS_EMPRESAS : ABAS_EMPRESAS_MUNDO;
    atual = `${lado}|empresas|${validas.some(([k]) => k === parametro) ? parametro : validas[0][0]}`;
  }
  if (secao === "empresa") atual = `${lado}|empresas|${lado === "on" ? "tabela" : "empresas"}`;
  if (secao === "banco") atual = "on|empresas|financeiras";
  if (secao === "fiis") atual = `on|fiis|${ABAS_FIIS.some(([k]) => k === parametro) ? parametro : "visao"}`;
  if (secao === "fii") atual = "on|fiis|planilhao";
  const item = ([nome, href, chave]) => `<a class="menu-item${chave === atual ? " ativo" : ""}" href="${href}">${nome}</a>`;
  document.getElementById("menu").innerHTML = MENU.map((m) => `<div class="menu-grupo">${m.href
    ? `<a class="menu-titulo${m.chave === atual ? " ativo" : ""}" href="${m.href}">${m.titulo}</a>`
    : `<span class="menu-titulo">${m.titulo}</span>${m.grupos.map(([sub, itens]) => `${sub ? `<div class="menu-sub">${sub}</div>` : ""}${itens.map(item).join("")}`).join("")}`}</div>`).join("");
  document.body.dataset.lado = lado || "";
}

// O nome do site abre e fecha o menu; a escolha fica guardada neste navegador. Em tela estreita, fecha ao escolher uma seção.
function iniciarMenu() {
  const largo = () => window.matchMedia("(min-width: 900px)").matches;
  let aberto = largo();
  try { const g = localStorage.getItem("menu-aberto"); if (g !== null && largo()) aberto = g === "1"; } catch (e) { /* sem armazenamento */ }
  const aplicar = () => {
    document.body.classList.toggle("menu-aberto", aberto);
    document.getElementById("alterna-menu").setAttribute("aria-expanded", String(aberto));
  };
  document.getElementById("alterna-menu").addEventListener("click", () => {
    aberto = !aberto; aplicar();
    if (largo()) { try { localStorage.setItem("menu-aberto", aberto ? "1" : "0"); } catch (e) { /* sem armazenamento */ } }
    setTimeout(() => window.dispatchEvent(new Event("resize")), 200);  // gráficos se ajustam à nova largura
  });
  document.getElementById("menu").addEventListener("click", (ev) => { if (ev.target.closest("a") && !largo()) { aberto = false; aplicar(); } });
  document.addEventListener("click", (ev) => {
    if (!largo() && aberto && !ev.target.closest("#menu") && !ev.target.closest("#alterna-menu")) { aberto = false; aplicar(); }
  });
  aplicar();
}

async function rotear() {
  MOEDA = "R$";
  ARQUIVOS_PAGINA.clear();
  limparGraficos();
  fecharTelaCheia();
  fecharModal();
  const partes = location.hash.replace(/^#\/?/, "").split("/");
  if (partes[0] === "status") { desenharNav(null, null); return executar(paginaStatus); }
  if (!partes[0]) { location.replace("#/cons"); return; }  // o site abre em Agenda e notícias
  if (!["on", "off", "cons"].includes(partes[0])) {
    partes[0] = ROTAS_ANTIGAS[partes[0]] || partes[0];
    location.replace(`#/on/${partes.join("/")}`.replace(/\/+$/, ""));
    return;
  }
  const [lado, secao = "", parametro] = partes;
  desenharNav(lado, secao, parametro);
  await executar(ROTAS[lado][secao] || ROTAS[lado][""], parametro ? decodeURIComponent(parametro) : undefined);
}

async function executar(pagina, parametro) {
  app.innerHTML = `<p class="carregando">Carregando…</p>`;
  window.scrollTo(0, 0);
  try {
    await pagina(parametro);
    decorarPaineis();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<p class="erro">Não foi possível carregar esta página (${esc(e.message)}).</p>`;
  }
}
window.addEventListener("hashchange", rotear);
iniciarMenu();
// Painéis redesenhados depois (troca de aba, de visão etc.) também ganham os botões
new MutationObserver(() => { decorarPaineis(); ajustarGrades(); }).observe(app, { childList: true, subtree: true });

/* ============ Início ============ */
function ultimo(serie) {
  if (!serie) return { data: null, valor: null };
  const n = serie.valores.length;
  return { data: serie.datas[n - 1], valor: serie.valores[n - 1] };
}
function cartao(rotulo, valor, det = "") {
  return `<div class="cartao"><div class="rotulo">${rotulo}</div><div class="valor">${valor}</div><div class="det">${det}</div></div>`;
}

async function paginaInicio() {
  const [macro, tesouro, di, agenda, noticias] = await Promise.all([
    dados("dados/macro.json").catch(() => null), dados("dados/tesouro.json").catch(() => null),
    dados("dados/curva_di.json").catch(() => null), dados("dados/agenda.json").catch(() => null),
    dados("dados/noticias.json").catch(() => null),
  ]);
  const s = macro ? macro.series : {};
  const selic = ultimo(s.selic_meta), ipca = ultimo(s.ipca_12m), cdi = ultimo(s.cdi), usd = ultimo(s.usd), real = ultimo(s.juro_real);
  const ipcaLongo = tesouro ? tesouro.curvas.hoje.ipca.slice(-1)[0] : null;
  const mercado = ((noticias && noticias.itens) || []).filter((n) => n.tipo === "mercado");

  app.innerHTML = `
    <div class="cabecalho"><div><h1>Brasil · painel</h1><div class="sub">Agenda, indicadores e notícias do Brasil</div></div></div>
    <div class="painel secao-topo"><h2>Agenda — próximos 14 dias</h2>${tabelaAgenda(agenda, 14)}
      <div class="nota"><a href="#/cons">Ver agenda completa</a></div></div>
    <div class="grade-cartoes">
      ${cartao("Selic meta", pctPronto(selic.valor), dataBR(selic.data))}
      ${cartao("IPCA 12 meses", pctPronto(ipca.valor), ipca.data ? ipca.data.slice(0, 7) : "")}
      ${cartao("CDI", pctPronto(cdi.valor), dataBR(cdi.data))}
      ${cartao("Juro real ex-post", pctPronto(real.valor), "Selic ÷ IPCA 12m")}
      ${cartao("Dólar PTAX", usd.valor ? `R$ ${num(usd.valor, 4)}` : "—", dataBR(usd.data))}
      ${cartao("IPCA+ mais longo", ipcaLongo ? pctPronto(ipcaLongo.taxa) : "—", ipcaLongo ? `oficial de ${dataBR(tesouro.data_base)} · venc. ${ipcaLongo.vencimento.slice(0, 4)}` : "")}
    </div>
    <div class="grade">
      <div class="painel" data-info="curva_di"><h2>Curva DI x Pré — hoje vs. 1 ano</h2><div class="grafico" id="g-di"></div></div>
      <div class="painel" data-info="selic"><h2>Selic meta e IPCA 12m</h2><div class="grafico" id="g-juros"></div></div>
    </div>
    <div class="painel secao"><h2>Notícias de mercado</h2>${listaNoticias(mercado, 40)}
      <div class="nota">Manchetes de Valor Econômico, Folha, Estadão, Brazil Journal e InfoMoney, com link para o jornal. <a href="#/cons">Ver todas</a></div></div>`;

  if (di && di.curvas.hoje) {
    const serieCurva = (c) => c.pre.filter((p) => p.anos <= 10).map((p) => [p.anos, p.taxa]);
    grafico(document.getElementById("g-di"), {
      xNome: "anos", eixoEsq: "pctPronto",
      series: [
        { nome: `Hoje (${dataBR(di.curvas.hoje.data)})`, valores: serieCurva(di.curvas.hoje), tipo: "line", cor: COR.ambar },
        ...(di.curvas["1 ano"] ? [{ nome: `1 ano (${dataBR(di.curvas["1 ano"].data)})`, valores: serieCurva(di.curvas["1 ano"]), tipo: "line", cor: COR.cinza, tracejado: true }] : []),
      ],
    });
  }
  if (macro) {
    const desde5 = `${new Date().getFullYear() - 5}-01-01`;
    const pares = (serie) => serie.datas.map((d, i) => [d, serie.valores[i]]).filter((p) => p[0] >= desde5);
    grafico(document.getElementById("g-juros"), {
      xTempo: true, eixoEsq: "pctPronto", degrau: true,
      series: [
        { nome: "Selic meta", valores: pares(s.selic_meta), tipo: "line", cor: COR.ambar },
        { nome: "IPCA 12m", valores: pares(s.ipca_12m), tipo: "line", cor: COR.vermelho },
      ],
    });
  }
}

/* ============ Empresas (lista) ============ */
// Abas: informações (calendário, divulgações, proventos), notícias e fatos relevantes, tabela das empresas e instituições financeiras
// Empresas > Brasil: os mesmos itens do menu lateral (Notícias e Fatos relevantes eram uma aba só)
const ABAS_EMPRESAS = [["mercado", "Visão do mercado"], ["manchetes", "Notícias"], ["fatos", "Fatos relevantes"], ["tabela", "Empresas"], ["financeiras", "Bancos"],
  ["operacional", "Operacional"]];

async function paginaEmpresas(aba) {
  if (aba === "noticias") aba = "fatos";  // a antiga aba Informações virou parte de Fatos relevantes
  if (!ABAS_EMPRESAS.some(([k]) => k === aba)) aba = "mercado";
  const [mercado, fatos, noticias, cal] = await Promise.all([dados("dados/mercado.json").catch(() => ({ empresas: [] })),
    dados("dados/eventos_recentes.json").catch(() => null),
    dados("dados/noticias_empresas.json").catch(() => dados("dados/noticias.json").catch(() => null)),
    dados("dados/calendario_resultados.json").catch(() => null)]);
  const citadas = ((noticias && noticias.itens) || []).filter((n) => (n.empresas || []).length);
  const recentes = [...INDICE].filter((e) => e.ultimo_periodo).sort((a, b) => b.ultimo_periodo.localeCompare(a.ultimo_periodo) || a.nome.localeCompare(b.nome)).slice(0, 15);
  const proximos = mercado.empresas.flatMap((e) => (e.proximos_proventos || []).map((p) => ({ ...p, id: e.id })));
  const hojeIso = new Date().toISOString().slice(0, 10);
  const chave = (p) => (p.data_com >= hojeIso ? p.data_com : p.pagamento || "");
  proximos.sort((a, b) => chave(a).localeCompare(chave(b)));
  const mapa = Object.fromEntries(mercado.empresas.map((m) => [m.id, m]));
  const linhas = INDICE.map((e) => {
    const m = mapa[e.id] || {};
    const mc = m.market_cap;
    return { ...e, mc, pl: mc && e.lucro_ltm > 0 ? mc / e.lucro_ltm : null, dy: m.dy_12m };
  });
  const abas = `<div class="abas">${ABAS_EMPRESAS.map(([k, n]) => `<a href="#/on/empresas/${k}" class="${k === aba ? "ativo" : ""}">${n}</a>`).join("")}</div>`;
  const cab = `<div class="cabecalho"><div><h1>Empresas</h1><div class="sub">${INDICE.length} empresas da lista · clique numa empresa para abrir a página dela</div></div></div>`;
  if (aba === "financeiras") return abaFinanceiras(cab, abas);
  if (aba === "mercado") return visaoMercadoEmpresas(linhasEmpresas(mercado), cab, abas);
  if (aba === "operacional") return paginaOperacional(cab, abas);
  if (aba === "manchetes") {
    app.innerHTML = `${cab}${abas}
    <div class="grade grade-empilhada">
      <div class="painel"><h2>Notícias das empresas</h2>${listaNoticias(citadas, 400)}
        <div class="nota">Manchetes de jornais e fontes oficiais que citam o ticker ou o nome de pregão de uma empresa da lista (etiqueta = empresa),
          da mais recente para a mais antiga, guardadas por até ${(noticias && noticias.dias) || 7} dias. Mesmas fontes da seção Agenda e notícias.</div></div>
    </div>`;
    return;
  }
  if (aba === "fatos") {
    app.innerHTML = `${cab}${abas}
    <div class="grade">
      <div class="painel largo" data-info="fatos_relevantes"><h2>Fatos relevantes recentes</h2><div class="rolagem rolagem-y"><table class="tabela">
        <tr><th>Data</th><th>Papel</th><th style="text-align:left">Assunto</th></tr>
        ${fatos && fatos.eventos.length ? fatos.eventos.slice(0, 200).map((e) => `<tr><td>${dataBR(e.data)}${e.hora ? ` <span class="sub">${esc(e.hora)}</span>` : ""}</td>
          <td><a href="#/on/empresa/${esc(e.id)}">${esc(e.id)}</a></td>
          <td style="white-space:normal;text-align:left">${e.link ? `<a href="${esc(e.link)}" target="_blank" rel="noopener">${esc(e.assunto)}</a>` : esc(e.assunto)}</td></tr>`).join("")
          : `<tr><td colspan="3" class="sub">Sem fatos relevantes recentes.</td></tr>`}
      </table></div><div class="nota">Fonte: CVM, com link para o documento oficial: consulta de documentos (RAD) ao longo do dia, nos dias úteis,
        e o arquivo de dados abertos (IPE) para o histórico. ${fatos && fatos.atualizado_em ? `Última busca: ${esc(fatos.atualizado_em.replace("T", " "))}.` : ""}</div></div>
      <div class="painel largo" data-info="calendario_resultados"><h2>Calendário de resultados — próximo ITR/DFP de cada empresa</h2>${tabelaCalendario(cal)}
        <div class="nota">"est." = estimativa pelo histórico: a data em que a empresa entregou o mesmo trimestre no ano anterior, limitada ao prazo legal.
          Não é a data oficial anunciada pela empresa. Fonte: CVM (datas de entrega de ITR/DFP).</div></div>
      <div class="painel"><h2>Últimas divulgações de resultado</h2><div class="rolagem rolagem-y"><table class="tabela">
        <tr><th>Empresa</th><th>Período</th><th>Receita</th><th>Var. a/a</th><th>Lucro</th><th>Var. a/a</th></tr>
        ${recentes.map((e) => `<tr class="clicavel" onclick="location.hash='#/on/empresa/${esc(e.id)}'">
          <td>${esc(e.tickers[0])} <span class="sub">${esc(e.nome.slice(0, 22))}</span></td><td>${dataBR(e.ultimo_periodo)}</td>
          <td>${reais(e.receita_tri)}</td><td class="${classeSinal(e.cresc_receita_tri)}">${pct(e.cresc_receita_tri)}</td>
          <td>${reais(e.lucro_tri)}</td><td class="${classeSinal(e.cresc_lucro_tri)}">${pct(e.cresc_lucro_tri)}</td></tr>`).join("")}
      </table></div><div class="nota">Último trimestre entregue à CVM (ITR/DFP); variação contra o mesmo trimestre do ano anterior.</div></div>
      <div class="painel"><h2>Próximos proventos (data-com ou pagamento futuros)</h2><div class="rolagem rolagem-y"><table class="tabela">
        <tr><th>Papel</th><th>Tipo</th><th>Data-com</th><th>Pagamento</th><th>R$/ação</th></tr>
        ${proximos.length ? proximos.slice(0, 40).map((p) => `<tr class="clicavel" onclick="location.hash='#/on/empresa/${esc(p.id)}'">
          <td>${esc(p.id)} <span class="sub">${esc(p.classe)}</span></td><td>${esc(p.tipo)}</td><td>${dataBR(p.data_com)}</td>
          <td>${dataBR(p.pagamento)}</td><td>${num(p.valor, 4)}</td></tr>`).join("") : `<tr><td colspan="5" class="sub">Nenhum provento com data-com ou pagamento futuro anunciado.</td></tr>`}
      </table></div><div class="nota">Fonte: B3 (proventos em dinheiro anunciados).</div></div>
    </div>`;
    return;
  }
  const setor = SETOR_TABELA; SETOR_TABELA = "";
  return tabelaEmpresas(linhasEmpresas(mercado), cab, abas, setor);
}

/* ============ Empresas > Operacional ============ */
// Dados operacionais das indústrias (pipeline.operacional): ONS, ANP, Fenabrave (pelo BC) e Comex Stat
let OPER_SETOR = "energia";

function paginaOperacional(cab, abas) {
  return dados("dados/operacional.json").catch(() => null).then((op) => {
    if (!op || !op.setores || !op.setores.length) {
      app.innerHTML = `${cab}${abas}<p class="sub">Os dados operacionais entram na próxima atualização.</p>`;
      return;
    }
    const setores = op.setores;
    if (!setores.some((s) => s.id === OPER_SETOR)) OPER_SETOR = setores[0].id;
    const s = setores.find((x) => x.id === OPER_SETOR);
    const I = s.indicadores;
    const seletor = `<div class="seletor seletor-editoria" id="oper-setor" style="margin:0 0 12px">${setores.map((x) =>
      `<button data-k="${x.id}" class="${x.id === OPER_SETOR ? "ativo" : ""}">${esc(x.nome)}</button>`).join("")}</div>`;
    // empresas ligadas: casa qualquer ticker da empresa (ex.: CMIG4 → página da Cemig)
    const porTicker = {};
    INDICE.forEach((e) => [e.id, ...(e.tickers || [])].forEach((t) => (porTicker[t] = e.id)));
    const empresas = [...new Set((s.empresas || []).map((t) => porTicker[t] || porTicker[t.slice(0, 4) + "3"] || porTicker[t.slice(0, 4) + "4"]).filter(Boolean))];
    const ligadas = empresas.length ? `<div class="sub" style="margin:-4px 0 12px">Empresas ligadas: ${empresas.map((t) =>
      `<a class="etiqueta" href="#/on/empresa/${esc(t)}">${esc(t)}</a>`).join(" ")}</div>` : "";
    const fontes = [...new Set(Object.values(I).map((i) => i.fonte.replace(/ \d+$/, "")))].join(" · ");
    const coleta = Object.values(I).map((i) => i.coletado_em).sort().pop();

    // último valor, a variação contra um ano antes (mesmo mês; diária e semanal: a data mais próxima até um ano antes)
    const ultimoI = (i) => ({ data: i.datas[i.datas.length - 1], valor: i.valores[i.valores.length - 1] });
    const umAnoAntes = (i) => {
      const u = ultimoI(i), alvo = `${Number(u.data.slice(0, 4)) - 1}${u.data.slice(4)}`;
      let v = null;
      for (let k = i.datas.length - 1; k >= 0; k--) if (i.datas[k] <= alvo) { v = i.valores[k]; break; }
      return v;
    };
    const quando = (i) => (i.frequencia === "mensal" ? rotuloMes(ultimoI(i).data) : dataBR(ultimoI(i).data));
    const fmtI = (i, v) => (v == null ? "—" : `${num(v, Math.abs(v) >= 1000 || i.unidade === "unidades" ? 0 : 1)} ${i.unidade}`);
    const cartaoI = (k, titulo, pp = false) => {
      const i = I[k]; if (!i) return "";
      const u = ultimoI(i), a = umAnoAntes(i);
      const varTxt = a == null ? "" : pp ? `${num(u.valor - a, 1)} p.p. em 12 meses` : a ? `${pct(u.valor / a - 1)} em 12 meses` : "";
      return cartao(titulo || i.nome, fmtI(i, u.valor), `${quando(i)}${varTxt ? ` · ${varTxt}` : ""}`);
    };
    // soma ou média dos últimos 12 meses, mês a mês (fluxo: soma; taxa diária: média)
    const movel = (i, media) => {
      const out = [];
      for (let k = 11; k < i.valores.length; k++) {
        const janela = i.valores.slice(k - 11, k + 1);
        out.push([i.datas[k], janela.reduce((x, y) => x + y, 0) / (media ? 12 : 1)]);
      }
      return out;
    };
    const L = (k, extra = {}) => (I[k] ? [{ nome: I[k].nome.replace(/^.*— /, ""), valores: Pares(I[k]), tipo: "line", ...extra }] : []);
    const B = (k, nome, pilha, cor) => (I[k] ? [{ nome, valores: Pares(I[k]), tipo: "bar", pilha, cor }] : []);
    const tempo = (anos = 10, eixo = "inteiro") => ({ xTempo: true, inicioTempo: desde(anos), deslizante: true, eixoEsq: eixo });
    const zero = { limitesEsq: [0, null] };  // barras de volume partem do zero

    const MONTAR = {
      energia: () => ({
        cartoes: [cartaoI("carga_sin", "Carga do SIN"), cartaoI("ear_sin", "Reservatórios do SIN", true), cartaoI("cmo_se", "CMO Sudeste/C.-Oeste"), cartaoI("cmo_ne", "CMO Nordeste")],
        graficos: [
          ["op-carga", "Carga de energia do SIN — mensal e média de 12 meses (MW médios)", "oper_energia", () => grafico(el("op-carga"), { ...tempo(), ...zero,
            series: [...B("carga_sin", "Mensal", null, COR.azul), ...(I.carga_sin ? [{ nome: "Média de 12 meses", valores: movel(I.carga_sin, true), tipo: "line", cor: COR.ambar }] : [])] })],
          ["op-carga-sub", "Carga por subsistema (MW médios)", "oper_energia", () => grafico(el("op-carga-sub"), { ...tempo(), ...zero,
            series: [...B("carga_se", "Sudeste/C.-Oeste", "c", COR.azul), ...B("carga_s", "Sul", "c", COR.verde), ...B("carga_ne", "Nordeste", "c", COR.ambar), ...B("carga_n", "Norte", "c", COR.roxo)] })],
          ["op-ear", "Energia armazenada nos reservatórios (% da capacidade)", "oper_energia", () => grafico(el("op-ear"), { ...tempo(5, "pctPronto"),
            series: [...L("ear_sin", { nome: "SIN", cor: COR.texto }), ...L("ear_se", { cor: COR.azul }), ...L("ear_s", { cor: COR.verde }), ...L("ear_ne", { cor: COR.ambar }), ...L("ear_n", { cor: COR.roxo })] }), "largo"],
          ["op-cmo", "Custo marginal de operação — média semanal (R$/MWh)", "oper_energia", () => grafico(el("op-cmo"), { ...tempo(5, "numero"), degrau: true,
            series: [...L("cmo_se", { cor: COR.azul }), ...L("cmo_s", { cor: COR.verde }), ...L("cmo_ne", { cor: COR.ambar }), ...L("cmo_n", { cor: COR.roxo })] }), "largo"],
        ],
      }),
      petroleo: () => ({
        cartoes: [cartaoI("petroleo_total", "Petróleo"), cartaoI("gas_total", "Gás natural"),
          I.petroleo_mar && I.petroleo_total ? cartao("Petróleo no mar", `${num(ultimoI(I.petroleo_mar).valor / ultimoI(I.petroleo_total).valor * 100, 1)}%`, `do total · ${quando(I.petroleo_total)}`) : ""],
        graficos: [
          ["op-pet", "Produção de petróleo — mar e terra (mil barris/dia)", "oper_petroleo", () => grafico(el("op-pet"), { ...tempo(), ...zero,
            series: [...B("petroleo_mar", "Mar", "p", COR.azul), ...B("petroleo_terra", "Terra", "p", COR.ambar),
              ...(I.petroleo_total ? [{ nome: "Média de 12 meses", valores: movel(I.petroleo_total, true), tipo: "line", cor: COR.texto }] : [])] })],
          ["op-gas", "Produção de gás natural — mar e terra (milhões m³/dia)", "oper_petroleo", () => grafico(el("op-gas"), { ...tempo(10, "numero"), ...zero,
            series: [...B("gas_mar", "Mar", "g", COR.azul), ...B("gas_terra", "Terra", "g", COR.ambar),
              ...(I.gas_total ? [{ nome: "Média de 12 meses", valores: movel(I.gas_total, true), tipo: "line", cor: COR.texto }] : [])] })],
        ],
      }),
      combustiveis: () => ({
        cartoes: [cartaoI("vendas_diesel", "Diesel"), cartaoI("vendas_ciclo_otto", "Ciclo Otto"), cartaoI("vendas_etanol", "Etanol hidratado"), cartaoI("vendas_qav", "QAV")],
        graficos: [
          ["op-comb", "Vendas das distribuidoras por produto — mensal (mil m³)", "oper_combustiveis", () => grafico(el("op-comb"), { ...tempo(5),
            series: [...L("vendas_diesel", { cor: COR.azul }), ...L("vendas_gasolina", { cor: COR.ambar }), ...L("vendas_etanol", { cor: COR.verde }),
              ...L("vendas_glp", { cor: COR.roxo }), ...L("vendas_qav", { cor: COR.ciano })] }), "largo"],
          ["op-comb12", "Vendas acumuladas em 12 meses (mil m³)", "oper_combustiveis", () => grafico(el("op-comb12"), { ...tempo(),
            series: ["vendas_diesel", "vendas_ciclo_otto", "vendas_qav"].filter((k) => I[k]).map((k, j) => ({
              nome: I[k].nome.replace("Vendas de ", "").replace("Vendas do ", ""), valores: movel(I[k], false), tipo: "line", cor: [COR.azul, COR.ambar, COR.ciano][j] })) }), "largo"],
        ],
      }),
      veiculos: () => ({
        cartoes: [cartaoI("veic_total", "Total"), cartaoI("veic_automoveis", "Automóveis"), cartaoI("veic_comerciais_leves", "Comerciais leves"), cartaoI("veic_caminhoes", "Caminhões")],
        graficos: [
          ["op-veic", "Emplacamentos por tipo — mensal (unidades)", "oper_veiculos", () => grafico(el("op-veic"), { ...tempo(5), ...zero,
            series: [...B("veic_automoveis", "Automóveis", "v", COR.azul), ...B("veic_comerciais_leves", "Comerciais leves", "v", COR.verde),
              ...B("veic_caminhoes", "Caminhões", "v", COR.ambar), ...B("veic_onibus", "Ônibus", "v", COR.roxo)] }), "largo"],
          ["op-veic12", "Emplacamentos acumulados em 12 meses (unidades)", "oper_veiculos", () => grafico(el("op-veic12"), { ...tempo(),
            series: I.veic_total ? [{ nome: "Total", valores: movel(I.veic_total, false), tipo: "line", cor: COR.texto }] : [] })],
          ["op-veic-pesados", "Caminhões e ônibus acumulados em 12 meses (unidades)", "oper_veiculos", () => grafico(el("op-veic-pesados"), { ...tempo(),
            series: [["veic_caminhoes", "Caminhões", COR.ambar], ["veic_onibus", "Ônibus", COR.roxo]].filter(([k]) => I[k]).map(([k, nome, cor]) => ({
              nome, valores: movel(I[k], false), tipo: "line", cor })) })],
        ],
      }),
      aviacao: () => ({
        cartoes: [cartaoI("aereo_pax_dom", "Passageiros domésticos"), cartaoI("aereo_ocupacao_dom", "Ocupação doméstica", true),
          cartaoI("aereo_share_latam", "LATAM — participação", true), cartaoI("aereo_share_gol", "Gol — participação", true), cartaoI("aereo_share_azul", "Azul — participação", true)],
        graficos: [
          ["op-pax", "Passageiros pagos em voos domésticos — mensal e média de 12 meses (milhões)", "oper_aviacao", () => grafico(el("op-pax"), { ...tempo(10, "numero"), ...zero,
            series: [...B("aereo_pax_dom", "Mensal", null, COR.azul), ...(I.aereo_pax_dom ? [{ nome: "Média de 12 meses", valores: movel(I.aereo_pax_dom, true), tipo: "line", cor: COR.ambar }] : [])] })],
          ["op-rpk", "Demanda (RPK) e oferta (ASK) domésticas (bilhões)", "oper_aviacao", () => grafico(el("op-rpk"), { ...tempo(10, "numero"),
            series: [...L("aereo_rpk_dom", { nome: "Demanda (RPK)", cor: COR.azul }), ...L("aereo_ask_dom", { nome: "Oferta (ASK)", cor: COR.ambar })] })],
          ["op-share", "Participação na demanda doméstica (% do RPK)", "oper_aviacao", () => grafico(el("op-share"), { ...tempo(10, "pctPronto"),
            series: [...L("aereo_share_latam", { nome: "LATAM", cor: COR.vermelho }), ...L("aereo_share_gol", { nome: "Gol", cor: COR.ambar }), ...L("aereo_share_azul", { nome: "Azul", cor: COR.azul })] })],
          ["op-ocup", "Taxa de ocupação doméstica (RPK ÷ ASK, %)", "oper_aviacao", () => grafico(el("op-ocup"), { ...tempo(10, "pctPronto"),
            series: [...L("aereo_ocupacao_dom", { nome: "Total", cor: COR.texto }), ...L("aereo_ocupacao_latam", { nome: "LATAM", cor: COR.vermelho }),
              ...L("aereo_ocupacao_gol", { nome: "Gol", cor: COR.ambar }), ...L("aereo_ocupacao_azul", { nome: "Azul", cor: COR.azul })] })],
        ],
      }),
      commodities: () => {
        const cods = Object.keys(I).filter((k) => k.startsWith("exp_vol_")).map((k) => k.slice(8));
        return {
          cartoes: ["2601", "2709", "4703", "0202"].filter((c) => I[`exp_preco_${c}`]).map((c) => {
            const i = I[`exp_preco_${c}`], u = ultimoI(i), a = umAnoAntes(i);
            return cartao(i.nome.split(" — ")[0], `US$ ${num(u.valor, 0)}/t`, `preço implícito · ${quando(i)}${a ? ` · ${pct(u.valor / a - 1)} em 12 meses` : ""}`);
          }),
          graficos: cods.map((c) => [`op-exp-${c}`, `${I[`exp_vol_${c}`].nome.split(" — ")[0]} — volume exportado (mil t) e preço implícito (US$/t)`, "oper_commodities",
            () => grafico(el(`op-exp-${c}`), { ...tempo(5), ...zero, eixoDir: "inteiro", series: [
              { nome: "Volume (mil t)", valores: Pares(I[`exp_vol_${c}`]), tipo: "bar", cor: COR.azul },
              ...(I[`exp_preco_${c}`] ? [{ nome: "Preço implícito (US$/t)", valores: Pares(I[`exp_preco_${c}`]), tipo: "line", eixo: "dir", cor: COR.ambar }] : [])] })]),
        };
      },
    };
    const el = (id) => document.getElementById(id);
    const m = (MONTAR[s.id] || (() => ({ cartoes: [], graficos: [] })))();
    app.innerHTML = `${cab}${abas}
      <div class="cabecalho" style="margin-bottom:8px"><div><h2 style="margin:0">Dados operacionais das indústrias</h2>
        <div class="sub">${esc(fontes)} · coletado em ${dataHoraBR(coleta)}</div></div>
        <a class="botao" href="downloads/operacional.xlsx" download>Baixar Excel (todos os setores)</a></div>
      ${seletor}${ligadas}
      <div class="grade-cartoes">${m.cartoes.join("")}</div>
      <div class="grade">${m.graficos.map(([id, titulo, info, , classe]) => painelG(id, esc(titulo), info, "", classe || "")).join("")}</div>
      <div class="nota secao">Números iguais aos das fontes oficiais; só há conversão de unidade, sempre indicada (m³ de petróleo em barris por dia,
        valor ÷ peso no preço implícito das exportações). Variação em 12 meses contra o mesmo mês do ano anterior (diária e semanal: a data mais próxima até um ano antes).
        Quando uma fonte falha, fica a última versão boa e o problema aparece nas Observações.${op.falhas && op.falhas.length ? ` Hoje: ${esc(op.falhas.join("; "))}.` : ""}</div>`;
    m.graficos.forEach(([, , , desenhar]) => desenhar());
    el("oper-setor").addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b) return;
      OPER_SETOR = b.dataset.k; limparGraficos(); paginaOperacional(cab, abas);
    });
  });
}

function rotuloMes(iso) {
  return `${MESES[Number(iso.slice(5, 7)) - 1]}/${iso.slice(2, 4)}`;
}

/* ============ Fundos imobiliários (FII de tijolo) ============ */
// pipeline/fiis.py: informes mensal e trimestral da CVM, COTAHIST da B3, avisos e documentos do Fundos.NET, Yahoo (cotação semanal)
const ABAS_FIIS = [["visao", "Visão geral"], ["planilhao", "Planilhão"]];
let FII_SEGMENTO = null;
let ORDEM_FII = { campo: "pl", desc: true };
const COLUNAS_FII = [
  ["preco", "Preço (R$)", (v) => num(v, 2)], ["pl", "Patrimônio", reais], ["pvp", "P/VP", vezes], ["liquidez", "Liquidez/dia", reais],
  ["dy12", "DY 12m", (v) => pctPronto(v, 2)], ["vacancia", "Vacância", (v) => pctPronto(v, 1)],
];
const vacFii = (f) => (f.aviso_vacancia ? `<span title="Valor como informado; parece ser a taxa de ocupação (veja a página do fundo)">⚠ ${pctPronto(f.vacancia, 1)}</span>` : pctPronto(f.vacancia, 1));
const mediaFii = (v) => { v = v.filter((x) => x != null && isFinite(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
const medianaFii = (v) => {
  v = v.filter((x) => x != null && isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

async function paginaFiis(aba) {
  if (!ABAS_FIIS.some(([k]) => k === aba)) aba = "visao";
  const d = await dados("dados/fiis.json").catch(() => null);
  const abas = `<div class="abas">${ABAS_FIIS.map(([k, n]) => `<a href="#/on/fiis/${k}" class="${k === aba ? "ativo" : ""}">${n}</a>`).join("")}</div>`;
  if (!d || !d.fundos || !d.fundos.length) {
    app.innerHTML = `<div class="cabecalho"><div><h1>Fundos imobiliários</h1></div></div>${abas}<p class="sub">Os fundos imobiliários entram na próxima atualização.</p>`;
    return;
  }
  const cab = `<div class="cabecalho"><div><h1>Fundos imobiliários</h1><div class="sub">FIIs de tijolo · ${d.fundos.length} fundos negociados na B3 com imóveis físicos
    em pelo menos metade do ativo · clique num fundo para abrir a página dele</div></div>
    <a class="botao" href="downloads/fiis.xlsx" download>Baixar planilha dos FIIs</a></div>`;
  if (aba === "planilhao") return planilhaoFiis(d, cab, abas);
  return visaoFiis(d, cab, abas);
}

function visaoFiis(d, cab, abas) {
  const M = d.mercado, segs = d.segmentos;
  if (!FII_SEGMENTO || !segs.some((s) => s.segmento === FII_SEGMENTO)) FII_SEGMENTO = segs[0].segmento;
  const ntnb = d.ntnb;
  app.innerHTML = `${cab}${abas}
    <div class="grade-cartoes">
      ${cartao("Fundos", num(M.fundos, 0), "FIIs de tijolo negociados")}
      ${cartao("Patrimônio líquido", reais(M.pl), "soma dos fundos (informe mensal)")}
      ${cartao("Valor de mercado", reais(M.valor_mercado), "preço × cotas emitidas")}
      ${cartao("P/VP do mercado", vezes(M.media_ponderada_pvp), `valor de mercado ÷ patrimônio · mediana ${vezes(M.mediana_pvp)}`)}
      ${cartao("Dividend yield 12m", pctPronto(M.mediana_dy12, 2), "mediana dos fundos")}
      ${cartao("NTN-B ~5 anos", ntnb ? `${num(ntnb.taxa, 2)}%` : "—", ntnb ? `IPCA+ ${ntnb.vencimento.slice(0, 4)} · taxa real · ${dataBR(ntnb.data)}` : "")}
      ${cartao("Spread DY − NTN-B", d.spread_dy_ntnb != null ? `${num(d.spread_dy_ntnb, 2)} p.p.` : "—", "mediana do DY 12m − taxa real")}
      ${cartao("Liquidez diária", reais(M.liquidez), `soma · média por pregão de ${d.pregoes ? `${dataBR(d.pregoes[0])} a ${dataBR(d.pregoes[1])}` : "—"}`)}
      ${cartao("Vacância física", pctPronto(M.mediana_vacancia, 1), "mediana dos fundos (informe trimestral)")}
    </div>
    <div class="grade">
      <div class="painel largo" data-info="fii_segmentos"><h2>Segmentos · medianas</h2><div class="rolagem"><table class="tabela" id="tab-seg-fii">
        <tr><th style="text-align:left">Segmento (CVM)</th><th>Fundos</th><th>Patrimônio</th><th>% do total</th><th>P/VP</th><th>DY 12m</th><th>Spread NTN-B</th><th>Vacância</th><th>Inadimpl.</th></tr>
        ${segs.map((s) => `<tr class="clicavel" data-seg="${esc(s.segmento)}"><td style="text-align:left">${esc(s.segmento)}</td><td>${s.fundos}</td><td>${reais(s.pl)}</td>
          <td>${pct(s.pl / M.pl)}</td><td>${vezes(s.mediana_pvp)}</td><td>${pctPronto(s.mediana_dy12, 2)}</td>
          <td>${s.mediana_dy12 != null && ntnb ? `${num(s.mediana_dy12 - ntnb.taxa, 2)} p.p.` : "—"}</td>
          <td>${pctPronto(s.mediana_vacancia, 1)}</td><td>${pctPronto(s.mediana_inadimplencia, 1)}</td></tr>`).join("")}
      </table></div><div class="nota">Segmento como a administradora informa à CVM (informe mensal). "Multicategoria" reúne fundos com imóveis de mais de um tipo.
        Clique num segmento para compará-lo abaixo.</div></div>
      ${painelG("fii-dy-seg", "Dividend yield 12m por segmento (mediana) × NTN-B ~5 anos (%)", "fii_spread")}
      ${painelG("fii-pvp-seg", "P/VP por segmento (mediana)", "fii_pvp")}
      <div class="painel largo" data-info="fii_comparativo" id="comparativo-fii"></div>
      <div class="painel" data-info="fii_universo"><h2>Quais fundos entram</h2><div class="rolagem"><table class="tabela">
        <tr><th style="text-align:left">Fundos imobiliários com informe na CVM</th><th>Fundos</th></tr>
        <tr class="subtotal"><td style="text-align:left">FIIs de tijolo nesta seção</td><td>${d.fundos.length}</td></tr>
        ${[["sem_bolsa", "Sem cota negociada na bolsa"], ["informe_antigo", "Sem informe mensal nos últimos 5 meses"],
          ["pouco_imovel", "Imóveis físicos abaixo de metade do ativo (papel, fundos de fundos, SPEs)"], ["sem_imovel_pronto", "Sem imóvel pronto para renda no informe trimestral"],
          ["sem_negocio", "Sem negócio na B3 no último mês"]].map(([k, r]) => `<tr><td style="text-align:left;white-space:normal" class="sub">${r}</td><td>${num((d.fora_do_universo || {})[k], 0)}</td></tr>`).join("")}
      </table></div></div>
    </div>
    <div class="nota secao">Fontes: ${esc(d.fontes.cvm)}; ${esc(d.fontes.b3)}; ${esc(d.fontes.fnet)}. P/VP, dividend yield, vacância física, inadimplência e
      liquidez são calculados a partir dos números da fonte (veja o ⓘ de cada painel). Atualizado em ${esc(d.gerado_em.replace("T", " "))}.</div>`;
  const rot = segs.map((s) => s.segmento);
  grafico(document.getElementById("fii-dy-seg"), { rotulos: rot, eixoEsq: "pctPronto", series: [
    { nome: "DY 12m (mediana)", valores: segs.map((s) => s.mediana_dy12), tipo: "bar", cor: COR.verde },
    ...(ntnb ? [{ nome: `NTN-B ${ntnb.vencimento.slice(0, 4)} (taxa real)`, valores: segs.map(() => ntnb.taxa), tipo: "line", tracejado: true, cor: COR.ambar }] : [])] });
  grafico(document.getElementById("fii-pvp-seg"), { rotulos: rot, eixoEsq: "vezes", series: [
    { nome: "P/VP (mediana)", valores: segs.map((s) => s.mediana_pvp), tipo: "bar", cor: COR.azul },
    { nome: "1,0x", valores: segs.map(() => 1), tipo: "line", tracejado: true, cor: COR.cinza }] });
  document.getElementById("tab-seg-fii").addEventListener("click", (ev) => {
    const tr = ev.target.closest("[data-seg]"); if (!tr) return;
    FII_SEGMENTO = tr.dataset.seg; comparativoFii(d);
    document.getElementById("comparativo-fii").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  comparativoFii(d);
}

// Comparativo por segmento: cada fundo contra a média e a mediana do segmento (▲ acima da média, ▼ abaixo)
function comparativoFii(d) {
  const el = document.getElementById("comparativo-fii");
  const fs = d.fundos.filter((f) => (f.segmento || "Não informado") === FII_SEGMENTO);
  const cols = [["pvp", "P/VP", vezes], ["dy12", "DY 12m", (v) => pctPronto(v, 2)], ["vacancia", "Vacância", (v) => pctPronto(v, 1)],
    ["inadimplencia", "Inadimpl.", (v) => pctPronto(v, 1)], ["pl", "Patrimônio", reais], ["liquidez", "Liquidez/dia", reais]];
  const valido = (f, k) => !(k === "vacancia" && f.aviso_vacancia);
  const media = Object.fromEntries(cols.map(([k]) => [k, mediaFii(fs.filter((f) => valido(f, k)).map((f) => f[k]))]));
  const mediana = Object.fromEntries(cols.map(([k]) => [k, medianaFii(fs.filter((f) => valido(f, k)).map((f) => f[k]))]));
  const celula = (f, k, fmt) => {
    const v = f[k], m = media[k];
    if (v == null || m == null || !valido(f, k)) return `<td>${k === "vacancia" ? vacFii(f) : fmt(v)}</td>`;
    const lado = v > m * 1.0001 ? "acima" : v < m * 0.9999 ? "abaixo" : "";
    return `<td class="${lado}">${fmt(v)}${lado ? (lado === "acima" ? " ▲" : " ▼") : ""}</td>`;
  };
  el.innerHTML = `<h2>Comparativo por segmento</h2>
    <div class="seletor seletor-editoria" id="seg-fii" style="margin-bottom:8px">${d.segmentos.map((s) =>
      `<button data-seg="${esc(s.segmento)}" class="${s.segmento === FII_SEGMENTO ? "ativo" : ""}">${esc(s.segmento)} (${s.fundos})</button>`).join("")}</div>
    <div class="rolagem rolagem-y" style="max-height:70vh"><table class="tabela">
      <tr><th style="text-align:left">Fundo</th>${cols.map(([, r]) => `<th>${r}</th>`).join("")}</tr>
      <tr class="subtotal"><td style="text-align:left">Média do segmento</td>${cols.map(([k, , fmt]) => `<td>${fmt(media[k])}</td>`).join("")}</tr>
      <tr class="subtotal"><td style="text-align:left">Mediana do segmento</td>${cols.map(([k, , fmt]) => `<td>${fmt(mediana[k])}</td>`).join("")}</tr>
      ${fs.map((f) => `<tr class="clicavel" onclick="location.hash='#/on/fii/${esc(f.ticker)}'"><td style="text-align:left"><b>${esc(f.ticker)}</b>
        <span class="sub">${esc((f.nome || "").slice(0, 34))}</span></td>${cols.map(([k, , fmt]) => celula(f, k, fmt)).join("")}</tr>`).join("")}
    </table></div>
    <div class="nota">▲ acima e ▼ abaixo da média simples dos fundos do segmento em cada indicador (sem juízo de melhor ou pior: P/VP baixo, por exemplo,
      pode ser desconto ou reflexo de problema). Vacância marcada com ⚠ fica fora da média (veja a página do fundo). Clique num fundo para abrir a página dele.</div>`;
  document.getElementById("seg-fii").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-seg]"); if (!b) return;
    FII_SEGMENTO = b.dataset.seg; comparativoFii(d);
  });
}

let CORTE_FII = { pl: "350", liq: "1" };  // mínimos do planilhão em R$ milhões (padrão pedido pelo usuário); "" = sem mínimo
function planilhaoFiis(d, cab, abas) {
  // a mesma gestora aparece na CVM com grafias diferentes (maiúsculas, ponto final): o filtro junta pela chave, a tabela mostra como informado
  const chaveG = (g) => (g || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  const segmentos = [...new Set(d.fundos.map((f) => f.segmento).filter(Boolean))].sort();
  const gestoras = [...new Map(d.fundos.filter((f) => f.gestor).map((f) => [chaveG(f.gestor), f.gestor]))].sort((a, b) => a[0].localeCompare(b[0]));
  const opcoes = (lista, atual) => lista.map(([v, r]) => `<option value="${v}"${v === atual ? " selected" : ""}>${r}</option>`).join("");
  app.innerHTML = `${cab}${abas}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <input class="filtro" id="busca-fii" placeholder="Buscar por ticker, nome ou gestora (ex.: HGLG, Pátria)">
      <select class="filtro" id="pl-fii-f" title="Patrimônio líquido mínimo" style="max-width:230px">${opcoes([["", "Qualquer patrimônio"], ["100", "PL ≥ R$ 100 mi"], ["350", "PL ≥ R$ 350 mi"],
        ["500", "PL ≥ R$ 500 mi"], ["1000", "PL ≥ R$ 1 bi"], ["2000", "PL ≥ R$ 2 bi"]], CORTE_FII.pl)}</select>
      <select class="filtro" id="liq-fii-f" title="Liquidez média mínima por pregão" style="max-width:260px">${opcoes([["", "Qualquer liquidez"], ["0.5", "Liquidez ≥ R$ 500 mil/dia"], ["1", "Liquidez ≥ R$ 1 mi/dia"],
        ["2", "Liquidez ≥ R$ 2 mi/dia"], ["5", "Liquidez ≥ R$ 5 mi/dia"], ["10", "Liquidez ≥ R$ 10 mi/dia"]], CORTE_FII.liq)}</select>
      <select class="filtro" id="seg-fii-f" style="max-width:220px"><option value="">Todos os segmentos</option>${segmentos.map((x) => `<option>${esc(x)}</option>`).join("")}</select>
      <select class="filtro" id="ges-fii-f" style="max-width:320px"><option value="">Todas as gestoras</option>${gestoras.map(([k, g]) => `<option value="${esc(k)}">${esc(g)}</option>`).join("")}</select></div>
    <div class="painel" data-info="fii_planilhao"><div class="rolagem rolagem-y" style="max-height:75vh"><table class="tabela" id="tab-fii"></table></div>
      <div class="nota" id="nota-fii"></div></div>`;
  const campo = (x) => document.getElementById(x).value;
  const desenhar = () => {
    const q = campo("busca-fii").trim().toLowerCase(), seg = campo("seg-fii-f"), ges = campo("ges-fii-f");
    CORTE_FII = { pl: campo("pl-fii-f"), liq: campo("liq-fii-f") };
    // a busca por texto procura em todos os fundos, sem os mínimos de patrimônio e liquidez
    const minimo = (v, m) => !!q || !m || (v != null && v >= Number(m) * 1e6);
    const lista = d.fundos.filter((f) => (!q || `${f.ticker} ${f.nome || ""} ${f.gestor || ""}`.toLowerCase().includes(q))
      && minimo(f.pl, CORTE_FII.pl) && minimo(f.liquidez, CORTE_FII.liq) && (!seg || f.segmento === seg) && (!ges || chaveG(f.gestor) === ges))
      .sort((a, b) => { const x = a[ORDEM_FII.campo], y = b[ORDEM_FII.campo]; if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * (ORDEM_FII.desc ? -1 : 1); });
    const cel = 'style="text-align:center"';
    const titulo = ([k, r]) => `<th data-ordem="${k}" style="text-align:center;cursor:pointer">${r}${ORDEM_FII.campo === k ? (ORDEM_FII.desc ? " ▾" : " ▴") : ""}</th>`;
    document.getElementById("tab-fii").innerHTML = `<tr>${[["ticker", "Fundo"], ["segmento", "Segmento"], ["gestor", "Gestora"], ...COLUNAS_FII].map(titulo).join("")}</tr>
      ${lista.map((f) => `<tr class="clicavel" data-id="${esc(f.ticker)}"><td ${cel} title="${esc(f.nome || "")}"><b>${esc(f.ticker)}</b></td>
        <td ${cel} class="sub">${esc(f.segmento || "—")}</td><td ${cel} class="sub" title="${esc(f.gestor || "")}">${esc((f.gestor || "—").length > 38 ? `${f.gestor.slice(0, 37)}…` : f.gestor || "—")}</td>
        ${COLUNAS_FII.map(([k, , fmt]) => `<td ${cel}>${k === "vacancia" ? vacFii(f) : fmt(f[k])}</td>`).join("")}</tr>`).join("")}`;
    document.getElementById("nota-fii").innerHTML = `${lista.length} de ${d.fundos.length} fundos. A busca por texto procura em todos, sem os mínimos de patrimônio e liquidez. Clique no
      título da coluna para ordenar e na linha para abrir o fundo. Preço: último fechamento no arquivo oficial da B3 (COTAHIST). Patrimônio e valor patrimonial: último informe mensal à CVM;
      gestora: informe anual; vacância: último informe trimestral. DY 12m: rendimentos com data-com nos últimos 12 meses ÷ preço. Liquidez: volume médio por pregão no último mês.`;
  };
  ["busca-fii", "pl-fii-f", "liq-fii-f", "seg-fii-f", "ges-fii-f"].forEach((x) => document.getElementById(x).addEventListener(x === "busca-fii" ? "input" : "change", desenhar));
  document.getElementById("tab-fii").addEventListener("click", (ev) => {
    const th = ev.target.closest("[data-ordem]");
    if (th) { const k = th.dataset.ordem; ORDEM_FII = { campo: k, desc: ORDEM_FII.campo === k ? !ORDEM_FII.desc : !["ticker", "segmento", "gestor"].includes(k) }; desenhar(); return; }
    const tr = ev.target.closest("[data-id]"); if (tr) location.hash = `#/on/fii/${encodeURIComponent(tr.dataset.id)}`;
  });
  desenhar();
}

// Página do fundo: seções Informações, Resumo, Acompanhamento, Histórico, Indicadores, Carteira, Demonstrativos e Documentos (sem cartões)
const ABAS_FII = [["informacoes", "Informações"], ["resumo", "Resumo"], ["acompanhamento", "Acompanhamento"], ["historico", "Histórico"],
  ["indicadores", "Indicadores"], ["valuation", "Valuation"], ["carteira", "Carteira"], ["demonstrativos", "Demonstrativos"], ["documentos", "Documentos"]];
let ABA_FII = "informacoes";
const FILTROS_DOC_FII = [["todos", "Todos", null], ["fatos", "Fatos relevantes", /^fato relevante/i], ["relatorios", "Relatórios gerenciais", /relat[óo]rio gerencial/i],
  ["comunicados", "Comunicados", /^comunicado/i], ["assembleias", "Assembleias", /^assembleia/i],
  ["rendimentos", "Rendimentos", /rendimentos e amortiza/i], ["informes", "Informes periódicos", /^informes peri[óo]dicos(?!.*demonstra)/i],
  ["demonstracoes", "Demonstrações financeiras", /demonstra[çc][õo]es financeiras/i],
  ["ofertas", "Ofertas e emissões", /oferta p[úu]blica|emiss[ãa]o de cotas/i], ["regulamento", "Regulamento e atos", /regulamento|atos de delibera/i],
  ["laudos", "Laudos de avaliação", /laudo/i]];
// documentos que registram acontecimentos do fundo (Histórico) e os lidos no Acompanhamento
const DOC_ACOMP_FII = [["Relatório gerencial", /relat[óo]rio gerencial/i], ["Fato relevante", /^fato relevante/i],
  ["Comunicado", /^comunicado/i], ["Assembleia", /^assembleia/i]];
let INDIC_FII = "financeiros";
let CART_FII = "visao";

// Gráficos da planilha da gestora (carteira ponderada ou ativo a 100%): NOI e vendas com seletor (valor ou por m²; mensal, trimestral ou anual),
// SSR e SSS com o IPCA de 12 meses, ocupação e inadimplência. serie(k) devolve a série mensal; abl = chave da área (abl_propria ou abl_total).
function graficosGestora(G, pre, serie, abl, ipca12, rotulo) {
  const st = { noi: ["valor", "mensal"], vendas: ["valor", "mensal"] };
  const html = `
    <div class="painel largo" data-info="fii_gestora"><h2>NOI caixa ${rotulo}</h2>
      <div style="display:flex;gap:12px;flex-wrap:wrap">${seletorG(`${pre}-noi-m`, [["valor", "NOI"], ["m2", "NOI/m²"]], "valor")}${seletorG(`${pre}-noi-p`, [["mensal", "Mensal"], ["trimestral", "Trimestral"], ["anual", "Anual"]], "mensal")}</div>
      <div class="grafico" id="${pre}-noi"></div></div>
    <div class="painel largo" data-info="fii_gestora"><h2>Aluguel nas mesmas lojas (SSR, ano contra ano) × IPCA 12 meses (%) ${rotulo}</h2>
      ${seletorG(`${pre}-ssr-p`, [["mensal", "Mensal"], ["12m", "12 meses acumulados"]], "mensal")}<div class="grafico" id="${pre}-ssr"></div></div>
    <div class="painel largo" data-info="fii_gestora"><h2>Vendas dos lojistas ${rotulo}</h2>
      <div style="display:flex;gap:12px;flex-wrap:wrap">${seletorG(`${pre}-ven-m`, [["valor", "Vendas"], ["m2", "Vendas/m²"]], "valor")}${seletorG(`${pre}-ven-p`, [["mensal", "Mensal"], ["trimestral", "Trimestral"], ["anual", "Anual"]], "mensal")}</div>
      <div class="grafico" id="${pre}-ven"></div></div>
    <div class="painel largo" data-info="fii_gestora"><h2>Vendas nas mesmas lojas (SSS, ano contra ano) × IPCA 12 meses (%) ${rotulo}</h2>
      ${seletorG(`${pre}-sss-p`, [["mensal", "Mensal"], ["12m", "12 meses acumulados"]], "mensal")}<div class="grafico" id="${pre}-sss"></div></div>
    ${painelG(`${pre}-ocup`, `Taxa de ocupação e inadimplência líquida (%) ${rotulo}`, "fii_gestora")}`;
  // agrega por período: soma do fluxo; por m² = soma ÷ área média dos meses do período (cálculo do site)
  const agrega = (k, modo, per) => {
    const v = serie(k), a = serie(abl), grupos = new Map();
    G.meses.forEach((m, i) => {
      const chave = per === "mensal" ? m : per === "trimestral" ? `${m.slice(0, 4)}-${Math.ceil(Number(m.slice(5, 7)) / 3)}` : m.slice(0, 4);
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(i);
    });
    const rot = [], val = [];
    grupos.forEach((ix0, chave) => {
      // ano corrente incompleto: últimos 12 meses (LTM) no lugar do acumulado do ano
      const ltm = per === "anual" && ix0.length < 12 && ix0[ix0.length - 1] >= 11;
      const ix = ltm ? Array.from({ length: 12 }, (_, j) => ix0[ix0.length - 1] - 11 + j) : ix0;
      const xs = ix.map((i) => v[i]);
      if (xs.some((x) => x == null)) return;
      const soma = xs.reduce((t, x) => t + x, 0), ar = ix.map((i) => a[i]).filter((x) => x);
      const ultimoMes = G.meses[ix[ix.length - 1]];
      rot.push(per === "mensal" ? `${MESES[Number(chave.slice(5, 7)) - 1]}/${chave.slice(2, 4)}` : per === "trimestral" ? `${chave.slice(5)}T${chave.slice(2, 4)}`
        : ltm ? `LTM ${MESES[Number(ultimoMes.slice(5, 7)) - 1]}/${ultimoMes.slice(2, 4)}` : ix.length < 12 ? `${chave} (até ${MESES[Number(ultimoMes.slice(5, 7)) - 1]})` : chave);
      val.push(modo === "m2" ? (ar.length === ix.length ? soma / (ar.reduce((t, x) => t + x, 0) / ar.length) : null) : soma);
    });
    return [rot, val];
  };
  const desenharBarra = (alvo, k, nome) => {
    const [modo, per] = st[alvo], [rot, val] = agrega(k, modo, per);
    const el = document.getElementById(`${pre}-${alvo === "noi" ? "noi" : "ven"}`), velho = echarts.getInstanceByDom(el);
    if (velho) { graficos.splice(graficos.indexOf(velho), 1); velho.dispose(); }
    grafico(el, { eixoEsq: modo === "m2" ? "preco" : "reais", rotulos: rot, janela: per === "mensal" ? 36 : per === "trimestral" ? 24 : 12, series: [
      { nome: modo === "m2" ? `${nome} por m²` : nome, valores: val, tipo: "bar", cor: alvo === "noi" ? COR.verde : COR.azul }] });
  };
  const pct = (k) => G.meses.map((m, i) => [`${m}-01`, serie(k)[i] != null ? serie(k)[i] * 100 : null]).filter(([, v]) => v != null);
  const desenhar = () => {
    desenharBarra("noi", "noi_caixa", "NOI caixa");
    desenharBarra("vendas", "vendas", "Vendas");
    const desenharSS = (k, nome, cor, modo) => {
      const el = document.getElementById(`${pre}-${k}`), velho = echarts.getInstanceByDom(el);
      if (velho) { graficos.splice(graficos.indexOf(velho), 1); velho.dispose(); }
      let s = pct(k);
      // 12 meses acumulados: média das 12 variações mensais ano contra ano (aproxima a variação dos últimos 12 meses sobre os 12 anteriores; cálculo do site)
      if (modo === "12m") s = s.map(([d], i) => (i >= 11 ? [d, s.slice(i - 11, i + 1).reduce((t, [, x]) => t + x, 0) / 12] : null)).filter(Boolean);
      grafico(el, { xTempo: true, deslizante: true, inicioTempo: desde(5), eixoEsq: "pctPronto", series: [
        { nome: modo === "12m" ? `${nome} 12 meses` : nome, valores: s, tipo: "line", cor },
        { nome: "IPCA 12 meses", valores: ipca12.filter(([d]) => !s.length || d >= s[0][0]), tipo: "line", tracejado: true, cor: COR.cinza }] });
    };
    for (const [k, nome, cor] of [["ssr", "SSR", COR.ambar], ["sss", "SSS", COR.azul]]) {
      desenharSS(k, nome, cor, "mensal");
      document.getElementById(`${pre}-${k}-p`).addEventListener("click", (ev) => {
        const b = ev.target.closest("button"); if (!b) return;
        document.querySelectorAll(`#${pre}-${k}-p button`).forEach((x) => x.classList.toggle("ativo", x === b));
        desenharSS(k, nome, cor, b.dataset.k);
      });
    }
    grafico(document.getElementById(`${pre}-ocup`), { xTempo: true, deslizante: true, inicioTempo: desde(5), eixoEsq: "pctPronto", eixoDir: "pctPronto", series: [
      { nome: "Ocupação", valores: pct("ocupacao"), tipo: "line", cor: COR.verde },
      { nome: "Inadimplência líquida (eixo direito)", valores: pct("inadimplencia"), tipo: "line", eixo: "dir", cor: COR.vermelho }] });
    const liga = (id, alvo, pos, k, nome) => document.getElementById(id).addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b) return;
      document.querySelectorAll(`#${id} button`).forEach((x) => x.classList.toggle("ativo", x === b));
      st[alvo][pos] = b.dataset.k; desenharBarra(alvo, k, nome);
    });
    liga(`${pre}-noi-m`, "noi", 0, "noi_caixa", "NOI caixa"); liga(`${pre}-noi-p`, "noi", 1, "noi_caixa", "NOI caixa");
    liga(`${pre}-ven-m`, "vendas", 0, "vendas", "Vendas"); liga(`${pre}-ven-p`, "vendas", 1, "vendas", "Vendas");
  };
  return [html, desenhar];
}
const seletorG = (idSel, opcoes, atual) => `<div class="seletor seletor-editoria" id="${idSel}" style="margin-bottom:8px">${opcoes.map(([k, r]) =>
  `<button data-k="${k}" class="${k === atual ? "ativo" : ""}">${r}</button>`).join("")}</div>`;

// Planilha de fundamentos da gestora (fundos acompanhados; lida por pipeline/fiis_planilhas.py, números como na planilha)
const tabelaG = (cab, linhas) => `<table class="tabela"><tr>${cab.map(([c, esq]) => `<th${esq ? ' style="text-align:left"' : ""}>${c}</th>`).join("")}</tr>${linhas.join("")}</table>`;
const pctG = (v, c = 1) => (v == null || !isFinite(v) ? "—" : `${num(v * 100, c)}%`);
const mesG = (m) => (m ? `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}` : "—");
const ultG = (s) => { for (let i = (s || []).length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]]; return [null, null]; };
const fonteG = (G) => `Fonte: planilha de fundamentos da gestora (${esc(G.gestora)}), data-base ${mesG(G.data_base)}; números como na planilha.`;
const linhaG = (tab, nome, ultima = false) => {
  const ls = tab.linhas.filter(([n]) => n.toLowerCase().startsWith(nome.toLowerCase()));
  return (ultima ? ls[ls.length - 1] : ls[0]) || [nome, [], []];
};
const FMT_G = { fracao: (v) => pctG(v, 1), "R$": (v) => reais(v), "R$/m2": (v) => (v == null ? "—" : `R$ ${num(v, 2)}`), m2: (v) => (v == null ? "—" : `${num(v, 0)} m²`) };

function indicadoresGestora(el, G, REF) {
  const A = G.ativos, tot = (k) => (A[k] && A[k].total) || [];
  const R = G.resultado.rs_cota;
  const comDado = R.meses.map((d, i) => [d, i]).filter(([, i]) => linhaG(R, "Resultado Total")[1][i] != null);
  const mR = (nome, ultima) => comDado.map(([d, i]) => [d, linhaG(R, nome, ultima)[1][i]]);
  const L = G.meses.length - 1;
  const OPER = [["ocupacao", "Taxa de ocupação"], ["inadimplencia", "Inadimplência líquida"], ["desconto", "Desconto concedido (% da receita)"],
    ["custo_ocupacao", "Custo de ocupação (% das vendas)"], ["sss", "Vendas nas mesmas lojas (SSS)"], ["ssr", "Aluguel nas mesmas lojas (SSR)"],
    ["fluxo_veiculos", "Fluxo de veículos (variação)"], ["noi_m2_caixa", "NOI caixa por m²"], ["receita_locacao_m2", "Receita de locação por m²"], ["vendas_m2", "Vendas por m²"]];
  const media12 = (s) => { const v = s.slice(Math.max(0, L - 11), L + 1).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  // IPCA acumulado em 12 meses, para comparar com SSS e SSR
  const ip = REF.ipca_mes || [];
  const ipca12 = ip.map(([m], i) => (i >= 11 ? [`${m}-01`, (ip.slice(i - 11, i + 1).reduce((p, [, x]) => p * (1 + x / 100), 1) - 1) * 100] : null)).filter(Boolean);
  const serie = (k, mult = 100) => G.meses.map((m, i) => [`${m}-01`, tot(k)[i] != null ? tot(k)[i] * mult : null]).filter(([, v]) => v != null);
  const linhasRes = R.linhas.filter(([, v, a]) => v.some((x) => x != null) || a.some((x) => x != null));
  el.innerHTML = `
    <div class="painel largo" data-info="fii_gestora"><h2>Resultado e rendimento por cota (R$ por mês) · gestora</h2>
      <div class="rolagem">${tabelaG([["", true], ...comDado.map(([d]) => [mesG(d)]), ...R.acumulados.map((a) => [a])],
        linhasRes.map(([n, v, a]) => `<tr${/total|distribu/i.test(n) ? ' class="subtotal"' : ""}><td style="text-align:left;white-space:normal">${esc(n)}</td>${comDado.map(([, i]) => `<td>${v[i] == null ? "—" : num(v[i], 3)}</td>`).join("")}${a.map((x) => `<td>${x == null ? "—" : num(x, 3)}</td>`).join("")}</tr>`))}</div>
      <div class="nota">${fonteG(G)} Acumulados = média mensal do período. Resultado recorrente, não recorrente e reserva como a gestora classifica.</div></div>
    ${painelG("g-res", "Resultado recorrente, não recorrente e rendimento por cota (R$ por mês) · gestora", "fii_gestora")}
    ${painelG("g-reserva", "Resultado acumulado não distribuído por cota (R$, fim do mês) · gestora", "fii_gestora")}
    <div class="painel largo" data-info="fii_gestora"><h2>Operacionais do portfólio (ponderados pela participação do fundo) · gestora</h2>
      <div class="rolagem">${tabelaG([["Indicador", true], [`${mesG(G.data_base)}`], ["12 meses antes"], ["Média de 12 meses"]],
        OPER.filter(([k]) => A[k]).map(([k, n]) => { const s = tot(k), f_ = FMT_G[A[k].unidade] || ((v) => num(v, 2));
          return `<tr><td style="text-align:left">${n}</td><td>${f_(s[L])}</td><td>${f_(L >= 12 ? s[L - 12] : null)}</td><td>${f_(media12(s))}</td></tr>`; }))}</div>
      <div class="nota">${fonteG(G)} Linha "Total" de cada bloco da planilha (soma ou média ponderada pela participação do fundo em cada shopping).</div></div>
    ${painelG("g-ocup", "Taxa de ocupação e inadimplência líquida do portfólio (%) · gestora", "fii_gestora")}
    ${painelG("g-ssr", "Vendas e aluguel nas mesmas lojas (SSS e SSR) × IPCA 12 meses (%) · gestora e IBGE", "fii_gestora")}
    ${painelG("g-m2", "NOI caixa e receita de locação por m² (R$, mensal) · gestora", "fii_gestora")}
    ${painelG("g-vendas", "Vendas por m² (R$, mensal) e custo de ocupação (%) · gestora", "fii_gestora")}`;
  const dIni = desde(5);
  grafico(document.getElementById("g-res"), { eixoEsq: "preco", rotulos: comDado.map(([d]) => mesG(d)), series: [
    { nome: "Resultado recorrente", valores: mR("Resultado Recorrente").map(([, v]) => v), tipo: "bar", pilha: "r", cor: COR.verde },
    { nome: "Resultado não recorrente", valores: mR("Resultado Não Recorrente").map(([, v]) => v), tipo: "bar", pilha: "r", cor: COR.ambar },
    { nome: "Ganhos de capital", valores: mR("Ganhos de Capital").map(([, v]) => v), tipo: "bar", pilha: "r", cor: COR.roxo },
    { nome: "Rendimento a distribuir", valores: mR("Rendimentos a serem").map(([, v]) => v), tipo: "line", cor: COR.ciano }] });
  grafico(document.getElementById("g-reserva"), { eixoEsq: "preco", rotulos: comDado.map(([d]) => mesG(d)), series: [
    { nome: "Resultado acumulado não distribuído (fim do mês)", valores: mR("Resultado Acumulado Não Distribuído-Final").map(([, v]) => v), tipo: "line", cor: COR.ambar },
    { nome: "Com o resultado não distribuído do FII Paralela", valores: mR("Resultado Acumulado Não Distribuído-Final", true).map(([, v]) => v), tipo: "line", tracejado: true, cor: COR.cinza }] });
  grafico(document.getElementById("g-ocup"), { xTempo: true, deslizante: true, inicioTempo: dIni, eixoEsq: "pctPronto", eixoDir: "pctPronto", series: [
    { nome: "Taxa de ocupação", valores: serie("ocupacao"), tipo: "line", cor: COR.verde },
    { nome: "Inadimplência líquida (eixo direito)", valores: serie("inadimplencia"), tipo: "line", eixo: "dir", cor: COR.vermelho }] });
  grafico(document.getElementById("g-ssr"), { xTempo: true, deslizante: true, inicioTempo: dIni, eixoEsq: "pctPronto", series: [
    { nome: "SSS (vendas nas mesmas lojas)", valores: serie("sss"), tipo: "line", cor: COR.azul },
    { nome: "SSR (aluguel nas mesmas lojas)", valores: serie("ssr"), tipo: "line", cor: COR.ambar },
    { nome: "IPCA 12 meses", valores: ipca12.filter(([d]) => d >= `${G.meses[0]}-01`), tipo: "line", tracejado: true, cor: COR.cinza }] });
  grafico(document.getElementById("g-m2"), { xTempo: true, deslizante: true, inicioTempo: dIni, eixoEsq: "preco", series: [
    { nome: "NOI caixa por m²", valores: serie("noi_m2_caixa", 1), tipo: "line", cor: COR.verde },
    { nome: "Receita de locação por m²", valores: serie("receita_locacao_m2", 1), tipo: "line", cor: COR.azul }] });
  grafico(document.getElementById("g-vendas"), { xTempo: true, deslizante: true, inicioTempo: dIni, eixoEsq: "preco", eixoDir: "pctPronto", series: [
    { nome: "Vendas por m²", valores: serie("vendas_m2", 1), tipo: "bar", cor: COR.azul },
    { nome: "Custo de ocupação (eixo direito)", valores: serie("custo_ocupacao"), tipo: "line", eixo: "dir", cor: COR.ambar }] });
}

function carteiraGestora(el, G) {
  const A = G.ativos, L = G.meses.length - 1;
  const s = (k, n) => ((A[k] && A[k].ativos[n]) || []);
  const soma12 = (v) => { const x = v.slice(Math.max(0, L - 11), L + 1).filter((y) => y != null); return x.length === 12 ? x.reduce((a, b) => a + b, 0) : null; };
  const laudoDe = (n) => { const v = (G.laudos.laudo || {})[n] || []; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return [G.laudos.anos[i], v[i]]; return [null, null]; };
  const linhas = G.portfolio.map((p) => {
    const noi12 = soma12(s("noi_caixa", p.nome)), [ano, laudo] = laudoDe(p.nome);
    return { ...p, noi12, noi12p: noi12 != null && p.participacao != null ? noi12 * p.participacao : null, laudo, ano, laudop: laudo != null && p.participacao != null ? laudo * p.participacao : null,
      cap: noi12 != null && laudo ? noi12 / laudo : null, capOk: noi12 != null && laudo ? noi12 / laudo >= 0.03 && noi12 / laudo <= 0.25 : false, ocup: ultG(s("ocupacao", p.nome))[1], ssr: ultG(s("ssr", p.nome))[1], sss: ultG(s("sss", p.nome))[1],
      noim2: ultG(s("noi_m2_caixa", p.nome))[1] };
  }).sort((a, b) => (b.pct_noi || 0) - (a.pct_noi || 0));
  const somaK = (k) => linhas.reduce((t, x) => t + (x[k] || 0), 0);
  const capTot = (() => { const ok = linhas.filter((x) => x.capOk), l = ok.reduce((t, x) => t + x.laudop, 0); return l ? ok.reduce((t, x) => t + x.noi12p, 0) / l : null; })();
  const fora = Object.keys((A.noi_caixa || { ativos: {} }).ativos).filter((n) => !G.portfolio.some((p) => p.nome === n));
  const mi = (v) => (v == null ? "—" : num(v / 1e6, 1));
  el.innerHTML = `
    <div class="painel largo" data-info="fii_gestora"><h2>Shoppings da carteira · gestora · data-base ${mesG(G.data_base)} · ${linhas.length} ativos</h2>
      <div class="rolagem">${tabelaG([["Shopping", true], ["Local (planilha)", true], ["Administradora", true], ["Participação"], ["ABL própria (m²)"], ["% do NOI"],
        ["Ocupação"], ["SSR"], ["SSS"], ["NOI caixa/m² no mês"], ["NOI caixa 12m (R$ mi, 100%)"], ["NOI 12m na participação (R$ mi)"], ["Laudo (R$ mi, 100%)"], ["Cap rate do laudo"]],
        [...linhas.map((x) => `<tr><td style="text-align:left">${esc(x.nome)}</td><td style="text-align:left" class="sub">${esc(x.local)}</td><td style="text-align:left" class="sub">${esc(x.administradora)}</td>
          <td>${pctG(x.participacao, 1)}</td><td>${num(x.abl_propria, 0)}</td><td>${pctG(x.pct_noi, 1)}</td><td>${pctG(x.ocup, 1)}</td><td>${pctG(x.ssr, 1)}</td><td>${pctG(x.sss, 1)}</td>
          <td>${x.noim2 == null ? "—" : num(x.noim2, 2)}</td><td>${mi(x.noi12)}</td><td>${mi(x.noi12p)}</td><td>${x.laudo == null ? "—" : `${mi(x.laudo)} <span class="sub">(${x.ano})</span>`}</td><td>${x.cap != null && !x.capOk ? "⚠ " : ""}${pctG(x.cap, 1)}</td></tr>`),
        `<tr class="subtotal"><td style="text-align:left">Total</td><td></td><td></td><td></td><td>${num(somaK("abl_propria"), 0)}</td><td>${pctG(somaK("pct_noi"), 0)}</td>
          <td>${pctG(ultG((A.ocupacao || {}).total)[1], 1)}</td><td>${pctG(ultG((A.ssr || {}).total)[1], 1)}</td><td>${pctG(ultG((A.sss || {}).total)[1], 1)}</td><td></td><td></td>
          <td>${mi(somaK("noi12p"))}</td><td>${mi(somaK("laudop"))} <span class="sub">na participação</span></td><td>${pctG(capTot, 1)}</td></tr>`])}</div>
      <div class="nota">${fonteG(G)} Ocupação, SSR, SSS e NOI/m²: último mês. NOI 12m = soma dos 12 últimos meses do NOI caixa de 100% do shopping (planilha) e × participação
        (cálculo do site). Cap rate do laudo = NOI caixa 12m ÷ laudo mais recente, ambos de 100% do ativo (cálculo do site); ⚠ = fora de 3% a 25% (NOI e laudo da planilha que não parecem do mesmo ativo ou da mesma base), fica fora do cap rate total, que é
        NOI na participação ÷ laudo na participação dos demais. Local como está na capa da planilha (na de set/26, parte da coluna não confere com o nome do shopping).
        ${fora.length ? `Na série histórica, fora da carteira atual: ${fora.map(esc).join(", ")}.` : ""}</div></div>
    ${painelG("g-noi-ativo", "NOI caixa dos últimos 12 meses na participação do fundo, por shopping (R$) · gestora", "fii_gestora", "", "largo")}
    ${painelG("g-ocup-ativo", "Taxa de ocupação por shopping, maiores participações no NOI (%, mensal) · gestora", "fii_gestora", "", "largo")}`;
  const top = linhas.filter((x) => x.noi12p != null);
  grafico(document.getElementById("g-noi-ativo"), { eixoEsq: "reais", janela: 40, rotulos: top.map((x) => x.nome), series: [
    { nome: "NOI caixa 12m na participação", valores: top.map((x) => x.noi12p), tipo: "bar", cor: COR.verde }] });
  grafico(document.getElementById("g-ocup-ativo"), { xTempo: true, deslizante: true, inicioTempo: desde(5), eixoEsq: "pctPronto",
    series: linhas.slice(0, 6).map((x, j) => ({ nome: x.nome, valores: G.meses.map((m, i) => [`${m}-01`, s("ocupacao", x.nome)[i] != null ? s("ocupacao", x.nome)[i] * 100 : null]).filter(([, v]) => v != null),
      tipo: "line", cor: PALETA_DATAS[j % PALETA_DATAS.length] })) });
}

function demonstrativosGestora(G) {
  const R = G.resultado.rs_mil;
  const comDado = R.meses.map((d, i) => [d, i]).filter(([, i]) => linhaG(R, "Resultado Total")[1][i] != null);
  const linhasRes = R.linhas.filter(([, v, a]) => v.some((x) => x != null) || a.some((x) => x != null));
  const anual = (k) => ((G.noi_portfolio[k] || {}).anual) || { periodos: [], linhas: [] };
  const C_ = anual("caixa"), K_ = anual("competencia");
  const tabNoi = (t) => tabelaG([["R$ mil", true], ...t.periodos.map((p) => [p])],
    t.linhas.map(([n, v]) => `<tr${/^NOI$/.test(n) ? ' class="subtotal"' : ""}><td style="text-align:left">${esc(n)}</td>${v.map((x) => `<td>${x == null ? "—" : num(x / 1e3, 0)}</td>`).join("")}</tr>`));
  return `<div class="painel largo" data-info="fii_gestora"><h2>Resultado gerencial do fundo (R$ mil por mês) · gestora</h2>
      <div class="rolagem">${tabelaG([["", true], ...comDado.map(([d]) => [mesG(d)]), ...R.acumulados.map((a) => [a])],
        linhasRes.map(([n, v, a]) => `<tr${/total|distribu/i.test(n) ? ' class="subtotal"' : ""}><td style="text-align:left;white-space:normal">${esc(n)}</td>${comDado.map(([, i]) => `<td>${v[i] == null ? "—" : num(v[i], 0)}</td>`).join("")}${a.map((x) => `<td>${x == null ? "—" : num(x, 0)}</td>`).join("")}</tr>`))}</div>
      <div class="nota">${fonteG(G)} Demonstrativo gerencial da gestora (não auditado), ao lado das demonstrações auditadas; os dois não são comparados entre si.</div></div>
    <div class="painel largo" data-info="fii_gestora"><h2>NOI do portfólio na participação do fundo, por ano: regime de caixa · gestora</h2><div class="rolagem">${tabNoi(C_)}</div></div>
    <div class="painel largo" data-info="fii_gestora"><h2>NOI do portfólio na participação do fundo, por ano: regime de competência · gestora</h2><div class="rolagem">${tabNoi(K_)}</div>
      <div class="nota">${fonteG(G)} ${esc(String(G.data_base).slice(0, 4))}: acumulado até a data-base.</div></div>`;
}


async function paginaFii(id) {
  const [f, geral] = await Promise.all([dados(`dados/fiis/${id}.json`), dados("dados/fiis.json").catch(() => null)]);
  const C = f.cadastro, M = f.mensal, R = f.resumo, n = M.datas.length - 1;
  const cot = f.cotacao, vp = M.vp_cota[n];
  const tri = f.trimestral[f.trimestral.length - 1] || {};
  const P = f.precificacao || {}, S = f.setor_analise || { setor: C.segmento, o_que_olhar: [], analises: [] };
  const par = ((geral && geral.setores) || []).find((s) => s.setor === S.setor) || {};
  const renda = f.renda || [], K = f.contratos || { vencimentos: [], indexadores: [] };
  const docsAtivos = (f.documentos || []).filter((d) => !d.status || /^ativo/i.test(d.status))
    .sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  const textoDoc = (d) => `${d.categoria} ${d.tipo || ""} ${d.especie || ""}`;
  const vacAviso = f.avisos.some((a) => a.tipo === "vacancia_invertida");
  const mi = (x) => (x == null ? "—" : num(x / 1e6, 1));
  const milM2 = (v) => (v == null ? "—" : `R$ ${num(v / 1000, 2)} mil`);
  const mesBR = (iso) => (iso ? `${MESES[Number(iso.slice(5, 7)) - 1]}/${iso.slice(2, 4)}` : "—");
  const triBR = (iso) => (iso ? `${Math.ceil(Number(iso.slice(5, 7)) / 3)}T${iso.slice(2, 4)}` : "—");
  const tabela = (cab, linhas) => `<table class="tabela"><tr>${cab.map(([c, esq]) => `<th${esq ? ' style="text-align:left"' : ""}>${c}</th>`).join("")}</tr>${linhas.join("")}</table>`;
  const emBreve = (titulo, texto, info = "") => `<div class="painel"${info ? ` data-info="${info}"` : ""}><h2>${titulo}</h2><p class="sub">${texto}</p></div>`;
  const linkDoc = (d) => `<a href="https://fnet.bmfbovespa.com.br/fnet/publico/exibirDocumento?id=${d.id}" target="_blank" rel="noopener">${esc(d.tipo || d.categoria)}</a>`;
  const seletor = (idSel, opcoes, atual) => `<div class="seletor seletor-editoria" id="${idSel}" style="margin-bottom:8px">${opcoes.map(([k, r]) =>
    `<button data-k="${k}" class="${k === atual ? "ativo" : ""}">${r}</button>`).join("")}</div>`;
  const aoEscolher = (idSel, fn) => document.getElementById(idSel).addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    document.querySelectorAll(`#${idSel} button`).forEach((x) => x.classList.toggle("ativo", x === b)); fn(b.dataset.k);
  });

  // séries
  const pvp = cot.datas.map((d, i) => {
    let k = -1; for (let j = 0; j < M.datas.length; j++) if (M.datas[j] <= d) k = j;
    return [d, k >= 0 && M.vp_cota[k] ? cot.fechamento[i] / M.vp_cota[k] : null];
  }).filter(([, v]) => v != null);
  const porMes = {}; f.rendimentos.forEach(([d, v]) => (porMes[d.slice(0, 7)] = (porMes[d.slice(0, 7)] || 0) + v));
  const meses = Object.keys(porMes).sort();
  const precoNoMes = (m) => { let p = null; cot.datas.forEach((d, i) => { if (d.slice(0, 7) <= m) p = cot.fechamento[i]; }); return p; };
  const vpNoMes = (m) => { let v = null; M.datas.forEach((d, i) => { if (d.slice(0, 7) <= m && M.vp_cota[i]) v = M.vp_cota[i]; }); return v; };
  const umAno = (m) => `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`;
  const soma12 = (m) => meses.filter((x) => x <= m && x > umAno(m)).reduce((s, x) => s + porMes[x], 0);
  const meses12 = meses.filter((m) => umAno(m) >= meses[0]);
  const dy12 = meses12.map((m) => [`${m}-01`, precoNoMes(m) ? (soma12(m) / precoNoMes(m)) * 100 : null]).filter(([, v]) => v != null);
  const dyCota = meses12.map((m) => [`${m}-01`, vpNoMes(m) ? (soma12(m) / vpNoMes(m)) * 100 : null]).filter(([, v]) => v != null);
  const ultMes = meses[meses.length - 1];
  const dyCotaHoje = ultMes && vp ? (soma12(ultMes) / vp) * 100 : null;
  const passivoAtivo = M.datas.map((d, i) => [d, M.ativo[i] && M.pl[i] != null ? ((M.ativo[i] - M.pl[i]) / M.ativo[i]) * 100 : null]).filter(([, v]) => v != null);
  const receitaPorData = Object.fromEntries(renda.map((x) => [x.data, x.receita_aluguel]));
  const rsAbl = f.trimestral.map((x) => [x.data, receitaPorData[x.data] && x.area ? (receitaPorData[x.data] * 4) / x.area : null]).filter(([, v]) => v != null);
  // NOI dos imóveis pelo caixa (aluguel recebido + outras receitas e despesas dos imóveis, sem venda e reavaliação) por m² de área: 4 trimestres ÷ área média
  const areaPorData = Object.fromEntries(f.trimestral.map((x) => [x.data, x.area]));
  const noiTri = renda.map((x) => [x.data, x.receita_aluguel_caixa != null && x.recorrente != null ? x.receita_aluguel_caixa + (x.outras_imoveis || 0) : null]);
  const noiM2 = noiTri.map(([d], i) => {
    if (i < 3) return [d, null];
    const q = noiTri.slice(i - 3, i + 1), ar = q.map(([dq]) => areaPorData[dq]);
    return [d, q.every(([, v]) => v != null) && ar.every((a) => a) ? q.reduce((t, [, v]) => t + v, 0) / (ar.reduce((t, a) => t + a, 0) / 4) : null];
  }).filter(([, v]) => v != null);

  app.innerHTML = `
    <div class="cabecalho"><div><h1>${esc(C.ticker)} · ${esc(C.nome)}</h1>
      <div class="sub">FII de tijolo · setor de análise ${esc(S.setor || C.segmento || "—")} · <a href="#/on/fiis/planilhao">voltar ao planilhão</a></div>
      <div class="sub">Dados: cotação ${dataBR(f.preco.data)} · informe mensal ${mesBR(M.datas[n])} · informe trimestral ${triBR(tri.data)}</div></div>
      <a class="botao" href="downloads/fiis/${esc(C.ticker)}.xlsx" download>Baixar planilha do fundo</a></div>
    ${f.avisos.length ? `<div class="painel" style="border-color:var(--ambar)"><h2>⚠ Pontos de atenção no que a administradora informou</h2>
      <ul style="margin:4px 0 0 18px">${f.avisos.map((a) => `<li>${esc(a.texto)}</li>`).join("")}</ul>
      <div class="nota">Os números aparecem como estão na fonte (CVM); o aviso é da verificação automática do site.</div></div>` : ""}
    <div class="abas" id="abas-fii">${ABAS_FII.map(([k, r]) => `<button data-k="${k}" class="${k === ABA_FII ? "ativo" : ""}">${r}</button>`).join("")}</div>
    <div id="aba-fii"></div>
    <div class="nota secao">Fontes: CVM (informes mensal e trimestral), B3 (cotação oficial e liquidez, COTAHIST), Fundos.NET (documentos e avisos de rendimentos)
      e Yahoo (cotação semanal dos gráficos e rendimentos anteriores ao primeiro aviso lido, não oficial). Números iguais aos informados pela administradora;
      os indicadores calculados pelo site estão explicados no ⓘ de cada quadro.</div>`;
  const area = () => document.getElementById("aba-fii");

  const ABAS = {
    informacoes: () => {
      const naoInf = '<span class="sub">não informado</span>';
      const val = (v) => (v == null || v === "" ? naoInf : esc(v));
      const cnpjFmt = (c) => { const d = String(c || "").replace(/\D/g, ""); return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : c; };
      const quadroInf = (titulo, info, linhas, nota = "") => `<div class="painel" data-info="${info}"><h2>${titulo}</h2><div class="rolagem">${tabela([["", true], ["", true]],
        linhas.map(([k, v]) => `<tr><td style="text-align:left;white-space:normal;width:42%" class="sub">${k}</td><td style="text-align:left;white-space:normal">${v}</td></tr>`))}</div>${nota ? `<div class="nota">${nota}</div>` : ""}</div>`;
      const ultimoDoc = (re) => docsAtivos.find((d) => re.test(textoDoc(d)));
      const regulamento = ultimoDoc(/^regulamento/i);
      const alteracao = docsAtivos.find((d) => /^regulamento|altera[çc][ãa]o do regulamento/i.test(textoDoc(d)));
      const relatorio = ultimoDoc(/relat[óo]rio gerencial/i);
      const docLink = (d, txt) => (d ? `<a href="https://fnet.bmfbovespa.com.br/fnet/publico/exibirDocumento?id=${d.id}" target="_blank" rel="noopener">${txt}</a>` : naoInf);
      const taxaMes = M.taxa_adm[n], custMes = (M.custodia || [])[n];
      const pol = C.politica_remuneracao;
      const perf = pol == null ? null : /performance|desempenho/i.test(pol) ? "prevista: veja a política de remuneração abaixo" : "não aparece na política de remuneração";
      const anualRef = C.informe_anual ? `informe anual de ${C.informe_anual.slice(0, 4)}` : "informe anual";
      const site = C.site ? `<a href="${esc(/^https?:/.test(C.site) ? C.site : `https://${C.site}`)}" target="_blank" rel="noopener">${esc(C.site)}</a>` : naoInf;
      area().innerHTML = `<div class="grade">
        ${quadroInf("Identificação", "fii_cadastro", [["Nome", val(C.nome)], ["Ticker", val(C.ticker)], ["CNPJ", val(C.cnpj)], ["ISIN", val(C.isin)],
          ["Início das atividades", C.inicio ? dataBR(C.inicio) : naoInf],
          ["Prazo de duração", C.data_prazo ? `${val(C.prazo)} (até ${dataBR(C.data_prazo)})` : val(C.prazo)],
          ["Encerramento do exercício social", val(C.exercicio_social)], ["Público-alvo", val(C.publico && C.publico.charAt(0) + C.publico.slice(1).toLowerCase())]])}
        ${quadroInf("Classificação", "fii_setor_analise", [["Segmento na CVM", val(C.segmento)],
          ["Setor de análise", `${val(S.setor)}${S.origem === "análise" ? ' <span class="sub">(atribuído na análise do fundo)</span>' : ""}`],
          ["Tipo de gestão", val(C.gestao)]])}
        ${quadroInf("Prestadores de serviço", "fii_prestadores", [["Administrador", C.administrador ? `${esc(C.administrador)} <span class="sub">CNPJ ${esc(cnpjFmt(C.cnpj_administrador))}</span>` : naoInf],
          ["Gestor", C.gestor ? `${esc(C.gestor)} <span class="sub">CNPJ ${esc(cnpjFmt(C.cnpj_gestor))}</span>` : naoInf],
          ["Auditor independente", val(C.auditor)]], `Administrador: informe mensal à CVM. Gestor e auditor: ${anualRef} à CVM.`)}
        ${quadroInf("Taxas e custos", "fii_taxas", [
          ["Taxa de administração no mês", taxaMes != null ? `${num(taxaMes, 4)}% do patrimônio <span class="sub">(≈ ${num(taxaMes * 12, 2)}% ao ano)</span>` : naoInf],
          ["Custódia no mês", custMes != null ? `${num(custMes, 4)}% do patrimônio` : naoInf],
          ["Taxa de performance", perf ? esc(perf) : naoInf]],
          `Percentuais do informe mensal de ${mesBR(M.datas[n])} (despesa do mês ÷ patrimônio). O valor anual é uma aproximação (× 12).`)}
        ${quadroInf("Cotas e cotistas", "fii_cadastro", [["Cotas emitidas", num(M.cotas[n], 0)], ["Número de cotistas", num(M.cotistas[n], 0)],
          ["Patrimônio líquido", reais(M.pl[n])], ["Valor patrimonial da cota", vp != null ? `R$ ${num(vp, 2)}` : naoInf], ["Ativo total", reais(M.ativo[n])],
          ["Valor de mercado", R.valor_mercado != null ? `${reais(R.valor_mercado)} <span class="sub">(cotação de ${dataBR(f.preco.data)} × cotas)</span>` : naoInf],
          ["Liquidez diária", f.preco.liquidez != null ? `${reais(f.preco.liquidez)} <span class="sub">· ${num(f.preco.negocios_dia, 0)} negócios por pregão</span>` : naoInf]],
          `Informe mensal de ${mesBR(M.datas[n])}; liquidez e negócios: média por pregão no último mês (B3).`)}
        ${quadroInf("Política e regulamento", "fii_regulamento", [["Objetivo e política de investimento", '<span class="sub">a preencher (leitura do regulamento por IA)</span>'],
          ["Última alteração do regulamento", alteracao ? `${dataBR((alteracao.data || "").slice(0, 10))} <span class="sub">· ${esc(alteracao.tipo || alteracao.categoria)}</span>` : naoInf]])}
        ${quadroInf("Links", "fii_cadastro", [["Site", site], ["Regulamento vigente", docLink(regulamento, `Regulamento de ${dataBR(((regulamento || {}).data || "").slice(0, 10))}`)],
          ["Último relatório gerencial", docLink(relatorio, `Relatório gerencial${relatorio && relatorio.referencia ? ` de ${mesBR(`${relatorio.referencia.slice(0, 7)}-01`)}` : ""}`)]],
          "Documentos ativos no Fundos.NET.")}
        ${pol ? `<div class="painel largo" data-info="fii_taxas"><h2>Política de remuneração</h2><p style="white-space:normal">${esc(pol)}</p>
          <div class="nota">Texto como a administradora informou no ${anualRef} à CVM.</div></div>` : ""}
      </div>`;
    },
    resumo: () => {
      // Resumo: situação atual contra o próprio histórico e o setor, evolução com os acontecimentos, sinais automáticos e posição no setor
      const T = f.indicadores_tri || { datas: [] }, H = par.historico || { datas: [] }, L = S.limites_sinais || {};
      const ini5 = desde(5), setorNome = S.setor || C.segmento || "setor";
      const serieT = (k) => T.datas.map((d, i) => [d, T[k] ? T[k][i] : null]).filter(([, v]) => v != null);
      const serieH = (k) => H.datas.map((d, i) => [d, H[k] ? H[k][i] : null]).filter(([, v]) => v != null);
      const receitaT = renda.map((x) => [x.data, x.receita_aluguel != null ? x.receita_aluguel / 1e6 : null]).filter(([, v]) => v != null);
      const rendT = T.datas.map((d) => [d, porMes[d.slice(0, 7)] ?? null]).filter(([, v]) => v != null);
      const ultimo = (s) => (s.length ? s[s.length - 1][1] : null);
      const pct1 = (v) => pctPronto(v, 1), pct2 = (v) => pctPronto(v, 2), pp = (v) => (v == null ? "—" : `${num(v, 2)} p.p.`);
      const IND = [["Preço"],
        { k: "pvp", nome: "P/VP", hoje: R.pvp, serie: serieT("pvp"), med: par.mediana_pvp, fmt: vezes, tol: 0.02 },
        { k: "dy12", nome: "DY 12m", hoje: R.dy12, serie: serieT("dy12"), med: par.mediana_dy12, fmt: pct2, tol: 0.2 },
        { k: "spread", nome: "Spread DY 12m − NTN-B ~5 anos", hoje: R.spread, serie: serieT("spread"), med: par.mediana_spread, fmt: pp, tol: 0.2 },
        { k: "cap_implicito", nome: "Cap rate implícito", hoje: P.cap_valido ? P.cap_implicito : null, serie: serieT("cap_implicito"), med: par.mediana_cap_implicito, fmt: pct2, tol: 0.2 },
        ["Renda"],
        { k: "cobertura_recorrente", nome: "Resultado recorrente ÷ rendimentos (4 trimestres)", hoje: R.cobertura_recorrente, serie: serieT("cobertura_recorrente"),
          med: par.mediana_cobertura_recorrente, fmt: vezes, tol: 0.02 },
        ["Imóveis e risco"],
        { k: "vacancia", nome: `Vacância física${vacAviso ? " ⚠" : ""}`, hoje: R.vacancia, serie: serieT("vacancia"), med: par.mediana_vacancia, fmt: pct1, tol: 0.5 },
        { k: "vencendo_12m", nome: "Receita com contrato vencendo em 12 meses", hoje: R.vencendo_12m, serie: serieT("vencendo_12m"), med: par.mediana_vencendo_12m, fmt: pct1, tol: 1 },
        { k: "divida_ativo", nome: "Dívida ÷ ativo", hoje: R.divida_ativo, serie: serieT("divida_ativo"), med: par.mediana_divida_ativo, fmt: pct1, tol: 0.5 }];
      // faixa de 5 anos (trimestres + hoje), posição e tendência de 12 meses
      IND.forEach((x) => {
        if (Array.isArray(x)) return;
        const v5 = x.serie.filter(([d]) => d >= ini5).map(([, v]) => v);
        x.n5 = v5.length;
        const todos = x.hoje != null ? [...v5, x.hoje] : v5;
        x.mn = todos.length ? Math.min(...todos) : null; x.mx = todos.length ? Math.max(...todos) : null;
        x.min5 = v5.length ? Math.min(...v5) : null; x.max5 = v5.length ? Math.max(...v5) : null;
        x.ult5 = x.serie.slice(-5).map(([, v]) => v);
        const p = [];
        x.fora = 0;
        if (x.hoje != null && v5.length >= 4) {
          const amp = x.max5 - x.min5 || 1;
          if (x.hoje < x.min5 - 1e-9) { p.push("abaixo de toda a faixa de 5 anos"); x.fora = -1; }
          else if (x.hoje > x.max5 + 1e-9) { p.push("acima de toda a faixa de 5 anos"); x.fora = 1; }
          else if (x.hoje - x.min5 <= amp * 0.1) p.push("perto da mínima de 5 anos");
          else if (x.max5 - x.hoje <= amp * 0.1) p.push("perto da máxima de 5 anos");
          else p.push("no meio da faixa de 5 anos");
        }
        if (x.hoje != null && x.med != null) {
          const tol = Math.max(Math.abs(x.med) * 0.05, x.tol);
          p.push(x.hoje > x.med + tol ? "acima da mediana do setor" : x.hoje < x.med - tol ? "abaixo da mediana do setor" : "perto da mediana do setor");
        }
        if (x.ult5.length >= 2) {
          const d = x.ult5[x.ult5.length - 1] - x.ult5[0];
          p.push(Math.abs(d) <= x.tol ? "estável em 12 meses" : d > 0 ? "subindo em 12 meses" : "caindo em 12 meses");
        }
        x.leitura = p.join(" · ");
      });
      const barra = (x) => {
        if (x.mn == null) return '<span class="sub">—</span>';
        const W = 150, px = (z) => 6 + ((z - x.mn) / ((x.mx - x.mn) || 1)) * (W - 12);
        const medX = x.med != null ? px(Math.min(Math.max(x.med, x.mn), x.mx)) : null;
        const med = medX != null ? `<line x1="${medX}" x2="${medX}" y1="1" y2="15" stroke="${COR.texto}" stroke-width="1.5" opacity="${x.med < x.mn || x.med > x.mx ? 0.35 : 0.9}"/>` : "";
        const faixa = x.min5 != null ? `<rect x="${px(x.min5)}" y="6" width="${Math.max(2, px(x.max5) - px(x.min5))}" height="4" rx="2" fill="${COR.cinza}" opacity="0.55"/>` : "";
        const ponto = x.hoje != null ? `<circle cx="${px(x.hoje)}" cy="8" r="4.5" fill="${x.fora ? COR.ambar : COR.azul}"/>` : "";
        return `<svg width="${W}" height="16" style="vertical-align:middle">${faixa}${med}${ponto}</svg>
          <div class="sub" style="font-size:10px">${x.min5 != null ? `${x.fmt(x.min5)} a ${x.fmt(x.max5)}` : ""}</div>`;
      };
      const spark = (x) => {
        const v = x.ult5.filter((z) => z != null);
        if (v.length < 2) return '<span class="sub">—</span>';
        const a = Math.min(...v), b = Math.max(...v);
        const pts = v.map((z, i) => `${3 + i * (54 / (v.length - 1))},${13 - ((z - a) / ((b - a) || 1)) * 10}`).join(" ");
        return `<svg width="60" height="16" style="vertical-align:middle"><polyline points="${pts}" fill="none" stroke="${COR.ambar}" stroke-width="1.5"/></svg>`;
      };
      const linhasSit = IND.map((x) => (Array.isArray(x)
        ? `<tr><td colspan="6" style="text-align:left;color:var(--texto-forte);padding-top:10px">${x[0]}</td></tr>`
        : `<tr><td style="text-align:left;white-space:normal">${x.nome}</td><td style="color:var(--texto-forte)">${x.fmt(x.hoje)}</td>
            <td style="text-align:center">${barra(x)}</td><td>${x.med != null ? x.fmt(x.med) : '<span class="sub">—</span>'}</td><td>${spark(x)}</td>
            <td style="text-align:left;white-space:normal;${x.fora ? "color:var(--ambar)" : ""}" class="${x.fora ? "" : "sub"}">${x.leitura || "—"}</td></tr>`));

      // sinais automáticos (regras simples com os limites do setor em secoes/fiis/setores.json)
      const ind = Object.fromEntries(IND.filter((x) => !Array.isArray(x)).map((x) => [x.k, x]));
      const sinais = [];
      const sinal = (cor, txt) => sinais.push([cor, txt]);
      const pv = ind.pvp;
      if (pv.fora) sinal(COR.ambar, `P/VP de ${vezes(pv.hoje)}: ${pv.fora < 0 ? "abaixo" : "acima"} de toda a faixa de 5 anos (${vezes(pv.min5)} a ${vezes(pv.max5)}).`);
      const vc = ind.vacancia;
      if (vacAviso) sinal(COR.cinza, "Vacância informada à CVM parece ser a taxa de ocupação (veja o aviso no topo): fica fora dos sinais e das medianas.");
      else if (vc.hoje != null && vc.n5 >= 4) {
        if (vc.hoje <= vc.min5 + 1e-9) sinal(COR.verde, `Vacância física de ${pct1(vc.hoje)}: a menor dos últimos 5 anos.`);
        else if (vc.hoje >= vc.max5 - 1e-9) sinal(COR.vermelho, `Vacância física de ${pct1(vc.hoje)}: a maior dos últimos 5 anos.`);
      }
      if (!vacAviso && vc.hoje != null && L.vacancia_max != null && vc.hoje > L.vacancia_max) sinal(COR.vermelho, `Vacância física de ${pct1(vc.hoje)}, acima do limite de ${pct1(L.vacancia_max)} usado para o setor.`);
      // última mudança do rendimento nos últimos 12 meses
      const ult12 = meses.length ? meses.filter((m) => m > umAno(meses[meses.length - 1])) : [];
      for (let i = ult12.length - 1; i > 0 && L.rendimento_variacao != null; i--) {
        const a = porMes[ult12[i - 1]], b = porMes[ult12[i]], v = a ? (b / a - 1) * 100 : 0;
        if (Math.abs(v) >= L.rendimento_variacao) {
          sinal(i === ult12.length - 1 ? (v > 0 ? COR.verde : COR.vermelho) : COR.cinza,
            `Rendimento ${v > 0 ? "aumentado" : "reduzido"} de R$ ${num(a, 2)} para R$ ${num(b, 2)} por cota (${num(v, 1)}%, data-com em ${mesBR(`${ult12[i]}-01`)}).`);
          break;
        }
      }
      const cr = ind.cobertura_recorrente, r4 = renda.slice(-4);
      if (cr.hoje != null && L.cobertura_min != null && cr.hoje < L.cobertura_min) {
        const somaR = (k) => r4.reduce((a, x) => a + (x[k] || 0), 0) / 1e6;
        const partes = [["venda de imóveis", somaR("venda_imoveis")], ["venda de títulos e cotas", somaR("venda_tvm")], ["ajustes a valor justo", somaR("ajuste_valor")]]
          .filter(([, v]) => Math.abs(v) >= 0.05).map(([n_, v]) => `${n_} R$ ${num(v, 1)} mi`).join(", ");
        sinal(COR.ambar, `Resultado recorrente dos últimos 4 trimestres cobre ${vezes(cr.hoje)} dos rendimentos declarados: parte do rendimento veio de resultado não recorrente${partes ? ` (${partes})` : ""}.`);
      }
      const rc = receitaT.length >= 5 && receitaT[receitaT.length - 5][1] ? (receitaT[receitaT.length - 1][1] / receitaT[receitaT.length - 5][1] - 1) * 100 : null;
      if (rc != null && L.receita_variacao != null && Math.abs(rc) >= L.receita_variacao) sinal(rc > 0 ? COR.verde : COR.vermelho,
        `Receita de aluguel ${rc > 0 ? "+" : ""}${num(rc, 0)}% em 12 meses (${triBR(receitaT[receitaT.length - 5][0])} → ${triBR(receitaT[receitaT.length - 1][0])}).`);
      const vn = ind.vencendo_12m, ate3 = (K.vencimentos.find(([k]) => k === "até 3 meses") || [])[1];
      if (vn.hoje != null && L.vencendo_12m_max != null && vn.hoje > L.vencendo_12m_max) sinal(COR.ambar,
        `${pct1(vn.hoje)} da receita tem contrato vencendo em 12 meses${ate3 != null ? ` (${pct1(ate3)} em até 3 meses)` : ""}, acima de ${pct1(L.vencendo_12m_max)}.`);
      const dv = ind.divida_ativo;
      if (dv.hoje != null && L.divida_ativo_max != null && dv.hoje > L.divida_ativo_max) sinal(COR.vermelho, `Dívida de ${pct1(dv.hoje)} do ativo, acima do limite de ${pct1(L.divida_ativo_max)} usado para o setor.`);
      else if (dv.hoje != null && dv.med != null && dv.hoje > Math.max(dv.med * 2, dv.med + 2)) sinal(COR.ambar, `Dívida de ${pct1(dv.hoje)} do ativo, bem acima da mediana do setor (${pct1(dv.med)}).`);
      const sp = ind.spread;
      if (sp.hoje != null && L.spread_min != null && sp.hoje < L.spread_min) sinal(COR.ambar, `Spread DY − NTN-B de ${pp(sp.hoje)}, abaixo de ${pp(L.spread_min)}${sp.med != null ? ` (mediana do setor: ${pp(sp.med)})` : ""}.`);
      const ordem = [COR.vermelho, COR.ambar, COR.verde, COR.cinza];
      sinais.sort((a, b) => ordem.indexOf(a[0]) - ordem.indexOf(b[0]));
      const limTxt = [["vacância até", L.vacancia_max, pct1], ["cobertura mínima", L.cobertura_min, vezes], ["receita vencendo em 12 meses até", L.vencendo_12m_max, pct1],
        ["dívida ÷ ativo até", L.divida_ativo_max, pct1], ["spread mínimo", L.spread_min, pp], ["mudança do rendimento a partir de", L.rendimento_variacao, (v) => `${num(v, 0)}%`],
        ["variação da receita em 12 meses a partir de", L.receita_variacao, (v) => `${num(v, 0)}%`]].filter(([, v]) => v != null).map(([r, v, fm]) => `${r} ${fm(v)}`).join("; ");

      area().innerHTML = `<div class="grade">
        <div class="painel largo" data-info="fii_resumo_situacao"><h2>Situação atual contra os últimos 5 anos e o setor (${esc(setorNome)})</h2>
          <div class="rolagem"><table class="tabela"><tr><th style="text-align:left">Indicador</th><th>Hoje</th><th style="text-align:center">Faixa de 5 anos</th>
            <th>Mediana do setor</th><th>12 meses</th><th style="text-align:left">Leitura</th></tr>${linhasSit.join("")}</table></div>
          <div class="nota">Faixa: barra cinza = menor e maior valor nos fins de trimestre dos últimos 5 anos; ponto = hoje (âmbar quando fora da faixa); traço = mediana
            do setor hoje. 12 meses: os últimos 5 fins de trimestre. Indicadores calculados pelo site (fórmulas no ⓘ).</div></div>
        <div class="painel largo" data-info="fii_resumo_sinais"><h2>Sinais automáticos</h2>
          ${sinais.length ? sinais.map(([c, t]) => `<div style="display:flex;gap:8px;padding:4px 0;white-space:normal"><span style="width:9px;height:9px;border-radius:50%;background:${c};margin-top:4px;flex:none"></span><span>${esc(t)}</span></div>`).join("")
            : '<p class="sub">Nenhum indicador fora dos limites usados para o setor.</p>'}
          <div class="nota">Regras simples sobre os mesmos números (leitura dos dados, não recomendação). Limites do setor: ${esc(limTxt)}.</div></div>
      </div>`;


    },
    acompanhamento: () => {
      if (!f.acompanhado) {
        area().innerHTML = `<div class="grade">${emBreve("Acompanhamento", `${esc(C.ticker)} não está na lista de fundos acompanhados. O acompanhamento (leitura dos relatórios gerenciais,
          fatos relevantes, comunicados e assembleias com resumo por IA) é feito só para os fundos monitorados.`, "fii_acompanhamento")}</div>`;
        return;
      }
      const A = f.acompanhamento || {}, mesesA = Object.keys(A).sort();
      const hoje = new Date(), anoH = hoje.getFullYear(), mesH = hoje.getMonth() + 1;
      const primeiroAno = Number((mesesA[0] || `${anoH}`).slice(0, 4));
      const periodos = (tam) => {  // janelas que terminam em mês múltiplo de tam, da atual para trás, até o primeiro mês resumido
        const out = []; let fimAno = anoH, fimMes = Math.ceil(mesH / tam) * tam;
        for (let i = 0; i < 80 && fimAno >= primeiroAno; i++) {
          let iniMes = fimMes - tam + 1, iniAno = fimAno; if (iniMes < 1) { iniMes += 12; iniAno -= 1; }
          const ini = `${iniAno}-${String(iniMes).padStart(2, "0")}`, fim = `${fimAno}-${String(fimMes).padStart(2, "0")}`;
          const rot = tam === 3 ? `${fimMes / 3}º tri ${fimAno}` : tam === 6 ? `${fimMes / 6}º sem ${fimAno}` : `${fimAno}`;
          out.push({ ini, fim, rot: `${rot}${i === 0 ? " (em andamento)" : ""}` });
          fimMes -= tam; if (fimMes < 1) { fimMes += 12; fimAno -= 1; }
        }
        return out;
      };
      let visao = "3";
      const refDoc = (d) => (/^\d{4}-\d{2}/.test(d.referencia || "") ? d.referencia : d.data || "").slice(0, 7);
      const desenhar = () => {
        const ps = periodos(Number(visao)), sel = document.getElementById("per-acomp");
        const p = ps[Number(sel.value) || 0] || ps[0];
        const docs = docsAtivos.filter((d) => DOC_ACOMP_FII.some(([, re]) => re.test(textoDoc(d))) && refDoc(d) >= p.ini && refDoc(d) <= p.fim);
        const porMesDoc = {}; docs.forEach((d) => (porMesDoc[refDoc(d)] = porMesDoc[refDoc(d)] || []).push(d));
        const meses = mesesA.filter((m) => m >= p.ini && m <= p.fim).reverse();
        const docRel = (m) => (A[m].doc ? `<a href="https://fnet.bmfbovespa.com.br/fnet/publico/exibirDocumento?id=${A[m].doc}" target="_blank" rel="noopener">relatório</a>` : "");
        const bloco = (chave, titulo) => {
          const itens = meses.filter((m) => (A[m][chave] || []).length);
          return `<div class="painel" data-info="fii_acompanhamento"><h2>${titulo}</h2><div class="rolagem" style="max-height:520px">${itens.length
            ? itens.map((m) => `<div style="margin-bottom:8px"><b>${mesBR(`${m}-01`)}</b><ul style="margin:2px 0 0 16px;padding:0;white-space:normal">${A[m][chave]
              .map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>`).join("")
            : '<p class="sub">Nada registrado no período.</p>'}</div></div>`;
        };
        const semTexto = meses.filter((m) => A[m].sem_texto);
        document.getElementById("acomp-conteudo").innerHTML = `
          <div class="painel largo" data-info="fii_acompanhamento"><h2>Leitura dos relatórios gerenciais · ${esc(p.rot)}</h2>
            ${meses.length ? `<p class="sub">${meses.length} relatório(s) do período (${p.ini.split("-").reverse().join("/")} a ${p.fim.split("-").reverse().join("/")}), resumidos por IA a partir do texto do documento.
              Fatos (números e acontecimentos informados) separados dos comentários e projeções do gestor.${semTexto.length ? ` Sem texto legível (PDF só com imagem): ${semTexto.map((m) => mesBR(`${m}-01`)).join(", ")}.` : ""}</p>
            <div class="rolagem">${tabela([["Mês"], ["Indicadores informados no relatório", true], ["Documento"]], meses.map((m) => `<tr><td>${mesBR(`${m}-01`)}</td>
              <td style="text-align:left;white-space:normal">${esc(A[m].indicadores || "—")}</td><td>${docRel(m)}</td></tr>`))}</div>`
            : '<p class="sub">Nenhum relatório gerencial resumido neste período.</p>'}</div>
          ${meses.length ? bloco("rendimentos", "Rendimentos e resultado") + bloco("locacoes", "Locações e contratos") + bloco("outros_fatos", "Outros fatos")
            + bloco("gestor", "Comentários e projeções do gestor") : ""}
          <div class="painel largo" data-info="fii_acompanhamento"><h2>Documentos do período · ${docs.length}</h2><div class="rolagem">${docs.length ? tabela(
            [["Mês de referência"], ["Tipo", true], ["Documento", true], ["Entrega"]],
            Object.keys(porMesDoc).sort().reverse().flatMap((m) => porMesDoc[m].map((d) => `<tr><td>${mesBR(`${m}-01`)}</td>
              <td style="text-align:left" class="sub">${(DOC_ACOMP_FII.find(([, re]) => re.test(textoDoc(d))) || [""])[0]}</td>
              <td style="text-align:left;white-space:normal">${linkDoc(d)}</td><td>${dataBR((d.data || "").slice(0, 10))}</td></tr>`)))
            : '<p class="sub">Nenhum relatório gerencial, fato relevante, comunicado ou assembleia no período entre os documentos guardados.</p>'}</div></div>`;
      };
      const opcoesPer = () => periodos(Number(visao)).map((p, i) => `<option value="${i}">${esc(p.rot)}</option>`).join("");
      area().innerHTML = `<div class="grade">
        <div class="painel largo"><h2>Período</h2>${seletor("visao-acomp", [["3", "Trimestral"], ["6", "Semestral"], ["12", "Anual"]], visao)}
          <select class="filtro" id="per-acomp" style="max-width:260px">${opcoesPer()}</select></div>
        <div id="acomp-conteudo" class="grade" style="grid-column:1/-1"></div></div>`;
      aoEscolher("visao-acomp", (k) => { visao = k; document.getElementById("per-acomp").innerHTML = opcoesPer(); desenhar(); });
      document.getElementById("per-acomp").addEventListener("change", desenhar);
      desenhar();
    },
    historico: () => {
      const H = f.historico || [];
      if (!H.length) { area().innerHTML = `<div class="grade">${emBreve("Histórico", "Nenhum acontecimento registrado para este fundo.", "fii_historico")}</div>`; return; }
      const anos = [...new Set(H.map((e) => e.mes.slice(0, 4)))].sort().reverse();
      const PERIODOS = [["ano", "Ano inteiro", 1, 12], ["t1", "1º tri", 1, 3], ["t2", "2º tri", 4, 6], ["t3", "3º tri", 7, 9], ["t4", "4º tri", 10, 12],
        ["s1", "1º sem", 1, 6], ["s2", "2º sem", 7, 12]];
      const GRUPOS = [["todos", "Todos"], ["Imóveis", "Imóveis"], ["Cotas", "Cotas"], ["Gestão e governança", "Gestão e governança"], ["Comunicação", "Fatos e comunicados"]];
      const COR_GRUPO = { "Imóveis": "var(--azul)", "Cotas": "var(--verde)", "Gestão e governança": "var(--ambar)", "Comunicação": "var(--roxo)" };
      let ano = anos[0], periodo = "ano", grupo = "todos";
      const mesLongo = (m) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(0, 4)}`;
      const desenhar = () => {
        document.getElementById("per-hist").style.display = ano === "todos" ? "none" : "";
        const [, , mi, mf] = PERIODOS.find(([k]) => k === periodo);
        const sel = H.filter((e) => (ano === "todos" || (e.mes.slice(0, 4) === ano && Number(e.mes.slice(5, 7)) >= mi && Number(e.mes.slice(5, 7)) <= mf))
          && (grupo === "todos" || e.grupo === grupo));
        const porMesH = {}; sel.forEach((e) => (porMesH[e.mes] = porMesH[e.mes] || []).push(e));
        const contagem = Object.fromEntries(GRUPOS.slice(1).map(([g]) => [g, sel.filter((e) => e.grupo === g).length]));
        document.getElementById("hist-resumo").innerHTML = `${sel.length} acontecimento(s) · ${GRUPOS.slice(1).map(([g, r]) => `${r}: ${contagem[g]}`).join(" · ")}`;
        document.getElementById("hist-lista").innerHTML = sel.length ? Object.keys(porMesH).sort().reverse().map((m) => `
          <div style="margin:12px 0 4px;font-weight:600">${mesLongo(m)}</div>
          ${tabela([["Tipo", true], ["Acontecimento", true], ["Fonte", true]], porMesH[m].map((e) => `<tr>
            <td style="text-align:left;white-space:nowrap;vertical-align:top"><span style="border-left:3px solid ${COR_GRUPO[e.grupo] || "var(--borda)"};padding-left:6px">${esc(e.tipo)}</span></td>
            <td style="text-align:left;white-space:normal">${e.doc ? `<a href="https://fnet.bmfbovespa.com.br/fnet/publico/exibirDocumento?id=${e.doc}" target="_blank" rel="noopener">${esc(e.titulo)}</a>` : `<b>${esc(e.titulo)}</b>`}
              ${e.data ? `<span class="sub"> · ${dataBR(e.data)}</span>` : ""}
              ${e.resumo ? `<div style="white-space:normal;margin-top:2px">${esc(e.resumo)}</div>` : e.resumo === null ? '<div class="sub">resumo ainda não feito</div>' : ""}
              ${e.detalhe ? `<div class="sub">${esc(e.detalhe)}</div>` : ""}
              ${e.ref ? `<div class="sub">↳ ligado a ${mesLongo(e.ref.mes)}: ${esc(e.ref.texto)}</div>` : ""}</td>
            <td style="text-align:left;white-space:nowrap;vertical-align:top" class="sub">${esc(e.fonte)}</td></tr>`))}`).join("")
          : '<p class="sub">Nenhum acontecimento neste período.</p>';
      };
      area().innerHTML = `<div class="grade"><div class="painel largo" data-info="fii_historico"><h2>Histórico do fundo</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
          <select class="filtro" id="ano-hist" style="max-width:180px"><option value="todos">Todos os anos</option>${anos.map((a) => `<option value="${a}" ${a === ano ? "selected" : ""}>${a}</option>`).join("")}</select>
          <span id="per-hist">${seletor("per-hist-sel", PERIODOS.map(([k, r]) => [k, r]), periodo)}</span></div>
        ${seletor("grp-hist", GRUPOS, grupo)}
        <div class="sub" id="hist-resumo" style="margin-bottom:4px"></div>
        <div class="rolagem rolagem-y" id="hist-lista" style="max-height:75vh"></div>
        <div class="nota">Cada acontecimento aparece no mês em que aconteceu; quando se liga a outro anterior (encerramento de oferta, investimento em imóvel
          comprado antes), a linha "ligado a" aponta o mês de origem. Aquisições vêm do informe trimestral (o mês é o fim do trimestre); vendas têm a data exata.
          Nos fundos acompanhados, cada documento traz um resumo do que está escrito (feito com IA a partir do documento oficial; o link abre o original).</div></div></div>`;
      document.getElementById("ano-hist").addEventListener("change", (ev) => { ano = ev.target.value; desenhar(); });
      aoEscolher("per-hist-sel", (k) => { periodo = k; desenhar(); });
      aoEscolher("grp-hist", (k) => { grupo = k; desenhar(); });
      desenhar();
    },
    indicadores: async () => {
      // Indicadores enxutos: uma tabela curta (hoje, 12 meses atrás, faixa de 5 anos, mediana do setor) e até 4 gráficos por bloco
      const REF = (geral && geral.referencias) || { cdi_mes: [], ipca_mes: [], ntnb5: [] };
      const GI = f.gestora ? await dados(`dados/fiis/gestora/${id}.json`).catch(() => null) : null;
      const T = f.indicadores_tri || { datas: [] };
      const serieT = (k) => T.datas.map((d, i) => [d, T[k] ? T[k][i] : null]).filter(([, v]) => v != null);
      const ini5 = desde(5);
      const ha12 = (s) => { if (!s.length) return null; const alvo = new Date(s[s.length - 1][0]); alvo.setDate(alvo.getDate() - 360); const a = alvo.toISOString().slice(0, 10);
        let v = null; s.forEach(([d, x]) => { if (d <= a) v = x; }); return v; };
      const faixa5 = (s) => { const v = s.filter(([d]) => d >= ini5).map(([, x]) => x).filter((x) => x != null && isFinite(x)); return v.length >= 4 ? [Math.min(...v), Math.max(...v)] : null; };
      const linha = (nome, hoje, serie, med, fmt, info = "") => {
        const fx = serie ? faixa5(serie) : null;
        return `<tr><td style="text-align:left;white-space:normal">${nome}${info ? ` <span class="sub">(${info})</span>` : ""}</td><td style="color:var(--texto-forte)">${fmt(hoje)}</td>
          <td class="sub">${serie ? fmt(ha12(serie)) : "—"}</td><td class="sub">${fx ? `${fmt(fx[0])} a ${fmt(fx[1])}` : "—"}</td><td class="sub">${med != null ? fmt(med) : "—"}</td></tr>`;
      };
      const tabelaI = (titulo, info, linhas, nota) => `<div class="painel largo" data-info="${info}"><h2>${titulo}</h2><div class="rolagem">${tabela(
        [["Indicador", true], ["Hoje"], ["12 meses atrás"], ["Faixa de 5 anos"], ["Mediana do setor"]], linhas)}</div><div class="nota">${nota}</div></div>`;
      const reaisC = (v) => (v == null ? "—" : `R$ ${num(v, 2)}`), pct1 = (v) => pctPronto(v, 1), pct2 = (v) => pctPronto(v, 2), pp = (v) => (v == null ? "—" : `${num(v, 2)} p.p.`);
      const idxMes = (m) => { let k = -1; M.datas.forEach((d, i) => { if (d.slice(0, 7) <= m) k = i; }); return k; };
      const rendM = meses.map((m) => [`${m}-01`, porMes[m]]);
      const media12S = meses.filter((m) => meses.filter((x) => x <= m && x > umAno(m)).length >= 10).map((m) => [`${m}-01`, soma12(m) / 12]);
      const porCota = renda.map((q) => { const k = idxMes(q.data.slice(0, 7)), cotas = k >= 0 ? M.cotas[k] : null;
        return [q.data, q.recorrente != null && cotas ? q.recorrente / cotas / 3 : null]; }).filter(([, v]) => v != null);
      const ntnbPorMes = Object.fromEntries(REF.ntnb5);
      const spreadSerie = dy12.map(([d, v]) => [d, ntnbPorMes[d.slice(0, 7)] != null ? v - ntnbPorMes[d.slice(0, 7)] : null]).filter(([, v]) => v != null);
      const mPvp = marcasMedia(pvp, 5);
      const indice = (() => {  // retorno total: rendimentos reinvestidos na cotação da semana da data-com
        if (!cot.datas.length) return [];
        let q = 1, j = 0; const rend = [...f.rendimentos].sort((a, b) => a[0].localeCompare(b[0])); const out = [];
        while (j < rend.length && rend[j][0] <= cot.datas[0]) j++;
        cot.datas.forEach((d, i) => { let soma = 0; while (j < rend.length && rend[j][0] <= d) soma += rend[j++][1];
          if (soma && cot.fechamento[i]) q *= 1 + soma / cot.fechamento[i]; out.push([d, q * cot.fechamento[i]]); });
        return out;
      })();
      const acum = (serie, iniMes, fimMes) => { const v = serie.filter(([m]) => m > iniMes && m <= fimMes); return v.length ? (v.reduce((p_, [, x]) => p_ * (1 + x / 100), 1) - 1) * 100 : null; };
      const janelas = [["12 meses", desde(1)], ["3 anos", desde(3)], ["5 anos", desde(5)]].map(([rot, ini]) => {
        const a = indice.find(([d]) => d >= ini), b = indice[indice.length - 1];
        if (!a || !b || a === b) return null;
        return `${rot}: <b>${num((b[1] / a[1] - 1) * 100, 1)}%</b> (CDI ${num(acum(REF.cdi_mes, a[0].slice(0, 7), b[0].slice(0, 7)), 1)}%, IPCA ${num(acum(REF.ipca_mes, a[0].slice(0, 7), b[0].slice(0, 7)), 1)}%)`;
      }).filter(Boolean).join(" · ");
      // operacionais
      const triS = (k) => f.trimestral.map((x) => [x.data, x[k]]).filter(([, v]) => v != null);
      const receitaS = renda.map((x) => [x.data, x.receita_aluguel]).filter(([, v]) => v != null);
      const MEIO = { "até 3 meses": 1.5, "acima de 36 meses": 36 };
      const meio = (k) => MEIO[k] ?? (() => { const m = k.match(/(\d+) a (\d+)/); return m ? (Number(m[1]) + Number(m[2])) / 2 : null; })();
      const vv = K.vencimentos.filter(([k, v]) => v && meio(k) != null), sv = vv.reduce((s_, [, v]) => s_ + v, 0);
      const wault = sv ? vv.reduce((s_, [k, v]) => s_ + v * meio(k), 0) / sv / 12 : null;
      const gT = (k) => (GI && GI.ativos[k] && GI.ativos[k].total ? GI.meses.map((m, i) => [`${m}-01`, GI.ativos[k].total[i] != null ? GI.ativos[k].total[i] * 100 : null]).filter(([, v]) => v != null) : []);
      const ultS = (s) => (s.length ? s[s.length - 1][1] : null);
      const ip = REF.ipca_mes || [];
      const ipca12 = ip.map(([m], i) => (i >= 11 ? [`${m}-01`, (ip.slice(i - 11, i + 1).reduce((p_, [, x]) => p_ * (1 + x / 100), 1) - 1) * 100] : null)).filter(Boolean);
      const noiM2Gi = GI ? GI.meses.map((m, i) => { const t_ = (k) => (GI.ativos[k] && GI.ativos[k].total) || [];
        const x = t_("noi_caixa").slice(Math.max(0, i - 11), i + 1), ab = t_("abl_propria").slice(Math.max(0, i - 11), i + 1);
        return [`${m}-01`, x.length === 12 && x.every((y) => y != null) && ab.every((y) => y) ? x.reduce((t, y) => t + y, 0) / (ab.reduce((t, y) => t + y, 0) / 12) : null]; })
        .filter(([, v]) => v != null) : [];
      const fonteG_ = GI ? ` Ocupação, SSR e SSS: planilha de fundamentos da gestora (${esc(GI.gestora)}, data-base ${mesBR(`${GI.data_base}-01`)}).` : "";

      const desenhar = (k) => {
        limparGraficos();
        INDIC_FII = k;
        const el = document.getElementById("indic-conteudo");
        if (k === "financeiros") {
          el.innerHTML = `
            ${tabelaI("Indicadores financeiros", "fii_indicadores_fin", [
              linha("Rendimento mensal", R.ult_rend, rendM, null, reaisC, R.ult_rend_data ? `data-com ${dataBR(R.ult_rend_data)}` : ""),
              linha("Média mensal de 12 meses", media12S.length ? media12S[media12S.length - 1][1] : null, media12S, null, reaisC),
              linha("DY 12m sobre a cotação", R.dy12, serieT("dy12"), par.mediana_dy12, pct2),
              linha("DY 12m sobre o valor patrimonial", dyCotaHoje, dyCota, null, pct2),
              linha("Spread DY 12m − NTN-B ~5 anos", R.spread, serieT("spread"), par.mediana_spread, pp),
              linha("Resultado recorrente ÷ rendimentos (4 trimestres)", R.cobertura_recorrente, serieT("cobertura_recorrente"), par.mediana_cobertura_recorrente, vezes),
              linha("P/VP", R.pvp, serieT("pvp"), par.mediana_pvp, vezes),
              linha("Dívida ÷ ativo", P.divida_ativo, serieT("divida_ativo"), par.mediana_divida_ativo, pct1)],
              `Rendimento: avisos de rendimentos do Fundos.NET (Yahoo, não oficial, só antes do primeiro aviso lido). Faixa de 5 anos: menor e maior valor nos fins de trimestre (ou meses).
               Fórmulas no ⓘ.`)}
            ${painelG("fii-rend", "Rendimento por cota (R$, mês da data-com) e resultado recorrente por cota (R$ por mês, trimestral)", "fii_indicadores_fin")}
            ${painelG("fii-dy", "DY 12m sobre a cotação e spread sobre a NTN-B ~5 anos (%)", "fii_indicadores_fin")}
            ${painelG("fii-pvp", "P/VP com a média de 5 anos e a faixa de ± 1 desvio", "fii_pvp")}
            ${painelG("fii-retorno", "Retorno total × CDI × IPCA (base 100, 5 anos)", "fii_retorno", janelas ? `<div class="nota">${janelas}</div>` : "")}`;
          grafico(document.getElementById("fii-rend"), { xTempo: true, inicioTempo: desde(5), deslizante: true, eixoEsq: "preco", series: [
            { nome: "Rendimento por cota", valores: rendM, tipo: "bar", cor: COR.verde },
            { nome: "Resultado recorrente por cota por mês", valores: porCota, tipo: "line", cor: COR.ambar }] });
          grafico(document.getElementById("fii-dy"), { xTempo: true, inicioTempo: desde(5), deslizante: true, eixoEsq: "pctPronto", series: [
            { nome: "DY 12m sobre a cotação", valores: dy12, tipo: "line", cor: COR.verde },
            { nome: "Spread sobre a NTN-B", valores: spreadSerie, tipo: "line", cor: COR.ambar }] });
          grafico(document.getElementById("fii-pvp"), { xTempo: true, inicioTempo: desde(5), deslizante: true, eixoEsq: "vezes", series: [
            { nome: "P/VP", valores: pvp, tipo: "line", cor: COR.azul },
            ...(mPvp ? [{ nome: "Média de 5 anos", valores: pvp.map(([d]) => [d, mPvp.m]), tipo: "line", tracejado: true, cor: COR.ambar },
              { nome: "+1 desvio", valores: pvp.map(([d]) => [d, mPvp.m + mPvp.dp]), tipo: "line", tracejado: true, cor: COR.cinza },
              { nome: "−1 desvio", valores: pvp.map(([d]) => [d, mPvp.m - mPvp.dp]), tipo: "line", tracejado: true, cor: COR.cinza }] : [])] });
          const ini = indice.find(([d]) => d >= desde(5));
          if (ini) {
            const base = ini[1], m0 = ini[0].slice(0, 7);
            const acumS = (s_) => { let v = 100; return [[`${m0}-01`, 100], ...s_.filter(([m]) => m > m0).map(([m, x]) => [`${m}-01`, (v *= 1 + x / 100)])]; };
            grafico(document.getElementById("fii-retorno"), { xTempo: true, eixoEsq: "inteiro", series: [
              { nome: `${C.ticker} (retorno total)`, valores: indice.filter(([d]) => d >= ini[0]).map(([d, v]) => [d, (v / base) * 100]), tipo: "line", cor: COR.verde },
              { nome: "CDI", valores: acumS(REF.cdi_mes), tipo: "line", cor: COR.azul },
              { nome: "IPCA", valores: acumS(REF.ipca_mes), tipo: "line", cor: COR.ambar }] });
          }
        } else {
          const ocup = gT("ocupacao"), ssr = gT("ssr"), sss = gT("sss"), custo = gT("custo_ocupacao");
          el.innerHTML = `
            ${tabelaI("Indicadores operacionais", "fii_indicadores_op", [
              linha(`Vacância física${vacAviso ? " ⚠" : ""}`, R.vacancia, triS("vacancia_fisica"), par.mediana_vacancia, pct1),
              ...(ocup.length ? [linha("Taxa de ocupação (gestora)", ultS(ocup), ocup, null, pct1)] : []),
              linha("Inadimplência", R.inadimplencia, triS("inadimplencia"), par.mediana_inadimplencia, pct1),
              linha("Receita de aluguel no trimestre", ultS(receitaS), receitaS, null, (v) => (v == null ? "—" : `R$ ${mi(v)} mi`)),
              linha("Receita anualizada por m²", ultS(rsAbl), rsAbl, null, (v) => (v == null ? "—" : `R$ ${num(v, 0)}`)),
              ...(GI ? [linha("NOI caixa 12 meses por m² de ABL própria (gestora)", ultS(noiM2Gi), noiM2Gi, null, (v) => (v == null ? "—" : `R$ ${num(v, 0)}`), "÷ ABL própria média")]
                : [linha("NOI dos imóveis por m² (12 meses, pelo caixa)", ultS(noiM2), noiM2, null, (v) => (v == null ? "—" : `R$ ${num(v, 0)}`), "÷ área média")]),
              linha("Receita com contrato vencendo em 12 meses", R.vencendo_12m, serieT("vencendo_12m"), par.mediana_vencendo_12m, pct1),
              linha("Prazo médio dos contratos (aproximado)", wault, null, null, (v) => (v == null ? "—" : `${num(v, 1)} anos`)),
              linha("Imóveis prontos para renda", tri.imoveis, triS("imoveis"), null, (v) => (v == null ? "—" : num(v, 0))),
              linha("Área (ABL)", tri.area, triS("area"), null, (v) => (v == null ? "—" : `${num(v / 1000, 0)} mil m²`)),
              ...(ssr.length ? [linha("Aluguel nas mesmas lojas, SSR (gestora)", ultS(ssr), ssr, null, pct1), linha("Vendas nas mesmas lojas, SSS (gestora)", ultS(sss), sss, null, pct1),
                linha("Custo de ocupação (gestora)", ultS(custo), custo, null, pct1)] : [])],
              `Informe trimestral à CVM (vacância, inadimplência, receita, área, contratos).${fonteG_} Fórmulas no ⓘ.`)}
            ${painelG("fii-op-rec", "Receita de aluguel no trimestre (R$) e, por m² de área, receita anualizada e NOI de 12 meses (R$)", "fii_indicadores_op")}
            ${ssr.length ? painelG("fii-op-ssr", "Aluguel e vendas nas mesmas lojas (SSR, SSS) × IPCA 12 meses (%)", "fii_indicadores_op") : ""}`;
          grafico(document.getElementById("fii-op-rec"), { xTempo: true, eixoEsq: "reais", eixoDir: "inteiro", series: [
            { nome: "Receita de aluguel", valores: receitaS, tipo: "bar", cor: COR.verde },
            { nome: "Receita anualizada por m² (eixo direito)", valores: rsAbl, tipo: "line", eixo: "dir", cor: COR.ambar },
            ...(GI ? [] : [{ nome: "NOI 12 meses por m² (eixo direito)", valores: noiM2, tipo: "line", eixo: "dir", cor: COR.azul }])] });
          if (ssr.length) grafico(document.getElementById("fii-op-ssr"), { xTempo: true, deslizante: true, inicioTempo: desde(5), eixoEsq: "pctPronto", series: [
            { nome: "SSR", valores: ssr, tipo: "line", cor: COR.ambar }, { nome: "SSS", valores: sss, tipo: "line", cor: COR.azul },
            { nome: "IPCA 12 meses", valores: ipca12.filter(([d]) => d >= ssr[0][0]), tipo: "line", tracejado: true, cor: COR.cinza }] });
        }
      };
      if (!["financeiros", "operacionais"].includes(INDIC_FII)) INDIC_FII = "financeiros";
      area().innerHTML = `${seletor("sel-indic", [["financeiros", "Financeiros"], ["operacionais", "Operacionais"]], INDIC_FII)}<div class="grade" id="indic-conteudo"></div>`;
      aoEscolher("sel-indic", desenhar);
      desenhar(INDIC_FII);
    },
    valuation: async () => {
      // Modelo de dividendos (Gordon): preço = D1 ÷ (k − g), D1 = rendimento mensal × 12 × (1 + g); k = NTN-B + yield acima da NTN-B.
      // Real: NTN-B real e crescimento real (repasse da inflação). Nominal: NTN-B corrigida pelo IPCA esperado (Focus) e crescimento nominal.
      // NTN-B: sempre a mais longa sem cupom (Tesouro IPCA+, NTN-B Principal).
      const macro = await dados("dados/macro.json").catch(() => null);
      const fo = macro && macro.series && macro.series.focus_ipca_12m;
      const focusPorMes = fo ? Object.fromEntries(fo.datas.map((d, i) => [d.slice(0, 7), fo.valores[i]]).filter(([, v]) => v != null)) : {};
      const mesesFocus = Object.keys(focusPorMes).sort();
      const focusHoje = mesesFocus.length ? [mesesFocus[mesesFocus.length - 1], focusPorMes[mesesFocus[mesesFocus.length - 1]]] : null;
      const REFv = (geral && geral.referencias) || {};
      const NL = (geral && geral.ntnb_longa) || null;
      const ntnbPorMes = Object.fromEntries((REFv.ntnb_longa || []).map(([m, v]) => [m, v]));
      const ntnbHoje = NL ? NL.taxa : null, piHoje = focusHoje ? focusHoje[1] : null;
      const preco = f.preco.valor;
      const setorNome = S.setor || C.segmento || "setor", nCsv = (v) => (v == null || !isFinite(v) ? "" : String(v).replace(".", ","));
      const ultMesR = meses[meses.length - 1];
      const ultRend = f.rendimentos.length ? f.rendimentos[f.rendimentos.length - 1] : null;
      const media12 = ultMesR ? soma12(ultMesR) / 12 : null;
      // resultado recorrente por cota por mês: média dos últimos 4 trimestres (resultado recorrente do trimestre ÷ cotas no fim do trimestre ÷ 3)
      const cotasEm = (d) => { let c = null; M.datas.forEach((x, i) => { if (x.slice(0, 7) <= d.slice(0, 7) && M.cotas[i]) c = M.cotas[i]; }); return c; };
      const rec4 = renda.slice(-4).filter((x) => x.recorrente != null && cotasEm(x.data));
      const recorrenteMes = rec4.length === 4 ? rec4.reduce((a, x) => a + x.recorrente / cotasEm(x.data) / 3, 0) / 4 : null;
      const cot4 = rec4.map((x) => cotasEm(x.data)), emissao4 = cot4.length === 4 && (Math.max(...cot4) / Math.min(...cot4) - 1) > 0.02;
      const st = { modo: "nominal", base: "ultimo", spread: par.mediana_spread != null ? Math.round(par.mediana_spread * 4) / 4 : 2,
        g: { real: 0, nominal: piHoje != null ? Math.round(piHoje * 4) / 4 : 4 } };
      const nominal = (r, pi) => ((1 + r / 100) * (1 + pi / 100) - 1) * 100;
      // taxa livre de risco do modo: real = NTN-B; nominal = NTN-B × (1 + IPCA esperado)
      const base = (r, pi) => (r == null ? null : st.modo === "real" ? r : pi == null ? null : nominal(r, pi));
      const mensal = () => (st.base === "ultimo" ? R.ult_rend : st.base === "media" ? media12 : recorrenteMes);
      const precoModelo = (Dm, spread, g) => {
        const b = base(ntnbHoje, piHoje);
        if (Dm == null || !(Dm > 0) || b == null) return null;  // sem rendimento (ou resultado recorrente zero/negativo): o modelo não se aplica
        const k = b + spread;
        return k > g ? (Dm * 12 * (1 + g / 100)) / ((k - g) / 100) : null;
      };
      const spreadImplicito = (Dm, P, g, r, pi) => { const b = base(r, pi); return Dm != null && P && b != null && g != null ? ((Dm * 12 * (1 + g / 100)) / P) * 100 + g - b : null; };
      const entrada = (id, v) => `<input type="number" id="${id}" value="${v}" step="0.25" style="width:72px;background:var(--painel-2);color:var(--texto-forte);border:1px solid var(--borda);font-family:inherit;padding:2px 4px">`;
      const pp = (v) => (v == null ? "—" : `${num(v, 2)} p.p.`);
      const dif = (m) => (m != null && preco ? (m / preco - 1) * 100 : null);
      const ntnbTxt = NL ? `${esc(NL.titulo || "Tesouro IPCA+")} ${(NL.vencimento || "").slice(0, 4)} (sem cupom), curva oficial de ${dataBR(NL.data)}` : "";

      area().innerHTML = `<div class="grade">
        <div class="painel" data-info="fii_valuation"><h2>Modelo de dividendos (Gordon)</h2>
          ${seletor("val-base", [["ultimo", "Último rendimento × 12"], ["media", "Média de 12 meses × 12"], ["recorrente", "Resultado recorrente × 12"]], st.base)}
          <div style="display:flex;gap:18px;flex-wrap:wrap;margin:4px 0 8px">
            <label class="sub">Yield acima da NTN-B (p.p.) ${entrada("val-spread", st.spread)}</label>
            <label class="sub"><span id="val-g-rot"></span> ${entrada("val-g", st.g[st.modo])}</label></div>
          <div class="rolagem" id="val-res"></div>
          <div class="nota" id="val-nota"></div></div>
        <div class="painel" data-info="fii_valuation_hist"><h2 id="val-hist-tit"></h2>
          <div class="grafico" id="val-hist"></div>
          <div class="nota" id="val-hist-nota"></div></div>
        <div class="painel largo" data-info="fii_valuation"><h2 id="val-sens-tit"></h2>
          <div class="rolagem" id="val-sens"></div>
          <div class="nota">Preço pelo modelo (R$/cota) e diferença para a cotação de ${dataBR(f.preco.data)} (R$ ${num(preco, 2)}). Linhas: yield acima da NTN-B;
            colunas: crescimento do dividendo ao ano. Contorno: premissas escolhidas. "—": retorno exigido menor ou igual ao crescimento (o modelo não vale).</div></div>
        <div class="painel largo" data-info="fii_resumo_setor"><h2>Posição no setor (${esc(setorNome)}): P/VP × DY 12m</h2><div class="grafico" id="fii-res-disp"></div>
          <div class="nota">Cada ponto é um fundo de tijolo do mesmo setor de análise; linhas tracejadas = medianas do setor.</div></div>
      </div>`;

      const desenharVal = () => {
        const real = st.modo === "real", g = st.g[st.modo];
        document.getElementById("val-g-rot").textContent = "Crescimento do dividendo (% ao ano)";
        document.getElementById("val-g").value = g;
        const Dm = mensal(), P = precoModelo(Dm, st.spread, g), b = base(ntnbHoje, piHoje), k = b != null ? b + st.spread : null;
        const impl = spreadImplicito(Dm, preco, g, ntnbHoje, piHoje);
        const repasse = piHoje ? ((1 + g / 100) * (1 + piHoje / 100) - 1) / (piHoje / 100) * 100 : null;  // repasse da inflação equivalente ao crescimento real
        const l = (a, v, c = "") => `<tr><td style="text-align:left;white-space:normal" class="sub">${a}</td><td style="color:var(--texto-forte)">${v}</td><td style="text-align:left;white-space:normal" class="sub">${c}</td></tr>`;
        const baseTxt = st.base === "ultimo" ? (ultRend ? `último aviso de rendimento, data-com ${dataBR(ultRend[0])}` : "") : st.base === "media" ? "média dos 12 meses de data-com"
          : `resultado recorrente por cota, média de ${rec4.length ? `${triBR(rec4[0].data)} a ${triBR(rec4[rec4.length - 1].data)}` : "4 trimestres"}${emissao4 ? " · ⚠ houve emissão de cotas no período" : ""}`;
        document.getElementById("val-res").innerHTML = tabela([["", true], [""], ["", true]], [
          l("Rendimento base × 12", Dm != null ? `R$ ${num(Dm * 12, 2)}` : "—", baseTxt),
          l("IPCA esperado em 12 meses (Focus)", pctPronto(piHoje, 2), focusHoje ? mesBR(`${focusHoje[0]}-01`) : ""),
          l("Retorno exigido", pctPronto(k, 2), `NTN-B ${pctPronto(ntnbHoje, 2)} + IPCA esperado = ${pctPronto(b, 2)}, + ${pp(st.spread)} · ${ntnbTxt}`),
          l("Crescimento do dividendo", pctPronto(g, 2), piHoje ? `repasse de ${num((g / piHoje) * 100, 0)}% do IPCA esperado` : ""),
          l("<b>Preço pelo modelo</b>", P != null ? `<b>R$ ${num(P, 2)}</b>` : "—", P != null ? `${num(dif(P), 1)}% contra a cotação de R$ ${num(preco, 2)} (${dataBR(f.preco.data)})`
            : Dm == null || !(Dm > 0) ? "rendimento base zero, negativo ou sem dado: o modelo não se aplica" : "retorno exigido menor ou igual ao crescimento: o modelo não vale"),
          l("Yield acima da NTN-B implícito na cotação", pp(impl), "o prêmio que faz o modelo dar a cotação")]);
        document.getElementById("val-nota").innerHTML = `Cálculo do site com as premissas escolhidas: preço implícito pelo modelo, não preço-alvo nem recomendação.
          ${real ? "Real: tudo em reais de hoje; crescimento 0% = aluguéis corrigidos integralmente pela inflação, negativo = repasse parcial (vacância, revisionais, reajuste incompleto)."
            : "Nominal: NTN-B corrigida pelo IPCA esperado de 12 meses (Focus), suposto para sempre; o yield acima da NTN-B entra somado ao nominal, sem correção pela inflação."}
          Padrão do yield acima da NTN-B: mediana do setor (${esc(S.setor || "")}) do DY 12m − NTN-B.`;
        // sensibilidade
        const spreads = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4];
        if (!spreads.includes(st.spread)) spreads.push(st.spread);
        const gs = real ? [-2, -1.5, -1, -0.5, 0, 0.5, 1] : [0, 1, 2, 3, 4, 5, 6];
        if (!gs.includes(g)) gs.push(g);
        spreads.sort((a, c) => a - c); gs.sort((a, c) => a - c);
        const cel = (s, gg) => {
          const p = precoModelo(Dm, s, gg), d = dif(p), sel = s === st.spread && gg === g;
          return `<td style="${sel ? "outline:1px solid var(--ambar);" : ""}${p == null ? "" : `background:rgba(${d >= 0 ? "63,185,80" : "248,81,73"},${Math.min(0.28, Math.abs(d) / 150).toFixed(3)})`}">${p == null ? '<span class="sub">—</span>'
            : `R$ ${num(p, 2)}<div class="sub" style="font-size:10px">${d >= 0 ? "+" : ""}${num(d, 0)}%</div>`}</td>`;
        };
        document.getElementById("val-sens-tit").textContent = `Sensibilidade: crescimento ${real ? "real" : "nominal"} do dividendo × yield acima da NTN-B`;
        document.getElementById("val-sens").innerHTML = `<table class="tabela"><tr><th style="text-align:left">Yield acima da NTN-B ↓ · crescimento ${real ? "real" : "nominal"} →</th>${gs.map((x) => `<th>${num(x, 2)}%</th>`).join("")}</tr>
          ${spreads.map((s) => `<tr><td style="text-align:left">${pp(s)}</td>${gs.map((x) => cel(s, x)).join("")}</tr>`).join("")}</table>`;
        // histórico do yield implícito (média de 12 meses; real: crescimento real 0%; nominal: crescimento = IPCA esperado do mês)
        document.getElementById("val-hist-tit").textContent = real ? "Yield acima da NTN-B implícito na cotação (real, crescimento real 0%)"
          : "Yield acima da NTN-B implícito na cotação (nominal, crescimento = IPCA esperado de cada mês)";
        document.getElementById("val-hist-nota").textContent = `Para cada mês: o yield acima da NTN-B que faz o modelo dar a cotação do fim do mês, com a média mensal dos rendimentos
          de 12 meses (sem os picos dos extraordinários) e a NTN-B mais longa sem cupom com taxa no fim do mês${real ? "" : ", corrigida pelo IPCA esperado (Focus) daquele mês"}.
          Cotação semanal da Yahoo (não oficial). Linha tracejada: o yield escolhido.`;
        limparGraficos();
        const serie = meses.map((m) => {
          const Dmes = meses.filter((x) => x <= m && x > umAno(m)).length >= 10 ? soma12(m) / 12 : null;  // média de 12 meses: sem picos dos extraordinários
          return [`${m}-01`, spreadImplicito(Dmes, precoNoMes(m), real ? 0 : focusPorMes[m], ntnbPorMes[m], focusPorMes[m])];
        }).filter(([, v]) => v != null && isFinite(v));
        grafico(document.getElementById("val-hist"), { xTempo: true, inicioTempo: desde(5), deslizante: true, eixoEsq: "pctPronto", series: [
          { nome: "Yield acima da NTN-B implícito", valores: serie, tipo: "line", cor: COR.ambar },
          { nome: "Escolhido", valores: serie.map(([d]) => [d, st.spread]), tipo: "line", tracejado: true, cor: COR.cinza }] });
        desenharSetor();
      };
      aoEscolher("val-base", (k) => { st.base = k; desenharVal(); });
      ["val-spread", "val-g"].forEach((id) => document.getElementById(id).addEventListener("change", (ev) => {
        const v = Number(String(ev.target.value).replace(",", "."));
        if (!isFinite(v)) return;
        if (id === "val-spread") st.spread = v; else st.g[st.modo] = v;
        desenharVal();
      }));
      // posição no setor
      const pares = ((geral && geral.fundos) || []).filter((x) => x.setor === S.setor && x.pvp != null && x.dy12 != null && x.pvp < 2 && x.dy12 < 25);
      const desenharSetor = () => { const gD = echarts.init(document.getElementById("fii-res-disp")); graficos.push(gD);
      document.getElementById("fii-res-disp").csv = () => ["Fundo;Nome;P/VP;DY 12m (%)",
        ...pares.map((x) => [x.ticker, `"${String(x.nome || "").replace(/"/g, "'")}"`, nCsv(x.pvp), nCsv(x.dy12)].join(";"))].join("\r\n");
      const ponto = (x) => ({ value: [x.pvp, x.dy12, x.ticker, x.nome], label: { show: x.ticker === C.ticker, formatter: x.ticker, position: "right", color: COR.texto, fontSize: 11 } });
      gD.setOption({ backgroundColor: "transparent", textStyle: { fontFamily: "JetBrains Mono" }, grid: { left: 56, right: 24, top: 34, bottom: 46 },
        tooltip: { backgroundColor: "#151c25", borderColor: COR.borda, textStyle: { color: COR.texto, fontSize: 12 },
          formatter: (p) => `<b>${esc(p.value[2])}</b> · ${esc(p.value[3] || "")}<br>P/VP ${num(p.value[0], 2)}x · DY 12m ${num(p.value[1], 2)}%` },
        xAxis: { type: "value", name: "P/VP", nameLocation: "middle", nameGap: 28, scale: true, nameTextStyle: { color: COR.cinza },
          axisLabel: { color: COR.cinza, formatter: (v) => `${num(v, 1)}x` }, splitLine: { lineStyle: { color: COR.grade } } },
        yAxis: { type: "value", name: "DY 12m (%)", scale: true, nameTextStyle: { color: COR.cinza }, axisLabel: { color: COR.cinza, formatter: (v) => `${num(v, 0)}%` },
          splitLine: { lineStyle: { color: COR.grade } } },
        series: [{ type: "scatter", name: "Fundos do setor", data: pares.filter((x) => x.ticker !== C.ticker).map(ponto), symbolSize: 7, itemStyle: { color: COR.cinza, opacity: 0.7 },
          markLine: { silent: true, symbol: "none", lineStyle: { type: "dashed", color: COR.cinza }, label: { color: COR.cinza, fontSize: 10, position: "insideEndTop" },
            data: [...(par.mediana_pvp != null ? [{ xAxis: par.mediana_pvp, label: { formatter: `mediana ${num(par.mediana_pvp, 2)}x` } }] : []),
              ...(par.mediana_dy12 != null ? [{ yAxis: par.mediana_dy12, label: { formatter: `mediana ${num(par.mediana_dy12, 2)}%` } }] : [])] } },
        { type: "scatter", name: C.ticker, data: pares.filter((x) => x.ticker === C.ticker).map(ponto), symbolSize: 12, itemStyle: { color: COR.ambar } }] }); };
      desenharVal();
    },
    carteira: async () => {
      // Carteira em duas partes: visão geral (no tempo e hoje) e ativos (uma linha por imóvel; clique abre o histórico do ativo)
      const GC = f.gestora ? await dados(`dados/fiis/gestora/${id}.json`).catch(() => null) : null;
      const CT = f.carteira || { outros_imoveis: [], terrenos: [], movimentos: [], laudos_sem_par: [] };
      const imv = f.imoveis;
      const capImv = (i) => (i.laudo && i.receita != null && P.receita_anual ? ((i.receita / 100) * P.receita_anual / i.laudo) * 100 : null);
      const local = (i) => [i.cidade, i.uf].filter(Boolean).join(" · ") || '<span class="sub">não identificado</span>';
      const porUf = {}; imv.forEach((i) => (porUf[i.uf || "Não identificado"] = (porUf[i.uf || "Não identificado"] || 0) + (i.receita || 0)));
      const ufs = Object.entries(porUf).sort((a, b) => b[1] - a[1]);
      const MEIO = { "até 3 meses": 1.5, "acima de 36 meses": 36 };
      const meio = (k) => MEIO[k] ?? (() => { const m = k.match(/(\d+) a (\d+)/); return m ? (Number(m[1]) + Number(m[2])) / 2 : null; })();
      const vv = K.vencimentos.filter(([k, v]) => v && meio(k) != null), sv = vv.reduce((s_, [, v]) => s_ + v, 0);
      const wault = sv ? vv.reduce((s_, [k, v]) => s_ + v * meio(k), 0) / sv / 12 : null;
      const somaF = (l) => K.vencimentos.filter(([k]) => l.includes(k)).reduce((s_, [, v]) => s_ + (v || 0), 0);
      const v12 = K.vencimentos.length ? somaF(["até 3 meses", "3 a 6 meses", "6 a 9 meses", "9 a 12 meses"]) : null;
      const ordenados = [...imv].sort((a, b) => (b.receita || 0) - (a.receita || 0));
      const top5 = ordenados.slice(0, 5).reduce((s_, i) => s_ + (i.receita || 0), 0);
      const laudoTotal = imv.reduce((s_, i) => s_ + (i.laudo || 0), 0);
      const kv = (rot, val, nota = "") => `<tr><td style="text-align:left" class="sub">${rot}</td><td style="color:var(--texto-forte)">${val}</td><td style="text-align:left" class="sub">${nota}</td></tr>`;
      let bloco = ["visao", "ativos"].includes(CART_FII) ? CART_FII : "visao";

      const visao = (el) => {
        const gOcup = GC && GC.ativos.ocupacao && GC.ativos.ocupacao.total ? ultG(GC.ativos.ocupacao.total)[1] : null;
        // carteira total pela planilha da gestora: linha "Total" de cada bloco (valores em R$ já na participação do fundo; razões ponderadas)
        const tG = (k) => (GC && GC.ativos[k] && GC.ativos[k].total) || [];
        const mi_ = (v) => (v == null ? "—" : num(v / 1e6, 1));
        const laudoPart = linhasG.reduce((t, x) => t + (x.capOk && x.laudo && x.participacao != null ? x.laudo * x.participacao : 0), 0);
        const noiPartOk = linhasG.reduce((t, x) => t + (x.capOk && x.noi != null && x.participacao != null ? x.noi * x.participacao : 0), 0);
        const [gHtml, gDesenhar] = GC ? graficosGestora(GC, "tot", tG, "abl_propria", ipca12c, "· carteira (ponderada pela participação do fundo)") : ["", () => {}];
        const totHtml = GC ? `<div class="painel largo" data-info="fii_gestora"><h2 style="margin:0">Carteira · planilha da gestora · data-base ${mesG(GC.data_base)}</h2>
            <p class="sub" style="margin:6px 0 0">Linha "Total" da planilha: valores já na participação do fundo em cada shopping; SSR, SSS, ocupação e inadimplência ponderados como a gestora calcula.
              Trimestral e anual = soma dos meses; por m² = valor do período ÷ ABL própria média dos meses (cálculos do site). Os números de cada shopping a 100% estão na página do ativo (aba Ativos).</p></div>
          ${gHtml}
          <div class="painel largo"><h2 style="margin:0">Pelos informes à CVM</h2></div>` : "";
        const desenharTot = () => gDesenhar();
        el.innerHTML = `${totHtml}
          <div class="painel largo" data-info="fii_carteira"><h2>Carteira hoje · ${triBR(f.imoveis_data)}</h2><div class="rolagem">${tabela([["", true], [""], ["", true]], [
            kv("Imóveis prontos para renda", num(imv.length, 0), CT.terrenos.length || CT.outros_imoveis.length ? `+ ${CT.terrenos.length} terreno(s) e ${CT.outros_imoveis.length} em obra ou à venda` : ""),
            kv("Área (ABL)", tri.area != null ? `${num(tri.area / 1000, 0)} mil m²` : "—"),
            kv(`Vacância física${vacAviso ? " ⚠" : ""}`, pctPronto(R.vacancia, 1), gOcup != null ? `ocupação informada pela gestora: ${pctG(gOcup, 1)}` : ""),
            kv("Inadimplência", pctPronto(R.inadimplencia, 1)),
            ...(GC ? [] : [kv("NOI dos imóveis por m² (12 meses)", noiM2.length ? `R$ ${num(noiM2[noiM2.length - 1][1], 0)}` : "—",
              noiM2.length > 4 ? `R$ ${num(noiM2[noiM2.length - 5][1], 0)} um ano antes · pelo caixa ÷ área média (cálculo do site)` : "pelo caixa ÷ área média (cálculo do site)")]),
            kv("Maior imóvel · 5 maiores", `${pctPronto(ordenados[0] && ordenados[0].receita, 1)} · ${pctPronto(top5, 1)}`, ordenados[0] ? `da receita (${esc(ordenados[0].nome)})` : ""),
            kv("Estados", `${ufs.filter(([u]) => u !== "Não identificado").length}`, ufs.slice(0, 3).map(([u, v]) => `${esc(u)} ${num(v, 0)}%`).join(" · ")),
            kv("Receita com contrato vencendo em 12 meses", pctPronto(v12, 1), K.data ? `informe de ${triBR(K.data)}` : ""),
            kv("Prazo médio dos contratos (aproximado)", wault != null ? `${num(wault, 1)} anos` : "—", "pelas faixas de vencimento; acima de 36 meses conta como 36"),
            kv("Indexadores", K.indexadores.map(([k, v]) => `${esc(k)} ${num(v, 0)}%`).join(" · ") || "—"),
            kv("Laudo dos imóveis", laudoTotal ? reais(laudoTotal) : "—", CT.laudo_ano ? `informe anual de ${CT.laudo_ano}` : "")])}</div>
            <div class="nota">Informes trimestral, mensal e anual à CVM. Receita = participação de cada imóvel na receita informada no trimestral.</div></div>
          ${painelG("cart-qtd", "Imóveis e área no tempo", "fii_carteira")}
          ${painelG("cart-vac", "Vacância física e inadimplência (%)", "fii_carteira")}
          ${painelG("cart-conc", "Concentração da receita: 10 maiores imóveis (%)", "fii_carteira")}
          ${K.vencimentos.length ? painelG("cart-venc", `Vencimento dos contratos por ano (% da receita, informe de ${triBR(K.data)})`, "fii_carteira", `<div class="nota">Faixas de 3 meses do informe trimestral somadas por ano de vencimento, contadas a partir da data do informe (cálculo do site). ${esc(K.descricao || "")}</div>`) : ""}`;
        desenharTot();
        grafico(document.getElementById("cart-qtd"), { xTempo: true, eixoEsq: "inteiro", eixoDir: "inteiro", series: [
          { nome: "Imóveis", valores: f.trimestral.map((x) => [x.data, x.imoveis]), tipo: "bar", cor: COR.azul },
          { nome: "Área (mil m², eixo direito)", valores: f.trimestral.map((x) => [x.data, x.area != null ? x.area / 1000 : null]), tipo: "line", eixo: "dir", cor: COR.ambar }] });
        grafico(document.getElementById("cart-vac"), { xTempo: true, eixoEsq: "pctPronto", series: [
          { nome: "Vacância física", valores: f.trimestral.map((x) => [x.data, x.vacancia_fisica]), tipo: "line", cor: COR.vermelho },
          { nome: "Inadimplência", valores: f.trimestral.map((x) => [x.data, x.inadimplencia]), tipo: "line", cor: COR.ambar }] });
        const t10 = ordenados.slice(0, 10);
        grafico(document.getElementById("cart-conc"), { eixoEsq: "pctPronto", rotulos: t10.map((i) => i.nome), series: [
          { nome: "% da receita", valores: t10.map((i) => i.receita), tipo: "bar", cor: COR.verde }] });
        if (K.vencimentos.length) {
          // faixas de 3 meses do informe trimestral somadas por ano de vencimento, contadas da data do informe (cálculo do site)
          const base = new Date(`${K.data}T12:00:00`), porAno = {}, ordem = [], fimAno = {};
          let ultimoAno = null;
          K.vencimentos.forEach(([k_, v]) => {
            let rot;
            const m = k_.match(/(\d+) a (\d+)/);
            const fim = k_ === "até 3 meses" ? 3 : m ? Number(m[2]) : null;
            if (fim != null) { const d = new Date(base); d.setMonth(d.getMonth() + fim); rot = String(d.getFullYear()); ultimoAno = d; fimAno[rot] = d.getMonth(); }
            else if (/acima/.test(k_)) { const d = new Date(ultimoAno || base); d.setMonth(d.getMonth() + 1); rot = `${MESES[d.getMonth()]}/${String(d.getFullYear()).slice(2)} em diante`; }
            else rot = "Prazo indeterminado";
            if (!(rot in porAno)) { porAno[rot] = 0; ordem.push(rot); }
            porAno[rot] += v || 0;
          });
          const rotulo = (r_) => (r_ in fimAno && fimAno[r_] !== 11 ? `${r_} (até ${MESES[fimAno[r_]]})` : r_);  // ano que não fecha em dezembro
          grafico(document.getElementById("cart-venc"), { eixoEsq: "pctPronto", rotulos: ordem.map(rotulo), series: [
            { nome: "% da receita", valores: ordem.map((r_) => porAno[r_]), tipo: "bar", cor: COR.azul }] });
        }
      };

      const REFc = (geral && geral.referencias) || { ipca_mes: [] };
      const ipC = REFc.ipca_mes || [];
      const ipca12c = ipC.map(([m], i) => (i >= 11 ? [`${m}-01`, (ipC.slice(i - 11, i + 1).reduce((p_, [, x]) => p_ * (1 + x / 100), 1) - 1) * 100] : null)).filter(Boolean);
      const L_ = GC ? GC.meses.length - 1 : 0;
      const sG = (k, n_) => (GC && GC.ativos[k] && GC.ativos[k].ativos[n_]) || [];
      const somaJan = (v, fim) => { if (fim < 11) return null; const x = v.slice(fim - 11, fim + 1); return x.every((y) => y != null) ? x.reduce((a, b) => a + b, 0) : null; };
      const media12G = (v, fim = L_) => { const x = v.slice(Math.max(0, fim - 11), fim + 1).filter((y) => y != null); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };
      const laudoG = (n_) => { const v = ((GC && GC.laudos.laudo) || {})[n_] || []; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return [GC.laudos.anos[i], v[i]]; return [null, null]; };
      const linhasG = GC ? GC.portfolio.map((p_) => { const noi = somaJan(sG("noi_caixa", p_.nome), L_), [ano, laudo] = laudoG(p_.nome), cap = noi != null && laudo ? noi / laudo : null;
        return { ...p_, noi, ano, laudo, cap, capOk: cap != null && cap >= 0.03 && cap <= 0.25, ocup: ultG(sG("ocupacao", p_.nome))[1], ssr: ultG(sG("ssr", p_.nome))[1] }; })
        .sort((a, b) => (b.pct_noi || 0) - (a.pct_noi || 0)) : [];
      const receitaTri = Object.fromEntries(renda.map((x) => [x.data, x.receita_aluguel]));
      const varPct = (a, b) => (a != null && b ? `${num((a / b - 1) * 100, 1)}%` : "—");
      const tabAtivo = (cab, linhas) => tabela(cab.map((c, i) => [c, i === 0]), linhas);

      // página do ativo da planilha da gestora (shopping, por exemplo)
      const paginaAtivoG = (el, x) => {
        const n_ = x.nome, mi_ = (v) => (v == null ? "—" : num(v / 1e6, 1));
        const gA = graficosGestora(GC, "ativo", (k) => sG(k, n_), "abl_total", ipca12c, "· shopping a 100%");
        const fin = [["Receita total", "receita_total"], ["Receita de locação", "receita_locacao"], ["Aluguel mínimo", "aluguel_minimo"], ["Aluguel variável", "aluguel_variavel"],
          ["Resultado do estacionamento", "estacionamento"], ["Custo total", "custo_total"], ["NOI caixa", "noi_caixa"], ["NOI competência", "noi_competencia"], ["Vendas dos lojistas", "vendas"]];
        const m2 = [["NOI caixa por m²", "noi_m2_caixa"], ["Receita de locação por m²", "receita_locacao_m2"], ["Vendas por m²", "vendas_m2"]];
        const op = [["Taxa de ocupação", "ocupacao"], ["Vendas nas mesmas lojas (SSS)", "sss"], ["Aluguel nas mesmas lojas (SSR)", "ssr"], ["Inadimplência líquida", "inadimplencia"],
          ["Desconto concedido", "desconto"], ["Custo de ocupação", "custo_ocupacao"], ["Fluxo de veículos (variação)", "fluxo_veiculos"]];
        const part = x.participacao;
        const anosL = GC.laudos.anos, laudoS = (GC.laudos.laudo || {})[n_] || [], partS = (GC.laudos.participacao || {})[n_] || [];
        const noiAno = (a) => { const ix = GC.meses.map((m, i) => (m.startsWith(String(a)) ? i : -1)).filter((i) => i >= 0); const v = ix.map((i) => sG("noi_caixa", n_)[i]);
          return ix.length === 12 && v.every((y) => y != null) ? v.reduce((s_, y) => s_ + y, 0) : null; };
        el.innerHTML = `
          <div class="painel largo"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <h2 style="margin:0">${esc(n_)} · ${esc(x.local || "")}</h2><button class="botao" id="ativo-voltar">← Todos os ativos</button></div>
            <p class="sub" style="margin:6px 0 0">Administradora: ${esc(x.administradora || "—")} · participação do fundo ${pctG(part, 1)} · ABL total ${num(x.abl_total, 0)} m² · ABL própria
              ${num(x.abl_propria, 0)} m² · ${pctG(x.pct_noi, 1)} do NOI do fundo · laudo ${x.laudo ? `R$ ${num(x.laudo / 1e6, 0)} mi (${x.ano}, 100%)` : "—"} · data-base ${mesG(GC.data_base)}</p></div>
          <div class="painel largo" data-info="fii_gestora"><h2>Financeiro do ativo (R$ mi, 100% do shopping)</h2><div class="rolagem">${tabAtivo(["", "12 meses", "12 meses anteriores", "Variação", "12 meses na participação do fundo"],
            fin.map(([r_, k]) => { const a = somaJan(sG(k, n_), L_), b = somaJan(sG(k, n_), L_ - 12);
              return `<tr${/^NOI/.test(r_) ? ' class="subtotal"' : ""}><td style="text-align:left">${r_}</td><td>${mi_(a)}</td><td class="sub">${mi_(b)}</td><td class="sub">${varPct(a, b)}</td><td>${a != null && part != null ? mi_(a * part) : "—"}</td></tr>`; }))}</div>
            <div class="rolagem">${tabAtivo(["Por m²", `${mesG(GC.meses[L_])}`, "12 meses antes", "Média de 12 meses"],
              m2.map(([r_, k]) => { const s_ = sG(k, n_); return `<tr><td style="text-align:left">${r_}</td><td>${s_[L_] == null ? "—" : `R$ ${num(s_[L_], 2)}`}</td><td class="sub">${L_ >= 12 && s_[L_ - 12] != null ? `R$ ${num(s_[L_ - 12], 2)}` : "—"}</td><td class="sub">${media12G(s_) == null ? "—" : `R$ ${num(media12G(s_), 2)}`}</td></tr>`; }))}</div>
            <div class="nota">${fonteG(GC)} 12 meses = soma dos 12 últimos meses da planilha (cálculo do site); na participação = × participação do fundo (cálculo do site).</div></div>
          <div class="painel largo" data-info="fii_gestora"><h2>Operacional do ativo</h2><div class="rolagem">${tabAtivo(["", `${mesG(GC.meses[L_])}`, "12 meses antes", "Média de 12 meses"],
            op.map(([r_, k]) => { const s_ = sG(k, n_); return `<tr><td style="text-align:left">${r_}</td><td>${pctG(s_[L_], 1)}</td><td class="sub">${pctG(L_ >= 12 ? s_[L_ - 12] : null, 1)}</td><td class="sub">${pctG(media12G(s_), 1)}</td></tr>`; }))}</div>
            <div class="nota">${fonteG(GC)}</div></div>
          ${gA[0]}
          <div class="painel largo" data-info="fii_gestora"><h2>Laudo de avaliação por ano</h2><div class="rolagem">${tabAtivo(["Ano", "Laudo (R$ mi, 100%)", "Variação", "Participação do fundo", "Laudo na participação (R$ mi)", "NOI caixa do ano (R$ mi, 100%)", "Cap rate do laudo"],
            anosL.map((a, i) => [a, laudoS[i], partS[i], noiAno(a)]).filter(([, l]) => l != null).map(([a, l, p_, noi], j, arr) => { const ant = j > 0 ? arr[j - 1][1] : null, cap = noi && l ? noi / l : null;
              return `<tr><td style="text-align:left">${a}</td><td>${num(l / 1e6, 1)}</td><td class="sub">${varPct(l, ant)}</td><td>${pctG(p_, 1)}</td><td>${p_ != null ? num((l * p_) / 1e6, 1) : "—"}</td><td>${noi == null ? "—" : num(noi / 1e6, 1)}</td><td>${cap != null && (cap < 0.03 || cap > 0.25) ? "⚠ " : ""}${pctG(cap, 1)}</td></tr>`; }))}</div>
            <div class="nota">${fonteG(GC)} Cap rate do laudo = NOI caixa do ano ÷ laudo do ano (cálculo do site; ⚠ fora de 3% a 25%).</div></div>`;
        const ser = (k, mult = 1) => GC.meses.map((m, i) => [`${m}-01`, sG(k, n_)[i] != null ? sG(k, n_)[i] * mult : null]).filter(([, v]) => v != null);
        gA[1]();
        document.getElementById("ativo-voltar").addEventListener("click", () => desenhar("ativos"));
      };

      // página do imóvel pelo informe trimestral à CVM (todos os fundos)
      const paginaAtivoC = (el, i) => {
        const H = i.hist || { datas: [], vacancia: [], receita: [], inadimplencia: [], area: [] };
        const recR = H.datas.map((d, j) => [d, H.receita[j] != null && receitaTri[d] ? (H.receita[j] / 100) * receitaTri[d] : null]);
        const ult = H.datas.length - 1, ant = ult - 4;
        const at = (k, j) => (j >= 0 && H[k] ? H[k][j] : null);
        const recAno = (j) => (j >= 0 && recR[j] && recR[j][1] != null ? recR[j][1] * 4 : null);
        const LH = i.laudo_hist || [];
        const linhaC = (r_, a, b, fmt, nota = "") => `<tr><td style="text-align:left">${r_}${nota ? ` <span class="sub">(${nota})</span>` : ""}</td><td>${fmt(a)}</td><td class="sub">${fmt(b)}</td></tr>`;
        el.innerHTML = `
          <div class="painel largo"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <h2 style="margin:0">${esc(i.nome)}${i.cidade || i.uf ? ` · ${esc([i.cidade, i.uf].filter(Boolean).join(" · "))}` : ""}</h2><button class="botao" id="ativo-voltar">← Todos os ativos</button></div>
            <p class="sub" style="margin:6px 0 0">${esc(i.endereco || "")} · inquilinos: ${(i.setores || []).map(([s_, v]) => `${esc(s_)} ${num(v, 0)}%`).join(", ") || "—"}</p></div>
          <div class="painel largo" data-info="fii_carteira"><h2>Indicadores do imóvel</h2><div class="rolagem">${tabAtivo(["", triBR(H.datas[ult]), ant >= 0 ? triBR(H.datas[ant]) : "4 trimestres antes"], [
            linhaC("Participação na receita do fundo", at("receita", ult), at("receita", ant), (v) => pctPronto(v, 2)),
            linhaC("Receita anualizada do imóvel", recAno(ult), recAno(ant), (v) => (v == null ? "—" : `R$ ${num(v / 1e6, 1)} mi`), "% da receita × receita do trimestre × 4"),
            linhaC("Receita anualizada por m²", recAno(ult) && at("area", ult) ? recAno(ult) / at("area", ult) : null, recAno(ant) && at("area", ant) ? recAno(ant) / at("area", ant) : null, (v) => (v == null ? "—" : `R$ ${num(v, 0)}`)),
            linhaC("Vacância física", at("vacancia", ult), at("vacancia", ant), (v) => pctPronto(v, 1)),
            linhaC("Inadimplência", at("inadimplencia", ult), at("inadimplencia", ant), (v) => pctPronto(v, 1)),
            linhaC("Área", at("area", ult), at("area", ant), (v) => (v == null ? "—" : `${num(v, 0)} m²`)),
            linhaC("Laudo", i.laudo, LH.length > 1 ? LH[LH.length - 2][1] : null, (v) => (v == null ? "—" : `R$ ${num(v / 1e6, 0)} mi`), LH.length ? `informe anual ${LH[LH.length - 1][0]}` : ""),
            linhaC("Laudo por m²", i.laudo && i.area ? i.laudo / i.area : null, null, (v) => (v == null ? "—" : `R$ ${num(v, 0)}`)),
            linhaC("Cap rate do laudo", capImv(i), null, (v) => pctPronto(v, 1), "receita anualizada ÷ laudo, aproximado")])}</div>
            <div class="nota">Informe trimestral à CVM (por imóvel: área, vacância, inadimplência e participação na receita) e informe anual (laudo, ligado pelo nome). Receita do imóvel:
              estimativa do site (% da receita × receita de aluguel do trimestre).</div></div>
          ${painelG("ativo-rec", "Receita estimada do imóvel por trimestre (R$) e participação na receita do fundo (%)", "fii_carteira")}
          ${painelG("ativo-vac", "Vacância física e inadimplência do imóvel (%)", "fii_carteira")}
          ${LH.length ? painelG("ativo-laudo", "Laudo do imóvel por ano (R$) e valorização (%)", "fii_carteira") : ""}`;
        const serH = (k) => H.datas.map((d, j) => [d, H[k][j]]).filter(([, v]) => v != null);
        grafico(document.getElementById("ativo-rec"), { xTempo: true, eixoEsq: "reais", eixoDir: "pctPronto", series: [
          { nome: "Receita do trimestre (estimada)", valores: recR.filter(([, v]) => v != null), tipo: "bar", cor: COR.verde },
          { nome: "% da receita do fundo (eixo direito)", valores: serH("receita"), tipo: "line", eixo: "dir", cor: COR.ambar }] });
        grafico(document.getElementById("ativo-vac"), { xTempo: true, eixoEsq: "pctPronto", series: [
          { nome: "Vacância física", valores: serH("vacancia"), tipo: "line", cor: COR.vermelho },
          { nome: "Inadimplência", valores: serH("inadimplencia"), tipo: "line", cor: COR.ambar }] });
        if (LH.length) grafico(document.getElementById("ativo-laudo"), { eixoEsq: "reais", eixoDir: "pctPronto", rotulos: LH.map(([a]) => a), series: [
          { nome: "Laudo", valores: LH.map(([, v]) => v), tipo: "bar", cor: COR.azul },
          { nome: "Valorização no ano (eixo direito)", valores: LH.map(([, , z]) => z), tipo: "line", eixo: "dir", cor: COR.ambar }] });
        document.getElementById("ativo-voltar").addEventListener("click", () => desenhar("ativos"));
      };

      const ativos = (el) => {
        // fundos com planilha da gestora: tabela da gestora; os demais: imóveis do informe trimestral à CVM. Clique abre a página do ativo.
        const tabG = GC ? tabela([["Shopping", true], ["Local", true], ["Participação"], ["ABL própria"], ["% do NOI"], ["Ocupação"], ["SSR"], ["NOI caixa 12m (R$ mi, 100%)"], ["Laudo (R$ mi, 100%)"], ["Cap rate do laudo"]],
          linhasG.map((x, j) => `<tr class="clicavel" data-ativo="${j}"><td style="text-align:left"><a>${esc(x.nome)}</a></td><td style="text-align:left" class="sub">${esc(x.local)}</td><td>${pctG(x.participacao, 1)}</td>
            <td>${num(x.abl_propria, 0)} m²</td><td>${pctG(x.pct_noi, 1)}</td><td>${pctG(x.ocup, 1)}</td><td>${pctG(x.ssr, 1)}</td><td>${x.noi == null ? "—" : num(x.noi / 1e6, 1)}</td>
            <td>${x.laudo == null ? "—" : `${num(x.laudo / 1e6, 0)} <span class="sub">(${x.ano})</span>`}</td><td>${x.cap != null && !x.capOk ? "⚠ " : ""}${pctG(x.cap, 1)}</td></tr>`)) : "";
        const tabC = tabela([["Imóvel", true], ["Local", true], ["Área"], ["% da receita"], ["Vacância"], ["Inadimplência"], ["Laudo (R$ mi)"], ["Laudo/m²"], ["Cap rate do laudo"], ["Inquilinos", true]],
          ordenados.map((i, j) => `<tr class="clicavel" data-imovel="${j}"><td style="text-align:left"><a>${esc(i.nome)}</a></td><td style="text-align:left" class="sub">${local(i)}</td>
            <td>${num(i.area, 0)} m²</td><td>${pctPronto(i.receita, 1)}</td><td>${pctPronto(i.vacancia, 1)}</td><td>${pctPronto(i.inadimplencia, 1)}</td>
            <td>${i.laudo ? num(i.laudo / 1e6, 0) : "—"}</td><td>${i.laudo && i.area ? `R$ ${num(i.laudo / i.area, 0)}` : "—"}</td><td>${pctPronto(capImv(i), 1)}</td>
            <td style="text-align:left;white-space:normal" class="sub">${(i.setores || []).slice(0, 2).map(([s_, v]) => `${esc(s_)} ${num(v, 0)}%`).join(", ") || "—"}</td></tr>`));
        const extras = [CT.terrenos.length ? `Terrenos: ${CT.terrenos.map((t) => `${esc(t.endereco)} (${num(t.area, 0)} m²)`).join("; ")}.` : "",
          CT.outros_imoveis.length ? `Em obra ou à venda: ${CT.outros_imoveis.map((o) => esc(o.nome || o.endereco || "")).join("; ")}.` : "",
          CT.laudos_sem_par && CT.laudos_sem_par.length ? `Laudos do informe anual sem imóvel correspondente pelo nome: ${CT.laudos_sem_par.map(esc).join(", ")}.` : ""].filter(Boolean).join(" ");
        el.innerHTML = `
          ${GC ? `<div class="painel largo" data-info="fii_gestora"><h2>Ativos · planilha da gestora · data-base ${mesG(GC.data_base)} · clique no ativo para abrir</h2>
            <div class="rolagem">${tabG}</div><div class="nota">${fonteG(GC)} NOI 12m = soma dos 12 últimos meses (cálculo do site); cap rate do laudo = NOI 12m ÷ laudo, ambos de 100% do ativo
              (cálculo do site; ⚠ fora de 3% a 25%). Local como está na capa da planilha.</div></div>` : ""}
          ${GC ? `<details class="painel largo"><summary>Imóveis no informe trimestral à CVM (${imv.length}) · clique no imóvel para abrir</summary><div class="rolagem">${tabC}</div></details>`
            : `<div class="painel largo" data-info="fii_carteira"><h2>Ativos · informe trimestral à CVM · ${triBR(f.imoveis_data)} · clique no imóvel para abrir</h2><div class="rolagem">${tabC}</div>
              <div class="nota">Local pelo endereço informado. Laudo: informe anual à CVM (${CT.laudo_ano || "—"}), ligado pelo nome. Cap rate do laudo = % da receita × receita anualizada ÷ laudo (aproximado, cálculo do site).
              ${extras}</div></div>`}`;
        el.onclick = (ev) => {
          const tg = ev.target.closest("[data-ativo]"), tc = ev.target.closest("[data-imovel]");
          if (!tg && !tc) return;
          limparGraficos(); el.onclick = null;
          if (tg) paginaAtivoG(el, linhasG[Number(tg.dataset.ativo)]); else paginaAtivoC(el, ordenados[Number(tc.dataset.imovel)]);
          el.scrollIntoView({ block: "start" });
        };
      };

      const desenhar = (k) => { limparGraficos(); bloco = k; CART_FII = k; const el = document.getElementById("cart-conteudo"); (k === "ativos" ? ativos : visao)(el); };
      area().innerHTML = `${seletor("sel-cart", [["visao", "Visão geral"], ["ativos", "Ativos"]], bloco)}<div class="grade" id="cart-conteudo"></div>`;
      aoEscolher("sel-cart", desenhar);
      desenhar(bloco);
    },
    demonstrativos: async () => {
      // Demonstrativos pelo informe trimestral estruturado da CVM (resultado por competência e pelo caixa) e balanço do informe mensal
      const D = f.demonstrativo;
      const GD = f.gestora ? await dados(`dados/fiis/gestora/${id}.json`).catch(() => null) : null;
      const gDem = GD ? demonstrativosGestora(GD) : "";
      const alav = painelG("fii-alav", "Passivo ÷ ativo (%, mensal, informe mensal à CVM)", "fii_alavancagem");
      const desenharAlav = () => grafico(document.getElementById("fii-alav"), { xTempo: true, deslizante: true, inicioTempo: desde(5), eixoEsq: "pctPronto", limitesEsq: [0, null], series: [
        { nome: "Passivo ÷ ativo", valores: passivoAtivo, tipo: "line", cor: COR.vermelho }] });
      if (!D || !D.datas.length) {
        area().innerHTML = `<div class="grade">${emBreve("Demonstrativos", "Sem informe trimestral à CVM para este fundo.", "fii_demonstrativos")}${gDem}${alav}</div>`;
        desenharAlav();
        return;
      }
      const ESTR = [  // [rótulo, chave, tipo]: g = título de grupo, i = item, s = subtotal, t = total
        ["Imóveis para renda", null, "g"], ["Receita de aluguel", "Receita_Aluguel_Investimento", "i"], ["Manutenção", "Despesa_Manutencao_Investimento", "i"],
        ["Receita de venda de imóveis", "Receita_Venda_Investimento", "i"], ["Custo dos imóveis vendidos", "Custo_Investimento", "i"],
        ["Ajuste a valor justo (reavaliação)", "Ajuste_Justo_Investimento", "i"], ["Outras receitas e despesas dos imóveis", "Outras_Receitas_Despesas_Investimento", "i"],
        ["Resultado dos imóveis", "Resultado_Liquido_Renda", "s"],
        ["Imóveis em estoque (para venda)", null, "g"], ["Receita de venda", "Receita_Venda_Estoque", "i"], ["Custo", "Custo_Estoque", "i"],
        ["Ajuste de realização", "Ajuste_Realizacao_Estoque", "i"], ["Outras", "Outras_Receitas_Despesas_Estoque", "i"], ["Resultado do estoque", "Resultado_Liquido_Estoque", "s"],
        ["Títulos e cotas (CRI, LCI, cotas de FII)", null, "g"], ["Juros e rendimentos", "Receita_Juros_TVM", "i"], ["Ajuste a valor justo", "Ajuste_Justo_TVM", "i"],
        ["Resultado na venda", "Resultado_Venda_TVM", "i"], ["Outras", "Outras_Receitas_Despesas_TVM", "i"], ["Resultado de títulos e cotas", "Resultado_Liquido_TVM", "s"],
        ["Resultado dos ativos", "Resultado_Liquido_Total", "t"],
        ["Aplicações de liquidez", "Resultado_Liquido_Recurso_Liquidez", "s"], ["Derivativos", "Resultado_Liquido_Derivativos", "s"],
        ["Despesas do fundo", null, "g"], ["Taxa de administração", "Taxa_Administracao", "i"], ["Taxa de performance", "Taxa_Desempenho", "i"],
        ["Consultoria especializada", "Despesa_Consultoria_Especializada", "i"], ["Empresa especializada", "Despesa_Empresa_Especializada", "i"],
        ["Formador de mercado", "Despesa_Formador_Mercado", "i"], ["Custódia", "Despesa_Custodia", "i"], ["Auditoria", "Despesa_Auditoria_Independente", "i"],
        ["Representante dos cotistas", "Despesa_Representantes_Cotistas", "i"], ["Impostos e contribuições", "Taxa_Imposto_Contribuicao", "i"],
        ["Comissões e emolumentos", "Despesa_Comissoes_Emolumentos", "i"], ["Honorários e defesas", "Despesa_Honorarios_Defesas", "i"],
        ["Seguros", "Despesa_Contratos_Seguros", "i"], ["Avaliações (laudos)", "Despesa_Avaliacoes", "i"], ["Ingresso e saída de cotistas", "Taxa_Ingresso_Saida_Cotista", "i"],
        ["Cartório", "Despesa_Registro_Cartorio", "i"], ["Outras despesas", "Outras_Receitas_Depesas", "i"], ["Total de despesas", "Total_Receitas_Despesas", "s"],
        ["Resultado do período", "Resultado_Trimestral_Liquido", "t"]];
      let base = "caixa", per = "trimestral";
      const cotasFim = (d) => { let c = null; M.datas.forEach((x, i) => { if (x.slice(0, 7) <= d.slice(0, 7) && M.cotas[i]) c = M.cotas[i]; }); return c; };
      // colunas do período escolhido: [rótulo, índices dos trimestres somados, data final]
      const colunas = () => {
        const ds = D.datas, n_ = ds.length;
        if (per === "trimestral") return ds.slice(-8).map((d, j) => [triBR(d), [n_ - Math.min(8, n_) + j], d]);
        if (per === "12m") return ds.map((d, i) => (i >= 3 ? [`12m até ${triBR(d)}`, [i - 3, i - 2, i - 1, i], d] : null)).filter(Boolean).slice(-6);
        const anos = {}; ds.forEach((d, i) => (anos[d.slice(0, 4)] = [...(anos[d.slice(0, 4)] || []), i]));
        return Object.entries(anos).slice(-6).map(([a, ix]) => [ix.length === 4 ? a : `${a} (até ${triBR(ds[ix[ix.length - 1]])})`, ix, ds[ix[ix.length - 1]]]);
      };
      const somaIx = (v, ix) => (v && ix.some((i) => v[i] != null) ? ix.reduce((t, i) => t + (v[i] || 0), 0) : null);
      const fmtMil = (v) => (v == null ? "—" : num(v / 1e3, 0));
      const desenhar = () => {
        limparGraficos();
        const cols = colunas(), V = D[base === "caixa" ? "caixa" : "competencia"];
        const linhasV = ESTR.map(([rot, k, t]) => [rot, k, t, k ? cols.map(([, ix]) => somaIx(V[k], ix)) : null]);
        // tira itens e grupos sem valor nas colunas mostradas
        const temV = (vals) => vals && vals.some((x) => x);
        const vis = linhasV.filter(([, , t, vals], i) => {
          if (t === "t") return true;
          if (t !== "g") return temV(vals);
          let j = i + 1;
          while (j < linhasV.length && linhasV[j][2] === "i") { if (temV(linhasV[j][3])) return true; j++; }
          return j < linhasV.length && temV(linhasV[j][3]);
        });
        const decl = cols.map(([, ix]) => somaIx(D.rendimentos_declarados, ix));
        const res = linhasV.find(([, k]) => k === "Resultado_Trimestral_Liquido")[3];
        const porCota = (vals) => cols.map(([, , d], j) => (vals[j] != null && cotasFim(d) ? vals[j] / cotasFim(d) : null));
        const lin = (rot, vals, t, fmt = fmtMil) => `<tr${t === "t" ? ' class="subtotal"' : ""}><td style="text-align:left;${t === "i" ? "padding-left:22px" : ""}${t === "g" ? ";color:var(--texto-forte)" : ""}">${t === "s" ? `<b>${rot}</b>` : rot}</td>${
          vals ? vals.map((x) => `<td class="${x < 0 ? "neg" : ""}">${fmt(x)}</td>`).join("") : cols.map(() => "<td></td>").join("")}</tr>`;
        const bal = D.balanco || { datas: [], ativo: {}, passivo: {} };
        const colsB = cols.map(([rot, , d]) => [rot.replace("12m até ", ""), bal.datas.indexOf(d)]).filter(([, i]) => i >= 0);
        const somaG = (g) => colsB.map(([, i]) => Object.values(bal[g]).reduce((t, v) => t + (v[i] || 0), 0));
        document.getElementById("dem-corpo").innerHTML = `
          <div class="painel largo" data-info="fii_demonstrativos"><h2>Resultado ${base === "caixa" ? "pelo caixa (base da distribuição)" : "por competência (contábil)"} · R$ mil</h2>
            <div class="rolagem">${tabela([["", true], ...cols.map(([r]) => [r])], [
              ...vis.map(([rot, , t, vals]) => lin(rot, vals, t)),
              lin("Rendimentos declarados", decl, "s"),
              lin("Resultado do período por cota (R$)", porCota(res), "i", (x) => (x == null ? "—" : num(x, 2))),
              lin("Rendimentos declarados por cota (R$)", porCota(decl), "i", (x) => (x == null ? "—" : num(x, 2)))])}</div>
            <div class="nota">Informe trimestral à CVM (resultado contábil e financeiro), como a administradora informou; linhas sem valor no período não aparecem. Por cota: ÷ cotas no fim
              do período (cálculo do site). Rendimentos declarados: a CVM traz o acumulado do semestre; o site separa o trimestre.</div></div>
          <div class="painel largo" data-info="fii_demonstrativos"><h2>Balanço resumido no fim do período · R$ mil</h2>
            <div class="rolagem">${tabela([["", true], ...colsB.map(([r]) => [r])], [
              lin("Ativo", null, "g"), ...Object.entries(bal.ativo).map(([k, v]) => lin(esc(k), colsB.map(([, i]) => v[i]), "i")), lin("Ativo total", somaG("ativo"), "t"),
              lin("Passivo", null, "g"), ...Object.entries(bal.passivo).map(([k, v]) => lin(esc(k), colsB.map(([, i]) => v[i]), "i")),
              lin("Passivo total", colsB.map(([, i]) => bal.total_passivo[i]), "s"), lin("Patrimônio líquido", colsB.map(([, i]) => bal.pl[i]), "t")])}</div>
            <div class="nota">Informe mensal à CVM do último mês de cada período (ativo e passivo por grupo; patrimônio líquido).</div></div>`;
        desenharAlav();
      };
      area().innerHTML = `<div style="display:flex;gap:14px;flex-wrap:wrap">${seletor("dem-base", [["caixa", "Pelo caixa"], ["competencia", "Por competência"]], base)}
          ${seletor("dem-per", [["trimestral", "Trimestral"], ["12m", "12 meses"], ["anual", "Anual"]], per)}</div>
        <div class="grade" id="dem-corpo"></div><div class="grade">${alav}${gDem}</div>`;
      aoEscolher("dem-base", (k) => { base = k; desenhar(); });
      aoEscolher("dem-per", (k) => { per = k; desenhar(); });
      desenhar();
    },
    documentos: () => {
      let filtro = "todos", anoF = "", mesF = "";
      const anosDoc = [...new Set(docsAtivos.map((d) => (d.data || "").slice(0, 4)).filter(Boolean))].sort().reverse();
      const desenhar = () => {
        const re = (FILTROS_DOC_FII.find(([k]) => k === filtro) || [])[2];
        const docs = docsAtivos.filter((d) => (!re || re.test(textoDoc(d))) && (!anoF || (d.data || "").startsWith(anoF)) && (!mesF || (d.data || "").slice(5, 7) === mesF));
        document.getElementById("lista-docs-fii").innerHTML = docs.length ? tabela([["Entrega"], ["Documento", true], ["Tipo", true], ["Referência"]],
          docs.map((d) => {
            const fato = /fato relevante/i.test(d.categoria);
            return `<tr><td>${dataBR((d.data || "").slice(0, 10))}</td><td style="text-align:left;white-space:normal">${fato ? "<b>" : ""}<a href="https://fnet.bmfbovespa.com.br/fnet/publico/exibirDocumento?id=${d.id}"
              target="_blank" rel="noopener">${esc(d.categoria)}</a>${fato ? "</b>" : ""}</td>
              <td style="text-align:left;white-space:normal" class="sub">${esc(d.tipo || d.especie || "")}</td><td class="sub">${esc(d.referencia ? d.referencia.split("-").reverse().join("/") : "")}</td></tr>`;
          })) : `<p class="sub">Nenhum documento deste tipo${anoF || mesF ? " no período escolhido" : ""} entre os ${docsAtivos.length} ativos guardados.</p>`;
      };
      area().innerHTML = `<div class="painel" data-info="fii_documentos"><h2>Documentos ativos no Fundos.NET</h2>
          ${seletor("filtro-docs-fii", FILTROS_DOC_FII.map(([k, r]) => [k, r]), filtro)}
          <div style="margin:0 0 8px"><label class="sub">Entrega: <select id="docs-ano" class="filtro" style="width:auto;display:inline-block"><option value="">todos os anos</option>${anosDoc.map((a) => `<option>${a}</option>`).join("")}</select></label>
            <select id="docs-mes" class="filtro" style="width:auto;display:inline-block"><option value="">todos os meses</option>${MESES.map((m_, i) => `<option value="${String(i + 1).padStart(2, "0")}">${m_}</option>`).join("")}</select></div>
        <div class="rolagem rolagem-y" id="lista-docs-fii" style="max-height:70vh"></div>
        <div class="nota">Só os documentos ativos (versões substituídas e cancelados ficam de fora), do mais recente para o mais antigo, com link para o documento oficial.
          Fatos relevantes em negrito.</div></div>`;
      aoEscolher("filtro-docs-fii", (k) => { filtro = k; desenhar(); });
      document.getElementById("docs-ano").addEventListener("change", (ev) => { anoF = ev.target.value; desenhar(); });
      document.getElementById("docs-mes").addEventListener("change", (ev) => { mesF = ev.target.value; desenhar(); });
      desenhar();
    },
  };
  const mostrar = (k) => {
    limparGraficos();
    ABA_FII = ABAS[k] ? k : "informacoes";
    document.querySelectorAll("#abas-fii button").forEach((x) => x.classList.toggle("ativo", x.dataset.k === ABA_FII));
    ABAS[ABA_FII]();
  };
  document.getElementById("abas-fii").addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (b) mostrar(b.dataset.k); });
  mostrar(ABA_FII);
}

/* ============ Média histórica (linha tracejada e banda de ±1 desvio-padrão) ============ */
function marcasMedia(valores, anos = 10) {
  const lim = Date.now() - anos * 365.25 * 864e5;
  const v = valores.map((x) => (Array.isArray(x) ? x : [null, x]))
    .filter(([d, x]) => x != null && isFinite(x) && (d == null || new Date(d).getTime() >= lim)).map(([, x]) => x);
  if (v.length < 6) return null;
  const m = v.reduce((s, x) => s + x, 0) / v.length;
  return { m, dp: Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length) };
}

// valor de uma série n meses antes da última data (ou da data indicada)
function serieEm(s, meses = 0, data = null) {
  if (!s || !s.datas.length) return null;
  const ref = new Date(data || s.datas[s.datas.length - 1]); ref.setMonth(ref.getMonth() - meses);
  let j = s.datas.length - 1; while (j > 0 && new Date(s.datas[j]) > ref) j--;
  return new Date(s.datas[j]) <= ref ? s.valores[j] : null;
}
function rotuloData(d) { return d && /-01$/.test(d) ? `${MESES[Number(d.slice(5, 7)) - 1]}/${d.slice(2, 4)}` : dataBR(d); }
const pp = (x, c = 2) => (x == null ? "—" : `${num(x, c)}%`);
const sinal = (x, c = 2, suf = "%") => (x == null ? "—" : `${x >= 0 ? "+" : ""}${num(x, c)}${suf}`);

/* ============ Economia › Conjuntura: painel-síntese ============ */
// [chave, nome, formato, sentido]: sentido 1 = quanto maior melhor; -1 = quanto menor melhor; "meta" = quanto mais perto de 3% melhor; 0 = sem juízo
const BLOCOS_CONJUNTURA = [
  ["Atividade e emprego", [["pib_12m", "PIB (4 trimestres)", "pct", 1, "tri"], ["ibcbr_12m", "IBC-Br (12 meses)", "pct", 1], ["pim_12m", "Indústria (contra 12 meses antes)", "pct", 1],
    ["pmc_12m", "Varejo (contra 12 meses antes)", "pct", 1], ["pms_12m", "Serviços (contra 12 meses antes)", "pct", 1], ["desemprego", "Desemprego", "pct", -1],
    ["caged_12m", "Emprego formal (variação do estoque em 12 meses)", "mil", 1]]],
  ["Inflação", [["ipca_12m", "IPCA 12 meses", "pct", "meta"], ["nucleos_media_12m", "Média dos núcleos 12 meses", "pct", "meta"],
    ["ipca_servicos_12m", "IPCA serviços 12 meses", "pct", "meta"], ["focus_ipca_12m", "IPCA esperado 12 meses (Focus)", "pct", "meta"]]],
  ["Juros e crédito", [["selic_meta", "Selic meta", "pct", 0], ["juro_real_exante", "Juro real esperado (ex-ante)", "pct", 0], ["inad_total", "Inadimplência do crédito", "pct", -1]]],
  ["Fiscal e externo", [["primario", "Resultado primário 12 meses (% PIB)", "pct", 1], ["dbgg", "Dívida bruta (% PIB)", "pct", -1],
    ["tc_pib", "Transações correntes 12 meses (% PIB)", "pct", 1], ["cambio_real", "Câmbio real efetivo (índice; alta = real mais fraco)", "num", 0]]],
];

function sparkline(vals, cor) {
  const v = vals.filter((x) => x != null && isFinite(x));
  if (v.length < 2) return "";
  const mn = Math.min(...v), mx = Math.max(...v), w = 90, h = 24, k = (x) => (mx === mn ? h / 2 : h - 2 - ((x - mn) / (mx - mn)) * (h - 4));
  const pts = v.map((x, i) => `${((i / (v.length - 1)) * w).toFixed(1)},${k(x).toFixed(1)}`).join(" ");
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline fill="none" stroke="${cor}" stroke-width="1.5" points="${pts}"/>
    <circle cx="${w}" cy="${k(v[v.length - 1]).toFixed(1)}" r="2.5" fill="${cor}"/></svg>`;
}

function desenharConjuntura(S) {
  const fmt = (t, x) => (x == null ? "—" : t === "pct" ? `${num(x, 2)}%` : t === "mil" ? `${x >= 0 ? "+" : ""}${num(x / 1000, 0)} mil` : num(x, 1));
  return BLOCOS_CONJUNTURA.map(([bloco, itens]) => {
    const recente = itens.map(([k]) => (S[k] && S[k].datas.length ? S[k].datas[S[k].datas.length - 1] : "")).sort().pop();
    const linha = ([k, nome, tipo, sentido, freq]) => {
      const s = S[k]; if (!s || !s.valores.length) return "";
      const n = s.valores.length - 1, d = s.datas[n], v = s.valores[n];
      const lim = new Date(d); lim.setFullYear(lim.getFullYear() - 10);
      const h = s.valores.filter((x, i) => new Date(s.datas[i]) >= lim);
      const med = h.reduce((a, b) => a + b, 0) / h.length, dp = Math.sqrt(h.reduce((a, b) => a + (b - med) ** 2, 0) / h.length) || 1;
      const z = (v - med) / dp;
      // leitura: melhor ou pior que a média de 10 anos (inflação: comparada com a meta de 3%)
      let txt, cls;
      if (sentido === "meta") {
        const dist = Math.abs(v - 3);
        txt = v > 4.5 ? "acima do teto da meta" : v < 1.5 ? "abaixo do piso da meta" : dist < 0.25 ? "no centro da meta" : `dentro da meta, ${v > 3 ? "acima" : "abaixo"} do centro`;
        cls = v > 4.5 || v < 1.5 ? "neg" : dist < 0.75 ? "pos" : "";
      } else {
        const lado = Math.abs(z) < 0.5 ? "perto da média" : z > 0 ? "acima da média" : "abaixo da média";
        const bom = sentido === 0 || Math.abs(z) < 0.5 ? null : (z > 0) === (sentido > 0);
        txt = bom == null ? lado : `${lado} · ${bom ? "melhor" : "pior"}`;
        cls = bom == null ? "" : bom ? "pos" : "neg";
      }
      const cor = cls === "pos" ? "#3fb950" : cls === "neg" ? "#f85149" : "#8b949e";
      const zc = Math.max(-2, Math.min(2, z));
      const ult24 = s.valores.filter((x, i) => new Date(s.datas[i]) >= new Date(new Date(d).setFullYear(new Date(d).getFullYear() - 2)));
      const ref = freq === "tri" ? `${Math.ceil(Number(d.slice(5, 7)) / 3)}º tri/${d.slice(2, 4)}` : rotuloData(d);
      const atrasado = (new Date(recente) - new Date(d)) / 864e5 > 75 && freq !== "tri";
      const seta = (a) => (a == null ? "" : v > a ? "▲" : v < a ? "▼" : "▬");
      const v3 = serieEm(s, freq === "tri" ? 3 : 3), v12 = serieEm(s, 12);
      return `<tr><td style="text-align:left">${nome}</td>
        <td><b>${fmt(tipo, v)}</b> <span class="${atrasado ? "atrasado" : "sub"}" ${atrasado ? 'title="dado mais antigo que os demais do bloco"' : ""}>${esc(ref)}</span></td>
        <td>${fmt(tipo, v3)} <span class="sub">${seta(v3)}</span></td><td>${fmt(tipo, v12)} <span class="sub">${seta(v12)}</span></td>
        <td>${fmt(tipo, med)}</td>
        <td title="${num(z, 1)} desvio(s)-padrão em relação à média de 10 anos"><div class="z-barra"><span style="left:${50 + zc * 25}%;background:${cor}"></span></div></td>
        <td style="text-align:left" class="${cls}">${txt}</td><td>${sparkline(ult24, cor === "#8b949e" ? "#f0b429" : cor)}</td></tr>`;
    };
    return `<div class="painel largo" data-info="conjuntura"><h2>${bloco}</h2><div class="rolagem"><table class="tabela tabela-conj">
      <tr><th style="text-align:left">Indicador</th><th>Último</th><th>3 meses antes</th><th>12 meses antes</th><th>Média 10 anos</th>
        <th>Posição</th><th style="text-align:left">Leitura</th><th>24 meses</th></tr>
      ${itens.map(linha).join("")}</table></div></div>`;
  }).join("");
}

/* ============ Frases de leitura dos gráficos de Macro (geradas pelos dados, sem opinião) ============ */
function leituraMacro(chave, S) {
  const u = (k) => (S[k] && S[k].valores.length ? S[k].valores[S[k].valores.length - 1] : null);
  const ud = (k) => (S[k] && S[k].datas.length ? rotuloData(S[k].datas[S[k].datas.length - 1]) : "");
  const meta = (v) => (v == null ? "" : v > 4.5 ? "acima do teto da meta (4,5%)" : v < 1.5 ? "abaixo do piso da meta (1,5%)" : v > 3 ? "dentro da meta, acima do centro (3%)" : "dentro da meta, abaixo do centro (3%)");
  const comp = (k) => { const v = u(k), a = serieEm(S[k], 12); return v == null || a == null ? "" : `${v > a ? "acima" : v < a ? "abaixo" : "igual"} de 12 meses antes (${pp(a)})`; };
  const media10 = (k) => { const m = S[k] ? marcasMedia(S[k].datas.map((d, i) => [d, S[k].valores[i]])) : null; return m ? m.m : null; };
  switch (chave) {
    case "ipca": return `IPCA em 12 meses: <b>${pp(u("ipca_12m"))}</b> em ${ud("ipca_12m")} — ${meta(u("ipca_12m"))} e ${comp("ipca_12m")}.`;
    case "nucleos": return `Média dos 5 núcleos em 12 meses: <b>${pp(u("nucleos_media_12m"))}</b> em ${ud("nucleos_media_12m")} — ${meta(u("nucleos_media_12m"))}; em 3 meses anualizados, ${pp(u("nucleos_media_mm3"))}.`;
    case "abertura": {
      const g = [["ipca_servicos_12m", "serviços"], ["ipca_livres_12m", "livres"], ["ipca_administrados_12m", "administrados"]]
        .map(([k, n]) => [n, u(k)]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
      return g.length ? `Em 12 meses até ${ud("ipca_servicos_12m")}: maior alta em <b>${g[0][0]} (${pp(g[0][1])})</b>, menor em <b>${g[g.length - 1][0]} (${pp(g[g.length - 1][1])})</b>. Serviços, o grupo mais ligado ao mercado de trabalho, em ${pp(u("ipca_servicos_12m"))}.` : "";
    }
    case "difusao": return `<b>${pp(u("ipca_difusao"), 1)}</b> dos itens subiram em ${ud("ipca_difusao")} (média de 3 meses ${pp(u("ipca_difusao_mm3"), 1)}; média de 10 anos ${pp(media10("ipca_difusao_mm3"), 1)}).`;
    case "atividade": return `Em ${ud("pim_12m")}, contra 12 meses antes: indústria <b>${sinal(u("pim_12m"), 1)}</b>, varejo <b>${sinal(u("pmc_12m"), 1)}</b>, serviços <b>${sinal(u("pms_12m"), 1)}</b>.`;
    case "caged": { const a = serieEm(S.caged_12m, 12); return `Variação do estoque de empregos formais em ${ud("caged_saldo")}: <b>${sinal(u("caged_saldo") / 1000, 0, " mil")}</b>; em 12 meses, <b>${sinal(u("caged_12m") / 1000, 0, " mil")}</b>${a != null ? ` (um ano antes: ${sinal(a / 1000, 0, " mil")})` : ""}.`; }
    case "desemprego": {
      const s = S.desemprego; if (!s) return "";
      const minimo = Math.min(...s.valores), v = u("desemprego"), a = serieEm(s, 12);
      return `Desemprego de <b>${pp(v, 1)}</b> no trimestre até ${ud("desemprego")}${a != null ? `, ${num(Math.abs(v - a), 1)} ponto ${v < a ? "abaixo" : "acima"} de um ano antes` : ""}${v <= minimo + 0.05 ? " — a menor taxa da série (desde 2012)" : ""}.`;
    }
    case "juro_real": return `Juro real esperado: <b>${pp(u("juro_real_exante"))}</b> (Selic média esperada para 12 meses ${pp(u("focus_selic_12m"))} ÷ IPCA esperado ${pp(u("focus_ipca_12m"))}); média de 10 anos ${pp(media10("juro_real_exante"))}.`;
    case "focus12": { const e = u("focus_ipca_12m"), r = u("ipca_12m"); return e == null ? "" : `O mercado espera IPCA de <b>${pp(e)}</b> nos próximos 12 meses, contra ${pp(r)} nos últimos 12 — expectativa de ${e > r ? "alta" : "queda"} da inflação; ${meta(e)}.`; }
    case "cambio_real": {
      const v = u("cambio_real"), m = media10("cambio_real"); if (v == null || m == null) return "";
      const dif = (v / m - 1) * 100, base = `Índice em <b>${num(v, 1)}</b> (${ud("cambio_real")}), ${num(Math.abs(dif), 1)}% ${dif > 0 ? "acima" : "abaixo"} da média de 10 anos (${num(m, 1)})`;
      return Math.abs(dif) < 5 ? `${base} — praticamente na média: o real não está nem caro nem barato frente ao padrão recente.`
        : `${base} — real ${dif > 0 ? "mais desvalorizado" : "mais valorizado"} que a média (exportação ${dif > 0 ? "mais" : "menos"} competitiva).`;
    }
    case "icbr": return `Commodities em reais, em 12 meses até ${ud("icbr_12m")}: total <b>${sinal(u("icbr_12m"), 1)}</b> · agropecuária ${sinal(u("icbr_agro_12m"), 1)} · metal ${sinal(u("icbr_metal_12m"), 1)} · energia ${sinal(u("icbr_energia_12m"), 1)}.`;
    default: return "";
  }
}

// séries em base 100 numa data (índices com bases diferentes ficam comparáveis)
function base100(s, data) {
  if (!s) return [];
  const i = s.datas.findIndex((d) => d >= data); if (i < 0 || !s.valores[i]) return [];
  return s.datas.slice(i).map((d, j) => [d, (s.valores[i + j] / s.valores[i]) * 100]);
}

/* ============ Empresas › Visão do mercado e tabela ============ */
let ORDEM_EMP = { campo: "mc", desc: true }, GRUPO_COLS = "valuation", SEM_PV = false, SETOR_TABELA = "";
const COLS_EMP = {
  mc: ["Market cap", reais], receita_ltm: ["Receita LTM", reais], lucro_ltm: ["Lucro LTM", reais], m_liquida_ltm: ["Margem líq.", pct],
  roe: ["ROE", pct], roic: ["ROIC", pct], divida_liquida: ["Dívida líquida", reais], dl_ebitda: ["DL/EBITDA", vezes], dl_ebitda_ifrs16: ["DL/EBITDA c/ IFRS16", vezes],
  p_l: ["P/L", vezes], ev_ebitda: ["EV/EBITDA", vezes], p_vp: ["P/VP", vezes], fcf_yield: ["FCF yield", pct], dy: ["DY 12m", (v) => pct(v, 2)],
};
const GRUPOS_EMP = [["valuation", "Valuation", ["mc", "p_l", "ev_ebitda", "p_vp", "fcf_yield", "dy"]], ["rentabilidade", "Rentabilidade", ["receita_ltm", "lucro_ltm", "m_liquida_ltm", "roe", "roic"]],
  ["endividamento", "Endividamento", ["divida_liquida", "dl_ebitda", "dl_ebitda_ifrs16"]], ["tudo", "Tudo", Object.keys(COLS_EMP)]];
// setor da CVM com as holdings ("Emp. Adm. Part. – …") no setor da atividade e as abreviações das holdings unificadas
const SETOR_ALIAS = { "Const. Civil, Mat. Const. e Decoração": "Construção Civil, Mat. Constr. e Decoração",
  "Máqs., Equip., Veíc. e Peças": "Máquinas, Equipamentos, Veículos e Peças", "Sem Setor Principal": "Sem setor" };
const setorBase = (s) => { const x = (s || "Sem setor").replace(/^Emp\. Adm\. Part\. - /, "").trim(); return SETOR_ALIAS[x] || x; };
const PETRO_VALE = new Set(["PETR4", "PETR3", "VALE3"]);

function linhasEmpresas(mercado) {
  const mapa = Object.fromEntries(mercado.empresas.map((m) => [m.id, m]));
  return INDICE.map((e) => {
    const m = mapa[e.id] || {}, mc = m.market_cap || null, ev = mc != null && e.divida_liquida != null ? mc + e.divida_liquida : null;
    return { ...e, setorG: setorBase(e.setor), patrimonio: e.pl, mc, dy: m.dy_12m, p_l: mc && e.lucro_ltm > 0 ? mc / e.lucro_ltm : null,
      ev_ebitda: ev && e.ebitda_ltm > 0 ? ev / e.ebitda_ltm : null, p_vp: mc && e.pl > 0 ? mc / e.pl : null,
      fcf_yield: mc && e.fcf_ltm != null ? e.fcf_ltm / mc : null };
  });
}

function tabelaEmpresas(linhas, cab, abas, setorInicial = "") {
  const setores = [...new Set(linhas.map((e) => e.setorG))].sort();
  app.innerHTML = `${cab}${abas}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;align-items:center">
      <input class="filtro" id="filtro" placeholder="filtrar por nome ou ticker" style="max-width:220px">
      <select class="filtro" id="f-setor" style="max-width:280px"><option value="">Todos os setores</option>${setores.map((s) => `<option ${s === setorInicial ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
      <label class="sub">P/L até <input class="filtro" id="f-pl" type="number" step="1" style="width:64px"></label>
      <label class="sub">ROE mín. (%) <input class="filtro" id="f-roe" type="number" step="1" style="width:64px"></label>
      <label class="sub">DL/EBITDA até <input class="filtro" id="f-dl" type="number" step="0.5" style="width:64px"></label></div>
    <div class="seletor seletor-editoria" id="grupo-cols" style="margin-bottom:8px">${GRUPOS_EMP.map(([k, r]) => `<button data-k="${k}" class="${k === GRUPO_COLS ? "ativo" : ""}">${r}</button>`).join("")}</div>
    <div class="painel" data-info="tabela_empresas"><div class="rolagem rolagem-y" style="max-height:75vh"><table class="tabela" id="tab-emp"></table></div>
      <div class="nota" id="nota-emp"></div></div>`;
  const val = (id) => { const x = document.getElementById(id).value; return x === "" ? null : Number(x); };
  const desenhar = () => {
    const cols = GRUPOS_EMP.find(([k]) => k === GRUPO_COLS)[2];
    const q = document.getElementById("filtro").value.trim().toUpperCase(), setor = document.getElementById("f-setor").value;
    const plMax = val("f-pl"), roeMin = val("f-roe"), dlMax = val("f-dl");
    const lista = linhas.filter((e) => (!q || e.nome.toUpperCase().includes(q) || e.tickers.some((t) => t.includes(q))) && (!setor || e.setorG === setor)
      && (plMax == null || (e.p_l != null && e.p_l <= plMax)) && (roeMin == null || (e.roe != null && e.roe * 100 >= roeMin))
      && (dlMax == null || (e.dl_ebitda != null && e.dl_ebitda <= dlMax)))
      .sort((a, b) => { const x = a[ORDEM_EMP.campo], y = b[ORDEM_EMP.campo]; if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * (ORDEM_EMP.desc ? -1 : 1); });
    document.getElementById("tab-emp").innerHTML = `<tr><th style="text-align:left">Papel</th><th style="text-align:left">Setor</th>
      ${cols.map((k) => `<th data-ordem="${k}" style="cursor:pointer">${COLS_EMP[k][0]}${ORDEM_EMP.campo === k ? (ORDEM_EMP.desc ? " ▾" : " ▴") : ""}</th>`).join("")}</tr>
      ${lista.map((e) => `<tr class="clicavel" data-id="${esc(e.id)}"><td style="text-align:left"><b>${esc(e.tickers[0])}</b> <span class="sub">${esc(e.nome.slice(0, 26))}</span></td>
        <td style="text-align:left" class="sub">${esc(e.setorG.slice(0, 30))}</td>${cols.map((k) => `<td class="${k === "lucro_ltm" ? classeSinal(e[k]) : ""}">${COLS_EMP[k][1](e[k])}</td>`).join("")}</tr>`).join("")}`;
    document.getElementById("nota-emp").textContent = `${lista.length} de ${linhas.length} empresas. Botões acima: grupo de colunas; clique no título da coluna para ordenar.
      P/L = market cap ÷ lucro de 12 meses; EV/EBITDA = (market cap + dívida líquida) ÷ EBITDA de 12 meses; P/VP = market cap ÷ patrimônio; FCF yield = fluxo de caixa livre de 12 meses ÷ market cap. Múltiplos só com denominador positivo.`;
  };
  ["filtro", "f-pl", "f-roe", "f-dl"].forEach((id) => document.getElementById(id).addEventListener("input", desenhar));
  document.getElementById("f-setor").addEventListener("change", desenhar);
  document.getElementById("grupo-cols").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    GRUPO_COLS = b.dataset.k; document.querySelectorAll("#grupo-cols button").forEach((x) => x.classList.toggle("ativo", x === b)); desenhar();
  });
  document.getElementById("tab-emp").addEventListener("click", (ev) => {
    const th = ev.target.closest("[data-ordem]");
    if (th) { const k = th.dataset.ordem; ORDEM_EMP = { campo: k, desc: ORDEM_EMP.campo === k ? !ORDEM_EMP.desc : true }; desenhar(); return; }
    const tr = ev.target.closest("[data-id]"); if (tr) location.hash = `#/on/empresa/${encodeURIComponent(tr.dataset.id)}`;
  });
  desenhar();
}

const mediana = (v) => { v = v.filter((x) => x != null && isFinite(x)).sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };

function visaoMercadoEmpresas(todas, cab, abas) {
  const soma = (ls, k) => ls.reduce((s, e) => s + (e[k] || 0), 0);
  const linhas = SEM_PV ? todas.filter((e) => !e.tickers.some((t) => PETRO_VALE.has(t))) : todas;
  const comLucro = linhas.filter((e) => e.mc && e.lucro_ltm != null), base = comLucro.filter((e) => e.lucro_ltm > 0), foraPl = comLucro.length - base.length;
  const pl = soma(base, "mc") / soma(base, "lucro_ltm");
  const comEbitda = linhas.filter((e) => e.mc && e.divida_liquida != null && e.ebitda_ltm != null);
  const bEv = comEbitda.filter((e) => e.ebitda_ltm > 0), foraEv = comEbitda.length - bEv.length;
  const evEbitda = (soma(bEv, "mc") + soma(bEv, "divida_liquida")) / soma(bEv, "ebitda_ltm");
  const bVp = linhas.filter((e) => e.mc && e.patrimonio > 0);
  const pvp = soma(bVp, "mc") / soma(bVp, "patrimonio"), roe = soma(bVp, "lucro_ltm") / soma(bVp, "patrimonio");
  const bDy = linhas.filter((e) => e.mc && e.dy != null), dy = bDy.reduce((s, e) => s + e.dy * e.mc, 0) / soma(bDy, "mc");
  const bFcf = linhas.filter((e) => e.mc && e.fcf_ltm != null), fcfy = soma(bFcf, "fcf_ltm") / soma(bFcf, "mc");
  const pv = todas.filter((e) => e.tickers.some((t) => PETRO_VALE.has(t)) && e.mc), pesoPV = soma(pv, "mc") / soma(todas.filter((e) => e.mc), "mc");

  const porSetor = {};
  todas.filter((e) => e.mc).forEach((e) => (porSetor[e.setorG] = porSetor[e.setorG] || []).push(e));
  const todosSetores = Object.entries(porSetor).map(([s, ls]) => ({ s, n: ls.length, mc: soma(ls, "mc"), p_l: mediana(ls.map((e) => e.p_l)), ev: mediana(ls.map((e) => e.ev_ebitda)),
    pvp: mediana(ls.map((e) => e.p_vp)), roe: mediana(ls.map((e) => e.roe)), dl: mediana(ls.map((e) => e.dl_ebitda)), dy: mediana(ls.map((e) => e.dy)) })).sort((a, b) => b.mc - a.mc);
  const setores = todosSetores.filter((x) => x.n >= 3), ocultos = todosSetores.length - setores.length;
  app.innerHTML = `${cab}${abas}
    <div class="seletor seletor-editoria" id="sel-pv" style="margin-bottom:10px"><button data-k="com" class="${SEM_PV ? "" : "ativo"}">Todas as empresas</button>
      <button data-k="sem" class="${SEM_PV ? "ativo" : ""}">Sem Petrobras e Vale</button>
      <span class="sub" style="margin-left:8px">Petrobras e Vale somam ${pct(pesoPV)} do valor de mercado das empresas não financeiras.</span></div>
    <div class="grade-cartoes">
      ${cartao("Valor de mercado", reais(soma(linhas.filter((e) => e.mc), "mc")), `${linhas.filter((e) => e.mc).length} empresas não financeiras`)}
      ${cartao("P/L da bolsa", vezes(pl), `Σ market cap ÷ Σ lucro de 12 meses · ${foraPl} empresa(s) com prejuízo fora`)}
      ${cartao("EV/EBITDA", vezes(evEbitda), `(Σ market cap + Σ dívida líquida) ÷ Σ EBITDA · ${foraEv} empresa(s) com EBITDA negativo fora`)}
      ${cartao("P/VP", vezes(pvp), "Σ market cap ÷ Σ patrimônio")}
      ${cartao("ROE agregado", pct(roe), "Σ lucro ÷ Σ patrimônio")}
      ${cartao("Dividend yield", pct(dy, 2), "ponderado pelo market cap")}
      ${cartao("FCF yield", pct(fcfy, 2), "Σ fluxo de caixa livre ÷ Σ market cap")}
    </div>
    <div class="grade">
      <div class="painel largo" data-info="valuation_setores"><h2>Setores · medianas das empresas</h2><div class="rolagem"><table class="tabela" id="tab-setores">
        <tr><th style="text-align:left">Setor</th><th>Empresas</th><th>Market cap</th><th>P/L</th><th>EV/EBITDA</th><th>P/VP</th><th>ROE</th><th>DL/EBITDA</th><th>DY</th></tr>
        ${setores.map((x) => `<tr class="clicavel" data-setor="${esc(x.s)}"><td style="text-align:left;white-space:normal">${esc(x.s)}</td><td>${x.n}</td><td>${reais(x.mc)}</td>
          <td>${vezes(x.p_l)}</td><td>${vezes(x.ev)}</td><td>${vezes(x.pvp)}</td><td>${pct(x.roe)}</td><td>${vezes(x.dl)}</td><td>${pct(x.dy, 2)}</td></tr>`).join("")}
      </table></div><div class="nota">Setor da CVM, com as holdings ("Emp. Adm. Part. – …") somadas ao setor da atividade. ${ocultos} setor(es) com menos de 3 empresas
        ficam fora (as empresas aparecem na tabela). Clique num setor para ver as empresas dele.</div></div>
      <div class="painel largo" data-info="valuation_dispersao"><h2>ROE × P/VP (cada ponto é uma empresa; tamanho = market cap)</h2><div class="grafico alto" id="g-disp"></div>
        <div class="nota">Em geral, quem tem ROE maior negocia a P/VP maior. Muito acima da nuvem: caro para o ROE de hoje (ou o mercado espera melhora); muito abaixo:
          barato (ou com risco que o ROE não mostra). Cores: os 8 maiores setores; os nomes são as 12 maiores empresas. Eixos cortados em P/VP até 8x e ROE de −20% a 60%.</div></div>
    </div>
    <div class="nota secao">Múltiplos com o market cap de hoje e os resultados dos últimos 12 meses (CVM). O prêmio de risco da bolsa (lucro/preço − juro real da NTN-B)
      entra quando houver o histórico do valuation (market cap de cada data), porque um número isolado não tem referência de comparação.</div>`;
  document.getElementById("sel-pv").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    SEM_PV = b.dataset.k === "sem"; limparGraficos(); visaoMercadoEmpresas(todas, cab, abas);
  });
  document.getElementById("tab-setores").addEventListener("click", (ev) => {
    const tr = ev.target.closest("[data-setor]"); if (!tr) return;
    SETOR_TABELA = tr.dataset.setor; location.hash = "#/on/empresas/tabela";
  });
  const cores = [COR.ambar, COR.azul, COR.verde, COR.roxo, COR.ciano, COR.vermelho, "#db61a2", "#e3b341"];
  const grandes = todosSetores.slice(0, 8).map((x) => x.s);
  const maiores = new Set([...todas].filter((e) => e.mc).sort((a, b) => b.mc - a.mc).slice(0, 12).map((e) => e.id));
  const ponto = (e) => ({ value: [e.roe * 100, e.p_vp, e.tickers[0], e.mc, e.setorG], label: { show: maiores.has(e.id), formatter: e.tickers[0], position: "top", color: COR.texto, fontSize: 10 } });
  const ok = todas.filter((e) => e.p_vp != null && e.roe != null && e.p_vp < 8 && e.roe > -0.2 && e.roe < 0.6);
  const g = echarts.init(document.getElementById("g-disp")); graficos.push(g);
  g.setOption({ backgroundColor: "transparent", textStyle: { fontFamily: "JetBrains Mono" }, grid: { left: 60, right: 24, top: 46, bottom: 50 },
    legend: { top: 0, type: "scroll", textStyle: { color: COR.texto, fontSize: 11 }, pageTextStyle: { color: COR.cinza } },
    tooltip: { backgroundColor: "#151c25", borderColor: COR.borda, textStyle: { color: COR.texto },
      formatter: (p) => `<b>${p.value[2]}</b> · ${esc(p.value[4])}<br>ROE ${num(p.value[0], 1)}% · P/VP ${num(p.value[1], 2)}x<br>market cap ${reais(p.value[3])}` },
    xAxis: { type: "value", name: "ROE (%)", nameLocation: "middle", nameGap: 30, axisLabel: { color: COR.cinza }, splitLine: { lineStyle: { color: COR.grade } } },
    yAxis: { type: "value", name: "P/VP", axisLabel: { color: COR.cinza, formatter: (v) => `${v}x` }, splitLine: { lineStyle: { color: COR.grade } } },
    series: [...grandes.map((s, j) => ({ name: s, type: "scatter", data: ok.filter((e) => e.setorG === s).map(ponto),
      symbolSize: (v) => Math.max(5, Math.min(26, Math.sqrt(v[3] / 1e9) * 2.2)), itemStyle: { color: cores[j], opacity: 0.8 } })),
    { name: "Outros setores", type: "scatter", data: ok.filter((e) => !grandes.includes(e.setorG)).map(ponto),
      symbolSize: (v) => Math.max(5, Math.min(26, Math.sqrt(v[3] / 1e9) * 2.2)), itemStyle: { color: COR.cinza, opacity: 0.5 } }] });
}

/* ============ Empresa ============ */
let VISAO = "trimestral";
let FC_SEL = "todos";
let DIV_IFRS16 = false;
let ABA_EMPRESA = "negocio";
let NOTICIAS_CACHE = null;
const ABAS_EMPRESA = [["negocio", "Negócio"], ["management", "Management"], ["comentarios", "Comentários"], ["eventos", "Eventos e notícias"], ["cotacao", "Cotação"], ["resultados", "Resultados"], ["graficos", "Indicadores"], ["dividendos", "Dividendos"], ["ajustes", "Histórico de ajustes"]];
let JANELA_COTACAO = 5;
const INFO_EMPRESA = {
  "Receita líquida": "receita", "Lucro bruto e margem bruta": "lucro_bruto", "EBITDA e margem EBITDA": "ebitda",
  "EBIT e margem EBIT": "ebit", "Lucro líquido e margem líquida": "lucro_liquido", "Resultado financeiro": "resultado_financeiro",
  "Retorno (LTM)": "retorno",
};
const OPCOES_FC = [["todos", "Todos"], ["fco", "FCO"], ["fci", "FCI"], ["fcfin", "FCFi"], ["soma", "Soma"]];

const INDICADORES_LTM = [
  ["Receita líquida", "receita", reais], ["EBITDA", "ebitda", reais], ["EBIT", "ebit", reais], ["Lucro líquido", "lucro_liquido", reais],
  ["FCO", "fco", reais], ["Capex", "capex", reais], ["FCF", "fcf", reais],
  ["Crescimento da receita", "cresc_receita", pct], ["Margem bruta", "m_bruta", pct], ["Margem EBITDA", "m_ebitda", pct],
  ["Margem EBIT", "m_ebit", pct], ["Margem líquida", "m_liquida", pct], ["Margem FCF", "m_fcf", pct],
  ["Alíquota efetiva de IR", "aliquota_efetiva", pct], ["Caixa + aplicações", null, reais],
  ["Dívida bruta (sem IFRS 16)", "divida_bruta", reais], ["Arrendamentos (IFRS 16)", "arrendamentos", reais],
  ["Dívida bruta (com IFRS 16)", "divida_bruta_ifrs16", reais],
  ["Dívida líquida (sem IFRS 16)", "divida_liquida", reais], ["Dívida líquida (com IFRS 16)", "divida_liquida_ifrs16", reais],
  ["Dív. líquida / EBITDA (sem IFRS 16)", "dl_ebitda", vezes], ["Dív. líquida / EBITDA (com IFRS 16)", "dl_ebitda_ifrs16", vezes],
  ["Dív. líquida / PL (sem IFRS 16)", "dl_pl", vezes], ["Dív. líquida / PL (com IFRS 16)", "dl_pl_ifrs16", vezes],
  ["Cobertura de juros (EBIT/desp. fin.)", "cobertura_juros", vezes], ["Liquidez corrente", "liquidez_corrente", vezes],
  ["ROE", "roe", pct], ["ROA", "roa", pct], ["ROIC (IR 34%)", "roic", pct],
  ["Conversão de caixa (FCO/EBITDA)", "conv_caixa", pct], ["Conversão de lucro (FCF/LL)", "conv_lucro", pct],
  ["Capex / receita", "capex_receita", pct], ["Capex / D&A", "capex_da", vezes], ["Dividendos + JCP pagos", "div_pagos", reais], ["Payout", "payout", pct],
];

async function paginaEmpresa(id) {
  ULTIMO_DIV = null;
  const calendario = await dados("dados/calendario_resultados.json").catch(() => null);
  const proxResultado = calendario ? calendario.empresas.find((l) => l.id === id) : null;
  const [emp, mercado, prov, ficha, eventos, negocio, resumo, trajetoria, negocioIA, planoIA, clientesIA, riscosIA, governancaIA, diretoresIA, remuneracaoIA, comentariosIA] = await Promise.all([
    dados(`dados/empresas/${id}.json`), dados("dados/mercado.json").catch(() => ({ empresas: [] })),
    dados(`dados/proventos/${id}.json`).catch(() => null), dados(`dados/fichas/${id}.json`).catch(() => null),
    dados(`dados/eventos/${id}.json`).catch(() => null), dados(`dados/negocio/${id}.json`).catch(() => null),
    dados(`dados/resumos/${id}.json`).catch(() => null), dados(`dados/trajetorias/${id}.json`).catch(() => null),
    dados(`dados/negocio_ia/${id}.json`).catch(() => null), dados(`dados/plano_ia/${id}.json`).catch(() => null),
    dados(`dados/clientes_ia/${id}.json`).catch(() => null),
    dados(`dados/riscos_ia/${id}.json`).catch(() => null),
    dados(`dados/governanca_ia/${id}.json`).catch(() => null),
    dados(`dados/diretores_ia/${id}.json`).catch(() => null), dados(`dados/remuneracao_ia/${id}.json`).catch(() => null),
    dados(`dados/comentarios_ia/${id}.json`).catch(() => null),
  ]);
  // atalho para os dados operacionais do setor da empresa (Empresas > Operacional), se ela estiver ligada a algum
  const op = await dados("dados/operacional.json").catch(() => null);
  const setorOp = ((op && op.setores) || []).find((s) => (s.empresas || []).some((t) => emp.tickers.includes(t) || t === id));
  const m = mercado.empresas.find((x) => x.id === id) || {};
  const ltm = emp.ltm, n = ltm.periodos.length - 1;
  const L = (k) => (n >= 0 ? ltm.series[k][n] : null);
  const mc = m.market_cap, dl = L("divida_liquida"), ev = mc != null && dl != null ? mc + dl : null;
  const ref = m.papel_referencia, cot = ref && m.cotacoes ? m.cotacoes[ref] : null;
  const pos = (v) => (v != null && v > 0 ? v : null);

  app.innerHTML = `
    <div class="cabecalho">
      <div><h1>${esc(emp.tickers.join(" / "))} · ${esc(emp.nome)}</h1>
        <div class="sub">${esc(emp.setor || "")} · CNPJ ${esc(emp.cnpj)}${m.segmento ? ` · ${esc(m.segmento)}` : ""} · último período ${dataBR(emp.trimestral.periodos.slice(-1)[0])}
          ${seloResultado(proxResultado)}</div>
        ${setorOp ? `<div class="sub" style="margin-top:4px">Dados operacionais do setor:
          <a href="#/on/empresas/operacional" onclick="OPER_SETOR='${esc(setorOp.id)}'">${esc(setorOp.nome)} →</a></div>` : ""}</div>
      <a class="botao" href="downloads/${encodeURIComponent(id)}.xlsx" download>Baixar Excel</a>
    </div>
    <div class="grade-cartoes">
      ${cartao(`Preço ${esc(ref || "")}`, cot ? `R$ ${num(cot.preco, 2)}` : "—", cot ? `<span class="${classeSinal(cot.variacao_dia)}">${num(cot.variacao_dia, 2)}%</span> · ${dataBR(cot.data)}` : "")}
      ${cartao("Market cap", reais(mc), "ações ON/PN B3 × preço")}
      ${cartao("EV", reais(ev), "market cap + dív. líquida")}
      ${cartao("P/L", vezes(mc && pos(L("lucro_liquido")) ? mc / L("lucro_liquido") : null), "LTM")}
      ${cartao("P/VP", vezes(mc && pos(L("pl")) ? mc / L("pl") : null), "")}
      ${cartao("EV/EBITDA", vezes(ev && pos(L("ebitda")) ? ev / L("ebitda") : null), "LTM")}
      ${cartao("FCF yield", pct(mc && L("fcf") != null ? L("fcf") / mc : null), "FCF LTM ÷ market cap")}
      ${cartao("DY 12m", pct(m.dy_12m, 2), "proventos B3 (data-com 12m) ÷ preço atual")}
      ${cartao("ROE / ROIC", `${pct(L("roe"))} / ${pct(L("roic"))}`, "LTM")}
    </div>
    <div class="abas" id="abas-empresa">${ABAS_EMPRESA.map(([k, r]) => `<button data-k="${k}" class="${k === ABA_EMPRESA ? "ativo" : ""}">${r}</button>`).join("")}</div>
    <div id="aba-empresa"></div>`;

  const nt = emp.notas || {};
  const ABAS = {
    graficos: () => {
      document.getElementById("aba-empresa").innerHTML = `
        <div class="seletor seletor-editoria" id="sub-ind" style="margin:0 0 12px">${SUBSECOES_IND.map(([k, r]) => `<button data-k="${k}" class="${k === SUB_IND ? "ativo" : ""}">${r}</button>`).join("")}</div>
        <div class="grade" id="graficos-empresa"></div>
        <div class="secao painel nota" id="notas">
          <b>Notas.</b> Valores em reais, da CVM (consolidado; individual quando não há consolidado). Semestres e anos só aparecem fechados.
          A visão anual usa o número oficial da DFP. Múltiplos e retornos usam sempre o LTM da mesma data.
          D&amp;A, capex e dividendos pagos não são contas padronizadas da CVM e foram somados pela descrição:<br>
          D&amp;A: ${esc((nt.da || []).join("; ") || "nenhuma linha encontrada (EBITDA = EBIT)")}<br>
          Capex: ${esc((nt.capex || []).join("; ") || "nenhuma linha encontrada")}<br>
          Dividendos pagos: ${esc((nt.dividendos || []).join("; ") || "nenhuma linha encontrada")}<br>
          Dívida bruta sem IFRS 16 = empréstimos, financiamentos e debêntures (CP + LP); com IFRS 16 = soma também os passivos de arrendamento, identificados pela descrição no balanço.</div>`;
      document.getElementById("sub-ind").addEventListener("click", (ev) => {
        const b = ev.target.closest("button"); if (!b) return;
        SUB_IND = b.dataset.k;
        document.querySelectorAll("#sub-ind button").forEach((x) => x.classList.toggle("ativo", x === b));
        limparGraficos();
        desenharGraficosEmpresa(emp);
      });
      desenharGraficosEmpresa(emp);
    },
    resultados: () => {
      // Espaço do painel de indicadores (em montagem) em cima; DRE e balanço resumidos com análise vertical embaixo
      document.getElementById("aba-empresa").innerHTML = `<div class="grade grade-empilhada">
        <div class="painel" id="painel-indicadores"><h2>Painel de indicadores</h2>
          <p class="sub">Espaço reservado para o painel de indicadores (em montagem).</p>
          <details><summary class="sub" style="cursor:pointer">Tabela de indicadores atual (anos fechados e LTM)</summary><div class="rolagem" id="tab-ind"></div></details></div>
        <div class="painel" data-info="dre_resumida"><h2>DRE · R$ milhões e análise vertical (% da receita)</h2><div class="rolagem" id="tab-dre"></div></div>
        <div class="painel" data-info="balanco_resumido"><h2>Balanço patrimonial · R$ milhões e análise vertical (% do ativo total)</h2><div class="rolagem" id="tab-bp"></div></div></div>`;
      desenharIndicadores(emp);
      desenharDreBalanco(emp);
    },
    cotacao: () => {
      document.getElementById("aba-empresa").innerHTML = `<div id="cotacao-empresa"></div>`;
      desenharCotacao(prov, m);
    },
    dividendos: () => {
      document.getElementById("aba-empresa").innerHTML = `<div class="grade" id="dividendos"></div>`;
      desenharDividendos(emp, prov, m);
    },
    ajustes: async () => {
      document.getElementById("aba-empresa").innerHTML = `<div class="grade grade-empilhada" id="ajustes-empresa"><p class="sub">Carregando…</p></div>`;
      const val = await dados("dados/validacao.json").catch(() => null);
      desenharAjustes(emp, val);
    },
    comentarios: () => {
      // comentários da administração por período (trimestres pelas apresentações de resultados; anos pelo Formulário de Referência)
      document.getElementById("aba-empresa").innerHTML = `<div id="blocos-com"></div>`;
      if (comentariosIA) desenharPorPeriodo(comentariosIA, "blocos-com");
      else document.getElementById("blocos-com").innerHTML = `<div class="painel"><p class="sub">Ainda não há comentários da administração
        resumidos para esta empresa (a Tupy é o modelo).</p></div>`;
    },
    management: () => {
      document.getElementById("aba-empresa").innerHTML = `
        <div class="seletor seletor-editoria" id="sub-mgt" style="margin:0 0 12px">${SUBSECOES_MGT.map(([k, r]) => `<button data-k="${k}" class="${k === SUB_MGT ? "ativo" : ""}">${r}</button>`).join("")}</div>
        <div class="grade grade-empilhada" id="blocos-mgt"></div>`;
      const desenhar = () => {
        const dadosSub = { governanca: governancaIA, diretores: diretoresIA, remuneracao: remuneracaoIA }[SUB_MGT];
        if (dadosSub && dadosSub.blocos.some((b) => / › /.test(b.titulo))) desenharPorPeriodo(dadosSub, "blocos-mgt");
        else if (dadosSub) desenharNegocioIA(dadosSub, "blocos-mgt");
        else document.getElementById("blocos-mgt").innerHTML = `<div class="painel"><p class="sub">Ainda não há resumo desta parte para esta empresa
          (a Tupy é o modelo). Acionistas e administradores estão na ficha, em Negócio › Sobre a empresa.</p></div>`;
      };
      document.getElementById("sub-mgt").addEventListener("click", (ev) => {
        const b = ev.target.closest("button"); if (!b) return;
        SUB_MGT = b.dataset.k;
        document.querySelectorAll("#sub-mgt button").forEach((x) => x.classList.toggle("ativo", x === b));
        desenhar();
      });
      desenhar();
    },
    negocio: () => {
      document.getElementById("aba-empresa").innerHTML = `
        <div class="seletor seletor-editoria" id="sub-neg" style="margin:0 0 12px">${SUBSECOES_NEG.map(([k, r]) => `<button data-k="${k}" class="${k === SUB_NEG ? "ativo" : ""}">${r}</button>`).join("")}</div>
        <div id="conteudo-neg"></div>`;
      const desenhar = () => {
        const alvo = document.getElementById("conteudo-neg");
        if (SUB_NEG === "sobre") {
          alvo.innerHTML = `<div id="resumo-aprofundado"></div>
            <div class="grade grade-empilhada"><div class="painel" id="ficha"></div><div id="trajetoria"></div><div id="secoes-fre"></div></div>`;
          desenharFicha(ficha);
          desenharResumoAprofundado(resumo);
          desenharTrajetoria(trajetoria);
        } else if (SUB_NEG === "negocio" && negocioIA) {
          alvo.innerHTML = `<div class="grade grade-empilhada" id="negocio-ia"></div>
            <div class="grade grade-empilhada" id="secoes-fre" style="margin-top:14px"></div>`;
          desenharNegocioIA(negocioIA);
        } else if ({ plano: planoIA, clientes: clientesIA, riscos: riscosIA }[SUB_NEG]) {
          alvo.innerHTML = `<div class="grade grade-empilhada" id="blocos-ia"></div>
            <div class="grade grade-empilhada" id="secoes-fre" style="margin-top:14px"></div>`;
          desenharNegocioIA({ plano: planoIA, clientes: clientesIA, riscos: riscosIA }[SUB_NEG], "blocos-ia");
        } else alvo.innerHTML = `<div class="grade grade-empilhada" id="secoes-fre"></div>`;
        // com o resumo por IA, os textos originais do formulário não aparecem (o formulário completo abre pelo link da ficha)
        const comResumo = (SUB_NEG === "sobre" && trajetoria && trajetoria.eventos.length) || (SUB_NEG === "negocio" && negocioIA) || (SUB_NEG === "plano" && planoIA) || (SUB_NEG === "clientes" && clientesIA) || (SUB_NEG === "riscos" && riscosIA);
        if (!comResumo) desenharSecoesFRE(negocio, SECOES_NEG[SUB_NEG], document.getElementById("secoes-fre"), false);
      };
      document.getElementById("sub-neg").addEventListener("click", (ev) => {
        const b = ev.target.closest("button"); if (!b) return;
        SUB_NEG = b.dataset.k;
        document.querySelectorAll("#sub-neg button").forEach((x) => x.classList.toggle("ativo", x === b));
        desenhar();
      });
      desenhar();
    },
    eventos: () => {
      const doEmp = ((NOTICIAS_CACHE && NOTICIAS_CACHE.itens) || []).filter((n) => (n.empresas || []).includes(id));
      const diasHist = (NOTICIAS_CACHE && NOTICIAS_CACHE.dias) || 7;
      document.getElementById("aba-empresa").innerHTML = `<div class="grade grade-empilhada">
        <div class="painel"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">Eventos (CVM)</h2>
          <div class="seletor" id="sel-ev">${OPCOES_EVENTOS.map(([k, r]) => `<button data-k="${k}" class="${k === "todos" ? "ativo" : ""}">${r}</button>`).join("")}</div></div>
          <div class="rolagem rolagem-y" id="lista-eventos"></div>
          <div class="nota">Fatos relevantes, comunicados ao mercado e avisos aos acionistas dos últimos 3 anos, com link para o documento oficial na CVM.</div></div>
        <div class="painel"><h2>Notícias que citam a empresa</h2>${listaNoticias(doEmp, 300)}
          <div class="nota">Manchetes que citam o ticker ou o nome de pregão, da mais recente para a mais antiga, nas mesmas fontes da seção
            Notícias e agenda (jornais, sites de mercado e fontes oficiais), guardadas por até ${diasHist} dias. Só a manchete, com link para a matéria.</div></div></div>`;
      desenharEventos(eventos, "todos");
      document.getElementById("sel-ev").addEventListener("click", (ev) => {
        const b = ev.target.closest("button"); if (!b) return;
        document.querySelectorAll("#sel-ev button").forEach((x) => x.classList.toggle("ativo", x === b));
        desenharEventos(eventos, b.dataset.k);
      });
    },
  };
  const mostrar = (k) => {
    limparGraficos();
    ABA_EMPRESA = ABAS[k] ? k : ABAS_EMPRESA[0][0];
    document.querySelectorAll("#abas-empresa button").forEach((x) => x.classList.toggle("ativo", x.dataset.k === ABA_EMPRESA));
    ABAS[ABA_EMPRESA]();
  };
  document.getElementById("abas-empresa").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (b) mostrar(b.dataset.k);
  });
  NOTICIAS_CACHE = await dados("dados/noticias_empresas.json").catch(() => dados("dados/noticias.json").catch(() => null));
  mostrar(ABA_EMPRESA);
}

const OPCOES_EVENTOS = [["todos", "Todos"], ["fato", "Fatos relevantes"], ["comunicado", "Comunicados"], ["aviso", "Avisos"]];
const NOME_CATEGORIA = { fato: "Fato relevante", comunicado: "Comunicado", aviso: "Aviso aos acionistas" };

function desenharEventos(eventos, filtro) {
  const lista = ((eventos && eventos.eventos) || []).filter((e) => filtro === "todos" || e.categoria === filtro);
  document.getElementById("lista-eventos").innerHTML = lista.length ? `<table class="tabela">
    <tr><th>Data</th><th style="text-align:left">Tipo</th><th style="text-align:left">Assunto</th></tr>
    ${lista.slice(0, 150).map((e) => `<tr><td>${dataBR(e.data)}</td><td style="text-align:left" class="${e.categoria === "fato" ? "" : "sub"}">${NOME_CATEGORIA[e.categoria]}</td>
      <td style="white-space:normal;text-align:left">${e.link ? `<a href="${esc(e.link)}" target="_blank" rel="noopener">${esc(e.assunto)}</a>` : esc(e.assunto)}</td></tr>`).join("")}</table>`
    : `<p class="sub">Nenhum documento desse tipo nos últimos 3 anos.</p>`;
}

// O link do FRE nos dados abertos da CVM baixa o pacote técnico (ZIP com XML); para ler, abre a página do formulário no RAD
const DICA_PDF_FRE = "Abre o formulário no site da CVM: clique em \"Salvar em PDF\", no canto superior direito. A CVM pede para resolver um captcha antes de gerar o arquivo.";
function linkLeituraFRE(link) {
  const m = /NumeroSequencialDocumento=(\d+)/.exec(link || "");
  return m ? `https://www.rad.cvm.gov.br/ENET/frmGerenciaPaginaFRE.aspx?NumeroSequencialDocumento=${m[1]}&CodigoTipoInstituicao=2` : link;
}

// Aba Negócio da empresa: subseções com os trechos do Formulário de Referência de cada assunto
const SUBSECOES_NEG = [["sobre", "Sobre a empresa"], ["negocio", "Negócio"], ["plano", "Plano de negócios"],
  ["clientes", "Principais clientes"], ["riscos", "Riscos e regulação"]];
const SECOES_NEG = {
  sobre: ["Histórico"],
  negocio: ["Atividades da empresa e controladas", "Segmentos operacionais", "Produção, comercialização e mercados"],
  plano: ["Plano de negócios"],
  clientes: ["Principais clientes"],
  riscos: ["Cinco principais fatores de risco"],
};
let SUB_NEG = "sobre";
// Aba Management: governança, pessoas, remuneração e comentários da administração (resumos por IA do Formulário de Referência)
const SUBSECOES_MGT = [["governanca", "Governança"], ["diretores", "Diretores e conselheiros"], ["remuneracao", "Remuneração"]];
let SUB_MGT = "governanca";
let PER_MGT = null;  // período escolhido em Comentários da administração (ex.: "3T26" ou "2025")

function desenharResumoAprofundado(resumo) {
  document.getElementById("resumo-aprofundado").innerHTML = resumo && resumo.html ? `<div class="painel secao resumo" style="margin-bottom:14px">
      <h2>${esc(resumo.titulo || "Resumo aprofundado")}</h2>
      ${resumo.html}
      <div class="nota">Resumo aprofundado${resumo.atualizado ? ` · atualizado em ${dataBR(resumo.atualizado)}` : ""} · elaborado a partir do Formulário de Referência e de documentos da empresa.</div>
    </div>` : "";
}

// Um painel por seção do formulário, na ordem pedida; texto da empresa sem edição
function desenharSecoesFRE(neg, titulos, alvo, recolhido) {
  const secoes = ((neg && neg.secoes) || []).filter((s) => titulos.includes(s.titulo))
    .sort((a, b) => titulos.indexOf(a.titulo) - titulos.indexOf(b.titulo));
  if (!secoes.length) {
    alvo.innerHTML = `<div class="painel"><h2>${esc(titulos.join(" · "))}</h2><p class="sub">Trecho do Formulário de Referência indisponível para esta empresa.</p></div>`;
    return;
  }
  const paragrafos = (t) => t.split(/\n\n+/).map((p) => `<p style="margin:0 0 8px;line-height:1.65">${esc(p)}</p>`).join("");
  const corpo = (s) => `${paragrafos(s.texto)}${s.cortado ? `<p class="sub">… trecho. <a href="${esc(linkLeituraFRE(neg.link))}" target="_blank" rel="noopener">Leia a seção completa no formulário</a>.</p>` : ""}
      <div class="nota">Texto da própria empresa, extraído do ${esc(neg.fonte)} entregue à CVM, sem edição.</div>`;
  alvo.innerHTML = secoes.map((s) => recolhido
    ? `<div class="painel"><details><summary class="sub" style="cursor:pointer">${esc(s.titulo)} — texto original do formulário</summary>
        <div style="margin-top:8px">${corpo(s)}</div></details></div>`
    : `<div class="painel"><h2>${esc(s.titulo)}</h2>${corpo(s)}</div>`).join("");
}

// Subseção Negócio com resumo escrito com IA (conteudo/negocio/{TICKER}.md): blocos fixos, tabelas e mapa das unidades
function desenharNegocioIA(n, alvoId = "negocio-ia") {
  const area = document.getElementById(alvoId);
  const receita = n.blocos.find((b) => b.tipo === "paises");
  const nota = `<div class="nota">Resumo elaborado com IA a partir do ${esc(n.fonte || "Formulário de Referência")}${n.atualizado ? `, em ${dataBR(n.atualizado)}` : ""};
    números como informados pela empresa. O formulário completo abre pelo link "Formulário de Referência", em Negócio › Sobre a empresa.</div>`;
  const cvs = (n.blocos.find((b) => b.tipo === "curriculos") || {}).pessoas || [];
  const semTagP = (c) => String(c).replace(/<[^>]+>/g, "").trim();
  area.innerHTML = n.blocos.map((b, i) => {
    if (b.tipo === "curriculos") return "";  // abre em janela ao clicar no nome
    let corpo = b.html || "";
    if (b.tipo === "unidades") {
      corpo = `<table class="tabela"><tr><th style="text-align:left">Unidade</th><th style="text-align:left">O que vende</th><th style="text-align:left">Para quem / canal</th></tr>
        ${b.linhas.map((l) => `<tr>${l.map((c, j) => `<td style="text-align:left;white-space:normal;vertical-align:top${j === 0 ? ";color:var(--ambar)" : ""}">${c}</td>`).join("")}</tr>`).join("")}</table>` + corpo;
    } else if (b.tipo === "segmentos") corpo = tabelaSegmentos(b) + corpo;
    else if (b.tipo === "paises") corpo = tabelaPaises(b) + corpo;
    else if (b.tipo === "tabela") {
      // coluna numérica (números, %, x, datas, traço) alinha à direita; texto à esquerda
      const semTag = (c) => c.replace(/<[^>]+>/g, "").trim();
      const numerica = b.colunas.map((_, j) => j > 0 && b.linhas.every((l) => /^[-—+()\d.,%x\s/R$]*$/.test(semTag(l[j] || "").replace(/p\.p\./g, ""))));
      const alinha = (j) => (numerica[j] ? "right" : "left");
      corpo = `<div class="rolagem"><table class="tabela"><tr>${b.colunas.map((c, j) => `<th style="text-align:${alinha(j)};white-space:normal;vertical-align:bottom">${c}</th>`).join("")}</tr>
        ${b.linhas.map((l) => `<tr>${l.map((c, j) => `<td style="vertical-align:top;text-align:${alinha(j)};${j === 0 ? "white-space:nowrap;color:var(--ambar)" : "white-space:normal"}${j > 0 && semTag(c).length > 30 ? ";min-width:240px" : ""}">${c}</td>`).join("")}</tr>`).join("")}</table></div>` + corpo;
    }
    else if (b.tipo === "pessoas") {
      // lista enxuta: o nome abre o currículo completo numa janela (bloco "Currículos")
      const temCv = (nome) => cvs.some((c) => c.nome === semTagP(nome));
      corpo = `<div class="rolagem"><table class="tabela"><tr>${b.campos.map((c) => `<th style="text-align:left">${esc(c)}</th>`).join("")}</tr>
        ${b.linhas.map((l) => `<tr><td style="text-align:left;white-space:nowrap">${temCv(l[0])
          ? `<a href="javascript:void 0" class="abre-cv" data-nome="${esc(semTagP(l[0]))}" style="color:var(--ambar)">${l[0]}</a>` : l[0]}</td>
          ${l.slice(1).map((c) => `<td style="text-align:left;white-space:normal">${c}</td>`).join("")}</tr>`).join("")}</table></div>` + corpo;
    }
    else if (b.tipo === "mapa") corpo = `<div class="cabecalho" style="margin:-4px 0 8px;gap:8px"><span class="sub" id="mapa-onde">Países com operação em laranja: clique num país para ver as unidades.</span>
        <div class="seletor"><button id="mapa-voltar" style="display:none">← Mundo</button>${receita ? `<button data-m="unidades" class="ativo">Unidades</button><button data-m="receita">Receita por país</button>` : ""}</div></div>
      <div style="display:flex;flex-wrap:wrap;gap:12px">
        <div id="mapa-unidades" style="flex:2 1 420px;height:420px;min-width:0"></div>
        <div style="flex:1 1 260px;min-width:0"><div id="lista-unidades"></div><div id="detalhe-unidade" style="margin-top:10px"></div></div>
      </div>
      <div class="sub" style="margin-top:6px">${Object.entries(TIPOS_UNIDADE).filter(([k]) => b.pontos.some((p) => p.tipo === k))
        .map(([k, [nome]]) => `${simboloUnidade(k)} ${nome}`).join(" &nbsp; ")} &nbsp; ${simboloUnidade("fundicao", true)} em construção</div>
      <div class="nota">Posição de cada unidade pela cidade informada no formulário. Mapa: Natural Earth (domínio público).</div>`;
    if (b.tipo === "paises") return "";  // receita por país aparece só no mapa (botão "Receita por país")
    return `<div class="painel"><h2>${esc(b.titulo)}</h2><div class="resumo">${corpo}</div>${i === 0 ? nota : ""}</div>`;
  }).join("");
  const mapa = n.blocos.find((b) => b.tipo === "mapa");
  if (mapa) desenharMapaUnidades(mapa.pontos, receita);
  const blocoCv = n.blocos.find((b) => b.tipo === "curriculos");
  area.querySelectorAll(".abre-cv").forEach((a) => a.addEventListener("click", () => {
    const linhaLista = n.blocos.filter((b) => b.tipo === "pessoas").flatMap((b) => b.linhas).find((l) => semTagP(l[0]) === a.dataset.nome);
    abrirCurriculo(cvs.find((c) => c.nome === a.dataset.nome), linhaLista, blocoCv && blocoCv.html);
  }));
}

// Blocos por período ("3T26 › Resumo", "2025 › Números"...): seletores Trimestre/Ano e período no canto superior direito
function desenharPorPeriodo(n, alvoId) {
  const area = document.getElementById(alvoId);
  const periodos = [...new Set(n.blocos.map((b) => b.titulo.split(" › ")[0]))];
  const tipo = (p) => (/^\dT\d\d$/.test(p) ? "tri" : "ano");
  if (!periodos.includes(PER_MGT)) PER_MGT = periodos[0];
  const desenhar = () => {
    const t = tipo(PER_MGT);
    const opcoes = periodos.filter((p) => tipo(p) === t);
    area.innerHTML = `<div style="display:flex;justify-content:flex-start;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 10px">
        <div class="seletor" id="per-tipo">${[["ano", "Anual"], ["tri", "Trimestral"]].map(([k, r]) =>
          `<button data-t="${k}" class="${k === t ? "ativo" : ""}" ${periodos.some((p) => tipo(p) === k) ? "" : "disabled"}>${r}</button>`).join("")}</div>
        <select class="filtro" id="per-sel" aria-label="Período" style="max-width:140px">${opcoes.map((p) =>
          `<option value="${esc(p)}" ${p === PER_MGT ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>
      </div><div class="grade grade-empilhada" id="blocos-periodo"></div>`;
    desenharNegocioIA({ ...n, blocos: n.blocos.filter((b) => b.titulo.split(" › ")[0] === PER_MGT)
      .map((b) => ({ ...b, titulo: b.titulo.split(" › ").slice(1).join(" › ") })) }, "blocos-periodo");
    area.querySelector("#per-tipo").addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b || b.disabled) return;
      PER_MGT = periodos.find((p) => tipo(p) === b.dataset.t); desenhar();
    });
    area.querySelector("#per-sel").addEventListener("change", (ev) => { PER_MGT = ev.target.value; desenhar(); });
  };
  desenhar();
}

// Janela do currículo (70% da tela, fundo desfocado): formação e trajetória em ordem cronológica
function abrirCurriculo(cv, linha, notaHtml) {
  if (!cv) return;
  document.getElementById("janela-cv")?.remove();
  const fundo = document.createElement("div");
  fundo.id = "janela-cv";
  fundo.style.cssText = "position:fixed;inset:0;z-index:1000;background:rgba(5,8,12,.55);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center";
  fundo.innerHTML = `<div class="painel" role="dialog" aria-modal="true" aria-label="Currículo de ${esc(cv.nome)}"
      style="width:70vw;max-width:1100px;max-height:85vh;overflow:auto;margin:0;position:relative">
    <button type="button" id="fecha-cv" aria-label="Fechar" style="position:absolute;top:8px;right:10px">✕</button>
    <h2 style="margin-right:40px">${esc(cv.nome)}</h2>
    ${linha ? `<div class="sub" style="margin:-4px 0 12px">${linha[1] || ""}${linha[2] ? ` · desde ${linha[2]}` : ""}</div>` : ""}
    <div class="resumo">
      <h3 style="color:var(--ambar);margin:6px 0">Formação</h3><p>${cv.formacao || "Não informada no formulário."}</p>
      <h3 style="color:var(--ambar);margin:14px 0 6px">Trajetória</h3>
      <div class="rolagem"><table class="tabela"><tr><th style="text-align:left">Período</th><th style="text-align:left">Empresa</th><th style="text-align:left">Cargo e principais feitos</th></tr>
        ${cv.itens.map((l) => `<tr><td style="text-align:left;white-space:nowrap;vertical-align:top;color:var(--ambar)">${l[0]}</td>
          <td style="text-align:left;white-space:normal;vertical-align:top;font-weight:bold;width:28%">${l[1] || ""}</td>
          <td style="text-align:left;white-space:normal;vertical-align:top">${l[2] || ""}</td></tr>`).join("")}</table></div>
      ${cv.destaques ? `<p style="margin-top:10px"><b>Destaques informados:</b> ${cv.destaques}</p>` : ""}
    </div>
    <div class="nota">${notaHtml ? notaHtml.replace(/<\/?p>/g, "") : ""} Fonte: Formulário de Referência (itens 7.3 e 7.4).</div>
  </div>`;
  const fechar = () => { fundo.remove(); document.removeEventListener("keydown", tecla); };
  const tecla = (ev) => { if (ev.key === "Escape") fechar(); };
  fundo.addEventListener("click", (ev) => { if (ev.target === fundo) fechar(); });
  document.addEventListener("keydown", tecla);
  document.body.appendChild(fundo);
  fundo.querySelector("#fecha-cv").addEventListener("click", fechar);
  fundo.querySelector("#fecha-cv").focus();
}

// Receita pelo país do cliente (item 1.7 do formulário): regiões em negrito; % e variação são cálculos do site
function tabelaPaises(b) {
  const [a1, a0] = b.anos.length ? b.anos : ["ano", "ano anterior"];
  const total = b.linhas.find((l) => l.codigo === "total");
  const [t1, t0] = total ? total.valores : [0, 0];
  const mi = (v) => num(v / 1000, 0);
  return `<div class="rolagem"><table class="tabela">
    <tr><th style="text-align:left">R$ milhões</th><th>${esc(a1)}</th><th title="cálculo: receita do país ÷ receita total">%</th><th>${esc(a0)}</th><th>%</th>
      <th title="cálculo: ${esc(a1)} ÷ ${esc(a0)} − 1">Variação</th></tr>
    ${b.linhas.map((l) => { const [v1, v0] = l.valores, forte = l.codigo === "região" || l.codigo === "total";
      const varia = v0 ? (100 * v1) / v0 - 100 : null;
      return `<tr style="${forte ? "font-weight:700;" : ""}${l.codigo === "região" ? "color:var(--ambar)" : ""}"><td style="text-align:left;${forte ? "" : "padding-left:16px"}">${esc(l.nome)}</td>
        <td>${mi(v1)}</td><td>${t1 ? num((100 * v1) / t1, 1) + "%" : "—"}</td><td>${mi(v0)}</td><td>${t0 ? num((100 * v0) / t0, 1) + "%" : "—"}</td>
        <td><span class="${varia < 0 ? "neg" : "pos"}">${varia == null ? "—" : (varia > 0 ? "+" : "") + num(varia, 1) + "%"}</span></td></tr>`; }).join("")}</table></div>
    <div class="sub" style="margin:4px 0 8px">% e variação são cálculos do site. No mapa de "Onde produz", o botão "Receita por país" mostra esses números por país.</div>`;
}

function tabelaSegmentos(b) {
  const [a1, a0] = b.anos.length ? b.anos : ["ano", "ano anterior"];
  const total = b.linhas.find((l) => /^total/i.test(l.segmento));
  const recTotal = total ? total.valores[0] : b.linhas.reduce((s, l) => s + l.valores[0], 0);
  const mi = (v) => `<span class="${v < 0 ? "neg" : ""}">${num(v / 1000, 0)}</span>`;
  const mg = (r, v) => (r ? `<span class="${v < 0 ? "neg" : ""}">${num((100 * v) / r, 1)}%</span>` : "—");
  return `<div class="rolagem"><table class="tabela">
    <tr><th style="text-align:left">R$ milhões</th><th>Receita ${esc(a1)}</th><th title="cálculo: receita do segmento ÷ receita total">% da receita</th>
      <th>Resultado ${esc(a1)}</th><th title="cálculo: resultado antes do resultado financeiro ÷ receita">Margem ${esc(a1)}</th>
      <th>Receita ${esc(a0)}</th><th>Resultado ${esc(a0)}</th><th title="cálculo: resultado antes do resultado financeiro ÷ receita">Margem ${esc(a0)}</th></tr>
    ${b.linhas.map((l) => { const [r1, r0, e1, e0] = l.valores, t = l === total;
      return `<tr${t ? ' style="font-weight:700"' : ""}><td style="text-align:left;white-space:normal">${esc(l.segmento)}</td><td>${mi(r1)}</td><td>${num((100 * r1) / recTotal, 1)}%</td>
        <td>${mi(e1)}</td><td>${mg(r1, e1)}</td><td>${mi(r0)}</td><td>${mi(e0)}</td><td>${mg(r0, e0)}</td></tr>`; }).join("")}</table></div>
    <div class="sub" style="margin:4px 0 8px">Resultado = resultado antes do resultado financeiro e dos impostos, como na tabela de segmentos do formulário (item 1.3).
      % da receita e margem são cálculos do site (passe o mouse no título da coluna).</div>`;
}

const TIPOS_UNIDADE = {
  fundicao: ["Fundição", "circle"], motores: ["Motores, montagem e equipamentos", "rect"], distribuicao: ["Centro de distribuição", "diamond"],
  bioplanta: ["Bioplanta", "triangle"], comercial: ["Escritório comercial", "pin"],
  shopping: ["Shopping center", "circle"], outlet: ["Outlet", "diamond"], escritorios: ["Torre de escritórios", "rect"],
  residencial: ["Projeto residencial", "triangle"],
};
// Mesmo símbolo do mapa, em SVG, para a legenda e a lista
function simboloUnidade(tipo, vazio) {
  const f = vazio ? "none" : "var(--ambar)", e = 'stroke="var(--ambar)" stroke-width="1.6"';
  const forma = {
    circle: `<circle cx="6" cy="6" r="4.6" fill="${f}" ${e}/>`, rect: `<rect x="1.6" y="1.6" width="8.8" height="8.8" fill="${f}" ${e}/>`,
    diamond: `<polygon points="6,0.8 11.2,6 6,11.2 0.8,6" fill="${f}" ${e}/>`, triangle: `<polygon points="6,1 11.2,10.8 0.8,10.8" fill="${f}" ${e}/>`,
    pin: `<path d="M6 11.4 C3 7.6 1.6 6 1.6 4.4 A4.4 4.4 0 0 1 10.4 4.4 C10.4 6 9 7.6 6 11.4 Z" fill="${f}" ${e}/>`,
  }[(TIPOS_UNIDADE[tipo] || TIPOS_UNIDADE.fundicao)[1]];
  return `<svg width="12" height="12" viewBox="0 0 12 12" style="vertical-align:-1px">${forma}</svg>`;
}

let GEO_PAISES = null;
async function desenharMapaUnidades(pontos, receita) {
  const caixa = document.getElementById("mapa-unidades");
  if (!caixa) return;
  if (!window.echarts) { caixa.innerHTML = `<p class="sub">Mapa indisponível.</p>`; return; }
  try {
    if (!GEO_PAISES) { GEO_PAISES = await fetch("assets/paises.geojson").then((r) => r.json()); echarts.registerMap("mundo", GEO_PAISES); }
  } catch (e) { caixa.innerHTML = `<p class="sub">Mapa indisponível.</p>`; return; }
  if (!document.body.contains(caixa)) return;
  const css = getComputedStyle(document.documentElement), cor = (v) => css.getPropertyValue(v).trim();
  const ambar = cor("--ambar"), fundoPais = "#1a212b", bordaPais = "#2c3644";
  const nomePais = (iso) => ((GEO_PAISES.features.find((f) => f.properties.name === iso) || { properties: { nome: iso } }).properties.nome);
  const paises = [...new Set(pontos.map((p) => p.pais))];
  const lista = document.getElementById("lista-unidades"), detalhe = document.getElementById("detalhe-unidade");
  const onde = document.getElementById("mapa-onde"), voltar = document.getElementById("mapa-voltar");
  const g = echarts.init(caixa);
  graficos.push(g);
  const dica = { backgroundColor: cor("--painel-2"), borderColor: cor("--borda"), textStyle: { color: cor("--texto"), fontFamily: "JetBrains Mono, monospace", fontSize: 12 } };
  const mostrar = (p) => {
    detalhe.innerHTML = `<div class="painel" style="background:var(--painel-2);margin:0">
      <div style="color:var(--ambar);font-weight:700">${simboloUnidade(p.tipo, p.situacao !== "operando")} ${esc(p.cidade)} · ${esc(nomePais(p.pais))}</div>
      <div class="sub" style="margin:2px 0 6px">${esc((TIPOS_UNIDADE[p.tipo] || [p.tipo])[0])} · ${esc(p.situacao)}</div>
      <div style="line-height:1.6">${p.html}</div></div>`;
    lista.querySelectorAll("button").forEach((b) => b.classList.toggle("ativo", b.dataset.c === p.cidade));
  };
  const mundo = () => {
    voltar.style.display = "none";
    onde.textContent = "Países com operação em laranja: clique num país para ver as unidades.";
    detalhe.innerHTML = "";
    g.off("click");
    g.setOption({
      tooltip: { ...dica, formatter: (q) => `${esc(nomePais(q.name))}${paises.includes(q.name) ? ` · ${pontos.filter((p) => p.pais === q.name).length} unidade(s)` : ""}` },
      geo: { map: "mundo", roam: true, zoom: 1.15, center: [-20, 10], tooltip: { show: true }, label: { show: false },
        itemStyle: { areaColor: fundoPais, borderColor: bordaPais }, emphasis: { label: { show: false }, itemStyle: { areaColor: "#232c38" } },
        select: { disabled: true },
        regions: paises.map((iso) => ({ name: iso, itemStyle: { areaColor: ambar, borderColor: ambar }, emphasis: { itemStyle: { areaColor: "#ffd46b" } } })) },
      series: [],
    }, true);
    lista.innerHTML = `<div class="sub" style="margin-bottom:6px">Países com operação</div><div class="seletor" style="flex-wrap:wrap">${paises.map((iso) =>
      `<button data-p="${esc(iso)}">${esc(nomePais(iso))} · ${pontos.filter((p) => p.pais === iso).length}</button>`).join("")}</div>`;
    lista.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => pais(b.dataset.p)));
    g.on("click", (q) => { if (q.componentType === "geo" && paises.includes(q.name)) pais(q.name); });
  };
  const pais = (iso) => {
    const doPais = pontos.filter((p) => p.pais === iso);
    if (!echarts.getMap("pais-" + iso)) {
      echarts.registerMap("pais-" + iso, { type: "FeatureCollection", features: GEO_PAISES.features.filter((f) => f.properties.name === iso) });
    }
    voltar.style.display = "";
    onde.textContent = `${nomePais(iso)}: clique numa unidade para ver o que ela faz.`;
    detalhe.innerHTML = "";
    g.off("click");
    g.setOption({
      tooltip: { ...dica, formatter: (q) => (q.componentType === "series" ? `${esc(q.name)}<br>${esc((TIPOS_UNIDADE[doPais[q.dataIndex].tipo] || [""])[0])}` : "") },
      geo: { map: "pais-" + iso, roam: true, layoutCenter: ["50%", "50%"], layoutSize: "92%", tooltip: { show: false },
        itemStyle: { areaColor: "#151c25", borderColor: ambar, borderWidth: 1.2 }, emphasis: { disabled: true }, select: { disabled: true } },
      series: [{ type: "scatter", coordinateSystem: "geo", symbolSize: 13, labelLayout: { hideOverlap: true },
        label: { show: true, position: "right", formatter: "{b}", color: cor("--texto"), fontFamily: "JetBrains Mono, monospace", fontSize: 11 },
        emphasis: { scale: 1.4 },
        data: doPais.map((p) => ({ name: p.cidade, value: [p.lon, p.lat], symbol: (TIPOS_UNIDADE[p.tipo] || TIPOS_UNIDADE.fundicao)[1],
          itemStyle: { color: p.situacao === "operando" ? ambar : "rgba(0,0,0,0)", borderColor: ambar, borderWidth: 2 } })) }],
    }, true);
    lista.innerHTML = `<div class="sub" style="margin-bottom:6px">Unidades em ${esc(nomePais(iso))}</div>
      <div class="seletor" style="flex-direction:column;align-items:stretch">${doPais.map((p) =>
        `<button data-c="${esc(p.cidade)}" style="text-align:left">${simboloUnidade(p.tipo, p.situacao !== "operando")} ${esc(p.cidade)} <span class="sub">· ${esc((TIPOS_UNIDADE[p.tipo] || [p.tipo])[0])}${p.situacao !== "operando" ? ` (${esc(p.situacao)})` : ""}</span></button>`).join("")}</div>`;
    lista.querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => mostrar(doPais[i])));
    g.on("click", (q) => { if (q.componentType === "series") mostrar(doPais[q.dataIndex]); });
  };
  // Modo receita: países coloridos pela participação na receita (pelo país do cliente)
  const modoReceita = () => {
    voltar.style.display = "none";
    detalhe.innerHTML = "";
    g.off("click");
    const [a1, a0] = receita.anos.length ? receita.anos : ["", ""];
    const tot = (receita.linhas.find((l) => l.codigo === "total") || { valores: [0] }).valores[0];
    const doPais = receita.linhas.filter((l) => /^[A-Z]{2}$/.test(l.codigo));
    const outros = receita.linhas.filter((l) => l.codigo === "outros").reduce((s, l) => s + l.valores[0], 0);
    const pct = (v) => (tot ? (100 * v) / tot : 0);
    onde.textContent = `Receita ${a1} pelo país do cliente: quanto mais forte o laranja, maior a participação.`;
    g.setOption({
      tooltip: { ...dica, formatter: (q) => { const l = doPais.find((x) => x.codigo === q.name);
        return l ? `${esc(nomePais(q.name))}<br>${a1}: R$ ${num(l.valores[0] / 1000, 0)} mi · ${num(pct(l.valores[0]), 1)}%<br>${a0}: R$ ${num(l.valores[1] / 1000, 0)} mi`
          : `${esc(nomePais(q.name))}<br><span style="opacity:.7">sem receita informada por país</span>`; } },
      visualMap: { min: 0, max: Math.max(...doPais.map((l) => pct(l.valores[0]))), left: 8, bottom: 8, itemHeight: 90, calculable: false,
        text: ["% da receita", ""], textStyle: { color: cor("--texto-fraco"), fontSize: 10 }, inRange: { color: ["#4a3a12", ambar] } },
      series: [{ type: "map", map: "mundo", roam: true, zoom: 1.15, center: [-20, 10], label: { show: false }, select: { disabled: true },
        itemStyle: { areaColor: fundoPais, borderColor: bordaPais }, emphasis: { label: { show: false }, itemStyle: { areaColor: "#ffd46b" } },
        data: doPais.map((l) => ({ name: l.codigo, value: pct(l.valores[0]) })) }],
    }, true);
    const tot0 = (receita.linhas.find((l) => l.codigo === "total") || { valores: [0, 0] }).valores[1];
    const varia = (l) => (l.valores[1] ? (100 * l.valores[0]) / l.valores[1] - 100 : null);
    lista.innerHTML = `<div class="sub" style="margin-bottom:6px">Receita pelo país do cliente</div>
      <table class="tabela"><tr><th style="text-align:left">País</th><th title="cálculo: receita do país ÷ receita total">${esc(a1)}</th>
        <th>${esc(a0)}</th><th title="cálculo: receita ${esc(a1)} ÷ receita ${esc(a0)} − 1">Var.</th></tr>
        ${[...doPais].sort((x, y) => y.valores[0] - x.valores[0]).map((l) => { const v = varia(l);
        return `<tr><td style="text-align:left">${esc(nomePais(l.codigo))}</td><td>${num(pct(l.valores[0]), 1)}%</td>
          <td>${tot0 ? num((100 * l.valores[1]) / tot0, 1) + "%" : "—"}</td>
          <td><span class="${v < 0 ? "neg" : "pos"}">${v == null ? "—" : (v > 0 ? "+" : "") + num(v, 0) + "%"}</span></td></tr>`; }).join("")}</table>
      <div class="sub" style="margin-top:6px">"Outros países" (${num(pct(outros), 1)}% em ${esc(a1)}) não aparecem no mapa porque a empresa não os detalha. % e variação são cálculos do site.</div>`;
    detalhe.innerHTML = receita.html ? `<div class="resumo">${receita.html}</div>` : "";
  };
  voltar.onclick = mundo;
  const modos = document.querySelectorAll("#mapa-unidades").length && caixa.closest(".painel").querySelectorAll("button[data-m]");
  (modos || []).forEach((b) => b.addEventListener("click", () => {
    modos.forEach((x) => x.classList.toggle("ativo", x === b));
    if (b.dataset.m === "receita") modoReceita(); else mundo();
  }));
  mundo();
}

// Linha do tempo da trajetória: resumo do Histórico do formulário escrito com IA (conteudo/trajetorias/{TICKER}.md)
function desenharTrajetoria(t) {
  const area = document.getElementById("trajetoria");
  if (!t || !t.eventos || !t.eventos.length) { area.innerHTML = ""; return; }
  area.innerHTML = `<div class="painel"><h2>Trajetória</h2>
    <div style="border-left:2px solid var(--ambar);margin:4px 0 0 6px;padding-left:14px">
      ${t.eventos.map((e) => `<div style="position:relative;margin:0 0 12px">
        <span style="position:absolute;left:-20px;top:5px;width:10px;height:10px;border-radius:50%;background:var(--ambar)"></span>
        <div style="color:var(--ambar);font-weight:700">${esc(e.data)}</div>
        <div style="line-height:1.6">${e.html}</div></div>`).join("")}
    </div>
    <div class="nota">Resumo elaborado com IA a partir do ${esc(t.fonte || "Formulário de Referência")}${t.atualizado ? `, em ${dataBR(t.atualizado)}` : ""}.
      Mantém só os fatos que explicam como a empresa chegou até hoje; números como informados pela empresa. O formulário completo abre pelo link "Formulário de Referência", acima.</div></div>`;
}

function desenharNegocio(neg, resumo) {
  const r = document.getElementById("resumo-aprofundado");
  r.innerHTML = resumo && resumo.html ? `<div class="painel secao resumo" style="margin-bottom:14px">
      <h2>${esc(resumo.titulo || "Resumo aprofundado")}</h2>
      ${resumo.html}
      <div class="nota">Resumo aprofundado${resumo.atualizado ? ` · atualizado em ${dataBR(resumo.atualizado)}` : ""} · elaborado a partir do Formulário de Referência e de documentos da empresa.</div>
    </div>` : "";
  const area = document.getElementById("negocio");
  if (!neg || !neg.secoes || !neg.secoes.length) { area.innerHTML = `<h2>Negócio</h2><p class="sub">Trechos do Formulário de Referência indisponíveis.</p>`; return; }
  const paragrafos = (t) => t.split(/\n\n+/).map((p) => `<p style="margin:0 0 8px;line-height:1.65">${esc(p)}</p>`).join("");
  area.innerHTML = `<h2>Negócio — trechos do Formulário de Referência</h2>
    ${neg.secoes.map((s, i) => `<details ${i === 0 ? "open" : ""} style="margin:6px 0">
      <summary style="cursor:pointer;color:var(--ambar)">${esc(s.titulo)}</summary>
      <div style="margin-top:8px">${paragrafos(s.texto)}${s.cortado ? `<p class="sub">… trecho. <a href="${esc(linkLeituraFRE(neg.link))}" target="_blank" rel="noopener">Leia a seção completa no formulário</a>.</p>` : ""}</div>
    </details>`).join("")}
    <div class="nota">Texto da própria empresa, extraído do ${esc(neg.fonte)} entregue à CVM, sem edição.</div>`;
}

function desenharFicha(f) {
  const area = document.getElementById("ficha");
  if (!f) { area.innerHTML = `<h2>Sobre a empresa</h2><p class="sub">Ficha indisponível.</p>`; return; }
  const n0 = (v) => (v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 0 }));
  const acionistas = (f.acionistas || []).slice(0, 8);
  const porOrgao = {};
  (f.administracao || []).forEach((a) => (porOrgao[a.orgao || "Outros"] = porOrgao[a.orgao || "Outros"] || []).push(a));
  const ordem = ["Conselho de Administração", "Diretoria e Conselho de Administração", "Diretoria", "Conselho Fiscal"];
  const orgaos = Object.keys(porOrgao).sort((a, b) => (ordem.indexOf(a) + 9) % 9 - (ordem.indexOf(b) + 9) % 9);
  area.innerHTML = `
    <h2>Sobre a empresa</h2>
    ${f.descricao ? `<p style="margin:0 0 8px;line-height:1.6">${esc(f.descricao)}</p>` : ""}
    <div class="nota">${[f.segmento, f.site ? `<a href="${esc(/^https?:/i.test(f.site) ? f.site : "https://" + f.site)}" target="_blank" rel="noopener">${esc(f.site)}</a>` : null,
      f.fre ? `<a href="${esc(linkLeituraFRE(f.fre.link))}" target="_blank" rel="noopener">Formulário de Referência ${esc(f.fre.referencia.slice(0, 4))} (v${esc(f.fre.versao)})</a>` : null,
      f.fre ? `<a href="${esc(linkLeituraFRE(f.fre.link))}" target="_blank" rel="noopener" title="${esc(DICA_PDF_FRE)}">PDF</a> <span class="sub" style="cursor:help" title="${esc(DICA_PDF_FRE)}">ⓘ</span>` : null].filter(Boolean).join(" · ")}</div>
    <div class="grade-cartoes" style="margin-top:10px">
      ${cartao("Free float", f.free_float != null ? `${num(f.free_float, 1)}%` : "—", "ações em circulação")}
      ${cartao("Acionistas", f.base_acionistas ? n0((f.base_acionistas.pf || 0) + (f.base_acionistas.pj || 0) + (f.base_acionistas.institucionais || 0)) : "—",
        f.base_acionistas ? `PF ${n0(f.base_acionistas.pf)} · PJ ${n0(f.base_acionistas.pj)} · inst. ${n0(f.base_acionistas.institucionais)}` : "")}
      ${cartao("Empregados", n0(f.empregados), "")}
      ${cartao("Remuneração da administração", f.remuneracao ? reais(f.remuneracao.total) : "—", f.remuneracao ? `total pago em ${f.remuneracao.exercicio}` : "")}
    </div>
    <div class="sub" style="margin:8px 0 4px;color:var(--ambar)">Principais acionistas</div>
    <table class="tabela"><tr><th>Acionista</th><th>% total</th><th>% ON</th><th>% PN</th></tr>
      ${acionistas.map((a) => `<tr><td style="white-space:normal">${esc(a.nome)}${a.controlador ? ' <span class="sub">(controlador)</span>' : ""}</td>
        <td>${num(a.pct_total, 2)}%</td><td>${num(a.pct_on, 2)}%</td><td>${num(a.pct_pn, 2)}%</td></tr>`).join("")}</table>
    <details style="margin-top:8px"><summary class="sub" style="cursor:pointer">Administração (${(f.administracao || []).length}) e auditor</summary>
      ${orgaos.map((o) => `<div class="sub" style="margin:8px 0 2px;color:var(--ambar)">${esc(o)}</div>
        ${porOrgao[o].map((a) => `<div style="padding:2px 0">${esc(a.nome)} <span class="sub">— ${esc(a.cargo || "")}</span></div>`).join("")}`).join("")}
      ${f.auditor ? `<div class="sub" style="margin-top:8px">Auditor: ${esc(f.auditor.nome)}${f.auditor.desde ? ` (desde ${dataBR(f.auditor.desde)})` : ""}</div>` : ""}
    </details>
    <div class="nota" style="margin-top:6px">Fonte: Formulário de Referência e Formulário Cadastral (CVM).</div>`;
}

// Aba Indicadores da empresa: três subseções (Resultado, Endividamento, Indicadores), um gráfico por linha,
// cada um com o próprio seletor trimestral / semestral / anual (no anual, o ano ainda não fechado entra como últimos 12 meses)
const SUBSECOES_IND = [["resultado", "Resultado"], ["endividamento", "Endividamento"], ["indicadores", "Indicadores"]];
let SUB_IND = "resultado";
const VISAO_GRAF = {};  // visão escolhida em cada gráfico (se não escolhida, a última usada)
const VISOES_IND = [["trimestral", "Trimestral"], ["semestral", "Semestral"], ["anual", "Anual"]];

function fimMesAntes(iso, n) {
  let a = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7)) - n;
  while (m <= 0) { m += 12; a -= 1; }
  const d = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// Períodos e séries de uma visão; no anual, acrescenta os últimos 12 meses quando o ano em curso ainda não fechou
function serieVisao(emp, visao) {
  const v = emp[visao] || { periodos: [], series: {} }, mesFim = emp.mes_fim_exercicio || 12;
  const per = [...v.periodos], rot = per.map((p) => rotuloPeriodo(p, visao, mesFim)), fonte = per.map(() => visao);
  const S = {};
  Object.keys(v.series).forEach((k) => (S[k] = [...v.series[k]]));
  const L = emp.ltm;
  if (visao === "anual" && L && L.periodos.length) {
    const nl = L.periodos.length - 1, d = L.periodos[nl];
    if (!per.length || d > per[per.length - 1]) {
      per.push(d); rot.push(`LTM ${rotuloPeriodo(d, "trimestral")}`); fonte.push("ltm");
      Object.keys(S).forEach((k) => S[k].push((L.series[k] || [])[nl] ?? null));
    }
  }
  return { per, rot, S, fonte };
}

// Variação contra n meses antes, na mesma visão (o ponto LTM compara com o LTM de n meses antes)
function variacaoEmp(emp, fonte, k, data, n) {
  const v = emp[fonte]; if (!v) return null;
  const i = v.periodos.indexOf(data), j = v.periodos.indexOf(fimMesAntes(data, n));
  const a = (v.series[k] || [])[i], b = (v.series[k] || [])[j];
  return a == null || b == null || i < 0 || j < 0 || b === 0 ? null : (a - b) / Math.abs(b);
}

function desenharGraficosEmpresa(emp) {
  const area = document.getElementById("graficos-empresa");
  if (!area) return;
  graficos.splice(0).forEach((g) => g.dispose());
  const soma = (a, b) => a.map((x, i) => (x == null && b[i] == null ? null : (x || 0) + (b[i] || 0)));
  const z = (S, k) => S[k] || S.receita.map(() => null);
  const com16 = () => DIV_IFRS16 && emp.trimestral.series.divida_bruta_ifrs16;
  const varTxt = (x) => (x == null ? "—" : `<span class="${x >= 0 ? "pos" : "neg"}">${x >= 0 ? "+" : ""}${num(x * 100, 1)}%</span>`);
  const ttMeses = { trimestral: 3, semestral: 6 };

  const RESULTADO = [
    { k: "res-principais", t: "Receita, EBITDA, EBIT e lucro líquido", info: "receita",
      nota: "Passe o mouse sobre a barra: valor, crescimento contra o mesmo período do ano anterior (a/a) e contra o período imediatamente anterior (t/t). No anual, o último ponto pode ser os últimos 12 meses (LTM).",
      g: (d, visao) => {
        const ks = [["receita", "Receita líquida", COR.azul], ["ebitda", "EBITDA", COR.ciano], ["ebit", "EBIT", COR.roxo], ["lucro_liquido", "Lucro líquido", COR.verde]];
        return { series: ks.map(([k, nome, cor]) => ({ nome, valores: z(d.S, k), cor })),
          detalhe: (si, di) => {
            const k = ks[si][0], f = d.fonte[di], data = d.per[di];
            const aa = variacaoEmp(emp, f, k, data, 12), tt = f === "ltm" ? variacaoEmp(emp, "ltm", k, data, 3) : ttMeses[visao] ? variacaoEmp(emp, f, k, data, ttMeses[visao]) : null;
            return ` · a/a ${varTxt(aa)}${visao === "anual" && f !== "ltm" ? "" : ` · t/t ${varTxt(tt)}`}`;
          } };
      } },
    { k: "res-margens", t: "Margens (bruta, EBITDA, EBIT e líquida)", info: "lucro_bruto", g: (d) => ({ eixoEsq: "pct", series: [
      { nome: "Margem bruta", valores: z(d.S, "m_bruta"), tipo: "line", cor: COR.azul }, { nome: "Margem EBITDA", valores: z(d.S, "m_ebitda"), tipo: "line", cor: COR.ciano },
      { nome: "Margem EBIT", valores: z(d.S, "m_ebit"), tipo: "line", cor: COR.roxo }, { nome: "Margem líquida", valores: z(d.S, "m_liquida"), tipo: "line", cor: COR.verde }] }) },
    { k: "res-financeiro", t: "Resultado financeiro", info: "resultado_financeiro", g: (d) => ({ series: [
      { nome: "Receitas financeiras", valores: z(d.S, "rec_fin"), cor: COR.verde, pilha: "fin" }, { nome: "Despesas financeiras", valores: z(d.S, "desp_fin"), cor: COR.vermelho, pilha: "fin" },
      { nome: "Resultado financeiro", valores: z(d.S, "res_fin"), tipo: "line", cor: COR.ambar }] }) },
    { k: "res-fc", t: "Fluxo de caixa (DFC)", info: "fluxo_caixa",
      nota: "FCO = operacional · FCI = investimento · FCFi = financiamento. Barras empilhadas; a linha é a soma (variação do caixa, antes da variação cambial).",
      g: (d) => {
        const fco = z(d.S, "fco"), fci = z(d.S, "fci"), fcfin = z(d.S, "fcfin");
        return { series: [{ nome: "FCO", valores: fco, cor: COR.azul, pilha: "fc" }, { nome: "FCI", valores: fci, cor: COR.vermelho, pilha: "fc" },
          { nome: "FCFi", valores: fcfin, cor: COR.roxo, pilha: "fc" }, { nome: "Soma", valores: soma(soma(fco, fci), fcfin), tipo: "line", cor: COR.ambar }] };
      } },
  ];
  const ENDIVIDAMENTO = [
    { k: "div-alav", t: "Alavancagem: dívida líquida / EBITDA e dívida líquida / EBIT", info: "endividamento",
      nota: "Dívida líquida do fim do período ÷ EBITDA (ou EBIT) dos últimos 12 meses da mesma data. Negativo = caixa maior que a dívida.",
      g: (d) => ({ eixoEsq: "vezes", series: [
        { nome: "Dív. líq./EBITDA", valores: z(d.S, com16() ? "dl_ebitda_ifrs16" : "dl_ebitda"), tipo: "line", cor: COR.ambar },
        { nome: "Dív. líq./EBIT", valores: z(d.S, com16() ? "dl_ebit_ifrs16" : "dl_ebit"), tipo: "line", cor: COR.azul }] }) },
    { k: "div-valores", t: "Dívida bruta, caixa e dívida líquida", info: "endividamento", g: (d) => ({ series: [
      { nome: "Dívida bruta (empréstimos)", valores: z(d.S, "divida_bruta"), cor: COR.vermelho, pilha: "divida" },
      ...(com16() ? [{ nome: "Arrendamentos (IFRS 16)", valores: z(d.S, "arrendamentos"), cor: COR.roxo, pilha: "divida" }] : []),
      { nome: "Caixa + aplicações", valores: soma(z(d.S, "caixa"), z(d.S, "aplicacoes")), cor: COR.verde },
      { nome: com16() ? "Dívida líquida c/ arrend." : "Dívida líquida", valores: z(d.S, com16() ? "divida_liquida_ifrs16" : "divida_liquida"), tipo: "line", cor: COR.ambar }] }) },
    { k: "div-prazo", t: "Dívida de curto e de longo prazo (R$ e % no curto prazo)", info: "divida_prazo",
      nota: "Empréstimos, financiamentos e debêntures do passivo circulante (curto prazo, vence em até 12 meses) e não circulante, como nas contas 2.01.04 e 2.02.01 da CVM.",
      g: (d) => ({ eixoDir: "pct", series: [
        { nome: "Curto prazo", valores: z(d.S, "div_cp"), cor: COR.vermelho, pilha: "prazo" }, { nome: "Longo prazo", valores: z(d.S, "div_lp"), cor: COR.azul, pilha: "prazo" },
        { nome: "% no curto prazo", valores: z(d.S, "div_cp_pct"), tipo: "line", eixo: "dir", cor: COR.ambar }] }) },
    { k: "div-capital", t: "Dívida líquida / capital e dívida líquida / patrimônio líquido", info: "divida_capital",
      nota: "Capital = dívida líquida + patrimônio líquido. Negativo = caixa maior que a dívida.",
      g: (d) => ({ eixoEsq: "pct", series: [
        { nome: "Dív. líq./capital", valores: z(d.S, com16() ? "dl_capital_ifrs16" : "dl_capital"), tipo: "line", cor: COR.ambar },
        { nome: "Dív. líq./PL", valores: z(d.S, com16() ? "dl_pl_ifrs16" : "dl_pl"), tipo: "line", cor: COR.azul }] }) },
    { k: "div-juros", t: "Índice de cobertura de juros (EBIT ÷ despesa financeira)", info: "cobertura_juros",
      nota: "Período: EBIT ÷ despesas financeiras do próprio período. 12 meses: o mesmo com os últimos 12 meses. As despesas financeiras da CVM incluem juros, variação cambial e outros encargos.",
      g: (d) => ({ eixoEsq: "vezes", series: [
        { nome: "Cobertura no período", valores: z(d.S, "cobertura_juros_periodo"), cor: COR.azul },
        { nome: "Cobertura 12 meses", valores: z(d.S, "cobertura_juros"), tipo: "line", cor: COR.ambar }] }) },
  ];
  const INDICADORES = [
    { k: "ind-liquidez", t: "Liquidez (corrente, seca, imediata e geral)", info: "liquidez",
      nota: "Corrente = ativo circulante ÷ passivo circulante · Seca = (ativo circulante − estoques) ÷ passivo circulante · Imediata = caixa e aplicações ÷ passivo circulante · Geral = (ativo circulante + realizável a longo prazo) ÷ (passivo circulante + não circulante).",
      g: (d) => ({ eixoEsq: "vezes", series: [
        { nome: "Corrente", valores: z(d.S, "liquidez_corrente"), tipo: "line", cor: COR.azul }, { nome: "Seca", valores: z(d.S, "liq_seca"), tipo: "line", cor: COR.ciano },
        { nome: "Imediata", valores: z(d.S, "liq_imediata"), tipo: "line", cor: COR.verde }, { nome: "Geral", valores: z(d.S, "liq_geral"), tipo: "line", cor: COR.ambar }] }) },
    { k: "ind-ciclo", t: "Prazos médios e ciclo de caixa (dias)", info: "ciclo_caixa",
      nota: "Prazo = saldo do fim do período ÷ fluxo do período × dias (trimestre 90, semestre 180, ano e últimos 12 meses 360). Recebimento: contas a receber ÷ receita. Estocagem: estoques ÷ custo. Pagamento: fornecedores ÷ custo. Ciclo operacional = estocagem + recebimento; ciclo de caixa = operacional − pagamento.",
      g: (d) => ({ eixoEsq: "inteiro", series: [
        { nome: "Prazo de recebimento", valores: z(d.S, "pmr"), cor: COR.azul }, { nome: "Prazo de estocagem", valores: z(d.S, "pme"), cor: COR.ciano },
        { nome: "Prazo de pagamento", valores: z(d.S, "pmp"), cor: COR.vermelho },
        { nome: "Ciclo operacional", valores: z(d.S, "ciclo_operacional"), tipo: "line", cor: COR.roxo }, { nome: "Ciclo de caixa", valores: z(d.S, "ciclo_caixa"), tipo: "line", cor: COR.ambar }] }) },
    { k: "ind-giro", t: "Capital de giro, necessidade de capital de giro e saldo de tesouraria (efeito tesoura)", info: "capital_giro",
      nota: "Capital de giro (CDG) = ativo circulante − passivo circulante. Necessidade de capital de giro (NCG) = ativo circulante operacional (sem caixa e aplicações) − passivo circulante operacional (sem empréstimos de curto prazo). Saldo de tesouraria (T) = CDG − NCG. Efeito tesoura: a NCG cresce mais que o CDG e o saldo de tesouraria fica cada vez mais negativo.",
      g: (d) => ({ series: [
        { nome: "Capital de giro (CDG)", valores: z(d.S, "cdg"), cor: COR.azul }, { nome: "Necessidade de capital de giro (NCG)", valores: z(d.S, "ncg"), cor: COR.ciano },
        { nome: "Saldo de tesouraria (T)", valores: z(d.S, "saldo_tesouraria"), tipo: "line", cor: COR.ambar }] }) },
    { k: "ind-estrutura", t: "Estrutura financeira (modelo Fleuriet)", info: "estrutura_financeira", tabela: true },
    { k: "ind-retorno", t: "Retorno (ROE e ROIC, últimos 12 meses)", info: "retorno", g: (d) => ({ eixoEsq: "pct", series: [
      { nome: "ROE", valores: z(d.S, "roe"), tipo: "line", cor: COR.ambar }, { nome: "ROIC", valores: z(d.S, "roic"), tipo: "line", cor: COR.ciano }] }) },
  ];
  const defs = { resultado: RESULTADO, endividamento: ENDIVIDAMENTO, indicadores: INDICADORES }[SUB_IND];
  const seletor = (k) => `<div class="seletor" data-graf="${k}">${VISOES_IND.map(([v, r]) => `<button data-v="${v}" class="${v === (VISAO_GRAF[k] || VISAO) ? "ativo" : ""}">${r}</button>`).join("")}</div>`;
  area.innerHTML = `${SUB_IND === "endividamento" ? `<div class="seletor" id="sel-div" style="margin:0 0 10px"><button data-k="sem" class="${DIV_IFRS16 ? "" : "ativo"}">Sem IFRS 16</button>
      <button data-k="com" class="${DIV_IFRS16 ? "ativo" : ""}">+ Arrendamentos (IFRS 16)</button></div>` : ""}
    ${defs.map((d) => `<div class="painel largo" data-info="${d.info}"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">${d.t}</h2>${seletor(d.k)}</div>
      ${d.tabela ? `<div class="rolagem" id="gi-${d.k}"></div>` : `<div class="grafico alto" id="gi-${d.k}"></div>`}${d.nota ? `<div class="nota">${d.nota}</div>` : ""}</div>`).join("")}`;
  const feitos = {};
  const desenhar = (d) => {
    const visao = VISAO_GRAF[d.k] || VISAO, el = document.getElementById(`gi-${d.k}`);
    const dd = serieVisao(emp, visao);
    if (feitos[d.k]) { feitos[d.k].dispose(); graficos.splice(graficos.indexOf(feitos[d.k]), 1); feitos[d.k] = null; }
    if (d.tabela) { el.innerHTML = tabelaFleuriet(dd); return; }
    if (!dd.per.length) { el.innerHTML = `<p class="sub">Sem períodos nesta visão.</p>`; return; }
    feitos[d.k] = grafico(el, { rotulos: dd.rot, janela: visao === "trimestral" ? 20 : 30, ...d.g(dd, visao) });
  };
  defs.forEach(desenhar);
  area.querySelectorAll("[data-graf]").forEach((s) => s.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    VISAO_GRAF[s.dataset.graf] = b.dataset.v; VISAO = b.dataset.v;
    s.querySelectorAll("button").forEach((x) => x.classList.toggle("ativo", x === b));
    desenhar(defs.find((d) => d.k === s.dataset.graf));
  }));
  const sd = document.getElementById("sel-div");
  if (sd) sd.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    DIV_IFRS16 = b.dataset.k === "com";
    desenharGraficosEmpresa(emp);
  });
  redesenharDividendos();
}

// Tipos de estrutura financeira de Fleuriet pelo sinal do capital de giro (CDG), da necessidade de capital de giro (NCG) e do saldo de tesouraria (T)
const TIPOS_FLEURIET = { "+-+": [1, "Excelente"], "+++": [2, "Sólida"], "++-": [3, "Insatisfatória"], "-+-": [4, "Péssima"], "---": [5, "Muito ruim"], "--+": [6, "Alto risco"] };
function tabelaFleuriet(d) {
  const n = d.per.length, ini = Math.max(0, n - 12), idx = [...Array(n - ini).keys()].map((i) => i + ini);
  if (!idx.length || !d.S.cdg) return `<p class="sub">Sem dados de capital de giro nesta visão.</p>`;
  const s = (x) => (x == null ? null : x >= 0 ? "+" : "-");
  const mi = (x) => (x == null ? "—" : num(x / 1e6, 0));
  const tipo = (i) => { const k = [s(d.S.cdg[i]), s(d.S.ncg[i]), s(d.S.saldo_tesouraria[i])]; return k.includes(null) ? null : TIPOS_FLEURIET[k.join("")]; };
  const tesoura = (i) => {
    const j = i - 1, T = d.S.saldo_tesouraria, N = d.S.ncg, C = d.S.cdg;
    if (j < 0 || [T[i], T[j], N[i], N[j], C[i], C[j]].some((x) => x == null)) return "—";
    return T[i] < 0 && T[i] < T[j] && N[i] - N[j] > C[i] - C[j] ? `<span class="neg">sim</span>` : "não";
  };
  const linha = (rot, f, cls = "") => `<tr class="${cls}"><td style="text-align:left">${rot}</td>${idx.map((i) => `<td>${f(i)}</td>`).join("")}</tr>`;
  return `<table class="tabela"><tr><th style="text-align:left">R$ milhões</th>${idx.map((i) => `<th>${d.rot[i]}</th>`).join("")}</tr>
    ${linha("Capital de giro (CDG)", (i) => mi(d.S.cdg[i]))}
    ${linha("Necessidade de capital de giro (NCG)", (i) => mi(d.S.ncg[i]))}
    ${linha("Saldo de tesouraria (T)", (i) => mi(d.S.saldo_tesouraria[i]))}
    ${linha("Tipo de estrutura", (i) => { const t = tipo(i); return t ? `<b>${t[0]}</b> · ${t[1]}` : "—"; }, "subtotal")}
    ${linha("Efeito tesoura", tesoura)}</table>
    <div class="nota">Tipos (sinais de CDG, NCG, T): 1 Excelente (+ − +) · 2 Sólida (+ + +) · 3 Insatisfatória (+ + −) · 4 Péssima (− + −) · 5 Muito ruim (− − −) · 6 Alto risco (− − +).
      Efeito tesoura = saldo de tesouraria negativo e caindo, com a NCG crescendo mais que o CDG no período. Classificação do modelo Fleuriet, calculada com as contas da CVM.</div>`;
}

function desenharIndicadores(emp) {
  // Últimos 8 anos fechados (ou o máximo disponível) + o último LTM
  const anual = emp.anual, ltm = emp.ltm, mesFim = emp.mes_fim_exercicio || 12;
  const cols = anual.periodos.map((p, i) => ({ visao: anual, i, titulo: rotuloPeriodo(p, "anual", mesFim) })).slice(-8);
  const nl = ltm.periodos.length - 1;
  if (nl >= 0 && ltm.periodos[nl] !== anual.periodos[anual.periodos.length - 1]) cols.push({ visao: ltm, i: nl, titulo: `LTM ${dataBR(ltm.periodos[nl])}` });
  const valor = (v, k, i) => (k ? (v.series[k] || [])[i] : ((v.series.caixa || [])[i] || 0) + ((v.series.aplicacoes || [])[i] || 0));
  document.getElementById("tab-ind").innerHTML = cols.length === 0 ? `<p class="sub">Sem anos fechados nem LTM disponíveis.</p>` : `
    <table class="tabela"><tr><th>Indicador</th>${cols.map((c) => `<th>${c.titulo}</th>`).join("")}</tr>
    ${INDICADORES_LTM.map(([nome, k, f]) => `<tr><td>${nome}</td>${cols.map((c) => `<td>${f(valor(c.visao, k, c.i))}</td>`).join("")}</tr>`).join("")}</table>
    <div class="nota">Colunas anuais: exercício fechado (DFP). Última coluna: últimos 12 meses (LTM). Retornos e múltiplos de endividamento usam o LTM da data.</div>`;
}

let ULTIMO_DIV = null;
function desenharDividendos(emp, prov, m) { ULTIMO_DIV = { emp, prov, m }; redesenharDividendos(true); }

function redesenharDividendos(primeira = false) {
  if (!ULTIMO_DIV) return;
  const { emp, prov, m } = ULTIMO_DIV;
  const area = document.getElementById("dividendos");
  if (!area) return;
  const anual = emp.anual, A = anual.series;
  const rot = anual.periodos.map((p) => rotuloPeriodo(p, "anual", emp.mes_fim_exercicio || 12));
  const porAno = (prov && prov.proventos_por_acao_ano) || {};
  const anos = Object.keys(porAno).sort();
  const cot = prov && prov.cotacao_semanal && prov.cotacao_semanal.datas ? prov.cotacao_semanal : null;
  const precoMedio = (ano) => {
    if (!cot) return null;
    const v = cot.datas.map((d, i) => (d.startsWith(ano) ? cot.fechamento[i] : null)).filter((x) => x != null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const b3 = (prov && prov.proventos_b3) || [];
  if (primeira || !document.getElementById("gd-dfc")) {
    area.innerHTML = `
      <div class="painel" data-info="dividendos_dfc"><h2>Dividendos + JCP pagos (DFC) e payout</h2><div class="grafico" id="gd-dfc"></div></div>
      <div class="painel" data-info="proventos_acao"><h2>Proventos por ação ${esc(prov && prov.papel_referencia ? "· " + prov.papel_referencia : "")} e DY</h2><div class="grafico" id="gd-acao"></div>
        <div class="nota">${prov && prov.fonte_por_acao === "B3"
          ? "Proventos anunciados (dividendos + JCP) por ação, somados pelo ano da data-com — fonte B3. DY do ano = soma, provento a provento, de valor ÷ preço de fechamento na data-com (também da B3)."
          : "Proventos por ação somados pelo ano da data ex — fonte Yahoo Finance (não oficial). DY do ano = proventos ÷ preço médio semanal do ano (Yahoo)."}
          Não é o valor pago na DFC: esse está no gráfico ao lado, pelo caixa efetivamente pago no ano.</div></div>
      <div class="painel largo"><h2>Proventos anunciados (B3) — últimos 3 anos</h2><div class="rolagem rolagem-y"><table class="tabela">
        <tr><th>Tipo</th><th>Classe</th><th>Data-com</th><th>Pagamento</th><th>R$/ação</th><th>Preço data-com</th><th>Aprovado</th></tr>
        ${b3.length ? b3.map((p) => `<tr><td>${esc(p.tipo)}</td><td>${esc(p.classe)}</td><td>${dataBR(p.data_com)}</td><td>${dataBR(p.pagamento)}</td><td>${num(p.valor, 6)}</td><td>${p.preco_data_com ? num(p.preco_data_com, 2) : "—"}</td><td class="sub">${dataBR(p.aprovado)}</td></tr>`).join("")
          : `<tr><td colspan="7" class="sub">A B3 não informou proventos.</td></tr>`}
      </table></div><div class="nota">Proventos 12m (${esc(prov && prov.classe_referencia || "classe de referência")}): R$ ${num(m.proventos_12m_por_acao, 4)} por ação, data-com nos últimos 12 meses.
        A data de pagamento só é informada pela B3 para cerca dos últimos 12 meses.</div></div>`;
  }
  grafico(document.getElementById("gd-dfc"), { rotulos: rot, eixoDir: "pct", series: [
    { nome: "Dividendos + JCP pagos", valores: A.div_pagos, cor: COR.verde },
    { nome: "Payout", valores: A.payout, tipo: "line", eixo: "dir", cor: COR.ambar }] });
  const dyAno = (prov && prov.dy_ano) || {};
  grafico(document.getElementById("gd-acao"), { rotulos: anos, eixoEsq: "preco", eixoDir: "pct", janela: 12, series: [
    { nome: "R$ por ação", valores: anos.map((a) => porAno[a]), cor: COR.verde },
    { nome: "DY", valores: anos.map((a) => { if (dyAno[a] != null) return dyAno[a]; const p = precoMedio(a); return p ? porAno[a] / p : null; }), tipo: "line", eixo: "dir", cor: COR.ambar }] });
}

// Selo ao lado de "último período": resultados em dia ou atrasados (calendário de resultados da CVM)
function seloResultado(p) {
  if (!p) return "";
  const periodo = p.proximo_periodo ? rotuloTrimestre(p.proximo_periodo) : "";
  if (p.atrasado) return `<span class="selo-resultado atraso" title="${esc(p.documento)} ${periodo}: prazo legal ${dataBR(p.prazo_legal)} já passou e a CVM ainda não recebeu">
    Resultado atrasado · ${esc(p.documento)} ${periodo} (prazo ${dataBR(p.prazo_legal)})</span>`;
  const quando = p.data_estimada ? `previsto ${dataBR(p.data_estimada)}` : `até ${dataBR(p.prazo_legal)}`;
  return `<span class="selo-resultado ok" title="Próxima divulgação: ${esc(p.documento)} ${periodo} — ${p.data_estimada ? "data estimada pela divulgação do ano anterior" : "prazo legal"}; prazo legal ${dataBR(p.prazo_legal)}">
    Em dia · próximo ${esc(p.documento)} ${periodo} ${quando}</span>`;
}
const rotuloTrimestre = (iso) => `${Math.ceil(Number(iso.slice(5, 7)) / 3)}T${iso.slice(2, 4)}`;

// Aba Cotação: cotação semanal (Yahoo, não oficial) com janela escolhida e variações no período
function desenharCotacao(prov, m) {
  const area = document.getElementById("cotacao-empresa");
  const cot = prov && prov.cotacao_semanal && prov.cotacao_semanal.datas && prov.cotacao_semanal.datas.length ? prov.cotacao_semanal : null;
  const ref = prov && prov.papel_referencia;
  const atual = ref && m.cotacoes ? m.cotacoes[ref] : null;
  if (!cot) { area.innerHTML = `<div class="painel"><h2>Cotação</h2><p class="sub">Cotação histórica indisponível.</p></div>`; return; }
  const pares = cot.datas.map((d, i) => [d, cot.fechamento[i]]).filter((p) => p[1] != null);
  const ultimo = atual && atual.preco ? { d: atual.data, v: atual.preco } : { d: pares[pares.length - 1][0], v: pares[pares.length - 1][1] };
  const antes = (dias) => { const lim = new Date(`${ultimo.d}T12:00:00`); lim.setDate(lim.getDate() - dias); const iso = lim.toISOString().slice(0, 10);
    const p = [...pares].reverse().find(([d]) => d <= iso); return p ? p[1] : null; };
  const inicioAno = (() => { const p = [...pares].reverse().find(([d]) => d < `${ultimo.d.slice(0, 4)}-01-01`); return p ? p[1] : null; })();
  const varia = (base) => (base ? ultimo.v / base - 1 : null);
  const ult52 = pares.filter(([d]) => d >= new Date(new Date(`${ultimo.d}T12:00:00`).getTime() - 365 * 864e5).toISOString().slice(0, 10)).map((p) => p[1]);
  const vcart = (rot, v, sub) => cartao(rot, v == null ? "—" : `<span class="${classeSinal(v)}">${num(v * 100, 1)}%</span>`, sub);
  area.innerHTML = `
    <div class="grade-cartoes">
      ${cartao(`Preço ${esc(ref || "")}`, `R$ ${num(ultimo.v, 2)}`, atual ? `B3 · ${dataBR(atual.data)}` : `fechamento semanal · ${dataBR(ultimo.d)}`)}
      ${vcart("1 mês", varia(antes(30)), "variação")}
      ${vcart("No ano", varia(inicioAno), `desde o fechamento de ${Number(ultimo.d.slice(0, 4)) - 1}`)}
      ${vcart("12 meses", varia(antes(365)), "variação")}
      ${vcart("5 anos", varia(antes(5 * 365)), "variação")}
      ${cartao("Mín. / máx. 52 semanas", ult52.length ? `R$ ${num(Math.min(...ult52), 2)} / ${num(Math.max(...ult52), 2)}` : "—", "fechamentos semanais")}
    </div>
    <div class="grade"><div class="painel largo" data-info="cotacao"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">Cotação semanal${ref ? ` · ${esc(ref)}` : ""}</h2>
      <div class="seletor" id="janela-cot">${[[1, "1A"], [3, "3A"], [5, "5A"], [10, "10A"]].map(([a, r]) => `<button data-a="${a}" class="${a === JANELA_COTACAO ? "ativo" : ""}">${r}</button>`).join("")}</div></div>
      <div class="grafico alto" id="gc-cotacao"></div>
      <div class="nota">Fechamento semanal dos últimos 10 anos, sem ajuste por proventos — fonte Yahoo Finance (não oficial). Preço atual e variação do dia: B3.
        Variações calculadas sobre os fechamentos semanais, sem somar proventos.</div></div></div>`;
  const desenhar = () => {
    limparGraficos();
    grafico(document.getElementById("gc-cotacao"), { xTempo: true, eixoEsq: "preco", inicioTempo: desde(JANELA_COTACAO), deslizante: true, series: [
      { nome: "Fechamento (R$)", valores: pares, tipo: "line", cor: COR.ambar }] });
  };
  document.getElementById("janela-cot").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    JANELA_COTACAO = Number(b.dataset.a);
    document.querySelectorAll("#janela-cot button").forEach((x) => x.classList.toggle("ativo", x === b));
    desenhar();
  });
  desenhar();
}

// Aba Resultados: DRE e balanço com as contas do Excel (CVM), últimos 4 anos fechados + LTM, análise vertical ao lado.
// Enquanto a empresa não foi reprocessada com essas contas, mostra a versão resumida (desenharDreBalancoResumido).
const DRE_ABERTAS = new Set();  // aba Resultados: contas da DRE abertas ("*" = todas)
// Linhas principais em destaque (âmbar) na DRE e no balanço
const DESTAQUE_CONTAS = new Set(["3.01", "3.03", "3.05", "3.06", "3.07", "3.11", "1", "1.01", "1.02", "2", "2.01", "2.02", "2.03"]);

function desenharDreBalanco(emp) {
  const dm = emp.demonstracoes;
  if (!dm || !dm.dre || !dm.dre.length) return desenharDreBalancoResumido(emp);
  const mesFim = emp.mes_fim_exercicio || 12;
  const cols = dm.colunas.map((c) => (c.ltm ? `LTM ${rotuloPeriodo(c.data, "trimestral")}` : rotuloPeriodo(c.data, "anual", mesFim)));
  const mi = (x) => (x == null ? "—" : num(x / 1e6, 0));
  const av = (x, b) => (x == null || !b ? "—" : `${num((x / b) * 100, 1)}%`);
  const nivel = (c) => c.split(".").length - 1;
  const estilo = (c, tot) => (c === tot || nivel(c) === 0 ? "total" : nivel(c) === 1 ? "subtotal" : "");
  const tabela = (linhas, base, extra = []) => `<table class="tabela tabela-av">
    <tr><th style="text-align:left">R$ milhões</th>${cols.map((t) => `<th>${t}</th><th class="sub">AV</th>`).join("")}</tr>
    ${[...linhas, ...extra].map((l) => `<tr class="${l.estilo != null ? l.estilo : estilo(l.c, "")}${DESTAQUE_CONTAS.has(l.c) ? " destaque" : ""}"><td style="text-align:left;padding-left:${6 + Math.max(0, nivel(l.c || "x") - 1) * 14}px">${esc(l.r)}</td>
      ${l.v.map((x, i) => `<td>${mi(x)}</td><td class="sub">${av(x, base[i])}</td>`).join("")}</tr>`).join("")}</table>`;
  const linha = (ls, c) => (ls.find((l) => l.c === c) || { v: [] }).v;
  // DRE simples: só as linhas principais (sem abrir despesas, sem D&A/EBITDA — a D&A está embutida em custos e despesas)
  const PRINCIPAIS = ["3.01", "3.02", "3.03", "3.04", "3.05", "3.06", "3.07", "3.08", "3.11"];
  const simples = PRINCIPAIS.map((c) => dm.dre.find((l) => l.c === c)).filter(Boolean)
    .map((l) => ({ ...l, estilo: ["3.01", "3.11"].includes(l.c) ? "total" : ["3.03", "3.05", "3.07"].includes(l.c) ? "subtotal" : "" }));
  const receita = linha(dm.dre, "3.01");
  if (dm.dre_completa && dm.dre_completa.length) {
    // DRE completa em árvore: abre nas linhas principais (3.01 a 3.11 e lucro básico por ação); ▸ abre as contas de baixo
    const TOTAIS = ["3.01", "3.11"], SUBTOTAIS = ["3.03", "3.05", "3.07", "3.09"];
    const ls = dm.dre_completa, rec = linha(ls, "3.01");
    const codigos = new Set(ls.map((l) => l.c));
    const pai = (c) => { const p = c.split("."); while (p.length > 2) { p.pop(); if (codigos.has(p.join("."))) return p.join("."); } return null; };
    const temFilhos = new Set(ls.map((l) => pai(l.c)).filter(Boolean));
    const visivel = (l) => {
      if (l.c.startsWith("3.99")) return l.c.startsWith("3.99.01.") || DRE_ABERTAS.has("*");  // lucro diluído só em "Expandir"
      for (let p = pai(l.c); p; p = pai(p)) if (!DRE_ABERTAS.has(p) && !DRE_ABERTAS.has("*")) return false;
      return true;
    };
    // EBITDA (EBIT + D&A) logo abaixo do EBIT: cálculo do site, a CVM não tem essa linha
    const ebitdaCol = dm.colunas.map((c) => { const v = c.ltm ? emp.ltm : emp.anual; const i = v.periodos.indexOf(c.data); return i < 0 ? null : (v.series.ebitda || [])[i]; });
    const linhaEbitda = `<tr class="subtotal destaque"><td style="text-align:left;padding-left:6px" title="EBIT + depreciação e amortização (DFC)">EBITDA (EBIT + D&amp;A, cálculo)</td>
      ${ebitdaCol.map((x, i) => `<td>${mi(x)}</td><td class="sub">${av(x, rec[i])}</td>`).join("")}</tr>`;
    const desenharDre = () => {
      const aberto = (c) => DRE_ABERTAS.has(c) || DRE_ABERTAS.has("*");
      document.getElementById("tab-dre-tabela").innerHTML = `<table class="tabela tabela-av">
        <tr><th style="text-align:left">R$ milhões</th>${cols.map((c) => `<th>${c}</th><th class="sub">AV</th>`).join("")}</tr>
        ${ls.filter(visivel).map((l) => `<tr class="${TOTAIS.includes(l.c) ? "total" : SUBTOTAIS.includes(l.c) ? "subtotal" : ""}${l.f ? "" : " detalhe"}${DESTAQUE_CONTAS.has(l.c) ? " destaque" : ""}">
          <td style="text-align:left;padding-left:${6 + Math.max(0, nivel(l.c) - 1) * 14}px">${temFilhos.has(l.c)
            ? `<span class="abre-conta" data-c="${l.c}" title="${aberto(l.c) ? "Fechar" : "Abrir"} as contas de baixo">${aberto(l.c) ? "▾" : "▸"} ${esc(l.r)}</span>` : esc(l.r)}</td>
          ${l.v.map((x, i) => (l.u === "acao" ? `<td>${x == null ? "—" : num(x, 2)}</td><td class="sub">—</td>` : `<td>${mi(x)}</td><td class="sub">${av(x, rec[i])}</td>`)).join("")}</tr>${l.c === "3.05" ? linhaEbitda : ""}`).join("")}</table>`;
      document.getElementById("dre-tudo").textContent = DRE_ABERTAS.has("*") ? "Recolher" : "Expandir";
    };
    document.getElementById("tab-dre").innerHTML = `<div class="seletor" style="margin:0 0 8px"><button id="dre-tudo">Expandir</button></div>
      <div id="tab-dre-tabela"></div>
      <div class="nota">DRE completa como a empresa entregou à CVM (consolidado; individual só quando a empresa não consolida). Clique em ▸ para abrir
      as contas de baixo. Em cinza, as linhas próprias da empresa (fora do plano padronizado da CVM), com o nome usado no documento de cada ano
      (se uma linha muda de significado entre anos, aparece separada). Anos fechados: número oficial da DFP; LTM: soma dos últimos 4 trimestres.
      AV em % da receita líquida. Lucro por ação em R$ por ação, só nos anos fechados. Custos e despesas incluem a depreciação e amortização.</div>`;
    document.getElementById("tab-dre-tabela").addEventListener("click", (ev) => {
      const s = ev.target.closest(".abre-conta"); if (!s) return;
      const c = s.dataset.c;
      if (DRE_ABERTAS.has("*")) { DRE_ABERTAS.clear(); codigos.forEach((x) => temFilhos.has(x) && x !== c && DRE_ABERTAS.add(x)); }
      else if (DRE_ABERTAS.has(c)) DRE_ABERTAS.delete(c); else DRE_ABERTAS.add(c);
      desenharDre();
    });
    document.getElementById("dre-tudo").addEventListener("click", () => {
      if (DRE_ABERTAS.has("*")) DRE_ABERTAS.clear(); else DRE_ABERTAS.add("*");
      desenharDre();
    });
    desenharDre();
  } else {
    document.getElementById("tab-dre").innerHTML = tabela(simples, receita) + `<div class="nota">Linhas principais da DRE da CVM (as mesmas do Excel).
    Anos fechados: número oficial da DFP; LTM: soma dos últimos 4 trimestres. AV em % da receita líquida.
    Custos e despesas incluem a depreciação e amortização (a CVM não a separa); EBIT = resultado antes do resultado financeiro e dos tributos.</div>`;
  }
  const ativo = linha(dm.bp, "1");
  document.getElementById("tab-bp").innerHTML = tabela(dm.bp, ativo) + `<div class="nota">Mesmas contas da aba Demonstrações do Excel (padrão da CVM),
    posição no fim de cada exercício e, na coluna LTM, no último trimestre. AV em % do ativo total (igual ao passivo total). Contas zeradas em todas as datas ficam de fora.</div>`;
}

// Aba Histórico de ajustes: o que o pipeline corrigiu nos dados da empresa, o que o validador automático apontou
// (e o motivo, quando já foi examinado) e as conferências manuais contra o ITR/DFP do RI.
function desenharAjustes(emp, val) {
  const el = document.getElementById("ajustes-empresa"); if (!el) return;
  const id = emp.id, aj = emp.ajustes || [];
  const achados = ((val && val.empresas && val.empresas[id]) || {}).achados || [];
  const motivos = {};
  ((val && val.serios_conhecidos) || []).filter((c) => c.empresa === id).forEach((c) => (motivos[`${c.periodo}|${c.tipo}`] = c.motivo));
  const auds = ((val && val.auditorias) || {})[id] || [];
  const dataBr = (p) => (p && /^\d{4}-\d{2}-\d{2}$/.test(p) ? dataBR(p) : esc(p || "—"));
  const tab = (cab, linhas) => `<table class="tabela"><tr>${cab.map((c) => `<th style="text-align:left">${c}</th>`).join("")}</tr>
    ${linhas.map((l) => `<tr>${l.map((x) => `<td style="text-align:left;white-space:normal">${x}</td>`).join("")}</tr>`).join("")}</table>`;
  el.innerHTML = `
    <div class="painel" data-info="historico_ajustes"><h2>Ajustes aplicados aos dados da CVM</h2>
      ${aj.length ? `<div class="rolagem">${tab(["Período", "Ajuste", "Detalhe"], aj.map((a) => [dataBr(a.periodo), esc(a.tipo), esc(a.detalhe)]))}</div>`
        : `<p class="sub">Nenhum ajuste: os números vêm da CVM como a empresa entregou.</p>`}
      <div class="nota">Correções automáticas feitas a cada atualização para que o número fique igual ao que a empresa divulgou: escala marcada errada,
        individual no lugar de um consolidado vazio ou zerado, 4º trimestre calculado com documentos da mesma base quando há reapresentação, reenvio com
        erro descartado. Os números em si não são alterados.</div></div>
    <div class="painel" data-info="historico_ajustes"><h2>Pontos apontados pelo validador automático</h2>
      ${achados.length ? `<div class="rolagem">${tab(["Período", "Ponto", "Detalhe", "Situação"], achados.map((a) => {
        const mot = motivos[`${a.periodo}|${a.tipo}`];
        return [dataBr(a.periodo), esc(a.tipo), esc(a.detalhe), mot ? esc(mot) : "—"];
      }))}</div>` : `<p class="sub">Nenhum ponto a conferir.</p>`}
      <div class="nota">Checagens sem IA a cada atualização (receita negativa, 4º trimestre fora do padrão, balanço que não fecha, DFC que não fecha com o caixa,
        soma dos trimestres diferente do ano etc.). "Situação" traz o motivo quando o ponto já foi examinado (ex.: igual à fonte, erro da própria empresa na CVM).</div></div>
    <div class="painel" data-info="historico_ajustes"><h2>Conferências manuais com o ITR/DFP</h2>
      ${auds.length ? `<div class="rolagem">${tab(["Data", "Documento", "Resultado", "Observação"], auds.map((a) => [dataBr(a.data), esc(a.documento), esc(a.resultado), esc(a.observacao || "")]))}</div>`
        : `<p class="sub">Ainda não conferida manualmente contra o ITR/DFP publicado pela empresa.</p>`}</div>`;
}

function desenharDreBalancoResumido(emp) {
  const anual = emp.anual, ltm = emp.ltm, mesFim = emp.mes_fim_exercicio || 12;
  const cols = anual.periodos.map((p, i) => ({ v: anual, i, titulo: rotuloPeriodo(p, "anual", mesFim) })).slice(-4);
  const nl = ltm.periodos.length - 1;
  if (nl >= 0 && ltm.periodos[nl] !== anual.periodos[anual.periodos.length - 1]) cols.push({ v: ltm, i: nl, titulo: `LTM ${rotuloPeriodo(ltm.periodos[nl], "trimestral")}`, ltm: true });
  const g = (c, k) => { const x = (c.v.series[k] || [])[c.i]; return x == null || !isFinite(x) ? null : x; };
  const soma = (...xs) => (xs.some((x) => x == null) ? null : xs.reduce((a, b) => a + b, 0));
  const mi = (x) => (x == null ? "—" : num(x / 1e6, 0));
  const av = (x, base) => (x == null || !base ? "—" : `${num((x / base) * 100, 1)}%`);
  const tabela = (linhas, base, rotuloBase) => `<table class="tabela tabela-av">
    <tr><th style="text-align:left">R$ milhões</th>${cols.map((c) => `<th>${c.titulo}</th><th class="sub">AV</th>`).join("")}</tr>
    ${linhas.map(([nome, f, estilo]) => `<tr class="${estilo || ""}"><td style="text-align:left">${nome}</td>${cols.map((c) => { const x = f(c); return `<td>${mi(x)}</td><td class="sub">${av(x, base(c))}</td>`; }).join("")}</tr>`).join("")}
  </table>`;
  if (!cols.length) { ["tab-dre", "tab-bp"].forEach((id) => (document.getElementById(id).innerHTML = `<p class="sub">Sem anos fechados nem LTM disponíveis.</p>`)); return; }

  const receita = (c) => g(c, "receita"), lb = (c) => g(c, "lucro_bruto"), ebit = (c) => g(c, "ebit");
  document.getElementById("tab-dre").innerHTML = tabela([
    ["Receita líquida", receita, "total"],
    ["(−) Custos", (c) => soma(lb(c), receita(c) == null ? null : -receita(c))],
    ["Lucro bruto", lb, "subtotal"],
    ["(−) Despesas operacionais", (c) => soma(ebit(c), lb(c) == null ? null : -lb(c))],
    ["EBIT", ebit, "subtotal"],
    ["(+/−) Resultado financeiro", (c) => g(c, "res_fin")],
    ["Lucro antes do IR (LAIR)", (c) => g(c, "lair"), "subtotal"],
    ["(−) IR e CSLL", (c) => g(c, "ir")],
    ["Lucro líquido", (c) => g(c, "lucro_liquido"), "total"],
  ], receita) + `<div class="nota">Anos fechados (DFP) e últimos 12 meses (LTM). AV = análise vertical, em % da receita líquida do período.
    Custos e despesas incluem a depreciação e amortização (a CVM não a separa). Despesas operacionais incluem equivalência patrimonial e outras
    receitas/despesas operacionais. Lucro líquido consolidado, inclusive a parte dos minoritários.</div>`;

  const at = (c) => g(c, "ativo_total"), ac = (c) => g(c, "ativo_circ"), pc = (c) => g(c, "passivo_circ"), pl = (c) => g(c, "pl");
  const caixa = (c) => (g(c, "caixa") == null && g(c, "aplicacoes") == null ? null : (g(c, "caixa") || 0) + (g(c, "aplicacoes") || 0));
  const pnc = (c) => soma(at(c), pc(c) == null ? null : -pc(c), pl(c) == null ? null : -pl(c));
  document.getElementById("tab-bp").innerHTML = tabela([
    ["Caixa e aplicações financeiras", caixa],
    ["Outros ativos circulantes", (c) => soma(ac(c), caixa(c) == null ? null : -caixa(c))],
    ["Ativo circulante", ac, "subtotal"],
    ["Ativo não circulante", (c) => soma(at(c), ac(c) == null ? null : -ac(c)), "subtotal"],
    ["Ativo total", at, "total"],
    ["Empréstimos e financiamentos (CP)", (c) => g(c, "emprest_cp")],
    ["Outros passivos circulantes", (c) => soma(pc(c), g(c, "emprest_cp") == null ? null : -g(c, "emprest_cp"))],
    ["Passivo circulante", pc, "subtotal"],
    ["Empréstimos e financiamentos (LP)", (c) => g(c, "emprest_lp")],
    ["Outros passivos não circulantes", (c) => soma(pnc(c), g(c, "emprest_lp") == null ? null : -g(c, "emprest_lp"))],
    ["Passivo não circulante", pnc, "subtotal"],
    ["Patrimônio líquido", pl, "subtotal"],
    ["Passivo total + PL", at, "total"],
    ["Memória: arrendamentos (IFRS 16, CP + LP)", (c) => g(c, "arrendamentos"), "memoria"],
    ["Memória: dívida líquida (sem IFRS 16)", (c) => g(c, "divida_liquida"), "memoria"],
  ], at) + `<div class="nota">Posição no fim de cada exercício; na coluna LTM, o balanço do último trimestre. AV em % do ativo total.
    Empréstimos incluem debêntures. Os arrendamentos (IFRS 16) estão dentro dos "outros passivos" e aparecem também como memória.
    Passivo não circulante = ativo total − passivo circulante − PL (PL consolidado, com minoritários).</div>`;
}

/* ============ Macro ============ */
let JANELA_MACRO = 10;
const SUBS_MACRO = [["conjuntura", "Conjuntura"], ["atividade", "Atividade"], ["inflacao", "Inflação"], ["expectativas", "Expectativas (Focus)"], ["monetaria", "Política monetária"], ["fiscal", "Política fiscal"], ["credito", "Crédito"], ["cambio", "Câmbio"], ["externo", "Setor externo"]];
const SUBS_CREDITO = [["total", "Total"], ["pj", "Pessoa jurídica"], ["pf", "Pessoa física"]];
let ABA_CREDITO = "total";
const SUBS_FISCAL = [["arrecadacao", "Arrecadação"], ["despesas", "Despesas"], ["endividamento", "Endividamento"]];
let ABA_FISCAL = "arrecadacao";
const SUBS_JUROS_OFF = [["mundo", "Mundo"], ["eua", "EUA"], ["euro", "Zona do Euro"], ["china", "China"]];
let ABA_JUROS_OFF = "mundo";
const GRUPOS_ATIVOS = { desenvolvidos: true, emergentes: true, mundo: true };  // Macro > Global
const GRUPOS_JUROS = { desenvolvidos: true, emergentes: true };  // Juros > Mundo  // botões liga/desliga Desenvolvidos / Em desenvolvimento
const NOMES_FOCUS = { selic: "Selic fim de ano (% a.a.)", ipca: "IPCA (%)", pib: "PIB (%)", cambio: "Câmbio fim de ano (R$/US$)" };
const ESCOLHA_GRAFICO = {};  // opção escolhida em cada gráfico com botões (fica ao trocar de janela)
const NUCLEOS = [["nucleo_ex0", "EX0", COR.azul], ["nucleo_ex2", "EX2", COR.cinza], ["nucleo_ex3", "EX3", COR.roxo],
  ["nucleo_ms", "MS", COR.ciano], ["nucleo_dp", "DP", COR.verde], ["nucleo_p55", "P55", "#db61a2"]];

async function paginaMacro(sub) {
  if (!SUBS_MACRO.some(([k]) => k === sub)) sub = SUBS_MACRO[0][0];
  const [macro, cred, ext, fis] = await Promise.all([dados("dados/macro.json"), ["credito", "conjuntura"].includes(sub) ? dados("dados/credito.json").catch(() => null) : null,
    ["externo", "conjuntura"].includes(sub) ? dados("dados/setor_externo.json").catch(() => null) : null,
    sub === "fiscal" ? dados("dados/fiscal.json").catch(() => null) : null]);
  // Setor externo: séries do BC e do Comex Stat entram no mesmo dicionário (prefixo cx_ para o Comex); valores em US$
  const S = { ...macro.series, ...((cred && cred.series) || {}), ...((fis && fis.series) || {}), ...((ext && ext.bc) || {}),
    ...(ext && ext.comex ? { cx_exportacoes: ext.comex.exportacoes, cx_importacoes: ext.comex.importacoes } : {}) }, F = macro.focus;
  if (sub === "externo") MOEDA = "US$";
  const u = (k) => ultimo(S[k]);
  const mes = (k) => (u(k).data ? `${MESES[Number(u(k).data.slice(5, 7)) - 1]}/${u(k).data.slice(2, 4)}` : "");
  const focusAno = (k) => { const a = String(new Date().getFullYear()); const f = F[k] && F[k][a]; return f ? f.valores[f.valores.length - 1] : null; };
  const cartoes = {
    conjuntura: [],
    inflacao: [cartao("IPCA no mês", pctPronto(u("ipca").valor), mes("ipca")), cartao("IPCA 12 meses", pctPronto(u("ipca_12m").valor), mes("ipca_12m")),
      cartao("IPCA 3m anualizado", pctPronto(u("ipca_mm3").valor), "sem ajuste sazonal"),
      cartao("Média dos núcleos 12m", pctPronto(u("nucleos_media_12m").valor), "EX0, EX3, MS, DP, P55"),
      cartao("IGP-M 12 meses", pctPronto(u("igpm_12m").valor), mes("igpm_12m")), cartao("INCC 12 meses", pctPronto(u("incc_12m").valor), mes("incc_12m"))],
    atividade: [cartao("PIB tri/tri (dessaz.)", pctPronto(u("pib_tri").valor), u("pib_tri").data ? `${Math.ceil(Number(u("pib_tri").data.slice(5, 7)) / 3)}º tri/${u("pib_tri").data.slice(0, 4)}` : ""),
      cartao("PIB 4 trimestres", pctPronto(u("pib_12m").valor), "acumulado"), cartao("PIB anual", pctPronto(u("pib_anual").valor), u("pib_anual").data ? u("pib_anual").data.slice(0, 4) : ""),
      cartao("IBC-Br m/m (dessaz.)", pctPronto(u("ibcbr_mensal").valor), mes("ibcbr_mensal")), cartao("IBC-Br 12 meses", pctPronto(u("ibcbr_12m").valor), mes("ibcbr_12m")),
      cartao("Desemprego", pctPronto(u("desemprego").valor, 1), u("desemprego").data ? `trimestre até ${mes("desemprego")}` : "")],
    monetaria: [cartao("Selic meta", pctPronto(u("selic_meta").valor), dataBR(u("selic_meta").data)), cartao("CDI", pctPronto(u("cdi").valor), dataBR(u("cdi").data)),
      cartao("Juro real ex-post", pctPronto(u("juro_real").valor), "Selic ÷ IPCA 12m")],
    cambio: [cartao("Dólar PTAX", `R$ ${num(u("usd").valor, 4)}`, dataBR(u("usd").data)), cartao("Euro PTAX", `R$ ${num(u("eur").valor, 4)}`, dataBR(u("eur").data))],
    // Política fiscal: cartões da aba interna; no Endividamento, NFSP com sinal invertido (resultado: superávit positivo)
    fiscal: ABA_FISCAL !== "endividamento" ? cartoesFiscal(S, u, mes) : [cartao("Dívida bruta (DBGG)", pctPronto(u("dbgg").valor, 1), `% do PIB · ${mes("dbgg")}`),
      cartao("Dívida líquida (DLSP)", pctPronto(u("dlsp").valor, 1), `% do PIB · ${mes("dlsp")}`),
      cartao("Resultado primário 12m", pctPronto(u("nfsp_primario").valor == null ? null : -u("nfsp_primario").valor, 2), `% do PIB · setor público consolidado`),
      cartao("Juros nominais 12m", pctPronto(u("nfsp_juros").valor, 2), "% do PIB"),
      cartao("Resultado nominal 12m", pctPronto(u("nfsp_nominal").valor == null ? null : -u("nfsp_nominal").valor, 2), "% do PIB"),
      cartao("Dívida federal pós-fixada (Selic)", pctPronto(u("dmf_selic").valor, 1), `do estoque · ${mes("dmf_selic")}`),
      cartao("Dívida Pública Federal em mercado", u("dpf_total").valor != null ? reais(u("dpf_total").valor * 1e6) : "—", `Tesouro · ${mes("dpf_total")}`),
      cartao("DPF que vence em 12 meses", pctPronto(u("dpf_vence_12m").valor, 1), `do estoque · ${mes("dpf_vence_12m")}`)],
    credito: cred ? cartoesCredito(S, u, mes) : [],
    externo: ext ? cartoesExterno(S, u, mes) : [],
    expectativas: [cartao(`IPCA ${new Date().getFullYear()}`, pctPronto(focusAno("ipca")), "mediana Focus"), cartao(`Selic fim de ${new Date().getFullYear()}`, pctPronto(focusAno("selic")), "mediana Focus"),
      cartao(`Câmbio fim de ${new Date().getFullYear()}`, focusAno("cambio") ? `R$ ${num(focusAno("cambio"), 2)}` : "—", "mediana Focus"), cartao(`PIB ${new Date().getFullYear()}`, pctPronto(focusAno("pib")), "mediana Focus")],
  }[sub];
  app.innerHTML = `
    <div class="cabecalho"><div><h1>Macro</h1><div class="sub">Banco Central (SGS, Estatísticas Fiscais, de Crédito e do Setor Externo), Tesouro Nacional (RTN, Dívida Pública, SICONFI), Receita Federal, IBGE, FGV, Comex Stat e boletim Focus · atualizado em ${dataBR(macro.gerado_em)} · botões = janela inicial; use a roda do mouse ou a barra para ver mais</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        ${["expectativas", "conjuntura"].includes(sub) ? "" : `<div class="seletor" id="janela">${[[1, "1A"], [5, "5A"], [10, "10A"], [99, "Máx"]].map(([a, r]) => `<button data-a="${a}" class="${a === JANELA_MACRO ? "ativo" : ""}">${r}</button>`).join("")}</div>`}
        <a class="botao" href="downloads/macro.xlsx" download>Baixar planilha de Macro</a></div></div>
    <div class="abas">${SUBS_MACRO.map(([k, n]) => `<a href="#/on/macro/${k}" class="${k === sub ? "ativo" : ""}">${n}</a>`).join("")}</div>
    ${sub === "credito" ? `<div class="seletor seletor-editoria" id="sub-credito" style="margin:-4px 0 12px">${SUBS_CREDITO.map(([k, n]) => `<button data-k="${k}" class="${k === ABA_CREDITO ? "ativo" : ""}">${n}</button>`).join("")}</div>
      ${cred ? "" : `<p class="sub">Estatísticas de crédito indisponíveis no momento.</p>`}` : ""}
    ${sub === "fiscal" ? `<div class="seletor seletor-editoria" id="sub-fiscal" style="margin:-4px 0 12px">${SUBS_FISCAL.map(([k, n]) => `<button data-k="${k}" class="${k === ABA_FISCAL ? "ativo" : ""}">${n}</button>`).join("")}</div>
      ${fis || ABA_FISCAL === "endividamento" ? "" : `<p class="sub">Dados de arrecadação e despesas indisponíveis no momento.</p>`}` : ""}
    <div class="grade-cartoes">${cartoes.join("")}</div>
    <div class="grade" id="graficos-macro"></div>`;
  const subCred = document.getElementById("sub-credito");
  if (subCred) subCred.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    ABA_CREDITO = b.dataset.k;
    paginaMacro("credito");
  });
  const subFiscal = document.getElementById("sub-fiscal");
  if (subFiscal) subFiscal.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    ABA_FISCAL = b.dataset.k;
    paginaMacro("fiscal");
  });
  const janela = document.getElementById("janela");
  if (janela) janela.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    JANELA_MACRO = Number(b.dataset.a);
    document.querySelectorAll("#janela button").forEach((x) => x.classList.toggle("ativo", x === b));
    desenharMacro(S, F, sub, cred, ext, fis);
  });
  desenharMacro(S, F, sub, cred, ext, fis);
}

function desenharMacro(S, F, sub, cred = null, ext = null, fis = null) {
  if (sub === "conjuntura") {
    const neg = (s) => (s ? { ...s, valores: s.valores.map((x) => (x == null ? null : -x)) } : null);
    document.getElementById("graficos-macro").innerHTML = desenharConjuntura({ ...S, primario: neg(S.nfsp_primario) }) +
      `<div class="nota secao">Painel-síntese: último valor de cada indicador, a direção contra 3 e 12 meses antes, a média dos últimos 10 anos e a posição
      frente a essa média (marcador à direita = acima da média, em desvios-padrão). Cada indicador tem o gráfico completo na sua aba.</div>`;
    return;
  }
  limparGraficos();
  // Histórico completo em todos os gráficos; os botões de janela só escolhem o início (dá para dar zoom para trás)
  const inicio = (anos) => { if (anos >= 99) return null; const d = new Date(); d.setFullYear(d.getFullYear() - anos); return d.toISOString().slice(0, 10); };
  const corte = inicio(JANELA_MACRO);
  const P = (s) => (s ? s.datas.map((d, i) => [d, s.valores[i]]) : []);
  const ACUM = { "12 meses": "12m", "3 meses anualizado": "mm3" };
  const rotuloAcum = { "12m": "12 meses", mm3: "3 meses anualizado" };
  // um índice: barras com a variação do mês e linha com o acumulado escolhido no botão
  const indice = (k) => Object.fromEntries(Object.entries(ACUM).map(([rot, suf]) => [rot, { eixoEsq: "pctPronto", eixoDir: "pctPronto", series: [
    { nome: "Mensal", valores: P(S[k]), cor: COR.azul },
    { nome: rot, valores: P(S[`${k}_${suf}`]), tipo: "line", eixo: "dir", cor: suf === "12m" ? COR.vermelho : COR.ambar }] }]));
  const comparativo = Object.fromEntries(Object.entries(ACUM).map(([rot, suf]) => [rot, { eixoEsq: "pctPronto", series: [
    { nome: `IPCA ${rotuloAcum[suf]}`, valores: P(S[`ipca_${suf}`]), tipo: "line", cor: COR.vermelho },
    { nome: `IGP-M ${rotuloAcum[suf]}`, valores: P(S[`igpm_${suf}`]), tipo: "line", cor: COR.azul },
    { nome: `INCC-DI ${rotuloAcum[suf]}`, valores: P(S[`incc_${suf}`]), tipo: "line", cor: COR.verde }] }]));
  const nucleos = Object.fromEntries(Object.entries(ACUM).map(([rot, suf]) => [rot, { eixoEsq: "pctPronto", series: [
    { nome: "Média dos 5 núcleos", valores: P(S[`nucleos_media_${suf}`]), tipo: "line", cor: COR.ambar },
    ...NUCLEOS.map(([k, n, c]) => ({ nome: n, valores: P(S[`${k}_${suf}`]), tipo: "line", cor: c })),
    { nome: "IPCA cheio", valores: P(S[`ipca_${suf}`]), tipo: "line", cor: COR.vermelho, tracejado: true }] }]));
  const anos = S.pib_anual ? S.pib_anual.datas.map((d) => d.slice(0, 4)) : [];
  const nominal = S.pib_nominal ? Object.fromEntries(S.pib_nominal.datas.map((d, i) => [d.slice(0, 4), S.pib_nominal.valores[i]])) : {};
  // Setor externo: valores em US$ milhões (BC e Comex Stat); 12 meses = soma móvel dos últimos 12 meses
  const MU = (s) => P(s).map(([d, v]) => [d, v == null ? null : v * 1e6]);
  const soma12 = (s) => { const p = P(s); return p.map(([d], i) => [d, i >= 11 ? p.slice(i - 11, i + 1).reduce((a, x) => a + (x[1] || 0), 0) * 1e6 : null]).filter((x) => x[1] != null); };
  const defsExterno = () => {
    const C = ext.comex || {}, prod = C.produtos || {}, dest = C.destinos || {};
    const grupoProd = (cods) => ({ eixoEsq: "reais", series: cods.filter((c) => prod[c]).map((c, j) => ({ nome: prod[c].nome, valores: soma12(prod[c]), tipo: "line", cor: PALETA_GRAF[j] })) });
    const saldo = C.exportacoes && C.importacoes ? P(C.exportacoes).map(([d, v], i) => [d, (v - (C.importacoes.valores[i] || 0)) * 1e6]) : [];
    return [
      { t: "Transações correntes e investimento direto (12 meses, % do PIB)", info: "externo_tc", op: { eixoEsq: "pctPronto", series: [
        { nome: "Transações correntes", valores: P(S.tc_pib), tipo: "line", cor: COR.vermelho },
        { nome: "Investimento direto no país (IDP)", valores: P(S.idp_pib), tipo: "line", cor: COR.verde }] } },
      { t: "Balança comercial — mensal (Comex Stat)", info: "externo_balanca", op: { eixoEsq: "reais", inicio: inicio(Math.min(JANELA_MACRO, 5)), series: [
        { nome: "Exportações", valores: MU(C.exportacoes), cor: COR.verde }, { nome: "Importações", valores: MU(C.importacoes), cor: COR.vermelho },
        { nome: "Saldo", valores: saldo, tipo: "line", cor: COR.ambar }] } },
      { t: "Exportações por produto — acumulado em 12 meses", info: "externo_produtos", largo: true, alt: {
        "Minerais e energia": grupoProd(["2709", "2601", "2710", "7207"]), "Grãos": grupoProd(["1201", "2304", "1005", "5201"]),
        "Proteínas e alimentos": grupoProd(["0202", "0207", "1701", "0901"]), "Celulose e aviões": grupoProd(["4703", "8802"]) } },
      { t: "Exportações por destino — acumulado em 12 meses", info: "externo_destinos", op: { eixoEsq: "reais", series:
        ["China", "União Europeia", "Estados Unidos", "Argentina"].filter((p) => dest[p]).map((p, j) => ({ nome: p, valores: soma12(dest[p]), tipo: "line", cor: [COR.vermelho, COR.azul, COR.verde, COR.ciano][j] })) } },
      { t: "Investimento estrangeiro em carteira — acumulado em 12 meses", info: "externo_carteira", op: { eixoEsq: "reais", series: [
        { nome: "Ações", valores: soma12(S.carteira_acoes), cor: COR.azul, pilha: "c" },
        { nome: "Títulos de dívida", valores: soma12(S.carteira_titulos), cor: COR.roxo, pilha: "c" },
        { nome: "Total em carteira", valores: soma12(S.carteira_mensal), tipo: "line", cor: COR.ambar }] } },
      { t: "Investimento direto no país (IDP)", info: "externo_tc", op: { eixoEsq: "reais", eixoDir: "reais", series: [
        { nome: "No mês", valores: MU(S.idp_mensal), cor: COR.verde }, { nome: "12 meses (eixo direito)", valores: soma12(S.idp_mensal), tipo: "line", eixo: "dir", cor: COR.ambar }] } },
      { t: "Reservas internacionais (conceito liquidez)", info: "externo_reservas", op: { eixoEsq: "reais", series: [
        { nome: "Reservas no fim do mês", valores: MU(S.reservas), tipo: "line", cor: COR.verde }] } },
    ];
  };
  // Crédito (Banco Central): saldos e concessões vêm em R$ milhões
  const M = (s) => P(s).map(([d, v]) => [d, v == null ? null : v * 1e6]);
  // Selic meta vigente no fim de cada mês da série de referência (a Selic guarda só as datas de mudança)
  const selicNoMes = (ref) => {
    if (!ref || !S.selic_meta) return [];
    const mud = P(S.selic_meta);
    return ref.datas.map((d) => { const fim = `${d.slice(0, 7)}-31`; let v = null; for (const [x, y] of mud) { if (x <= fim) v = y; else break; } return [d, v]; });
  };
  // barras somadas: cada parte nas datas da série de referência (vazio onde a parte não tem dado), em R$
  const naRef = (ref, chave) => {
    if (!ref || !S[chave]) return [];
    const m = Object.fromEntries(P(S[chave]));
    return ref.datas.map((d) => [d, m[d] == null ? null : m[d] * 1e6]);
  };
  const defsCredito = (g) => {
    const x = g === "total" ? "" : `_${g}`;            // sufixo das chaves: saldo_pj, taxa_pf...
    const k = (base) => (g === "total" ? `${base}_total` : `${base}_${g}`);
    const quem = { total: "", pj: " · pessoa jurídica", pf: " · pessoa física" }[g];
    const refConc = S[`${k("conc")}_sa`];
    const lista = [
      { t: `Saldo da carteira de crédito${quem}`, info: "credito_saldo", op: { eixoEsq: "reais", eixoDir: "pctPronto", series: [
        { nome: "Recursos livres", valores: M(S[g === "total" ? "saldo_livres" : `saldo${x}_livres`]), cor: COR.azul, pilha: "saldo" },
        { nome: "Recursos direcionados", valores: M(S[g === "total" ? "saldo_dir" : `saldo${x}_dir`]), cor: COR.roxo, pilha: "saldo" },
        { nome: "Crescimento em 12 meses", valores: P(S[`${k("saldo")}_12m`]), tipo: "line", eixo: "dir", cor: COR.ambar }] } },
      { t: `Crédito em % do PIB${quem}`, info: "credito_pib", op: { eixoEsq: "pctPronto", series: [
        { nome: "Total", valores: P(S[k("pib")]), tipo: "line", cor: COR.ambar },
        { nome: "Recursos livres", valores: P(S[g === "total" ? "pib_livres" : `pib${x}_livres`]), tipo: "line", cor: COR.azul },
        { nome: "Recursos direcionados", valores: P(S[g === "total" ? "pib_dir" : `pib${x}_dir`]), tipo: "line", cor: COR.roxo }] } },
      { t: `Concessões (crédito novo no mês, dessazonalizado)${quem}`, info: "credito_concessoes", alt: {
        "Segmentado": { eixoEsq: "reais", series: [
          { nome: "Recursos livres", valores: naRef(refConc, g === "total" ? "conc_livres_sa" : `conc${x}_livres_sa`), cor: COR.azul, pilha: "conc" },
          { nome: "Recursos direcionados", valores: naRef(refConc, g === "total" ? "conc_dir_sa" : `conc${x}_dir_sa`), cor: COR.roxo, pilha: "conc" }] },
        "Total": { eixoEsq: "reais", series: [{ nome: "Total", valores: M(refConc), cor: COR.ambar }] } } },
      { t: `Juros, spread e custo do crédito${quem}`, info: "credito_juros", op: { eixoEsq: "pctPronto", series: [
        { nome: "Taxa média (crédito novo)", valores: P(S[k("taxa")]), tipo: "line", cor: COR.ambar },
        { nome: "Taxa — livres", valores: P(S[g === "total" ? "taxa_livres" : `taxa${x}_livres`]), tipo: "line", cor: COR.azul },
        { nome: "Taxa — direcionados", valores: P(S[g === "total" ? "taxa_dir" : `taxa${x}_dir`]), tipo: "line", cor: COR.roxo },
        { nome: "Spread (p.p.)", valores: P(S[k("spread")]), tipo: "line", cor: COR.vermelho },
        { nome: "ICC (custo da carteira)", valores: P(S[k("icc")]), tipo: "line", cor: COR.verde },
        { nome: "Selic meta (fim do mês)", valores: selicNoMes(S[k("taxa")]), tipo: "line", cor: COR.cinza, tracejado: true }] } },
      { t: `Inadimplência e atrasos${quem}`, info: "credito_inadimplencia", op: { eixoEsq: "pctPronto", series: [
        { nome: "Inadimplência (> 90 dias)", valores: P(S[k("inad")]), tipo: "line", cor: COR.vermelho },
        { nome: "Inadimplência — livres", valores: P(S[g === "total" ? "inad_livres" : `inad${x}_livres`]), tipo: "line", cor: COR.azul },
        { nome: "Inadimplência — direcionados", valores: P(S[g === "total" ? "inad_dir" : `inad${x}_dir`]), tipo: "line", cor: COR.roxo },
        { nome: "Atraso de 15 a 90 dias", valores: P(S[k("atraso")]), tipo: "line", cor: COR.ambar, tracejado: true }] } },
    ];
    if (g === "total") {
      lista.push({ t: "Pessoa física × pessoa jurídica: saldo", info: "credito_pfpj", op: { eixoEsq: "reais", series: [
        { nome: "Pessoa física", valores: naRef(S.saldo_total, "saldo_pf"), cor: COR.verde, pilha: "pfpj" },
        { nome: "Pessoa jurídica", valores: naRef(S.saldo_total, "saldo_pj"), cor: COR.azul, pilha: "pfpj" }] } });
      return lista;
    }
    lista.push({ t: `Prazo médio da carteira (meses)${quem}`, info: "credito_prazo", op: { eixoEsq: "numero", series: [
      { nome: "Total", valores: P(S[`prazo${x}`]), tipo: "line", cor: COR.ambar },
      { nome: "Recursos livres", valores: P(S[`prazo${x}_livres`]), tipo: "line", cor: COR.azul },
      { nome: "Recursos direcionados", valores: P(S[`prazo${x}_dir`]), tipo: "line", cor: COR.roxo }] } });
    if (g === "pf") {
      lista.push({ t: "Endividamento das famílias (% da renda de 12 meses)", info: "credito_familias", op: { eixoEsq: "pctPronto", series: [
        { nome: "Endividamento total", valores: P(S.endiv), tipo: "line", cor: COR.ambar },
        { nome: "Sem crédito habitacional", valores: P(S.endiv_sem_hab), tipo: "line", cor: COR.azul }] } });
      lista.push({ t: "Comprometimento de renda com dívidas (% da renda mensal, dessaz.)", info: "credito_familias", op: { eixoEsq: "pctPronto", series: [
        { nome: "Serviço da dívida (juros + amortização)", valores: P(S.compr), tipo: "line", cor: COR.ambar },
        { nome: "Juros", valores: P(S.compr_juros), cor: COR.vermelho, pilha: "c" },
        { nome: "Amortização", valores: P(S.compr_amort), cor: COR.azul, pilha: "c" }] } });
    }
    // Modalidades: um gráfico com botões; saldo em barras somadas (uma parte por modalidade), juros e inadimplência em linhas
    const mods = ((cred && cred.modalidades) || {})[g] || [];
    // nas barras somadas fica de fora o que já está dentro de outra modalidade (o rotativo faz parte do cartão total)
    const PARTE_DE_OUTRA = new Set(["cartao_rotativo"]);
    const porMod = (campo, conv) => ({ eixoEsq: campo === "saldo" ? "reais" : "pctPronto", series: mods.map((m, j) => [m, j]).filter(([m]) => campo !== "saldo" || !PARTE_DE_OUTRA.has(m.k)).map(([m, j]) => (campo === "saldo"
      ? { nome: m.nome, valores: naRef(S[k("saldo")], `mod_${g}_${m.k}_saldo`), cor: PALETA_GRAF[j % PALETA_GRAF.length], pilha: "mod" }
      : { nome: m.nome, valores: conv(S[`mod_${g}_${m.k}_${campo}`]), tipo: "line", cor: PALETA_GRAF[j % PALETA_GRAF.length] })) });
    lista.push({ t: `Modalidades${quem}`, info: "credito_modalidades", largo: true, alt: {
      "Saldo": porMod("saldo", M), "Taxa de juros": porMod("taxa", P), "Inadimplência": porMod("inad", P) } });
    return lista;
  };
  // contas públicas: NFSP com sinal invertido (resultado: superávit positivo) e soma de indexadores pequenos
  const neg = (s) => P(s).map(([d, v]) => [d, v == null ? null : -v]);
  // soma de séries nas datas de uma série de referência (empilhamento precisa das mesmas datas em todas)
  const alinhar = (ref, ks) => {
    if (!ref) return [];
    const mapas = ks.map((k) => Object.fromEntries(P(S[k])));
    return ref.datas.map((d) => [d, Math.round(mapas.reduce((a, m) => a + (m[d] || 0), 0) * 100) / 100]);
  };
  const soma = (ks) => {
    const base = S[ks[0]]; if (!base) return [];
    const mapas = ks.map((k) => Object.fromEntries(P(S[k])));
    return base.datas.map((d) => [d, Math.round(mapas.reduce((a, m) => a + (m[d] || 0), 0) * 100) / 100]);
  };
  // ---------- Política fiscal (Tesouro/RTN, Receita Federal, Tesouro Transparente, SICONFI) ----------
  // barras somadas em % (sem conversão de unidade), alinhadas às datas da série de referência
  const naRefPct = (ref, chave) => {
    if (!ref || !S[chave]) return [];
    const m = Object.fromEntries(P(S[chave]));
    return ref.datas.map((d) => [d, m[d] == null ? null : m[d]]);
  };
  const pilhaR = (ref, partes, pilha, suf = "") => partes.map(([k, nome], j) => ({ nome, valores: naRef(S[ref], `${k}${suf}`),
    cor: PALETA_GRAF[j % PALETA_GRAF.length], pilha }));
  const pilhaPct = (ref, partes, pilha, suf) => partes.map(([k, nome], j) => ({ nome, valores: naRefPct(S[ref], `${k}${suf}`),
    cor: PALETA_GRAF[j % PALETA_GRAF.length], pilha }));
  const TRIBUTOS_GR = [["arr_ir", "Imposto de Renda"], ["arr_previdencia", "Previdência (RGPS)"], ["arr_cofins", "Cofins"],
    ["arr_pis", "PIS/Pasep"], ["arr_csll", "CSLL"], ["arr_ipi", "IPI"], ["arr_comercio", "Importação e exportação"], ["arr_iof", "IOF"],
    ["arr_outros_orgaos", "Administradas por outros órgãos"], ["arr_outros", "Demais"]];
  const GRUPOS_DESPESA = [["rtn_previdencia", "Benefícios previdenciários"], ["rtn_pessoal", "Pessoal e encargos"],
    ["rtn_outras_obrig", "Outras obrigatórias"], ["rtn_controle_fluxo", "Obrigatórias com controle de fluxo"],
    ["rtn_discricionarias", "Discricionárias do Executivo"]];
  const defsFiscal = (aba) => {
    if (aba === "arrecadacao") return [
      // linha 1: arrecadação por tributo (um seletor: 12 meses, 12 meses a preços de hoje, mensal) | receita do Governo Central
      { t: "Arrecadação federal por tributo", info: "fiscal_arrecadacao", alt: {
        "12 meses": { eixoEsq: "reais", series: pilhaR("arr_total_12m", TRIBUTOS_GR, "arr", "_12m") },
        "12 meses a preços de hoje": { eixoEsq: "reais", series: pilhaR("arr_total_12m_real", TRIBUTOS_GR, "arr", "_12m_real") },
        "Mensal": { eixoEsq: "reais", inicio: inicio(Math.min(JANELA_MACRO, 3)), series: pilhaR("arr_total", TRIBUTOS_GR, "arrm") } } },
      { t: "Receita do Governo Central e transferências — 12 meses", info: "fiscal_receitas_rtn", alt: {
        "R$": { eixoEsq: "reais", series: pilhaR("rtn_receita_total_12m", [["rtn_receita_liquida", "Receita líquida do Governo Central"],
          ["rtn_transferencias", "Transferências a estados e municípios"]], "rec", "_12m") },
        "% do PIB": { eixoEsq: "pctPronto", series: [
          { nome: "Receita total", valores: P(S.rtn_receita_total_12m_pib), tipo: "line", cor: COR.ambar },
          { nome: "Receita líquida", valores: P(S.rtn_receita_liquida_12m_pib), tipo: "line", cor: COR.azul },
          { nome: "Transferências a estados e municípios", valores: P(S.rtn_transferencias_12m_pib), tipo: "line", cor: COR.roxo }] } } },
      // linha 2: receitas não administradas | dividendos de estatais
      { t: "Receitas não administradas — 12 meses", info: "fiscal_nao_administradas", op: { eixoEsq: "reais",
        series: pilhaR("rtn_receita_nao_adm_12m", [["rtn_concessoes", "Concessões e permissões"], ["rtn_dividendos", "Dividendos de estatais"],
          ["rtn_recursos_naturais", "Royalties e participações (recursos naturais)"], ["rtn_nao_adm_demais", "Demais"]], "na", "_12m") } },
      { t: "Dividendos de estatais pagos à União — 12 meses", info: "fiscal_dividendos", op: { eixoEsq: "reais",
        series: pilhaR("rtn_dividendos_12m", [["rtn_div_petrobras", "Petrobras"], ["rtn_div_bndes", "BNDES"], ["rtn_div_bb", "Banco do Brasil"],
          ["rtn_div_caixa", "Caixa"], ["rtn_div_eletrobras", "Eletrobras"], ["rtn_div_demais", "Demais empresas"]], "div", "_12m") } },
      { t: "Arrecadação federal: % do PIB e crescimento real (12 meses)", info: "fiscal_arrecadacao_pib", largo: true, op: { eixoEsq: "pctPronto", eixoDir: "pctPronto", series: [
        { nome: "% do PIB", valores: P(S.arr_total_12m_pib), tipo: "line", cor: COR.ambar },
        { nome: "Crescimento real em 12 meses (eixo direito)", valores: P(S.arr_total_cresc_real), tipo: "line", eixo: "dir", cor: COR.verde }] } },
    ];
    return [  // despesas
      { t: "Despesa total do Governo Central por grupo — 12 meses", info: "fiscal_despesa_grupos", largo: true, alt: {
        "R$": { eixoEsq: "reais", series: pilhaR("rtn_despesa_total_12m", GRUPOS_DESPESA, "desp", "_12m") },
        "% do PIB": { eixoEsq: "pctPronto", series: pilhaPct("rtn_despesa_total_12m_pib", GRUPOS_DESPESA, "desp", "_12m_pib") } } },
      { t: "Receita líquida, despesa e resultado primário do Governo Central — 12 meses (% do PIB)", info: "fiscal_resultado_central", op: {
        eixoEsq: "pctPronto", eixoDir: "pctPronto", series: [
          { nome: "Receita líquida", valores: P(S.rtn_receita_liquida_12m_pib), tipo: "line", cor: COR.azul },
          { nome: "Despesa total", valores: P(S.rtn_despesa_total_12m_pib), tipo: "line", cor: COR.vermelho },
          { nome: "Resultado primário (eixo direito)", valores: P(S.rtn_resultado_central_12m_pib), eixo: "dir", cor: COR.verde }] } },
      { t: "Resultado primário do Governo Central por órgão — 12 meses", info: "fiscal_resultado_orgaos", op: { eixoEsq: "reais", series: [
        ...pilhaR("rtn_resultado_central_12m", [["rtn_resultado_tesouro", "Tesouro Nacional"], ["rtn_resultado_previdencia", "Previdência Social"],
          ["rtn_resultado_bcb", "Banco Central"]], "res", "_12m"),
        { nome: "Total do Governo Central", valores: M(S.rtn_resultado_central_12m), tipo: "line", cor: COR.ambar }] } },
      { t: "Despesas discricionárias do Poder Executivo por área — 12 meses", info: "fiscal_discricionarias", op: { eixoEsq: "reais",
        series: pilhaR("rtn_discricionarias_12m", [["rtn_disc_saude", "Saúde"], ["rtn_disc_educacao", "Educação"], ["rtn_disc_defesa", "Defesa"],
          ["rtn_disc_transporte", "Transporte"], ["rtn_disc_administracao", "Administração"], ["rtn_disc_ciencia", "Ciência e tecnologia"],
          ["rtn_disc_seguranca", "Segurança pública"], ["rtn_disc_assistencia", "Assistência social"], ["rtn_disc_demais", "Demais"]], "disc", "_12m") } },
      { t: "Outras despesas obrigatórias — 12 meses", info: "fiscal_obrigatorias", op: { eixoEsq: "reais",
        series: pilhaR("rtn_outras_obrig_12m", [["rtn_obr_bpc", "BPC (LOAS/RMV)"], ["rtn_obr_abono", "Abono e seguro-desemprego"],
          ["rtn_obr_sentencas", "Sentenças judiciais e precatórios"], ["rtn_obr_fundeb", "Fundeb"], ["rtn_obr_subsidios", "Subsídios e subvenções"],
          ["rtn_obr_creditos", "Créditos extraordinários"], ["rtn_obr_compensacao", "Compensação da desoneração da folha"],
          ["rtn_obr_demais", "Demais"]], "obr", "_12m") } },
      { t: "Obrigatórias com controle de fluxo — 12 meses", info: "fiscal_controle_fluxo", op: { eixoEsq: "reais",
        series: pilhaR("rtn_controle_fluxo_12m", [["rtn_cf_bolsa", "Bolsa Família"], ["rtn_cf_saude", "Saúde"], ["rtn_cf_educacao", "Educação"],
          ["rtn_cf_demais", "Demais"]], "cf", "_12m") } },
      { t: "Investimento do governo federal — 12 meses", info: "fiscal_investimento", op: { eixoEsq: "reais", eixoDir: "pctPronto", series: [
        { nome: "Investimento (12 meses)", valores: M(S.rtn_investimento_12m), cor: COR.azul },
        { nome: "% do PIB (eixo direito)", valores: P(S.rtn_investimento_12m_pib), tipo: "line", eixo: "dir", cor: COR.ambar }] } },
    ];
  };
  // Endividamento: gráficos do Banco Central que já existiam + dívida por esfera, Dívida Pública Federal e Tesouro Direto
  const defsEndividamento = (bc) => {
    const [divida, resultado, esferas, prazo, dmf] = bc;
    const V = (fis && fis.vencimentos_dpf) || null;
    const IDX = [["dpf_selic", "Selic (LFT)"], ["dpf_pre", "Prefixado (LTN e NTN-F)"], ["dpf_ipca", "IPCA (NTN-B)"], ["dpf_igpm", "IGP-M (NTN-C)"],
      ["dpf_cambio", "Câmbio (dívida externa)"], ["dpf_demais", "Demais"]];
    const parteDpf = (k) => (S.dpf_total ? S.dpf_total.datas.map((d, i) => { const m = Object.fromEntries(P(S[k])); return [d, m[d] == null ? null : m[d] / S.dpf_total.valores[i] * 100]; }) : []);
    const estados = ((fis && fis.estados) || []).slice(0, 6);
    return [
      divida,
      { t: "Dívida líquida do setor público por esfera (% do PIB)", info: "fiscal_dlsp_esferas", op: { eixoEsq: "pctPronto", series: [
        ...[["dlsp_federal", "Governo Federal e Banco Central"], ["dlsp_estados", "Estados"], ["dlsp_municipios", "Municípios"], ["dlsp_estatais", "Estatais"]]
          .map(([k, nome], j) => ({ nome, valores: alinhar(S.dlsp, [k]), cor: [COR.azul, COR.roxo, COR.ciano, COR.cinza][j], pilha: "dlsp" })),
        { nome: "Total (DLSP)", valores: P(S.dlsp), tipo: "line", cor: COR.ambar }] } },
      resultado, esferas,
      ...(S.dpf_total ? [{ t: "Dívida Pública Federal em mercado por indexador (Tesouro)", info: "fiscal_dpf", largo: true, alt: {
        "R$": { eixoEsq: "reais", series: pilhaR("dpf_total", IDX, "dpf") },
        "% do estoque": { eixoEsq: "pctPronto", limitesEsq: [0, 100], series: IDX.map(([k, nome], j) => ({ nome, valores: parteDpf(k), cor: PALETA_GRAF[j], pilha: "dpfp" })) } } }] : []),
      ...(V ? [{ t: `Vencimentos da Dívida Pública Federal em mercado, por ano · posição de ${mesAno(V.data)}`, info: "fiscal_dpf_vencimentos", op: {
        xTempo: false, rotulos: [...V.anos, "Depois"], eixoEsq: "reais", janela: 30, series: [
          { nome: "A vencer", valores: [...V.valores, V.depois].map((v) => v * 1e6), cor: COR.azul }] } }] : []),
      ...(S.dpf_vence_12m ? [{ t: "Parcela da Dívida Pública Federal que vence em 12 meses", info: "fiscal_dpf_12m", op: { eixoEsq: "pctPronto", series: [
        { nome: "Vence em até 12 meses", valores: P(S.dpf_vence_12m), tipo: "line", cor: COR.vermelho }] } }] : []),
      // composição por indexador ao lado do prazo médio (composição primeiro)
      { ...dmf, largo: false }, prazo,
      ...(S.td_total ? [{ t: "Tesouro Direto — estoque por tipo de título", info: "fiscal_tesouro_direto", op: { eixoEsq: "reais", series: pilhaR("td_total",
        [["td_selic", "Tesouro Selic"], ["td_ipca", "Tesouro IPCA+"], ["td_prefixado", "Tesouro Prefixado"], ["td_renda", "Tesouro Renda+"],
          ["td_educa", "Tesouro Educa+"], ["td_igpm", "Tesouro IGP-M+"], ["td_outros", "Outros"]], "td") } }] : []),
      ...(estados.length ? [{ t: "Dívida consolidada líquida dos estados mais endividados (% da receita corrente líquida)", info: "fiscal_estados", largo: true, op: {
        eixoEsq: "pctPronto", series: estados.map((e, j) => ({ nome: e.nome, tipo: "line", cor: PALETA_GRAF[j],
          valores: e.historico.datas.map((d, i) => [d, e.historico.dcl_rcl[i]]) })) } }] : []),
    ];
  };
  // cada item: { t: título, info, op: opções do gráfico | alt: { rótulo do botão: opções }, largo, focus }
  const defs = {
    inflacao: [
      { t: "Inflação: IPCA, IGP-M e INCC", info: "ipca", alt: comparativo, largo: true },
      { t: "IPCA", info: "ipca", alt: indice("ipca"), meta: true, leitura: "ipca" },
      { t: "Núcleos do IPCA", info: "nucleos", alt: nucleos, meta: true, leitura: "nucleos" },
      { t: "IGP-M", info: "igpm", alt: indice("igpm") },
      { t: "INCC-DI (custo da construção)", info: "incc", alt: indice("incc") },
      ...(S.ipca_servicos_12m ? [{ t: "Abertura do IPCA: serviços, livres e administrados (mesma escala)", info: "ipca_abertura", largo: true, leitura: "abertura",
        mini: [["ipca_servicos", "Serviços", COR.ambar], ["ipca_livres", "Livres", COR.azul], ["ipca_administrados", "Administrados", COR.roxo]],
        alt: { "12 meses": "_12m", "3 meses anualizado": "_mm3" } }] : []),
      ...(S.ipca_difusao ? [{ t: "Índice de difusão do IPCA (% dos itens com alta no mês)", info: "ipca_difusao", leitura: "difusao", op: { eixoEsq: "pctPronto", media: true, series: [
        { nome: "Média de 3 meses", valores: P(S.ipca_difusao_mm3), tipo: "line", cor: COR.ambar }, { nome: "Difusão no mês", valores: P(S.ipca_difusao), cor: "rgba(139,148,158,.45)" }] } }] : []),
    ],
    atividade: [
      // linha 1: PIB anual inteiro; linha 2: IBC-Br | PIB trimestral; linha 3: desemprego inteiro
      { t: "PIB anual (anos fechados)", info: "pib_anual", largo: true, op: { xTempo: false, rotulos: anos, eixoEsq: "reais", eixoDir: "pctPronto", janela: 30, series: [
        { nome: "PIB nominal (R$ correntes)", valores: anos.map((a) => nominal[a] ?? null), cor: COR.azul },
        { nome: "Crescimento real", valores: S.pib_anual ? S.pib_anual.valores : [], tipo: "line", eixo: "dir", cor: COR.ambar }] } },
      { t: "IBC-Br (prévia mensal do PIB)", info: "ibcbr", op: { series: [{ nome: "Mensal (dessaz., m/m)", valores: P(S.ibcbr_mensal), cor: COR.azul }, { nome: "Acumulado em 12 meses", valores: P(S.ibcbr_12m), tipo: "line", eixo: "dir", cor: COR.ambar }], eixoEsq: "pctPronto", eixoDir: "pctPronto", inicio: inicio(Math.min(JANELA_MACRO, 3)) } },
      { t: "PIB trimestral", info: "pib_tri", op: { series: [{ nome: "Trimestral (dessaz., tri/tri)", valores: P(S.pib_tri), cor: COR.azul }, { nome: "Acumulado em 4 trimestres", valores: P(S.pib_12m), tipo: "line", eixo: "dir", cor: COR.ambar }], eixoEsq: "pctPronto", eixoDir: "pctPronto" } },
      { t: "Desemprego (PNAD Contínua, trimestre móvel)", info: "desemprego_br", largo: true, leitura: "desemprego", op: { eixoEsq: "pctPronto", series: [
        { nome: "Taxa de desocupação", valores: P(S.desemprego), tipo: "line", cor: COR.vermelho }] } },
      ...(S.pim ? [{ t: "Indústria, varejo e serviços (IBGE, volume dessazonalizado)", info: "pim_pmc_pms", largo: true, leitura: "atividade", alt: {
        "Contra 12 meses antes": { eixoEsq: "pctPronto", inicio: desde(5), series: [{ nome: "Indústria", valores: P(S.pim_12m), tipo: "line", cor: COR.azul },
          { nome: "Varejo", valores: P(S.pmc_12m), tipo: "line", cor: COR.verde }, { nome: "Serviços", valores: P(S.pms_12m), tipo: "line", cor: COR.ambar }] },
        "Base 100 = fev/2020 (pré-pandemia)": { eixoEsq: "numero", inicio: "2020-01-01", series: [{ nome: "Indústria", valores: base100(S.pim, "2020-02-01"), tipo: "line", cor: COR.azul },
          { nome: "Varejo", valores: base100(S.pmc, "2020-02-01"), tipo: "line", cor: COR.verde }, { nome: "Serviços", valores: base100(S.pms, "2020-02-01"), tipo: "line", cor: COR.ambar }] } } }] : []),
      ...(S.ibcbr_industria_12m ? [{ t: "IBC-Br: indústria e serviços (acumulado em 12 meses)", info: "ibcbr_setores", op: { eixoEsq: "pctPronto", inicio: desde(5), series: [
        { nome: "Indústria", valores: P(S.ibcbr_industria_12m), tipo: "line", cor: COR.azul }, { nome: "Serviços", valores: P(S.ibcbr_servicos_12m), tipo: "line", cor: COR.ambar }] } }] : []),
      ...(S.caged_saldo ? [{ t: "Emprego formal: variação mensal do estoque de vínculos (Novo Caged)", info: "caged", leitura: "caged", op: { eixoEsq: "inteiro", inicio: "2021-01-01", series: [
        { nome: "Variação no mês", valores: P(S.caged_saldo), cor: COR.azul }, { nome: "Média de 3 meses", valores: P(S.caged_saldo_mm3), tipo: "line", cor: COR.ambar }] } }] : []),
      ...(S.renda_familias_12m ? [{ t: "Renda disponível real das famílias (variação em 12 meses)", info: "renda_familias", op: { eixoEsq: "pctPronto", inicio: desde(10), series: [
        { nome: "Renda real (deflacionada pelo IPCA)", valores: P(S.renda_familias_12m), tipo: "line", cor: COR.verde }] } }] : []),
    ],
    monetaria: [
      { t: "Selic meta, CDI e IPCA 12 meses", info: "selic", largo: true, op: { series: [{ nome: "Selic meta", valores: P(S.selic_meta), tipo: "line", cor: COR.ambar }, { nome: "CDI", valores: P(S.cdi), tipo: "line", cor: COR.ciano }, { nome: "IPCA 12m", valores: P(S.ipca_12m), tipo: "line", cor: COR.vermelho }, { nome: "Média dos núcleos 12m", valores: P(S.nucleos_media_12m), tipo: "line", cor: COR.roxo, tracejado: true }], eixoEsq: "pctPronto", degrau: true } },
      { t: "Juro real esperado (ex-ante) e realizado (ex-post)", info: "juro_real", largo: true, leitura: "juro_real", op: { eixoEsq: "pctPronto", media: true, series: [
        ...(S.juro_real_exante ? [{ nome: "Esperado: Selic média esperada 12m ÷ IPCA esperado 12m (Focus)", valores: P(S.juro_real_exante), tipo: "line", cor: COR.ambar }] : []),
        { nome: "Realizado: Selic ÷ IPCA dos últimos 12 meses", valores: P(S.juro_real), tipo: "line", cor: COR.cinza }] } },
      ...(S.focus_ipca_12m ? [{ t: "Inflação esperada para os próximos 12 meses (Focus) × realizada nos últimos 12", info: "focus12", largo: true, meta: true, leitura: "focus12",
        alt: { "12 meses": { eixoEsq: "pctPronto", series: [
          { nome: "Esperada (Focus)", valores: P(S.focus_ipca_12m), tipo: "line", cor: COR.ambar },
          { nome: "Realizada (IPCA 12 meses)", valores: P(S.ipca_12m), tipo: "line", cor: COR.azul }] } } }] : []),
    ],
    credito: cred ? defsCredito(ABA_CREDITO) : [],
    externo: ext ? defsExterno() : [],
    fiscal: ABA_FISCAL === "endividamento" ? defsEndividamento([
      { t: "Dívida pública (% do PIB): bruta e líquida", info: "fiscal_divida", op: { eixoEsq: "pctPronto", series: [
        { nome: "Dívida bruta do governo geral (DBGG)", valores: P(S.dbgg), tipo: "line", cor: COR.vermelho },
        { nome: "Dívida líquida do setor público (DLSP)", valores: P(S.dlsp), tipo: "line", cor: COR.azul }] } },
      { t: "Resultado do setor público em 12 meses (% do PIB)", info: "fiscal_resultado", op: { eixoEsq: "pctPronto", series: [
        { nome: "Resultado primário", valores: neg(S.nfsp_primario), cor: COR.verde },
        { nome: "Juros nominais", valores: neg(S.nfsp_juros), tipo: "line", cor: COR.ambar },
        { nome: "Resultado nominal", valores: neg(S.nfsp_nominal), tipo: "line", cor: COR.vermelho }] } },
      { t: "Resultado primário por esfera em 12 meses (% do PIB)", info: "fiscal_esferas", op: { eixoEsq: "pctPronto", series: [
        // barras empilhadas precisam das mesmas datas: todas alinhadas pelo total (desde nov/2002), com o sinal invertido
        { nome: "Governo Federal e Banco Central", valores: alinhar(S.nfsp_primario, ["nfsp_primario_central"]).map(([d, v]) => [d, -v]), cor: COR.azul, pilha: "esfera" },
        { nome: "Estados e municípios", valores: alinhar(S.nfsp_primario, ["nfsp_primario_regionais"]).map(([d, v]) => [d, -v]), cor: COR.roxo, pilha: "esfera" },
        { nome: "Empresas estatais", valores: alinhar(S.nfsp_primario, ["nfsp_primario_estatais"]).map(([d, v]) => [d, -v]), cor: COR.ciano, pilha: "esfera" },
        { nome: "Total (setor público consolidado)", valores: neg(S.nfsp_primario), tipo: "line", cor: COR.ambar }] } },
      { t: "Prazo médio da dívida mobiliária federal (meses)", info: "fiscal_prazo", op: { eixoEsq: "numero", series: [
        { nome: "Prazo médio dos títulos emitidos", valores: P(S.dmf_prazo), tipo: "line", cor: COR.ambar }] } },
      // áreas empilhadas alinhadas mês a mês (as quatro faixas somam 100%)
      { t: "Composição da dívida mobiliária federal por indexador (% do estoque)", info: "fiscal_dmf", largo: true, op: { eixoEsq: "pctPronto", limitesEsq: [0, 100], series: [
        { nome: "Selic (LFT)", valores: alinhar(S.dmf_ipca, ["dmf_selic"]), tipo: "line", area: true, cor: COR.azul, pilha: "dmf" },
        { nome: "Prefixado (LTN, NTN-F)", valores: alinhar(S.dmf_ipca, ["dmf_pre"]), tipo: "line", area: true, cor: COR.verde, pilha: "dmf" },
        { nome: "IPCA (NTN-B)", valores: alinhar(S.dmf_ipca, ["dmf_ipca"]), tipo: "line", area: true, cor: COR.vermelho, pilha: "dmf" },
        { nome: "Câmbio, IGP-M, TR e outros", valores: alinhar(S.dmf_ipca, ["dmf_cambio", "dmf_igpm", "dmf_igpdi", "dmf_tr", "dmf_tjlp", "dmf_outros"]), tipo: "line", area: true, cor: COR.cinza, pilha: "dmf" }] } },
    ]) : defsFiscal(ABA_FISCAL),
    cambio: [
      { t: "Câmbio PTAX", info: "cambio", largo: true, op: { series: [{ nome: "Dólar", valores: P(S.usd), tipo: "line", cor: COR.verde }, { nome: "Euro", valores: P(S.eur), tipo: "line", cor: COR.roxo }], eixoEsq: "preco" } },
      ...(S.cambio_real ? [{ t: "Câmbio real efetivo (alta = real mais desvalorizado)", info: "cambio_real", largo: true, leitura: "cambio_real", op: { eixoEsq: "numero", media: true, series: [
        { nome: "Câmbio real efetivo", valores: P(S.cambio_real), tipo: "line", cor: COR.ambar }] } }] : []),
      ...(S.icbr ? [{ t: "Commodities em reais: IC-Br do Banco Central", info: "icbr", largo: true, leitura: "icbr", alt: {
        "12 meses": { eixoEsq: "pctPronto", inicio: desde(10), series: [["icbr_12m", "IC-Br total", COR.ambar], ["icbr_agro_12m", "Agropecuária", COR.verde], ["icbr_metal_12m", "Metal", COR.azul], ["icbr_energia_12m", "Energia", COR.vermelho]]
          .map(([k, nome, cor]) => ({ nome, valores: P(S[k]), tipo: "line", cor })) },
        "Base 100 = jan/2020": { eixoEsq: "numero", inicio: "2020-01-01", series: [["icbr", "IC-Br total", COR.ambar], ["icbr_agro", "Agropecuária", COR.verde], ["icbr_metal", "Metal", COR.azul], ["icbr_energia", "Energia", COR.vermelho]]
          .map(([k, nome, cor]) => ({ nome, valores: base100(S[k], "2020-01-01"), tipo: "line", cor })) } } }] : []),
    ],
    expectativas: Object.keys(NOMES_FOCUS).map((k) => ({ t: NOMES_FOCUS[k], info: "focus", focus: k })),
  }[sub];
  const area = document.getElementById("graficos-macro");
  area.innerHTML = defs.map((d, i) => {
    const titulo = d.alt
      ? `<div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">${d.t}</h2><div class="seletor" data-alt="${i}">
          ${Object.keys(d.alt).map((k) => `<button data-k="${k}" class="${k === (ESCOLHA_GRAFICO[d.t] || Object.keys(d.alt)[0]) ? "ativo" : ""}">${k}</button>`).join("")}</div></div>`
      : `<h2>${d.t}</h2>`;
    const leitura = d.leitura ? `<div class="leitura" id="lt-${i}">${leituraMacro(d.leitura, S)}</div>` : "";
    return `<div class="painel${d.largo ? " largo" : ""}" data-info="${d.info}">${titulo}${leitura}${d.mini ? `<div class="grade-mini" id="gm-${i}"></div>` : `<div class="grafico" id="gm-${i}"></div>`}</div>`;
  }).join("");
  const desenhar = (i) => {
    const d = defs[i], el = document.getElementById(`gm-${i}`);
    const antigo = echarts.getInstanceByDom(el);
    if (antigo) { graficos.splice(graficos.indexOf(antigo), 1); antigo.dispose(); }
    if (d.mini) {  // pequenos gráficos lado a lado, todos na mesma escala
      el.querySelectorAll(".grafico-mini").forEach((m) => { const g = echarts.getInstanceByDom(m); if (g) { graficos.splice(graficos.indexOf(g), 1); g.dispose(); } });
      const chave = ESCOLHA_GRAFICO[d.t] || Object.keys(d.alt)[0], suf = d.alt[chave], ini = corte || "2016-01-01";
      const vals = d.mini.flatMap(([k]) => (S[k + suf] ? S[k + suf].valores.filter((v, j) => S[k + suf].datas[j] >= ini) : []));
      const lim = [Math.floor(Math.min(...vals, 0)), Math.ceil(Math.max(...vals, 5))];
      el.innerHTML = d.mini.map(([k, nome, cor], j) => { const s = S[k + suf], v = s && s.valores.length ? s.valores[s.valores.length - 1] : null;
        return `<div><div style="margin:2px 0 0 8px;font-size:12px"><span style="color:${cor}">${nome}</span> · <b>${pp(v)}</b></div><div class="grafico-mini" id="gm-${i}-${j}"></div></div>`; }).join("");
      d.mini.forEach(([k, nome, cor], j) => grafico(document.getElementById(`gm-${i}-${j}`), { xTempo: true, inicioTempo: ini, eixoEsq: "pctPronto", limitesEsq: lim,
        semLegenda: true, compacto: true, faixa: suf === "_12m" ? { de: 1.5, ate: 4.5, ref: 3, rotulo: "" } : null,
        series: [{ nome, valores: P(S[k + suf]), tipo: "line", cor }] }));
      setTimeout(() => el.querySelectorAll(".grafico-mini").forEach((m) => { const g = echarts.getInstanceByDom(m); if (g) g.resize(); }), 60);
      return;
    }
    if (d.focus) {
      const anosF = Object.keys(F[d.focus] || {}).sort();
      grafico(el, { xTempo: true, eixoEsq: d.focus === "cambio" ? "preco" : "pctPronto",
        series: anosF.map((a, j) => ({ nome: a, valores: F[d.focus][a].datas.map((x, n) => [x, F[d.focus][a].valores[n]]), tipo: "line", cor: PALETA_DATAS[j % PALETA_DATAS.length] })) });
      return;
    }
    const chave = d.alt ? ESCOLHA_GRAFICO[d.t] || Object.keys(d.alt)[0] : "";
    const opcoes = d.alt ? d.alt[chave] : d.op;
    const { inicio: ini, xTempo = true, ...resto } = opcoes;
    const meta = d.meta && /12/.test(chave) ? { faixa: { de: 1.5, ate: 4.5, ref: 3, rotulo: "meta 3% (faixa 1,5% a 4,5%)" } } : {};
    const final = xTempo ? { xTempo: true, inicioTempo: (ini !== undefined ? ini : corte) || "1990-01-01", deslizante: true, ...resto, ...meta } : { ...resto, ...meta };
    grafico(el, final);
  };
  defs.forEach((_, i) => desenhar(i));
  setTimeout(() => graficos.forEach((g) => g.resize()), 80);  // painéis que viram largura inteira depois do desenho (sozinhos na linha)
  if (sub === "fiscal" && fis) {  // tabelas da Política fiscal no fim da aba
    if (ABA_FISCAL === "arrecadacao") area.insertAdjacentHTML("beforeend", tabelaTributos(S));
    if (ABA_FISCAL === "endividamento") area.insertAdjacentHTML("beforeend",
      tabelaEntes(fis.estados, "Estados", "fiscal_estados", 200, 49) + tabelaEntes(fis.capitais, "Capitais", "fiscal_capitais", 120, 54));
  }
  if (sub === "externo" && ext && ext.comex && ext.comex.produtos) {  // tabela logo abaixo do gráfico de produtos
    const graf = document.getElementById(`gm-${defs.findIndex((d) => d.info === "externo_produtos")}`);
    (graf ? graf.closest(".painel") : area.lastElementChild).insertAdjacentHTML("afterend", tabelaProdutosExterno(ext.comex));
  }
  area.querySelectorAll("[data-alt]").forEach((sel) => sel.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    const i = Number(sel.dataset.alt);
    ESCOLHA_GRAFICO[defs[i].t] = b.dataset.k;
    sel.querySelectorAll("button").forEach((x) => x.classList.toggle("ativo", x === b));
    desenhar(i);
  }));
}

// Política fiscal: cartões de Arrecadação e Despesas (valores do RTN e da Receita em R$ milhões)
function cartoesFiscal(S, u, mes) {
  const r = (k) => (u(k).valor != null ? reais(u(k).valor * 1e6) : "—");
  const parte = (a, b) => (u(a).valor != null && u(b).valor ? pct(u(a).valor / u(b).valor) : "—");
  if (ABA_FISCAL === "arrecadacao") return [
    cartao("Arrecadação federal 12m", r("arr_total_12m"), `Receita Federal · até ${mes("arr_total_12m")}`),
    cartao("Arrecadação em % do PIB", pctPronto(u("arr_total_12m_pib").valor, 1), `12 meses · ${mes("arr_total_12m_pib")}`),
    cartao("Crescimento real 12m", pctPronto(u("arr_total_cresc_real").valor, 1), "acima do IPCA, contra 12 meses antes"),
    cartao("Arrecadação no mês", r("arr_total"), mes("arr_total")),
    cartao("Imposto de Renda", parte("arr_ir_12m", "arr_total_12m"), "da arrecadação de 12 meses"),
    cartao("Dividendos de estatais 12m", r("rtn_dividendos_12m"), `pagos à União · ${mes("rtn_dividendos_12m")}`)];
  return [
    cartao("Despesa do Governo Central 12m", r("rtn_despesa_total_12m"), `Tesouro (RTN) · até ${mes("rtn_despesa_total_12m")}`),
    cartao("Despesa em % do PIB", pctPronto(u("rtn_despesa_total_12m_pib").valor, 1), `12 meses · ${mes("rtn_despesa_total_12m_pib")}`),
    cartao("Previdência", parte("rtn_previdencia_12m", "rtn_despesa_total_12m"), "da despesa de 12 meses"),
    cartao("Discricionárias 12m", r("rtn_discricionarias_12m"), "do Poder Executivo"),
    cartao("Resultado primário 12m", pctPronto(u("rtn_resultado_central_12m_pib").valor, 2), "% do PIB · Governo Central"),
    cartao("Investimento federal 12m", r("rtn_investimento_12m"), `${pctPronto(u("rtn_investimento_12m_pib").valor, 2)} do PIB`)];
}

function tabelaTributos(S) {
  const ult = (k) => (S[k] && S[k].valores.length ? S[k].valores[S[k].valores.length - 1] : null);
  const tot = ult("arr_total_12m");
  const linhas = [["arr_total", "Arrecadação federal total", true], ["arr_ir", "Imposto de Renda"], ["ir_irpf", "· IRPF (pessoa física)"],
    ["ir_irpj", "· IRPJ (empresas)"], ["ir_irrf_trabalho", "· IRRF — trabalho"], ["ir_irrf_capital", "· IRRF — capital"],
    ["ir_irrf_exterior", "· IRRF — remessas ao exterior"], ["ir_irrf_outros", "· IRRF — outros"], ["arr_previdencia", "Previdência (RGPS)"],
    ["arr_cofins", "Cofins"], ["arr_pis", "PIS/Pasep"], ["arr_csll", "CSLL"], ["arr_ipi", "IPI"], ["arr_comercio", "Importação e exportação"],
    ["arr_iof", "IOF"], ["arr_outros_orgaos", "Administradas por outros órgãos"], ["arr_outros", "Demais"]].filter(([k]) => S[k]);
  const bi = (v) => (v == null ? "—" : num(v / 1000, 1));
  const ref = S.arr_total ? S.arr_total.datas[S.arr_total.datas.length - 1] : null;
  return `<div class="painel largo" data-info="fiscal_tributos"><h2>Arrecadação federal por tributo — R$ bilhões · ${mesAno(ref)}</h2><div class="rolagem"><table class="tabela">
    <tr><th style="text-align:left">Tributo</th><th>No mês</th><th>12 meses</th><th>% do total</th><th>Crescimento real 12m</th></tr>
    ${linhas.map(([k, nome, negrito]) => { const c = ult(`${k}_cresc_real`); return `<tr${negrito ? ' style="font-weight:700"' : ""}><td style="text-align:left">${esc(nome)}</td>
      <td>${bi(ult(k))}</td><td>${bi(ult(`${k}_12m`))}</td><td>${tot ? pct(ult(`${k}_12m`) / tot) : "—"}</td>
      <td>${c == null ? "—" : `<span class="${classeSinal(c)}">${num(c, 1)}%</span>`}</td></tr>`; }).join("")}
  </table></div><div class="nota">Crescimento real: 12 meses a preços de hoje (corrigidos pelo IPCA) contra os 12 meses anteriores.
    Fonte: Receita Federal — Arrecadação das receitas federais (dados abertos); IPCA do IBGE pelo Banco Central.</div></div>`;
}

// Estados ou capitais: dívida consolidada líquida e despesa com pessoal do Poder Executivo (RGF, último quadrimestre publicado)
function tabelaEntes(lista, titulo, info, limiteDcl, limitePessoal) {
  if (!lista || !lista.length) return "";
  const bi = (v) => (v == null ? "—" : num(v / 1e9, 1));
  const alerta = (v, lim) => (v == null ? "" : v >= lim ? "neg" : v >= lim * 0.9 ? "atencao" : "");
  const per = (p) => (p ? `${p.slice(5, 6)}º quad./${p.slice(0, 4)}` : "—");
  return `<div class="painel largo" data-info="${info}"><h2>${titulo} — dívida e gasto com pessoal (Relatório de Gestão Fiscal)</h2><div class="rolagem"><table class="tabela">
    <tr><th style="text-align:left">${titulo === "Estados" ? "UF" : "Capital"}</th><th>Período</th><th>Dívida consolidada líquida (R$ bi)</th>
      <th>Receita corrente líquida (R$ bi)</th><th>DCL / RCL</th><th>Pessoal do Executivo / RCL</th></tr>
    ${lista.map((e) => `<tr><td style="text-align:left">${esc(e.nome)}</td><td class="sub">${per(e.periodo)}</td><td>${bi(e.dcl)}</td><td>${bi(e.rcl)}</td>
      <td><span class="${alerta(e.dcl_rcl, limiteDcl)}">${e.dcl_rcl == null ? "—" : `${num(e.dcl_rcl, 1)}%`}</span></td>
      <td><span class="${alerta(e.pessoal_rcl, limitePessoal)}">${e.pessoal_rcl == null ? "—" : `${num(e.pessoal_rcl, 1)}%`}</span></td></tr>`).join("")}
  </table></div><div class="nota">Limites da Lei de Responsabilidade Fiscal e do Senado: dívida consolidada líquida até ${limiteDcl}% da receita corrente líquida;
    pessoal do Poder Executivo até ${limitePessoal}% (em vermelho, acima do limite; em amarelo, a partir de 90% dele). DCL negativa = caixa maior que a dívida.
    Fonte: Tesouro Nacional — SICONFI, Relatório de Gestão Fiscal (anexos 1 e 2).</div></div>`;
}

// Setor externo: cartões e tabela de produtos (US$ milhões)
function cartoesExterno(S, u, mes) {
  const bi = (x) => (x == null ? "—" : `US$ ${num(x / 1000, 1)} bi`);
  const ult12 = (s) => (s && s.valores.length >= 12 ? s.valores.slice(-12).reduce((a, b) => a + b, 0) : null);
  const ant12 = (s) => (s && s.valores.length >= 24 ? s.valores.slice(-24, -12).reduce((a, b) => a + b, 0) : null);
  const e12 = ult12(S.cx_exportacoes), i12 = ult12(S.cx_importacoes), eAnt = ant12(S.cx_exportacoes);
  return [
    cartao("Transações correntes 12m", pctPronto(u("tc_pib").valor, 1), `do PIB · ${bi(u("tc_12m").valor)} · ${mes("tc_pib")}`),
    cartao("Investimento direto 12m", pctPronto(u("idp_pib").valor, 1), `do PIB · ${bi(u("idp_12m").valor)}`),
    cartao("Balança comercial 12m", bi(e12 != null && i12 != null ? e12 - i12 : null), `Comex Stat · até ${mes("cx_exportacoes")}`),
    cartao("Exportações 12m", bi(e12), eAnt ? `${num((e12 / eAnt - 1) * 100, 1)}% contra 12 meses antes` : ""),
    cartao("Reservas internacionais", bi(u("reservas").valor), "conceito liquidez"),
    cartao("Estrangeiros em ações 12m", bi(u("carteira_acoes_12m").valor), "investimento em carteira, líquido"),
  ];
}
function tabelaProdutosExterno(C) {
  const tot = C.exportacoes ? C.exportacoes.valores.slice(-12).reduce((a, b) => a + b, 0) : null;
  const linhas = Object.values(C.produtos).map((p) => {
    const v = p.valores, s12 = v.slice(-12).reduce((a, b) => a + b, 0), a12 = v.length >= 24 ? v.slice(-24, -12).reduce((a, b) => a + b, 0) : null;
    return { nome: p.nome, cod: p.codigo, mes: v[v.length - 1], data: p.datas[p.datas.length - 1], s12, var: a12 ? s12 / a12 - 1 : null, part: tot ? s12 / tot : null };
  }).sort((a, b) => b.s12 - a.s12);
  return `<div class="painel largo" data-info="externo_produtos"><h2>Principais produtos exportados — US$ milhões</h2><div class="rolagem"><table class="tabela">
    <tr><th style="text-align:left">Produto</th><th>SH</th><th>Último mês</th><th>12 meses</th><th>% das exportações</th><th>Var. 12m</th></tr>
    ${linhas.map((l) => `<tr><td style="text-align:left">${esc(l.nome)}</td><td class="sub">${l.cod}</td><td>${num(l.mes, 0)} <span class="sub">${mesAno(l.data)}</span></td>
      <td>${num(l.s12, 0)}</td><td>${pct(l.part)}</td><td>${l.var == null ? "—" : `<span class="${classeSinal(l.var)}">${num(l.var * 100, 1)}%</span>`}</td></tr>`).join("")}
  </table></div><div class="nota">Valor FOB das exportações, pela posição de 4 dígitos do Sistema Harmonizado (SH). Var. 12m = últimos 12 meses contra os 12 anteriores.
    Fonte: Comex Stat (Ministério do Desenvolvimento, Indústria, Comércio e Serviços).</div></div>`;
}

// Cartões da aba Crédito (saldo em R$ milhões no SGS)
function cartoesCredito(S, u, mes) {
  const g = ABA_CREDITO, k = (b) => (g === "total" ? `${b}_total` : `${b}_${g}`);
  const tri = (x) => (x == null ? "—" : reais(x * 1e6));
  const base = [
    cartao("Saldo da carteira", tri(u(k("saldo")).valor), `${mes(k("saldo"))} · ${pctPronto(u(`${k("saldo")}_12m`).valor, 1)} em 12 meses`),
    cartao("Crédito / PIB", pctPronto(u(k("pib")).valor, 1), mes(k("pib"))),
    cartao("Taxa média de juros", pctPronto(u(k("taxa")).valor, 1), "a.a. · crédito novo"),
    cartao("Spread", `${num(u(k("spread")).valor, 1)} p.p.`, "taxa − custo de captação"),
    cartao("Inadimplência", pctPronto(u(k("inad")).valor, 2), "atraso acima de 90 dias"),
  ];
  if (g === "pf") base.push(cartao("Endividamento das famílias", pctPronto(u("endiv").valor, 1), `% da renda · ${mes("endiv")}`),
    cartao("Comprometimento de renda", pctPronto(u("compr").valor, 1), "com o serviço da dívida"));
  else base.push(cartao("Concessões no mês", tri(u(`${k("conc")}_sa`).valor), "dessazonalizadas"));
  return base;
}

/* ============ Juros ============ */
const GRUPOS_TESOURO = [
  ["Tesouro Prefixado", "Prefixado (LTN)"], ["Tesouro Prefixado com Juros Semestrais", "Prefixado com juros semestrais (NTN-F)"],
  ["Tesouro IPCA+", "IPCA+ (NTN-B Principal)"], ["Tesouro IPCA+ com Juros Semestrais", "IPCA+ com juros semestrais (NTN-B)"],
  ["Tesouro Selic", "Selic (LFT)"], ["Tesouro Renda+ Aposentadoria Extra", "Renda+"], ["Tesouro Educa+", "Educa+"],
  ["Tesouro IGPM+ com Juros Semestrais", "IGP-M+ com juros semestrais (NTN-C)"],
];

function variacaoSemana(tes, t) {
  const c = tes.curvas["1 semana"];
  if (!c) return null;
  const ponto = [...c.prefixado, ...c.ipca].find((p) => p.vencimento === t.vencimento && p.titulo === t.tipo);
  return ponto ? t.taxa_compra - ponto.taxa : null;
}

function interpolar(pontos, anos) {
  if (!pontos || !pontos.length || anos < pontos[0].anos || anos > pontos[pontos.length - 1].anos) return null;
  const k = pontos.findIndex((p) => p.anos >= anos);
  if (pontos[k].anos === anos || k === 0) return pontos[k].taxa;
  const a = pontos[k - 1], b = pontos[k];
  return a.taxa + ((anos - a.anos) / (b.anos - a.anos)) * (b.taxa - a.taxa);
}
let REF_TITULOS = "oficial";

// Tabela de títulos: mesma estrutura nas duas referências (oficial = data base do Tesouro Transparente; tempo real = não oficial)
function tabelaTitulos(tes, modo) {
  const tr = tes.tempo_real;
  const oficial = Object.fromEntries(tes.titulos.map((t) => [`${t.tipo}|${t.vencimento}`, t]));
  const lista = modo === "agora" && tr ? tr.titulos : tes.titulos;
  return GRUPOS_TESOURO.filter(([tipo]) => lista.some((t) => t.tipo === tipo)).map(([tipo, nome]) => `
    <div><div class="sub" style="margin:4px 0 6px;color:var(--ambar)">${esc(nome)}</div><table class="tabela">
      <tr><th>Vencimento</th><th>Taxa compra</th><th>${modo === "agora" ? "vs. oficial" : "Var. 1 sem."}</th><th>PU compra</th>${modo === "agora" ? "<th>Hora</th>" : ""}</tr>
      ${lista.filter((t) => t.tipo === tipo).map((t) => {
        const o = oficial[`${t.tipo}|${t.vencimento}`];
        const v = modo === "agora" ? (o ? t.taxa_compra - o.taxa_compra : null) : variacaoSemana(tes, t);
        return `<tr class="clicavel" data-id="${esc(t.id)}"><td>${dataBR(t.vencimento)}</td><td>${num(t.taxa_compra, 2)}%</td>
          <td class="${v == null ? "" : v > 0 ? "neg" : "pos"}">${v == null ? "—" : `${v > 0 ? "+" : ""}${num(v * 100, 0)} bp`}</td><td>R$ ${num(t.pu_compra, 2)}</td>
          ${modo === "agora" ? `<td class="sub">${esc((t.precificado_em || "").slice(11, 16))}</td>` : ""}</tr>`; }).join("")}
    </table></div>`).join("");
}

function notaTitulos(tes, modo) {
  const tr = tes.tempo_real;
  return modo === "agora" && tr
    ? `<b>Tempo real · não oficial:</b> taxas que o site do Tesouro Direto pratica agora (preços de ${dataBR(tr.precificado_em.slice(0, 10))} às ${tr.precificado_em.slice(11, 16)}),
       lidas de um endereço interno do site, sem documentação nem garantia, e conferidas contra a última taxa oficial antes de publicar.
       "vs. oficial" compara com a data base de ${dataBR(tes.data_base)}. Atualizado 3 vezes por dia útil.`
    : `<b>Oficial:</b> taxa e preço de compra da manhã de ${dataBR(tes.data_base)} nos dados abertos do Tesouro Nacional (Tesouro Transparente),
       publicados com 1 a 2 dias úteis de atraso. Variação em pontos-base contra a curva de 1 semana antes.`;
}

async function paginaJuros() {
  const [di, tes] = await Promise.all([dados("dados/curva_di.json").catch(() => null), dados("dados/tesouro.json")]);
  app.innerHTML = `
    <div class="cabecalho"><div><h1>Juros</h1><div class="sub">Curvas DI (B3, fim do dia) e Tesouro Direto · taxas em % a.a. ·
      Tesouro oficial com <b>referência ${dataBR(tes.data_base)}</b> (o Tesouro Transparente publica com 1–2 dias úteis de atraso)</div></div>
      <a class="botao" href="downloads/juros.xlsx" download>Baixar planilha de Juros</a></div>
    <div class="grade">
      <div data-info="curva_di" class="painel"><h2>Curva DI x Pré (B3)</h2><div class="grafico alto" id="gj-di"></div></div>
      <div data-info="di_ipca" class="painel"><h2>Curva DI x IPCA, juro real (B3) · a partir de 3 meses</h2><div class="grafico alto" id="gj-dic"></div></div>
      <div data-info="tesouro_ipca" class="painel largo"><h2>Tesouro IPCA+ (juro real) — oficial · ref. ${dataBR(tes.data_base)}</h2><div class="grafico alto" id="gj-ipca"></div></div>
      <div data-info="tesouro_pre" class="painel largo"><h2>Tesouro prefixado — oficial · ref. ${dataBR(tes.data_base)}</h2><div class="grafico alto" id="gj-pre"></div></div>
      <div data-info="inflacao_implicita" class="painel largo"><h2>Inflação implícita (prefixado × IPCA+) — oficial · ref. ${dataBR(tes.data_base)}</h2><div class="grafico alto" id="gj-impl"></div></div>
      <div data-info="vertices" class="painel largo"><h2>Taxas DI por prazo (B3)</h2><div class="rolagem" id="tab-vertices"></div>
        <div class="nota">Interpolação linear da curva DI nos prazos (anos de 252 dias úteis). DI x IPCA = juro real.</div></div>
      <div data-info="titulos" class="painel largo"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">Títulos do Tesouro Direto</h2>
        <div class="seletor" id="ref-titulos"><button data-k="oficial">Oficial · data base ${dataBR(tes.data_base)}</button>
          <button data-k="agora" ${tes.tempo_real ? "" : "disabled title=\"Sem preço do momento mais novo que a data base\""}>Tempo real · não oficial${tes.tempo_real ? ` · ${tes.tempo_real.precificado_em.slice(11, 16)}` : ""}</button></div></div>
        <div class="grade" id="tab-tit"></div>
        <div class="nota" id="nota-tit"></div>
        <div class="nota">Clique num título para ver o histórico oficial de taxa e preço no gráfico abaixo.</div></div>
      <div data-info="titulos" class="painel largo" id="painel-titulo"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0" id="titulo-hist">Taxa × preço</h2>
        <label class="sub">Título: <select id="sel-titulo" class="filtro" style="width:auto;display:inline-block">
          ${GRUPOS_TESOURO.filter(([tipo]) => tes.titulos.some((t) => t.tipo === tipo)).map(([tipo, nome]) => `<optgroup label="${esc(nome)}">
            ${tes.titulos.filter((t) => t.tipo === tipo).map((t) => `<option value="${esc(t.id)}">${esc(t.tipo)} ${dataBR(t.vencimento)}</option>`).join("")}</optgroup>`).join("")}
        </select></label></div>
        <div class="grafico alto" id="gj-hist"></div>
        <div class="nota">Histórico oficial (Tesouro Transparente) da taxa de compra e do preço unitário (PU) de compra da manhã, desde o lançamento do título.
          Taxa e preço andam em sentidos opostos: taxa sobe, preço cai (e vice-versa).</div></div>
    </div>
    <div class="nota secao">A curva DI vem do arquivo "Taxas de Mercado para Swaps" da B3 (fim de dia). As curvas do Tesouro usam a taxa de compra
      do Tesouro Direto: título sem cupom e, nos prazos onde ele não existe, o título com juros semestrais. A inflação implícita é calculada nos
      vencimentos do IPCA+ e dos prefixados onde as duas curvas existem, interpolando a outra curva, sem extrapolar.</div>`;

  const rotulos = Object.keys(tes.curvas);
  const porData = (fonte, campo, maxAnos, minAnos = 0) => rotulos
    .filter((r) => fonte[r] && fonte[r][campo] && fonte[r][campo].length)
    .map((r, i) => ({ nome: fonte === tes.curvas && r === "hoje" ? "último oficial" : r, valores: fonte[r][campo].filter((p) => p.anos <= maxAnos && p.anos >= minAnos).map((p) => [p.anos, p.taxa]),
      tipo: "line", cor: PALETA_DATAS[i], tracejado: i > 0 }));
  const datas = (fonte) => rotulos.filter((r) => fonte[r]).map((r) => `${fonte === tes.curvas && r === "hoje" ? "último oficial" : r}: ${dataBR(fonte[r].data)}`).join(" · ");
  const notaDatas = (id, fonte) => document.getElementById(id).insertAdjacentHTML("afterend", `<div class="nota">${datas(fonte)}</div>`);
  if (di) {
    grafico(document.getElementById("gj-di"), { xNome: "anos (dias úteis/252)", eixoEsq: "pctPronto", series: porData(di.curvas, "pre", 10) });
    grafico(document.getElementById("gj-dic"), { xNome: "anos (dias úteis/252)", eixoEsq: "pctPronto", series: porData(di.curvas, "ipca", 10, 0.25) });
    notaDatas("gj-di", di.curvas); notaDatas("gj-dic", di.curvas);
  } else {
    document.getElementById("gj-di").innerHTML = document.getElementById("gj-dic").innerHTML = `<p class="sub">Curva DI indisponível.</p>`;
  }
  grafico(document.getElementById("gj-pre"), { xNome: "anos até o vencimento", eixoEsq: "pctPronto", series: porData(tes.curvas, "prefixado", 99) });
  grafico(document.getElementById("gj-ipca"), { xNome: "anos até o vencimento", eixoEsq: "pctPronto", series: porData(tes.curvas, "ipca", 99) });
  grafico(document.getElementById("gj-impl"), { xNome: "anos até o vencimento", eixoEsq: "pctPronto", series: porData(tes.curvas, "inflacao_implicita", 99) });
  ["gj-pre", "gj-ipca", "gj-impl"].forEach((id) => notaDatas(id, tes.curvas));

  if (di) {
    const datasDi = Object.keys(di.curvas);
    const prazos = [[0.5, "6 meses"], [1, "1 ano"], [2, "2 anos"], [3, "3 anos"], [5, "5 anos"], [10, "10 anos"]];
    const linhas = (campo) => prazos.map(([a, r]) => `<tr><td>${r}</td>${datasDi.map((d) => `<td>${pctPronto(interpolar(di.curvas[d][campo], a))}</td>`).join("")}</tr>`).join("");
    document.getElementById("tab-vertices").innerHTML = `<table class="tabela">
      <tr><th>DI x Pré</th>${datasDi.map((d) => `<th>${d}<br><span class="sub">${dataBR(di.curvas[d].data)}</span></th>`).join("")}</tr>${linhas("pre")}
      <tr><th>DI x IPCA</th>${datasDi.map(() => "<th></th>").join("")}</tr>${linhas("ipca")}</table>`;
  }

  const mostrarTitulos = (modo) => {
    REF_TITULOS = modo === "agora" && tes.tempo_real ? "agora" : "oficial";
    document.querySelectorAll("#ref-titulos button").forEach((x) => x.classList.toggle("ativo", x.dataset.k === REF_TITULOS));
    document.getElementById("tab-tit").innerHTML = tabelaTitulos(tes, REF_TITULOS);
    document.getElementById("nota-tit").innerHTML = notaTitulos(tes, REF_TITULOS);
  };
  document.getElementById("ref-titulos").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (b && !b.disabled) mostrarTitulos(b.dataset.k);
  });
  mostrarTitulos(REF_TITULOS);

  // Gráfico taxa × preço sempre visível; o título vem do seletor ou de um clique na tabela
  let gHist = null;
  const sel = document.getElementById("sel-titulo");
  const desenharTitulo = async (id, rolar = false) => {
    const t = await dados(`dados/tesouro/${id}.json`).catch(() => null);
    if (!t) { document.getElementById("gj-hist").innerHTML = `<p class="sub">Histórico indisponível para este título.</p>`; return; }
    sel.value = id;
    document.getElementById("titulo-hist").textContent = `Taxa × preço · ${t.tipo} ${dataBR(t.vencimento)} — oficial`;
    if (gHist) { gHist.dispose(); graficos.splice(graficos.indexOf(gHist), 1); }
    gHist = grafico(document.getElementById("gj-hist"), { xTempo: true, eixoEsq: "preco", eixoDir: "pctPronto", series: [
      { nome: "PU compra (R$)", valores: t.datas.map((d, i) => [d, t.pu_compra[i] || null]), tipo: "line", cor: COR.azul },
      { nome: "Taxa compra (% a.a.)", valores: t.datas.map((d, i) => [d, t.taxa_compra[i] || null]), tipo: "line", eixo: "dir", cor: COR.ambar }] });
    if (rolar) document.getElementById("painel-titulo").scrollIntoView({ behavior: "smooth", block: "center" });
  };
  sel.addEventListener("change", () => desenharTitulo(sel.value));
  document.getElementById("tab-tit").addEventListener("click", (ev) => {
    const tr = ev.target.closest("[data-id]"); if (tr) desenharTitulo(tr.dataset.id, true);
  });
  // começa no IPCA+ mais longo sem cupom (ou no primeiro da lista)
  const ipcaLongo = tes.titulos.filter((t) => t.tipo === "Tesouro IPCA+").slice(-1)[0];
  if (sel.options.length) desenharTitulo(ipcaLongo ? ipcaLongo.id : sel.options[0].value);
}

/* ============ Agenda ============ */
const CATEGORIAS_AGENDA = {
  copom: ["Copom", COR.ambar], inflacao: ["Inflação", COR.vermelho], atividade: ["Atividade", COR.azul],
  trabalho: ["Emprego", COR.verde], bc: ["Banco Central", COR.ciano],
};
const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function linhaAgenda(e) {
  const [nome, cor] = CATEGORIAS_AGENDA[e.categoria] || CATEGORIAS_OFF[e.categoria] || [e.categoria, COR.cinza];
  const d = new Date(`${e.data}T12:00:00`);
  return `<tr><td>${dataBR(e.data)} <span class="sub">${DIAS_SEMANA[d.getDay()]}</span></td>
    <td style="text-align:left"><span style="color:${cor}">●</span> ${esc(nome)}</td>
    <td style="text-align:left;white-space:normal">${esc(e.evento)}${e.detalhe ? `<div class="sub" style="font-size:11px">${esc(e.detalhe)}</div>` : ""}</td>
    <td class="sub">${esc(e.fonte)}</td></tr>`;
}

function tabelaAgenda(agenda, dias, filtro = "todos") {
  if (!agenda || !agenda.eventos) return `<p class="sub">Agenda indisponível.</p>`;
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const limite = new Date(hoje); limite.setDate(limite.getDate() + dias);
  const lista = agenda.eventos.filter((e) => {
    const d = new Date(`${e.data}T12:00:00`);
    return d >= hoje && d <= limite && (filtro === "todos" || e.categoria === filtro);
  });
  if (!lista.length) return `<p class="sub">Nenhum evento no período.</p>`;
  return `<div class="rolagem rolagem-y"><table class="tabela"><tr><th>Data</th><th style="text-align:left">Tipo</th>
    <th style="text-align:left">Evento</th><th>Fonte</th></tr>${lista.map(linhaAgenda).join("")}</table></div>`;
}

const dataHoraBR = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)} ${iso.slice(11, 16)}` : "—");

function listaNoticias(itens, maximo = 300) {
  if (!itens.length) return `<p class="sub">Nenhuma manchete no período.</p>`;
  return `<div class="rolagem rolagem-y"><table class="tabela">
    ${itens.slice(0, maximo).map((n) => `<tr><td class="sub">${dataHoraBR(n.data)}</td>
      <td style="text-align:left;white-space:normal"><a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.titulo)}</a>
        ${(n.empresas || []).map((id) => `<a class="etiqueta" href="#/on/empresa/${esc(id)}">${esc(id)}</a>`).join("")}</td>
      <td class="sub">${esc(n.fonte)}${n.tipo === "mercado" ? "" : ' <span class="etiqueta">oficial</span>'}</td></tr>`).join("")}</table></div>`;
}

// lado: "on" (Brasil), "off" (exterior) ou "cons" (os dois)
async function paginaNoticias(lado = "on") {
  const quer = (l) => lado === "cons" || lado === l;
  const [nOn, aOn, nOff, aOff] = await Promise.all([
    quer("on") ? dados("dados/noticias.json").catch(() => null) : null, quer("on") ? dados("dados/agenda.json").catch(() => null) : null,
    quer("off") ? dados("dados/noticias_offshore.json").catch(() => null) : null, quer("off") ? dados("dados/agenda_offshore.json").catch(() => null) : null,
  ]);
  const marcar = (n, origem) => ((n && n.itens) || []).map((i) => ({ ...i, origem, tipo: i.tipo || "oficial" }));
  const itens = [...marcar(nOn, "Brasil"), ...marcar(nOff, "Mundo")].sort((a, b) => b.data.localeCompare(a.data));
  const agenda = { eventos: [...((aOn && aOn.eventos) || []), ...((aOff && aOff.eventos) || [])].sort((a, b) => a.data.localeCompare(b.data)) };
  const categorias = { ...(quer("on") ? CATEGORIAS_AGENDA : {}), ...(quer("off") ? CATEGORIAS_OFF : {}) };
  const fontes = (tipo) => [...new Set(itens.filter((n) => n.tipo === tipo).map((n) => n.fonte))].sort();
  const filtros = [["todas", "Todas"], ["tipo:mercado", "Mercado"], ["tipo:oficial", "Oficiais"]];
  let filtro = "tipo:mercado", janela = 30, categoria = "todos", editoria = "todas", origem = "tudo";
  // Consolidado: botões para separar as notícias do Brasil e do Mundo
  const ORIGENS = [["tudo", "Tudo"], ["Brasil", "Brasil"], ["Mundo", "Mundo"]];
  const EDITORIAS = [["todas", "Todas"], ["politica", "Política"], ["economia", "Economia e finanças"], ["empresas", "Empresas"]];
  const comEditoria = lado !== "off";
  const titulo = { on: "Agenda e notícias", off: "Agenda e notícias", cons: "Agenda e notícias" }[lado];
  const jornais = { on: "Valor Econômico, Folha, Estadão, Brazil Journal e InfoMoney", off: "WSJ, Financial Times, CNBC, MarketWatch, The Guardian e BBC",
    cons: "jornais do Brasil e do exterior" }[lado];
  const oficiais = { on: "Banco Central, IBGE, CVM e Agência Brasil", off: "Federal Reserve e BCE", cons: "Banco Central, IBGE, CVM, Agência Brasil, Fed e BCE" }[lado];
  // Agenda em cima e notícias embaixo, cada uma na largura toda e mais alta (Brasil, Mundo e Consolidado)
  const painelNoticias = `
      <div class="painel"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">Notícias</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${lado === "cons" ? `<div class="seletor seletor-editoria" id="filtro-origem">${ORIGENS.map(([k, r]) => `<button data-k="${k}" class="${k === origem ? "ativo" : ""}">${r}</button>`).join("")}</div>` : ""}
        ${comEditoria ? `<div class="seletor seletor-editoria" id="filtro-editoria">${EDITORIAS.map(([k, r]) => `<button data-k="${k}" class="${k === editoria ? "ativo" : ""}">${r}</button>`).join("")}</div>` : ""}</div></div>
        <div class="seletor" id="filtro-fonte" style="margin-bottom:8px">${filtros.map(([k, r]) => `<button data-k="${k}" class="${k === filtro ? "ativo" : ""}">${r}</button>`).join("")}
          ${[...fontes("mercado"), ...fontes("oficial")].map((f) => `<button data-k="fonte:${esc(f)}">${esc(f)}</button>`).join("")}</div>
        <div id="lista-noticias"></div>
        <div class="nota">Mercado: últimos 7 dias. Oficiais: últimas semanas. Sempre da mais recente para a mais antiga. O texto completo fica no site de cada
          fonte (alguns jornais exigem assinatura). Editoria: a seção do jornal de onde veio a manchete; manchete de economia que cita uma empresa
          da lista vai para Empresas. Etiquetas: empresas da lista citadas na manchete.</div></div>`;
  const painelAgenda = `
      <div class="painel"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">Agenda</h2>
        <div class="seletor" id="janela-ag">${[[14, "2 sem."], [30, "1 mês"], [90, "3 meses"], [400, "Tudo"]].map(([d, r]) => `<button data-d="${d}" class="${d === janela ? "ativo" : ""}">${r}</button>`).join("")}</div></div>
        <div class="seletor" id="filtro-ag" style="margin-bottom:8px">
          <button data-k="todos" class="ativo">Todos</button>
          ${Object.entries(categorias).map(([k, [n, c]]) => `<button data-k="${k}"><span style="color:${c}">●</span> ${n}</button>`).join("")}
        </div>
        <div id="tab-agenda"></div>
        <div class="nota">Datas oficiais${quer("on") ? " do Banco Central, IBGE e FGV" : ""}${lado === "cons" ? " e" : ""}${quer("off") ? " do Fed, do BCE, do FRED (divulgações dos EUA) e do Eurostat" : ""}; podem mudar.
          Horários convertidos para Brasília.</div></div>`;
  app.innerHTML = `
    <div class="cabecalho"><div><h1>${titulo}</h1><div class="sub">Notícias de mercado (${jornais}) e oficiais (${oficiais}) · só a manchete, com link para a fonte</div></div></div>
    ${lado !== "off" ? abasNoticiasOn("", await eleicoesAtivas()) : ""}
    <div class="grade grade-empilhada">${painelAgenda}${painelNoticias}</div>`;
  const passa = (n) => {
    if (lado === "cons" && origem !== "tudo" && n.origem !== origem) return false;
    if (comEditoria && editoria !== "todas" && (n.categoria || "economia") !== editoria) return false;
    if (filtro === "todas") return true;
    const [campo, valor] = filtro.split(":");
    return n[campo] === valor;
  };
  const desenharNoticias = () => (document.getElementById("lista-noticias").innerHTML = listaNoticias(itens.filter(passa)));
  const desenharAgenda = () => (document.getElementById("tab-agenda").innerHTML = tabelaAgenda(agenda, janela, categoria));
  const seletor = (id, aoEscolher) => document.getElementById(id).addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    document.querySelectorAll(`#${id} button`).forEach((x) => x.classList.toggle("ativo", x === b));
    aoEscolher(b);
  });
  seletor("filtro-fonte", (b) => { filtro = b.dataset.k; desenharNoticias(); });
  if (comEditoria) seletor("filtro-editoria", (b) => { editoria = b.dataset.k; desenharNoticias(); });
  if (lado === "cons") seletor("filtro-origem", (b) => { origem = b.dataset.k; desenharNoticias(); });
  seletor("filtro-ag", (b) => { categoria = b.dataset.k; desenharAgenda(); });
  seletor("janela-ag", (b) => { janela = Number(b.dataset.d); desenharAgenda(); });
  desenharNoticias();
  desenharAgenda();
}

/* ============ Downloads ============ */
async function paginaDownloads() {
  app.innerHTML = `
    <div class="cabecalho"><div><h1>Downloads</h1><div class="sub">Planilhas atualizadas todo dia, com o histórico completo</div></div></div>
    <div class="grade" style="margin-bottom:14px">
      <div class="painel"><h2>Macro</h2><p class="sub" style="line-height:1.6">Uma aba por grupo de gráficos: inflação (IPCA, IGP-M, INCC, médias de 3 meses anualizadas),
        núcleos do IPCA, PIB trimestral e anual, IBC-Br, Selic e juro real, CDI e câmbio diários e expectativas do Focus.</p>
        <a class="botao" href="downloads/macro.xlsx" download>Baixar macro.xlsx</a></div>
      <div class="painel"><h2>Juros</h2><p class="sub" style="line-height:1.6">Curva DI x Pré e DI x IPCA (B3) nas datas de comparação, curvas do Tesouro,
        títulos à venda e o histórico diário de taxa e preço de cada título do Tesouro Direto.</p>
        <a class="botao" href="downloads/juros.xlsx" download>Baixar juros.xlsx</a></div>
      <div class="painel"><h2>Dados operacionais</h2><p class="sub" style="line-height:1.6">Energia elétrica (ONS), petróleo, gás e combustíveis (ANP),
        emplacamentos (Fenabrave) e commodities exportadas (Comex Stat), uma linha por mês e indicador, com unidade, fonte e data da coleta.</p>
        <a class="botao" href="downloads/operacional.xlsx" download>Baixar operacional.xlsx</a></div>
      <div class="painel"><h2>Fundos imobiliários</h2><p class="sub" style="line-height:1.6">Planilhão dos FIIs de tijolo (preço, P/VP, DY 12m, patrimônio,
        liquidez, vacância e inadimplência) e medianas por segmento. A planilha de cada fundo está na página dele.</p>
        <a class="botao" href="downloads/fiis.xlsx" download>Baixar fiis.xlsx</a></div>
    </div>
    <div class="nota" style="margin-bottom:14px">Cada gráfico do site também tem o botão ⤓, que baixa a série daquele gráfico em CSV (abre direto no Excel).</div>
    <div class="cabecalho"><div><h2 style="margin:0">Empresas</h2><div class="sub">Excel padrão de cada empresa: Cadastro, Demonstrações, Indicadores (LTM) e Dividendos, com histórico completo desde 2011</div></div>
      <input class="filtro" id="filtro" placeholder="buscar por nome ou ticker"></div>
    <div class="painel"><div class="rolagem"><table class="tabela"><thead><tr><th>Papel</th><th>Empresa</th><th>Último período</th><th></th></tr></thead><tbody></tbody></table></div></div>`;
  const corpo = app.querySelector("tbody");
  const desenhar = (f = "") => {
    const q = f.trim().toUpperCase();
    corpo.innerHTML = INDICE.filter((e) => !q || e.nome.toUpperCase().includes(q) || e.tickers.some((t) => t.includes(q)))
      .map((e) => `<tr><td>${esc(e.tickers.join(" / "))}</td><td>${esc(e.nome)}</td><td>${dataBR(e.ultimo_periodo)}</td>
        <td><a class="botao" href="downloads/${encodeURIComponent(e.id)}.xlsx" download>Baixar Excel</a></td></tr>`).join("");
  };
  desenhar();
  document.getElementById("filtro").addEventListener("input", (ev) => desenhar(ev.target.value));
}

/* ============ Offshore ============ */
const PLANO_OFFSHORE = {
  empresas: ["Empresas", "Empresas estrangeiras para comparação setorial.", [
    ["Comparáveis estrangeiras", "Receita, margens, endividamento e retorno de empresas listadas nos EUA.", "SEC EDGAR (balanços XBRL, API oficial)"]]],
};
const CATEGORIAS_OFF = { fed: ["Fed", COR.verde], bce: ["BCE", COR.roxo], eua: ["EUA (dados)", COR.azul], europa: ["Europa (dados)", COR.ciano] };
const SUBS_MACRO_OFF = [["global", "Global"], ["mercados", "Mercados"], ["eua", "Estados Unidos"], ["euro", "Europa (Zona do Euro)"], ["china", "China"]];
// Abas internas de cada país (mesma organização da seção Brasil)
const ABAS_PAIS_OFF = [["atividade", "Atividade"], ["inflacao", "Inflação"], ["emprego", "Emprego"], ["monetaria", "Política monetária"]];
let ABA_PAIS_OFF = "atividade";

function desenharPaisOff(pais, off, cab, abas, mundo = null) {
  const B = off.bls || {}, R = off.fred || {}, F = off.fed || {}, E = off.bce || {}, Z = off.eurostat || {};
  const C = (mundo && mundo.china) || {};
  const u = (x) => ultimo(x);
  const mes = (x) => (u(x).data ? `${MESES[Number(u(x).data.slice(5, 7)) - 1]}/${u(x).data.slice(2, 4)}` : "");
  const tri = (x) => (u(x).data ? `${Math.ceil(Number(u(x).data.slice(5, 7)) / 3)}º tri/${u(x).data.slice(0, 4)}` : "");
  const t = (anos = 10, extra = {}) => ({ xTempo: true, inicioTempo: desde(anos), deslizante: true, eixoEsq: "pctPronto", ...extra });
  const meta = (x, v, nome) => ({ nome, valores: x && x.datas ? x.datas.map((d) => [d, v]) : [], tipo: "line", cor: COR.cinza, tracejado: true });
  const semFred = pais === "eua" && !off.fred;
  // cada aba: { fonte, cartoes, graficos: [{ id, t, info, largo, op }] }
  const D = pais === "china" ? {
    atividade: { fonte: "OCDE (dados do NBS)",
      cartoes: [cartao("PIB contra um ano antes", pctPronto(u(C.pib_12m).valor, 1), tri(C.pib_12m)), cartao("PIB tri/tri (dessaz.)", pctPronto(u(C.pib_tri).valor, 1), tri(C.pib_tri)),
        cartao("Exportações 12m", pctPronto(u(C.exportacoes_12m).valor, 1), `em dólares · ${mes(C.exportacoes_12m)}`), cartao("Importações 12m", pctPronto(u(C.importacoes_12m).valor, 1), mes(C.importacoes_12m)),
        cartao("Indicador antecedente", u(C.antecedente).valor != null ? num(u(C.antecedente).valor, 1) : "—", `OCDE · 100 = tendência · ${mes(C.antecedente)}`)],
      graficos: [
        { t: "PIB", info: "pib_china", op: t(10, { eixoDir: "pctPronto", series: [
          { nome: "Tri/tri (dessaz.)", valores: Pares(C.pib_tri), cor: COR.azul }, { nome: "Contra o mesmo tri do ano anterior", valores: Pares(C.pib_12m), tipo: "line", eixo: "dir", cor: COR.ambar }] }) },
        { t: "Comércio exterior: exportações e importações (12 meses, em dólares)", info: "comercio_china", op: t(10, { series: [
          { nome: "Exportações", valores: Pares(C.exportacoes_12m), tipo: "line", cor: COR.verde }, { nome: "Importações", valores: Pares(C.importacoes_12m), tipo: "line", cor: COR.vermelho }] }) },
        { t: "Produção industrial e varejo (12 meses) — série interrompida", info: "descontinuada_china", aviso: true, op: t(3, { series: [
          { nome: "Valor adicionado da indústria", valores: Pares(C.producao_12m), tipo: "line", cor: COR.azul },
          { nome: "Vendas no varejo", valores: Pares(C.varejo_12m), tipo: "line", cor: COR.verde }] }) },
        { t: "Indicador antecedente e confiança", info: "antecedente_china", op: t(10, { eixoEsq: "numero", eixoDir: "numero", series: [
          { nome: "Indicador antecedente (OCDE, 100 = tendência)", valores: Pares(C.antecedente), tipo: "line", cor: COR.ambar },
          { nome: "Confiança do consumidor", valores: Pares(C.confianca_consumidor), tipo: "line", eixo: "dir", cor: COR.azul },
          { nome: "Confiança das empresas (saldo)", valores: Pares(C.confianca_empresas), tipo: "line", eixo: "dir", cor: COR.verde, tracejado: true }] }) }] },
    inflacao: { fonte: "OCDE (dados do NBS)",
      cartoes: [cartao("CPI 12 meses", pctPronto(u(C.cpi_12m).valor, 1), `meta do governo ~3% · ${mes(C.cpi_12m)}`), cartao("CPI no mês", pctPronto(u(C.cpi_mensal).valor, 1), mes(C.cpi_mensal))],
      graficos: [{ t: "Inflação ao consumidor (CPI)", info: "cpi_china", largo: true, op: t(10, { eixoDir: "pctPronto", series: [
        { nome: "Mensal", valores: Pares(C.cpi_mensal), cor: COR.azul }, { nome: "12 meses", valores: Pares(C.cpi_12m), tipo: "line", eixo: "dir", cor: COR.vermelho }] }) }] },
    emprego: { fonte: "NBS via DBnomics (série interrompida)",
      cartoes: [cartao("Desemprego urbano", pctPronto(u(C.desemprego).valor, 1), `último dado: ${mes(C.desemprego)}`),
        cartao("Desemprego 16–24 anos", pctPronto(u(C.desemprego_jovens).valor, 1), `último dado: ${mes(C.desemprego_jovens)}`)],
      graficos: [{ t: "Desemprego urbano (pesquisa) — série interrompida", info: "descontinuada_china", aviso: true, largo: true, op: t(3, { series: [
        { nome: "Total", valores: Pares(C.desemprego), tipo: "line", cor: COR.vermelho },
        { nome: "16 a 24 anos (eixo direito)", valores: Pares(C.desemprego_jovens), tipo: "line", eixo: "dir", cor: COR.ambar }], eixoDir: "pctPronto" }) }] },
    monetaria: { fonte: "OCDE",
      cartoes: [cartao("Juros curtos (3 meses)", pctPronto(u(C.juros_curto).valor), `interbancário · ${mes(C.juros_curto)}`), cartao("Juros longos (10 anos)", pctPronto(u(C.juros_longo).valor), mes(C.juros_longo)),
        cartao("Câmbio", u(C.cambio).valor != null ? `¥ ${num(u(C.cambio).valor, 2)}` : "—", `yuans por dólar · ${mes(C.cambio)}`)],
      graficos: [
        { t: "Juros: curto (interbancário 3 meses) e longo (10 anos)", info: "juros_china", op: t(10, { series: [
          { nome: "Curto prazo (3 meses)", valores: Pares(C.juros_curto), tipo: "line", cor: COR.ambar }, { nome: "Longo prazo (10 anos)", valores: Pares(C.juros_longo), tipo: "line", cor: COR.azul }] }) },
        { t: "Câmbio: yuans por dólar", info: "cambio_china", op: t(10, { eixoEsq: "preco", series: [
          { nome: "CNY por US$", valores: Pares(C.cambio), tipo: "line", cor: COR.verde }] }) }] },
  } : pais === "eua" ? {
    atividade: { fonte: "FRED (BEA, Fed, Census, Universidade de Michigan)",
      cartoes: [cartao("PIB tri/tri anualizado", pctPronto(u(R.pib_tri_anual).valor, 1), tri(R.pib_tri_anual)),
        cartao("PIB contra um ano antes", pctPronto(u(R.pib_12m).valor, 1), tri(R.pib_12m)),
        cartao("Produção industrial 12m", pctPronto(u(R.producao_12m).valor, 1), mes(R.producao_12m)),
        cartao("Varejo 12m", pctPronto(u(R.varejo_12m).valor, 1), mes(R.varejo_12m)),
        cartao("Confiança do consumidor", u(R.confianca).valor != null ? num(u(R.confianca).valor, 1) : "—", `Michigan · ${mes(R.confianca)}`)],
      graficos: [
        { t: "PIB real", info: "pib_eua", op: t(10, { eixoDir: "pctPronto", series: [
          { nome: "Tri/tri anualizado (dessaz.)", valores: Pares(R.pib_tri_anual), cor: COR.azul },
          { nome: "Contra o mesmo tri do ano anterior", valores: Pares(R.pib_12m), tipo: "line", eixo: "dir", cor: COR.ambar }] }) },
        { t: "Produção industrial", info: "producao_eua", op: t(10, { eixoDir: "pctPronto", series: [
          { nome: "Mensal (dessaz.)", valores: Pares(R.producao_mensal), cor: COR.azul },
          { nome: "12 meses", valores: Pares(R.producao_12m), tipo: "line", eixo: "dir", cor: COR.ambar }] }) },
        { t: "Vendas no varejo (nominal)", info: "varejo_eua", op: t(10, { eixoDir: "pctPronto", series: [
          { nome: "Mensal (dessaz.)", valores: Pares(R.varejo_mensal), cor: COR.azul },
          { nome: "12 meses", valores: Pares(R.varejo_12m), tipo: "line", eixo: "dir", cor: COR.ambar }] }) },
        { t: "Confiança do consumidor (Universidade de Michigan)", info: "confianca_eua", op: t(10, { eixoEsq: "numero", series: [
          { nome: "Índice de sentimento do consumidor", valores: Pares(R.confianca), tipo: "line", cor: COR.verde }] }) }] },
    inflacao: { fonte: "BLS (CPI) e FRED (PCE, do BEA)",
      cartoes: [cartao("CPI 12 meses", pctPronto(u(B.cpi_12m).valor), mes(B.cpi_12m)), cartao("Núcleo do CPI 12m", pctPronto(u(B.cpi_nucleo_12m).valor), mes(B.cpi_nucleo_12m)),
        cartao("PCE 12 meses", pctPronto(u(R.pce_12m).valor), `meta do Fed 2% · ${mes(R.pce_12m)}`), cartao("Núcleo do PCE 12m", pctPronto(u(R.pce_nucleo_12m).valor), mes(R.pce_nucleo_12m))],
      graficos: [
        { t: "Inflação ao consumidor (CPI)", info: "cpi_eua", op: t(10, { eixoDir: "pctPronto", series: [
          { nome: "Mensal (dessaz.)", valores: Pares(B.cpi_mensal), cor: COR.azul }, { nome: "12 meses", valores: Pares(B.cpi_12m), tipo: "line", eixo: "dir", cor: COR.vermelho },
          { nome: "Núcleo 12 meses", valores: Pares(B.cpi_nucleo_12m), tipo: "line", eixo: "dir", cor: COR.ambar, tracejado: true }] }) },
        { t: "Inflação do PCE (a medida da meta do Fed)", info: "pce_eua", op: t(10, { eixoDir: "pctPronto", series: [
          { nome: "Mensal", valores: Pares(R.pce_mensal), cor: COR.azul }, { nome: "12 meses", valores: Pares(R.pce_12m), tipo: "line", eixo: "dir", cor: COR.vermelho },
          { nome: "Núcleo 12 meses", valores: Pares(R.pce_nucleo_12m), tipo: "line", eixo: "dir", cor: COR.ambar, tracejado: true }] }) },
        { t: "Núcleos em 12 meses: CPI × PCE e a meta de 2%", info: "pce_eua", largo: true, op: t(10, { series: [
          { nome: "Núcleo do CPI", valores: Pares(B.cpi_nucleo_12m), tipo: "line", cor: COR.vermelho },
          { nome: "Núcleo do PCE", valores: Pares(R.pce_nucleo_12m), tipo: "line", cor: COR.ambar }, meta(R.pce_nucleo_12m, 2, "Meta do Fed (2%)")] }) }] },
    emprego: { fonte: "BLS",
      cartoes: [cartao("Desemprego", pctPronto(u(B.desemprego).valor, 1), mes(B.desemprego)),
        cartao("Payroll (vagas no mês)", u(B.payroll_var).valor != null ? `${num(u(B.payroll_var).valor, 0)} mil` : "—", mes(B.payroll_var))],
      graficos: [
        { t: "Payroll: vagas criadas no mês (mil)", info: "emprego_eua", op: t(5, { eixoEsq: "numero", series: [
          { nome: "Payroll (mil vagas)", valores: Pares(B.payroll_var), cor: COR.verde }] }) },
        { t: "Taxa de desemprego", info: "emprego_eua", op: t(10, { series: [
          { nome: "Desemprego (dessaz.)", valores: Pares(B.desemprego), tipo: "line", cor: COR.vermelho }] }) }] },
    monetaria: { fonte: "Fed de Nova York, BLS e FRED",
      cartoes: [cartao("Fed Funds (meta)", `${pctPronto(u(F.meta_min).valor)}–${pctPronto(u(F.meta_max).valor)}`, "banda definida pelo FOMC"),
        cartao("Fed Funds efetivo", pctPronto(u(F.effr).valor), dataBR(u(F.effr).data)), cartao("SOFR", pctPronto(u(F.sofr).valor), dataBR(u(F.sofr).data)),
        cartao("Juro real (núcleo do PCE)", (() => { const j = R.pce_nucleo_12m ? juroReal(F.meta_max, R.pce_nucleo_12m) : []; return j.length ? pctPronto(j[j.length - 1][1], 1) : "—"; })(), "teto da banda ÷ núcleo do PCE 12m")],
      graficos: [
        { t: "Fed Funds: banda da meta, efetivo e SOFR", info: "fed_funds", op: t(10, { degrau: true, series: [
          { nome: "Teto da banda", valores: ateHoje(F.meta_max), tipo: "line", cor: COR.vermelho }, { nome: "Piso da banda", valores: ateHoje(F.meta_min), tipo: "line", cor: COR.azul },
          { nome: "Fed Funds efetivo", valores: Pares(F.effr), tipo: "line", cor: COR.ambar }, { nome: "SOFR", valores: Pares(F.sofr), tipo: "line", cor: COR.cinza, tracejado: true }] }) },
        { t: "Juro real ex-post", info: "juro_real_eua", op: t(10, { series: [
          { nome: "Teto da banda ÷ CPI 12m", valores: B.cpi_12m ? juroReal(F.meta_max, B.cpi_12m) : [], tipo: "line", cor: COR.vermelho },
          { nome: "Teto da banda ÷ núcleo do PCE 12m", valores: R.pce_nucleo_12m ? juroReal(F.meta_max, R.pce_nucleo_12m) : [], tipo: "line", cor: COR.ambar }] }) }] },
  } : {
    atividade: { fonte: "Eurostat",
      cartoes: [cartao("PIB tri/tri", pctPronto(u(Z.pib_tri).valor, 1), tri(Z.pib_tri)), cartao("PIB contra um ano antes", pctPronto(u(Z.pib_12m).valor, 1), tri(Z.pib_12m)),
        cartao("Produção industrial 12m", pctPronto(u(Z.producao_12m).valor, 1), mes(Z.producao_12m)), cartao("Varejo 12m (volume)", pctPronto(u(Z.varejo_12m).valor, 1), mes(Z.varejo_12m))],
      graficos: [
        { t: "PIB", info: "pib_euro", op: t(10, { eixoDir: "pctPronto", series: [
          { nome: "Tri/tri (dessaz.)", valores: Pares(Z.pib_tri), cor: COR.azul }, { nome: "Contra o mesmo tri do ano anterior", valores: Pares(Z.pib_12m), tipo: "line", eixo: "dir", cor: COR.ambar }] }) },
        { t: "Produção industrial (sem construção)", info: "producao_euro", op: t(10, { eixoDir: "pctPronto", series: [
          { nome: "Mensal (dessaz.)", valores: Pares(Z.producao_mensal), cor: COR.azul }, { nome: "12 meses (ajustado por dias úteis)", valores: Pares(Z.producao_12m), tipo: "line", eixo: "dir", cor: COR.ambar }] }) },
        { t: "Vendas no varejo (volume)", info: "varejo_euro", largo: true, op: t(10, { eixoDir: "pctPronto", series: [
          { nome: "Mensal (dessaz.)", valores: Pares(Z.varejo_mensal), cor: COR.azul }, { nome: "12 meses (ajustado por dias úteis)", valores: Pares(Z.varejo_12m), tipo: "line", eixo: "dir", cor: COR.ambar }] }) }] },
    inflacao: { fonte: "Eurostat",
      cartoes: [cartao("HICP 12 meses", pctPronto(u(Z.hicp_12m).valor, 1), `meta do BCE 2% · ${mes(Z.hicp_12m)}`),
        cartao("Núcleo 12m", pctPronto(u(Z.hicp_nucleo_12m).valor, 1), "sem energia, alimentos, álcool e fumo"), cartao("Serviços 12m", pctPronto(u(Z.hicp_servicos_12m).valor, 1), mes(Z.hicp_servicos_12m))],
      graficos: [
        { t: "Inflação (HICP) — 12 meses", info: "hicp", largo: true, op: t(10, { series: [
          { nome: "Cheio", valores: Pares(Z.hicp_12m), tipo: "line", cor: COR.vermelho }, { nome: "Núcleo", valores: Pares(Z.hicp_nucleo_12m), tipo: "line", cor: COR.ambar },
          { nome: "Serviços", valores: Pares(Z.hicp_servicos_12m), tipo: "line", cor: COR.ciano, tracejado: true }, meta(Z.hicp_12m, 2, "Meta do BCE (2%)")] }) }] },
    emprego: { fonte: "Eurostat",
      cartoes: [cartao("Desemprego", pctPronto(u(Z.desemprego).valor, 1), mes(Z.desemprego))],
      graficos: [{ t: "Taxa de desemprego", info: "desemprego_euro", largo: true, op: t(10, { series: [
        { nome: "Desemprego (dessaz.)", valores: Pares(Z.desemprego), tipo: "line", cor: COR.vermelho }] }) }] },
    monetaria: { fonte: "BCE e Eurostat",
      cartoes: [cartao("Taxa de depósito", pctPronto(u(E.deposito).valor), "a de referência hoje"), cartao("Refinanciamento (MRO)", pctPronto(u(E.refinanciamento).valor), ""),
        cartao("€STR", pctPronto(u(E.estr).valor), dataBR(u(E.estr).data)),
        cartao("Juro real", (() => { const j = Z.hicp_12m ? juroReal(E.deposito, Z.hicp_12m) : []; return j.length ? pctPronto(j[j.length - 1][1], 1) : "—"; })(), "depósito ÷ HICP 12m")],
      graficos: [
        { t: "Taxas do BCE e €STR", info: "bce_juros", op: t(10, { degrau: true, series: [
          { nome: "Refinanciamento (MRO)", valores: ateHoje(E.refinanciamento), tipo: "line", cor: COR.vermelho }, { nome: "Depósito", valores: ateHoje(E.deposito), tipo: "line", cor: COR.azul },
          { nome: "€STR", valores: Pares(E.estr), tipo: "line", cor: COR.ambar }] }) },
        { t: "Juro real ex-post", info: "juro_real_euro", op: t(10, { series: [
          { nome: "Depósito ÷ HICP 12m", valores: Z.hicp_12m ? juroReal(E.deposito, Z.hicp_12m) : [], tipo: "line", cor: COR.ambar },
          { nome: "Depósito ÷ núcleo 12m", valores: Z.hicp_nucleo_12m ? juroReal(E.deposito, Z.hicp_nucleo_12m) : [], tipo: "line", cor: COR.vermelho, tracejado: true }] }) }] },
  };
  if (!D[ABA_PAIS_OFF]) ABA_PAIS_OFF = "atividade";
  const a = D[ABA_PAIS_OFF];
  const nomePais = { eua: "Estados Unidos", euro: "Europa (Zona do Euro)", china: "China" }[pais];
  const abasPais = ABAS_PAIS_OFF.filter(([k]) => D[k]);
  app.innerHTML = `${cab("Mundo · Macro", `${nomePais}: ${a.fonte} (APIs oficiais)`)}${abas}
    <div class="seletor seletor-editoria" id="sub-pais" style="margin:-4px 0 12px">${abasPais.map(([k, n]) => `<button data-k="${k}" class="${k === ABA_PAIS_OFF ? "ativo" : ""}">${n}</button>`).join("")}</div>

    ${semFred && ["atividade", "inflacao"].includes(ABA_PAIS_OFF) ? `<div class="aviso">Aguardando a primeira coleta do FRED (chave cadastrada; os dados entram na próxima atualização).</div>` : ""}
    <div class="grade-cartoes">${a.cartoes.join("")}</div>
    <div class="grade">${a.graficos.map((g, i) => painelG(`gp-${i}`, g.t, g.info, g.aviso ? `<div class="aviso" style="margin-top:8px">Sem continuidade: esta série vem do espelho
      gratuito dos dados oficiais da China (NBS, via DBnomics), que guarda só 13 meses e não é atualizado desde fev/2026. Não há outra fonte oficial
      gratuita em dia; os valores servem como referência histórica.</div>` : "", g.largo ? "largo" : "")).join("")}</div>`;
  a.graficos.forEach((g, i) => grafico(document.getElementById(`gp-${i}`), g.op));
  document.getElementById("sub-pais").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    ABA_PAIS_OFF = b.dataset.k;
    limparGraficos();
    desenharPaisOff(pais, off, cab, abas, mundo);
  });
}

// ---------- Mundo → Macro → Global (FMI, World Economic Outlook) ----------
let IND_GLOBAL = "NGDP_RPCH";
function desenharGlobal(mundo, cab, abas) {
  const G = mundo.global || {};
  const inds = G.indicadores || {}, paises = G.paises || {};
  if (!inds[IND_GLOBAL]) IND_GLOBAL = Object.keys(inds)[0];
  const ind = inds[IND_GLOBAL];
  const ano = G.ano_corrente || new Date().getFullYear();
  const anosTab = [ano - 2, ano - 1, ano, ano + 1, ano + 2];
  // grupos como nos Juros (convenção dos índices de mercado: Coreia do Sul entre os emergentes; o FMI a trata como avançada)
  const GRUPOS_FMI = { desenvolvidos: ["USA", "EURO", "DEU", "FRA", "ITA", "JPN", "GBR", "CAN", "AUS", "CHE"],
    emergentes: ["BRA", "CHN", "IND", "MEX", "ARG", "CHL", "COL", "PER", "ZAF", "KOR", "IDN", "TUR", "SAU", "RUS"] };
  const NOMES_GRUPO = { desenvolvidos: "Desenvolvidos", emergentes: "Em desenvolvimento", mundo: "Mundo" };
  const anos = [...new Set(Object.values(ind.valores).flatMap((v) => Object.keys(v)))].sort();
  const regioes = ["WEOWORLD", "ADVEC", "OEMDC"];
  const linhaTab = (c, classe = "") => `<tr class="${classe}"><td style="text-align:left">${esc(paises[c])}</td>
    ${anosTab.map((a) => { const v = ind.valores[c][String(a)]; return `<td class="${a >= ano ? "sub" : ""}">${v == null ? "—" : num(v, ["NGDPD", "NGDPDPC"].includes(IND_GLOBAL) ? 0 : 1)}</td>`; }).join("")}</tr>`;
  const blocoTab = (titulo, codigos) => { const cs = codigos.filter((c) => paises[c] && ind.valores[c]); return cs.length
    ? `<tr><th colspan="${anosTab.length + 1}" style="text-align:left;color:var(--ambar)">${titulo}</th></tr>${cs.map((c) => linhaTab(c)).join("")}` : ""; };
  const botoes = `<div class="seletor" id="grupos-global">${Object.entries(NOMES_GRUPO).map(([k, n]) =>
    `<button data-k="${k}" class="${GRUPOS_ATIVOS[k] ? "ativo" : ""}" title="Mostrar ou tirar do gráfico os países do grupo">${n}</button>`).join("")}</div>`;
  app.innerHTML = `${cab("Mundo · Macro", "Global: FMI — World Economic Outlook (projeções revistas em abril e outubro)")}${abas}
    <div class="seletor seletor-editoria" id="ind-global" style="margin:-4px 0 12px">${Object.entries(inds).map(([k, v]) => `<button data-k="${k}" class="${k === IND_GLOBAL ? "ativo" : ""}">${esc(v.nome)}</button>`).join("")}</div>
    <div class="grade">
      <div class="painel largo" data-info="global_fmi"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">${esc(ind.nome)} — por país</h2>${botoes}</div>
        <div class="grafico alto" id="gg-linhas"></div><div class="nota">A partir de ${ano} (inclusive), projeções do FMI. Clique no nome de um país na legenda para tirá-lo do gráfico.</div></div>
      <div class="painel largo" data-info="global_fmi"><h2>${esc(ind.nome)} por país</h2><div class="rolagem"><table class="tabela">
        <tr><th style="text-align:left">País / região</th>${anosTab.map((a) => `<th>${a}${a >= ano ? '<br><span class="sub">projeção</span>' : ""}</th>`).join("")}</tr>
        ${regioes.filter((c) => ind.valores[c]).map((c) => linhaTab(c, "subtotal")).join("")}
        ${blocoTab("Desenvolvidos", GRUPOS_FMI.desenvolvidos)}${blocoTab("Em desenvolvimento", GRUPOS_FMI.emergentes)}
      </table></div><div class="nota">Fonte: FMI, World Economic Outlook (DataMapper). Zona do Euro, Mundo e grupos de países são agregados do próprio FMI.</div></div>
    </div>`;
  // PIB em US$ (bilhões) e PIB per capita (US$): eixo e caixa de valores em dólares; os demais indicadores são %
  const emDolar = ["NGDPD", "NGDPDPC"].includes(IND_GLOBAL), escala = IND_GLOBAL === "NGDPD" ? 1e9 : 1;
  MOEDA = emDolar ? "US$" : "R$";
  const desenharLinhas = () => {
    const el = document.getElementById("gg-linhas"); const antigo = echarts.getInstanceByDom(el);
    if (antigo) { graficos.splice(graficos.indexOf(antigo), 1); antigo.dispose(); }
    const series = ["desenvolvidos", "emergentes"].flatMap((gr) => GRUPOS_FMI[gr].map((c) => [gr, c])).filter(([, c]) => ind.valores[c])
      .map(([gr, c], j) => [gr, { nome: paises[c], valores: anos.map((a) => (ind.valores[c][a] == null ? null : ind.valores[c][a] * escala)), tipo: "line",
        cor: PALETA_GRAF[j % PALETA_GRAF.length], tracejado: gr === "emergentes" }])
      .filter(([gr]) => GRUPOS_ATIVOS[gr]).map(([, s]) => s);
    if (ind.valores.WEOWORLD && GRUPOS_ATIVOS.mundo) series.push({ nome: paises.WEOWORLD, valores: anos.map((a) => (ind.valores.WEOWORLD[a] == null ? null : ind.valores.WEOWORLD[a] * escala)), tipo: "line", cor: COR.texto });
    grafico(el, { rotulos: anos, eixoEsq: emDolar ? "reais" : "pctPronto", janela: 40, series });
    document.querySelectorAll("#grupos-global button").forEach((b) => b.classList.toggle("ativo", !!GRUPOS_ATIVOS[b.dataset.k]));
  };
  desenharLinhas();
  document.getElementById("grupos-global").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    const k = b.dataset.k;
    if (GRUPOS_ATIVOS[k] && Object.values(GRUPOS_ATIVOS).filter(Boolean).length === 1) return;  // pelo menos um grupo no gráfico
    GRUPOS_ATIVOS[k] = !GRUPOS_ATIVOS[k];
    desenharLinhas();
  });
  document.getElementById("ind-global").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    IND_GLOBAL = b.dataset.k; limparGraficos(); desenharGlobal(mundo, cab, abas);
  });
}

// ---------- Mundo → Macro → Mercados (FRED diário + Banco Mundial mensal) ----------
const ABAS_MERCADOS = [["acoes", "Ações e risco"], ["energia", "Petróleo e energia"], ["metais", "Metais e minério"], ["agricolas", "Agrícolas"], ["dolar", "Dólar e crédito"]];
let ABA_MERCADOS = "acoes";
const ESCOLHA_COMMODITY = {};
function desenharMercados(mundo, cab, abas) {
  const M = mundo.mercados || {}, K = mundo.commodities || {};
  const u = (x) => ultimo(x);
  const varia = (s, dias) => { const p = Pares(s); if (p.length < 2) return null; const fim = p[p.length - 1];
    const lim = new Date(`${fim[0]}T12:00:00`); lim.setDate(lim.getDate() - dias); const iso = lim.toISOString().slice(0, 10);
    const b = [...p].reverse().find(([d]) => d <= iso); return b ? fim[1] / b[1] - 1 : null; };
  const vtxt = (v) => (v == null ? "—" : `<span class="${classeSinal(v)}">${num(v * 100, 1)}%</span>`);
  const t = (anos, extra) => ({ xTempo: true, inicioTempo: desde(anos), deslizante: true, ...extra });
  const semFred = !mundo.mercados;
  const grupo = (g) => Object.entries(K).filter(([, v]) => v.grupo === g);
  // tabela + gráfico com botões para uma família de commodities do Banco Mundial
  const blocoCommodities = (g, titulo) => {
    const itens = grupo(g);
    if (!itens.length) return { html: `<p class="sub">Commodities indisponíveis.</p>`, desenhar: () => {} };
    const escolhida = ESCOLHA_COMMODITY[g] && K[ESCOLHA_COMMODITY[g]] ? ESCOLHA_COMMODITY[g] : itens[0][0];
    return {
      html: `<div class="painel largo" data-info="commodities"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">${titulo} — preço mensal</h2>
          <div class="seletor" id="sel-comm-${g}">${itens.map(([k, v]) => `<button data-k="${k}" class="${k === escolhida ? "ativo" : ""}">${esc(v.nome)}</button>`).join("")}</div></div>
          <div class="grafico alto" id="gk-${g}"></div></div>
        <div class="painel largo" data-info="commodities"><h2>${titulo} — último preço e variação</h2><div class="rolagem"><table class="tabela">
          <tr><th style="text-align:left">Produto</th><th>Unidade</th><th>Mês</th><th>Preço</th><th>1 mês</th><th>12 meses</th><th>5 anos</th></tr>
          ${itens.map(([, v]) => `<tr><td style="text-align:left">${esc(v.nome)}</td><td class="sub">${esc(v.unidade)}</td><td>${mesAno(u(v).data)}</td><td>${num(u(v).valor, 2)}</td>
            <td>${vtxt(varia(v, 31))}</td><td>${vtxt(varia(v, 365))}</td><td>${vtxt(varia(v, 5 * 365))}</td></tr>`).join("")}
        </table></div><div class="nota">Médias mensais em dólares — Banco Mundial, Commodity Price Data ("Pink Sheet"), atualizado no início de cada mês.</div></div>`,
      desenhar: () => {
        const v = K[escolhida];
        grafico(document.getElementById(`gk-${g}`), t(10, { eixoEsq: "preco", series: [{ nome: `${v.nome} (${v.unidade})`, valores: Pares(v), tipo: "line", cor: COR.ambar }] }));
        document.getElementById(`sel-comm-${g}`).addEventListener("click", (ev) => {
          const b = ev.target.closest("button"); if (!b) return;
          ESCOLHA_COMMODITY[g] = b.dataset.k; limparGraficos(); desenharMercados(mundo, cab, abas);
        });
      },
    };
  };
  const cartaoM = (rot, s, fmt, sub) => cartao(rot, u(s).valor != null ? fmt(u(s).valor) : "—", sub ?? `${dataBR(u(s).data)} · 12m ${varia(s, 365) == null ? "—" : `${num(varia(s, 365) * 100, 1)}%`}`);
  let corpo = "", depois = () => {};
  if (ABA_MERCADOS === "acoes") {
    corpo = `<div class="grade-cartoes">${cartaoM("S&P 500", M.sp500, (v) => num(v, 0))}${cartaoM("Nasdaq", M.nasdaq, (v) => num(v, 0))}${cartaoM("VIX", M.vix, (v) => num(v, 1), "volatilidade esperada do S&P 500")}</div>
      <div class="grade">${painelG("gm-acoes", "S&P 500 e Nasdaq", "acoes_eua")}${painelG("gm-vix", "VIX — volatilidade implícita do S&P 500", "vix")}</div>
      <div class="nota">Fechamento diário. O FRED só publica os últimos 10 anos do S&P 500 (licença da S&P Dow Jones Indices).</div>`;
    depois = () => {
      grafico(document.getElementById("gm-acoes"), t(5, { eixoEsq: "numero", eixoDir: "numero", series: [
        { nome: "S&P 500", valores: Pares(M.sp500), tipo: "line", cor: COR.azul }, { nome: "Nasdaq Composite (eixo direito)", valores: Pares(M.nasdaq), tipo: "line", eixo: "dir", cor: COR.ambar }] }));
      grafico(document.getElementById("gm-vix"), t(5, { eixoEsq: "numero", series: [{ nome: "VIX", valores: Pares(M.vix), tipo: "line", cor: COR.vermelho }] }));
    };
  } else if (ABA_MERCADOS === "energia") {
    const bloco = blocoCommodities("energia", "Energia");
    corpo = `<div class="grade-cartoes">${cartaoM("Brent", M.brent, (v) => `US$ ${num(v, 2)}`)}${cartaoM("WTI", M.wti, (v) => `US$ ${num(v, 2)}`)}
      ${K.gas_europa ? cartao("Gás natural Europa", `US$ ${num(u(K.gas_europa).valor, 2)}`, `por MMBtu · ${mesAno(u(K.gas_europa).data)}`) : ""}</div>
      <div class="grade">${painelG("gm-petroleo", "Petróleo Brent e WTI — diário (US$/barril)", "petroleo", "", "largo")}${bloco.html}</div>`;
    depois = () => {
      grafico(document.getElementById("gm-petroleo"), t(3, { eixoEsq: "preco", series: [
        { nome: "Brent", valores: Pares(M.brent), tipo: "line", cor: COR.ambar }, { nome: "WTI", valores: Pares(M.wti), tipo: "line", cor: COR.azul }] }));
      bloco.desenhar();
    };
  } else if (ABA_MERCADOS === "dolar") {
    corpo = `<div class="grade-cartoes">${cartaoM("Dólar global", M.dolar, (v) => num(v, 1), "índice amplo do Fed (jan/2006 = 100)")}
      ${cartaoM("Spread high yield", M.hy, (v) => `${num(v, 2)} p.p.`, "sobre Treasuries")}${cartaoM("Spread grau de investimento", M.ig, (v) => `${num(v, 2)} p.p.`, "sobre Treasuries")}
      ${cartaoM("Bitcoin", M.bitcoin, (v) => `US$ ${num(v, 0)}`)}</div>
      <div class="grade">${painelG("gm-dolar", "Dólar global — índice amplo do Fed", "dolar_global")}${painelG("gm-spread", "Spreads de crédito corporativo dos EUA (p.p. sobre Treasuries)", "spreads_credito")}
        ${painelG("gm-btc", "Bitcoin (US$)", "bitcoin", "", "largo")}</div>`;
    depois = () => {
      grafico(document.getElementById("gm-dolar"), t(10, { eixoEsq: "numero", series: [{ nome: "Índice amplo do dólar", valores: Pares(M.dolar), tipo: "line", cor: COR.verde }] }));
      grafico(document.getElementById("gm-spread"), t(10, { eixoEsq: "pctPronto", series: [
        { nome: "High yield", valores: Pares(M.hy), tipo: "line", cor: COR.vermelho }, { nome: "Grau de investimento", valores: Pares(M.ig), tipo: "line", cor: COR.azul }] }));
      grafico(document.getElementById("gm-btc"), t(5, { eixoEsq: "numero", series: [{ nome: "Bitcoin", valores: Pares(M.bitcoin), tipo: "line", cor: COR.ambar }] }));
    };
  } else {
    const bloco = blocoCommodities(ABA_MERCADOS, ABA_MERCADOS === "metais" ? "Metais e minério" : "Agrícolas");
    corpo = `<div class="grade">${bloco.html}</div>`;
    depois = bloco.desenhar;
  }
  app.innerHTML = `${cab("Mundo · Macro", "Mercados: FRED (diário) e Banco Mundial (mensal)")}${abas}
    <div class="seletor seletor-editoria" id="sub-mercados" style="margin:-4px 0 12px">${ABAS_MERCADOS.map(([k, n]) => `<button data-k="${k}" class="${k === ABA_MERCADOS ? "ativo" : ""}">${n}</button>`).join("")}</div>
    ${semFred && ["acoes", "energia", "dolar"].includes(ABA_MERCADOS) ? `<div class="aviso">Aguardando a primeira coleta do FRED (os dados diários entram na próxima atualização).</div>` : ""}
    ${corpo}`;
  depois();
  document.getElementById("sub-mercados").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    ABA_MERCADOS = b.dataset.k; limparGraficos(); desenharMercados(mundo, cab, abas);
  });
}
/* ============ Mundo → Empresas (S&P 500, SEC EDGAR) ============ */
let ORDEM_MUNDO = { campo: "peso", desc: true };
const COLUNAS_MUNDO = [
  ["peso", "Peso S&P", (v) => (v == null ? "—" : `${num(v, 2)}%`)], ["receita", "Receita LTM", (v) => usd(v)], ["lucro", "Lucro LTM", (v) => usd(v)],
  ["roe", "ROE", pct],
];
const usd = (v) => { const m = MOEDA; MOEDA = "US$"; const t = reais(v); MOEDA = m; return t; };
const ABAS_EMPRESAS_MUNDO = [["sp500", "S&P 500"], ["empresas", "Empresas"]];
let ABA_EMPRESAS_MUNDO = "sp500";
const PERIODO_SP = {};  // botão Anual / Trimestral de cada gráfico do S&P 500

async function paginaEmpresasMundo(aba) {
  if (ABAS_EMPRESAS_MUNDO.some(([k]) => k === aba)) ABA_EMPRESAS_MUNDO = aba;
  MOEDA = "US$";
  const [idx, sp] = await Promise.all([dados("dados/mundo_empresas.json").catch(() => null), dados("dados/sp500.json").catch(() => null)]);
  if (!idx || !idx.empresas || !idx.empresas.length) {
    app.innerHTML = `<div class="cabecalho"><div><h1>Mundo · Empresas</h1></div></div><p class="sub">As empresas do S&P 500 entram na próxima atualização.</p>`;
    return;
  }
  const abas = `<div class="seletor seletor-editoria" id="sub-sp" style="margin:0 0 12px">${ABAS_EMPRESAS_MUNDO.map(([k, n]) =>
    `<button data-k="${k}" class="${k === ABA_EMPRESAS_MUNDO ? "ativo" : ""}">${n}</button>`).join("")}</div>`;
  const ligarAbas = () => document.getElementById("sub-sp").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    location.hash = `#/off/empresas/${b.dataset.k}`;
  });
  if (ABA_EMPRESAS_MUNDO === "sp500") { desenharSP500(sp, idx, abas); ligarAbas(); return; }

  const setorDe = (e) => ((sp && sp.setores) || {})[e.id] || e.setor || "";
  const setores = [...new Set(idx.empresas.map(setorDe).filter(Boolean))].sort();
  app.innerHTML = `<div class="cabecalho"><div><h1>Mundo · Empresas</h1><div class="sub">${idx.empresas.length} empresas do S&P 500 (carteira do SPY de ${esc(idx.spy_em || "—")})
      · balanços da SEC (10-K e 10-Q) · valores em US$, últimos 12 meses</div></div></div>${abas}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <input class="filtro" id="busca-mundo" placeholder="Buscar por ticker ou nome (ex.: AAPL, Coca-Cola)">
      <select class="filtro" id="setor-mundo" style="max-width:320px"><option value="">Todos os setores</option>${setores.map((s) => `<option>${esc(s)}</option>`).join("")}</select></div>
    <div class="painel" data-info="empresas_mundo"><div class="rolagem rolagem-y" style="max-height:75vh"><table class="tabela" id="tab-mundo"></table></div>
      <div class="nota">Clique no título da coluna para ordenar e na linha para abrir a empresa. Receita e lucro dos últimos 12 meses (soma dos 4 trimestres dos 10-Q/10-K).
        Setor: atividade informada à SEC (SIC) agrupada nos 11 setores do mercado, com ajuste das empresas conhecidas em que o SIC destoa — aproximação da classificação GICS, que é paga.</div></div>`;
  const desenhar = () => {
    const q = document.getElementById("busca-mundo").value.trim().toLowerCase(), setor = document.getElementById("setor-mundo").value;
    const lista = idx.empresas.filter((e) => (!q || e.id.toLowerCase().includes(q) || (e.nome || "").toLowerCase().includes(q)) && (!setor || setorDe(e) === setor))
      .sort((a, b) => { const x = a[ORDEM_MUNDO.campo], y = b[ORDEM_MUNDO.campo]; if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * (ORDEM_MUNDO.desc ? -1 : 1); });
    document.getElementById("tab-mundo").innerHTML = `<tr><th style="text-align:left">Empresa</th><th style="text-align:left">Setor</th>
      ${COLUNAS_MUNDO.map(([k, r]) => `<th data-ordem="${k}" style="cursor:pointer">${r}${ORDEM_MUNDO.campo === k ? (ORDEM_MUNDO.desc ? " ▾" : " ▴") : ""}</th>`).join("")}</tr>
      ${lista.map((e) => `<tr class="clicavel" data-id="${esc(e.id)}"><td style="text-align:left"><b>${esc(e.id)}</b> <span class="sub">${esc(e.nome)}</span></td>
        <td style="text-align:left;white-space:normal" class="sub">${esc(setorDe(e))}</td>${COLUNAS_MUNDO.map(([k, , f]) => `<td>${f(e[k])}</td>`).join("")}</tr>`).join("")}`;
  };
  document.getElementById("busca-mundo").addEventListener("input", desenhar);
  document.getElementById("setor-mundo").addEventListener("change", desenhar);
  document.getElementById("tab-mundo").addEventListener("click", (ev) => {
    const th = ev.target.closest("[data-ordem]");
    if (th) { const k = th.dataset.ordem; ORDEM_MUNDO = { campo: k, desc: ORDEM_MUNDO.campo === k ? !ORDEM_MUNDO.desc : true }; desenhar(); return; }
    const tr = ev.target.closest("[data-id]"); if (tr) location.hash = `#/off/empresa/${encodeURIComponent(tr.dataset.id)}`;
  });
  ligarAbas();
  desenhar();
}

// ---------- Mundo → Empresas → S&P 500: soma das empresas do índice (pipeline/sp500.py) ----------
function desenharSP500(sp, idx, abas) {
  if (!sp) {
    app.innerHTML = `<div class="cabecalho"><div><h1>Mundo · Empresas</h1></div></div>${abas}<p class="sub">Os números do S&P 500 entram na próxima atualização.</p>`;
    return;
  }
  const C = sp.cartoes || {}, T = sp.trimestral || {}, A = sp.anual || {}, I = sp.indicadores || {};
  const ultimo = (s) => (s && s.valores && s.valores.length ? s.valores[s.valores.length - 1] : null);
  const ultData = (s) => (s && s.datas && s.datas.length ? s.datas[s.datas.length - 1] : null);
  const triRot = (d) => (d ? `${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}º tri/${d.slice(0, 4)}` : "—");
  const cartoes = [
    cartao("Valor de mercado", C.valor_mercado ? usd(C.valor_mercado) : "—", `${C.n_empresas || ""} empresas`),
    cartao("P/L (12 meses)", C.pl != null ? `${num(C.pl, 1)}x` : "—", "valor de mercado ÷ lucro"),
    cartao("FCF yield", pctPronto(C.fcf_yield, 1), "fluxo de caixa livre ÷ valor de mercado"),
    cartao("ROE", pctPronto(C.roe, 1), `12 meses · ${triRot(ultData(I.roe))}`),
    cartao("ROIC", pctPronto(C.roic, 1), "não financeiras"),
    cartao("Dív. líquida / EBITDA", C.dl_ebitda != null ? `${num(C.dl_ebitda, 2)}x` : "—", "não financeiras"),
    cartao("Lucro — crescimento", pctPronto(ultimo(T.lucro_cresc), 1), `${triRot(ultData(T.lucro_cresc))} contra 1 ano antes`),
    cartao("Margem líquida", pctPronto(C.margem_liquida, 1), "lucro ÷ receita, 12 meses"),
  ];
  // barras (US$) + crescimento contra o ano anterior (linha, eixo direito), com botão Anual / Trimestral
  const comPeriodo = (id, chave, titulo, info, extra = null, eixoDir = "pctPronto") => ({ id, chave, titulo, info, extra, eixoDir });
  const graficosP = [
    comPeriodo("sp-receita", "receita", "Receita", "sp_receita"),
    comPeriodo("sp-ebitda", "ebitda", "EBITDA (não financeiras)", "sp_ebitda"),
    comPeriodo("sp-lucro", "lucro", "Lucro líquido", "sp_lucro"),
    null,  // ROE e ROIC entram aqui (ao lado do lucro)
    comPeriodo("sp-capex", "capex", "Capex (não financeiras)", "sp_capex"),
    comPeriodo("sp-fcf", "fcf", "Fluxo de caixa livre e FCF yield (não financeiras)", "sp_fcf",
      { nome: "FCF yield (eixo direito)", valores: Pares(sp.fcf_yield), tipo: "line", eixo: "dir", cor: COR.ambar }),
    comPeriodo("sp-divida", "divida_liquida", "Dívida líquida e dívida líquida / EBITDA (não financeiras)", "sp_divida",
      { nome: "Dívida líquida / EBITDA (eixo direito)", valores: Pares(I.dl_ebitda), tipo: "line", eixo: "dir", cor: COR.ambar }, "vezes"),
  ];
  const botoes = (g) => `<div class="seletor" data-periodo="${g.id}">${[["anual", "Anual"], ["trimestral", "Trimestral"]].map(([k, n]) =>
    `<button data-k="${k}" class="${(PERIODO_SP[g.id] || "anual") === k ? "ativo" : ""}">${n}</button>`).join("")}</div>`;
  const painelP = (g) => `<div class="painel${g.chave === "divida_liquida" ? " largo" : ""}" data-info="${g.info}"><div class="cabecalho" style="margin-bottom:6px">
    <h2 style="margin:0">${g.titulo}</h2>${botoes(g)}</div><div class="grafico" id="${g.id}"></div></div>`;
  app.innerHTML = `<div class="cabecalho"><div><h1>Mundo · Empresas</h1><div class="sub">S&P 500 como um todo: soma das ${C.n_empresas || ""} empresas do índice
      · balanços da SEC, cotações do Yahoo (não oficial) e índice do FRED · valores em US$ · atualizado em ${dataHoraBR(sp.gerado_em)}</div></div></div>${abas}
    <div class="grade-cartoes">${cartoes.join("")}</div>
    <div class="grade">
      ${painelG("sp-cotacao", "Cotação do S&P 500", "sp_cotacao")}${painelG("sp-pl", "P/L do S&P 500 (valor de mercado ÷ lucro de 12 meses)", "sp_pl")}
      ${graficosP.map((g) => (g ? painelP(g) : painelG("sp-roe", "ROE e ROIC (12 meses)", "sp_roe"))).join("")}
    </div>
    <div class="nota secao">Soma das empresas que estão hoje no índice (quem saiu no passado não entra) desde 2010, quando os balanços em formato de dados
      começam na SEC. Crescimento sempre sobre o mesmo conjunto de empresas nos dois períodos. Bancos, seguradoras e corretoras ficam fora de EBITDA, capex,
      fluxo de caixa livre, dívida e ROIC. ${sp.descartados && sp.descartados.length ? `Valores fora da soma por erro de escala no balanço entregue à SEC: ${esc(sp.descartados.join("; "))}.` : ""}</div>`;
  grafico(document.getElementById("sp-cotacao"), { xTempo: true, inicioTempo: desde(10), deslizante: true, eixoEsq: "preco", series: sp.cotacao && sp.cotacao.datas
    ? [{ nome: "S&P 500 (pontos)", valores: Pares(sp.cotacao), tipo: "line", cor: COR.azul }] : [] });
  grafico(document.getElementById("sp-pl"), { xTempo: true, inicioTempo: desde(10), deslizante: true, eixoEsq: "vezes", series: [
    { nome: "P/L (12 meses)", valores: Pares(sp.pl_historico), tipo: "line", cor: COR.ambar }] });
  grafico(document.getElementById("sp-roe"), { xTempo: true, inicioTempo: "2011-01-01", deslizante: true, eixoEsq: "pctPronto", series: [
    { nome: "ROE", valores: Pares(I.roe), tipo: "line", cor: COR.azul }, { nome: "ROIC (não financeiras)", valores: Pares(I.roic), tipo: "line", cor: COR.verde },
    { nome: "Margem líquida", valores: Pares(I.margem_liquida), tipo: "line", cor: COR.cinza, tracejado: true }] });
  const desenharP = (g) => {
    const el = document.getElementById(g.id), velho = echarts.getInstanceByDom(el);
    if (velho) { graficos.splice(graficos.indexOf(velho), 1); velho.dispose(); }
    const B = (PERIODO_SP[g.id] || "anual") === "anual" ? A : T;
    const barras = Pares(B[g.chave]).map(([d, v]) => [d, v == null ? null : v * 1e6]);
    grafico(el, { xTempo: true, inicioTempo: "2011-01-01", deslizante: true, eixoEsq: "reais", eixoDir: g.eixoDir, series: [
      { nome: g.titulo.split(" e ")[0].replace(" (não financeiras)", ""), valores: barras, cor: COR.azul },
      g.extra || { nome: "Crescimento contra 1 ano antes (eixo direito)", valores: Pares(B[`${g.chave}_cresc`]), tipo: "line", eixo: "dir", cor: COR.ambar }] });
  };
  graficosP.filter(Boolean).forEach(desenharP);
  document.querySelectorAll("[data-periodo]").forEach((sel) => sel.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    const g = graficosP.find((x) => x && x.id === sel.dataset.periodo);
    PERIODO_SP[g.id] = b.dataset.k;
    sel.querySelectorAll("button").forEach((x) => x.classList.toggle("ativo", x === b));
    desenharP(g);
  }));
}

// página de cada empresa do S&P 500: só Negócio e Documentos (os números ficam na aba S&P 500 e no tabelão)
const ABAS_EMPRESA_MUNDO = [["negocio", "Negócio"], ["eventos", "Documentos (SEC)"]];
let ABA_EMPRESA_MUNDO = "negocio", DEMONSTRACAO_MUNDO = "anual";

async function paginaEmpresaMundo(id) {
  const emp = await dados(`dados/mundo_empresas/${id}.json`).catch(() => null);
  if (!emp) { app.innerHTML = `<p class="erro">Empresa ${esc(id)} não encontrada no S&P 500.</p>`; return; }
  MOEDA = "US$";
  const ltm = emp.ltm, n = ltm.periodos.length - 1;
  const L = (k) => (n >= 0 ? (ltm.series[k] || [])[n] : null);
  const pos = (v) => (v != null && v > 0 ? v : null);
  const cot = emp.cotacao || {}, mc = emp.market_cap, dl = L("divida_liquida"), ev = mc != null && dl != null ? mc + dl : null;
  const k10 = (emp.cadastro || {}).ultimo_10k;
  app.innerHTML = `
    <div class="cabecalho"><div><h1>${esc(emp.tickers.join(" / "))} · ${esc(emp.nome)}</h1>
      <div class="sub">${esc(emp.setor || "")} · ${esc(emp.cnpj)} · ${emp.peso_sp500 != null ? `${num(emp.peso_sp500, 2)}% do S&P 500 · ` : ""}último período ${ltm.periodos.length ? dataBR(ltm.periodos[n]) : "—"} · valores em US$</div></div>
      ${k10 ? `<a class="botao" href="${esc(k10.link)}" target="_blank" rel="noopener">Último 10-K na SEC</a>` : ""}</div>
    <div class="grade-cartoes">
      ${cartao(`Preço ${esc(emp.id)}`, cot.preco ? `US$ ${num(cot.preco, 2)}` : "—", cot.preco ? `<span class="${classeSinal(cot.variacao_dia)}">${num(cot.variacao_dia, 2)}%</span> · ${dataBR(cot.data)} · Yahoo` : "")}
      ${cartao("Valor de mercado", reais(mc), "preço × ações em circulação")}
      ${cartao("EV", reais(ev), "valor de mercado + dív. líquida")}
      ${cartao("P/L", vezes(mc && pos(L("lucro_liquido")) ? mc / L("lucro_liquido") : null), "LTM")}
      ${cartao("P/VP", vezes(mc && pos(L("pl")) ? mc / L("pl") : null), "")}
      ${cartao("EV/EBITDA", vezes(ev && pos(L("ebitda")) ? ev / L("ebitda") : null), "LTM")}
      ${cartao("FCF yield", pct(mc && L("fcf") != null ? L("fcf") / mc : null), "FCF LTM ÷ valor de mercado")}
      ${cartao("Dividend yield", pct(mc ? (L("div_pagos") || 0) / mc : null, 2), "dividendos pagos LTM ÷ valor de mercado")}
      ${cartao("ROE / ROIC", `${pct(L("roe"))} / ${pct(L("roic"))}`, "LTM")}
    </div>
    <div class="abas" id="abas-empresa-mundo">${ABAS_EMPRESA_MUNDO.map(([k, r]) => `<button data-k="${k}" class="${k === ABA_EMPRESA_MUNDO ? "ativo" : ""}">${r}</button>`).join("")}</div>
    <div id="aba-empresa"></div>`;
  const area = () => document.getElementById("aba-empresa");
  const ABAS = {
    negocio: () => {
      const c = emp.cadastro || {};
      const linhas = [["Setor (código SIC)", `${c.setor || "—"}${c.sic ? ` (${c.sic})` : ""}`], ["Sede", c.sede || "—"], ["Estado de constituição", c.estado || "—"],
        ["Fim do exercício fiscal", c.exercicio_termina ? `${c.exercicio_termina.slice(2)}/${c.exercicio_termina.slice(0, 2)}` : "—"],
        ["Tickers", (c.tickers || emp.tickers).join(", ")], ["Bolsas", (c.bolsas || []).join(", ") || "—"], ["Categoria na SEC", c.categoria || "—"], ["Registro na SEC", emp.cnpj]];
      area().innerHTML = `<div class="grade grade-empilhada"><div class="painel" data-info="empresas_mundo"><h2>Cadastro na SEC</h2><table class="tabela">
        ${linhas.map(([k, v]) => `<tr><td style="text-align:left" class="sub">${k}</td><td style="text-align:left">${esc(v)}</td></tr>`).join("")}</table>
        <div class="nota">A descrição completa do negócio, dos riscos e da estratégia está no item 1 ("Business") e no item 1A ("Risk Factors") do relatório anual
          ${k10 ? `<a href="${esc(k10.link)}" target="_blank" rel="noopener">10-K entregue em ${dataBR(k10.data)}</a>` : "10-K"}. Fonte: SEC EDGAR.</div></div></div>`;
    },
    eventos: () => {
      const docs = emp.documentos || [];
      const filtros = [["todos", "Todos"], ["relevantes", "Fatos relevantes (8-K)"], ["resultados", "Resultados"], ["relatorios", "10-K e 10-Q"]];
      area().innerHTML = `<div class="grade grade-empilhada"><div class="painel" data-info="documentos_sec"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">Documentos entregues à SEC</h2>
          <div class="seletor" id="sel-docs">${filtros.map(([k, r]) => `<button data-k="${k}" class="${k === "todos" ? "ativo" : ""}">${r}</button>`).join("")}</div></div>
        <div class="rolagem rolagem-y" id="lista-docs"></div>
        <div class="nota">Últimos 3 anos, com link para o documento original na SEC. 8-K = comunicado de fato relevante; o assunto vem dos itens informados pela empresa.</div></div></div>`;
      const desenhar = (f) => {
        const lista = docs.filter((d) => f === "todos" || (f === "relevantes" && d.relevante) || (f === "resultados" && /Resultado/.test(d.assunto)) || (f === "relatorios" && /^10-[KQ]/.test(d.tipo)));
        document.getElementById("lista-docs").innerHTML = lista.length ? `<table class="tabela"><tr><th>Data</th><th style="text-align:left">Tipo</th><th style="text-align:left">Assunto</th></tr>
          ${lista.map((d) => `<tr><td>${dataBR(d.data)}</td><td style="text-align:left" class="${d.relevante ? "" : "sub"}">${esc(d.tipo)}</td>
            <td style="text-align:left;white-space:normal"><a href="${esc(d.link)}" target="_blank" rel="noopener">${esc(d.assunto)}</a></td></tr>`).join("")}</table>` : `<p class="sub">Nenhum documento desse tipo.</p>`;
      };
      document.getElementById("sel-docs").addEventListener("click", (ev) => {
        const b = ev.target.closest("button"); if (!b) return;
        document.querySelectorAll("#sel-docs button").forEach((x) => x.classList.toggle("ativo", x === b));
        desenhar(b.dataset.k);
      });
      desenhar("todos");
    },
    cotacao: () => {
      area().innerHTML = `<div id="cotacao-empresa"></div>`;
      desenharCotacao({ cotacao_semanal: emp.cotacao_semanal, papel_referencia: emp.id }, { cotacoes: cot.preco ? { [emp.id]: cot } : {} });
    },
    resultados: () => {
      const ds = emp.demonstracoes_sec || {};
      const opcoes = [["anual", "Anual (último 10-K)"], ["trimestral", "Trimestral (último 10-Q)"]].filter(([k]) => ds[k]);
      if (!ds[DEMONSTRACAO_MUNDO] && opcoes.length) DEMONSTRACAO_MUNDO = opcoes[0][0];
      const d = ds[DEMONSTRACAO_MUNDO];
      const tabela = (t, baseRe) => {
        if (!t) return `<p class="sub">Demonstração não encontrada no relatório.</p>`;
        const base = baseRe ? (t.linhas.find((l) => !l.secao && baseRe.test(l.r)) || null) : null;
        const av = (x, i) => (base && x != null && base.v[i] ? `${num((x / base.v[i]) * 100, 1)}%` : "");
        return `<table class="tabela tabela-av"><tr><th style="text-align:left">${esc(t.unidade)}</th>${t.colunas.map((c) => `<th>${esc(c)}</th>${base ? '<th class="sub">AV</th>' : ""}`).join("")}</tr>
          ${t.linhas.map((l) => `<tr class="${l.secao ? "subtotal" : /^total|^net income|^net (loss|earnings)|^gross (margin|profit)|^operating income/i.test(l.r) ? "subtotal" : ""}">
            <td style="text-align:left;${l.secao ? "color:var(--ambar)" : ""}">${esc(l.r)}</td>
            ${l.v.map((x, i) => `<td>${x == null ? "" : num(x, Math.abs(x) < 100 && x % 1 ? 2 : 0)}</td>${base ? `<td class="sub">${av(x, i)}</td>` : ""}`).join("")}</tr>`).join("")}</table>`;
      };
      area().innerHTML = `<div class="grade grade-empilhada">
        <div class="painel" id="painel-indicadores"><h2>Painel de indicadores</h2>
          <p class="sub">Espaço reservado para o painel de indicadores (em montagem).</p>
          <details><summary class="sub" style="cursor:pointer">Tabela de indicadores (anos fechados e LTM, padronizados)</summary><div class="rolagem" id="tab-ind"></div></details></div>
        <div class="painel"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">Demonstrações como divulgadas à SEC</h2>
          <div class="seletor" id="sel-dem">${opcoes.map(([k, r]) => `<button data-k="${k}" class="${k === DEMONSTRACAO_MUNDO ? "ativo" : ""}">${r}</button>`).join("")}</div></div>
          ${d ? `<div class="nota">${esc(d.documento)} entregue em ${dataBR(d.data)} · <a href="${esc(d.link)}" target="_blank" rel="noopener">abrir o documento na SEC</a> ·
            linhas, nomes e abertura exatamente como a empresa divulgou (em inglês); AV = análise vertical (DRE sobre a receita total; balanço sobre o ativo total).</div>` :
            `<p class="sub">Demonstrações indisponíveis.</p>`}</div>
        ${d ? `<div class="painel" data-info="demonstracoes_sec"><h2>${esc((d.dre || {}).titulo || "Income statement")}</h2><div class="rolagem">${tabela(d.dre, /^(total )?(net )?(revenues?|sales)|^net sales|^total net revenue|^revenues?,? net/i)}</div></div>
          <div class="painel" data-info="demonstracoes_sec"><h2>${esc((d.balanco || {}).titulo || "Balance sheet")}</h2><div class="rolagem">${tabela(d.balanco, /^total assets$/i)}</div></div>
          <div class="painel" data-info="demonstracoes_sec"><h2>${esc((d.caixa || {}).titulo || "Cash flows")}</h2><div class="rolagem">${tabela(d.caixa, null)}</div></div>` : ""}
      </div>`;
      desenharIndicadores(emp);
      const sel = document.getElementById("sel-dem");
      if (sel) sel.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (!b) return; DEMONSTRACAO_MUNDO = b.dataset.k; ABAS.resultados(); });
    },
    graficos: () => {
      area().innerHTML = `<div class="cabecalho"><h2 style="margin:0">Gráficos</h2>
          <div class="seletor" id="visao">${["trimestral", "semestral", "anual"].map((v) => `<button data-v="${v}" class="${v === VISAO ? "ativo" : ""}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div></div>
        <div class="grade" id="graficos-empresa"></div>
        <div class="nota secao">Séries padronizadas a partir dos dados XBRL da SEC (US-GAAP), em US$: trimestres isolados pela diferença dos acumulados do ano;
          anos pelo número do 10-K. EBITDA = resultado operacional + depreciação e amortização da demonstração do fluxo de caixa. Bancos e seguradoras não divulgam
          lucro bruto nem resultado operacional e ficam com esses gráficos vazios.
          ${(emp.notas || {}).ebit_estimado ? `<b style="color:var(--ambar)">Esta empresa não divulga resultado operacional: EBIT e EBITDA são estimados (lucro antes do IR + despesas de juros − receitas financeiras).</b>` : ""}</div>`;
      document.getElementById("visao").addEventListener("click", (ev) => {
        const b = ev.target.closest("button"); if (!b) return;
        VISAO = b.dataset.v;
        document.querySelectorAll("#visao button").forEach((x) => x.classList.toggle("ativo", x === b));
        desenharGraficosEmpresa(emp);
      });
      desenharGraficosEmpresa(emp);
    },
    dividendos: () => {
      const A = emp.anual.series, rot = emp.anual.periodos.map((p) => rotuloPeriodo(p, "anual", emp.mes_fim_exercicio || 12));
      const dps = emp.dividendo_por_acao_ano || {}, anosDps = Object.keys(dps).sort();
      area().innerHTML = `<div class="grade">
        ${painelG("gd-pagos", "Dividendos e recompras de ações (DFC)", "dividendos_mundo")}
        ${painelG("gd-dps", "Dividendo por ação declarado (US$, por exercício)", "dividendos_mundo")}</div>`;
      grafico(document.getElementById("gd-pagos"), { rotulos: rot, eixoDir: "pct", series: [
        { nome: "Dividendos pagos", valores: A.div_pagos, cor: COR.verde, pilha: "r" },
        { nome: "Recompras de ações", valores: A.recompras || A.div_pagos.map(() => null), cor: COR.azul, pilha: "r" },
        { nome: "Payout (dividendos ÷ lucro)", valores: A.payout, tipo: "line", eixo: "dir", cor: COR.ambar }] });
      grafico(document.getElementById("gd-dps"), { rotulos: anosDps.map((d) => rotuloPeriodo(d, "anual", emp.mes_fim_exercicio || 12)), eixoEsq: "preco", series: [
        { nome: "US$ por ação", valores: anosDps.map((a) => dps[a]), cor: COR.verde }] });
    },
  };
  const mostrar = (k) => {
    limparGraficos();
    ABA_EMPRESA_MUNDO = ABAS[k] && ABAS_EMPRESA_MUNDO.some(([x]) => x === k) ? k : "negocio";
    document.querySelectorAll("#abas-empresa-mundo button").forEach((x) => x.classList.toggle("ativo", x.dataset.k === ABA_EMPRESA_MUNDO));
    ABAS[ABA_EMPRESA_MUNDO]();
  };
  document.getElementById("abas-empresa-mundo").addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (b) mostrar(b.dataset.k); });
  mostrar(ABA_EMPRESA_MUNDO);
}

const mesAno = (iso) => (iso ? `${MESES[Number(iso.slice(5, 7)) - 1]}/${iso.slice(2, 4)}` : "—");

function emConstrucao(itens) {
  return `<div class="aviso">Em construção: a estrutura está pronta e os dados entram nas próximas etapas.</div>
    <div class="grade">${itens.map(([nome, conteudo, fonte]) => `<div class="painel em-construcao"><h2>${nome}</h2>
      <p style="margin:0 0 8px;line-height:1.6">${conteudo}</p><div class="nota">Fonte prevista: ${fonte}</div></div>`).join("")}</div>`;
}

const Pares = (s) => (s ? s.datas.map((d, i) => [d, s.valores[i]]) : []);
const curvaPts = (c) => (c ? c.pontos.map((p) => [p.anos, p.taxa]) : []);
// Taxa básica guardada só nas mudanças: repete o valor mês a mês até hoje, para a linha não sumir
// quando a última mudança fica antes da janela do gráfico
const ateHoje = (s) => {
  const p = Pares(s);
  if (!p.length) return p;
  const saida = [], fim = new Date().toISOString().slice(0, 10), d = new Date(`${p[0][0].slice(0, 7)}-01T12:00:00`);
  let i = 0, atual = p[0][1];
  for (let iso = p[0][0]; iso <= fim; d.setMonth(d.getMonth() + 1), iso = d.toISOString().slice(0, 10)) {
    while (i < p.length && p[i][0] <= iso) { saida.push(p[i]); atual = p[i][1]; i++; }
    if (saida.length && saida[saida.length - 1][0] < iso) saida.push([iso, atual]);
  }
  while (i < p.length) { saida.push(p[i]); atual = p[i][1]; i++; }
  saida.push([fim, atual]);
  return saida;
};
const desde = (anos) => { const d = new Date(); d.setFullYear(d.getFullYear() - anos); return d.toISOString().slice(0, 10); };

// Juros básicos (BIS): taxa atual, data da última mudança e variação em 12 meses; séries em degrau (datas de mudança + último dia)
function tabelaBancosCentrais(BC) {
  const linhas = Object.values(BC).filter((s) => s.datas && s.datas.length).map((s) => {
    const n = s.valores.length, atual = s.valores[n - 1];
    let i = n - 1;
    while (i > 0 && s.valores[i - 1] === atual) i--;
    const ha12 = desde(1);
    let antes = null;
    s.datas.forEach((d, j) => { if (d <= ha12) antes = s.valores[j]; });
    return { nome: s.nome, atual, mudou: i > 0 ? s.datas[i] : null, var12: antes == null ? null : atual - antes, ult: s.datas[n - 1] };
  }).sort((a, b) => b.atual - a.atual);
  return `<div class="painel largo" data-info="juros_bancos_centrais"><h2>Juros básicos dos bancos centrais</h2><div class="rolagem"><table class="tabela">
    <tr><th style="text-align:left">País / banco central</th><th>Juro básico</th><th>Última mudança</th><th>Variação em 12 meses</th><th>Dado de</th></tr>
    ${linhas.map((l) => `<tr><td style="text-align:left">${esc(l.nome)}</td><td>${num(l.atual, 2)}%</td><td>${l.mudou ? dataBR(l.mudou) : "—"}</td>
      <td>${l.var12 == null ? "—" : `<span class="${l.var12 > 0 ? "neg" : l.var12 < 0 ? "pos" : ""}">${l.var12 > 0 ? "+" : ""}${num(l.var12, 2)} p.p.</span>`}</td>
      <td class="sub">${dataBR(l.ult)}</td></tr>`).join("")}
  </table></div><div class="nota">Taxa de política monetária de cada banco central, como informada ao BIS. Em vermelho, alta em 12 meses; em verde, corte.
    Fonte: BIS — Central bank policy rates (série diária).</div></div>`;
}

function painelG(id, titulo, info, extra = "", classe = "") {
  return `<div class="painel ${classe}" data-info="${info}"><h2>${titulo}</h2><div class="grafico${classe.includes("largo") ? " alto" : ""}" id="${id}"></div>${extra}</div>`;
}

function curvasPorData(curvas) {
  return Object.keys(curvas || {}).map((r, i) => ({ nome: `${r} (${dataBR(curvas[r].data)})`, valores: curvaPts(curvas[r]), tipo: "line",
    cor: PALETA_DATAS[i % PALETA_DATAS.length], tracejado: i > 0 }));
}

async function paginaOffshore(secao, parametro) {
  const off = await dados("dados/offshore.json").catch(() => null);
  if (secao === "empresas") {
    const [t, sub, itens] = PLANO_OFFSHORE.empresas;
    app.innerHTML = `<div class="cabecalho"><div><h1>Mundo · ${t}</h1><div class="sub">${sub}</div></div></div>${emConstrucao(itens)}`;
    return;
  }
  if (!off) { app.innerHTML = `<p class="erro">Dados do exterior indisponíveis.</p>`; return; }
  const cab = (titulo, sub, extra = "") => `<div class="cabecalho"><div><h1>${titulo}</h1><div class="sub">${sub} · atualizado em ${dataHoraBR(off.gerado_em)}</div></div>${extra}</div>`;
  const T = off.treasuries || {}, F = off.fed || {}, B = off.bls || {}, E = off.bce || {}, Z = off.eurostat || {};
  const u = (s) => ultimo(s);
  const mes = (s) => (u(s).data ? `${MESES[Number(u(s).data.slice(5, 7)) - 1]}/${u(s).data.slice(2, 4)}` : "");
  const ust10 = T.historico ? u(T.historico["10 anos"]) : {};

  if (secao === "macro") {
    const sub = SUBS_MACRO_OFF.some(([k]) => k === parametro) ? parametro : SUBS_MACRO_OFF[0][0];
    const abas = `<div class="abas">${SUBS_MACRO_OFF.map(([k, n]) => `<a href="#/off/macro/${k}" class="${k === sub ? "ativo" : ""}">${n}</a>`).join("")}</div>`;
    const mundo = ["china", "global", "mercados"].includes(sub) ? await dados("dados/mundo.json").catch(() => null) : null;
    if (["china", "global", "mercados"].includes(sub) && !mundo) { app.innerHTML = `${cab("Mundo · Macro", "")}${abas}<p class="sub">Dados indisponíveis no momento.</p>`; return; }
    if (sub === "global") { desenharGlobal(mundo, cab, abas); return; }
    if (sub === "mercados") { desenharMercados(mundo, cab, abas); return; }
    desenharPaisOff(sub, off, cab, abas, mundo);
    return;
  }

  if (secao === "juros") {
    const J = off.juros_mundo || {};
    if (!SUBS_JUROS_OFF.some(([k]) => k === ABA_JUROS_OFF)) ABA_JUROS_OFF = "mundo";
    const abasJ = `<div class="seletor seletor-editoria" id="sub-juros-off" style="margin:-4px 0 12px">${SUBS_JUROS_OFF.map(([k, n]) =>
      `<button data-k="${k}" class="${k === ABA_JUROS_OFF ? "ativo" : ""}">${n}</button>`).join("")}</div>`;
    const fontes = { mundo: "BIS (juros básicos, diário) e OCDE (juros de mercado, mensal)", eua: "Tesouro dos EUA e Fed de Nova York",
      euro: "BCE (taxas, curva AAA e juro de 10 anos por país)", china: "BIS (juro básico) e OCDE (juros de mercado, mensal)" }[ABA_JUROS_OFF];
    const H = T.historico || {};
    const BC = J.bancos_centrais || {}, LP = J.longo_prazo || {}, CP = J.curto_prazo || {}, EU = J.euro_10a || {};
    // série mensal da OCDE só entra se estiver em dia (a Indonésia, por exemplo, parou em dez/2024)
    const emDia = (s) => s && s.datas.length && s.datas[s.datas.length - 1] >= desde(1).slice(0, 7);
    const linhasPaises = (fonte, ids, degrau = false) => ids.filter((k) => fonte[k] && (degrau || emDia(fonte[k]))).map((k, j) => ({
      nome: fonte[k].nome, valores: degrau ? ateHoje(fonte[k]) : Pares(fonte[k]), tipo: "line", cor: PALETA_GRAF[j % PALETA_GRAF.length] }));
    let corpo = "", cartoes = [], desenhar = () => {}, depois = () => {};
    if (ABA_JUROS_OFF === "mundo") {
      cartoes = [["US", "Fed (EUA)"], ["XM", "BCE"], ["CN", "China"], ["JP", "Japão"], ["BR", "Brasil (Copom)"]]
        .map(([k, r]) => cartao(r, pctPronto(u(BC[k]).valor, 2), BC[k] ? `juro básico · ${dataBR(u(BC[k]).data)}` : ""))
        .concat([cartao("Treasury 10 anos", pctPronto(ust10.valor), dataBR(ust10.data))]);
      // um gráfico de juros básicos e um de 10 anos, cada um com os botões Desenvolvidos / Em desenvolvimento
      const GRUPOS = {
        desenvolvidos: { bc: ["US", "XM", "JP", "GB", "CA", "AU", "CH"], lp: ["USA", "EUAAA", "DEU", "FRA", "ITA", "ESP", "JPN", "GBR"] },
        // Turquia fica só na tabela: o juro dela (dezenas de %) achataria as outras linhas
        emergentes: { bc: ["BR", "CN", "MX", "CL", "CO", "PE", "ZA", "IN", "ID", "KR"], lp: ["BRA", "CHN", "MEX", "CHL", "COL", "ZAF", "IND", "KOR", "IDN"] },
      };
      const botoesGrupo = `<div class="seletor" data-grupo-juros>${[["desenvolvidos", "Desenvolvidos"], ["emergentes", "Em desenvolvimento"]].map(([k, n]) =>
        `<button data-k="${k}" class="${GRUPOS_JUROS[k] ? "ativo" : ""}" title="Mostrar ou tirar do gráfico os países do grupo">${n}</button>`).join("")}</div>`;
      // todos os países no mesmo gráfico; cor fixa por país; emergentes tracejados
      const linhasGrupos = (fonte, chave, degrau) => ["desenvolvidos", "emergentes"].flatMap((gr) => GRUPOS[gr][chave].map((k) => [gr, k]))
        .filter(([, k]) => fonte[k] && (degrau || emDia(fonte[k])))
        .map(([gr, k], j) => [gr, { nome: fonte[k].nome, valores: degrau ? ateHoje(fonte[k]) : Pares(fonte[k]), tipo: "line",
          cor: PALETA_GRAF[j % PALETA_GRAF.length], tracejado: gr === "emergentes" }])
        .filter(([gr]) => GRUPOS_JUROS[gr]).map(([, s]) => s);
      const painelBotoes = (id, titulo, info) => `<div class="painel" data-info="${info}"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">${titulo}</h2>
        ${botoesGrupo}</div><div class="grafico" id="${id}"></div></div>`;
      corpo = `${painelBotoes("gw-bc", "Juros básicos dos bancos centrais", "juros_bancos_centrais")}${painelBotoes("gw-10", "Juro de 10 anos", "juros_10a_paises")}
        ${tabelaBancosCentrais(BC)}`;
      desenhar = () => {
        ["gw-bc", "gw-10"].forEach((id) => { const el = document.getElementById(id); const a = echarts.getInstanceByDom(el); if (a) { graficos.splice(graficos.indexOf(a), 1); a.dispose(); } });
        grafico(document.getElementById("gw-bc"), { xTempo: true, inicioTempo: desde(10), deslizante: true, eixoEsq: "pctPronto", degrau: true,
          series: linhasGrupos(BC, "bc", true) });
        grafico(document.getElementById("gw-10"), { xTempo: true, inicioTempo: desde(10), deslizante: true, eixoEsq: "pctPronto",
          series: linhasGrupos({ ...LP, ...(E.aaa_10a ? { EUAAA: { nome: "Zona do Euro (AAA, BCE)", ...E.aaa_10a } } : {}) }, "lp", false) });
        document.querySelectorAll("[data-grupo-juros] button").forEach((b) => b.classList.toggle("ativo", !!GRUPOS_JUROS[b.dataset.k]));
      };
      depois = () => document.querySelectorAll("[data-grupo-juros]").forEach((sel) => sel.addEventListener("click", (ev) => {
        const b = ev.target.closest("button"); if (!b) return;
        const k = b.dataset.k;
        if (GRUPOS_JUROS[k] && !(GRUPOS_JUROS.desenvolvidos && GRUPOS_JUROS.emergentes)) return;  // pelo menos um grupo de países no gráfico
        GRUPOS_JUROS[k] = !GRUPOS_JUROS[k];
        desenhar();
      }));
    } else if (ABA_JUROS_OFF === "eua") {
      // inflação implícita: juro nominal menos juro real (TIPS) de 10 anos, nas datas em que os dois existem
      const real10 = Object.fromEntries(Pares(H["10 anos real (TIPS)"]));
      const implicita = Pares(H["10 anos"]).filter(([d]) => real10[d] != null).map(([d, v]) => [d, Math.round((v - real10[d]) * 100) / 100]);
      cartoes = [cartao("Fed Funds (meta)", u(F.meta_min).valor != null ? `${num(u(F.meta_min).valor, 2)}–${num(u(F.meta_max).valor, 2)}%` : "—", `efetiva ${pctPronto(u(F.effr).valor)}`),
        cartao("Treasury 2 anos", pctPronto(u(H["2 anos"]).valor), dataBR(u(H["2 anos"]).data)), cartao("Treasury 10 anos", pctPronto(ust10.valor), dataBR(ust10.data)),
        cartao("Juro real 10 anos (TIPS)", pctPronto(u(H["10 anos real (TIPS)"]).valor), dataBR(u(H["10 anos real (TIPS)"]).data)),
        cartao("Inflação implícita 10 anos", pctPronto(implicita.length ? implicita[implicita.length - 1][1] : null), "nominal − TIPS"),
        cartao("Inclinação 10a − 2a", u(H["inclinação 10a − 2a"]).valor != null ? `${num(u(H["inclinação 10a − 2a"]).valor, 2)} p.p.` : "—", "Treasuries")];
      corpo = `${painelG("gq-ust", "Treasuries — curva nominal", "ust_curva")}${painelG("gq-tips", "Treasuries — curva real (TIPS)", "ust_real")}
        ${painelG("gq-hist", "Treasuries de 2, 10 e 30 anos", "ust_hist")}${painelG("gq-incl", "Inclinação da curva: 10 anos − 2 anos", "ust_hist")}
        ${painelG("gq-fed", "Fed Funds: meta, taxa efetiva e SOFR", "fed_funds")}${painelG("gq-be", "Inflação implícita de 10 anos (Treasury nominal − TIPS)", "breakeven_eua")}`;
      desenhar = () => {
        grafico(document.getElementById("gq-ust"), { xNome: "anos até o vencimento", eixoEsq: "pctPronto", series: curvasPorData(T.nominal) });
        grafico(document.getElementById("gq-tips"), { xNome: "anos até o vencimento", eixoEsq: "pctPronto", series: curvasPorData(T.real) });
        grafico(document.getElementById("gq-hist"), { xTempo: true, inicioTempo: desde(5), deslizante: true, eixoEsq: "pctPronto", series: [
          { nome: "2 anos", valores: Pares(H["2 anos"]), tipo: "line", cor: COR.ciano }, { nome: "10 anos", valores: Pares(H["10 anos"]), tipo: "line", cor: COR.ambar },
          { nome: "30 anos", valores: Pares(H["30 anos"]), tipo: "line", cor: COR.roxo }, { nome: "10 anos real (TIPS)", valores: Pares(H["10 anos real (TIPS)"]), tipo: "line", cor: COR.verde, tracejado: true }] });
        grafico(document.getElementById("gq-incl"), { xTempo: true, inicioTempo: desde(5), deslizante: true, eixoEsq: "pctPronto", series: [
          { nome: "10a − 2a (pontos percentuais)", valores: Pares(H["inclinação 10a − 2a"]), tipo: "line", cor: COR.ambar }] });
        grafico(document.getElementById("gq-fed"), { xTempo: true, inicioTempo: desde(5), deslizante: true, eixoEsq: "pctPronto", degrau: true, series: [
          { nome: "Meta — limite superior", valores: ateHoje(F.meta_max), tipo: "line", cor: COR.ambar }, { nome: "Meta — limite inferior", valores: ateHoje(F.meta_min), tipo: "line", cor: COR.ambar, tracejado: true },
          { nome: "Efetiva (EFFR)", valores: Pares(F.effr), tipo: "line", cor: COR.ciano }, { nome: "SOFR", valores: Pares(F.sofr), tipo: "line", cor: COR.roxo }] });
        grafico(document.getElementById("gq-be"), { xTempo: true, inicioTempo: desde(5), deslizante: true, eixoEsq: "pctPronto", series: [
          { nome: "Inflação implícita de 10 anos", valores: implicita, tipo: "line", cor: COR.vermelho }] });
      };
    } else if (ABA_JUROS_OFF === "euro") {
      const de = Object.fromEntries(Pares(EU.DE));
      const spread = (k) => Pares(EU[k]).filter(([d]) => de[d] != null).map(([d, v]) => [d, Math.round((v - de[d]) * 1000) / 1000]);
      cartoes = [cartao("BCE (depósito)", pctPronto(u(E.deposito).valor), dataBR(u(E.deposito).data)), cartao("€STR", pctPronto(u(E.estr).valor), dataBR(u(E.estr).data)),
        cartao("AAA 10 anos", pctPronto(u(E.aaa_10a).valor), dataBR(u(E.aaa_10a).data)),
        ...[["DE", "Alemanha 10 anos"], ["IT", "Itália 10 anos"], ["FR", "França 10 anos"]].map(([k, r]) => cartao(r, pctPronto(u(EU[k]).valor, 2), EU[k] ? `${mesAno(u(EU[k]).data)} · média do mês` : ""))];
      corpo = `${painelG("gq-bce", "BCE: taxa de depósito e €STR", "bce_juros")}${painelG("gq-eur", "Zona do Euro — curva de juros (títulos AAA)", "curva_euro")}
        ${painelG("gq-pais", "Juro de 10 anos por país", "juros_euro_paises")}${painelG("gq-spread", "Diferença para a Alemanha (pontos percentuais)", "spread_euro")}
        ${painelG("gq-eur10", "Juro de 10 anos: Treasury x Zona do Euro AAA", "curva_euro", "", "largo")}`;
      desenhar = () => {
        grafico(document.getElementById("gq-bce"), { xTempo: true, inicioTempo: desde(5), deslizante: true, eixoEsq: "pctPronto", degrau: true, series: [
          { nome: "Taxa de depósito", valores: ateHoje(E.deposito), tipo: "line", cor: COR.ambar }, { nome: "€STR", valores: Pares(E.estr), tipo: "line", cor: COR.ciano }] });
        grafico(document.getElementById("gq-eur"), { xNome: "anos até o vencimento", eixoEsq: "pctPronto", series: curvasPorData(E.curva) });
        grafico(document.getElementById("gq-pais"), { xTempo: true, inicioTempo: desde(10), deslizante: true, eixoEsq: "pctPronto",
          series: linhasPaises(EU, ["DE", "FR", "IT", "ES", "PT", "GR", "NL"]) });
        grafico(document.getElementById("gq-spread"), { xTempo: true, inicioTempo: desde(10), deslizante: true, eixoEsq: "pctPronto",
          series: ["IT", "FR", "ES", "PT", "GR"].filter((k) => EU[k]).map((k, j) => ({ nome: `${EU[k].nome} − Alemanha`, valores: spread(k), tipo: "line", cor: PALETA_GRAF[j] })) });
        grafico(document.getElementById("gq-eur10"), { xTempo: true, inicioTempo: desde(5), deslizante: true, eixoEsq: "pctPronto", series: [
          { nome: "Treasury 10 anos", valores: Pares(H["10 anos"]), tipo: "line", cor: COR.ambar }, { nome: "Zona do Euro AAA 10 anos", valores: Pares(E.aaa_10a), tipo: "line", cor: COR.roxo }] });
      };
    } else {  // China
      cartoes = [cartao("Juro básico (PBoC)", pctPronto(u(BC.CN).valor, 2), BC.CN ? `BIS · ${dataBR(u(BC.CN).data)}` : ""),
        cartao("Interbancário 3 meses", pctPronto(u(CP.CHN).valor, 2), CP.CHN ? `OCDE · ${mesAno(u(CP.CHN).data)}` : ""),
        cartao("Juro de 10 anos", pctPronto(u(LP.CHN).valor, 2), LP.CHN ? `OCDE · ${mesAno(u(LP.CHN).data)}` : "")];
      corpo = `<div class="painel largo"><h2>Sobre os dados da China</h2><p class="sub" style="line-height:1.6">Não há fonte oficial gratuita com acesso
          automático à curva de juros diária da China: o Banco do Povo da China (PBoC) e as bolsas chinesas não oferecem esses dados de forma aberta.
          Por isso, o juro básico vem do BIS (que reúne as taxas de política monetária informadas pelos bancos centrais) e os juros de mercado
          (interbancário de 3 meses e título do governo de 10 anos) vêm da OCDE, em <b>médias mensais</b> e com cerca de 1 a 2 meses de atraso.</p></div>
        ${painelG("gc-bc", "Juro básico da China (PBoC)", "juros_china")}${painelG("gc-merc", "Juros de mercado da China: 3 meses e 10 anos (mensal)", "juros_china")}
        ${painelG("gc-comp", "Juro de 10 anos: China x EUA (mensal)", "juros_10a_paises", "", "largo")}`;
      desenhar = () => {
        grafico(document.getElementById("gc-bc"), { xTempo: true, inicioTempo: desde(10), deslizante: true, eixoEsq: "pctPronto", degrau: true,
          series: BC.CN ? [{ nome: "Juro básico", valores: ateHoje(BC.CN), tipo: "line", cor: COR.vermelho }] : [] });
        grafico(document.getElementById("gc-merc"), { xTempo: true, inicioTempo: desde(10), deslizante: true, eixoEsq: "pctPronto", series: [
          ...(CP.CHN ? [{ nome: "Interbancário 3 meses", valores: Pares(CP.CHN), tipo: "line", cor: COR.ciano }] : []),
          ...(LP.CHN ? [{ nome: "Título do governo 10 anos", valores: Pares(LP.CHN), tipo: "line", cor: COR.ambar }] : [])] });
        grafico(document.getElementById("gc-comp"), { xTempo: true, inicioTempo: desde(10), deslizante: true, eixoEsq: "pctPronto",
          series: linhasPaises(LP, ["CHN", "USA"]) });
      };
    }
    app.innerHTML = `${cab("Mundo · Juros", `${fontes} · taxas em % a.a.`, `<a class="botao" href="downloads/offshore.xlsx" download>Baixar planilha do Mundo</a>`)}
      ${abasJ}<div class="grade-cartoes">${cartoes.join("")}</div><div class="grade">${corpo}</div>`;
    desenhar();
    depois();
    document.getElementById("sub-juros-off").addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b) return;
      ABA_JUROS_OFF = b.dataset.k;
      paginaOffshore("juros");
    });
    return;
  }

  if (secao === "downloads") {
    app.innerHTML = `${cab("Mundo · Downloads", "Planilha com as séries do exterior, atualizada todo dia")}
      <div class="grade"><div class="painel"><h2>Mundo</h2><p class="sub" style="line-height:1.6">Treasuries (curvas nas datas de comparação e histórico de 2, 10 e 30 anos),
        Fed Funds, SOFR, BCE (depósito, €STR e curva AAA), inflação e emprego dos EUA (BLS) e inflação, desemprego e PIB da Zona do Euro (Eurostat).</p>
        <a class="botao" href="downloads/offshore.xlsx" download>Baixar offshore.xlsx</a></div></div>
      <div class="nota secao">Cada gráfico do site também tem o botão ⤓ para baixar a série daquele gráfico em CSV.</div>`;
    return;
  }

  // Início do Offshore
  const [agenda, noticias] = await Promise.all([dados("dados/agenda_offshore.json").catch(() => null), dados("dados/noticias_offshore.json").catch(() => null)]);
  const mMin = u(F.meta_min), mMax = u(F.meta_max);
  const mercadoOff = ((noticias && noticias.itens) || []).filter((n) => n.tipo === "mercado");
  app.innerHTML = `${cab("Mundo · painel", "Agenda, indicadores e notícias dos EUA e da Zona do Euro")}
    <div class="painel secao-topo"><h2>Próximas decisões de juros</h2>${tabelaAgenda(agenda, 120)}<div class="nota"><a href="#/off/noticias">Ver agenda e notícias</a></div></div>
    <div class="grade-cartoes">
      ${cartao("Fed Funds (meta)", mMin.valor != null ? `${num(mMin.valor, 2)}–${num(mMax.valor, 2)}%` : "—", `efetiva ${pctPronto(u(F.effr).valor)}`)}
      ${cartao("Treasury 10 anos", pctPronto(ust10.valor), dataBR(ust10.data))}
      ${cartao("CPI EUA 12m", pctPronto(u(B.cpi_12m).valor, 1), `núcleo ${pctPronto(u(B.cpi_nucleo_12m).valor, 1)} · ${mes(B.cpi_12m)}`)}
      ${cartao("Desemprego EUA", pctPronto(u(B.desemprego).valor, 1), mes(B.desemprego))}
      ${cartao("BCE (depósito)", pctPronto(u(E.deposito).valor), `€STR ${pctPronto(u(E.estr).valor)}`)}
      ${cartao("HICP 12m", pctPronto(u(Z.hicp_12m).valor, 1), `núcleo ${pctPronto(u(Z.hicp_nucleo_12m).valor, 1)} · ${mes(Z.hicp_12m)}`)}
    </div>
    <div class="grade">
      ${painelG("gi-ust", "Curva de Treasuries — hoje vs. 1 ano", "ust_curva")}
      ${painelG("gi-juros", "Juros básicos: Fed Funds x BCE (depósito)", "fed_funds")}
    </div>
    <div class="painel secao"><h2>Notícias de mercado</h2>${listaNoticias(mercadoOff, 40)}
      <div class="nota">Manchetes de WSJ, Financial Times, CNBC, MarketWatch, The Guardian e BBC, com link para o jornal. <a href="#/off/noticias">Ver todas</a></div></div>
    ${off.falhas && off.falhas.length ? `<div class="nota secao">Fontes com falha na última atualização (mostrando a versão anterior): ${esc(off.falhas.join("; "))}</div>` : ""}`;
  const N = T.nominal || {};
  grafico(document.getElementById("gi-ust"), { xNome: "anos até o vencimento", eixoEsq: "pctPronto", series: curvasPorData(
    Object.fromEntries(["hoje", "1 ano"].filter((k) => N[k]).map((k) => [k, N[k]]))) });
  grafico(document.getElementById("gi-juros"), { xTempo: true, inicioTempo: desde(10), deslizante: true, eixoEsq: "pctPronto", degrau: true, series: [
    { nome: "Fed Funds (limite superior)", valores: ateHoje(F.meta_max), tipo: "line", cor: COR.verde }, { nome: "BCE (depósito)", valores: ateHoje(E.deposito), tipo: "line", cor: COR.roxo }] });
}

/* ============ Consolidado: Brasil, EUA e Zona do Euro nos mesmos gráficos ============ */
const PAISES = { br: ["Brasil", COR.verde], eua: ["EUA", COR.azul], euro: ["Zona do Euro", COR.roxo] };

// valor de uma série "em degraus" (taxa básica) vigente em cada data
function vigente(serie, datas) {
  const pares = Pares(serie);
  let k = 0, atual = null;
  return datas.map((d) => { while (k < pares.length && pares[k][0] <= d) atual = pares[k++][1]; return atual; });
}

// juro real ex-post mensal: (1 + taxa básica vigente no mês) ÷ (1 + inflação 12 meses) − 1
function juroReal(taxa, inflacao12m) {
  const fimDoMes = inflacao12m.datas.map((d) => { const x = new Date(`${d}T12:00:00`); x.setMonth(x.getMonth() + 1, 0); return x.toISOString().slice(0, 10); });
  const t = vigente(taxa, fimDoMes);
  return inflacao12m.datas.map((d, i) => [d, t[i] == null ? null : ((1 + t[i] / 100) / (1 + inflacao12m.valores[i] / 100) - 1) * 100]).filter((p) => p[1] != null);
}

/* ============ Eleições 2026 (Onshore · Notícias e agenda) ============ */
// A aba só existe em ano eleitoral (o pipeline marca "ativo" pelo calendário do TSE); depois das eleições some sozinha
let ELEICOES_ATIVAS = null;
async function eleicoesAtivas() {
  if (ELEICOES_ATIVAS === null) ELEICOES_ATIVAS = await dados("dados/eleicoes.json").then((e) => (e.ativo ? e : false)).catch(() => false);
  return ELEICOES_ATIVAS;
}
const abasNoticiasOn = (ativa, el) => (el ? `<div class="abas">${[["", "Notícias e agenda"], ["eleicoes", `Eleições ${el.ano}`]]
  .map(([k, n]) => `<a href="#/on/noticias${k ? `/${k}` : ""}" class="${k === ativa ? "ativo" : ""}">${n}</a>`).join("")}</div>` : "");

async function paginaEleicoes() {
  const el = await eleicoesAtivas();
  if (!el) { location.replace("#/on/noticias"); return; }
  const [t1, t2] = el.turnos;
  if (!t1.candidatos.length) {  // ano eleitoral, antes da votação: só as datas
    app.innerHTML = `<div class="cabecalho"><div><h1>Eleições ${el.ano} · Presidente</h1></div></div>${abasNoticiasOn("eleicoes", el)}
      <div class="painel" data-info="eleicoes"><h2>Aguardando a votação</h2><p>1º turno em <b>${dataBR(t1.data)}</b>${t2 ? ` · 2º turno (se houver) em <b>${dataBR(t2.data)}</b>` : ""}.
        Os resultados oficiais do TSE aparecem aqui assim que a apuração começar.</p><div class="nota">Fonte: TSE — Divulgação de Resultados.</div></div>`;
    return;
  }
  const t2apurado = Boolean(t2 && t2.apurado_pct > 0 && t2.candidatos.length);
  const atual = t2apurado ? t2 : t1;
  const cores = [COR.azul, COR.vermelho, COR.verde, COR.roxo, COR.ciano, COR.ambar, COR.cinza];
  const corDe = {};
  t1.candidatos.forEach((c, i) => (corDe[c.nome] = cores[i] || COR.cinza));
  const tabela = (t) => `<table class="tabela"><tr><th>Candidato</th><th style="text-align:left">Partido / coligação</th><th>Votos</th><th>% válidos</th><th>Situação</th></tr>
    ${t.candidatos.map((c) => `<tr><td><span style="color:${corDe[c.nome] || COR.cinza}">●</span> ${esc(c.nome)} <span class="sub">${esc(c.numero)}</span></td>
      <td style="text-align:left;white-space:normal">${esc(c.partido)}${c.coligacao ? ` <span class="sub">· ${esc(c.coligacao)}</span>` : ""}</td>
      <td>${c.votos.toLocaleString("pt-BR")}</td><td><b>${num(c.pct, 2)}%</b></td><td class="sub">${esc(c.situacao)}</td></tr>`).join("")}</table>`;
  const ufs = Object.entries(atual.por_uf || {});
  app.innerHTML = `
    <div class="cabecalho"><div><h1>Eleições ${el.ano} · Presidente</h1><div class="sub">Resultado oficial do TSE · 1º turno em ${dataBR(t1.data)}${t2 ? ` · 2º turno em ${dataBR(t2.data)}` : ""}
      · atualizado pelo TSE em ${esc(atual.atualizado_tse || "—")} · esta aba fica até ${dataBR(el.ate)}</div></div></div>
    ${abasNoticiasOn("eleicoes", el)}
    <div class="grade-cartoes">
      ${cartao(t2apurado ? "2º turno apurado" : "1º turno apurado", `${num(atual.apurado_pct, 2)}%`, `${atual.turno}º turno · ${dataBR(atual.data)}`)}
      ${cartao("Comparecimento", `${num(atual.comparecimento_pct, 2)}%`, `${atual.eleitores.toLocaleString("pt-BR")} eleitores`)}
      ${cartao("Abstenção", `${num(atual.abstencao_pct, 2)}%`, "")}
      ${cartao("Brancos / nulos", `${num(atual.brancos_pct, 2)}% / ${num(atual.nulos_pct, 2)}%`, "do total de votos")}
      ${t2 && !t2apurado ? cartao("2º turno", dataBR(t2.data), t2.candidatos.map((c) => c.nome).join(" x ")) : ""}
    </div>
    <div class="grade">
      ${t2apurado ? `<div class="painel" data-info="eleicoes"><h2>2º turno — votos válidos</h2><div class="grafico" id="ge-t2"></div></div>` : ""}
      <div class="painel" data-info="eleicoes"><h2>1º turno — votos válidos</h2><div class="grafico" id="ge-t1"></div></div>
      <div class="painel" data-info="eleicoes"><h2>${t2apurado ? "2º turno" : "1º turno"} — candidatos</h2><div class="rolagem">${tabela(atual)}</div></div>
      ${t2apurado ? `<div class="painel" data-info="eleicoes"><h2>1º turno — candidatos</h2><div class="rolagem">${tabela(t1)}</div></div>` : ""}
      <div class="painel largo" data-info="eleicoes"><h2>Resultado por estado — ${atual.turno}º turno</h2><div class="rolagem"><table class="tabela">
        <tr><th>UF</th><th style="text-align:left">Mais votado</th><th>%</th><th style="text-align:left">Segundo</th><th>%</th><th>Diferença</th></tr>
        ${ufs.map(([uf, [a, b]]) => `<tr><td>${uf}</td><td style="text-align:left"><span style="color:${corDe[a.nome] || COR.cinza}">●</span> ${esc(a.nome)}</td><td>${num(a.pct, 2)}%</td>
          <td style="text-align:left" class="sub">${b ? esc(b.nome) : "—"}</td><td class="sub">${b ? `${num(b.pct, 2)}%` : "—"}</td><td>${b ? `${num(a.pct - b.pct, 2)} p.p.` : "—"}</td></tr>`).join("")}
      </table></div></div>
    </div>
    <div class="nota secao">Fonte: TSE — Divulgação de Resultados (arquivos públicos de resultados.tse.jus.br). Percentuais sobre os votos válidos
      (sem brancos e nulos). No dia do 2º turno a atualização diária traz o resultado na manhã seguinte.</div>`;
  const barras = (id, t) => grafico(document.getElementById(id), { rotulos: t.candidatos.map((c) => c.nome), eixoEsq: "pctPronto", janela: 20,
    series: [{ nome: "% dos votos válidos", valores: t.candidatos.map((c) => c.pct), cor: COR.ambar }] });
  barras("ge-t1", t1);
  if (t2apurado) barras("ge-t2", t2);
}

/* ============ Calendário de resultados (Empresas · Informações) ============ */
function tabelaCalendario(cal, maximo = 400) {
  if (!cal || !cal.empresas) return `<p class="sub">Calendário indisponível.</p>`;
  const tri = (iso) => { const m = Number(iso.slice(5, 7)); return `${Math.ceil(m / 3)}º tri/${iso.slice(2, 4)}`; };
  return `<div class="rolagem rolagem-y"><table class="tabela"><tr><th>Data</th><th>Empresa</th><th>Período</th><th>Doc.</th>
    <th>Ano anterior</th><th>Prazo legal</th></tr>
    ${cal.empresas.slice(0, maximo).map((l) => `<tr class="clicavel" onclick="location.hash='#/on/empresa/${esc(l.id)}'">
      <td>${l.atrasado ? `<span class="neg">atrasado</span>` : l.data_estimada ? `${dataBR(l.data_estimada)} <span class="sub">est.</span>` : `<span class="sub">até ${dataBR(l.prazo_legal)}</span>`}</td>
      <td>${esc(l.id)} <span class="sub">${esc(l.nome.slice(0, 26))}</span></td><td>${tri(l.proximo_periodo)}</td><td class="sub">${l.documento}</td>
      <td class="sub">${l.base_ano_anterior ? dataBR(l.base_ano_anterior) : "—"}</td><td class="sub">${dataBR(l.prazo_legal)}</td></tr>`).join("")}</table></div>`;
}

/* ============ Instituições financeiras (IF.data do Banco Central) ============ */
const SEGMENTOS = {
  S1: "S1 — porte igual ou maior que 10% do PIB ou atuação internacional relevante",
  S2: "S2 — porte entre 1% e 10% do PIB", S3: "S3 — porte entre 0,1% e 1% do PIB", S4: "S4 — porte menor que 0,1% do PIB",
  S5: "S5 — perfil de risco simplificado", "": "Sem segmento prudencial informado",
};
const TIPOS_IF = { bancos: ["B1", "B2", "B4"], cooperativas: ["B3S", "B3C"], nao_bancarias: ["N1", "N2"], pagamento: ["N4"] };
const TIPO_CURTO = { B1: "Banco comercial/múltiplo", B2: "Banco múltiplo/investimento", B4: "Banco de desenvolvimento",
  N1: "Não bancária de crédito", N2: "Mercado de capitais", N4: "Instituição de pagamento", B3S: "Cooperativa de crédito", B3C: "Central de cooperativas" };
const triIF = (iso) => `${Math.ceil(Number(iso.slice(5, 7)) / 3)}T${iso.slice(2, 4)}`;

async function abaFinanceiras(cab, abas) {
  const b = await dados("dados/bancos.json").catch(() => null);
  if (!b) { app.innerHTML = `${cab}${abas}<p class="erro">Dados do IF.data indisponíveis.</p>`; return; }
  let tipo = "bancos", busca = "";
  app.innerHTML = `${cab}${abas}
    <div class="cabecalho"><div class="sub">${b.instituicoes.length} instituições do IF.data · data-base ${dataBR(b.data_base)} · por segmento prudencial (S1 a S5)
      e, dentro de cada um, do maior para o menor ativo · clique para abrir</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <div class="seletor" id="tipo-if">${[["bancos", "Bancos"], ["cooperativas", "Cooperativas"], ["nao_bancarias", "Não bancárias"], ["pagamento", "Pagamento"], ["todas", "Todas"]]
          .map(([k, r]) => `<button data-k="${k}" class="${k === tipo ? "ativo" : ""}">${r}</button>`).join("")}</div>
        <input class="filtro" id="busca-if" placeholder="buscar instituição ou ticker" style="max-width:240px"></div></div>
    <div class="painel aviso-4966" data-info="ifdata_4966" style="margin-bottom:10px"><h2>Mudança no IF.data em 2025 (Resolução CMN 4.966)</h2>
      <p class="sub" style="margin:0">O detalhe das demonstrações e das carteiras começa no 1º tri de 2025, quando entraram as novas regras contábeis dos bancos.
        Clique em ⓘ para entender o que mudou.</p></div>
    <div class="painel" data-info="ifdata"><h2>Instituições financeiras</h2><div class="rolagem" id="tab-if"></div>
      <div class="nota">Fonte: Banco Central — IF.data (conglomerado prudencial ou instituição independente). ROE = lucro dos últimos 12 meses ÷ PL;
        inadimplência = carteira inadimplente ÷ carteira total.</div></div>`;
  const desenhar = () => {
    const q = busca.trim().toUpperCase();
    const lista = b.instituicoes.filter((i) => (tipo === "todas" || TIPOS_IF[tipo].includes(i.tipo_cod))
      && (!q || i.nome.toUpperCase().includes(q) || (i.ticker || "").includes(q)));
    let seg = null;
    const linhas = lista.map((i) => {
      const cab = i.segmento !== seg ? `<tr><th colspan="11" style="text-align:left;color:var(--ambar);padding-top:12px">${esc(SEGMENTOS[(seg = i.segmento) || ""] || i.segmento)}</th></tr>` : "";
      return `${cab}<tr class="clicavel" onclick="location.hash='#/on/banco/${esc(i.id)}'">
        <td>${esc(i.nome.replace(/ - PRUDENCIAL$/, ""))}${i.ticker ? `<span class="etiqueta">${esc(i.ticker)}</span>` : ""}${i.fonte === "CVM" ? `<span class="etiqueta" title="Fora do IF.data: dados da CVM">CVM</span>` : ""}</td>
        <td class="sub">${esc(TIPO_CURTO[i.tipo_cod] || i.tipo_cod || "")}${i.segmento_calculado ? ' <span class="etiqueta" title="Segmento em branco no cadastro do BC: calculado pelo site pela regra da Res. 4.553">seg. calculado</span>' : ""}</td><td class="sub">${esc(i.controle || "")}</td><td class="sub">${esc(i.uf || "")}</td>
        <td>${reais(i.ativo)}</td><td>${reais(i.carteira)}</td><td>${reais(i.pl)}</td><td class="${classeSinal(i.lucro_12m)}">${reais(i.lucro_12m)}</td>
        <td>${pct(i.roe)}</td><td>${pct(i.basileia)}</td><td>${pct(i.inadimplencia, 2)}</td></tr>`;
    }).join("");
    document.getElementById("tab-if").innerHTML = `<table class="tabela"><thead><tr><th>Instituição</th><th style="text-align:left">Tipo</th><th style="text-align:left">Controle</th>
      <th>UF</th><th>Ativo total</th><th>Carteira</th><th>PL</th><th>Lucro 12m</th><th>ROE</th><th>Basileia</th><th>Inadimplência</th></tr></thead>
      <tbody>${linhas || `<tr><td colspan="11" class="sub">Nenhuma instituição.</td></tr>`}</tbody></table>`;
  };
  document.getElementById("tipo-if").addEventListener("click", (ev) => {
    const x = ev.target.closest("button"); if (!x) return;
    tipo = x.dataset.k;
    document.querySelectorAll("#tipo-if button").forEach((y) => y.classList.toggle("ativo", y === x));
    desenhar();
  });
  document.getElementById("busca-if").addEventListener("input", (ev) => { busca = ev.target.value; desenhar(); });
  desenhar();
}

// ---------- página de um banco ----------
const ABAS_BANCO = [["perfil", "Perfil"], ["capital", "Capital"], ["dfs", "DFs"], ["carteira_resumo", "Carteira — resumo"], ["carteira_total", "Carteira — total"]];
let ABA_BANCO = "perfil";
let PERIODO_DF = { tipo: "trimestre", fim: null };

// períodos disponíveis de cada tipo: [{rotulo, idx: índices dos trimestres que compõem o período}]
function periodosDF(trimestres, tipo) {
  const n = trimestres.length, saida = [];
  const mes = (i) => Number(trimestres[i].slice(5, 7)), ano = (i) => trimestres[i].slice(0, 4);
  for (let i = 0; i < n; i++) {
    if (tipo === "trimestre") saida.push({ rotulo: triIF(trimestres[i]), idx: [i] });
    else if (tipo === "semestre" && (mes(i) === 6 || mes(i) === 12) && i >= 1 && ano(i - 1) === ano(i)) saida.push({ rotulo: `${mes(i) === 6 ? 1 : 2}S${ano(i).slice(2)}`, idx: [i - 1, i] });
    else if (tipo === "anual" && mes(i) === 12 && i >= 3 && ano(i - 3) === ano(i)) saida.push({ rotulo: ano(i), idx: [i - 3, i - 2, i - 1, i] });
    else if (tipo === "ltm" && i >= 3) saida.push({ rotulo: `LTM ${triIF(trimestres[i])}`, idx: [i - 3, i - 2, i - 1, i] });
  }
  return saida;
}

// Contas abertas em cada tabela das DFs dos bancos (índice da linha; "*" = todas, botão Expandir). Abrem nas linhas principais.
const DF_ABERTAS = { ativo: new Set(), passivo: new Set(), dre: new Set() };

function tabelaDF(linhas, periodos, fluxo, baseK, escala, nome) {
  // fluxo (DRE): soma dos trimestres; estoque (balanço): saldo do último trimestre do período
  // Árvore: a conta-mãe de uma linha é a anterior mais próxima com um nível a menos (níveis negativos = totais, sempre à vista)
  const pais = linhas.map((l, i) => {
    if (l.n <= 0) return -1;
    for (let j = i - 1; j >= 0; j--) { if (linhas[j].n === l.n - 1) return j; if (linhas[j].n < l.n - 1) return -1; }
    return -1;
  });
  const temFilhos = new Set(pais.filter((x) => x >= 0));
  const abertas = (nome && DF_ABERTAS[nome]) || null;
  const aberta = (i) => !abertas || abertas.has("*") || abertas.has(i);
  const visivel = (i) => { for (let p = pais[i]; p >= 0; p = pais[p]) if (!aberta(p)) return false; return true; };
  const valor = (l, p) => {
    if (!fluxo) return l.v[p.idx[p.idx.length - 1]];
    const xs = p.idx.map((i) => l.v[i]);
    return xs.some((x) => x == null) ? null : xs.reduce((a, b) => a + b, 0);
  };
  const base = linhas.find((l) => l.k === baseK);
  const fmt = (v) => (v == null ? "—" : num(v / escala, 0));
  return `<table class="tabela tabela-df"><tr><th></th>${periodos.map((p) => `<th>${p.rotulo}</th><th class="sub">(%)</th>`).join("")}<th>∆P (%)</th></tr>
    ${linhas.map((l, i) => {
      if (!visivel(i)) return "";
      const vs = periodos.map((p) => valor(l, p)), bs = periodos.map((p) => (base ? valor(base, p) : null));
      const ini = vs[0], fim = vs[vs.length - 1];
      const delta = ini != null && fim != null && ini !== 0 && periodos.length > 1 ? (fim - ini) / Math.abs(ini) : null;
      const estilo = l.n < 0 ? "font-weight:700;color:var(--texto-forte)" : "";
      const rotulo = abertas && temFilhos.has(i)
        ? `<span class="abre-conta" data-df="${nome}" data-i="${i}">${aberta(i) ? "▾" : "▸"} ${esc(l.r)}</span>` : esc(l.r);
      return `<tr><td style="text-align:left;padding-left:${8 + Math.max(l.n, 0) * 14}px;${estilo}">${rotulo}</td>
        ${vs.map((v, j) => `<td style="${estilo}">${fmt(v)}</td><td class="sub">${l.k === baseK || v == null || !bs[j] ? "" : pct(v / bs[j])}</td>`).join("")}
        <td class="${delta == null ? "" : classeSinal(delta)}">${delta == null ? "—" : pct(delta)}</td></tr>`;
    }).join("")}</table>`;
}

function botaoTudoDF(nome) {  // mesmo botão da DRE das empresas: Expandir / Recolher, acima da tabela
  return `<div class="seletor" style="margin:0 0 8px"><button class="df-tudo" data-df="${nome}">${DF_ABERTAS[nome].has("*") ? "Recolher" : "Expandir"}</button></div>`;
}

async function paginaBanco(id) {
  const bk = await dados(`dados/bancos/${id}.json`);
  const tk = bk.ticker;
  const [ficha, negocio, resumoAp, eventos, mercado] = tk ? await Promise.all([
    dados(`dados/fichas/${tk}.json`).catch(() => null), dados(`dados/negocio/${tk}.json`).catch(() => null),
    dados(`dados/resumos/${tk}.json`).catch(() => null), dados(`dados/eventos/${tk}.json`).catch(() => null),
    dados("dados/mercado.json").catch(() => null)]) : [null, null, null, null, null];
  const mk = mercado ? mercado.empresas.find((x) => x.id === tk) || {} : {};
  const cot = mk.papel_referencia && mk.cotacoes ? mk.cotacoes[mk.papel_referencia] : null;
  const soCvm = bk.fonte === "CVM";
  const lista = await dados("dados/bancos.json").catch(() => null);
  const temExcel = Boolean(lista && (lista.instituicoes.find((i) => i.id === id) || {}).excel);
  const T = bk.trimestres, n = T.length - 1;
  const R = bk.resumo;
  const ultimoR = (k) => (R[k] || [])[n];
  const l4 = (R["Lucro Líquido"] || []).slice(-4);
  const lucro12 = l4.length === 4 && l4.every((x) => x != null) ? l4.reduce((a, b) => a + b, 0) : null;
  const cap = (k) => (bk.capital.find((l) => l.k === k) || { v: [] }).v[n];
  // Eventos e notícias logo depois do Perfil (só para bancos listados, que têm documentos na CVM)
  const abasBanco = ABAS_BANCO.filter(([k]) => !(soCvm && k.startsWith("carteira")))
    .flatMap((a) => (a[0] === "perfil" && tk ? [a, ["eventos", "Eventos e notícias"]] : [a]));
  if (!abasBanco.some(([k]) => k === ABA_BANCO)) ABA_BANCO = "perfil";
  const tg = (bk.carteiras["Total Geral"] || [])[n], inad = (bk.carteiras["Inadimplência"] || [])[n];
  app.innerHTML = `
    <div class="cabecalho"><div><h1>${esc(bk.nome.replace(/ - PRUDENCIAL$/, ""))}${bk.ticker ? ` · ${esc(bk.ticker)}` : ""}</h1>
      <div class="sub">${esc(bk.tipo || "")} · ${esc(SEGMENTOS[bk.segmento || ""] || "")}${bk.segmento_calculado ? " (calculado pelo site: em branco no cadastro do BC)" : ""} · ${esc(bk.controle || "")} · ${esc(bk.municipio || "")}/${esc(bk.uf || "")}
        · data-base ${dataBR(T[n])} · fonte: ${soCvm ? "CVM (ITR/DFP)" : "Banco Central (IF.data)"}</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${temExcel ? `<a class="botao" href="downloads/bancos/${esc(bk.id)}.xlsx" download>Baixar Excel (DFs)</a>` : ""}
        <a class="botao" href="#/on/empresas/financeiras">Voltar à lista</a></div></div>
    ${soCvm ? `<div class="aviso">Esta instituição não aparece no IF.data do Banco Central: os números vêm das demonstrações entregues à CVM (ITR/DFP),
      no plano de contas da CVM, e não há dados de capital (Basileia) nem de carteira de crédito.</div>` : ""}
    <div class="grade-cartoes">
      ${cot ? cartao(`Preço ${esc(mk.papel_referencia)}`, `R$ ${num(cot.preco, 2)}`, `<span class="${classeSinal(cot.variacao_dia)}">${num(cot.variacao_dia, 2)}%</span> · ${dataBR(cot.data)}`) : ""}
      ${mk.market_cap ? cartao("Market cap", reais(mk.market_cap), "ações B3 × preço") : ""}
      ${mk.market_cap && ultimoR("Patrimônio Líquido") > 0 ? cartao("P/VP", vezes(mk.market_cap / ultimoR("Patrimônio Líquido")), "market cap ÷ PL") : ""}
      ${mk.market_cap && lucro12 > 0 ? cartao("P/L", vezes(mk.market_cap / lucro12), "market cap ÷ lucro 12m") : ""}
      ${mk.dy_12m != null ? cartao("DY 12m", pct(mk.dy_12m, 2), "proventos B3 ÷ preço") : ""}
      ${cartao("Ativo total", reais(ultimoR("Ativo Total")), triIF(T[n]))}
      ${soCvm ? "" : cartao("Carteira de crédito", reais(ultimoR("Carteira de Crédito")), "")}
      ${soCvm ? "" : cartao("Captações", reais(ultimoR("Captações")), "")}
      ${cartao("Patrimônio líquido", reais(ultimoR("Patrimônio Líquido")), "")}
      ${cartao("Lucro 12 meses", reais(lucro12), "soma dos 4 trimestres")}
      ${cartao("ROE", pct(lucro12 != null && ultimoR("Patrimônio Líquido") > 0 ? lucro12 / ultimoR("Patrimônio Líquido") : null), "lucro 12m ÷ PL")}
      ${soCvm ? "" : cartao("Índice de Basileia", pct(cap("n")), `capital principal ${pct(cap("l"))}`)}
      ${soCvm ? "" : cartao("Inadimplência", pct(tg ? inad / tg : null, 2), "carteira inadimplente ÷ total")}
    </div>
    <div class="abas" id="abas-banco">${abasBanco.map(([k, r]) => `<button data-k="${k}" class="${k === ABA_BANCO ? "ativo" : ""}">${r}</button>`).join("")}</div>
    <div id="aba-banco"></div>`;
  const area = () => document.getElementById("aba-banco");
  const ultimos5 = T.map((_, i) => i).slice(-5);
  const P = (s, datas) => datas.map((d, i) => [d, s[i]]);

  const ABAS = {
    perfil: () => {
      const tabelaInfo = (titulo, linhas, fmt) => `<table class="tabela"><tr><th style="text-align:left">${titulo}</th>${ultimos5.map((i) => `<th>${triIF(T[i])}</th>`).join("")}<th>∆P (%)</th></tr>
        ${linhas.map(([rotulo, vals, indice]) => { const ini = vals[ultimos5[0]], fim = vals[ultimos5[ultimos5.length - 1]];
          const d = ini != null && fim != null && ini !== 0 ? (fim - ini) / Math.abs(ini) : null;
          return `<tr><td style="text-align:left">${rotulo}</td>${ultimos5.map((i) => `<td>${indice ? pct(vals[i]) : fmt(vals[i])}</td>`).join("")}
            <td class="${d == null ? "" : classeSinal(d)}">${d == null ? "—" : pct(d)}</td></tr>`; }).join("")}</table>`;
      const mil = (v) => (v == null ? "—" : num(v / 1e3, 0));
      const gerais = soCvm ? [["Ativo Total", R["Ativo Total"]], ["Patrimônio Líquido", R["Patrimônio Líquido"]], ["Lucro Líquido (trimestre)", R["Lucro Líquido"]]]
        : [["Quantidade de clientes com operações ativas", bk.clientes["Quantidade de clientes com operações ativas"] || []],
        ["Quantidade de operações ativas", bk.clientes["Quantidade de operações ativas"] || []],
        ["Ativo Total", R["Ativo Total"]], ["Carteira de Crédito", R["Carteira de Crédito"]], ["Títulos e Valores Mobiliários", R["Títulos e Valores Mobiliários"]],
        ["Passivo Exigível", R["Passivo Exigível"]], ["Captações", R["Captações"]], ["Patrimônio Líquido", R["Patrimônio Líquido"]],
        ["Lucro Líquido (trimestre)", R["Lucro Líquido"]]];
      const cad = [["Instituição", bk.nome], ["Tipo", bk.tipo], ["Segmento prudencial", SEGMENTOS[bk.segmento || ""]], ["Controle", bk.controle],
        ["Atividade", bk.atividade], ["Sede", `${bk.municipio || "—"}/${bk.uf || "—"}`], ["Início das atividades", bk.inicio_atividade ? String(bk.inicio_atividade).replace(/(\d{4})(\d{2})/, "$2/$1") : "—"],
        ["Código no IF.data", bk.cod || "não está no IF.data"], ["CNPJ da instituição líder", bk.cnpj_lider || "—"], ["Ticker na B3", bk.ticker || "não listada"]];
      const H = bk.historico;
      const perfilCvm = tk ? `<div id="resumo-aprofundado"></div><div class="grade" style="margin-bottom:10px"><div class="painel" id="ficha"></div><div class="painel" id="negocio"></div></div>` : "";
      area().innerHTML = `${perfilCvm}<div class="grade">
        <div class="painel" data-info="ifdata"><h2>Cadastro</h2><table class="tabela">${cad.map(([k, v]) => `<tr><td style="text-align:left" class="sub">${k}</td><td style="text-align:left">${esc(v || "—")}</td></tr>`).join("")}</table>
          <div class="nota">Fonte: ${soCvm ? "CVM" : "Banco Central — IF.data (cadastro)"}.</div></div>
        <div class="painel" data-info="ifdata"><h2>Dados gerais (valores em R$ mil)</h2><div class="rolagem">${tabelaInfo("Dados gerais", gerais.map(([r, v]) => [r, v]),
          (v) => (v == null ? "—" : r_mil(v)))}</div></div>
        ${soCvm ? "" : `<div class="painel largo" data-info="capital_banco"><h2>Dados patrimoniais e capital (valores em R$ mil)</h2><div class="rolagem">${tabelaInfo("Capital",
          bk.capital.map((l) => [l.r, l.v, l.indice]), mil)}</div></div>`}
        ${painelG("gb-ativo", soCvm ? "Ativo total" : "Ativo total e carteira de crédito (desde 2015)", "historico_banco")}
        ${painelG("gb-lucro", soCvm ? "Lucro trimestral e patrimônio líquido" : "Lucro trimestral e patrimônio líquido (desde 2015)", "historico_banco")}
      </div>`;
      if (tk) { desenharFicha(ficha); desenharNegocio(negocio, resumoAp); }
      grafico(document.getElementById("gb-ativo"), { xTempo: true, eixoEsq: "reais", series: [
        { nome: "Ativo total", valores: P(H.ativo, H.datas), tipo: "line", cor: COR.azul },
        ...(H.carteira ? [{ nome: "Carteira de crédito", valores: P(H.carteira, H.datas), tipo: "line", cor: COR.ambar }] : []),
        ...(H.captacoes ? [{ nome: "Captações", valores: P(H.captacoes, H.datas), tipo: "line", cor: COR.cinza, tracejado: true }] : [])] });
      grafico(document.getElementById("gb-lucro"), { xTempo: true, eixoEsq: "reais", eixoDir: "reais", series: [
        { nome: "Lucro trimestral", valores: P(H.lucro_tri, H.datas), cor: COR.verde }, { nome: "Patrimônio líquido", valores: P(H.pl, H.datas), tipo: "line", eixo: "dir", cor: COR.ambar }] });
    },
    capital: () => {
      if (soCvm) { area().innerHTML = `<div class="painel"><h2>Capital</h2><p class="sub">Sem dados de capital (Basileia) para esta instituição: ela não está no IF.data.</p></div>`; return; }
      const rot = T.map(triIF);
      const C = (k) => (bk.capital.find((l) => l.k === k) || { v: [] }).v;
      const H = bk.historico;
      // mínimos regulatórios (Res. CMN 4.958/2021): capital principal 4,5%, nível I 6%, PR 8%, mais o adicional de conservação de 2,5%
      const linhaMin = (nome, v, datas) => ({ nome, valores: datas.map((d) => [d, v]), tipo: "line", cor: COR.vermelho, tracejado: true });
      area().innerHTML = `<div class="grade-cartoes">
          ${cartao("Índice de Basileia", pct(C("n")[n]), triIF(T[n]))}
          ${cartao("Índice de Nível I", pct(C("m")[n]), "")}
          ${cartao("Índice de Capital Principal", pct(C("l")[n]), "")}
          ${cartao("Razão de alavancagem", pct(C("o")[n]), "Nível I ÷ exposição total")}
          ${cartao("Patrimônio de Referência", reais(C("e")[n]), "PR")}
          ${cartao("RWA", reais(C("j")[n]), "ativos ponderados pelo risco")}
        </div>
        <div class="grade">
          ${painelG("gk-pr", "Composição do Patrimônio de Referência (R$)", "capital_banco")}
          ${painelG("gk-ind", "Índices de capital", "capital_banco")}
          ${painelG("gk-rwa", "RWA por tipo de risco (R$)", "capital_banco")}
          ${painelG("gk-alav", "Razão de alavancagem", "capital_banco")}
          ${painelG("gk-hist", "Índice de Basileia e Patrimônio de Referência (desde 2015)", "capital_banco", "", "largo")}
        </div>
        <div class="nota secao">Trimestres desde 1T25 (layout novo do IF.data); o gráfico de baixo usa o histórico do resumo do IF.data desde 2015.
          Linhas tracejadas: mínimos regulatórios com o adicional de conservação de capital (2,5%) — capital principal 7%, nível I 8,5% e PR 10,5%
          (sem os adicionais contracíclico e sistêmico, que variam por banco). Alavancagem mínima de 3% (S1 e S2).</div>`;
      grafico(document.getElementById("gk-pr"), { rotulos: rot, eixoEsq: "reais", series: [
        { nome: "Capital principal", valores: C("a"), cor: COR.azul, pilha: "pr" },
        { nome: "Capital complementar", valores: C("b"), cor: COR.ciano, pilha: "pr" },
        { nome: "Nível II", valores: C("d"), cor: COR.roxo, pilha: "pr" },
        { nome: "Patrimônio de Referência", valores: C("e"), tipo: "line", cor: COR.ambar }] });
      const minimo = (v) => rot.map(() => v);
      grafico(document.getElementById("gk-ind"), { rotulos: rot, eixoEsq: "pct", series: [
        { nome: "Basileia", valores: C("n"), tipo: "line", cor: COR.ambar },
        { nome: "Nível I", valores: C("m"), tipo: "line", cor: COR.azul },
        { nome: "Capital principal", valores: C("l"), tipo: "line", cor: COR.verde },
        { nome: "Mín. PR (10,5%)", valores: minimo(0.105), tipo: "line", cor: COR.ambar, tracejado: true },
        { nome: "Mín. nível I (8,5%)", valores: minimo(0.085), tipo: "line", cor: COR.azul, tracejado: true },
        { nome: "Mín. capital principal (7%)", valores: minimo(0.07), tipo: "line", cor: COR.verde, tracejado: true }] });
      grafico(document.getElementById("gk-rwa"), { rotulos: rot, eixoEsq: "reais", series: [
        { nome: "Risco de crédito", valores: C("f"), cor: COR.azul, pilha: "rwa" },
        { nome: "Risco de mercado", valores: C("g"), cor: COR.ambar, pilha: "rwa" },
        { nome: "Risco operacional", valores: C("h"), cor: COR.roxo, pilha: "rwa" },
        ...(C("i").some((x) => x) ? [{ nome: "RWAsp (serviços de pagamento)", valores: C("i"), cor: COR.ciano, pilha: "rwa" }] : [])] });
      grafico(document.getElementById("gk-alav"), { rotulos: rot, eixoEsq: "pct", series: [
        { nome: "Razão de alavancagem", valores: C("o"), tipo: "line", cor: COR.ambar },
        { nome: "Mínimo (3%)", valores: minimo(0.03), tipo: "line", cor: COR.vermelho, tracejado: true }] });
      grafico(document.getElementById("gk-hist"), { xTempo: true, eixoEsq: "pct", eixoDir: "reais", series: [
        { nome: "Índice de Basileia", valores: P(H.basileia, H.datas), tipo: "line", cor: COR.ambar },
        linhaMin("Mínimo com adicional de conservação (10,5%)", 0.105, H.datas),
        ...(H.pr ? [{ nome: "Patrimônio de Referência", valores: P(H.pr, H.datas), cor: COR.azul, eixo: "dir" }] : [])] });
    },
    dfs: () => {
      const tipos = [["trimestre", "Trimestre"], ["semestre", "Semestre"], ["anual", "Anual"], ["ltm", "LTM"]];
      const desenhar = () => {
        const todos = periodosDF(T, PERIODO_DF.tipo);
        if (!todos.length) { document.getElementById("df-corpo").innerHTML = `<p class="sub">Ainda não há período completo desse tipo no layout novo (desde 1T25).</p>`; return; }
        let fim = todos.findIndex((p) => p.rotulo === PERIODO_DF.fim);
        if (fim < 0) fim = todos.length - 1;
        document.getElementById("df-fim").innerHTML = todos.map((p, i) => `<option value="${esc(p.rotulo)}" ${i === fim ? "selected" : ""}>${esc(p.rotulo)}</option>`).join("");
        const sel = todos.slice(Math.max(0, fim - 4), fim + 1);
        document.getElementById("df-corpo").innerHTML = `
          <div class="painel largo" data-info="dfs_banco"><h2>Ativo (R$ mil)</h2>${botaoTudoDF("ativo")}<div class="rolagem">${tabelaDF(bk.ativo, sel, false, soCvm ? "1" : "k", 1e3, "ativo")}</div></div>
          <div class="painel largo" data-info="dfs_banco"><h2>Passivo (R$ mil)</h2>${botaoTudoDF("passivo")}<div class="rolagem">${tabelaDF(bk.passivo, sel, false, soCvm ? "2" : "k", 1e3, "passivo")}</div></div>
          <div class="painel largo" data-info="dfs_banco"><h2>DRE (R$ mil) — ${{ trimestre: "trimestre", semestre: "semestre", anual: "ano", ltm: "últimos 12 meses" }[PERIODO_DF.tipo]}</h2>${botaoTudoDF("dre")}
            <div class="rolagem">${tabelaDF(bk.dre, sel, true, soCvm ? (bk.dre[0] || {}).k : "=receitas", 1e3, "dre")}</div>
            <div class="nota">Clique em ▸ para abrir as contas de baixo. (%) da DRE = sobre as receitas da intermediação financeira; (%) do balanço = sobre o total.
              ∆P = variação entre a primeira e a última coluna.</div></div>`;
      };
      area().innerHTML = `<div class="cabecalho" style="margin-bottom:8px"><div class="seletor" id="df-tipo">${tipos.map(([k, r]) => `<button data-k="${k}" class="${k === PERIODO_DF.tipo ? "ativo" : ""}">${r}</button>`).join("")}</div>
        <label class="sub">Até: <select id="df-fim" class="filtro" style="width:auto;display:inline-block"></select></label></div>
        ${soCvm ? "" : `<div class="painel aviso-4966" data-info="ifdata_4966"><h2>Mudança no IF.data em 2025 (Resolução CMN 4.966)</h2>
          <p class="sub" style="margin:0">Desde o 1º tri de 2025 os bancos seguem novas regras contábeis, alinhadas ao IFRS 9, e o Banco Central mudou os
            relatórios: provisão por perda esperada, carteiras C1 a C5, "ativos problemáticos" e outro plano de contas. Por isso as DFs começam em 1T25.
            Clique em ⓘ para o resumo das mudanças.</p></div>`}
        <div class="grade" id="df-corpo"></div>
        <div class="nota secao">${soCvm ? "Demonstrações entregues à CVM (ITR/DFP), contas até o 3º nível; o 4º trimestre é o ano (DFP) menos os 9 meses."
          : "Layout do IF.data desde 1T25 (Resolução CMN 4.966)."} Semestre e anual somam os trimestres; LTM soma os últimos 4 trimestres.
          O balanço mostra o saldo no fim de cada período.</div>`;
      document.getElementById("df-tipo").addEventListener("click", (ev) => {
        const x = ev.target.closest("button"); if (!x) return;
        PERIODO_DF = { tipo: x.dataset.k, fim: null };
        document.querySelectorAll("#df-tipo button").forEach((y) => y.classList.toggle("ativo", y === x));
        desenhar();
      });
      document.getElementById("df-fim").addEventListener("change", (ev) => { PERIODO_DF.fim = ev.target.value; desenhar(); });
      // ▸ abre/fecha as contas de baixo; "Expandir" abre a tabela inteira
      document.getElementById("df-corpo").addEventListener("click", (ev) => {
        const tudo = ev.target.closest(".df-tudo"), conta = ev.target.closest(".abre-conta[data-df]");
        if (tudo) {
          const s = DF_ABERTAS[tudo.dataset.df];
          if (s.has("*")) s.clear(); else s.add("*");
        } else if (conta) {
          const s = DF_ABERTAS[conta.dataset.df], i = Number(conta.dataset.i);
          if (s.has("*")) {  // estava tudo aberto: fecha só esta
            s.clear();
            document.querySelectorAll(`.abre-conta[data-df="${conta.dataset.df}"]`).forEach((x) => Number(x.dataset.i) !== i && s.add(Number(x.dataset.i)));
          } else if (s.has(i)) s.delete(i); else s.add(i);
        } else return;
        desenhar();
      });
      desenhar();
    },
    carteira_resumo: () => {
      const rot = T.map(triIF);
      const empilhado = (obj, chaves, total) => chaves.filter((k) => obj[k] && obj[k].some((x) => x)).map((k, i) => ({
        nome: k.split("|").pop(), valores: obj[k].map((x, j) => (x == null || !total[j] ? null : x / total[j])), cor: PALETA_GRAF[i % PALETA_GRAF.length], pilha: "a" }));
      // prazo consolidado = soma das modalidades PF e PJ por faixa
      const porFaixa = PRAZOS_IF.map((f) => T.map((_, j) => [bk.pf, bk.pj].reduce((s, g) => s + Object.entries(g)
        .filter(([k]) => k.split("|")[1].toLowerCase() === f.toLowerCase()).reduce((a, [, v]) => a + (v[j] || 0), 0), 0)));
      const totalFaixas = T.map((_, j) => porFaixa.reduce((a, s) => a + s[j], 0));
      const C = bk.carteiras, tot = C["Total Geral"] || T.map(() => null);
      area().innerHTML = `<div class="grade">
        ${painelG("gr-prazo", "Carteira por prazo (% do total)", "carteira_banco")}
        ${painelG("gr-c", "Carteira por classificação C1 a C5 (% do total)", "carteira_banco")}
        ${painelG("gr-inad", "Inadimplência e ativos problemáticos (% da carteira)", "carteira_banco")}
        ${painelG("gr-tam", "Carteira total, clientes e operações", "carteira_banco")}
        ${painelG("gr-idx", "Carteira por indexador (% do total)", "carteira_banco")}
        ${painelG("gr-reg", "Carteira por região (% do total)", "carteira_banco")}
        ${painelG("gr-porte", "Carteira PJ por porte do tomador (% da carteira PJ)", "carteira_banco", "", "largo")}
      </div><div class="nota secao">Concentração nos maiores devedores: não é divulgada no IF.data desde 2025.</div>`;
      grafico(document.getElementById("gr-prazo"), { rotulos: rot, eixoEsq: "pct", series: PRAZOS_IF.map((f, i) => ({ nome: f.replace("A Vencer ", "").replace("Entre ", ""),
        valores: porFaixa[i].map((x, j) => (totalFaixas[j] ? x / totalFaixas[j] : null)), cor: PALETA_GRAF[i], pilha: "a" })) });
      grafico(document.getElementById("gr-c"), { rotulos: rot, eixoEsq: "pct", series: empilhado(C, ["C1", "C2", "C3", "C4", "C5", "Carteira não Informada ou não se Aplica", "Total não Individualizado", "Total Exterior"], tot) });
      grafico(document.getElementById("gr-inad"), { rotulos: rot, eixoEsq: "pct", series: [
        { nome: "Inadimplência", valores: (C["Inadimplência"] || []).map((x, j) => (x == null || !tot[j] ? null : x / tot[j])), tipo: "line", cor: COR.vermelho },
        { nome: "Ativos problemáticos", valores: (C["Ativos problemáticos"] || []).map((x, j) => (x == null || !tot[j] ? null : x / tot[j])), tipo: "line", cor: COR.ambar }] });
      grafico(document.getElementById("gr-tam"), { rotulos: rot, eixoEsq: "reais", eixoDir: "numero", series: [
        { nome: "Carteira total", valores: tot, cor: COR.azul },
        { nome: "Clientes", valores: bk.clientes["Quantidade de clientes com operações ativas"] || [], tipo: "line", eixo: "dir", cor: COR.ambar },
        { nome: "Operações", valores: bk.clientes["Quantidade de operações ativas"] || [], tipo: "line", eixo: "dir", cor: COR.cinza, tracejado: true }] });
      const idx = Object.keys(bk.indexador).filter((k) => !/^Total/.test(k));
      const totIdx = bk.indexador["Total Geral"] || tot;
      grafico(document.getElementById("gr-idx"), { rotulos: rot, eixoEsq: "pct", series: empilhado(bk.indexador, idx, totIdx) });
      const reg = Object.keys(bk.regiao).filter((k) => k !== "Total Geral");
      grafico(document.getElementById("gr-reg"), { rotulos: rot, eixoEsq: "pct", series: empilhado(bk.regiao, reg, bk.regiao["Total Geral"] || tot) });
      const portes = ["Micro", "Pequena", "Média", "Grande", "Indisponível", "Total Exterior Pessoa Jurídica", "Total não Individualizado Pessoa Jurídica"];
      grafico(document.getElementById("gr-porte"), { rotulos: rot, eixoEsq: "pct", series: empilhado(bk.porte, portes, bk.porte["Total da Carteira de Pessoa Jurídica"] || tot) });
    },
    eventos: async () => {
      const not = await dados("dados/noticias_empresas.json").catch(() => dados("dados/noticias.json").catch(() => null));
      const doBanco = ((not && not.itens) || []).filter((x) => (x.empresas || []).includes(tk));
      // eventos na 1ª linha e notícias na 2ª, cada um na largura toda (igual à página das empresas)
      area().innerHTML = `<div class="grade grade-empilhada">
        <div class="painel"><div class="cabecalho" style="margin-bottom:6px"><h2 style="margin:0">Eventos (CVM)</h2>
          <div class="seletor" id="sel-ev">${OPCOES_EVENTOS.map(([k, r]) => `<button data-k="${k}" class="${k === "todos" ? "ativo" : ""}">${r}</button>`).join("")}</div></div>
          <div class="rolagem rolagem-y" id="lista-eventos"></div>
          <div class="nota">Fatos relevantes, comunicados ao mercado e avisos aos acionistas dos últimos 3 anos, com link para o documento oficial na CVM.</div></div>
        <div class="painel"><h2>Notícias que citam o banco</h2>${listaNoticias(doBanco, 300)}
          <div class="nota">Manchetes que citam o ticker ou o nome de pregão, da mais recente para a mais antiga, nas mesmas fontes da seção
            Notícias e agenda, guardadas por até ${(not && not.dias) || 7} dias. Só a manchete, com link para a matéria.</div></div></div>`;
      desenharEventos(eventos, "todos");
      document.getElementById("sel-ev").addEventListener("click", (ev) => {
        const x = ev.target.closest("button"); if (!x) return;
        document.querySelectorAll("#sel-ev button").forEach((y) => y.classList.toggle("ativo", y === x));
        desenharEventos(eventos, x.dataset.k);
      });
    },
    carteira_total: () => {
      const rot = T.map(triIF);
      const modalidades = (g) => [...new Set(Object.keys(g).filter((k) => k.endsWith("|Total") && k.split("|")[0]).map((k) => k.split("|")[0]))];
      const pfM = modalidades(bk.pf), pjM = modalidades(bk.pj);
      const serieM = (g, m) => g[`${m}|Total`] || [];
      const totPF = bk.pf["|Total da Carteira de Pessoa Física"] || [], totPJ = bk.pj["|Total da Carteira de Pessoa Jurídica"] || [];
      const faixasUlt = (g, m) => PRAZOS_IF.map((f) => { const k = Object.keys(g).find((x) => x.split("|")[0] === m && x.split("|")[1].toLowerCase() === f.toLowerCase()); return k ? g[k][n] : null; });
      area().innerHTML = `<div class="grade">
        ${painelG("gt-pf", "Carteira PF por modalidade (R$)", "carteira_banco")}
        ${painelG("gt-pj", "Carteira PJ por modalidade (R$)", "carteira_banco")}
        ${painelG("gt-pf-prazo", `Carteira PF por modalidade e prazo — ${triIF(T[n])}`, "carteira_banco", "", "largo")}
        ${painelG("gt-pj-prazo", `Carteira PJ por modalidade e prazo — ${triIF(T[n])}`, "carteira_banco", "", "largo")}
        ${painelG("gt-pfpj", "Carteira PF x PJ (R$)", "carteira_banco", "", "largo")}
      </div>`;
      grafico(document.getElementById("gt-pf"), { rotulos: rot, eixoEsq: "reais", series: pfM.map((m, i) => ({ nome: m, valores: serieM(bk.pf, m), cor: PALETA_GRAF[i % PALETA_GRAF.length], pilha: "a" })) });
      grafico(document.getElementById("gt-pj"), { rotulos: rot, eixoEsq: "reais", series: pjM.map((m, i) => ({ nome: m.slice(0, 40), valores: serieM(bk.pj, m), cor: PALETA_GRAF[i % PALETA_GRAF.length], pilha: "a" })) });
      const porPrazo = (g, ms) => PRAZOS_IF.map((f, i) => ({ nome: f.replace("A Vencer ", "").replace("Entre ", ""), valores: ms.map((m) => faixasUlt(g, m)[i]), cor: PALETA_GRAF[i], pilha: "a" }));
      grafico(document.getElementById("gt-pf-prazo"), { rotulos: pfM.map((m) => m.slice(0, 28)), eixoEsq: "reais", series: porPrazo(bk.pf, pfM) });
      grafico(document.getElementById("gt-pj-prazo"), { rotulos: pjM.map((m) => m.slice(0, 28)), eixoEsq: "reais", series: porPrazo(bk.pj, pjM) });
      grafico(document.getElementById("gt-pfpj"), { rotulos: rot, eixoEsq: "reais", series: [
        { nome: "Pessoa física", valores: totPF, cor: COR.verde, pilha: "a" }, { nome: "Pessoa jurídica", valores: totPJ, cor: COR.azul, pilha: "a" }] });
    },
  };
  const mostrar = (k) => {
    limparGraficos();
    ABA_BANCO = ABAS[k] ? k : "perfil";
    document.querySelectorAll("#abas-banco button").forEach((x) => x.classList.toggle("ativo", x.dataset.k === ABA_BANCO));
    ABAS[ABA_BANCO]();
  };
  document.getElementById("abas-banco").addEventListener("click", (ev) => { const x = ev.target.closest("button"); if (x) mostrar(x.dataset.k); });
  mostrar(ABA_BANCO);
}
const r_mil = (v) => (v == null ? "—" : Math.abs(v) >= 1e4 ? num(v / 1e3, 0) : num(v, 0));
const PRAZOS_IF = ["Vencido a Partir de 15 Dias", "A Vencer em até 90 Dias", "A Vencer Entre 91 a 360 Dias", "A Vencer Entre 361 a 1080 Dias",
  "A Vencer Entre 1081 a 1800 Dias", "A Vencer Entre 1801 a 5400 Dias", "A Vencer Acima de 5400 Dias"];
const PALETA_GRAF = ["#388bfd", "#f0b429", "#3fb950", "#a371f7", "#39c5cf", "#f85149", "#8b949e", "#db61a2", "#d29922", "#56d364", "#79c0ff", "#ff7b72"];

/* ============ Status dos dados ============ */
const NOMES_ETAPAS = {
  macro: "Macro (Banco Central, IBGE, FGV)", credito: "Crédito (Banco Central)", setor_externo: "Setor externo (Banco Central e Comex Stat)", mundo: "Mundo — mercados, commodities, China e Global (FRED, Banco Mundial, OCDE, FMI)", empresas_mundo: "Mundo — empresas do S&P 500 (SEC EDGAR)", agenda: "Agenda (Banco Central, IBGE, FGV)", tesouro: "Tesouro Direto", curva_di: "Curva DI (B3)",
  mercado: "Cotações e proventos (B3)", noticias: "Notícias", planilhas: "Planilhas de Macro e Juros", eventos: "Eventos (CVM)",
  ficha: "Ficha da empresa (FRE/FCA)", fre_textos: "Trechos do Formulário de Referência", resumos: "Resumos aprofundados",
  cvm_base: "Base de demonstrações (CVM)", empresas: "Empresas (JSON e Excel)", indice: "Índice de empresas",
  offshore: "Mundo (Tesouro dos EUA, Fed, BLS, BCE, Eurostat)", bancos: "Instituições financeiras (IF.data)", eleicoes: "Eleições 2026 (TSE)", calendario_resultados: "Calendário de resultados (CVM)", tesouro_intradia: "Tesouro Direto — tempo real (3x ao dia)",
};

async function paginaStatus() {
  const [st, saude, agenda, obs] = await Promise.all([dados("dados/status.json").catch(() => null), dados("dados/saude.json").catch(() => null),
    dados("dados/agenda.json").catch(() => null), dados("dados/observacoes.json").catch(() => null)]);
  const marca = (ok) => `<span class="${ok ? "pos" : "neg"}">${ok ? "✔" : "✖"}</span>`;
  const quando = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");
  app.innerHTML = `
    <div class="cabecalho"><div><h1>Status dos dados</h1><div class="sub">Resultado da última atualização automática e das checagens do monitor de fontes</div></div>
      <a class="botao" href="https://github.com/fredperin/screeening-cvm/actions" target="_blank" rel="noopener">Execuções no GitHub</a></div>
    <div class="painel" style="margin-bottom:10px"><h2>Observações em aberto</h2>${(() => {
      const ab = (obs && obs.abertas) || [];
      return ab.length ? `<table class="tabela"><tr><th>Fonte</th><th style="text-align:left">Problema</th><th>Desde</th></tr>
        ${ab.map((o) => `<tr><td>${esc(o.fonte)}</td><td style="white-space:normal;text-align:left" class="neg">${esc(o.detalhe)}</td><td>${quando(o.desde)}</td></tr>`).join("")}</table>`
        : `<p class="pos" style="margin:0">Nenhuma — todas as fontes passaram na última verificação.</p>`;
    })()}</div>
    <div class="grade">
      <div class="painel"><h2>Atualização — ${st ? quando(st.atualizado_em) : "—"}</h2>${st ? `<table class="tabela">
        <tr><th>Etapa</th><th></th><th>Tempo / erro</th></tr>
        ${Object.entries(st.etapas).map(([k, e]) => `<tr><td>${esc(NOMES_ETAPAS[k] || k)}</td><td>${marca(e.ok)}</td>
          <td style="white-space:normal" class="${e.ok ? "sub" : "neg"}">${e.ok ? `${e.segundos} s` : esc(e.erro || "")}</td></tr>`).join("")}</table>
        ${st.cvm_reprocessados && st.cvm_reprocessados.length ? `<div class="nota">Arquivos da CVM reprocessados: ${esc(st.cvm_reprocessados.join(", "))}</div>` : ""}`
        : `<p class="sub">status.json indisponível.</p>`}</div>
      <div class="painel"><h2>Fontes — verificado em ${saude ? quando(saude.verificado_em) : "—"}</h2>${saude ? `<table class="tabela">
        <tr><th>Fonte</th><th></th><th style="text-align:left">Detalhe</th></tr>
        ${Object.entries(saude.fontes).map(([k, f]) => `<tr><td>${esc(k)}</td><td>${marca(f.ok)}</td>
          <td style="white-space:normal;text-align:left" class="${f.ok ? "sub" : "neg"}">${esc(f.detalhe)}</td></tr>`).join("")}</table>`
        : `<p class="sub">saude.json indisponível.</p>`}</div>
      <div class="painel"><h2>Divulgações dos próximos 7 dias</h2>${tabelaAgenda(agenda, 7)}
        <div class="nota">O que deve aparecer no site depois de cada divulgação (a atualização roda todo dia às 06:30).</div></div>
    </div>
    <div class="nota secao">A atualização roda todo dia às 06:30 (Brasília) no GitHub Actions; o monitor confere cada fonte logo depois e abre um alerta
      no GitHub se algo falhar. Para uma verificação detalhada, peça ao Claude: "rode o auditor de atualização".</div>`;
}

/* ============ Observações: problemas de dados em aberto ============ */
// Vêm do monitor (atualização diária) e do Tesouro em tempo real (3x ao dia); cada item some quando o problema é resolvido
async function carregarObservacoes() {
  const [obs, tes] = await Promise.all([dados("dados/observacoes.json").catch(() => null), dados("dados/tesouro.json").catch(() => null)]);
  const itens = ((obs && obs.abertas) || []).map((o) => ({ fonte: o.fonte, detalhe: o.detalhe, desde: o.desde }));
  if (tes && tes.falha_tempo_real) itens.push({ fonte: "Tesouro Direto — tempo real (não oficial)", detalhe: tes.falha_tempo_real, desde: tes.gerado_em });
  const area = document.getElementById("observacoes");
  if (!itens.length) { area.hidden = true; return; }
  const quando = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");
  area.innerHTML = `<details><summary>⚠ Observações sobre os dados (${itens.length}) — o site segue com os últimos dados bons dessas fontes</summary>
    <ul>${itens.map((o) => `<li><b>${esc(o.fonte)}</b> <span class="sub">· desde ${quando(o.desde)}</span><br><span class="sub">${esc(o.detalhe.slice(0, 260))}</span></li>`).join("")}</ul>
    <div class="sub">Cada observação sai daqui sozinha quando a fonte volta ao normal. Detalhes em <a href="#/status">Status dos dados</a>
      ${obs ? `· última verificação ${quando(obs.verificado_em)}` : ""}.</div></details>`;
  area.hidden = false;
}

/* ============ início ============ */
iniciarBusca().then(rotear);
carregarObservacoes();
