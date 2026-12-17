import json,re
import os
B=os.path.dirname(os.path.abspath(__file__))
REPO=os.path.abspath(os.path.join(B,'..','..'))
d=json.load(open(B+'/dados/gallery.json'))
g=open(B+'/mockups.py').read()
extra=re.search(r"extra='''(.*?)'''",g,re.S).group(1)
css=open(REPO+'/src/app/globals.css').read()
carteira=open(B+'/gerado/carteira.html').read()
cart_main=re.search(r'<main class="wrap">(.*)</main>',carteira,re.S).group(1)
cart_main=cart_main.replace('<tr><td><b>Gallery</b>','<tr class="clic" onclick="abrir()"><td><b>Gallery</b> <span class="abrir">abrir →</span>',1)
cart_main=re.sub(r'<div class="ilus">.*?</div>','',cart_main,count=1,flags=re.S)
proj=open(B+'/gerado/projeto.html').read()
resumo=re.search(r'<nav class="abas">.*?</nav>(.*)</main>',proj,re.S).group(1)
resumo=resumo.replace('<div class="u ','<div onclick="irUnid(this)" class="u ')
more='''
.clic{cursor:pointer}.clic:hover td{background:var(--pri-2)}.abrir{font-size:12px;color:var(--pri);font-weight:600;margin-left:6px}
.view{display:none}.view.on{display:block}.aba{display:none}.aba.on{display:block}
.abas a{cursor:pointer}.topo nav a{cursor:pointer}
.u{cursor:pointer}.u.sel{outline:3px solid var(--pri);outline-offset:1px}
.det dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:6px 0 10px;font-size:14px}.det dt{color:var(--mut)}.det dd{margin:0;font-weight:600;text-align:right}
.st{font-size:11px;font-weight:700;padding:1px 7px;border-radius:6px}.st.pg{background:#eaf6ef;color:#0a7d52}.st.av{background:#eef1f5;color:#5e6b7b}.st.at{background:#fde8e8;color:#b42323}
.frm{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px;margin:8px 0}.frm label{display:grid;gap:3px;font-size:12px;color:var(--mut)}.frm input,.frm select{font-size:14px;padding:6px 8px}
.alt{max-height:420px;overflow:auto;border:1px solid var(--line);border-radius:8px}
.barras{display:flex;align-items:flex-end;gap:3px;height:150px;padding:6px 0;border-bottom:1px solid var(--line)}.barras div{flex:1;background:var(--c2);border-radius:3px 3px 0 0;position:relative;min-height:1px}.barras div:hover{background:var(--pri)}
.barras div[data-t]:hover::after{content:attr(data-t);position:absolute;bottom:100%;left:50%;transform:translateX(-50%);background:#0d2333;color:#fff;font-size:11.5px;padding:3px 7px;border-radius:5px;white-space:nowrap;margin-bottom:4px;z-index:3}
.eixo{display:flex;justify-content:space-between;font-size:11px;color:var(--mut);margin-top:4px}
.cen{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.cen .card h2{margin-bottom:8px}.cen dl{display:grid;grid-template-columns:auto auto;gap:6px 10px;font-size:14px;margin:0}.cen dt{color:var(--mut)}.cen dd{margin:0;text-align:right;font-weight:700}
.cen .card.prov{border:2px solid var(--pri)}
@media(max-width:1000px){.kp{grid-template-columns:repeat(2,minmax(0,1fr))!important}.g2,.cen,.ct{grid-template-columns:minmax(0,1fr)!important}.topo nav{display:none}.cab{flex-wrap:wrap}.tl{flex-wrap:wrap}.tl div{flex:1 1 40%}.card.sem-pad{overflow-x:auto}.frm{grid-template-columns:minmax(0,1fr)}}
.box{border:1px solid var(--line);background:var(--soft);border-radius:10px;padding:10px 12px;margin:10px 0}
#mod{display:none;position:fixed;inset:0;background:rgb(13 35 51/.45);z-index:50;align-items:flex-start;justify-content:center;padding:6vh 16px;overflow:auto}#mod.on{display:flex}
.mod-c{background:var(--card);border-radius:14px;padding:20px 22px;max-width:720px;width:100%;box-shadow:0 10px 40px rgb(0 0 0/.25)}.mod-c dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px}.mod-c dd{margin:0;text-align:right;font-weight:700}
.barras div{cursor:pointer}.barras div.pas{background:#0a7d52}
table.med input{font-size:13px;padding:4px 6px;width:100%}table.med input.num{width:120px;text-align:right}table.med input.pct{width:64px;text-align:right}
table.t td input[type=month],table.t td input[type=number]{font-size:13px;padding:4px 6px}
.selo{font-size:11px;color:var(--amber);font-weight:700;background:var(--amber-2);padding:2px 8px;border-radius:6px;margin-left:8px;vertical-align:middle}
.box table.t{width:100%;table-layout:fixed}.box table.t td{padding:6px 4px}.box table.t td input{width:100%;box-sizing:border-box}.box table.t td:last-child{width:84px}.box table.t td:first-child{width:170px}
.passos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:4px 0 12px}.passos button{display:flex;gap:8px;align-items:center;border:1px solid var(--line);background:var(--card);border-radius:10px;padding:9px 12px;font-size:13.5px;font-weight:600;color:var(--mut);cursor:pointer;text-align:left}.passos button b{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--soft);color:var(--mut);flex:none}.passos button.on{border-color:var(--pri);color:var(--pri);background:var(--pri-2)}.passos button.on b{background:var(--pri);color:#fff}
table.cfg input{font-size:13px;padding:4px 6px;width:100%}table.cfg input.num{width:130px;text-align:right}table.cfg td.acoes{white-space:nowrap;text-align:right}table.cfg td.acoes .mini{margin-left:4px}table.cfg tr.l1 td,table.cfg tr.l2 td{cursor:default}table.cfg tr.l1 td:first-child,table.cfg tr.l2 td:first-child{cursor:pointer}table.cfg tr.l2 td:first-child{padding-left:20px}
.cks{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px;font-size:14px}.cks .ok{color:#0a7d52;font-weight:600}.cks .bad{color:#b42323;font-weight:700}
@media(max-width:1000px){.passos{grid-template-columns:repeat(2,minmax(0,1fr))}}
.cmes{display:flex;gap:4px}.cmes select{flex:1 1 auto;min-width:0;font-size:14px;padding:6px 6px}
.pills{display:flex;gap:4px;flex-wrap:wrap}.pills button{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:6px 12px;font-size:13px;font-weight:600;color:var(--mut);cursor:pointer}.pills button.on{background:var(--pri);border-color:var(--pri);color:#fff}
.barra-ob{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.barra-ob input[type=search]{padding:7px 10px;font-size:14px}.lin{display:inline-flex;gap:6px;align-items:center;font-size:13px;color:var(--mut)}.lin select{font-size:14px;padding:5px 6px}
table.ob td,table.rae td{vertical-align:middle}table.ob tr.l1 td,table.rae tr.l1 td{background:var(--soft);font-weight:800;cursor:pointer}table.ob tr.l2 td,table.rae tr.l2 td{font-weight:700;cursor:pointer}table.ob tr.l2 td:first-child{padding-left:26px}table.ob tr.it td:first-child{padding-left:46px;font-size:13.5px}table.rae tr.l2 td:nth-child(2){padding-left:22px}
table.ob tr.tot td,table.rae tr.tot td{font-weight:800;border-top:2px solid var(--line)}table.ob select{font-size:13px;padding:4px 6px}table.ob input.pct,.alt input.pct{width:70px;text-align:right;font-size:13px;padding:4px 6px}
.seta{display:inline-block;width:14px;color:var(--mut)}.mut{color:var(--mut)}
.evs{display:flex;flex-wrap:wrap;gap:3px;max-width:330px}.evb{width:24px;height:22px;border:1px solid #c9d2dc;border-radius:5px;background:#fff;font-size:10.5px;font-weight:700;padding:0;cursor:pointer;color:#fff}.evb:hover:not(:disabled){border-color:var(--pri)}.evb.now{background:var(--pri);border-color:var(--pri)}.evb.old{background:#0a7d52;border-color:#0a7d52;cursor:default}.evb.fut{background:#e3e8ee;color:#6b7a8c;cursor:default}
.legc span{display:inline-flex;align-items:center;gap:5px;margin-right:12px;font-size:12px;color:var(--mut)}.legc span i{width:12px;height:3px;display:inline-block}
.dl2{display:grid;grid-template-columns:auto auto;gap:6px 12px;font-size:14px;margin:8px 0 12px}.dl2 dt{color:var(--mut)}.dl2 dd{margin:0;text-align:right;font-weight:700}
tr.sel td{background:var(--pri-2)}
'''
html=f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Controle gerencial — prévia</title><style>{css}{extra}{more}</style></head><body>
<header class="topo"><div class="wrap"><span class="marca">Viabilidade</span><nav><a id="nCart" class="on" onclick="ver('cart')">Carteira</a><a id="nProj" onclick="abrir()">Projetos</a><a id="nCont" onclick="ver('cont')">Contratos</a><a id="nInv" onclick="ver('inv')">Investidores</a><a id="nRel" onclick="ver('rel')">Relatórios</a></nav><span class="dir">Prévia do controle gerencial</span></div></header>
<main class="wrap">
<div class="ilus">Prévia de navegação. Do Gallery vêm da sua modelagem: espelho, status, preços, parcelas de cada unidade vendida, recebido e gasto mês a mês até nov/26. Lucro, orçado, contratos, medições, cenários, investidores e os outros projetos são fictícios. Nada aqui é salvo: ao recarregar a página tudo volta ao início.</div>
<section id="vCart" class="view on">{cart_main}</section>
<section id="vProj" class="view">
<div class="cab"><div><small><a onclick="ver('cart')" style="cursor:pointer;text-decoration:underline">← Carteira</a> · Em obra · funding: Fundo / investidor</small><h1>Gallery</h1></div><div style="display:flex;gap:8px"><button onclick="irAba('realizado')">Importar Sienge</button><button onclick="novaVenda()">Nova venda</button><button class="pri">Gerar relatório</button></div></div>
<nav class="abas" id="abas"></nav>
<div class="aba on" id="a-resumo">{resumo}</div>
<div class="aba" id="a-espelho"><div class="g2"><div class="card"><div class="card-cab"><h2>Espelho de vendas</h2><span class="nota">clique numa unidade</span></div><div class="esp" id="esp2"></div><div class="leg" id="leg2"></div></div><div class="card det" id="det"><h2>Selecione uma unidade</h2><p class="nota">Clique numa unidade do espelho para ver a venda e as parcelas, ou numa disponível para registrar uma venda.</p></div></div></div>
<div class="aba" id="a-receb"></div>
<div class="aba" id="a-fin"></div>
<div class="aba" id="a-obra"></div>
<div class="aba" id="a-realizado"></div>
<div class="aba" id="a-orcado"></div>
<div class="aba" id="a-cen"></div>
</section><section id="vCont" class="view"></section><section id="vInv" class="view"></section><section id="vRel" class="view"></section></main><div id="mod" onclick="if(event.target==this)fecha()"></div>
<script>
const D=__DADOS__;
__JS__
</script></body></html>'''
html=html.replace('__DADOS__',json.dumps({'u':d['u2'],'mens':d['mens'],'pls':json.load(open(B+'/dados/pls-oak.json'))},ensure_ascii=False)).replace('__JS__',open(B+'/app.js').read())
open(B+'/controle-gerencial-previa.html','w').write(html)
print(len(html))
