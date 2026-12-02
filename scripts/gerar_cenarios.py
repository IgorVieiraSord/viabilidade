"""Gera cenários de teste a partir de uma planilha VIABILIDADE v2.1: altera entradas, recalcula no LibreOffice
e extrai o gabarito. Uso: python3 scripts/gerar_cenarios.py <planilha_v2.1.xlsx> <pasta_tmp>
"""
import datetime as dt, os, subprocess, sys, warnings
import openpyxl
warnings.filterwarnings("ignore")
base, tmp = sys.argv[1], sys.argv[2]
aqui = os.path.dirname(os.path.abspath(__file__))
os.makedirs(tmp, exist_ok=True)
D = lambda y, m: dt.datetime(y, m, 1)

def grade(inicio, por_mes, n):
    """Distribui unidades por mês na grade de velocidade (blocos de 20 meses nas linhas 66/72/78/84)."""
    cel = {}
    for k in range(n):
        mes = inicio + k
        bloco, col = divmod(mes - 1, 20)
        cel[("Comercial", f"{openpyxl.utils.get_column_letter(3 + col)}{66 + 6 * bloco}")] = por_mes
    return cel

CENARIOS = {
    "v21-mcmv-sem-antecipacao": ("MCMV / FGTS sem antecipação", {
        ("Incorporacao e Financeiro", "C12"): "MCMV / FGTS", ("Incorporacao e Financeiro", "C14"): "Não",
    }),
    "v21-plano-reembolso-velocidade-ajustes": ("Plano Empresário com reembolso, vendas por velocidade, ajustes por unidade e data de venda personalizada", {
        ("Incorporacao e Financeiro", "C12"): "Plano Empresário", ("Incorporacao e Financeiro", "C16"): "Com reembolso",
        ("Incorporacao e Financeiro", "C17"): 0.8, ("Incorporacao e Financeiro", "C23"): 0.2,
        ("Comercial", "K60"): "Velocidade", **grade(20, 7, 40),
        ("Ajuste por Unidade", "A5"): "1-101", ("Ajuste por Unidade", "B5"): "SCP",
        ("Ajuste por Unidade", "AP5"): 100000, ("Ajuste por Unidade", "BJ5"): 150000,
        ("Ajuste por Unidade", "A6"): "2-1602", ("Ajuste por Unidade", "B6"): "Venda Normal", ("Ajuste por Unidade", "BB6"): 250000,
        ("Unidades", "T12"): D(2028, 6),
    }),
    "v21-cri-terreno-correcoes": ("CRI, terreno em dinheiro parcelado, comissão parcelada, outorga, correções INCC, curva de obra personalizada, obra terceirizada, linhas desligadas e venda pós-entrega", {
        ("Incorporacao e Financeiro", "C12"): "CRI", ("Incorporacao e Financeiro", "C17"): 0.7,
        ("Terreno", "C17"): "Sim", ("Terreno", "A29"): D(2026, 12), ("Terreno", "B29"): 1500000,
        ("Terreno", "A30"): D(2027, 6), ("Terreno", "B30"): 2000000, ("Terreno", "A31"): D(2028, 3), ("Terreno", "B31"): 1000000,
        ("Terreno", "H17"): "Correção padrão", ("Terreno", "H22"): "Personalizada", ("Terreno", "H23"): "Lançamento",
        ("Terreno", "G27"): 3, ("Terreno", "H27"): D(2027, 1),
        ("Terreno", "F29"): D(2027, 1), ("Terreno", "F30"): D(2027, 2), ("Terreno", "F31"): D(2027, 3),
        ("Terreno", "L5"): 4500, ("Terreno", "L7"): 300000,
        ("Incorporacao e Financeiro", "B31"): 400000, ("Incorporacao e Financeiro", "C31"): D(2027, 9),
        ("Incorporacao e Financeiro", "B32"): 600000, ("Incorporacao e Financeiro", "C32"): D(2028, 1),
        ("Construcao", "B5"): "Terceirizada", ("Construcao", "B14"): "Sim", ("Construcao", "B28"): "Início de obras",
        ("Custos Detalhados", "F23"): "Não", ("Custos Detalhados", "G22"): "Linear lançamento→entrega",
        ("Custos Detalhados", "G41"): "Na entrega", ("Custos Detalhados", "G24"): "No RI",
        ("Comercial", "D32"): 0.3, ("Comercial", "D33"): 0.5, ("Comercial", "D34"): 0.2, ("Comercial", "D36"): 12, ("Comercial", "J48"): 0,
        ("Índices", "C30"): 0.012, ("Índices", "C45"): -0.003,
    }),
}

def curva_personalizada(wb):
    """Curva de obra própria: 25 meses a partir do início de obras (mês 36 no exemplo), mais pesada no meio."""
    K = wb["Construcao"]; F = wb["Incorporacao e Financeiro"]
    ini = 36
    pesos = [1, 2, 3, 4, 5, 6, 6, 6, 6, 6, 6, 6, 5, 5, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 1]
    tot = sum(pesos)
    for k, p in enumerate(pesos): K[f"K{6 + ini + k}"] = p / tot

for nome, (desc, mudancas) in CENARIOS.items():
    wb = openpyxl.load_workbook(base)
    for (aba, cel), valor in mudancas.items(): wb[aba][cel] = valor
    if nome == "v21-cri-terreno-correcoes": curva_personalizada(wb)
    entrada = os.path.join(tmp, nome + ".xlsx"); calc = os.path.join(tmp, nome + "_calc.xlsx")
    wb.save(entrada)
    subprocess.run(["/usr/bin/python3", os.path.join(aqui, "recalc.py"), entrada, calc], check=True, stdout=subprocess.DEVNULL)
    subprocess.run(["python3", "-I", os.path.join(aqui, "extract_fixture.py"), calc, os.path.join(aqui, "..", "tests", "fixtures", nome + ".json"),
                    desc + " (recalculado no LibreOffice)"], check=True)
