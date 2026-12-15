import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Editor, type Versao } from "@/components/Editor";
import { calcularViabilidade } from "@/engine/viabilidade";
import { normalizarEntradas } from "@/engine/normalizar";
import { resumir, type Resumo } from "@/engine/resumo";
import type { ViabilidadeInput } from "@/engine/types";
import { curto, pct } from "@/components/formato";
import plano from "../tests/fixtures/excel-v3.5.1.json";
import mcmv from "../tests/fixtures/v21-apoio-antecipacao.json";
import { lerVersoes, gravarVersoes, usarChave } from "./stubs/supabase";

const PROJETOS = {
  mcmv: { nome: "Residencial MCMV (exemplo)", local: "Sua planilha MCMV · 2 torres · Apoio à Produção", dados: mcmv.inputs },
  plano: { nome: "Edifício Plano Empresário (exemplo)", local: "Planilha v3.5.1 · 1 torre · Plano Empresário", dados: plano.inputs },
} as const;
type Id = keyof typeof PROJETOS;

function inicial(id: Id): Versao[] {
  const e = normalizarEntradas(structuredClone(PROJETOS[id].dados) as unknown as ViabilidadeInput);
  return [{ id: crypto.randomUUID(), numero: 1, status: "rascunho", entradas: e, resumo: resumir(calcularViabilidade(e)), aprovada_em: null, observacao: null }];
}
const carregar = (id: Id): Versao[] => { usarChave(id); const v = lerVersoes() ?? inicial(id); gravarVersoes(v); return v; };

function Lista({ abrir, recomecar }: { abrir: (id: Id) => void; recomecar: () => void }) {
  const linhas = (Object.keys(PROJETOS) as Id[]).map((id) => {
    const vs = carregar(id);
    const ap = vs.filter((v) => v.status === "aprovada").sort((a, b) => b.numero - a.numero)[0];
    const s: Resumo | null = (ap ?? vs.find((v) => v.status === "rascunho"))?.resumo ?? null;
    const funding = (vs.find((v) => v.status === "rascunho")?.entradas as ViabilidadeInput).incorporacao.funding;
    return { id, s, ap, funding };
  });
  return (
    <div className="inicio">
      <h1>Empreendimentos</h1>
      <p className="nota">Na prévia há dois projetos de exemplo. No sistema, esta lista mostra os empreendimentos da sua empresa e o botão “Novo empreendimento”.</p>
      <div className="card sem-pad"><div className="scroll"><table className="grade lista lista-proj">
        <thead><tr><th>Empreendimento</th><th>Funding</th><th>Versão</th><th className="num">Lucro</th><th className="num">Margem</th><th className="num">VPL</th><th className="num">TIR a.a.</th><th className="num">Exposição</th></tr></thead>
        <tbody>{linhas.map(({ id, s, ap, funding }) => (
          <tr key={id} onClick={() => abrir(id)}>
            <td><button className="link-cel" onClick={() => abrir(id)}>{PROJETOS[id].nome}</button><small>{PROJETOS[id].local}</small></td>
            <td>{funding}</td><td>{ap ? `v${ap.numero} aprovada` : "Rascunho"}</td>
            <td className={"num" + (s && s.lucro < 0 ? " neg" : "")}>{s ? curto(s.lucro) : "—"}</td><td className="num">{s ? pct(s.margem) : "—"}</td>
            <td className={"num" + (s && s.vpl < 0 ? " neg" : "")}>{s ? curto(s.vpl) : "—"}</td><td className="num">{s ? pct(s.tirAnual) : "—"}</td>
            <td className="num">{s ? curto(s.exposicao) : "—"}</td>
          </tr>
        ))}</tbody>
      </table></div></div>
      <button className="link" onClick={recomecar}>Recomeçar os exemplos</button>
    </div>
  );
}

function App() {
  const [aberto, setAberto] = useState<Id | null>(null);
  const [vs, setVs] = useState<Versao[]>([]);
  const [, setTick] = useState(0);
  useEffect(() => { const f = () => setVs(lerVersoes()); addEventListener("versoes", f); return () => removeEventListener("versoes", f); }, []);
  const abrir = (id: Id) => { setVs(carregar(id)); setAberto(id); window.scrollTo({ top: 0 }); };
  const recomecar = () => { (Object.keys(PROJETOS) as Id[]).forEach((id) => { usarChave(id); gravarVersoes(inicial(id)); }); setTick((t) => t + 1); };
  return (<>
    <header className="topo"><div className="wrap"><span className="marca">Viabilidade</span><span className="empresa">Prévia · dados salvos só neste navegador</span></div></header>
    <div className="wrap">{aberto
      ? <Editor key={aberto + vs.map((v) => v.id).join()} empreendimento={{ id: aberto, nome: PROJETOS[aberto].nome }} versoes={vs}
          voltar={() => { setAberto(null); history.replaceState(null, "", " "); }} />
      : <Lista abrir={abrir} recomecar={recomecar} />}</div>
  </>);
}
createRoot(document.getElementById("app")!).render(<App />);
