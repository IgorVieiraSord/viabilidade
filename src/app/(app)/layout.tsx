import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  const { data: empresa } = await sb.from("empresas").select("nome").limit(1).maybeSingle();
  async function sair() {
    "use server";
    await (await supabaseServer()).auth.signOut();
    redirect("/login");
  }
  return (
    <>
      <header className="topo"><div className="wrap">
        <a href="/" className="marca">Viabilidade</a>
        <span className="empresa">{empresa?.nome}</span>
        <form action={sair}><button className="link">Sair</button></form>
      </div></header>
      <main className="wrap">{children}</main>
    </>
  );
}
