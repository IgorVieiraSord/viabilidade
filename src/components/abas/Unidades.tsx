"use client";
import { useMemo, useState } from "react";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import type { ViabilidadeInput } from "@/engine/types";
import { brl, mesData } from "../formato";

export function Unidades({ r, e, ro, mudar }: { r: ResultadoViabilidade; e: ViabilidadeInput; ro: boolean; mudar: (p: string, v: unknown) => void }) {
  const [torre, setTorre] = useState("todas");
  const [sel, setSel] = useState<string | null>(null);
  const torres = [...new Set(r.unidades.map((u) => String(u.torre)))];
  const lista = r.unidades.filter((u) => torre === "todas" || String(u.torre) === torre);
  const assoc = !!r.associativo;
  const custom = e.comercial.datasVendaCustom ?? {};
  const setData = (cod: string, d: string) => {
    const novo = { ...custom }; if (d) novo[cod] = d; else delete novo[cod];
    mudar("comercial.datasVendaCustom", novo);
  };
  const un = r.unidades.find((u) => u.codigo === sel);
  const fluxoUn = useMemo(() => {
    if (!un) return [];
    return r.fluxo.meses.map((m) => {
      if (assoc) return { m, v: (un.mesVenda === m ? un.atoAssoc : 0) + (un.mesVenda < m && m <= un.mesFim ? un.mensalAssoc : 0), caixa: 0 };
      let v = 0;
      if (un.mesVenda === m) v += un.ato;
      if (un.mesVenda < m && m <= un.mesFim) v += un.mensal;
      if ((m - un.mesVenda) % 12 === 0 && m > un.mesVenda && (m - un.mesVenda) / 12 <= un.nAnuais) v += un.anual;
      v *= r.fluxo.correcaoRecebimentos[m];
      if (un.mesRepasse === m) v += un.repasse * un.fatorRepasse;
      return { m, v, caixa: 0 };
    }).filter((x) => x.v > 0.5);
  }, [un, r, assoc]);
  return (
    <div className="secao-larga">
      <div className="filtros">
        <label>Torre <select value={torre} onChange={(ev) => setTorre(ev.target.value)}><option value="todas">Todas</option>{torres.map((t) => <option key={t}>{t}</option>)}</select></label>
        <span className="nota">{lista.length} unidades à venda. Informe uma data para fixar a venda de uma unidade específica.</span>
      </div>
      <div className="duas larga-esq">
        <div className="card sem-pad"><div className="scroll altura">
          <table className="grade">
            <thead><tr><th>Unidade</th><th>Tipologia</th><th className="num">Área</th><th className="num">VGV</th><th className="num">Venda</th><th>Data fixa</th>
              {assoc ? <><th className="num">Financiado</th><th className="num">Bolso cliente</th></> : <><th className="num">Ato</th><th className="num">Mensal</th><th className="num">Repasse</th></>}</tr></thead>
            <tbody>{lista.map((u) => (
              <tr key={u.codigo} className={sel === u.codigo ? "ativa" : ""} onClick={() => setSel(u.codigo)}>
                <td><button className="link-cel" onClick={() => setSel(u.codigo)}>{u.codigo}</button></td><td>{u.tipologia}</td>
                <td className="num">{u.area.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</td><td className="num">{brl(u.vgv)}</td>
                <td className="num">{mesData(e.dataBase, u.mesVenda)}</td>
                <td><input type="date" aria-label={`Data de venda da ${u.codigo}`} disabled={ro} value={custom[u.codigo] ?? ""} onChange={(ev) => setData(u.codigo, ev.target.value)} /></td>
                {assoc ? <><td className="num">{brl(u.financiado)}</td><td className="num">{brl(u.bolso)}</td></>
                  : <><td className="num">{brl(u.ato)}</td><td className="num">{brl(u.mensal)}</td><td className="num">{brl(u.repasse)}</td></>}
              </tr>
            ))}</tbody>
          </table>
        </div></div>
        <aside className="card">
          {!un ? <p className="nota">Clique em uma unidade para ver o fluxo de pagamento dela.</p> : <>
            <h2>Unidade {un.codigo}</h2>
            <table className="kv"><tbody>
              <tr><td>Tipologia</td><td>{un.tipologia}</td></tr>
              <tr><td>Venda</td><td>{mesData(e.dataBase, un.mesVenda)} (mês {un.mesVenda})</td></tr>
              <tr><td>Repasse</td><td>{mesData(e.dataBase, un.mesRepasse)} (mês {un.mesRepasse})</td></tr>
              <tr><td>Preço</td><td>{brl(un.vgv)}</td></tr>
              {assoc && <tr><td>Financiado pela Caixa</td><td>{brl(un.financiado)}</td></tr>}
            </tbody></table>
            <h3>Pagamentos do cliente</h3>
            <div className="scroll altura-p"><table className="kv"><tbody>{fluxoUn.map((x) => <tr key={x.m}><td>{mesData(e.dataBase, x.m)}</td><td>{brl(x.v)}</td></tr>)}</tbody></table></div>
          </>}
        </aside>
      </div>
    </div>
  );
}
