"use client";
import { useMemo } from "react";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import { NOMES_GRUPOS, calcularSocios, rateioInvalido, sociosPadrao } from "@/engine/cenarios";
import { GRUPOS_RATEIO, type Socios as TSocios, type ViabilidadeInput } from "@/engine/types";
import { NumeroInput } from "../ui";
import { Linhas } from "../Linhas";
import { curto, mesData, pct } from "../formato";

const CORES = ["var(--c1)", "var(--c4)", "var(--c5)", "var(--pos)", "var(--c7)"];

export function Socios({ e, r, ro, mudar }: { e: ViabilidadeInput; r: ResultadoViabilidade; ro: boolean; mudar: (p: string, v: unknown) => void }) {
  const s = e.socios ?? sociosPadrao();
  const set = (x: TSocios) => mudar("socios", x);
  const n = s.nomes.length;
  const setPct = (g: (typeof GRUPOS_RATEIO)[number], k: number, v: number) => set({ ...s, rateio: { ...s.rateio, [g]: s.nomes.map((_, i) => (i === k ? v / 100 : s.rateio[g]?.[i] ?? 0)) } });
  const geral = (k: number, v: number) => set({ ...s, rateio: Object.fromEntries(GRUPOS_RATEIO.map((g) => [g, s.nomes.map((_, i) => (i === k ? v / 100 : s.rateio[g]?.[i] ?? 0))])) as TSocios["rateio"] });
  const adicionar = () => set({ nomes: [...s.nomes, `Sócio ${n}`], rateio: Object.fromEntries(GRUPOS_RATEIO.map((g) => [g, [...(s.rateio[g] ?? []), 0]])) as TSocios["rateio"] });
  const remover = (k: number) => set({ nomes: s.nomes.filter((_, i) => i !== k), rateio: Object.fromEntries(GRUPOS_RATEIO.map((g) => [g, (s.rateio[g] ?? []).filter((_, i) => i !== k)])) as TSocios["rateio"] });
  const invalidos = rateioInvalido(s);
  const res = useMemo(() => calcularSocios(r, s), [r, s]);
  const aporteTotal = res.reduce((a, x) => a + x.aporte, 0) || 1;
  return (
    <div className="secao-larga">
      <fieldset className="card grp" disabled={ro}>
        <legend>Participantes</legend>
        <p className="nota">{n === 1 ? "Hoje o projeto inteiro é de um só dono. Renomeie como quiser (ex.: o nome da sua empresa) e adicione os sócios, investidores ou o dono do terreno." : "Quem participa do empreendimento. Os nomes aparecem nos resultados abaixo."}</p>
        <div className="participantes">
          {s.nomes.map((nome, k) => (
            <div key={k} className="participante">
              <i className="ponto" style={{ background: CORES[k] }} />
              <label className="sr" htmlFor={`socio${k}`}>Nome do participante {k + 1}</label>
              <input id={`socio${k}`} value={nome} placeholder={`Participante ${k + 1}`} onChange={(ev) => set({ ...s, nomes: s.nomes.map((x, i) => (i === k ? ev.target.value : x)) })} />
              {!ro && n > 1 && <button className="mini" aria-label={`Remover ${nome}`} onClick={() => remover(k)}>Remover</button>}
            </div>
          ))}
          {!ro && n < 5 && <button className="sec" onClick={adicionar}>Adicionar participante</button>}
        </div>
      </fieldset>

      {n > 1 && <fieldset className="card grp" disabled={ro}>
        <legend>Como o projeto é dividido</legend>
        <p className="nota">Para dividir tudo na mesma proporção, preencha só a primeira linha (“Aplicar a todos os grupos”). Se cada um entra com uma coisa diferente — o dono do terreno com o terreno, um investidor com a obra — ajuste grupo por grupo. Cada linha precisa somar 100%.</p>
        <div className="scroll"><table className="grade rateio">
          <thead>
            <tr><th>Grupo</th>{s.nomes.map((nome, k) => (
              <th key={k} className="num"><span className="cab-socio"><i className="ponto" style={{ background: CORES[k] }} />{nome || `Participante ${k + 1}`}</span></th>
            ))}<th className="num">Soma</th></tr>
            <tr className="geral"><td>Aplicar a todos os grupos</td>{s.nomes.map((_, k) => (
              <td key={k} className="num"><span className="in"><NumeroInput id={`g${k}`} label="Percentual em todos os grupos" valor={(s.rateio.receita?.[k] ?? 0) * 100} onValor={(v) => geral(k, v)} /><span>%</span></span></td>
            ))}<td /></tr>
          </thead>
          <tbody>{GRUPOS_RATEIO.map((g) => {
            const soma = (s.rateio[g] ?? []).reduce((a, b) => a + (b || 0), 0);
            return (
              <tr key={g} className={invalidos.includes(g) ? "invalida" : ""}><td>{NOMES_GRUPOS[g]}</td>
                {s.nomes.map((_, k) => <td key={k} className="num"><span className="in"><NumeroInput id={`${g}${k}`} label={`${NOMES_GRUPOS[g]} (%)`} valor={(s.rateio[g]?.[k] ?? 0) * 100} onValor={(v) => setPct(g, k, v)} /><span>%</span></span></td>)}
                <td className={"num" + (invalidos.includes(g) ? " neg" : "")}>{pct(soma, 0)}</td></tr>
            );
          })}</tbody>
        </table></div>
      </fieldset>}
      {invalidos.length > 0 && <ul className="avisos"><li>O rateio de {invalidos.map((g) => NOMES_GRUPOS[g].toLowerCase()).join(", ")} não soma 100%: parte do fluxo fica sem dono e os números abaixo não fecham com o total.</li></ul>}

      <div className="cartoes-socios">
        {res.map((x, k) => (
          <section key={k} className="card socio" style={{ borderTopColor: CORES[k] }}>
            <h3>{x.nome}</h3>
            <dl>
              <div><dt>Aporte máximo</dt><dd>{curto(x.aporte)}</dd></div>
              <div><dt>Lucro</dt><dd className={x.lucro < 0 ? "neg" : "pos"}>{curto(x.lucro)}</dd></div>
              <div><dt>Parte do lucro total</dt><dd>{pct(x.participacaoLucro)}</dd></div>
              <div><dt>TIR</dt><dd>{x.tirAnual === null ? "—" : `${pct(x.tirAnual)} a.a.`}</dd></div>
              <div><dt>VPL</dt><dd>{curto(x.vpl)}</dd></div>
              <div><dt>Payback</dt><dd>{x.payback === null ? (x.aporte > 0 ? "não paga" : "sem aporte") : `${mesData(e.dataBase, x.payback)} (mês ${x.payback})`}</dd></div>
            </dl>
          </section>
        ))}
      </div>

      <section className="card">
        <h2>Divisão do aporte máximo</h2>
        <div className="pilha">{res.map((x, k) => x.aporte > 0 && <i key={k} style={{ flexGrow: x.aporte, background: CORES[k] }} title={`${x.nome}: ${curto(x.aporte)}`} />)}</div>
        <ul className="legenda-linhas">{res.map((x, k) => <li key={k}><i style={{ background: CORES[k] }} />{x.nome}: {curto(x.aporte)} ({pct(x.aporte / aporteTotal, 0)})</li>)}</ul>
      </section>

      <section className="card">
        <div className="card-cab"><h2>Caixa acumulado de cada participante</h2></div>
        <Linhas dataBase={e.dataBase} series={res.map((x, k) => ({ nome: x.nome, valores: x.acumulado, cor: CORES[k] }))} />
      </section>
    </div>
  );
}
