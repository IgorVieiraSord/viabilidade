"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { calcularViabilidade, type ResultadoViabilidade } from "@/engine/viabilidade";
import { validar } from "@/engine/modelo";
import { resumir, type Resumo } from "@/engine/resumo";
import type { Tipologia, ViabilidadeInput } from "@/engine/types";
import { supabaseBrowser } from "@/lib/supabase/client";
import { SECOES, gravar, ler, type Campo } from "./campos";
import { CurvaCaixa } from "./CurvaCaixa";
import { brl, curto, mesData, n, pct } from "./formato";

export interface Versao {
  id: string; numero: number; status: "rascunho" | "aprovada"; entradas: ViabilidadeInput;
  resumo: Resumo | null; aprovada_em: string | null; observacao: string | null;
}

const ABAS = [{ id: "resumo", titulo: "Resultado" }, { id: "produto", titulo: "Produto" }, ...SECOES.map((s) => ({ id: s.id, titulo: s.titulo })),
  { id: "fluxo", titulo: "Fluxo mensal" }, { id: "versoes", titulo: "Versões" }];

function calcular(e: ViabilidadeInput): { r: ResultadoViabilidade | null; erro: string | null } {
  try { return { r: calcularViabilidade(e), erro: null }; } catch (x) { return { r: null, erro: (x as Error).message }; }
}

export function Editor({ empreendimento, versoes }: { empreendimento: { id: string; nome: string }; versoes: Versao[] }) {
  const router = useRouter();
  const rascunho = versoes.find((v) => v.status === "rascunho")!;
  const [aba, setAbaEstado] = useState(() => {
    const h = typeof window === "undefined" ? "" : window.location.hash.slice(1);
    return ABAS.some((a) => a.id === h) ? h : "resumo";
  });
  const setAba = (a: string) => { setAbaEstado(a); history.replaceState(null, "", "#" + a); };
  const [verId, setVerId] = useState(rascunho.id);
  const [entradas, setEntradas] = useState<ViabilidadeInput>(rascunho.entradas);
  const [salvo, setSalvo] = useState<"salvo" | "salvando" | "pendente" | "erro">("salvo");
  const versaoVista = versoes.find((v) => v.id === verId)!;
  const somenteLeitura = versaoVista.status === "aprovada";
  const dados = somenteLeitura ? versaoVista.entradas : entradas;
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

  const mudar = (p: string, v: unknown) => { setEntradas((e) => gravar(e, p, v)); setSalvo("pendente"); };
  const aprovado = versoes.filter((v) => v.status === "aprovada").sort((a, b) => b.numero - a.numero)[0];

  return (
    <div>
      <div className="cab">
        <div>
          <a href="/" className="voltar">Empreendimentos</a>
          <h1>{empreendimento.nome}</h1>
        </div>
        <div className="estado">
          <select value={verId} onChange={(e) => setVerId(e.target.value)} aria-label="Versão">
            {versoes.sort((a, b) => b.numero - a.numero).map((v) => (
              <option key={v.id} value={v.id}>{v.status === "rascunho" ? `Rascunho (v${v.numero})` : `v${v.numero} aprovada`}</option>
            ))}
          </select>
          <span className={"salvo " + salvo}>{somenteLeitura ? "Somente leitura" : { salvo: "Salvo", salvando: "Salvando…", pendente: "Alterado", erro: "Erro ao salvar" }[salvo]}</span>
        </div>
      </div>
      <nav className="abas">{ABAS.map((a) => <button key={a.id} aria-current={aba === a.id ? "page" : undefined} onClick={() => setAba(a.id)}>{a.titulo}</button>)}</nav>

      {r && <Kpis r={r} aprovado={aprovado?.resumo ?? null} />}
      {erro && <p className="erro">{erro}</p>}
      {avisos.length > 0 && <ul className="avisos">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>}

      {aba === "resumo" && r && <Resultado r={r} dataBase={dados.dataBase} />}
      {aba === "produto" && <Produto e={dados} ro={somenteLeitura} set={(t) => mudar("comercial.tipologias", t)} r={r} />}
      {SECOES.filter((s) => s.id === aba).map((s) => (
        <div key={s.id} className="secao">
          {s.grupos.map((g) => (
            <fieldset key={g.titulo} className="grp" disabled={somenteLeitura}>
              <legend>{g.titulo}</legend>
              {g.campos.map((c) => <CampoInput key={c.p} c={c} v={ler(dados, c.p)} set={(v) => mudar(c.p, v)} />)}
            </fieldset>
          ))}
        </div>
      ))}
      {aba === "fluxo" && r && <Fluxo r={r} dataBase={dados.dataBase} />}
      {aba === "versoes" && <Versoes versoes={versoes} rascunhoId={rascunho.id} atual={r ? resumir(r) : null} salvo={salvo === "salvo"} onAprovada={() => router.refresh()} />}
    </div>
  );
}

function Kpis({ r, aprovado }: { r: ResultadoViabilidade; aprovado: Resumo | null }) {
  const R = r.resultado;
  const viavel = R.vpl > 0 ? "Viável" : R.lucro > 0 ? "Lucro abaixo da TMA" : "Inviável";
  const d = (a: number, b: number | undefined) => (aprovado && b !== undefined ? <small className={a - b < 0 ? "neg" : ""}>{a - b >= 0 ? "+" : ""}{curto(a - b)} vs aprovado</small> : null);
  return (
    <section className="kpis">
      <div className={"tag " + (R.vpl > 0 ? "" : R.lucro > 0 ? "mid" : "bad")}>{viavel}</div>
      <div className="k"><b>{curto(R.lucro)}</b><span>Lucro líquido</span>{d(R.lucro, aprovado?.lucro)}</div>
      <div className="k"><b>{pct(R.margem)}</b><span>Margem s/ VGV</span></div>
      <div className={"k" + (R.vpl < 0 ? " neg" : "")}><b>{curto(R.vpl)}</b><span>VPL a {pct((1 + R.tmaMensal) ** 12 - 1, 0)} a.a.</span>{d(R.vpl, aprovado?.vpl)}</div>
      <div className="k"><b>{pct(R.tirAnual)}</b><span>TIR a.a.</span></div>
      <div className="k neg"><b>{curto(-R.exposicao)}</b><span>Exposição máxima</span></div>
      <div className="k"><b>{R.paybackMes === null ? "não paga" : `mês ${R.paybackMes}`}</b><span>Payback</span></div>
    </section>
  );
}

function Resultado({ r, dataBase }: { r: ResultadoViabilidade; dataBase: string }) {
  const L = r.linhas, s = (x: number[]) => x.reduce((a, b) => a + b, 0), R = r.resultado;
  const custos: [string, number][] = [
    ["Terreno, permutas, comissão, IPTU e ITBI", s(L.terreno) + s(L.permutaFinanceira) + s(L.comissaoCompra) + s(r.fluxo.iptuItbi)],
    ["Obra (líq. retenção)", s(L.obra)], ["Retenção liberada", s(L.retencao)], ["Projetos", s(L.projetos)], ["Contingência", s(L.contingencia)],
    ["Adm. de obra", s(L.admObra)], ["ADM (% VGV)", s(L.adm)], ["Incorporação + taxa", s(r.fluxo.incorporacaoOutorga) + s(L.taxaIncorporacao)],
    ["Impostos", s(L.impostos)], ["Comissão, marketing e premiação", s(L.comissaoImob) + s(r.fluxo.mktPremiacao)], ["Juros do financiamento", R.juros],
  ];
  const maior = Math.max(...custos.map((c) => c[1]));
  const anos = new Map<number, number>();
  r.fluxo.aporteMes.forEach((v, m) => { if (v > 0) { const y = Number(dataBase.slice(0, 4)) + Math.floor((Number(dataBase.slice(5, 7)) - 1 + m) / 12); anos.set(y, (anos.get(y) ?? 0) + v); } });
  return (
    <div className="resumo">
      <h2 className="titulo-grafico">Caixa acumulado</h2>
      <CurvaCaixa acumulado={r.fluxo.acumulado} mensal={r.fluxo.liquido} payback={R.paybackMes} marcos={r.marcos} />
      <div className="duas">
        <div>
          <h2>Para onde vai o dinheiro</h2>
          {custos.map(([k, v]) => (
            <div className="bar" key={k}><span>{k}</span><i style={{ width: `${(v / maior) * 100}%` }} /><em>{curto(v)}</em></div>
          ))}
          <div className="bar tot"><span>Custo total</span><i style={{ width: 0 }} /><em>{curto(R.custoTotal)}</em></div>
        </div>
        <div>
          <h2>Receita e indicadores</h2>
          <table className="kv"><tbody>
            <tr><td>VGV bruto</td><td>{brl(R.vgvBruto)}</td></tr>
            <tr><td>VGV de venda (líq. permuta física)</td><td>{brl(R.vgvVenda)}</td></tr>
            <tr><td>VGV de venda corrigido</td><td>{brl(R.vgvVendaCorrigido)}</td></tr>
            <tr><td>Recebimentos (caixa nominal)</td><td>{brl(R.totalRecebimentos)}</td></tr>
            <tr className="tot"><td>Lucro líquido</td><td>{brl(R.lucro)}</td></tr>
            <tr><td>Exposição operacional (sem financiamento)</td><td>{brl(R.exposicaoOperacional)}</td></tr>
            <tr><td>Financiamento captado</td><td>{brl(R.financiamentoCaptado)}</td></tr>
            <tr><td>ROI sobre custo / sobre exposição</td><td>{pct(R.roiCusto)} / {pct(R.roiExposicao)}</td></tr>
            <tr><td>Unidades à venda / totais</td><td>{n(r.produto.nUnidades)} / {n(r.produto.unidadesTotais)}</td></tr>
            <tr><td>Área privativa / construída</td><td>{n(Math.round(r.produto.areaPrivativa))} / {n(Math.round(r.produto.areaConstruida))} m²</td></tr>
          </tbody></table>
          <h2 style={{ marginTop: 24 }}>Aporte por ano</h2>
          <table className="kv"><tbody>{[...anos].map(([y, v]) => <tr key={y}><td>{y}</td><td>{brl(v)}</td></tr>)}</tbody></table>
        </div>
      </div>
      <h2>Marcos</h2>
      <ol className="marcos">{Object.entries(r.marcos).map(([k, m]) => <li key={k}><b>{mesData(dataBase, m)}</b><span>{k}</span><small>mês {m}</small></li>)}</ol>
    </div>
  );
}

function CampoInput({ c, v, set }: { c: Campo; v: unknown; set: (v: unknown) => void }) {
  const id = "f_" + c.p.replace(/\./g, "_");
  let ctrl;
  if (c.t === "bool") ctrl = <input id={id} type="checkbox" checked={!!v} onChange={(e) => set(e.target.checked)} />;
  else if (c.t === "sel") ctrl = <select id={id} value={String(v ?? "")} onChange={(e) => set(e.target.value)}>{c.o!.map((o) => <option key={o}>{o}</option>)}</select>;
  else if (c.t === "data") ctrl = <input id={id} type="date" value={String(v ?? "").slice(0, 10)} onChange={(e) => set(e.target.value || null)} />;
  else {
    const f = c.t === "pct" ? 100 : 1;
    ctrl = (
      <span className="in">
        <NumeroInput id={id} valor={typeof v === "number" ? v * f : 0} onValor={(x) => set(x / f)} />
        <span>{c.u ?? (c.t === "pct" ? "%" : c.t === "brl" ? "R$" : c.t === "meses" ? "meses" : "")}</span>
      </span>
    );
  }
  return (
    <div className={"f" + (c.t === "bool" ? " chk" : "")}>
      <label htmlFor={id}>{c.l}{c.h && <small>{c.h}</small>}</label>{ctrl}
    </div>
  );
}

/** Campo numérico que aceita vírgula e só confirma números válidos. */
function NumeroInput({ id, valor, onValor }: { id: string; valor: number; onValor: (n: number) => void }) {
  const fmt = (x: number) => (Math.round(x * 1e4) / 1e4).toString().replace(".", ",");
  const [txt, setTxt] = useState(fmt(valor));
  const [foco, setFoco] = useState(false);
  useEffect(() => { if (!foco) setTxt(fmt(valor)); }, [valor, foco]);
  return <input id={id} inputMode="decimal" value={txt} onFocus={() => setFoco(true)} onBlur={() => setFoco(false)}
    onChange={(e) => { setTxt(e.target.value); const x = Number(e.target.value.replace(/\./g, "").replace(",", ".")); if (e.target.value.trim() !== "" && isFinite(x)) onValor(x); }} />;
}

function Produto({ e, ro, set, r }: { e: ViabilidadeInput; ro: boolean; set: (t: Tipologia[]) => void; r: ResultadoViabilidade | null }) {
  const t = e.comercial.tipologias;
  const alt = (k: number, campo: keyof Tipologia, v: unknown) => set(t.map((x, i) => (i === k ? { ...x, [campo]: v } : x)));
  const cols: [keyof Tipologia, string, "num" | "txt" | "bool"][] = [["torre", "Torre", "txt"], ["nome", "Tipologia", "txt"], ["pavimentos", "Pav.", "num"], ["unPorPav", "Un/pav", "num"],
    ["areaPrivativa", "Área priv. m²", "num"], ["precoM2", "Preço R$/m²", "num"], ["vagasPorUn", "Vagas/un", "num"], ["permuta", "Permuta?", "bool"], ["qtdPermuta", "Qtd permuta", "num"], ["qtdComissao", "Un. comissão", "num"]];
  return (
    <div className="secao">
      <div className="scroll">
        <table className="grade">
          <thead><tr>{cols.map(([c, l, tp]) => <th key={l} className={tp === "num" ? "num" : tp === "bool" ? "ctr" : ""}>{l}</th>)}<th className="num">Unidades</th><th className="num">VGV</th>{!ro && <th />}</tr></thead>
          <tbody>{t.map((x, k) => (
            <tr key={k}>
              {cols.map(([c, l, tp]) => (
                <td key={c} className={tp === "num" ? "num" : tp === "bool" ? "ctr" : ""}>{tp === "bool"
                  ? <input type="checkbox" aria-label={l} disabled={ro} checked={!!x[c]} onChange={(ev) => alt(k, c, ev.target.checked)} />
                  : tp === "txt" ? <input aria-label={l} disabled={ro} value={String(x[c])} onChange={(ev) => alt(k, c, ev.target.value)} />
                  : <NumeroInput id={`t${k}${c}`} valor={Number(x[c])} onValor={(v) => alt(k, c, v)} />}</td>
              ))}
              <td className="num">{x.pavimentos * x.unPorPav}</td>
              <td className="num">{curto(x.pavimentos * x.unPorPav * x.areaPrivativa * x.precoM2)}</td>
              {!ro && <td><button className="mini" onClick={() => set(t.filter((_, i) => i !== k))} aria-label="Remover tipologia">×</button></td>}
            </tr>
          ))}</tbody>
        </table>
      </div>
      {!ro && <button onClick={() => set([...t, { ...(t[t.length - 1] ?? { torre: 1, nome: "Nova", pavimentos: 1, unPorPav: 1, areaPrivativa: 50, precoM2: e.comercial.precoRefM2, vagasPorUn: 1, permuta: false, qtdPermuta: 0, qtdComissao: 0 }), nome: "Nova tipologia" }])}>Adicionar tipologia</button>}
      {r && <p className="nota">{n(r.produto.unidadesTotais)} unidades, {n(r.produto.nUnidades)} à venda · VGV bruto {brl(r.produto.vgvBruto)} · VGV de venda {brl(r.produto.vgvVenda)} · {n(r.produto.vagas)} vagas.
        O preço por unidade no fluxo usa o preço de lançamento de referência (aba Comercial), como na planilha.</p>}
    </div>
  );
}

function Fluxo({ r, dataBase }: { r: ResultadoViabilidade; dataBase: string }) {
  const F = r.fluxo, L = r.linhas;
  const linhas: [string, number[], boolean?][] = [
    ["Vendas contratadas", F.vendas], ["Recebimentos", F.recebimentos], ["Saque do financiamento", F.saque], ["Total entradas", F.entradas, true],
    ["Terreno + IPTU/ITBI", F.meses.map((m) => L.terreno[m] + L.permutaFinanceira[m] + L.comissaoCompra[m] + F.iptuItbi[m])],
    ["Obra", F.meses.map((m) => L.obra[m] + L.retencao[m] + L.contingencia[m] + L.admObra[m])], ["Projetos", L.projetos],
    ["Comercial", F.meses.map((m) => L.comissaoImob[m] + F.mktPremiacao[m])],
    ["Incorporação e ADM", F.meses.map((m) => L.adm[m] + F.incorporacaoOutorga[m] + L.taxaIncorporacao[m])], ["Impostos", L.impostos],
    ["Juros", F.juros], ["Amortização", F.amortizacao], ["Total saídas", F.saidas, true], ["Fluxo líquido", F.liquido, true], ["Acumulado", F.acumulado, true], ["Saldo devedor", F.saldoDevedor],
  ];
  let fim = F.meses.length - 1; while (fim > 0 && Math.abs(F.liquido[fim]) < 1 && Math.abs(F.saldoDevedor[fim]) < 1) fim--;
  const meses = F.meses.slice(0, fim + 2);
  const k = (v: number) => (Math.abs(v) < 0.5 ? "" : Math.round(v / 1000).toLocaleString("pt-BR"));
  return (
    <div className="secao">
      <p className="nota">Valores em R$ mil. Role para o lado para ver todos os meses.</p>
      <div className="scroll"><table className="fluxo">
        <thead><tr><th>Linha</th><th className="num">Total</th>{meses.map((m) => <th key={m} className="num">{m}<br /><small>{mesData(dataBase, m)}</small></th>)}</tr></thead>
        <tbody>{linhas.map(([l, s, b]) => (
          <tr key={l} className={b ? "tot" : ""}><td>{l}</td><td className="num">{l === "Acumulado" || l === "Saldo devedor" ? "" : k(s.reduce((a, x) => a + x, 0))}</td>
            {meses.map((m) => <td key={m} className={"num" + (s[m] < 0 ? " neg" : "")}>{k(s[m])}</td>)}</tr>
        ))}</tbody>
      </table></div>
    </div>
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
    <div className="secao">
      <p className="nota">Aprovar congela a versão atual como orçado aprovado (a “baseline” da planilha). Ela não pode mais ser alterada, e um novo rascunho continua a partir dela.</p>
      <div className="aprovar">
        <input placeholder="Observação (ex.: aprovado pela diretoria)" value={obs} onChange={(e) => setObs(e.target.value)} aria-label="Observação" />
        {!confirmar ? <button className="pri" disabled={!salvo} onClick={() => setConfirmar(true)}>Aprovar rascunho</button>
          : <><button className="pri" onClick={aprovar}>Confirmar aprovação</button><button onClick={() => setConfirmar(false)}>Cancelar</button></>}
      </div>
      {msg && <p className="erro">{msg}</p>}
      <div className="scroll"><table className="grade">
        <thead><tr><th>Versão</th><th>Situação</th><th className="num">Lucro</th><th className="num">Margem</th><th className="num">VPL</th><th className="num">TIR a.a.</th><th className="num">Exposição</th><th>Observação</th></tr></thead>
        <tbody>{lista.map((v) => { const s = v.id === rascunhoId ? atual : v.resumo; return (
          <tr key={v.id}><td>v{v.numero}</td><td>{v.status === "rascunho" ? "Rascunho" : `Aprovada ${new Date(v.aprovada_em!).toLocaleDateString("pt-BR")}`}</td>
            <td className="num">{s ? curto(s.lucro) : "—"}</td><td className="num">{s ? pct(s.margem) : "—"}</td><td className="num">{s ? curto(s.vpl) : "—"}</td>
            <td className="num">{s ? pct(s.tirAnual) : "—"}</td><td className="num">{s ? curto(s.exposicao) : "—"}</td><td>{v.observacao ?? ""}</td></tr>); })}</tbody>
      </table></div>
    </div>
  );
}
