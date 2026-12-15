"use client";
import { useEffect, useRef, useState } from "react";
import { curto } from "./formato";

/** Várias séries de caixa acumulado no mesmo gráfico (cenários ou sócios). */
export function Linhas({ series, altura = 300 }: { series: { nome: string; valores: number[]; cor: string }[]; altura?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect(); }, []);
  if (!series.length) return null;
  let fim = Math.max(...series.map((s) => s.valores.length)) - 1;
  while (fim > 1 && series.every((s) => Math.abs(s.valores[fim] - s.valores[fim - 1]) < 1)) fim--;
  const N = fim + 2, H = altura, ml = w < 520 ? 58 : 72, mr = 12, mt = 14, mb = 26;
  const vals = series.flatMap((s) => s.valores.slice(0, N)).concat(0);
  const mx = Math.max(...vals), mn = Math.min(...vals), pad = (mx - mn) * 0.06 || 1, y0 = mx + pad, y1 = mn - pad;
  const X = (m: number) => ml + (m / Math.max(1, N - 1)) * (w - ml - mr), Y = (v: number) => mt + ((y0 - v) / (y0 - y1)) * (H - mt - mb);
  const raw = (y0 - y1) / 5, p10 = 10 ** Math.floor(Math.log10(raw || 1)), q = raw / p10, passo = (q < 1.5 ? 1 : q < 3 ? 2 : q < 7 ? 5 : 10) * p10;
  const ticks: number[] = []; for (let t = Math.ceil(y1 / passo) * passo; t <= y0; t += passo) ticks.push(t);
  const xs = Math.max(1, Math.round(N / (w < 520 ? 5 : 10) / 6) * 6);
  return (
    <div ref={ref} className="fig">
      <svg width={w} height={H} role="img" aria-label="Caixa acumulado por série">
        {ticks.map((t) => <g key={t}><line x1={ml} x2={w - mr} y1={Y(t)} y2={Y(t)} stroke="var(--line)" /><text x={ml - 6} y={Y(t) + 4} textAnchor="end">{curto(t)}</text></g>)}
        {Array.from({ length: Math.ceil(N / xs) }, (_, k) => k * xs).map((m) => <text key={m} x={X(m)} y={H - 8} textAnchor="middle">{m}</text>)}
        <line x1={ml} x2={w - mr} y1={Y(0)} y2={Y(0)} stroke="var(--ink)" strokeWidth={1.2} />
        {series.map((s) => <polyline key={s.nome} fill="none" stroke={s.cor} strokeWidth={2.5} strokeLinejoin="round" points={s.valores.slice(0, N).map((v, m) => `${X(m)},${Y(v)}`).join(" ")} />)}
      </svg>
      <ul className="legenda-linhas">{series.map((s) => <li key={s.nome}><i style={{ background: s.cor }} />{s.nome}</li>)}</ul>
    </div>
  );
}
