"use client";
import { Component, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { calcularViabilidade, type ResultadoViabilidade } from "@/engine/viabilidade";
import { validar } from "@/engine/modelo";
import { normalizarEntradas } from "@/engine/normalizar";
import { resumir, type Resumo } from "@/engine/resumo";
import { paybackDefinitivo } from "@/engine/indicadores";
import type { ViabilidadeInput } from "@/engine/types";
import { supabaseBrowser } from "@/lib/supabase/client";
import { SECOES, gravar } from "./campos";
import { GrupoCampos, TabelaParcelas } from "./ui";
import { curto, pct } from "./formato";
import { Resultado } from "./abas/Resultado";
import { Fluxo } from "./abas/Fluxo";
import { Produto } from "./abas/Produto";
import { Unidades } from "./abas/Unidades";
import { Custos } from "./abas/Custos";
import { Ajustes } from "./abas/Ajustes";
import { Cenarios } from "./abas/Cenarios";
import { Socios } from "./abas/Socios";
import { ResumoSecao } from "./abas/ResumoSecao";
import { Cronograma } from "./abas/Cronograma";
import { CurvaObraEditor, GradeVendas, InccEditor, ItbiCampo } from "./abas/Extras";

export interface Versao {
  id: string; numero: number; status: "rascunho" | "aprovada"; entradas: ViabilidadeInput;
  resumo: Resumo | null; aprovada_em: string | null; observacao: string | null;
}

const MENU: [string, [string, string][]][] = [
  ["Análise", [["resumo", "Resultado"], ["cenarios", "Cenários"], ["socios", "Sócios"], ["fluxo", "Fluxo mensal"], ["unidades", "Unidades"]]],
  ["Premissas", [["produto", "Produto"], ["terreno", "Terreno"], ["comercial", "Comercial"], ["vendas", "Vendas"], ["incorporacao", "Incorporação"],
    ["financiamento", "Financiamento"], ["construcao", "Construção"], ["custos", "Custos"], ["indices", "Índices"]]],
  ["Ajustes e aprovação", [["ajustes", "Ajustes por unidade"], ["versoes", "Versões"]]],
];
const IDS = MENU.flatMap(([, l]) => l.map(([id]) => id));
const TITULOS = Object.fromEntries(MENU.flatMap(([, l]) => l));

function calcular(e: ViabilidadeInput): { r: ResultadoViabilidade | null; erro: string | null } {
  try { return { r: calcularViabilidade(e), erro: null }; } catch (x) { return { r: null, erro: (x as Error).message }; }
}

export function Editor({ empreendimento, versoes, voltar }: { empreendimento: { id: string; nome: string }; versoes: Versao[]; voltar?: () => void }) {
  const router = useRouter();
  const rascunho = versoes.find((v) => v.status === "rascunho")!;
  const [aba, setAbaEstado] = useState(() => {
    const h = typeof window === "undefined" ? "" : window.location.hash.slice(1);
    return IDS.includes(h) ? h : "resumo";
  });
  const setAba = (a: string) => { setAbaEstado(a); history.replaceState(null, "", "#" + a); window.scrollTo({ top: 0 }); };
  const [verId, setVerId] = useState(rascunho.id);
  const [entradas, setEntradas] = useState<ViabilidadeInput>(() => normalizarEntradas(rascunho.entradas));
  const [salvo, setSalvo] = useState<"salvo" | "salvando" | "pendente" | "erro">("salvo");
  const versaoVista = versoes.find((v) => v.id === verId)!;
  const ro = versaoVista.status === "aprovada";
  const dados = useMemo(() => (ro ? normalizarEntradas(versaoVista.entradas) : entradas), [ro, versaoVista, entradas]);
  const { r, erro } = useMemo(() => calcular(dados), [dados]);
  const avisos = useMemo(() => validar(dados), [dados]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (salvo !== "pendente") return;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setSalvo("salvando");
      const { error } = await supabaseBrowser().from("versoes").update({ entradas, resumo: r ? resumir(r) : null }).eq("id", rascunho.id);
      setSalvo(error ? "erro" : "salvo");
    }, 1000);
    return () => clearTimeout(timer.current);
  }, [entradas, salvo, r, rascunho.id]);

  const mudar = (p: string, v: unknown) => { if (ro) return; setEntradas((e) => gravar(e, p, v)); setSalvo("pendente"); };
  const aprovado = versoes.filter((v) => v.status === "aprovada").sort((a, b) => b.numero - a.numero)[0];
  const secao = SECOES.find((s) => s.id === aba);

  return (
    <div className="editor">
      <div className="cab">
        <div>
          {voltar ? <button className="voltar link-voltar" onClick={voltar}>← Empreendimentos</button> : <a href="/" className="voltar">← Empreendimentos</a>}
          <h1>{empreendimento.nome}</h1>
        </div>
        <div className="estado">
          <select value={verId} onChange={(e) => setVerId(e.target.value)} aria-label="Versão">
            {[...versoes].sort((a, b) => b.numero - a.numero).map((v) => (
              <option key={v.id} value={v.id}>{v.status === "rascunho" ? `Rascunho (v${v.numero})` : `v${v.numero} aprovada`}</option>
            ))}
          </select>
          <span className={"salvo " + (ro ? "ro" : salvo)}>{ro ? "Somente leitura" : { salvo: "Salvo", salvando: "Salvando…", pendente: "Alterado", erro: "Erro ao salvar" }[salvo]}</span>
        </div>
      </div>

      {r && <Kpis r={r} aprovado={aprovado?.resumo ?? null} />}

      <div className="corpo">
        <nav className="menu" aria-label="Seções">
          {MENU.map(([g, itens]) => (
            <div key={g} className="menu-grupo">
              <span>{g}</span>
              {itens.map(([id, t]) => <button key={id} aria-current={aba === id ? "page" : undefined} onClick={() => setAba(id)}>{t}</button>)}
            </div>
          ))}
        </nav>

        <main className="conteudo"><ProtecaoErro chave={aba + JSON.stringify(dados).length}>
          <div className="conteudo-cab">
            <h2>{TITULOS[aba]}</h2>
            {secao && <p>{secao.descricao}</p>}
          </div>
          {erro && <p className="erro">{erro}</p>}
          {avisos.length > 0 && <ul className="avisos">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>}

          {aba === "resumo" && r && <Resultado r={r} dataBase={dados.dataBase} />}
          {aba === "fluxo" && r && <Fluxo r={r} dataBase={dados.dataBase} />}
          {aba === "cenarios" && <Cenarios e={dados} ro={ro} mudar={mudar} />}
          {aba === "socios" && r && <Socios e={dados} r={r} ro={ro} mudar={mudar} />}
          {aba === "unidades" && r && <Unidades r={r} e={dados} ro={ro} mudar={mudar} />}
          {aba === "produto" && <Produto e={dados} ro={ro} set={(t) => mudar("comercial.tipologias", t)} r={r} />}
          {aba === "custos" && <Custos e={dados} r={r} ro={ro} mudar={mudar} irAba={setAba} />}
          {aba === "ajustes" && <Ajustes e={dados} r={r} ro={ro} mudar={mudar} />}
          {aba === "versoes" && <Versoes versoes={versoes} rascunhoId={rascunho.id} atual={r ? resumir(r) : null} salvo={salvo === "salvo"} onAprovada={() => router.refresh()} />}
          {aba === "financiamento" && r && <MotorFinanciamento e={dados} r={r} />}
          {secao && r && <ResumoSecao id={aba} r={r} e={dados} />}
          {aba === "incorporacao" && <Cronograma e={dados} ro={ro} mudar={mudar} />}
          {secao && (
            <div className="secao">
              {secao.grupos.map((g) => (
                <GrupoCampos key={g.titulo} g={g} e={dados} ro={ro} mudar={mudar}>
                  {aba === "terreno" && g.titulo === "IPTU e ITBI" && <ItbiCampo e={dados} mudar={mudar} />}
                </GrupoCampos>
              ))}
              {aba === "terreno" && dados.terreno.pagaDinheiro && <TabelaParcelas titulo="Parcelas do terreno em dinheiro" ro={ro}
                itens={dados.terreno.parcelasDinheiro} set={(v) => mudar("terreno.parcelasDinheiro", v)} nota="Corrigidas pelo INCC conforme a opção acima." />}
              {aba === "incorporacao" && <TabelaParcelas titulo="Outorga onerosa" ro={ro} itens={dados.incorporacao.outorga}
                set={(v) => mudar("incorporacao.outorga", v)} nota="Potencial construtivo adicional pago à prefeitura." />}
              {aba === "indices" && <InccEditor e={dados} ro={ro} mudar={mudar} />}
            </div>
          )}
          {secao && <div className="secao-larga">
            {aba === "vendas" && dados.comercial.modoVendas === "Velocidade" && <GradeVendas e={dados} r={r} ro={ro} mudar={mudar} />}
            {aba === "construcao" && <CurvaObraEditor e={dados} r={r} ro={ro} mudar={mudar} />}
          </div>}
        </ProtecaoErro></main>
      </div>
    </div>
  );
}

function Kpis({ r, aprovado }: { r: ResultadoViabilidade; aprovado: Resumo | null }) {
  const R = r.resultado;
  const estado = R.lucro <= 0 ? "bad" : R.vpl > 0 ? "ok" : "mid";
  const texto = { ok: "Viável", mid: "Lucro abaixo da TMA", bad: "Inviável" }[estado];
  const tma = (1 + R.tmaMensal) ** 12 - 1;
  const d = (a: number, b: number | undefined) => (aprovado && b !== undefined && Math.abs(a - b) > 1 ? <small className={a - b < 0 ? "neg" : "pos"}>{a - b >= 0 ? "▲ " : "▼ "}{curto(Math.abs(a - b))} vs aprovado</small> : null);
  return (
    <section className={"kpis " + estado}>
      <div className="veredito"><span>{texto}</span><small>{estado === "ok" ? `Supera a TMA de ${pct(tma, 0)} a.a.` : estado === "mid" ? `Rende menos que a TMA de ${pct(tma, 0)} a.a.` : "O projeto dá prejuízo"}</small></div>
      <div className="k"><span>Lucro líquido</span><b className={R.lucro < 0 ? "neg" : ""}>{curto(R.lucro)}</b>{d(R.lucro, aprovado?.lucro)}</div>
      <div className="k"><span>Margem s/ VGV</span><b>{pct(R.margem)}</b></div>
      <div className="k"><span>VPL a {pct(tma, 0)} a.a.</span><b className={R.vpl < 0 ? "neg" : ""}>{curto(R.vpl)}</b>{d(R.vpl, aprovado?.vpl)}</div>
      <div className="k"><span>TIR</span><b>{R.tirAnual === null ? "—" : pct(R.tirAnual)}</b><small>ao ano</small></div>
      <div className="k"><span>Exposição máxima</span><b className="neg">{curto(R.exposicao)}</b></div>
      <div className="k"><span>Payback</span><b>{(() => { const p = paybackDefinitivo(r.fluxo.acumulado); return p === null ? "não paga" : `mês ${p}`; })()}</b></div>
    </section>
  );
}

function Versoes({ versoes, rascunhoId, atual, salvo, onAprovada }: { versoes: Versao[]; rascunhoId: string; atual: Resumo | null; salvo: boolean; onAprovada: () => void }) {
  const [obs, setObs] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const aprovar = async () => {
    const { error } = await supabaseBrowser().rpc("aprovar_versao", { v: rascunhoId, obs: obs || null });
    if (error) setMsg(error.message); else { setConfirmar(false); onAprovada(); }
  };
  const lista = [...versoes].sort((a, b) => b.numero - a.numero);
  return (
    <div className="secao-larga">
      <section className="card">
        <h2>Aprovar o rascunho</h2>
        <p className="nota">Aprovar congela a versão atual como orçado aprovado (a “baseline” da planilha). Ela não pode mais ser alterada, e um novo rascunho continua a partir dela. O controle gerencial vai comparar o realizado com a última versão aprovada.</p>
        <div className="aprovar">
          <input placeholder="Observação (ex.: aprovado pela diretoria)" value={obs} onChange={(e) => setObs(e.target.value)} aria-label="Observação" />
          {!confirmar ? <button className="pri" disabled={!salvo} onClick={() => setConfirmar(true)}>Aprovar rascunho</button>
            : <><button className="pri" onClick={aprovar}>Confirmar aprovação</button><button onClick={() => setConfirmar(false)}>Cancelar</button></>}
        </div>
        {msg && <p className="erro">{msg}</p>}
      </section>
      <div className="card sem-pad"><div className="scroll"><table className="grade">
        <thead><tr><th>Versão</th><th>Situação</th><th className="num">Lucro</th><th className="num">Margem</th><th className="num">VPL</th><th className="num">TIR a.a.</th><th className="num">Exposição</th><th>Observação</th></tr></thead>
        <tbody>{lista.map((v) => { const s = v.id === rascunhoId ? atual : v.resumo; return (
          <tr key={v.id}><td>v{v.numero}</td><td>{v.status === "rascunho" ? <span className="selo">Rascunho</span> : <span className="selo ok">Aprovada {new Date(v.aprovada_em!).toLocaleDateString("pt-BR")}</span>}</td>
            <td className="num">{s ? curto(s.lucro) : "—"}</td><td className="num">{s ? pct(s.margem) : "—"}</td><td className="num">{s ? curto(s.vpl) : "—"}</td>
            <td className="num">{s ? pct(s.tirAnual) : "—"}</td><td className="num">{s ? curto(s.exposicao) : "—"}</td><td>{v.observacao ?? ""}</td></tr>); })}</tbody>
      </table></div></div>
    </div>
  );
}

/** Mostra qual motor de financiamento está ativo e os números principais dele. */
function MotorFinanciamento({ e, r }: { e: ViabilidadeInput; r: ResultadoViabilidade }) {
  const f = e.incorporacao, R = r.resultado, A = r.associativo;
  const soma = (x: number[]) => x.reduce((a, b) => a + b, 0);
  const assoc = f.funding === "MCMV / FGTS" || f.funding === "Apoio à Produção";
  const titulo = assoc ? `Associativo da Caixa · ${f.funding}` : f.funding === "Plano Empresário" ? `Plano Empresário · ${(f.modalidade ?? "Sem reembolso").toLowerCase()}`
    : f.funding === "Nenhum" ? "Sem financiamento" : f.funding;
  const itens: [string, string][] = [
    ["Financiamento captado", curto(R.financiamentoCaptado)],
    ...(A ? [["Liberado pela Caixa", curto(soma(A.caixaObra))], ["Sacado do PJ", curto(soma(A.pjSaque))]] as [string, string][] : []),
    ["Juros pagos", curto(R.juros)],
    ["Exposição com financiamento", curto(R.exposicao)],
    ["Exposição sem financiamento", curto(R.exposicaoOperacional)],
    ["Taxa", f.funding === "Nenhum" ? "—" : `${pct((1 + r.financiamento.jurosMensal) ** 12 - 1)} a.a.`],
  ];
  return (
    <section className={"card motor " + (assoc ? "assoc" : f.funding === "Nenhum" ? "nenhum" : "plano")}>
      <div className="motor-cab"><span className="selo-motor">Motor ativo</span><h3>{titulo}</h3></div>
      <dl>{itens.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </section>
  );
}

/** Se uma tela der erro, mostra um aviso em vez de deixar a página em branco. */
export class ProtecaoErro extends Component<{ children: React.ReactNode; chave: string }, { erro: string | null }> {
  state = { erro: null as string | null };
  static getDerivedStateFromError(e: Error) { return { erro: e.message }; }
  componentDidUpdate(prev: { chave: string }) { if (prev.chave !== this.props.chave && this.state.erro) this.setState({ erro: null }); }
  render() {
    if (this.state.erro) return <div className="card erro-tela"><h3>Esta tela não conseguiu ser exibida</h3><p>Algum campo do projeto está em um formato inesperado. Seus dados não foram perdidos: volte ao campo que acabou de alterar ou abra outra seção.</p><p className="nota">Detalhe técnico: {this.state.erro}</p></div>;
    return this.props.children;
  }
}
