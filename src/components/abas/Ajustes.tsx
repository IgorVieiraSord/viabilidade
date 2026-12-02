"use client";
import { useState } from "react";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import type { AjusteUnidade, ViabilidadeInput } from "@/engine/types";
import { NumeroInput } from "../ui";
import { brl, mesData } from "../formato";

export function Ajustes({ e, r, ro, mudar }: { e: ViabilidadeInput; r: ResultadoViabilidade | null; ro: boolean; mudar: (p: string, v: unknown) => void }) {
  const aj = e.ajustes ?? [];
  const set = (l: AjusteUnidade[]) => mudar("ajustes", l);
  const [novoCod, setNovoCod] = useState("");
  const codigos = r?.unidades.map((u) => u.codigo) ?? [];
  const soma = (s?: number[]) => (s ?? []).reduce((a, b) => a + b, 0);
  return (
    <div className="secao-larga">
      <p className="nota">Para unidades vendidas fora do padrão (SCP, permuta negociada, venda à vista…): o sistema retira o recebimento padrão da unidade e coloca os valores que você informar, mês a mês.</p>
      {r && aj.length > 0 && <div className="mini-kpis">
        <div><b>{brl(soma(r.ajustes.removido))}</b><span>recebimento padrão removido</span></div>
        <div><b>{brl(soma(r.ajustes.lancado))}</b><span>recebimento informado</span></div>
        <div><b className={soma(r.ajustes.delta) < 0 ? "neg" : "pos"}>{brl(soma(r.ajustes.delta))}</b><span>efeito na receita</span></div>
      </div>}
      {!ro && <div className="filtros">
        <label>Unidade <input list="lista-unidades" value={novoCod} onChange={(ev) => setNovoCod(ev.target.value)} placeholder="ex.: 1-101" /></label>
        <datalist id="lista-unidades">{codigos.map((c) => <option key={c} value={c} />)}</datalist>
        <button className="sec" disabled={!codigos.includes(novoCod) || aj.some((a) => a.codigo === novoCod)}
          onClick={() => { set([...aj, { codigo: novoCod, tipo: "SCP", valores: [] }]); setNovoCod(""); }}>Adicionar ajuste</button>
      </div>}
      {!aj.length && <div className="card vazio">Nenhuma unidade ajustada.</div>}
      {aj.map((a, k) => <AjusteCard key={a.codigo} a={a} dataBase={e.dataBase} ro={ro} un={r?.unidades.find((u) => u.codigo === a.codigo)}
        set={(x) => set(aj.map((y, i) => (i === k ? x : y)))} remover={() => set(aj.filter((_, i) => i !== k))} />)}
    </div>
  );
}

function AjusteCard({ a, set, remover, ro, dataBase, un }: { a: AjusteUnidade; set: (a: AjusteUnidade) => void; remover: () => void; ro: boolean; dataBase: string; un?: { vgv: number; mesVenda: number } }) {
  const [mes, setMes] = useState(un?.mesVenda ?? 0);
  const linhas = a.valores.map((v, m) => ({ m, v })).filter((x) => x.v);
  const setValor = (m: number, v: number) => { const vals = [...a.valores]; while (vals.length <= m) vals.push(0); vals[m] = v; set({ ...a, valores: vals }); };
  return (
    <fieldset className="card grp" disabled={ro}>
      <legend>Unidade {a.codigo}</legend>
      <div className="filtros">
        <label>Tipo <select value={a.tipo} onChange={(ev) => set({ ...a, tipo: ev.target.value as AjusteUnidade["tipo"] })}><option>SCP</option><option>Venda Normal</option></select></label>
        {un && <span className="nota">Preço padrão {brl(un.vgv)} · venda padrão em {mesData(dataBase, un.mesVenda)}</span>}
        {!ro && <button className="mini" onClick={remover}>Remover ajuste</button>}
      </div>
      <table className="grade parcelas">
        <thead><tr><th>Mês</th><th className="num">Recebimento (R$)</th><th /></tr></thead>
        <tbody>
          {linhas.map(({ m, v }) => (
            <tr key={m}><td>{mesData(dataBase, m)} <small className="nota">(mês {m})</small></td>
              <td className="num"><NumeroInput id={`aj${a.codigo}${m}`} label="Valor" valor={v} onValor={(x) => setValor(m, x)} /></td>
              <td>{!ro && <button className="mini" aria-label="Remover mês" onClick={() => setValor(m, 0)}>×</button>}</td></tr>
          ))}
          {!linhas.length && <tr><td colSpan={3} className="vazio-cel">Sem recebimentos: a unidade não gera receita.</td></tr>}
        </tbody>
        <tfoot><tr><td>Total</td><td className="num">{brl(a.valores.reduce((x, y) => x + y, 0))}</td><td /></tr></tfoot>
      </table>
      {!ro && <div className="filtros">
        <label>Mês do projeto <input type="number" min={0} max={96} value={mes} onChange={(ev) => setMes(Math.max(0, Math.min(96, Number(ev.target.value))))} /></label>
        <span className="nota">{mesData(dataBase, mes)}</span>
        <button className="sec" onClick={() => setValor(mes, a.valores[mes] || 1)}>Adicionar mês</button>
      </div>}
    </fieldset>
  );
}
