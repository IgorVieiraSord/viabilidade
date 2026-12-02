import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { Editor, type Versao } from "@/components/Editor";

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: e } = await sb.from("empreendimentos").select("id, nome").eq("id", id).maybeSingle();
  if (!e) notFound();
  const { data: versoes } = await sb.from("versoes").select("id, numero, status, entradas, resumo, aprovada_em, observacao").eq("empreendimento_id", id);
  if (!versoes?.some((v) => v.status === "rascunho")) notFound();
  return <Editor key={versoes.map((v) => v.id).join()} empreendimento={e} versoes={versoes as Versao[]} />;
}
