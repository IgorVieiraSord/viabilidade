"use client";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import type { ConfigLinha, ItemCusto, LinhaCusto, ViabilidadeInput } from "@/engine/types";
import { normalizarEntradas } from "@/engine/normalizar";
import { CURVAS, MARCOS } from "../campos";
import { NumeroInput } from "../ui";
import { brl } from "../formato";

const GRUPOS: [string, [LinhaCusto, string][]][] = [
  ["Terreno e aquisição", [["terreno", "Terreno (dinheiro)"], ["permutaFinanceira", "Permuta financeira"], ["comissaoCompra", "Comissão de compra"], ["outorga", "Outorga onerosa"]]],
  ["Projetos e obra", [["projetos", "Projetos e aprovações"], ["obra", "Obra (líq. retenção)"], ["retencao", "Retenção liberada"], ["admObra", "Adm. de obra (terceirizada)"], ["contingencia", "Contingência"]]],
  ["Comercial", [["comissaoImob", "Comissão de imobiliárias"], ["premiacao", "Premiação de vendas"], ["mktInstitucional", "Marketing institucional"], ["mktProduto", "Marketing produto / trade"], ["maquete", "Maquete"], ["stand", "Stand / decorado"], ["manutStand", "Manutenção do stand"]]],
  ["Incorporação e tributos", [["taxaIncorporacao", "Taxa de incorporação"], ["adm", "ADM (% VGV)"], ["incorporacao", "Incorporação (% VGV)"], ["impostos", "Impostos (RET)"]]],
];
const NOMES = Object.fromEntries(GRUPOS.flatMap(([, l]) => l)) as Record<LinhaCusto, string>;

export function Custos({ e, r, ro, mudar }: { e: ViabilidadeInput; r: ResultadoViabilidade | null; ro: boolean; mudar: (p: string, v: unknown) => void }) {
  const n = normalizarEntradas(e);
  const linhas = n.custos.linhas, itens = n.custos.itens;
  const setLinha = (k: LinhaCusto, c: Partial<ConfigLinha>) => mudar("custos", { ...n.custos, linhas: { ...linhas, [k]: { ...linhas[k], ...c } } });
  const setItens = (novo: ItemCusto[]) => mudar("custos", { ...n.custos, itens: novo });
  const total = (k: LinhaCusto | "naoPrevistos") => (r ? r.linhas[k].reduce((a, b) => a + b, 0) : 0);
  const detalhados = (Object.keys(linhas) as LinhaCusto[]).filter((k) => linhas[k].detalhado);
  return (
    <div className="secao-larga">
      <p className="nota">Cada linha da viabilidade: quando é paga (distribuição) e se entra no cálculo. Em “Detalhar”, a linha passa a ser a soma dos itens que você lançar abaixo, em vez do percentual.</p>
      <div className="card sem-pad"><div className="scroll">
        <table className="grade custos">
          <thead><tr><th>Linha</th><th className="num">Total no fluxo</th><th>Distribuição</th><th className="ctr">Incide</th><th className="ctr">Detalhar</th></tr></thead>
          {GRUPOS.map(([g, ls]) => (
            <tbody key={g}>
              <tr className="bloco"><td colSpan={5}>{g}</td></tr>
              {ls.map(([k, nome]) => (
                <tr key={k} className={!linhas[k].incide && !linhas[k].detalhado ? "apagada" : ""}>
                  <td>{nome}</td><td className="num">{brl(total(k))}</td>
                  <td><select aria-label={`Distribuição de ${nome}`} disabled={ro || linhas[k].detalhado} value={linhas[k].curva} onChange={(ev) => setLinha(k, { curva: ev.target.value as ConfigLinha["curva"] })}>{CURVAS.map((c) => <option key={c}>{c}</option>)}</select></td>
                  <td className="ctr"><input type="checkbox" aria-label={`${nome} incide`} disabled={ro || linhas[k].detalhado} checked={linhas[k].incide} onChange={(ev) => setLinha(k, { incide: ev.target.checked })} /></td>
                  <td className="ctr"><input type="checkbox" aria-label={`Detalhar ${nome}`} disabled={ro} checked={!!linhas[k].detalhado} onChange={(ev) => setLinha(k, { detalhado: ev.target.checked })} /></td>
                </tr>
              ))}
            </tbody>
          ))}
          <tbody><tr className="tot"><td>Gastos não previstos</td><td className="num">{brl(total("naoPrevistos"))}</td><td colSpan={3} className="nota">lance os itens abaixo</td></tr></tbody>
        </table>
      </div></div>

      {[...detalhados, "naoPrevistos" as const].map((k) => (
        <ItensLinha key={k} titulo={k === "naoPrevistos" ? "Gastos não previstos" : `${NOMES[k]} (detalhado)`} linha={k} ro={ro}
          itens={itens.filter((it) => it.linha === k)} set={(lst) => setItens([...itens.filter((it) => it.linha !== k), ...lst])} />
      ))}
    </div>
  );
}

function ItensLinha({ titulo, linha, itens, set, ro }: { titulo: string; linha: ItemCusto["linha"]; itens: ItemCusto[]; set: (l: ItemCusto[]) => void; ro: boolean }) {
  const alt = (k: number, c: Partial<ItemCusto>) => set(itens.map((x, i) => (i === k ? { ...x, ...c } : x)));
  const total = itens.reduce((a, x) => a + (x.valor || 0), 0);
  return (
    <fieldset className="card grp" disabled={ro}>
      <legend>{titulo}</legend>
      <div className="scroll"><table className="grade">
        <thead><tr><th>Item</th><th className="num">Valor total (R$)</th><th>Começa em</th><th className="num">Meses após</th><th className="num">Parcelas</th><th /></tr></thead>
        <tbody>
          {itens.map((x, k) => (
            <tr key={k}>
              <td><input aria-label="Item" value={x.nome} onChange={(ev) => alt(k, { nome: ev.target.value })} /></td>
              <td className="num"><NumeroInput id={`${linha}v${k}`} label="Valor" valor={x.valor} onValor={(v) => alt(k, { valor: v })} /></td>
              <td><select aria-label="Marco" value={x.marco} onChange={(ev) => alt(k, { marco: ev.target.value as ItemCusto["marco"] })}>{MARCOS.map((m) => <option key={m}>{m}</option>)}</select></td>
              <td className="num"><NumeroInput id={`${linha}m${k}`} label="Meses após o marco" valor={x.mesesAposMarco} onValor={(v) => alt(k, { mesesAposMarco: v })} /></td>
              <td className="num"><NumeroInput id={`${linha}p${k}`} label="Parcelas" valor={x.parcelas} onValor={(v) => alt(k, { parcelas: v })} /></td>
              <td>{!ro && <button className="mini" aria-label="Remover item" onClick={() => set(itens.filter((_, i) => i !== k))}>×</button>}</td>
            </tr>
          ))}
          {!itens.length && <tr><td colSpan={6} className="vazio-cel">Nenhum item lançado.</td></tr>}
        </tbody>
        {itens.length > 0 && <tfoot><tr><td>Total</td><td className="num">{brl(total)}</td><td colSpan={4} /></tr></tfoot>}
      </table></div>
      {!ro && <button className="sec" onClick={() => set([...itens, { linha, cod: "", nome: "Novo item", valor: 0, marco: "Assinatura (data-base)", mesesAposMarco: 0, parcelas: 1 }])}>Adicionar item</button>}
    </fieldset>
  );
}
