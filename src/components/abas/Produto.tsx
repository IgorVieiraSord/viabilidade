"use client";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import type { Tipologia, ViabilidadeInput } from "@/engine/types";
import { NumeroInput } from "../ui";
import { brl, curto, n } from "../formato";

export function Produto({ e, ro, set, r }: { e: ViabilidadeInput; ro: boolean; set: (t: Tipologia[]) => void; r: ResultadoViabilidade | null }) {
  const t = e.comercial.tipologias;
  const assoc = e.incorporacao.funding === "MCMV / FGTS" || e.incorporacao.funding === "Apoio à Produção";
  const alt = (k: number, campo: keyof Tipologia, v: unknown) => set(t.map((x, i) => (i === k ? { ...x, [campo]: v } : x)));
  const cols: [keyof Tipologia, string, "num" | "txt" | "bool"][] = [["torre", "Torre", "txt"], ["nome", "Tipologia", "txt"], ["pavimentos", "Pav.", "num"], ["unPorPav", "Un/pav", "num"],
    ["areaPrivativa", "Área priv. m²", "num"], ["precoM2", "Preço R$/m²", "num"], ["vagasPorUn", "Vagas/un", "num"], ["permuta", "Permuta?", "bool"], ["qtdPermuta", "Qtd permuta", "num"],
    ["qtdComissao", "Un. comissão", "num"], ...(assoc ? [["avaliacao", "Avaliação Caixa R$", "num"] as [keyof Tipologia, string, "num"]] : [])];
  const novo: Tipologia = { torre: 1, nome: "Nova", pavimentos: 1, unPorPav: 1, areaPrivativa: 50, precoM2: e.comercial.precoRefM2, vagasPorUn: 1, permuta: false, qtdPermuta: 0, qtdComissao: 0, avaliacao: 0 };
  return (
    <div className="secao-larga">
      {r && <div className="mini-kpis">
        <div><b>{n(r.produto.unidadesTotais)}</b><span>unidades</span></div>
        <div><b>{n(r.produto.nUnidades)}</b><span>à venda</span></div>
        <div><b>{curto(r.produto.vgvBruto)}</b><span>VGV bruto</span></div>
        <div><b>{curto(r.produto.vgvVenda)}</b><span>VGV de venda</span></div>
        <div><b>{n(Math.round(r.produto.areaPrivativa))} m²</b><span>área privativa</span></div>
        <div><b>{n(Math.round(r.produto.vagas * 10) / 10)}</b><span>vagas</span></div>
      </div>}
      <div className="card sem-pad"><div className="scroll">
        <table className="grade">
          <thead><tr>{cols.map(([, l, tp]) => <th key={l} className={tp === "num" ? "num" : tp === "bool" ? "ctr" : ""}>{l}</th>)}<th className="num">Unidades</th><th className="num">VGV</th>{!ro && <th />}</tr></thead>
          <tbody>{t.map((x, k) => (
            <tr key={k}>
              {cols.map(([c, l, tp]) => (
                <td key={c} className={tp === "num" ? "num" : tp === "bool" ? "ctr" : ""}>{tp === "bool"
                  ? <input type="checkbox" aria-label={l} disabled={ro} checked={!!x[c]} onChange={(ev) => alt(k, c, ev.target.checked)} />
                  : tp === "txt" ? <input aria-label={l} disabled={ro} value={String(x[c] ?? "")} onChange={(ev) => alt(k, c, ev.target.value)} />
                  : <NumeroInput id={`t${k}${c}`} label={l} disabled={ro} valor={Number(x[c] ?? 0)} onValor={(v) => alt(k, c, v)} />}</td>
              ))}
              <td className="num">{x.pavimentos * x.unPorPav}</td>
              <td className="num">{curto(x.pavimentos * x.unPorPav * x.areaPrivativa * x.precoM2)}</td>
              {!ro && <td><button className="mini" onClick={() => set(t.filter((_, i) => i !== k))} aria-label="Remover tipologia">×</button></td>}
            </tr>
          ))}</tbody>
        </table>
      </div></div>
      {!ro && <button className="sec" onClick={() => set([...t, { ...(t[t.length - 1] ?? novo), nome: "Nova tipologia" }])}>Adicionar tipologia</button>}
      <p className="nota">O fluxo de cada unidade usa o preço de lançamento de referência (Comercial), como na planilha. {r && `VGV bruto ${brl(r.produto.vgvBruto)}.`}{assoc && " A avaliação da Caixa define quanto de cada unidade é financiado."}</p>
    </div>
  );
}
