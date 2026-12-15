"use client";
import { useMemo } from "react";
import { CicloCronograma, ETAPAS_SUGERIDAS, ID_BASE, cronogramaPadrao, descendentes, resolverCronograma } from "@/engine/cronograma";
import { normalizarEntradas } from "@/engine/normalizar";
import type { EtapaCronograma, ViabilidadeInput } from "@/engine/types";
import { NumeroInput } from "../ui";
import { mesData } from "../formato";

export function Cronograma({ e, ro, mudar }: { e: ViabilidadeInput; ro: boolean; mudar: (p: string, v: unknown) => void }) {
  const n = normalizarEntradas(e);
  const etapas = n.incorporacao.cronograma?.length ? n.incorporacao.cronograma : cronogramaPadrao(n);
  const set = (l: EtapaCronograma[]) => mudar("incorporacao.cronograma", l);
  const alt = (id: string, c: Partial<EtapaCronograma>) => set(etapas.map((x) => (x.id === id ? { ...x, ...c } : x)));
  const { mes, erro } = useMemo(() => {
    try { return { mes: resolverCronograma(etapas, n.construcao.prazo), erro: null }; }
    catch (x) { return { mes: {} as Record<string, number>, erro: x instanceof CicloCronograma ? x.message : String(x) }; }
  }, [etapas, n.construcao.prazo]);
  const nome = Object.fromEntries(etapas.map((x) => [x.id, x.nome]));
  const ordem = [...etapas].sort((a, b) => (mes[a.id] ?? 0) - (mes[b.id] ?? 0) || etapas.indexOf(a) - etapas.indexOf(b));
  const fim = Math.max(1, ...Object.values(mes));
  const sugestoes = ETAPAS_SUGERIDAS.filter((s) => !etapas.some((x) => x.nome === s.nome));
  const adicionar = (s?: { nome: string; pred: string; meses: number }) =>
    set([...etapas, { id: `e${Date.now().toString(36)}`, nome: s?.nome ?? "Nova etapa", pred: s?.pred ?? "lancamento", meses: s?.meses ?? 1 }]);
  const passo = fim > 72 ? 12 : 6;
  return (
    <fieldset className="card grp cronograma" disabled={ro}>
      <legend>Cronograma</legend>
      <p className="nota">Cada etapa acontece alguns meses depois da etapa da qual depende. Mude uma etapa e todas as seguintes se movem juntas. A entrega é sempre o início de obras mais o prazo de obra (aba Construção). Etapas extras podem ser usadas como início de itens de custo.</p>
      {erro && <p className="erro">{erro}</p>}
      <div className="scroll"><table className="grade crono">
        <thead><tr><th>Etapa</th><th>Depende de</th><th className="num">Meses depois</th><th className="num">Mês</th><th>Data</th><th className="gantt-cab">
          <div className="gantt-eixo">{Array.from({ length: Math.floor(fim / passo) + 1 }, (_, k) => k * passo).map((m) => <span key={m} style={{ left: `${(m / fim) * 100}%` }}>{m}</span>)}</div>
        </th><th /></tr></thead>
        <tbody>{ordem.map((x) => {
          const base = ID_BASE.has(x.id), m = mes[x.id] ?? 0;
          const pred = x.id === "entrega" ? "obras" : x.pred;
          const mp = pred ? mes[pred] ?? 0 : 0;
          const proibidas = descendentes(etapas, x.id);
          return (
            <tr key={x.id} className={base ? "" : "extra"}>
              <td>{base ? <b>{x.nome}</b> : <input aria-label="Nome da etapa" value={x.nome} onChange={(ev) => alt(x.id, { nome: ev.target.value })} />}</td>
              <td>{x.id === "assinatura" ? <span className="nota">início do projeto</span>
                : x.id === "entrega" ? <span className="nota">Início de obras</span>
                : <select aria-label={`Etapa da qual ${x.nome} depende`} value={x.pred ?? ""} onChange={(ev) => alt(x.id, { pred: ev.target.value })}>
                    {etapas.filter((o) => !proibidas.has(o.id)).map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
                  </select>}</td>
              <td className="num">{x.id === "assinatura" ? "—" : x.id === "entrega" ? <span className="nota">{n.construcao.prazo} (prazo de obra)</span>
                : <span className="in"><NumeroInput id={`cr${x.id}`} label={`Meses depois de ${nome[x.pred ?? ""] ?? ""}`} valor={x.meses} onValor={(v) => alt(x.id, { meses: Math.round(v) })} /><span>meses</span></span>}</td>
              <td className="num">{m}</td>
              <td className="data">{mesData(n.dataBase, m)}</td>
              <td className="gantt"><div className="gantt-trilho">
                {pred && m !== mp && <i className="seg" style={{ left: `${(Math.min(m, mp) / fim) * 100}%`, width: `${(Math.abs(m - mp) / fim) * 100}%` }} />}
                <i className={"pt" + (base ? "" : " extra")} style={{ left: `${(m / fim) * 100}%` }} title={`${x.nome}: ${mesData(n.dataBase, m)} (mês ${m})`} />
              </div></td>
              <td>{!base && !ro && <button className="mini" aria-label={`Remover ${x.nome}`} onClick={() => set(etapas.filter((o) => o.id !== x.id))}>×</button>}</td>
            </tr>
          );
        })}</tbody>
      </table></div>
      {!ro && <div className="filtros">
        <button className="sec" onClick={() => adicionar()}>Adicionar etapa</button>
        {sugestoes.length > 0 && <span className="nota">Sugestões:</span>}
        {sugestoes.map((s) => <button key={s.nome} className="mini" onClick={() => adicionar(s)}>+ {s.nome}</button>)}
        {n.incorporacao.cronograma?.length ? <button className="link" onClick={() => mudar("incorporacao.cronograma", undefined)}>Voltar ao cronograma padrão</button> : null}
      </div>}
    </fieldset>
  );
}
