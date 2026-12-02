"use client";
import type { ResultadoViabilidade } from "@/engine/viabilidade";
import { mesData } from "../formato";

type Linha = [string, number[], ("tot" | "sub" | "saldo")?];

export function Fluxo({ r, dataBase }: { r: ResultadoViabilidade; dataBase: string }) {
  const F = r.fluxo, L = r.linhas, A = r.associativo;
  const blocos: [string, Linha[]][] = [
    ["Entradas", [["Vendas contratadas (VGV)", F.vendas, "saldo"], ["Recebimentos de clientes", F.recebimentos], ["Saque do financiamento", F.saque], ["Total de entradas", F.entradas, "tot"]]],
    ["Saídas", [
      ["Terreno (dinheiro)", L.terreno], ["Permuta financeira", L.permutaFinanceira], ["Comissão de compra", L.comissaoCompra], ["IPTU e ITBI", F.iptuItbi],
      ["Obra (líq. retenção)", L.obra], ["Retenção liberada", L.retencao], ["Contingência", L.contingencia], ["Adm. de obra", L.admObra], ["Projetos", L.projetos],
      ["Comissão de imobiliárias", L.comissaoImob], ["Marketing e premiação", F.mktPremiacao], ["Taxa de incorporação", L.taxaIncorporacao],
      ["ADM (% VGV)", L.adm], ["Incorporação e outorga", F.incorporacaoOutorga], ["Não previstos", L.naoPrevistos], ["Impostos (RET)", L.impostos],
      ["Juros", F.juros], ["Amortização", F.amortizacao], ["Total de saídas", F.saidas, "tot"]]],
    ["Resultado", [["Fluxo líquido", F.liquido, "tot"], ["Acumulado", F.acumulado, "saldo"], ["Aporte no mês", F.aporteMes], ["Saldo devedor", F.saldoDevedor, "saldo"]]],
  ];
  if (A) blocos.push(["Motor associativo (Caixa)", [
    ["Medição de obra", A.medicao], ["Financiado vendido (acum.)", A.financiadoVendido, "saldo"], ["Caixa liberada (acum.)", A.caixaLiberadaAcum, "saldo"],
    ["Caixa para obra", A.caixaObra], ["Excedente da Caixa", A.excedente], ["Repasse excedente na entrega", A.repasseExcedente], ["Repasse pós-entrega", A.repassePosEntrega],
    ["PJ sacado", A.pjSaque], ["PJ juros", A.pjJuros], ["PJ amortização", A.pjAmortizacao], ["PJ saldo devedor", A.pjSaldo, "saldo"], ["Recebível do cliente", A.recebivelCliente]]]);
  let fim = F.meses.length - 1; while (fim > 0 && Math.abs(F.liquido[fim]) < 1 && Math.abs(F.saldoDevedor[fim]) < 1) fim--;
  const meses = F.meses.slice(0, fim + 2);
  const k = (v: number) => (Math.abs(v) < 0.5 ? "" : Math.round(v / 1000).toLocaleString("pt-BR"));
  const vazia = (s: number[]) => s.every((x) => Math.abs(x) < 0.5);
  return (
    <div className="secao-larga">
      <p className="nota">Valores em R$ mil, mês a mês. A primeira coluna fica fixa enquanto você rola para o lado. Linhas zeradas ficam ocultas.</p>
      <div className="card sem-pad"><div className="scroll"><table className="fluxo">
        <thead><tr><th>Linha</th><th className="num">Total</th>{meses.map((m) => <th key={m} className="num">{m}<br /><small>{mesData(dataBase, m)}</small></th>)}</tr></thead>
        {blocos.map(([titulo, linhas]) => (
          <tbody key={titulo}>
            <tr className="bloco"><td colSpan={meses.length + 2}>{titulo}</td></tr>
            {linhas.filter(([, s, t]) => t === "tot" || !vazia(s)).map(([l, s, t]) => (
              <tr key={l} className={t ?? ""}><td>{l}</td><td className="num">{t === "saldo" && l !== "Vendas contratadas (VGV)" ? "" : k(s.reduce((a, x) => a + x, 0))}</td>
                {meses.map((m) => <td key={m} className={"num" + (s[m] < -0.5 ? " neg" : "")}>{k(s[m])}</td>)}</tr>
            ))}
          </tbody>
        ))}
      </table></div></div>
    </div>
  );
}
