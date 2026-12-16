"use client";
import { useMemo, useState } from "react";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import type { BaseCalculo, ConfigLinha, CorrecaoItem, Curva, ItemCusto, LinhaCusto, ViabilidadeInput } from "@/engine/types";
import { normalizarEntradas } from "@/engine/normalizar";
import { GRUPOS_CUSTO, META_LINHA, RESPONSAVEIS, SUGESTOES, UNIDADES, detalharComSugestao, novoItem, pctLinha } from "@/engine/catalogoCustos";
import { CURVAS } from "../campos";
import { NumeroInput } from "../ui";
import { brl, curto, mesData, pct } from "../formato";

const soma = (x: number[]) => x.reduce((a, b) => a + b, 0);
const NOME_BASE: Record<BaseCalculo, string> = { vgvVenda: "VGV de venda", vgvBruto: "VGV bruto", custoObra: "custo de obra", recebimentos: "recebimentos", valorTerreno: "valor do terreno" };
const ABA_NOME: Record<string, string> = { terreno: "Terreno", comercial: "Comercial", incorporacao: "Incorporação", construcao: "Construção" };

/** Texto "como é calculado" da estimativa por percentual de cada linha. */
function comoLinha(k: LinhaCusto, e: ViabilidadeInput): string {
  const C = e.comercial, F = e.incorporacao, K = e.construcao, T = e.terreno, meta = META_LINHA[k];
  if (meta.base) return `${pct(pctLinha(e, k), pctLinha(e, k) < 0.01 ? 2 : 1)} do ${NOME_BASE[meta.base]}`;
  const m: Partial<Record<LinhaCusto, string>> = {
    terreno: T.pagaDinheiro ? `${T.parcelasDinheiro.length} parcela(s) em Terreno` : "Sem pagamento em dinheiro",
    permutaFinanceira: T.permutaFinanceira ? `${pct(T.permutaFinanceiraPctVgv)} do VGV bruto` : "Sem permuta financeira",
    comissaoCompra: T.comissaoForma === "Dinheiro" ? `${pct(T.comissaoPct)} do terreno em ${T.comissaoParcelas || 0} parcela(s)` : "Paga em unidades",
    outorga: F.outorga.length ? `${F.outorga.length} parcela(s) em Incorporação` : "Sem outorga",
    obra: `${brl(K.custoM2)}/m² construído, menos contingência e retenção`, contingencia: `${pct(K.contingencia)} do custo de obra`,
    retencao: `${pct(K.retencao)} do custo de obra, ${K.liberacaoRetencaoMeses} meses após a entrega`,
    admObra: K.tipo === "Terceirizada" ? `${pct(K.taxaAdm)} do custo de obra` : "Obra própria: não se aplica",
  };
  return m[k] ?? "";
}

function comoItem(it: ItemCusto): [string, string, string] {
  if (it.forma === "qtd") return ["pq", "Qtd × unit.", `${(it.qtd ?? 0).toLocaleString("pt-BR")} ${it.unidade ?? "un"} × ${brl(it.unitario ?? 0)}`];
  if (it.forma === "pct") return ["pp", "% de base", `${pct(it.pct ?? 0, (it.pct ?? 0) < 0.01 ? 2 : 1)} do ${NOME_BASE[it.base ?? "vgvVenda"]}`];
  return ["pf", "Valor fixo", brl(it.valor || 0)];
}

export function Custos({ e, r, ro, mudar, irAba }: { e: ViabilidadeInput; r: ResultadoViabilidade | null; ro: boolean; mudar: (p: string, v: unknown) => void; irAba: (a: string) => void }) {
  const n = normalizarEntradas(e);
  const linhas = n.custos.linhas, itens = n.custos.itens;
  const [fechados, setFechados] = useState<Set<string>>(new Set());
  const [abertosSg, setAbertosSg] = useState<Set<string>>(new Set());
  const alternarSg = (id: string) => setAbertosSg((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const [sel, setSel] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<string>("Todos");
  const alternar = (id: string) => setFechados((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const setLinha = (k: LinhaCusto, c: Partial<ConfigLinha>) => mudar("custos", { ...n.custos, linhas: { ...linhas, [k]: { ...linhas[k], ...c } } });
  const setItens = (novo: ItemCusto[]) => mudar("custos", { ...n.custos, itens: novo });
  const altItem = (it: ItemCusto, c: Partial<ItemCusto>) => setItens(itens.map((x) => (x === it ? { ...x, ...c } : x)));
  const vgv = r?.resultado.vgvVenda || 1;
  const bases: Record<BaseCalculo, number> = { vgvVenda: r?.resultado.vgvVenda ?? 0, vgvBruto: r?.resultado.vgvBruto ?? 0, custoObra: r?.produto.custoObra ?? 0, recebimentos: r?.resultado.totalRecebimentos ?? 0, valorTerreno: n.terreno.valorReferencia };
  const valorItem = (it: ItemCusto) => (it.incide === false ? 0 : it.forma === "qtd" ? (it.qtd ?? 0) * (it.unitario ?? 0) : it.forma === "pct" ? (it.pct ?? 0) * bases[it.base ?? "vgvVenda"] : it.valor || 0);
  const totalLinha = (k: LinhaCusto | "naoPrevistos") => (r ? soma(r.linhas[k]) : 0);
  const etapas = r ? Object.entries(r.marcos).sort((a, b) => a[1] - b[1]).map(([k]) => k) : [];
  const ultimo = r ? Math.max(1, ...Object.values(r.linhas).flatMap((s) => s.map((v, m) => (Math.abs(v) > 0.5 ? m : 0)))) : 96;
  const iptuItbi = r ? soma(r.fluxo.iptuItbi) : 0;
  const responsaveis = useMemo(() => [...new Set(itens.map((i) => i.responsavel).filter(Boolean) as string[])], [itens]);
  const passa = (it: ItemCusto) => (!busca || it.nome.toLowerCase().includes(busca.toLowerCase())) && (filtro === "Todos" || (filtro === "Só os que incidem" ? it.incide !== false : it.responsavel === filtro));
  const filtrando = busca !== "" || filtro !== "Todos";
  const totGrupo = (ls: LinhaCusto[]) => soma(ls.map(totalLinha)) + 0;
  const totalGeral = soma(GRUPOS_CUSTO.map((g) => totGrupo(g.linhas))) + iptuItbi + totalLinha("naoPrevistos");

  const quandoItem = (it: ItemCusto) => it.curva ? it.curva : `${it.marco}${it.mesesAposMarco ? ` ${it.mesesAposMarco > 0 ? "+" : "−"} ${Math.abs(it.mesesAposMarco)} m` : ""} · ${it.parcelas || 1} ${(it.parcelas || 1) === 1 ? "parcela" : "parcelas"}`;
  const serieItem = (it: ItemCusto): number[] => {
    if (!r) return [];
    const s = Array(97).fill(0), v = valorItem(it);
    if (it.curva) return r.curvas[it.curva].map((x) => x * v);
    const ini = (r.marcos[it.marco] ?? 0) + (it.mesesAposMarco || 0), p = Math.max(1, it.parcelas || 1);
    for (let m = ini; m < ini + p && m < 97; m++) if (m >= 0) s[m] += v / p;
    return s;
  };

  const Spark = ({ s }: { s: number[] }) => {
    const max = Math.max(...s.map(Math.abs), 1e-9);
    return <span className="spark">{s.map((v, m) => Math.abs(v) > 0.5 && <i key={m} style={{ left: `${(m / (ultimo + 1)) * 100}%`, opacity: 0.35 + 0.65 * (Math.abs(v) / max) }} />)}</span>;
  };
  const Sw = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => (
    <label className="sw"><input type="checkbox" aria-label={label} disabled={ro} checked={on} onChange={(ev) => set(ev.target.checked)} /><i /></label>
  );

  const LinhaItem = ({ it }: { it: ItemCusto }) => {
    const [cls, rot, txt] = comoItem(it), v = valorItem(it), id = it.id ?? `${it.linha}-${itens.indexOf(it)}`, aberto = sel === id;
    return (<>
      <div className={"it" + (it.incide === false ? " off" : "") + (aberto ? " sel" : "")} onClick={() => setSel(aberto ? null : id)} role="button" tabIndex={0} onKeyDown={(ev) => ev.key === "Enter" && setSel(aberto ? null : id)}>
        <div className="c-nome"><b>{it.nome || "Sem nome"}</b></div>
        <div className="c-resp">{it.responsavel && <span className="tag-resp">{it.responsavel}</span>}</div>
        <div className="c-como"><span className={"pill " + cls}>{rot}</span><span className="como-t">{txt}</span></div>
        <div className="c-tot"><b>{v > 0.5 ? brl(v) : "—"}</b><small>{it.incide === false ? "não incide" : `${pct(v / vgv)} do VGV`}</small></div>
        <div className="c-quando"><span className="q-t">{quandoItem(it)}</span><Spark s={serieItem(it)} /></div>
        <div className="c-inc" onClick={(ev) => ev.stopPropagation()}><Sw on={it.incide !== false} set={(x) => altItem(it, { incide: x })} label={`${it.nome} incide`} /></div>
      </div>
      {aberto && <Painel it={it} />}
    </>);
  };

  const Painel = ({ it }: { it: ItemCusto }) => (
    <fieldset className="painel" disabled={ro}>
      <label className="full">Nome do item<input value={it.nome} onChange={(ev) => altItem(it, { nome: ev.target.value })} /></label>
      <label>Responsável<select value={it.responsavel ?? ""} onChange={(ev) => altItem(it, { responsavel: ev.target.value })}>{RESPONSAVEIS.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label>Conta gerencial<input value={it.conta ?? ""} onChange={(ev) => altItem(it, { conta: ev.target.value })} /></label>
      <label>Como calcula<select value={it.forma ?? "fixo"} onChange={(ev) => { const f = ev.target.value as ItemCusto["forma"], v = valorItem({ ...it, incide: true }), b = bases[it.base ?? "vgvVenda"] || 1;
        altItem(it, f === "qtd" ? { forma: f, qtd: it.qtd || 1, unidade: it.unidade && it.unidade !== "%" ? it.unidade : "vb", unitario: it.qtd ? v / it.qtd : v } : f === "pct" ? { forma: f, base: it.base ?? "vgvVenda", pct: v / b } : { forma: f, valor: v }); }}>
        <option value="fixo">Valor fixo</option><option value="qtd">Quantidade × unitário</option><option value="pct">% de uma base</option></select></label>
      {(it.forma ?? "fixo") === "fixo" && <label>Valor (R$)<NumeroInput id={`pv${it.id}`} valor={it.valor || 0} onValor={(x) => altItem(it, { valor: x })} /></label>}
      {it.forma === "qtd" && <>
        <label>Quantidade<NumeroInput id={`pq${it.id}`} valor={it.qtd ?? 0} onValor={(x) => altItem(it, { qtd: x })} /></label>
        <label>Unidade<select value={it.unidade ?? "un"} onChange={(ev) => altItem(it, { unidade: ev.target.value })}>{UNIDADES.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Custo unitário (R$)<NumeroInput id={`pu${it.id}`} valor={it.unitario ?? 0} onValor={(x) => altItem(it, { unitario: x })} /></label></>}
      {it.forma === "pct" && <>
        <label>Percentual (%)<NumeroInput id={`pp${it.id}`} valor={(it.pct ?? 0) * 100} onValor={(x) => altItem(it, { pct: x / 100 })} /></label>
        <label>Sobre<select value={it.base ?? "vgvVenda"} onChange={(ev) => altItem(it, { base: ev.target.value as BaseCalculo })}>{Object.entries(NOME_BASE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></>}
      <label>Forma de pagamento<select value={it.curva ? "curva" : "etapa"} onChange={(ev) => altItem(it, { curva: ev.target.value === "curva" ? "Curva de obra" : null })}>
        <option value="etapa">A partir de uma etapa</option><option value="curva">Distribuído por uma curva</option></select></label>
      {it.curva ? <label>Curva<select value={it.curva} onChange={(ev) => altItem(it, { curva: ev.target.value as Curva })}>{CURVAS.map((x) => <option key={x}>{x}</option>)}</select></label> : <>
        <label>Pago a partir de<select value={it.marco} onChange={(ev) => altItem(it, { marco: ev.target.value })}>{etapas.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Meses depois<NumeroInput id={`pm${it.id}`} valor={it.mesesAposMarco || 0} onValor={(x) => altItem(it, { mesesAposMarco: Math.round(x) })} /></label>
        <label>Parcelas<NumeroInput id={`pn${it.id}`} valor={it.parcelas || 1} onValor={(x) => altItem(it, { parcelas: Math.max(1, Math.round(x)) })} /></label></>}
      <label>Correção INCC<select value={it.correcao ?? "nenhuma"} onChange={(ev) => altItem(it, { correcao: ev.target.value as CorrecaoItem })}>
        <option value="nenhuma">Sem correção</option><option value="dataBase">INCC desde a data-base</option><option value="obras">INCC desde o início das obras</option><option value="custoObra">Igual ao custo de obra</option></select></label>
      <div className="painel-acoes"><button type="button" className="link" onClick={() => { setItens(itens.filter((x) => x !== it)); setSel(null); }}>Excluir item</button>
        <button type="button" className="mini" onClick={() => setSel(null)}>Fechar</button></div>
    </fieldset>
  );

  const Linha = ({ k }: { k: LinhaCusto }) => {
    const cfg = linhas[k], meta = META_LINHA[k], its = itens.filter((i) => i.linha === k), vis = its.filter(passa), id = `l-${k}`, aberto = abertosSg.has(id) || filtrando;
    const est = r ? soma(r.estimativas[k]) : 0, temSug = !!SUGESTOES[k] && !its.length && !ro;
    if (filtrando && !vis.length) return null;
    return (<>
      <div className="sg" onClick={() => alternarSg(id)} role="button" tabIndex={0}>
        <span><span className="seta">{aberto ? "▾" : "▸"}</span>{meta.nome}{its.length > 0 && <small className="nota"> · {its.length} {its.length === 1 ? "item" : "itens"}</small>}</span>
        <span /><span /><div className="c-tot"><b>{totalLinha(k) > 0.5 ? brl(totalLinha(k)) : "—"}</b></div><span /><span />
      </div>
      {aberto && <>
        {!filtrando && !cfg.detalhado && (
          <div className={"it est" + (!cfg.incide ? " off" : "")}>
            <div className="c-nome"><b>Estimativa por percentual</b><small>{its.length ? (cfg.incide ? "soma com os itens abaixo" : "substituída pelos itens abaixo") : "valor da premissa"}</small></div>
            <div className="c-resp"><span className="tag-resp">{meta.responsavel}</span></div>
            <div className="c-como"><span className={"pill " + (meta.base ? "pp" : "pc")}>{meta.base ? "% de base" : "Premissa"}</span><span className="como-t">{comoLinha(k, n)}</span>
              <button className="link-aba" onClick={() => irAba(meta.aba)}>editar em {ABA_NOME[meta.aba]}</button></div>
            <div className="c-tot"><b>{est > 0.5 ? brl(est) : "—"}</b><small>{!cfg.incide ? "não incide" : est > 0.5 ? `${pct(est / vgv)} do VGV` : ""}</small></div>
            <div className="c-quando"><select aria-label={`Quando é pago: ${meta.nome}`} disabled={ro} value={cfg.curva} onChange={(ev) => setLinha(k, { curva: ev.target.value as ConfigLinha["curva"] })}>{CURVAS.map((x) => <option key={x}>{x}</option>)}</select>
              {r && <Spark s={r.estimativas[k]} />}</div>
            <div className="c-inc"><Sw on={cfg.incide} set={(x) => setLinha(k, { incide: x })} label={`Estimativa de ${meta.nome} incide`} /></div>
          </div>
        )}
        {vis.map((it) => <LinhaItem key={it.id ?? itens.indexOf(it)} it={it} />)}
        {!ro && !filtrando && <div className="add">
          <button className="link" onClick={() => { const it = novoItem(k); setItens([...itens, it]); setSel(it.id!); }}>+ Adicionar item</button>
          {temSug && <button className="link" onClick={() => mudar("custos", detalharComSugestao(n, k).custos)}>Detalhar com a lista sugerida ({SUGESTOES[k]!.length} itens, mesmo total)</button>}
        </div>}
      </>}
    </>);
  };

  return (
    <div className="secao-larga custos-hype">
      <div className="mini-kpis resumo-secao">
        <div><span>Custo total (sem juros)</span><b>{curto(totalGeral)}</b><small>{pct(totalGeral / vgv)} do VGV de venda</small></div>
        {GRUPOS_CUSTO.map((g) => { const t = totGrupo(g.linhas) + (g.id === "terreno" ? iptuItbi : 0); return (
          <div key={g.id}><span><i className={"ponto " + g.cor} />{g.nome}</span><b>{curto(t)}</b><small>{pct(t / vgv)} do VGV · {itens.filter((i) => g.linhas.includes(i.linha as LinhaCusto)).length} itens</small></div>); })}
      </div>
      <div className="ferr">
        <input placeholder="Buscar item… (ex.: ITBI, arquitetura, stand)" value={busca} onChange={(ev) => setBusca(ev.target.value)} aria-label="Buscar item" />
        <div className="chips">{["Todos", "Só os que incidem", ...responsaveis].map((c) => <button key={c} className={"chip" + (filtro === c ? " on" : "")} onClick={() => setFiltro(c)}>{c}</button>)}</div>
      </div>
      <p className="legenda-mock nota">Clique num grupo ou subgrupo para abrir ou fechar e num item para editar. <span className="pill pf">Valor fixo</span><span className="pill pq">Qtd × unit.</span><span className="pill pp">% de base</span><span className="pill pc">Premissa / curva</span></p>
      <div className="arv">
        <div className="cab-arv"><span>Item</span><span>Responsável</span><span>Como é calculado</span><span className="dir">Total</span><span>Quando é pago</span><span>Incide</span></div>
        {GRUPOS_CUSTO.map((g) => {
          const id = `g-${g.id}`, aberto = !fechados.has(id) || filtrando, t = totGrupo(g.linhas) + (g.id === "terreno" ? iptuItbi : 0);
          return (
            <div key={g.id}>
              <div className="gr" onClick={() => alternar(id)} role="button" tabIndex={0}>
                <span><span className="seta">{aberto ? "▾" : "▸"}</span><i className={"ic " + g.cor} />{g.nome}</span><span /><span />
                <div className="c-tot"><b>{brl(t)}</b><small>{pct(t / vgv)} do VGV</small></div><span /><span />
              </div>
              {aberto && <>
                {g.id === "terreno" && !filtrando && (
                  <div className="it est sist">
                    <div className="c-nome"><b>ITBI, registro e IPTU</b><small>despesas de compra</small></div>
                    <div className="c-resp"><span className="tag-resp">Jurídico imobiliário</span></div>
                    <div className="c-como"><span className="pill pc">Premissa</span><span className="como-t">IPTU {brl(n.terreno.iptuMensal)}/mês e ITBI</span><button className="link-aba" onClick={() => irAba("terreno")}>editar em Terreno</button></div>
                    <div className="c-tot"><b>{iptuItbi > 0.5 ? brl(iptuItbi) : "—"}</b><small>{pct(iptuItbi / vgv)} do VGV</small></div>
                    <div className="c-quando"><span className="q-t">ITBI no mês 0 · IPTU mensal</span>{r && <Spark s={r.fluxo.iptuItbi} />}</div><div />
                  </div>)}
                {g.linhas.map((k) => <Linha key={k} k={k} />)}
              </>}
            </div>
          );
        })}
        <div className="gr" onClick={() => alternar("g-np")} role="button" tabIndex={0}>
          <span><span className="seta">{fechados.has("g-np") && !filtrando ? "▸" : "▾"}</span><i className="ic c7" />Outros / não previstos</span><span /><span />
          <div className="c-tot"><b>{brl(totalLinha("naoPrevistos"))}</b><small>{pct(totalLinha("naoPrevistos") / vgv)} do VGV</small></div><span /><span />
        </div>
        {(!fechados.has("g-np") || filtrando) && <>
          {itens.filter((i) => i.linha === "naoPrevistos").filter(passa).map((it) => <LinhaItem key={it.id ?? itens.indexOf(it)} it={it} />)}
          {!ro && !filtrando && <div className="add"><button className="link" onClick={() => { const it = novoItem("naoPrevistos"); setItens([...itens, it]); setSel(it.id!); }}>+ Adicionar gasto não previsto</button></div>}
        </>}
      </div>
    </div>
  );
}
