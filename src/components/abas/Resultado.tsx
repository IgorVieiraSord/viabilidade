"use client";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import { CurvaCaixa } from "../CurvaCaixa";
import { brl, curto, mesData, n, pct } from "../formato";

const soma = (x: number[]) => x.reduce((a, b) => a + b, 0);

export function Resultado({ r, dataBase }: { r: ResultadoViabilidade; dataBase: string }) {
  const L = r.linhas, R = r.resultado, F = r.fluxo;
  const grupos: [string, number, string][] = [
    ["Terreno e aquisição", soma(L.terreno) + soma(L.permutaFinanceira) + soma(L.comissaoCompra) + soma(F.iptuItbi) + soma(L.outorga), "c1"],
    ["Obra", soma(L.obra) + soma(L.retencao) + soma(L.contingencia) + soma(L.admObra), "c2"],
    ["Projetos", soma(L.projetos), "c3"],
    ["Comercial", soma(L.comissaoImob) + soma(F.mktPremiacao), "c4"],
    ["Incorporação e ADM", soma(L.adm) + soma(L.incorporacao) + soma(L.taxaIncorporacao) + soma(L.naoPrevistos), "c5"],
    ["Impostos", soma(L.impostos), "c6"],
    ["Juros", R.juros, "c7"],
  ];
  const receita = R.totalRecebimentos + (r.associativo ? soma(r.associativo.caixaObra) : 0);
  const anos = new Map<number, number>();
  F.aporteMes.forEach((v, m) => { if (v > 0) { const y = Number(dataBase.slice(0, 4)) + Math.floor((Number(dataBase.slice(5, 7)) - 1 + m) / 12); anos.set(y, (anos.get(y) ?? 0) + v); } });
  const maxAno = Math.max(1, ...anos.values());
  const ordem = Object.entries(r.marcos).sort((a, b) => a[1] - b[1]);
  const fim = ordem[ordem.length - 1][1] || 1;
  return (
    <div className="resumo">
      <section className="card">
        <div className="card-cab"><h2>Caixa acumulado</h2><span className="nota">Abaixo de zero é o capital que você precisa aportar.</span></div>
        <CurvaCaixa acumulado={F.acumulado} mensal={F.liquido} payback={R.paybackMes} marcos={r.marcos} />
      </section>

      <section className="card">
        <div className="card-cab"><h2>Para onde vai cada real recebido</h2><span className="nota">Receita total {brl(receita)}</span></div>
        <div className="pilha" role="img" aria-label="Composição da receita">
          {grupos.map(([k, v, c]) => v > 0 && <i key={k} className={c} style={{ flexGrow: v }} title={`${k}: ${brl(v)}`} />)}
          {R.lucro > 0 && <i className="lucro" style={{ flexGrow: R.lucro }} title={`Lucro: ${brl(R.lucro)}`} />}
        </div>
        <ul className="legenda">
          {grupos.map(([k, v, c]) => <li key={k}><i className={c} /><span>{k}</span><b>{curto(v)}</b><em>{pct(v / receita, 1)}</em></li>)}
          <li className="tot"><i className="lucro" /><span>Lucro líquido</span><b className={R.lucro < 0 ? "neg" : "pos"}>{curto(R.lucro)}</b><em>{pct(R.lucro / receita, 1)}</em></li>
        </ul>
      </section>

      <div className="duas">
        <section className="card">
          <h2>Resultado</h2>
          <table className="kv"><tbody>
            <tr><td>VGV bruto</td><td>{brl(R.vgvBruto)}</td></tr>
            <tr><td>VGV de venda (líq. permuta física)</td><td>{brl(R.vgvVenda)}</td></tr>
            <tr><td>VGV de venda corrigido</td><td>{brl(R.vgvVendaCorrigido)}</td></tr>
            <tr><td>Recebimentos de clientes (caixa)</td><td>{brl(R.totalRecebimentos)}</td></tr>
            <tr><td>Custo total (com juros)</td><td>{brl(R.custoTotal)}</td></tr>
            <tr className="tot"><td>Lucro líquido</td><td className={R.lucro < 0 ? "neg" : "pos"}>{brl(R.lucro)}</td></tr>
            <tr><td>Margem sobre o VGV de venda</td><td>{pct(R.margem)}</td></tr>
            <tr><td>ROI sobre custo / sobre exposição</td><td>{pct(R.roiCusto)} / {pct(R.roiExposicao)}</td></tr>
          </tbody></table>
        </section>
        <section className="card">
          <h2>Caixa e financiamento</h2>
          <table className="kv"><tbody>
            <tr><td>Exposição máxima de caixa</td><td>{brl(R.exposicao)}</td></tr>
            <tr><td>Exposição sem financiamento</td><td>{brl(R.exposicaoOperacional)}</td></tr>
            <tr><td>Financiamento captado</td><td>{brl(R.financiamentoCaptado)}</td></tr>
            {r.associativo && <tr><td>· liberado pela Caixa na obra</td><td>{brl(soma(r.associativo.caixaObra))}</td></tr>}
            {r.associativo && <tr><td>· sacado do PJ</td><td>{brl(soma(r.associativo.pjSaque))}</td></tr>}
            <tr><td>Juros pagos</td><td>{brl(R.juros)}</td></tr>
            <tr><td>Taxa do financiamento</td><td>{pct((1 + r.financiamento.jurosMensal) ** 12 - 1)} a.a.</td></tr>
          </tbody></table>
          <h3>Aporte por ano</h3>
          {[...anos].map(([y, v]) => <div className="bar" key={y}><span>{y}</span><i style={{ width: `${(v / maxAno) * 100}%` }} /><em>{curto(v)}</em></div>)}
          {!anos.size && <p className="nota">Não há aporte: o caixa nunca fica negativo.</p>}
        </section>
      </div>

      <section className="card">
        <h2>Cronograma</h2>
        <div className="linha-tempo">
          <div className="trilho">
            <span className="fase obra" style={{ left: `${(r.marcos["Início de obras"] / fim) * 100}%`, width: `${((r.marcos.Entrega - r.marcos["Início de obras"]) / fim) * 100}%` }}>Obra</span>
          </div>
          <ol>{ordem.map(([k, m]) => <li key={k} style={{ left: `${(m / fim) * 100}%` }}><b>{mesData(dataBase, m)}</b><span>{k}</span></li>)}</ol>
        </div>
        <ol className="marcos">{ordem.map(([k, m]) => <li key={k}><b>{mesData(dataBase, m)}</b><span>{k}</span><small>mês {m}</small></li>)}</ol>
        <p className="nota">{n(r.produto.unidadesTotais)} unidades em {r.produto.torres} {r.produto.torres === 1 ? "torre" : "torres"} ({n(r.produto.nUnidades)} à venda) · {n(Math.round(r.produto.areaPrivativa))} m² privativos · {n(Math.round(r.produto.areaConstruida))} m² construídos.</p>
      </section>
    </div>
  );
}
