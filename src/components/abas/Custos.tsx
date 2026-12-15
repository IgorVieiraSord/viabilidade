"use client";
import { useState } from "react";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import type { ConfigLinha, ItemCusto, LinhaCusto, ViabilidadeInput } from "@/engine/types";
import { normalizarEntradas } from "@/engine/normalizar";
import { CURVAS, MARCOS } from "../campos";
import { NumeroInput } from "../ui";
import { brl, curto, mesData, pct } from "../formato";

const soma = (x: number[]) => x.reduce((a, b) => a + b, 0);
const GRUPOS: [string, string, [LinhaCusto, string][]][] = [
  ["Terreno e aquisição", "c1", [["terreno", "Terreno em dinheiro"], ["permutaFinanceira", "Permuta financeira"], ["comissaoCompra", "Comissão de compra"], ["outorga", "Outorga onerosa"]]],
  ["Obra e projetos", "c2", [["obra", "Obra (líq. retenção)"], ["contingencia", "Contingência"], ["retencao", "Retenção liberada"], ["admObra", "Adm. de obra (terceirizada)"], ["projetos", "Projetos e aprovações"]]],
  ["Comercial", "c4", [["comissaoImob", "Comissão de imobiliárias"], ["premiacao", "Premiação de vendas"], ["mktInstitucional", "Marketing institucional"], ["mktProduto", "Marketing produto / trade"], ["maquete", "Maquete"], ["stand", "Stand / decorado"], ["manutStand", "Manutenção do stand"]]],
  ["Incorporação e tributos", "c5", [["taxaIncorporacao", "Taxa de incorporação"], ["adm", "ADM / overhead"], ["incorporacao", "Incorporação"], ["impostos", "Impostos (RET)"]]],
];

/** Como cada linha é calculada, em palavras, com os números do projeto. */
function comoCalcula(k: LinhaCusto, e: ViabilidadeInput): string {
  const C = e.comercial, F = e.incorporacao, K = e.construcao, T = e.terreno;
  const m: Record<LinhaCusto, string> = {
    terreno: T.pagaDinheiro ? `${T.parcelasDinheiro.length} parcela(s) lançadas em Terreno` : "Sem pagamento em dinheiro",
    permutaFinanceira: T.permutaFinanceira ? `${pct(T.permutaFinanceiraPctVgv)} do VGV bruto, sobre os recebimentos` : "Sem permuta financeira",
    comissaoCompra: T.comissaoForma === "Dinheiro" ? `${pct(T.comissaoPct)} do terreno em ${T.comissaoParcelas || 0} parcela(s)` : "Paga em unidades",
    outorga: F.outorga.length ? `${F.outorga.length} parcela(s) lançadas em Incorporação` : "Sem outorga",
    obra: `Custo de obra menos contingência (${pct(K.contingencia)}) e retenção (${pct(K.retencao)})`,
    contingencia: `${pct(K.contingencia)} do custo de obra`,
    retencao: `${pct(K.retencao)} do custo de obra, liberada ${K.liberacaoRetencaoMeses} meses após a entrega`,
    admObra: K.tipo === "Terceirizada" ? `${pct(K.taxaAdm)} do custo de obra` : "Obra própria: não se aplica",
    projetos: `${pct(F.projetos)} do custo de obra`,
    comissaoImob: `${pct(C.comissaoImob)} do VGV de venda`, premiacao: `${pct(C.premiacao)} do VGV de venda`,
    mktInstitucional: `${pct(C.mktInstitucional)} do VGV de venda`, mktProduto: `${pct(C.mktProduto)} do VGV de venda`,
    maquete: `${pct(C.maquete)} do VGV de venda`, stand: `${pct(C.stand)} do VGV de venda`, manutStand: `${pct(C.manutStand)} do VGV de venda`,
    taxaIncorporacao: `${pct(F.taxaIncorporacao)} do VGV de venda`, adm: `${pct(F.adm)} do VGV bruto`, incorporacao: `${pct(F.incorporacao)} do VGV bruto`,
    impostos: `${pct(F.impostos)} dos recebimentos`,
  };
  return m[k];
}

/** Mini gráfico de quando a linha é paga. */
function Quando({ s, dataBase, ultimo }: { s: number[]; dataBase: string; ultimo: number }) {
  const ativos = s.map((v, m) => [m, v] as const).filter(([, v]) => Math.abs(v) > 0.5);
  if (!ativos.length) return <span className="quando vazio-q">sem pagamentos</span>;
  const ini = ativos[0][0], fim = ativos[ativos.length - 1][0];
  const max = Math.max(...s.map(Math.abs)), W = 120, H = 22, N = Math.max(1, ultimo + 1);
  return (
    <span className="quando" title={`${mesData(dataBase, ini)} a ${mesData(dataBase, fim)}`}>
      <svg width={W} height={H} aria-hidden="true">{s.map((v, m) => Math.abs(v) > 0.5 && <rect key={m} x={(m / N) * W} width={Math.max(1.2, (W / N) * 0.8)} y={H - (Math.abs(v) / max) * H} height={(Math.abs(v) / max) * H} />)}</svg>
      <small>{ini === fim ? mesData(dataBase, ini) : `${mesData(dataBase, ini)} → ${mesData(dataBase, fim)}`}</small>
    </span>
  );
}

export function Custos({ e, r, ro, mudar }: { e: ViabilidadeInput; r: ResultadoViabilidade | null; ro: boolean; mudar: (p: string, v: unknown) => void }) {
  const n = normalizarEntradas(e);
  const linhas = n.custos.linhas, itens = n.custos.itens;
  const [aberta, setAberta] = useState<string | null>(null);
  const setLinha = (k: LinhaCusto, c: Partial<ConfigLinha>) => mudar("custos", { ...n.custos, linhas: { ...linhas, [k]: { ...linhas[k], ...c } } });
  const setItens = (novo: ItemCusto[]) => mudar("custos", { ...n.custos, itens: novo });
  const total = (k: LinhaCusto | "naoPrevistos") => (r ? soma(r.linhas[k]) : 0);
  const vgv = r?.resultado.vgvVenda || 1;
  const etapas = r ? Object.entries(r.marcos).sort((a, b) => a[1] - b[1]).map(([k]) => k) : MARCOS;
  const ultimo = r ? Math.max(0, ...Object.values(r.linhas).flatMap((s) => s.map((v, m) => (Math.abs(v) > 0.5 ? m : 0)))) : 96;
  const totGrupo = GRUPOS.map(([g, c, ls]) => [g, c, soma(ls.map(([k]) => total(k)))] as const);
  const totalGeral = soma(totGrupo.map((x) => x[2])) + total("naoPrevistos");
  const maiorG = Math.max(...totGrupo.map((x) => x[2]), 1);
  return (
    <div className="secao-larga custos-v2">
      <section className="card">
        <div className="card-cab"><h2>Custos do projeto</h2><span className="nota">Total {brl(totalGeral)} · {pct(totalGeral / vgv)} do VGV de venda (sem juros)</span></div>
        {totGrupo.map(([g, c, v]) => (
          <div key={g} className="barra-grupo"><span>{g}</span><i className={c} style={{ width: `${(v / maiorG) * 100}%` }} /><b>{curto(v)}</b><em>{pct(v / vgv)}</em></div>
        ))}
        {total("naoPrevistos") > 0 && <div className="barra-grupo"><span>Não previstos</span><i className="c7" style={{ width: `${(total("naoPrevistos") / maiorG) * 100}%` }} /><b>{curto(total("naoPrevistos"))}</b><em>{pct(total("naoPrevistos") / vgv)}</em></div>}
      </section>

      {GRUPOS.map(([g, c, ls]) => (
        <section key={g} className="card sem-pad grupo-custo">
          <div className="grupo-cab"><i className={c} /><h3>{g}</h3><b>{curto(soma(ls.map(([k]) => total(k))))}</b></div>
          {ls.map(([k, nome]) => {
            const cfg = linhas[k], t = total(k), desligada = !cfg.incide && !cfg.detalhado;
            return (
              <div key={k} className={"linha-custo" + (desligada ? " desligada" : "")}>
                <div className="lc-nome"><b>{nome}</b><small>{cfg.detalhado ? `Soma de ${itens.filter((i) => i.linha === k).length} item(ns) detalhados` : comoCalcula(k, n)}</small></div>
                <div className="lc-valor"><b>{t > 0.5 ? brl(t) : "—"}</b><small>{t > 0.5 ? `${pct(t / vgv)} do VGV` : desligada ? "fora do cálculo" : ""}</small></div>
                {r && <Quando s={r.linhas[k]} dataBase={n.dataBase} ultimo={ultimo} />}
                <label className="lc-quando"><span>Quando é pago</span>
                  <select disabled={ro || cfg.detalhado} value={cfg.curva} onChange={(ev) => setLinha(k, { curva: ev.target.value as ConfigLinha["curva"] })}>{CURVAS.map((x) => <option key={x}>{x}</option>)}</select></label>
                <div className="lc-acoes">
                  <label className="interruptor"><input type="checkbox" disabled={ro || cfg.detalhado} checked={cfg.incide} onChange={(ev) => setLinha(k, { incide: ev.target.checked })} /><span>Incluir</span></label>
                  <button className="mini" disabled={ro} onClick={() => { if (!cfg.detalhado) setLinha(k, { detalhado: true }); setAberta(aberta === k ? null : k); }}>{cfg.detalhado ? (aberta === k ? "Fechar itens" : "Ver itens") : "Detalhar"}</button>
                </div>
                {cfg.detalhado && aberta === k && (
                  <div className="lc-itens">
                    <ItensLinha etapas={etapas} linha={k} ro={ro} itens={itens.filter((it) => it.linha === k)} set={(lst) => setItens([...itens.filter((it) => it.linha !== k), ...lst])} />
                    {!ro && <button className="link" onClick={() => { setLinha(k, { detalhado: false }); setAberta(null); }}>Voltar a calcular por percentual</button>}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      ))}

      <section className="card grupo-custo">
        <div className="grupo-cab"><i className="c7" /><h3>Gastos não previstos</h3><b>{curto(total("naoPrevistos"))}</b></div>
        <p className="nota">Gastos que não se encaixam nas linhas acima. Entram integralmente no custo.</p>
        <ItensLinha etapas={etapas} linha="naoPrevistos" ro={ro} itens={itens.filter((it) => it.linha === "naoPrevistos")} set={(lst) => setItens([...itens.filter((it) => it.linha !== "naoPrevistos"), ...lst])} />
      </section>
    </div>
  );
}

function ItensLinha({ linha, itens, set, ro, etapas }: { linha: ItemCusto["linha"]; itens: ItemCusto[]; set: (l: ItemCusto[]) => void; ro: boolean; etapas: string[] }) {
  const alt = (k: number, c: Partial<ItemCusto>) => set(itens.map((x, i) => (i === k ? { ...x, ...c } : x)));
  return (
    <fieldset disabled={ro} className="itens">
      <div className="scroll"><table className="grade">
        <thead><tr><th>Item</th><th className="num">Valor total (R$)</th><th>Começa em</th><th className="num">Meses após</th><th className="num">Parcelas</th><th /></tr></thead>
        <tbody>
          {itens.map((x, k) => (
            <tr key={k}>
              <td><input aria-label="Item" value={x.nome} onChange={(ev) => alt(k, { nome: ev.target.value })} /></td>
              <td className="num"><NumeroInput id={`${linha}v${k}`} label="Valor" valor={x.valor} onValor={(v) => alt(k, { valor: v })} /></td>
              <td><select aria-label="Marco" value={x.marco} onChange={(ev) => alt(k, { marco: ev.target.value as ItemCusto["marco"] })}>{etapas.map((m) => <option key={m}>{m}</option>)}</select></td>
              <td className="num"><NumeroInput id={`${linha}m${k}`} label="Meses após o marco" valor={x.mesesAposMarco} onValor={(v) => alt(k, { mesesAposMarco: v })} /></td>
              <td className="num"><NumeroInput id={`${linha}p${k}`} label="Parcelas" valor={x.parcelas} onValor={(v) => alt(k, { parcelas: v })} /></td>
              <td>{!ro && <button className="mini" aria-label="Remover item" onClick={() => set(itens.filter((_, i) => i !== k))}>×</button>}</td>
            </tr>
          ))}
          {!itens.length && <tr><td colSpan={6} className="vazio-cel">Nenhum item lançado.</td></tr>}
        </tbody>
        {itens.length > 0 && <tfoot><tr><td>Total</td><td className="num">{brl(soma(itens.map((i) => i.valor || 0)))}</td><td colSpan={4} /></tr></tfoot>}
      </table></div>
      {!ro && <button className="sec" onClick={() => set([...itens, { linha, cod: "", nome: "Novo item", valor: 0, marco: "Assinatura (data-base)", mesesAposMarco: 0, parcelas: 1 }])}>Adicionar item</button>}
    </fieldset>
  );
}
