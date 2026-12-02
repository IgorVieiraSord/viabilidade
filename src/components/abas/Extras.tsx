"use client";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import type { ViabilidadeInput } from "@/engine/types";
import { NumeroInput } from "../ui";
import { brl, mesData, pct } from "../formato";

/** Grade de vendas por velocidade: unidades vendidas em cada mês do projeto (meses 1 a 80). */
export function GradeVendas({ e, r, ro, mudar }: { e: ViabilidadeInput; r: ResultadoViabilidade | null; ro: boolean; mudar: (p: string, v: unknown) => void }) {
  const g = Array.from({ length: 80 }, (_, k) => e.comercial.gradeVendas?.[k] ?? 0);
  const total = g.reduce((a, b) => a + b, 0), alvo = r?.produto.nUnidades ?? 0;
  const set = (k: number, v: number) => mudar("comercial.gradeVendas", g.map((x, i) => (i === k ? v : x)));
  const lanc = r?.marcos["Lançamento"] ?? 0;
  const preencher = (porMes: number) => {
    const novo = Array(80).fill(0); let resta = alvo;
    for (let k = Math.max(0, lanc - 1); k < 80 && resta > 0; k++) { novo[k] = Math.min(porMes, resta); resta -= novo[k]; }
    mudar("comercial.gradeVendas", novo);
  };
  return (
    <fieldset className="card grp" disabled={ro}>
      <legend>Grade de vendas (unidades por mês)</legend>
      <p className={"nota" + (alvo && total !== alvo ? " alerta" : "")}>Total na grade: <b>{total}</b> de {alvo} unidades à venda{alvo && total !== alvo ? (total < alvo ? ` · faltam ${alvo - total}, que ficam para o mês 80` : ` · sobram ${total - alvo}`) : ""}.</p>
      {!ro && <div className="filtros">
        <span className="nota">Preencher a partir do lançamento com</span>
        {[2, 4, 6, 8, 10].map((x) => <button key={x} className="mini" onClick={() => preencher(x)}>{x}/mês</button>)}
        <button className="mini" onClick={() => mudar("comercial.gradeVendas", Array(80).fill(0))}>Limpar</button>
      </div>}
      <div className="grade-meses">
        {g.map((v, k) => (
          <label key={k} className={k + 1 === lanc ? "lanc" : ""}>
            <span>{mesData(e.dataBase, k + 1)}</span>
            <NumeroInput id={`gv${k}`} label={`Unidades no mês ${k + 1}`} valor={v} onValor={(x) => set(k, x)} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Curva de obra: padrão ou personalizada mês a mês. */
export function CurvaObraEditor({ e, r, ro, mudar }: { e: ViabilidadeInput; r: ResultadoViabilidade | null; ro: boolean; mudar: (p: string, v: unknown) => void }) {
  if (!r) return null;
  const ini = r.marcos["Início de obras"], fim = r.marcos.Entrega - 1;
  const custom = e.construcao.curvaPersonalizada ?? [];
  const usa = custom.some((x) => x !== null && x !== undefined);
  const curva = r.curvas["Curva de obra"];
  const soma = curva.reduce((a, b) => a + b, 0);
  const meses = Array.from({ length: Math.max(0, fim - ini + 1) }, (_, k) => ini + k);
  const maior = Math.max(...curva, 0.0001);
  const set = (m: number, v: number) => { const c = Array.from({ length: 97 }, (_, i) => custom[i] ?? (usa ? 0 : curva[i])); c[m] = v / 100; mudar("construcao.curvaPersonalizada", c); };
  return (
    <fieldset className="card grp" disabled={ro}>
      <legend>Curva de obra (% executado por mês)</legend>
      <p className={"nota" + (Math.abs(soma - 1) > 1e-6 ? " alerta" : "")}>{usa ? "Curva personalizada." : "Curva padrão (13% nos 6 primeiros meses, 54% nos 10 seguintes e 33% decrescente)."} Soma: <b>{pct(soma, 2)}</b>. Edite um mês para personalizar.</p>
      {usa && !ro && <button className="mini" onClick={() => mudar("construcao.curvaPersonalizada", Array(97).fill(null))}>Voltar para a curva padrão</button>}
      <div className="curva-obra">
        {meses.map((m) => (
          <label key={m}>
            <i style={{ height: `${(curva[m] / maior) * 60}px` }} />
            <span>{mesData(e.dataBase, m)}</span>
            <NumeroInput id={`co${m}`} label={`Obra no mês ${m} (%)`} valor={curva[m] * 100} onValor={(v) => set(m, v)} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** INCC projetado por mês. */
export function InccEditor({ e, ro, mudar }: { e: ViabilidadeInput; ro: boolean; mudar: (p: string, v: unknown) => void }) {
  const v = Array.from({ length: 97 }, (_, k) => e.indices.inccMensal?.[k] ?? 0);
  const set = (k: number, x: number) => mudar("indices.inccMensal", v.map((y, i) => (i === k ? x / 100 : y)));
  const todos = (x: number) => mudar("indices.inccMensal", v.map((_, i) => (i === 0 ? 0 : x / 100)));
  const anual = (1 + (v[1] ?? 0)) ** 12 - 1;
  return (
    <fieldset className="card grp" disabled={ro}>
      <legend>INCC mensal projetado</legend>
      <div className="f"><label htmlFor="incc-todos">Aplicar a todos os meses<small>Hoje o mês 1 equivale a {pct(anual)} a.a.</small></label>
        <span className="in"><NumeroInput id="incc-todos" valor={(v[1] ?? 0) * 100} onValor={todos} /><span>% a.m.</span></span></div>
      <details><summary>Ajustar mês a mês</summary>
        <div className="grade-meses">
          {v.slice(1).map((x, k) => (
            <label key={k}><span>{mesData(e.dataBase, k + 1)}</span><NumeroInput id={`incc${k + 1}`} label={`INCC do mês ${k + 1} (%)`} valor={x * 100} onValor={(y) => set(k + 1, y)} /></label>
          ))}
        </div>
      </details>
    </fieldset>
  );
}

/** ITBI: % do valor do terreno ou valor fixo. */
export function ItbiCampo({ e, mudar }: { e: ViabilidadeInput; mudar: (p: string, v: unknown) => void }) {
  const fixo = e.terreno.itbiValor !== null && e.terreno.itbiValor !== undefined;
  return (
    <>
      <div className="f"><label htmlFor="itbi-modo">ITBI e registro</label>
        <select id="itbi-modo" value={fixo ? "valor" : "pct"} onChange={(ev) => mudar("terreno.itbiValor", ev.target.value === "valor" ? Math.round(e.terreno.valorReferencia * e.terreno.itbiPct) : null)}>
          <option value="pct">% do valor do terreno</option><option value="valor">Valor fixo em R$</option>
        </select></div>
      {fixo
        ? <div className="f"><label htmlFor="itbi-v">Valor do ITBI e registro<small>Pago no mês 0</small></label><span className="in"><NumeroInput id="itbi-v" valor={e.terreno.itbiValor!} onValor={(x) => mudar("terreno.itbiValor", x)} /><span>R$</span></span></div>
        : <div className="f"><label htmlFor="itbi-p">Percentual<small>{brl(e.terreno.valorReferencia * e.terreno.itbiPct)} no mês 0</small></label><span className="in"><NumeroInput id="itbi-p" valor={e.terreno.itbiPct * 100} onValor={(x) => mudar("terreno.itbiPct", x / 100)} /><span>% valor</span></span></div>}
    </>
  );
}
