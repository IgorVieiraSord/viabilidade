"use client";
import { useEffect, useRef, useState } from "react";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import type { ViabilidadeInput } from "@/engine/types";
import { dre } from "@/engine/indicadores";
import { brl, curto, mesData, n, pct } from "../formato";
import { Dica, useMesSobCursor } from "../Dica";

const soma = (x: number[]) => x.reduce((a, b) => a + b, 0);
type Item = [string, string, string?];

/** Números calculados de cada seção de premissas, no topo da aba. */
export function ResumoSecao({ id, r, e }: { id: string; r: ResultadoViabilidade; e: ViabilidadeInput }) {
  const R = r.resultado, P = r.produto, L = r.linhas, D = dre(r), vgv = R.vgvVenda || 1, M = r.marcos;
  let itens: Item[] = [];
  if (id === "terreno") {
    const permutaFisica = R.vgvBruto - R.vgvVenda;
    itens = [["Custo do terreno no caixa", curto(D.terreno), `${pct(D.terreno / vgv)} do VGV`], ["Permuta física", curto(permutaFisica), `${n(P.unidadesTotais - P.nUnidades)} unidades`],
      ["Valor de referência", curto(e.terreno.valorReferencia), `${pct(e.terreno.valorReferencia / (R.vgvBruto || 1))} do VGV bruto`],
      ["IPTU e ITBI", curto(soma(r.fluxo.iptuItbi))], ["Comissão de compra", curto(P.comissaoCompra), soma(L.comissaoCompra) < 1 && P.comissaoCompra > 0 ? "fora do fluxo" : "no fluxo"]];
  } else if (id === "comercial") {
    const vendas = D.comercial;
    itens = [["VGV de venda", curto(R.vgvVenda), `${n(P.nUnidades)} unidades`], ["Preço médio", `${brl(R.vgvBruto / (P.areaPrivativa || 1))}/m²`, `${curto(R.vgvVenda / (P.nUnidades || 1))} por unidade`],
      ["Custos de venda", curto(vendas), `${pct(vendas / vgv)} do VGV`], ["Recebido de clientes", curto(R.totalRecebimentos), "no fluxo, com correções"],
      ["Comissão de imobiliárias", curto(soma(L.comissaoImob))]];
  } else if (id === "vendas") {
    const meses = r.unidades.map((u) => u.mesVenda);
    const primeira = Math.min(...meses), ultima = Math.max(...meses);
    const antesObra = r.unidades.filter((u) => u.mesVenda < M["Início de obras"]).length;
    itens = [["Primeira venda", mesData(e.dataBase, primeira), `mês ${primeira}`], ["Última venda", mesData(e.dataBase, ultima), `mês ${ultima}`],
      ["Vendido antes da obra", pct(antesObra / (P.nUnidades || 1), 0), `${antesObra} unidades`],
      ["Ritmo médio", `${n(Math.round((P.nUnidades / Math.max(1, ultima - primeira + 1)) * 10) / 10)} un/mês`],
      ["Vendido após a entrega", `${r.unidades.filter((u) => u.mesVenda >= M.Entrega).length} unidades`]];
  } else if (id === "incorporacao") {
    itens = [["Lançamento", mesData(e.dataBase, M["Lançamento"]), `mês ${M["Lançamento"]}`], ["Início de obras", mesData(e.dataBase, M["Início de obras"]), `mês ${M["Início de obras"]}`],
      ["Entrega", mesData(e.dataBase, M.Entrega), `mês ${M.Entrega}`], ["Custos de incorporação", curto(D.incorporacao), `${pct(D.incorporacao / vgv)} do VGV`],
      ["Impostos (RET)", curto(D.impostos), `${pct(D.impostos / vgv)} do VGV`]];
  } else if (id === "construcao") {
    itens = [["Custo de obra orçado", curto(P.custoObra), `${brl(e.construcao.custoM2)}/m² construído`], ["Obra no fluxo", curto(D.obra), "com INCC, contingência e retenção"],
      ["Área construída", `${n(Math.round(P.areaConstruida))} m²`, `${n(Math.round(P.areaPrivativa))} m² privativos`], ["Obra sobre o VGV", pct((D.obra + D.projetos) / vgv), "obra + projetos"],
      ["Prazo", `${e.construcao.prazo} meses`, `${mesData(e.dataBase, M["Início de obras"])} a ${mesData(e.dataBase, M.Entrega)}`]];
  } else if (id === "indices") {
    const fat = r.fluxo.correcaoObra[M.Entrega] ?? 1;
    itens = [["INCC acumulado na obra", pct(fat - 1), "do início da correção até a entrega"], ["Taxa do financiamento", pct((1 + r.financiamento.jurosMensal) ** 12 - 1), "ao ano"],
      ["TMA", pct((1 + R.tmaMensal) ** 12 - 1), "ao ano"], ["Juros pagos", curto(R.juros)]];
  } else return null;
  return (
    <div className="mini-kpis resumo-secao">
      {itens.map(([k, v, s]) => <div key={k}><span>{k}</span><b>{v}</b>{s && <small>{s}</small>}</div>)}
      {id === "vendas" && <VendasMes r={r} dataBase={e.dataBase} />}
    </div>
  );
}

function VendasMes({ r, dataBase }: { r: ResultadoViabilidade; dataBase: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect(); }, []);
  const meses = r.unidades.map((u) => u.mesVenda);
  const ini = Math.max(0, Math.min(...meses) - 1), fim = Math.max(...meses, r.marcos.Entrega) + 1;
  const por = Array.from({ length: fim - ini + 1 }, (_, k) => meses.filter((m) => m === ini + k).length);
  const max = Math.max(...por, 1), H = 170, mb = 22, mt = 16, ml = 30;
  const bw = (w - ml) / por.length;
  const X = (k: number) => ml + k * bw, Y = (v: number) => mt + (1 - v / max) * (H - mt - mb);
  const marcos = [["Obra", r.marcos["Início de obras"]], ["Entrega", r.marcos.Entrega]] as const;
  const passo = Math.max(1, Math.round(por.length / (w < 520 ? 4 : 8)));
  const acum = por.map(((s) => (v: number) => (s += v))(0));
  const total = meses.length || 1;
  const { m: sel, props } = useMesSobCursor((x) => { const k = Math.floor((x - ml) / bw); return k < 0 || k > por.length - 1 ? null : k; });
  return (
    <div ref={ref} className="fig vendas-mes">
      <span className="tit">Unidades vendidas por mês</span>
      <svg width={w} height={H} role="img" aria-label="Unidades vendidas por mês" {...props}>
        {[0, max].map((t) => <text key={t} x={ml - 6} y={Y(t) + 4} textAnchor="end">{t}</text>)}
        <line x1={ml} x2={w} y1={Y(0)} y2={Y(0)} stroke="var(--line)" />
        {por.map((v, k) => v > 0 && <rect key={k} x={X(k) + bw * 0.15} width={Math.max(1, bw * 0.7)} y={Y(v)} height={Y(0) - Y(v)} fill="var(--c4)" rx={1.5} opacity={sel === null || sel === k ? 1 : 0.45} />)}
        {sel !== null && <rect x={X(sel)} width={bw} y={mt - 4} height={Y(0) - mt + 4} fill="var(--ink)" opacity={0.06} pointerEvents="none" />}
        {marcos.map(([nome, m]) => m >= ini && m <= fim && <g key={nome}><line x1={X(m - ini)} x2={X(m - ini)} y1={mt - 4} y2={Y(0)} stroke="var(--mut)" strokeDasharray="3 3" /><text x={X(m - ini) + 4} y={mt + 6} className="mini">{nome}</text></g>)}
        {por.map((_, k) => k % passo === 0 && <text key={"x" + k} x={X(k) + bw / 2} y={H - 6} textAnchor="middle">{mesData(dataBase, ini + k)}</text>)}
      </svg>
      {sel !== null && <Dica x={X(sel) + bw / 2} y={mt + 4} largura={w} titulo={mesData(dataBase, ini + sel)} linhas={[["Vendidas no mês", `${por[sel]} ${por[sel] === 1 ? "unidade" : "unidades"}`], ["Acumulado", `${acum[sel]} (${pct(acum[sel] / total, 0)})`], ["Mês do projeto", String(ini + sel)]]} />}
    </div>
  );
}
