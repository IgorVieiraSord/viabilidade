"use client";
import { useMemo } from "react";
import { CENARIOS_PADRAO, compararCenarios } from "@/engine/cenarios";
import { indicadores, paybackDefinitivo } from "@/engine/indicadores";
import type { Cenario, ViabilidadeInput } from "@/engine/types";
import { NumeroInput } from "../ui";
import { Linhas } from "../Linhas";
import { curto, pct } from "../formato";

const CORES = ["var(--c1)", "var(--pos)", "var(--neg)", "var(--c4)", "var(--c5)"];

export function Cenarios({ e, ro, mudar }: { e: ViabilidadeInput; ro: boolean; mudar: (p: string, v: unknown) => void }) {
  const cen = e.cenarios ?? CENARIOS_PADRAO;
  const set = (l: Cenario[]) => mudar("cenarios", l);
  const alt = (k: number, c: Partial<Cenario>) => set(cen.map((x, i) => (i === k ? { ...x, ...c } : x)));
  const res = useMemo(() => compararCenarios({ ...e, cenarios: cen }), [e, cen]);
  type Linha = [string, (r: NonNullable<(typeof res)[number]["r"]>) => number | null, (v: number | null) => string, "max" | "min"];
  const linhas: Linha[] = [
    ["Lucro líquido", (r) => r.resultado.lucro, (v) => (v === null ? "—" : curto(v)), "max"],
    ["Margem s/ VGV", (r) => r.resultado.margem, (v) => pct(v), "max"],
    ["VPL", (r) => r.resultado.vpl, (v) => (v === null ? "—" : curto(v)), "max"],
    ["TIR a.a.", (r) => r.resultado.tirAnual, (v) => pct(v), "max"],
    ["TIR modificada a.a.", (r) => (indicadores(r).grupos[0][1].find((i) => i.id === "mtir")?.valor ?? null), (v) => pct(v), "max"],
    ["Exposição máxima", (r) => r.resultado.exposicao, (v) => (v === null ? "—" : curto(v)), "min"],
    ["Tempo com caixa negativo", (r) => indicadores(r).exposicao.meses, (v) => (v === null ? "—" : `${v} meses`), "min"],
    ["Payback", (r) => paybackDefinitivo(r.fluxo.acumulado), (v) => (v === null ? "não paga" : `mês ${v}`), "min"],
    ["Juros pagos", (r) => r.resultado.juros, (v) => (v === null ? "—" : curto(v)), "min"],
    ["Última venda", (r) => Math.max(...r.unidades.map((u) => u.mesVenda)), (v) => (v === null ? "—" : `mês ${v}`), "min"],
    ["VGV de venda", (r) => r.resultado.vgvVenda, (v) => (v === null ? "—" : curto(v)), "max"],
  ];
  return (
    <div className="secao-larga">
      <fieldset className="card grp" disabled={ro}>
        <legend>Cenários</legend>
        <p className="nota">O cenário provável é o das premissas. Os demais aplicam variações sobre ele: preço de venda, custo de obra, ritmo de vendas e atraso no lançamento (que empurra obra e entrega).</p>
        <div className="scroll"><table className="grade">
          <thead><tr><th>Cenário</th><th className="num">Preço de venda</th><th className="num">Custo de obra</th><th className="num">Ritmo de vendas</th><th className="num">Atraso no lançamento</th><th /></tr></thead>
          <tbody>
            <tr><td><b>Provável (premissas)</b></td><td className="num">—</td><td className="num">—</td><td className="num">1,0×</td><td className="num">—</td><td /></tr>
            {cen.map((c, k) => (
              <tr key={k}>
                <td><input aria-label="Nome do cenário" value={c.nome} onChange={(ev) => alt(k, { nome: ev.target.value })} /></td>
                <td className="num"><span className="in"><NumeroInput id={`cp${k}`} label="Variação do preço (%)" valor={c.preco * 100} onValor={(v) => alt(k, { preco: v / 100 })} /><span>%</span></span></td>
                <td className="num"><span className="in"><NumeroInput id={`cc${k}`} label="Variação do custo de obra (%)" valor={c.custoObra * 100} onValor={(v) => alt(k, { custoObra: v / 100 })} /><span>%</span></span></td>
                <td className="num"><span className="in"><NumeroInput id={`cv${k}`} label="Ritmo de vendas" valor={c.velocidade} onValor={(v) => alt(k, { velocidade: Math.max(0.1, v) })} /><span>×</span></span></td>
                <td className="num"><span className="in"><NumeroInput id={`ca${k}`} label="Atraso em meses" valor={c.atraso} onValor={(v) => alt(k, { atraso: Math.max(0, Math.round(v)) })} /><span>meses</span></span></td>
                <td>{!ro && <button className="mini" aria-label="Remover cenário" onClick={() => set(cen.filter((_, i) => i !== k))}>×</button>}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <p className="nota">Ritmo 1,3× vende 30% mais rápido; 0,7× vende 30% mais devagar. Datas de venda fixadas em Unidades não mudam.</p>
        {!ro && <div className="filtros">
          {cen.length < 4 && <button className="sec" onClick={() => set([...cen, { nome: `Cenário ${cen.length + 2}`, preco: 0, custoObra: 0, velocidade: 1, atraso: 0 }])}>Adicionar cenário</button>}
          <button className="mini" onClick={() => set(CENARIOS_PADRAO)}>Restaurar otimista e pessimista</button>
        </div>}
      </fieldset>

      <section className="card sem-pad"><div className="scroll"><table className="grade comparacao">
        <thead><tr><th>Indicador</th>{res.map((x, k) => <th key={k} className="num"><i className="ponto" style={{ background: CORES[k] }} />{x.cenario.nome}</th>)}</tr></thead>
        <tbody>{linhas.map(([nome, f, fmt, melhor]) => {
          const v = res.map((x) => (x.r ? f(x.r) : null));
          const nums = v.filter((x): x is number => x !== null);
          const best = nums.length > 1 ? (melhor === "max" ? Math.max(...nums) : Math.min(...nums)) : null;
          const worst = nums.length > 1 ? (melhor === "max" ? Math.min(...nums) : Math.max(...nums)) : null;
          return <tr key={nome}><td>{nome}</td>{v.map((x, k) => <td key={k} className={"num" + (x !== null && best !== worst && x === best ? " melhor" : x !== null && best !== worst && x === worst ? " pior" : "")}>{fmt(x)}</td>)}</tr>;
        })}</tbody>
      </table></div></section>
      {res.some((x) => x.erro) && <p className="erro">{res.filter((x) => x.erro).map((x) => `${x.cenario.nome}: ${x.erro}`).join(" · ")}</p>}

      <section className="card">
        <div className="card-cab"><h2>Caixa acumulado por cenário</h2><span className="nota">Quanto mais fundo a curva, maior o aporte.</span></div>
        <Linhas dataBase={e.dataBase} series={res.filter((x) => x.r).map((x, k) => ({ nome: x.cenario.nome, valores: x.r!.fluxo.acumulado, cor: CORES[k] }))} />
      </section>
    </div>
  );
}
