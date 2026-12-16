"""Extrai entradas e resultados esperados de uma planilha VIABILIDADE (v2.1 ou v3.5.1) para o teste-gabarito.
Uso: python3 -I scripts/extract_fixture.py <planilha.xlsx|xlsm> <saida.json> [descrição]
"""
import json, sys, warnings, datetime, re
import openpyxl
warnings.filterwarnings("ignore")
src, out = sys.argv[1], sys.argv[2]
descricao = sys.argv[3] if len(sys.argv) > 3 else ""
wb = openpyxl.load_workbook(src, data_only=True)

def aba(nome):
    for n in wb.sheetnames:
        if re.sub(r"^\d+(\.\d+)? +", "", n) == nome: return wb[n]
    raise KeyError(nome)

V35 = any(n.endswith("Custos Gerais") for n in wb.sheetnames)
T, C, F, K, I, U, R, FL, AJ = (aba(n) for n in ["Terreno", "Comercial", "Incorporacao e Financeiro", "Construcao", "Índices",
                                                 "Unidades", "Resultado", "Fluxo de Caixa", "Ajuste por Unidade"])
X = aba("Custos Gerais") if V35 else aba("Custos Detalhados")

def v(ws, a):
    x = ws[a].value
    if isinstance(x, (datetime.datetime, datetime.date)): return x.strftime("%Y-%m-%d")
    return x
def num(ws, a, d=0.0):
    x = ws[a].value
    return float(x) if isinstance(x, (int, float)) else d
def marco(x):
    return x if x in ("Assinatura (data-base)", "Projeto na prefeitura", "Alvará", "RI", "Lançamento", "Assinatura PJ", "Início de obras", "Entrega") else None

N = 97
tipologias = []
for k, r in enumerate(range(5, 20)):
    if C[f"C{r}"].value in (None, ""): continue
    tipologias.append(dict(torre=v(C, f"A{r}"), nome=v(C, f"B{r}"), pavimentos=num(C, f"C{r}"), unPorPav=num(C, f"D{r}"),
        areaPrivativa=num(C, f"E{r}"), precoM2=num(C, f"F{r}"), vagasPorUn=num(C, f"I{r}"),
        permuta=v(C, f"J{r}") == "Sim", qtdPermuta=num(C, f"K{r}"), qtdComissao=num(C, f"R{r}"), avaliacao=num(C, f"M{25 + k}")))

# Linhas de custo: distribuição e "Incide?"
if V35:
    ROWS = {23: "terreno", 24: "permutaFinanceira", 25: "comissaoCompra", 28: "outorga", 32: "projetos", 66: "obra", 67: "retencao",
            68: "admObra", 69: "contingencia", 73: "comissaoImob", 74: "premiacao", 75: "mktInstitucional", 76: "mktProduto", 89: "maquete",
            90: "stand", 98: "manutStand", 110: "taxaIncorporacao", 122: "adm", 134: "incorporacao", 148: "impostos"}
    linhas = {k: dict(curva=v(X, f"L{r}"), incide=v(X, f"K{r}") != "Não", detalhado=v(X, f"G{r}") == "Detalhado") for r, k in ROWS.items()}
    FAIXAS = [((33, 62), "projetos"), ((77, 88), "mktProduto"), ((91, 97), "stand"), ((99, 106), "manutStand"),
              ((111, 121), "taxaIncorporacao"), ((123, 133), "adm"), ((135, 144), "incorporacao"), ((157, 171), "naoPrevistos")]
    itens = []
    for (de, ate), linha in FAIXAS:
        for r in range(de, ate + 1):
            val = X[f"J{r}"].value
            if linha != "naoPrevistos" and not linhas[linha]["detalhado"]: continue  # a planilha só soma itens de linhas "Detalhado"
            if isinstance(val, (int, float)) and val:
                itens.append(dict(linha=linha, cod=str(v(X, f"A{r}")), nome=v(X, f"B{r}") or "", valor=float(val), marco=v(X, f"L{r}"),
                                  mesesAposMarco=num(X, f"M{r}"), parcelas=num(X, f"N{r}")))
else:
    ROWS = {51: "terreno", 52: "permutaFinanceira", 53: "comissaoCompra", 43: "outorga", 33: "projetos", 32: "obra", 36: "retencao",
            35: "admObra", 34: "contingencia", 22: "comissaoImob", 25: "premiacao", 23: "mktInstitucional", 24: "mktProduto", 26: "maquete",
            27: "stand", 28: "manutStand", 40: "taxaIncorporacao", 41: "adm", 42: "incorporacao", 47: "impostos"}
    linhas = {k: dict(curva=v(X, f"G{r}"), incide=v(X, f"F{r}") != "Não", detalhado=False) for r, k in ROWS.items()}
    itens = []

grade = []
for r in (66, 72, 78, 84):
    grade += [num(C, f"{openpyxl.utils.get_column_letter(c)}{r}") for c in range(3, 23)]
datasCustom = {}
for r in range(6, 806):
    cod, d = U[f"A{r}"].value, U[f"T{r}"].value
    if cod and d: datasCustom[str(cod)] = d.strftime("%Y-%m-%d") if hasattr(d, "strftime") else str(d)
ajustes = []
for r in range(5, 45):
    cod = AJ[f"A{r}"].value
    if not cod: continue
    ajustes.append(dict(codigo=str(cod), tipo=v(AJ, f"B{r}") or "Venda Normal",
                        valores=[float(AJ.cell(r, 12 + m).value) if isinstance(AJ.cell(r, 12 + m).value, (int, float)) else 0.0 for m in range(N)]))

inputs = dict(
    dataBase=v(T, "C9"),
    terreno=dict(comissaoPct=num(T, "H5"), valorReferencia=num(T, "H6"), comissaoForma=v(T, "H8"),
        iptuMensal=num(T, "L5"), itbiPct=0.05, itbiValor=num(T, "L7"), pagaDinheiro=v(T, "C17") == "Sim", permutaFisica=v(T, "C18") == "Sim",
        permutaFinanceira=v(T, "C19") == "Sim", permutaFinanceiraPctVgv=num(T, "C22"),
        parcelasDinheiro=[dict(data=v(T, f"A{r}"), valor=num(T, f"B{r}")) for r in range(29, 89) if T[f"B{r}"].value],
        comissaoParcelas=int(num(T, "G27")), comissaoPrimeiraData=v(T, "H27"),
        correcaoDinheiro=v(T, "H17"), marcoCorrecaoDinheiro=marco(v(T, "H18")),
        correcaoComissao=v(T, "H22"), marcoCorrecaoComissao=marco(v(T, "H23"))),
    comercial=dict(tipologias=tipologias, precoRefM2=num(C, "D24"), correcaoVgv=v(C, "D25"), marcoCorrecaoVgv=v(C, "D26"),
        pctAteInicioObra=num(C, "D32"), pctDuranteObra=num(C, "D33"), pctPosEntrega=num(C, "D34"), mesesVendaPosEntrega=num(C, "D36"),
        pctRecebidoObra=num(C, "D40"), pctRecebidoRepasse=num(C, "D41"),
        repasseMesesAposHabitese=num(C, "D43"), ato=num(C, "J42"), mensais=num(C, "J43"), anuais=num(C, "J44"), nAnuais=num(C, "J48"),
        comissaoImob=num(C, "D47"), mktInstitucional=num(C, "D48"), mktProduto=num(C, "D49"), premiacao=num(C, "D50"),
        maquete=num(C, "D53"), stand=num(C, "D54"), manutStand=num(C, "D55"), modoVendas=v(C, "K60"),
        gradeVendas=grade, datasVendaCustom=datasCustom),
    incorporacao=dict(taxaIncorporacao=num(F, "C5"), adm=num(F, "C6"), incorporacao=num(F, "C7"), impostos=num(F, "C8"),
        projetos=num(F, "C9"), tmaAnual=num(F, "H5"), funding=v(F, "C12"), modalidade=v(F, "C16"), pctFinanciado=num(F, "C17"),
        indexador=v(F, "C19"), spread=num(F, "C20"), correcaoPosHabitese=num(F, "C22"), pctRecursoProprio=num(F, "C23"),
        antecipacao=v(F, "C14") == "Sim", pctAntecipada=num(F, "C15"), pctAvaliacaoFinanciada=num(F, "C24"),
        marcos=dict(projetoPrefeitura=num(F, "H17"), alvara=num(F, "H18"), ri=num(F, "H19"), lancamento=num(F, "H20"),
                    assinaturaPJ=num(F, "H21"), inicioObras=num(F, "H22")),
        outorga=[dict(data=v(F, f"C{r}"), valor=num(F, f"B{r}")) for r in range(31, 36) if F[f"B{r}"].value]),
    construcao=dict(tipo=v(K, "B5"), custoM2=num(K, "B6"), fatorArea=num(K, "B7"), taxaAdm=num(K, "B13"),
        corrigirAdm=v(K, "B14") == "Sim", marcoCorrecaoAdm=v(K, "B28"), contingencia=num(K, "B15"), retencao=num(K, "B16"),
        liberacaoRetencaoMeses=num(K, "B17"), prazo=int(num(K, "B20")), correcaoObra=v(K, "B23"), marcoCorrecaoObra=v(K, "B24"),
        curvaPersonalizada=[K[f"K{r}"].value if isinstance(K[f"K{r}"].value, (int, float)) else None for r in range(6, 103)]),
    indices=dict(inccAtivo=v(I, "B5") == "Ativa", inccMensal=[num(I, f"C{r}") for r in range(17, 114)],
        cdi=num(I, "B9"), tr=num(I, "B10"), ipca=num(I, "B11"), igpm=num(I, "B12"), pre=num(I, "B13")),
    custos=dict(linhas=linhas, itens=itens),
    ajustes=ajustes,
)
rows = {}
for r in range(3, 56):
    lab = FL[f"A{r}"].value
    if not lab: continue
    vals = [FL.cell(r, 2 + m).value for m in range(N)]
    if r == 3: vals = [x.strftime("%Y-%m-%d") if x else None for x in vals]
    rows[f"{r}:{lab.strip()}"] = vals
marcos = {v(F, f"F{r}"): int(num(F, f"G{r}")) for r in range(27, 35)}
expected = dict(
    marcos=marcos, cashflow=rows,
    unidades=[dict(codigo=U.cell(r, 1).value, mesVenda=U.cell(r, 13).value, mesFim=U.cell(r, 14).value, mesRepasse=U.cell(r, 16).value,
                   fatorRepasse=U.cell(r, 17).value, ato=U.cell(r, 22).value, mensal=U.cell(r, 23).value, anual=U.cell(r, 24).value,
                   nAnuais=U.cell(r, 21).value, repasse=U.cell(r, 26).value, vgv=U.cell(r, 8).value,
                   financiado=U.cell(r, 28).value, atoAssoc=U.cell(r, 30).value, mensalAssoc=U.cell(r, 31).value)
               for r in range(6, 806) if U.cell(r, 18).value],
    curvaObra=[K.cell(r, 12).value for r in range(6, 103)],
    ajustes=dict(removido=[AJ.cell(46, 12 + m).value or 0 for m in range(N)], lancado=[AJ.cell(47, 12 + m).value or 0 for m in range(N)]),
    resultado={R[f"A{r}"].value.strip(): R[f"B{r}"].value for r in range(4, 54) if R[f"A{r}"].value and isinstance(R[f"B{r}"].value, (int, float))},
    jurosMensal=num(F, "C21"),
)
json.dump(dict(descricao=descricao, modelo="v3.5.1" if V35 else "v2.1", inputs=inputs, expected=expected),
          open(out, "w"), ensure_ascii=False, indent=1, default=str)
print("ok", out, "| unidades", len(expected["unidades"]), "| itens", len(itens), "| ajustes", len(ajustes), "| funding", inputs["incorporacao"]["funding"])
