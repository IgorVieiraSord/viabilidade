import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Editor, type Versao } from "@/components/Editor";
import { modeloInicial } from "@/engine/modelo";
import { calcularViabilidade } from "@/engine/viabilidade";
import { resumir } from "@/engine/resumo";
import { lerVersoes, gravarVersoes } from "./stubs/supabase";

function inicial(): Versao[] {
  const e = modeloInicial();
  return [{ id: crypto.randomUUID(), numero: 1, status: "rascunho", entradas: e, resumo: resumir(calcularViabilidade(e)), aprovada_em: null, observacao: null }];
}
function App() {
  const [vs, setVs] = useState<Versao[]>(() => { const v = lerVersoes() ?? inicial(); gravarVersoes(v); return v; });
  useEffect(() => { const f = () => setVs(lerVersoes()); addEventListener("versoes", f); return () => removeEventListener("versoes", f); }, []);
  const recomecar = () => { const v = inicial(); gravarVersoes(v); setVs(v); };
  return (<>
    <header className="topo"><div className="wrap"><span className="marca">Viabilidade</span><span className="empresa">Prévia · dados salvos só neste navegador</span>
      <button className="link" onClick={recomecar}>Recomeçar do exemplo</button></div></header>
    <main className="wrap"><Editor key={vs.map((v) => v.id).join()} empreendimento={{ id: "previa", nome: "Exemplo da planilha v3.5.1" }} versoes={vs} /></main>
  </>);
}
createRoot(document.getElementById("app")!).render(<App />);
