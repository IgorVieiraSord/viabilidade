import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { modeloInicial } from "@/engine/modelo";
import { calcularViabilidade } from "@/engine/viabilidade";
import { resumir, type Resumo } from "@/engine/resumo";
import { curto, pct } from "@/components/formato";

export default async function Inicio() {
  const sb = await supabaseServer();
  const { data: emps } = await sb.from("empreendimentos").select("id, nome, codigo, endereco, versoes(numero, status, resumo)").order("criado_em", { ascending: false });

  async function criar(f: FormData) {
    "use server";
    const sb = await supabaseServer();
    const { data: m } = await sb.from("membros").select("empresa_id").limit(1).single();
    if (!m) throw new Error("Usuário sem empresa");
    const { data: e, error } = await sb.from("empreendimentos")
      .insert({ empresa_id: m.empresa_id, nome: String(f.get("nome") || "Novo empreendimento"), endereco: String(f.get("endereco") || "") || null })
      .select("id").single();
    if (error) throw error;
    const entradas = modeloInicial();
    const { error: e2 } = await sb.from("versoes").insert({ empreendimento_id: e.id, empresa_id: m.empresa_id, numero: 1, entradas, resumo: resumir(calcularViabilidade(entradas)) });
    if (e2) throw e2;
    redirect(`/empreendimentos/${e.id}`);
  }

  return (
    <div className="inicio">
      <h1>Empreendimentos</h1>
      <form action={criar} className="novo">
        <input name="nome" placeholder="Nome do empreendimento" required aria-label="Nome do empreendimento" />
        <input name="endereco" placeholder="Endereço (opcional)" aria-label="Endereço" />
        <button className="pri">Criar a partir do modelo</button>
      </form>
      <p className="nota">Um empreendimento novo começa com os valores do exemplo da sua planilha v3.5.1. Troque pelos dados do projeto.</p>
      {!emps?.length ? <p className="vazio">Nenhum empreendimento ainda.</p> : (
        <div className="scroll"><table className="grade lista">
          <thead><tr><th>Empreendimento</th><th>Versão</th><th className="num">Lucro</th><th className="num">Margem</th><th className="num">VPL</th><th className="num">TIR a.a.</th><th className="num">Exposição</th></tr></thead>
          <tbody>{emps.map((e) => {
            const vs = (e.versoes ?? []) as { numero: number; status: string; resumo: Resumo | null }[];
            const ap = vs.filter((v) => v.status === "aprovada").sort((a, b) => b.numero - a.numero)[0];
            const s = (ap ?? vs.find((v) => v.status === "rascunho"))?.resumo;
            return (<tr key={e.id}>
              <td><a href={`/empreendimentos/${e.id}`}><b>{e.nome}</b></a>{e.endereco && <small>{e.endereco}</small>}</td>
              <td>{ap ? `v${ap.numero} aprovada` : "Rascunho"}</td>
              <td className="num">{s ? curto(s.lucro) : "—"}</td><td className="num">{s ? pct(s.margem) : "—"}</td>
              <td className={"num" + (s && s.vpl < 0 ? " neg" : "")}>{s ? curto(s.vpl) : "—"}</td><td className="num">{s ? pct(s.tirAnual) : "—"}</td>
              <td className="num">{s ? curto(s.exposicao) : "—"}</td>
            </tr>);
          })}</tbody>
        </table></div>
      )}
    </div>
  );
}
