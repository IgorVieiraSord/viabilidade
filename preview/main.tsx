import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Editor, type Versao } from "@/components/Editor";
import { calcularViabilidade } from "@/engine/viabilidade";
import { normalizarEntradas } from "@/engine/normalizar";
import { resumir } from "@/engine/resumo";
import type { ViabilidadeInput } from "@/engine/types";
import plano from "../tests/fixtures/excel-v3.5.1.json";
import mcmv from "../tests/fixtures/v21-apoio-antecipacao.json";
import { lerVersoes, gravarVersoes, usarChave } from "./stubs/supabase";

const EXEMPLOS = {
  mcmv: { nome: "Exemplo MCMV · Apoio à Produção", dados: mcmv.inputs },
  plano: { nome: "Exemplo Plano Empresário", dados: plano.inputs },
} as const;
type Ex = keyof typeof EXEMPLOS;

function inicial(ex: Ex): Versao[] {
  const e = normalizarEntradas(structuredClone(EXEMPLOS[ex].dados) as unknown as ViabilidadeInput);
  return [{ id: crypto.randomUUID(), numero: 1, status: "rascunho", entradas: e, resumo: resumir(calcularViabilidade(e)), aprovada_em: null, observacao: null }];
}
const carregar = (ex: Ex): Versao[] => { usarChave(ex); const v = lerVersoes() ?? inicial(ex); gravarVersoes(v); return v; };

function App() {
  const [ex, setEx] = useState<Ex>(() => { try { return (localStorage.getItem("viab-preview-ex") as Ex) || "mcmv"; } catch { return "mcmv"; } });
  const [vs, setVs] = useState<Versao[]>(() => carregar(ex));
  useEffect(() => { const f = () => setVs(lerVersoes()); addEventListener("versoes", f); return () => removeEventListener("versoes", f); }, []);
  const trocar = (x: Ex) => { try { localStorage.setItem("viab-preview-ex", x); } catch { /* */ } setEx(x); setVs(carregar(x)); };
  const recomecar = () => { const v = inicial(ex); gravarVersoes(v); setVs(v); };
  return (<>
    <header className="topo"><div className="wrap"><span className="marca">Viabilidade</span><span className="empresa">Prévia · dados salvos só neste navegador</span>
      <select aria-label="Exemplo" value={ex} onChange={(e) => trocar(e.target.value as Ex)} style={{ background: "#16364b", color: "#fff", borderColor: "#2b4f66" }}>
        {Object.entries(EXEMPLOS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
      </select>
      <button className="link" onClick={recomecar}>Recomeçar exemplo</button></div></header>
    <div className="wrap"><Editor key={ex + vs.map((v) => v.id).join()} empreendimento={{ id: ex, nome: EXEMPLOS[ex].nome }} versoes={vs} /></div>
  </>);
}
createRoot(document.getElementById("app")!).render(<App />);
