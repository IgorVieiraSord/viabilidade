import json,re
import os
B=os.path.dirname(os.path.abspath(__file__))
REPO=os.path.abspath(os.path.join(B,'..','..'))
d=json.load(open(B+'/dados/gallery.json'))
css=open(REPO+'/src/app/globals.css').read()
def brl(x,dec=0):
    s=f"{abs(x):,.{dec}f}".replace(',','X').replace('.',',').replace('X','.')
    return ('−' if x<0 else '')+'R$ '+s
def mi(x): return ('−' if x<0 else '')+'R$ '+f"{abs(x)/1e6:,.1f}".replace('.',',')+' mi'
extra='''
:root{color-scheme:light}
body{background:var(--bg)}

.topo nav{display:flex;gap:4px;margin-left:18px}.topo nav a{color:#cfe0ea;text-decoration:none;padding:6px 12px;border-radius:7px;font-weight:500;font-size:14px}.topo nav a.on{background:#1d3a4f;color:#fff}
.topo .dir{margin-left:auto;color:#9fb6c6;font-size:13px}
.ilus{background:var(--amber-2);color:var(--amber);border:1px solid #f3d9b0;border-radius:10px;padding:8px 14px;font-size:13px;font-weight:600;margin:16px 0 0}
.cab{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin:18px 0 14px}
.cab small{color:var(--mut);display:block;font-size:13px;margin-bottom:4px}
.kp{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:12px;overflow:hidden;box-shadow:var(--sombra);margin-bottom:16px}
.kp>div{background:var(--card);padding:12px 14px}.kp span{font-size:12px;color:var(--mut);display:block}.kp b{font:800 21px Archivo,sans-serif;display:block;white-space:nowrap}.kp small{font-size:12px;color:var(--mut)}
.g2{display:grid;grid-template-columns:1.25fr 1fr;gap:16px;align-items:start}
.g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start}
table.t{width:100%;border-collapse:collapse;font-size:13.5px}
table.t th{font-size:11.5px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);font-weight:600;text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);background:var(--soft)}
table.t td{padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:middle}
table.t .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
table.t tr:last-child td{border-bottom:0}
.fs{font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:99px;white-space:nowrap}
.f-v{background:#eef1f5;color:#5e6b7b}.f-l{background:#e6f2f6;color:#0b5d7a}.f-o{background:#fff1dd;color:#9a5a00}.f-e{background:#eaf6ef;color:#0a7d52}
.sem{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px}.s-ok{background:var(--pos)}.s-at{background:var(--amber)}.s-ru{background:var(--neg)}
.pb{height:7px;background:var(--soft);border-radius:4px;overflow:hidden;width:90px;display:inline-block;vertical-align:middle;margin-right:6px}.pb i{display:block;height:100%;background:var(--c2)}
.pn small{display:block;color:var(--mut);font-size:11.5px}
.al{display:grid;gap:8px}.al>div{display:flex;gap:10px;align-items:flex-start;font-size:13.5px;padding:9px 12px;border-radius:9px;background:var(--soft);border:1px solid var(--line)}
.al b.ic{font-size:13px;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;color:#fff;flex:none}.ic.a{background:var(--amber)}.ic.r{background:var(--neg)}.ic.i{background:var(--c2)}
.al small{display:block;color:var(--mut)}
.tp{font-size:11px;font-weight:700;padding:1px 7px;border-radius:6px}.tp.e{background:#eaf6ef;color:#0a7d52}.tp.s{background:#fde8e8;color:#b42323}
.leg{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--mut);margin-top:6px}.leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.abas{display:flex;gap:2px;border-bottom:1px solid var(--line);margin:0 0 16px;flex-wrap:wrap}.abas a{padding:9px 14px;font-size:14px;font-weight:500;color:var(--mut);text-decoration:none;border-bottom:2px solid transparent}.abas a.on{color:var(--pri);border-color:var(--pri);font-weight:700}
.esp{display:grid;gap:4px}.esp .and{display:grid;grid-template-columns:40px repeat(4,minmax(0,1fr));gap:4px;align-items:center}
.esp .and>span{font-size:11.5px;color:var(--mut);text-align:right;padding-right:4px}
.u{border-radius:6px;padding:5px 4px;text-align:center;font-size:11.5px;font-weight:700;line-height:1.15;border:1px solid transparent}.u small{display:block;font-weight:500;font-size:10px;opacity:.85}
.u.disp{background:#fff;border-color:var(--line);color:var(--ink)}.u.vend{background:#0a7d52;color:#fff}.u.scp{background:#9a7bb8;color:#fff}.u.perm{background:#8f9bab;color:#fff}.u.res{background:#e09f3e;color:#fff}.u.vazio{visibility:hidden}
.ct{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0}.ct div{background:var(--soft);border:1px solid var(--line);border-radius:9px;padding:8px 10px}.ct span{font-size:11.5px;color:var(--mut);display:block}.ct b{font-size:15px}
.tl{display:flex;gap:6px;margin-top:8px}.tl div{flex:1;border-radius:8px;padding:7px 8px;font-size:12px;border:1px dashed var(--line);background:var(--card)}.tl div.ok{border:1px solid #bfe3d2;background:#eaf6ef}.tl b{display:block;font-size:13px}
.dif.neg{color:var(--neg)}.dif.pos{color:var(--pos)}
'''
def svg_caixa():
    # consolidated projected cash (illustrative): months 0..36
    import math
    W,H=640,200;pts=[];vals=[]
    for m in range(37):
        v=2.8-0.9*m+0.032*m*m if m<26 else (2.8-0.9*25+0.032*625)+ (m-25)*2.4
        vals.append(v)
    mn,mx=min(vals),max(vals)
    y=lambda v:H-20-(v-mn)/(mx-mn)*(H-40)
    x=lambda m:40+m*(W-50)/36
    path=' '.join(f"{'M' if i==0 else 'L'}{x(i):.1f},{y(v):.1f}" for i,v in enumerate(vals))
    area=path+f' L{x(36):.1f},{y(0):.1f} L{x(0):.1f},{y(0):.1f} Z'
    lab=''.join(f'<text x="{x(m):.0f}" y="{H-4}" font-size="11" fill="#5e6b7b" text-anchor="middle">{t}</text>' for m,t in [(0,'jan/27'),(12,'jan/28'),(24,'jan/29'),(35,'dez/29')])
    im=vals.index(mn)
    return f'''<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="Caixa consolidado projetado">
<line x1="40" x2="{W-10}" y1="{y(0):.1f}" y2="{y(0):.1f}" stroke="#8f9bab" stroke-dasharray="3 3"/>
<text x="36" y="{y(0)+4:.0f}" font-size="11" fill="#5e6b7b" text-anchor="end">0</text>
<path d="{path}" fill="none" stroke="#0b5d7a" stroke-width="2.5"/>
<circle cx="{x(im):.1f}" cy="{y(mn):.1f}" r="4.5" fill="#c62a2a"/><text x="{x(im):.1f}" y="{y(mn)-12:.0f}" font-size="12" font-weight="700" fill="#c62a2a" text-anchor="middle">pico −R$ 3,5 mi · mar/28</text>
{lab}</svg>'''
topo=lambda on:f'''<header class="topo"><div class="wrap"><span class="marca">Viabilidade</span><nav>{''.join(f'<a class="{"on" if n==on else ""}">{n}</a>' for n in ["Carteira","Projetos","Contratos","Investidores","Relatórios"])}</nav><span class="dir">Sord · Igor</span></div></header>'''
ilus='<div class="ilus">Proposta de tela. Do Gallery vêm da sua modelagem: espelho, status e preços das unidades, recebido e gasto até nov/26. Lucro, orçado, contrato do fundo e os outros projetos são fictícios, só para mostrar o desenho.</div>'
projs=[("Gallery","Em obra","f-o","Fundo / investidor",106.97,14.90,21,3,11.3,"s-at","Lucro tendência abaixo do aprovado"),
("Residencial Exemplo A","Lançado","f-l","MCMV associativo",58.4,31.2,53,12,9.4,"s-ok","Dentro do previsto"),
("Edifício Exemplo B","Entregue","f-e","Plano Empresário",49.6,44.1,89,100,8.1,"s-ok","Repasses em andamento"),
("Terreno Exemplo C","Viabilidade","f-v","—",72.0,0,0,0,11.2,"s-ok","Versão aprovada v3")]
linhas=''.join(f'''<tr><td><b>{n}</b><div class="pn"><small>{fu}</small></div></td><td><span class="fs {fc}">{f}</span></td>
<td class="n">{mi(vgv*1e6)}</td><td><span class="pb"><i style="width:{pv}%"></i></span>{pv}%</td><td><span class="pb"><i style="width:{po}%;background:#e09f3e"></i></span>{po}%</td>
<td class="n">{str(mg).replace(".",",")}%</td><td><span class="sem {s}"></span>{msg}</td></tr>''' for n,f,fc,fu,vgv,vend,pv,po,mg,s,msg in projs)
carteira=f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Carteira</title><style>{css}{extra}</style></head><body>{topo("Carteira")}<main class="wrap">{ilus}
<div class="cab"><div><small>Posição em 16/dez/2026 · 4 projetos</small><h1>Carteira de projetos</h1></div><div style="display:flex;gap:8px"><button>Importar Sienge</button><button class="pri">Gerar relatório</button></div></div>
<div class="kp"><div><span>VGV total</span><b>R$ 287 mi</b><small>4 projetos</small></div><div><span>Vendido</span><b>R$ 90 mi</b><small>31% do VGV</small></div><div><span>Estoque</span><b>R$ 156 mi</b><small>a preço de tabela</small></div>
<div><span>A receber (carteira)</span><b>R$ 38 mi</b><small>contratos assinados</small></div><div><span>Dívida total</span><b class="neg">R$ 27 mi</b><small>3 contratos</small></div><div><span>Caixa hoje</span><b>R$ 2,8 mi</b><small>todas as contas</small></div><div><span>Exposição projetada</span><b class="neg">R$ 3,5 mi</b><small>pico em mar/28</small></div></div>
<div class="card sem-pad"><div class="card-cab" style="padding:14px 18px 6px"><h2>Projetos</h2><span class="nota">clique para abrir o controle do projeto</span></div>
<table class="t"><thead><tr><th>Projeto</th><th>Fase</th><th class="n">VGV</th><th>Vendido</th><th>Obra</th><th class="n">Margem tendência</th><th>Situação</th></tr></thead><tbody>{linhas}</tbody></table></div>
<div class="g2"><div class="card"><div class="card-cab"><h2>Caixa consolidado projetado</h2><span class="nota">realizado até nov/26 + tendência de todos os projetos</span></div>{svg_caixa()}</div>
<div class="card"><div class="card-cab"><h2>Alertas</h2></div><div class="al">
<div><b class="ic r">!</b><div><b>Gallery — estoque fora do fluxo</b><small>29 unidades (R$ 41,6 mi) sem projeção de recebimento</small></div></div>
<div><b class="ic a">!</b><div><b>Gallery — vendas abaixo do previsto</b><small>15 de 56 unidades vendáveis; previsto 22 até dez/26</small></div></div>
<div><b class="ic a">!</b><div><b>Exemplo A — 3 parcelas com mais de 60 dias</b><small>R$ 48 mil em atraso</small></div></div>
<div><b class="ic i">i</b><div><b>Exemplo B — 11 repasses pendentes</b><small>R$ 5,2 mi previstos até mar/27</small></div></div></div></div></div>
<div class="g2"><div class="card sem-pad"><div class="card-cab" style="padding:14px 18px 6px"><h2>Próximos compromissos · 90 dias</h2></div>
<table class="t"><thead><tr><th>Data</th><th>Projeto</th><th>O quê</th><th class="n">Valor</th></tr></thead><tbody>
<tr><td>05/jan/27</td><td>Gallery</td><td><span class="tp s">saída</span> Juros contrato Fundo Alfa</td><td class="n neg">−R$ 96.000</td></tr>
<tr><td>15/jan/27</td><td>Gallery</td><td><span class="tp e">entrada</span> Tranche 3 do Fundo Alfa</td><td class="n pos">R$ 4.000.000</td></tr>
<tr><td>20/jan/27</td><td>Exemplo A</td><td><span class="tp e">entrada</span> Liberação Caixa (medição 12)</td><td class="n pos">R$ 1.380.000</td></tr>
<tr><td>10/fev/27</td><td>Exemplo B</td><td><span class="tp s">saída</span> Amortização Plano Empresário</td><td class="n neg">−R$ 2.100.000</td></tr>
<tr><td>mar/27</td><td>Exemplo B</td><td><span class="tp e">entrada</span> 11 repasses previstos</td><td class="n pos">R$ 5.200.000</td></tr></tbody></table></div>
<div class="card sem-pad"><div class="card-cab" style="padding:14px 18px 6px"><h2>Investidores e sócios</h2></div>
<table class="t"><thead><tr><th>Quem</th><th class="n">Aplicado</th><th class="n">A receber</th><th>Projetos</th></tr></thead><tbody>
<tr><td><b>Fundo Alfa</b><div class="pn"><small>dívida · IPCA + 12% a.a.</small></div></td><td class="n">R$ 8,0 mi</td><td class="n">R$ 9,6 mi</td><td>Gallery</td></tr>
<tr><td><b>Investidores SCP</b><div class="pn"><small>7 unidades</small></div></td><td class="n">R$ 5,1 mi</td><td class="n">—</td><td>Gallery</td></tr>
<tr><td><b>Sócio Beta</b><div class="pn"><small>30% do resultado</small></div></td><td class="n">R$ 2,4 mi</td><td class="n">R$ 3,1 mi</td><td>Exemplo A</td></tr></tbody></table></div></div>
</main></body></html>'''
open(B+'/gerado/carteira.html','w').write(carteira)

# ---- projeto
cls={'DISPONÍVEL':'disp','VENDIDA':'vend','SCP':'scp','PERMUTA':'perm'}
us=[u for u in d['units']]
by={}
for n,tip,st,tab,vv in us:
    k=int(n); andar=k//10 if k<200 else 20
    if tip and 'Duplex' in tip: andar=18
    by.setdefault(andar,[]).append((n,st,tab,vv))
andares=''
for a in sorted(by,reverse=True):
    cells=''.join(f'<div class="u {cls.get(st,"disp")}">{n}<small>{"R$ "+f"{(vv or tab)/1e6:.2f}".replace(".",",")+" mi" if True else ""}</small></div>' for n,st,tab,vv in sorted(by[a],key=lambda x:int(x[0])))
    cells+='<div class="u vazio"></div>'*(4-len(by[a]))
    andares+=f'<div class="and"><span>{a}º</span>{cells}</div>'
cont={k:sum(1 for u in us if u[2]==k) for k in cls}
real=d['real']
orc={'Terreno':1.55e6,'Projetos':0.62e6,'Legalização':0.45e6,'Obra':45.65e6,'Comercial':3.6e6,'Outras':0.9e6}
tend={'Terreno':1.42e6,'Projetos':0.58e6,'Legalização':0.47e6,'Obra':45.65e6,'Comercial':3.95e6,'Outras':1.05e6}
lin=''
for k in orc:
    df=tend[k]-orc[k]
    lin+=f'<tr><td><b>{k}</b></td><td class="n">{brl(orc[k])}</td><td class="n">{brl(real[k])}</td><td><span class="pb"><i style="width:{min(100,real[k]/tend[k]*100):.0f}%"></i></span>{real[k]/tend[k]*100:.0f}%</td><td class="n">{brl(tend[k])}</td><td class="n dif {"neg" if df>0 else "pos"}">{("+" if df>0 else "")+brl(df)}</td></tr>'
projeto=f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Gallery</title><style>{css}{extra}</style></head><body>{topo("Projetos")}<main class="wrap">{ilus}
<div class="cab"><div><small>← Carteira · Em obra · funding: Fundo / investidor</small><h1>Gallery</h1></div><div style="display:flex;gap:8px"><button>Importar Sienge</button><button>Nova venda</button><button class="pri">Gerar relatório</button></div></div>
<nav class="abas">{''.join(f'<a class="{"on" if i==0 else ""}">{t}</a>' for i,t in enumerate(["Resumo","Espelho e vendas","Recebimentos","Financiamentos","Obra e medições","Realizado","Orçado × tendência","Cenários"]))}</nav>
<div class="kp"><div><span>Lucro tendência</span><b>R$ 12,1 mi</b><small class="neg">−R$ 1,4 mi vs aprovado</small></div><div><span>Margem tendência</span><b>11,3%</b><small>aprovado 12,6%</small></div><div><span>Vendido</span><b>15 de 56</b><small>R$ 14,9 mi · 27%</small></div><div><span>Recebido até hoje</span><b>R$ 9,1 mi</b><small>vendas, até nov/26</small></div><div><span>Gasto até hoje</span><b>R$ 6,0 mi</b><small>realizado Sienge</small></div><div><span>Obra</span><b>3%</b><small>previsto 4%</small></div><div><span>Saldo devedor</span><b class="neg">R$ 8,0 mi</b><small>Fundo Alfa</small></div></div>
<div class="g2"><div class="card"><div class="card-cab"><h2>Espelho de vendas</h2><span class="nota">72 apartamentos · clique numa unidade para ver a venda e as parcelas</span></div>
<div class="esp">{andares}</div>
<div class="leg"><span><i style="background:#fff;border:1px solid #e3e8ef"></i>Disponível {cont["DISPONÍVEL"]}</span><span><i style="background:#0a7d52"></i>Vendida {cont["VENDIDA"]}</span><span><i style="background:#9a7bb8"></i>SCP {cont["SCP"]}</span><span><i style="background:#8f9bab"></i>Permuta {cont["PERMUTA"]}</span><span><i style="background:#e09f3e"></i>Reservada 0</span></div></div>
<div><div class="card"><div class="card-cab"><h2>Contrato · Fundo Alfa</h2><span class="nota">dívida com garantia</span></div>
<div class="ct"><div><span>Limite</span><b>R$ 16,0 mi</b></div><div><span>Recebido</span><b>R$ 8,0 mi</b></div><div><span>Taxa</span><b>IPCA + 12%</b></div><div><span>Garantia</span><b>18 unid.</b></div></div>
<div class="tl"><div class="ok"><b>Tranche 1</b>R$ 4,0 mi · jun/26</div><div class="ok"><b>Tranche 2</b>R$ 4,0 mi · set/26</div><div><b>Tranche 3</b>R$ 4,0 mi · jan/27</div><div><b>Tranche 4</b>R$ 4,0 mi · jun/27</div></div>
<p class="nota" style="margin-top:10px">Juros pagos mês a mês sobre o saldo · quitação com os repasses e o caixa no fim · 0 de 18 unidades liberadas</p></div>
<div class="card"><div class="card-cab"><h2>Recebimentos</h2></div>
<div class="ct" style="grid-template-columns:repeat(2,1fr)"><div><span>A receber da carteira</span><b>R$ 5,8 mi</b></div><div><span>Em atraso</span><b>R$ 0</b></div><div><span>Próximos 3 meses</span><b>R$ 143 mil</b></div><div><span>Repasses na entrega</span><b>R$ 4,9 mi</b></div></div></div></div></div>
<div class="card sem-pad"><div class="card-cab" style="padding:14px 18px 6px"><h2>Orçado × realizado × tendência</h2><span class="nota">realizado = Sienge até nov/26 · tendência = realizado + o que falta pelas premissas atuais</span></div>
<table class="t"><thead><tr><th>Grupo</th><th class="n">Orçado (aprovado)</th><th class="n">Realizado</th><th>% realizado</th><th class="n">Tendência</th><th class="n">Desvio</th></tr></thead><tbody>{lin}</tbody></table></div>
</main></body></html>'''
open(B+'/gerado/projeto.html','w').write(projeto)
print('ok')
