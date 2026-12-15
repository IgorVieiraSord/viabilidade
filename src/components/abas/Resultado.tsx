"use client";
import { useEffect, useRef, useState } from "react";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import { dre, indicadores, paybackDefinitivo, type Indicador } from "@/engine/indicadores";
import { CurvaCaixa } from "../CurvaCaixa";
import { Dica, useMesSobCursor } from "../Dica";
import { brl, curto, mesData, n, pct } from "../formato";

const soma = (x: number[]) => x.reduce((a, b) => a + b, 0);

function valorInd(i: Indicador) {
  if (i.valor === null || !isFinite(i.valor)) return "—";
  if (i.formato === "brl") return curto(i.valor);
  if (i.formato === "brlm2") return `${brl(i.valor)}/m²`;
  if (i.formato === "pct") return pct(i.valor);
  if (i.formato === "meses") return `${n(i.valor)} ${i.valor === 1 ? "mês" : "meses"}`;
  return n(i.valor);
}
const SEMAFORO = { ok: "Bom", atencao: "Atenção", ruim: "Fraco" } as const;

export function Resultado({ r, dataBase }: { r: ResultadoViabilidade; dataBase: string }) {
  const R = r.resultado, F = r.fluxo, D = dre(r), ind = indicadores(r);
  const avaliados = ind.grupos.flatMap(([, l]) => l).filter((i) => i.semaforo);
  const conta = { ok: 0, atencao: 0, ruim: 0 };
  avaliados.forEach((i) => conta[i.semaforo!]++);
  const vgv = R.vgvVenda || 1;
  const linhasDre: [string, number, string?][] = [
    ["Receita (clientes + Caixa)", D.receita, "receita"],
    ["Terreno e aquisição", -D.terreno], ["Obra", -D.obra], ["Projetos", -D.projetos], ["Comercial", -D.comercial], ["Incorporação e ADM", -D.incorporacao],
    ["Lucro operacional", D.lucroOperacional, "sub"],
    ["Impostos (RET)", -D.impostos],
    ["Lucro após impostos", D.lucroAposImpostos, "sub"],
    ["Juros do financiamento", -D.juros],
    ["Lucro líquido", D.lucroLiquido, "tot"],
  ];
  const ordem = Object.entries(r.marcos).sort((a, b) => a[1] - b[1]);
  return (
    <div className="resumo">
      <section className="card">
        <div className="card-cab"><h2>Caixa acumulado</h2><span className="nota">Abaixo de zero é o capital que você precisa aportar.</span></div>
        <CurvaCaixa acumulado={F.acumulado} mensal={F.liquido} payback={paybackDefinitivo(F.acumulado)} marcos={r.marcos} dataBase={dataBase} />
      </section>

      <section className="card">
        <div className="card-cab"><h2>Painel de decisão</h2>
          <span className="placar"><b className="ok">{conta.ok} {conta.ok === 1 ? "bom" : "bons"}</b><b className="atencao">{conta.atencao} em atenção</b><b className="ruim">{conta.ruim} {conta.ruim === 1 ? "fraco" : "fracos"}</b></span></div>
        <p className="nota">Cada indicador é comparado com faixas de referência. Os critérios ainda são fixos e vão poder ser configurados por empresa.</p>
        <div className="grupos-ind">
          {ind.grupos.map(([g, itens]) => (
            <div key={g} className="grupo-ind">
              <h3>{g}</h3>
              {itens.map((i) => (
                <div key={i.id} className={"ind " + (i.semaforo ?? "")}>
                  <span className="ind-nome">{i.nome}{i.dica && <small>{i.dica}</small>}</span>
                  <b>{valorInd(i)}</b>
                  {i.semaforo && <em className={"sem " + i.semaforo}>{SEMAFORO[i.semaforo]}</em>}
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <div className="duas">
        <section className="card">
          <h2>Demonstrativo de resultado</h2>
          <table className="dre"><thead><tr><th>Linha</th><th className="num">R$</th><th className="num">% VGV</th></tr></thead>
            <tbody>{linhasDre.map(([k, v, t]) => (
              <tr key={k} className={t ?? ""}><td>{k}</td><td className={"num" + (v < -0.5 ? " neg" : t === "tot" && v > 0 ? " pos" : "")}>{Math.abs(v) < 0.5 ? "—" : brl(v)}</td><td className="num">{Math.abs(v) < 0.5 ? "—" : pct(v / vgv)}</td></tr>
            ))}</tbody></table>
          {D.ajusteCaixa > 0 && <p className="nota">A receita inclui {curto(D.ajusteCaixa)} pagos pela Caixa direto na obra, pela parte financiada das unidades.</p>}
        </section>
        <section className="card">
          <h2>Para onde vai cada real recebido</h2>
          <Composicao D={D} lucro={R.lucro} />
        </section>
      </div>

      <section className="card">
        <div className="card-cab"><h2>Vendas, obra e recebimento</h2><span className="nota">Percentual acumulado de cada um ao longo do projeto.</span></div>
        <CurvasAcumuladas r={r} dataBase={dataBase} />
      </section>

      <section className="card">
        <h2>Fluxo anual</h2>
        <FluxoAnual r={r} dataBase={dataBase} />
      </section>

      <section className="card">
        <h2>Cronograma</h2>
        <ol className="marcos">{ordem.map(([k, m]) => <li key={k}><b>{mesData(dataBase, m)}</b><span>{k}</span><small>mês {m}</small></li>)}</ol>
        <p className="nota">{n(r.produto.unidadesTotais)} unidades em {r.produto.torres} {r.produto.torres === 1 ? "torre" : "torres"} ({n(r.produto.nUnidades)} à venda) · {n(Math.round(r.produto.areaPrivativa))} m² privativos · {n(Math.round(r.produto.areaConstruida))} m² construídos · VGV bruto {curto(R.vgvBruto)}.</p>
      </section>
    </div>
  );
}

function Composicao({ D, lucro }: { D: ReturnType<typeof dre>; lucro: number }) {
  const g: [string, number, string][] = [["Terreno e aquisição", D.terreno, "c1"], ["Obra", D.obra, "c2"], ["Projetos", D.projetos, "c3"], ["Comercial", D.comercial, "c4"],
    ["Incorporação e ADM", D.incorporacao, "c5"], ["Impostos", D.impostos, "c6"], ["Juros", D.juros, "c7"]];
  const rec = D.receita || 1;
  return (<>
    <div className="pilha" role="img" aria-label="Composição da receita">
      {g.map(([k, v, c]) => v > 0 && <i key={k} className={c} style={{ flexGrow: v }} title={`${k}: ${brl(v)}`} />)}
      {lucro > 0 && <i className="lucro" style={{ flexGrow: lucro }} title={`Lucro: ${brl(lucro)}`} />}
    </div>
    <ul className="legenda uma">
      {g.map(([k, v, c]) => <li key={k}><i className={c} /><span>{k}</span><b>{curto(v)}</b><em>{pct(v / rec, 1)}</em></li>)}
      <li className="tot"><i className="lucro" /><span>Lucro líquido</span><b className={lucro < 0 ? "neg" : "pos"}>{curto(lucro)}</b><em>{pct(lucro / rec, 1)}</em></li>
    </ul>
  </>);
}

function CurvasAcumuladas({ r, dataBase }: { r: ResultadoViabilidade; dataBase: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect(); }, []);
  const meses = r.fluxo.meses;
  const acum = (s: number[]) => { const t = soma(s) || 1; let a = 0; return s.map((x) => (a += x) / t); };
  const vendidas = meses.map((m) => r.unidades.filter((u) => u.mesVenda === m).length);
  const series: [string, number[], string][] = [
    ["Unidades vendidas", acum(vendidas), "var(--c4)"],
    ["Obra executada", acum(r.curvas["Curva de obra"]), "var(--c2)"],
    ["Recebimento de clientes", acum(r.fluxo.recebimentos), "var(--pos)"],
    ["Custos pagos", acum(r.fluxo.saidas.map((x, m) => x - r.fluxo.amortizacao[m])), "var(--neg)"],
  ];
  let fim = meses.length - 1; while (fim > 1 && series.every(([, s]) => s[fim - 1] >= 0.9999)) fim--;
  const N = fim + 1, H = 260, ml = 44, mr = 12, mt = 12, mb = 26;
  const X = (m: number) => ml + (m / Math.max(1, N - 1)) * (w - ml - mr), Y = (v: number) => mt + (1 - v) * (H - mt - mb);
  const passo = Math.max(1, Math.round(N / (w < 520 ? 5 : 10) / 6) * 6);
  const { m: sel, props } = useMesSobCursor((x) => { const k = Math.round(((x - ml) / (w - ml - mr)) * (N - 1)); return k < 0 || k > N - 1 ? null : k; });
  return (
    <div ref={ref} className="fig">
      <svg width={w} height={H} role="img" aria-label="Curvas acumuladas de vendas, obra, recebimento e custos" {...props}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => <g key={t}><line x1={ml} x2={w - mr} y1={Y(t)} y2={Y(t)} stroke="var(--line)" /><text x={ml - 6} y={Y(t) + 4} textAnchor="end">{t * 100}%</text></g>)}
        {Array.from({ length: Math.ceil(N / passo) }, (_, k) => k * passo).map((m) => <text key={m} x={X(m)} y={H - 8} textAnchor="middle">{m}</text>)}
        {series.map(([k, s, c]) => <polyline key={k} fill="none" stroke={c} strokeWidth={2.5} points={s.slice(0, N).map((v, m) => `${X(m)},${Y(v)}`).join(" ")} />)}
        {sel !== null && <g pointerEvents="none"><line x1={X(sel)} x2={X(sel)} y1={mt} y2={H - mb} stroke="var(--ink)" opacity={0.5} />{series.map(([k, s, c]) => <circle key={k} cx={X(sel)} cy={Y(s[sel])} r={4} fill={c} stroke="var(--card)" strokeWidth={2} />)}</g>}
      </svg>
      {sel !== null && <Dica x={X(sel)} y={mt + 10} largura={w} titulo={`Mês ${sel} · ${mesData(dataBase, sel)}`} linhas={series.map(([k, s, c]) => [k, pct(s[sel], 0), c] as [string, string, string])} />}
      <ul className="legenda-linhas">{series.map(([k, , c]) => <li key={k}><i style={{ background: c }} />{k}</li>)}</ul>
    </div>
  );
}

function FluxoAnual({ r, dataBase }: { r: ResultadoViabilidade; dataBase: string }) {
  const F = r.fluxo, y0 = Number(dataBase.slice(0, 4)), m0 = Number(dataBase.slice(5, 7)) - 1;
  const anos = new Map<number, { rec: number; fin: number; custo: number; juros: number; liq: number }>();
  F.meses.forEach((m) => {
    const y = y0 + Math.floor((m0 + m) / 12);
    const a = anos.get(y) ?? { rec: 0, fin: 0, custo: 0, juros: 0, liq: 0 };
    a.rec += F.recebimentos[m]; a.fin += F.saque[m] - F.amortizacao[m]; a.juros += F.juros[m];
    a.custo += F.saidas[m] - F.juros[m] - F.amortizacao[m]; a.liq += F.liquido[m];
    anos.set(y, a);
  });
  let acum = 0;
  const linhas = [...anos].filter(([, a]) => Math.abs(a.rec) + Math.abs(a.custo) + Math.abs(a.fin) > 1).map(([y, a]) => ({ y, ...a, acum: (acum += a.liq) }));
  const k = (v: number) => (Math.abs(v) < 500 ? "—" : curto(v));
  return (
    <div className="scroll"><table className="grade anual">
      <thead><tr><th>Ano</th><th className="num">Recebimentos</th><th className="num">Custos</th><th className="num">Financiamento líquido</th><th className="num">Juros</th><th className="num">Saldo do ano</th><th className="num">Acumulado</th></tr></thead>
      <tbody>{linhas.map((l) => (
        <tr key={l.y}><td>{l.y}</td><td className="num">{k(l.rec)}</td><td className={"num" + (l.custo > 500 ? " neg" : "")}>{k(-l.custo)}</td><td className="num">{k(l.fin)}</td>
          <td className={"num" + (l.juros > 500 ? " neg" : "")}>{k(-l.juros)}</td><td className={"num" + (l.liq < 0 ? " neg" : " pos")}>{k(l.liq)}</td><td className={"num" + (l.acum < 0 ? " neg" : "")}>{k(l.acum)}</td></tr>
      ))}</tbody>
    </table></div>
  );
}
