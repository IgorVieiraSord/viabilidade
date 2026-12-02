"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Login() {
  const [modo, setModo] = useState<"entrar" | "cadastrar">("entrar");
  const [msg, setMsg] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")), password = String(f.get("senha"));
    setCarregando(true); setMsg(null);
    const sb = supabaseBrowser();
    const { error, data } = modo === "entrar"
      ? await sb.auth.signInWithPassword({ email, password })
      : await sb.auth.signUp({ email, password, options: { data: { empresa: String(f.get("empresa") || "Minha empresa") }, emailRedirectTo: `${location.origin}/auth/callback` } });
    setCarregando(false);
    if (error) return setMsg(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
    if (modo === "cadastrar" && !data.session) return setMsg("Enviamos um link de confirmação para o seu e-mail.");
    location.href = "/";
  }
  return (
    <main className="login">
      <h1>Viabilidade</h1>
      <p className="sub">Viabilidade e controle gerencial de incorporação.</p>
      <form onSubmit={enviar}>
        {modo === "cadastrar" && <label>Nome da empresa<input name="empresa" required /></label>}
        <label>E-mail<input name="email" type="email" autoComplete="email" required /></label>
        <label>Senha<input name="senha" type="password" minLength={8} autoComplete={modo === "entrar" ? "current-password" : "new-password"} required /></label>
        <button className="pri" disabled={carregando}>{carregando ? "Aguarde…" : modo === "entrar" ? "Entrar" : "Criar conta"}</button>
        {msg && <p className="aviso">{msg}</p>}
      </form>
      <button className="link" onClick={() => { setModo(modo === "entrar" ? "cadastrar" : "entrar"); setMsg(null); }}>
        {modo === "entrar" ? "Não tem conta? Criar conta" : "Já tem conta? Entrar"}
      </button>
    </main>
  );
}
