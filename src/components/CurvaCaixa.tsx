"use client";
import { useEffect, useRef, useState } from "react";
import { brl, curto, mesData } from "./formato";
import { Dica, useMesSobCursor } from "./Dica";

/** Caixa acumulado (curva J) com barras do fluxo mensal, exposição máxima e payback. */
export function CurvaCaixa({ acumulado, mensal, payback, marcos, dataBase }: { acumulado: number[]; mensal: number[]; payback: number | null; marcos: Record<string, number>; dataBase?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect();
  }, []);
  const H = 340, ml = w < 520 ? 60 : 78, mr = 14, mt = 26, mb = 30;
  let fim = acumulado.length - 1;
  while (fim > 1 && Math.abs(mensal[fim]) < 1) fim--;
  const n = Math.min(acumulado.length, fim + 3);
  const a = acumulado.slice(0, n), f = mensal.slice(0, n);
  const vals = [...a, ...f, 0], mx = Math.max(...vals), mn = Math.min(...vals), pad = (mx - mn) * 0.06 || 1;
  const y0 = mx + pad, y1 = mn - pad;
  const Y = (v: number) => mt + ((y0 - v) / (y0 - y1)) * (H - mt - mb);
  const X = (m: number) => ml + (m / Math.max(1, n - 1)) * (w - ml - mr);
  const { m: sel, props } = useMesSobCursor((x) => { const k = Math.round(((x - ml) / (w - ml - mr)) * (n - 1)); return k < 0 || k > n - 1 ? null : k; });
  const bw = Math.max(1, ((w - ml - mr) / n) * 0.6);
  const passo = (() => { const raw = (y0 - y1) / 5, p = 10 ** Math.floor(Math.log10(raw)), q = raw / p; return (q < 1.5 ? 1 : q < 3 ? 2 : q < 7 ? 5 : 10) * p; })();
  const ticks: number[] = []; for (let t = Math.ceil(y1 / passo) * passo; t <= y0; t += passo) ticks.push(t);
  let minM = 0; a.forEach((v, m) => { if (v < a[minM]) minM = m; });
  const pts = a.map((v, m) => `${X(m)},${Y(v)}`).join(" ");
  const poly = `${X(0)},${Y(0)} ${pts} ${X(n - 1)},${Y(0)}`;
  const xs = Math.max(1, Math.round(n / (w < 520 ? 5 : 10) / 6) * 6);
  const marcosVis = Object.entries(marcos).filter(([k]) => ["Lançamento", "Início de obras", "Entrega"].includes(k));
  const dir = X(minM) < w * 0.55;
  return (
    <div ref={ref} className="fig">
      <svg width={w} height={H} role="img" aria-label="Caixa acumulado do empreendimento" {...props}>
        <defs>
          <clipPath id="cpos"><rect x="0" y="0" width={w} height={Y(0)} /></clipPath>
          <clipPath id="cneg"><rect x="0" y={Y(0)} width={w} height={H} /></clipPath>
        </defs>
        {ticks.map((t) => (
          <g key={t}><line x1={ml} x2={w - mr} y1={Y(t)} y2={Y(t)} stroke="var(--line)" />
            <text x={ml - 8} y={Y(t) + 4} textAnchor="end">{curto(t)}</text></g>
        ))}
        {Array.from({ length: Math.ceil(n / xs) }, (_, k) => k * xs).map((m) => <text key={m} x={X(m)} y={H - 8} textAnchor="middle">{m}</text>)}
        {marcosVis.map(([k, m]) => m < n && (
          <g key={k}><line x1={X(m)} x2={X(m)} y1={mt} y2={H - mb} stroke="var(--line)" strokeDasharray="2 3" />
            {w >= 520 && <text x={X(m) + 4} y={mt + 12} className="mini">{k === "Início de obras" ? "Obra" : k}</text>}</g>
        ))}
        {f.map((v, m) => <rect key={m} x={X(m) - bw / 2} width={bw} y={Math.min(Y(v), Y(0))} height={Math.abs(Y(v) - Y(0))} fill={v < 0 ? "var(--neg)" : "var(--c1)"} opacity={0.25} />)}
        <polygon points={poly} fill="var(--c1)" opacity={0.9} clipPath="url(#cpos)" />
        <polygon points={poly} fill="var(--neg)" opacity={0.85} clipPath="url(#cneg)" />
        <line x1={ml} x2={w - mr} y1={Y(0)} y2={Y(0)} stroke="var(--ink)" strokeWidth={1.5} />
        {a[minM] < 0 && (<g>
          <circle cx={X(minM)} cy={Y(a[minM])} r={4} fill="var(--bg)" stroke="var(--neg)" strokeWidth={2} />
          <text className="labr" x={X(minM) + (dir ? 10 : -10)} y={Math.max(Y(a[minM]) - 10, mt + 30)} textAnchor={dir ? "start" : "end"}>{w < 520 ? `Exposição ${curto(a[minM])}` : `Exposição máxima ${curto(a[minM])} · mês ${minM}`}</text>
        </g>)}
        {payback !== null && payback < n && (<g>
          <line x1={X(payback)} x2={X(payback)} y1={mt} y2={H - mb} stroke="var(--ink)" strokeDasharray="4 3" />
          <text className="lab" x={X(payback) + (X(payback) < w * 0.75 ? 6 : -6)} y={mt - 8} textAnchor={X(payback) < w * 0.75 ? "start" : "end"}>Payback · mês {payback}</text>
        </g>)}
        {sel !== null && <g pointerEvents="none"><line x1={X(sel)} x2={X(sel)} y1={mt} y2={H - mb} stroke="var(--ink)" strokeWidth={1} opacity={0.5} />
          <circle cx={X(sel)} cy={Y(a[sel])} r={4.5} fill={a[sel] < 0 ? "var(--neg)" : "var(--c1)"} stroke="var(--card)" strokeWidth={2} /></g>}
      </svg>
      {sel !== null && <Dica x={X(sel)} y={Math.min(Y(a[sel]), H - 110)} largura={w} titulo={`Mês ${sel}${dataBase ? ` · ${mesData(dataBase, sel)}` : ""}`}
        linhas={[["Fluxo do mês", brl(f[sel])], ["Acumulado", brl(a[sel])]]} />}
    </div>
  );
}
