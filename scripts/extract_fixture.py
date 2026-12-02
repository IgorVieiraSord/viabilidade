"""Extrai entradas e resultados esperados da planilha VIABILIDADE (v3.5.1) para o teste-gabarito.
Uso: python3 -I scripts/extract_fixture.py <planilha.xlsm> <saida.json>
"""
import json, sys, warnings, datetime
import openpyxl
warnings.filterwarnings("ignore")
src, out = sys.argv[1], sys.argv[2]
wb = openpyxl.load_workbook(src, data_only=True)
T, C, F, K, X, I, U, R = (wb[n] for n in ["1.1 Terreno", "1.2 Comercial", "1.3 Incorporacao e Financeiro",
    "1.4 Construcao", "1.5 Custos Gerais", "1.6 Índices", "1.7 Unidades", "1.10 Resultado"])
FL = wb["1.9 Fluxo de Caixa"]
def v(ws, a):
    x = ws[a].value
    if isinstance(x, (datetime.datetime, datetime.date)): return x.strftime("%Y-%m-%d")
    return x
def num(ws, a, d=0.0):
    x = ws[a].value
    return float(x) if isinstance(x, (int, float)) else d

N = 97  # meses 0..96 (colunas B..CT)
tipologias = []
for r in range(5, 20):
    if C[f"C{r}"].value in (None, ""): continue
    tipologias.append(dict(torre=v(C, f"A{r}"), nome=v(C, f"B{r}"), pavimentos=num(C, f"C{r}"), unPorPav=num(C, f"D{r}"),
        areaPrivativa=num(C, f"E{r}"), precoM2=num(C, f"F{r}"), vagasPorUn=num(C, f"I{r}"),
        permuta=v(C, f"J{r}") == "Sim", qtdPermuta=num(C, f"K{r}"), qtdComissao=num(C, f"R{r}")))

marcos = {v(F, f"F{r}"): int(num(F, f"G{r}")) for r in range(27, 35)}

# itens detalhados (Qtd x unitário) da 1.5
itens = []
for r in range(22, 172):
    if X[f"C{r}"].value == "Item" and isinstance(X[f"J{r}"].value, (int, float)) and X[f"J{r}"].value:
        itens.append(dict(row=r, cod=v(X, f"A{r}"), nome=v(X, f"B{r}"), valor=num(X, f"J{r}"), marco=v(X, f"L{r}"),
                          mesesAposMarco=num(X, f"M{r}"), parcelas=num(X, f"N{r}")))
detalhado = {r: X[f"G{r}"].value == "Detalhado" for r in (32, 76, 90, 98, 110, 122, 134)}
incide = {r: X[f"K{r}"].value != "Não" for r in range(22, 172) if X[f"K{r}"].value in ("Sim", "Não")}

inputs = dict(
    dataBase=v(T, "C9"),
    terreno=dict(comissaoPct=num(T, "H5"), valorReferencia=num(T, "H6"), comissaoForma=v(T, "H8"),
        iptuMensal=num(T, "L5"), itbiPct=0.05, pagaDinheiro=v(T, "C17") == "Sim", permutaFisica=v(T, "C18") == "Sim",
        permutaFinanceira=v(T, "C19") == "Sim", permutaFinanceiraPctVgv=num(T, "C22"),
        parcelasDinheiro=[dict(data=v(T, f"A{r}"), valor=num(T, f"B{r}")) for r in range(29, 89) if T[f"B{r}"].value],
        comissaoParcelas=int(num(T, "G27")), comissaoPrimeiraData=v(T, "H27"),
        correcaoDinheiro=v(T, "H17"), correcaoComissao=v(T, "H22")),
    comercial=dict(tipologias=tipologias, precoRefM2=num(C, "D24"), correcaoVgv=v(C, "D25"), marcoCorrecaoVgv=v(C, "D26"),
        pctAteInicioObra=num(C, "D32"), pctDuranteObra=num(C, "D33"), pctPosEntrega=num(C, "D34"), mesesVendaPosEntrega=num(C, "D36"),
        repasseMesesAposHabitese=num(C, "D43"), ato=num(C, "J42"), mensais=num(C, "J43"), anuais=num(C, "J44"), nAnuais=num(C, "J48"),
        comissaoImob=num(C, "D47"), mktInstitucional=num(C, "D48"), mktProduto=num(C, "D49"), premiacao=num(C, "D50"),
        maquete=num(C, "D53"), stand=num(C, "D54"), manutStand=num(C, "D55"), modoVendas=v(C, "K60")),
    incorporacao=dict(taxaIncorporacao=num(F, "C5"), adm=num(F, "C6"), incorporacao=num(F, "C7"), impostos=num(F, "C8"),
        projetos=num(F, "C9"), tmaAnual=num(F, "H5"), funding=v(F, "C12"), modalidade=v(F, "C16"), pctFinanciado=num(F, "C17"),
        indexador=v(F, "C19"), spread=num(F, "C20"), correcaoPosHabitese=num(F, "C22"), pctRecursoProprio=num(F, "C23"),
        marcos=dict(projetoPrefeitura=num(F, "H17"), alvara=num(F, "H18"), ri=num(F, "H19"), lancamento=num(F, "H20"),
                    assinaturaPJ=num(F, "H21"), inicioObras=num(F, "H22")),
        outorga=[dict(data=v(F, f"C{r}"), valor=num(F, f"B{r}")) for r in range(31, 36) if F[f"B{r}"].value]),
    construcao=dict(tipo=v(K, "B5"), custoM2=num(K, "B6"), fatorArea=num(K, "B7"), taxaAdm=num(K, "B13"),
        corrigirAdm=v(K, "B14") == "Sim", marcoCorrecaoAdm=v(K, "B28"), contingencia=num(K, "B15"), retencao=num(K, "B16"), liberacaoRetencaoMeses=num(K, "B17"),
        prazo=int(num(K, "B20")), correcaoObra=v(K, "B23"), marcoCorrecaoObra=v(K, "B24"),
        curvaPersonalizada=[K[f"K{r}"].value for r in range(6, 103)]),
    indices=dict(inccAtivo=v(I, "B5") == "Ativa", inccMensal=[num(I, f"C{r}") for r in range(17, 114)],
        cdi=num(I, "B9"), tr=num(I, "B10"), ipca=num(I, "B11"), igpm=num(I, "B12"), pre=num(I, "B13")),
    custos=dict(itens=itens, detalhado=detalhado, incide={str(k): b for k, b in incide.items()}),
)
rows = {}
for r in range(3, 56):
    lab = FL[f"A{r}"].value
    if not lab: continue
    vals = [FL.cell(r, 2 + m).value for m in range(N)]
    if r == 3: vals = [x.strftime("%Y-%m-%d") if x else None for x in vals]
    rows[f"{r}:{lab.strip()}"] = vals
expected = dict(
    marcos=marcos, cashflow=rows,
    unidades=[dict(mesVenda=U.cell(r, 13).value, mesFim=U.cell(r, 14).value, mesRepasse=U.cell(r, 16).value, fatorRepasse=U.cell(r, 17).value,
                   ato=U.cell(r, 22).value, mensal=U.cell(r, 23).value, anual=U.cell(r, 24).value, nAnuais=U.cell(r, 21).value,
                   repasse=U.cell(r, 26).value, vgv=U.cell(r, 8).value) for r in range(6, 806) if U.cell(r, 18).value],
    curvaObra=[K.cell(r, 12).value for r in range(6, 103)],
    resultado={R[f"A{r}"].value.strip(): R[f"B{r}"].value for r in range(4, 54) if R[f"A{r}"].value and isinstance(R[f"B{r}"].value, (int, float))},
    vgvBruto=num(C, "O20"), vgvVenda=num(C, "P20"), unidadesVenda=num(C, "M20"), custoObra=num(K, "B9"),
    jurosMensal=num(F, "C21"), tmaMensal=num(F, "H6"),
)
json.dump(dict(source="VIABILIDADE - CONTROLE GERENCIAL - V3.5.1.xlsm", inputs=inputs, expected=expected), open(out, "w"), ensure_ascii=False, indent=1, default=str)
print("ok", len(expected["unidades"]), "unidades", len(rows), "linhas de fluxo", len(itens), "itens detalhados")
