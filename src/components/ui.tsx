"use client";
import { useEffect, useState } from "react";
import type { ViabilidadeInput } from "@/engine/types";
import { ler, type Campo, type Grupo } from "./campos";
import { brl } from "./formato";

/** Campo numérico que aceita vírgula e só confirma números válidos. */
export function NumeroInput({ id, valor, onValor, label, disabled }: { id: string; valor: number; onValor: (n: number) => void; label?: string; disabled?: boolean }) {
  const fmt = (x: number) => (Math.round(x * 1e4) / 1e4).toString().replace(".", ",");
  const [txt, setTxt] = useState(fmt(valor));
  const [foco, setFoco] = useState(false);
  useEffect(() => { if (!foco) setTxt(fmt(valor)); }, [valor, foco]);
  return <input id={id} aria-label={label} inputMode="decimal" value={txt} disabled={disabled} onFocus={() => setFoco(true)} onBlur={() => setFoco(false)}
    onChange={(e) => { setTxt(e.target.value); const x = Number(e.target.value.replace(/\./g, "").replace(",", ".")); if (e.target.value.trim() !== "" && isFinite(x)) onValor(x); }} />;
}

export function CampoInput({ c, v, set }: { c: Campo; v: unknown; set: (v: unknown) => void }) {
  const id = "f_" + c.p.replace(/\./g, "_");
  let ctrl;
  if (c.t === "bool") ctrl = <input id={id} type="checkbox" className="chave" checked={!!v} onChange={(e) => set(e.target.checked)} />;
  else if (c.t === "sel") ctrl = <select id={id} value={String(v ?? "")} onChange={(e) => set(e.target.value)}>{!v && <option value="">—</option>}{c.o!.map((o) => <option key={o}>{o}</option>)}</select>;
  else if (c.t === "data") ctrl = <input id={id} type="date" value={String(v ?? "").slice(0, 10)} onChange={(e) => set(e.target.value || null)} />;
  else {
    const f = c.t === "pct" ? 100 : 1;
    ctrl = (
      <span className="in">
        <NumeroInput id={id} valor={typeof v === "number" ? v * f : 0} onValor={(x) => set(x / f)} />
        {(() => { const u = c.u ?? (c.t === "pct" ? "%" : c.t === "brl" ? "R$" : c.t === "meses" ? "meses" : ""); return u ? <span>{u}</span> : null; })()}
      </span>
    );
  }
  return (
    <div className={"f" + (c.t === "bool" ? " chk" : "")}>
      <label htmlFor={id}>{c.l}{c.h && <small>{c.h}</small>}</label>{ctrl}
    </div>
  );
}

export function GrupoCampos({ g, e, ro, mudar, children }: { g: Grupo; e: ViabilidadeInput; ro: boolean; mudar: (p: string, v: unknown) => void; children?: React.ReactNode }) {
  if (g.se && !g.se(e)) return null;
  return (
    <fieldset className="card grp" disabled={ro}>
      <legend>{g.titulo}</legend>
      {g.nota && <p className="nota">{g.nota}</p>}
      {g.campos.filter((c) => !c.se || c.se(e)).map((c) => <CampoInput key={c.p} c={c} v={ler(e, c.p)} set={(v) => mudar(c.p, v)} />)}
      {children}
    </fieldset>
  );
}

/** Lista de parcelas (data + valor), usada para terreno e outorga. */
export function TabelaParcelas({ titulo, itens, set, ro, nota }: { titulo: string; itens: { data: string; valor: number }[]; set: (v: { data: string; valor: number }[]) => void; ro: boolean; nota?: string }) {
  const total = itens.reduce((a, x) => a + (x.valor || 0), 0);
  return (
    <fieldset className="card grp" disabled={ro}>
      <legend>{titulo}</legend>
      {nota && <p className="nota">{nota}</p>}
      <table className="grade parcelas">
        <thead><tr><th>Data</th><th className="num">Valor (R$)</th><th /></tr></thead>
        <tbody>
          {itens.map((x, k) => (
            <tr key={k}>
              <td><input type="date" aria-label="Data" value={x.data?.slice(0, 10) ?? ""} onChange={(ev) => set(itens.map((y, i) => (i === k ? { ...y, data: ev.target.value } : y)))} /></td>
              <td className="num"><NumeroInput id={`${titulo}${k}`} label="Valor" valor={x.valor} onValor={(v) => set(itens.map((y, i) => (i === k ? { ...y, valor: v } : y)))} /></td>
              <td>{!ro && <button className="mini" aria-label="Remover parcela" onClick={() => set(itens.filter((_, i) => i !== k))}>×</button>}</td>
            </tr>
          ))}
          {!itens.length && <tr><td colSpan={3} className="vazio-cel">Nenhuma parcela.</td></tr>}
        </tbody>
        {itens.length > 0 && <tfoot><tr><td>Total</td><td className="num">{brl(total)}</td><td /></tr></tfoot>}
      </table>
      {!ro && <button className="sec" onClick={() => set([...itens, { data: itens[itens.length - 1]?.data ?? new Date().toISOString().slice(0, 10), valor: 0 }])}>Adicionar parcela</button>}
    </fieldset>
  );
}
