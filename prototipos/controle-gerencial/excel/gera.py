import json,math
import os
B=os.path.dirname(os.path.abspath(__file__))
D=os.path.join(B,'..','dados')
d=json.load(open(D+'/gallery.json'));U=d['u2'];M=d['mens']
pls=json.load(open(D+'/pls-oak.json'))
MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez']
ml=lambda s:MES[int(s[5:7])-1]+'/'+s[2:4]
def sm(s,n):
    y,m=map(int,s.split('-'));m+=n
    while m>12:m-=12;y+=1
    while m<1:m+=12;y-=1
    return f'{y}-{m:02d}'
def f(x,d=0):
    if x is None or x=='':return ''
    s=f'{abs(x):,.{d}f}'.replace(',','X').replace('.',',').replace('X','.')
    return ('(' + s + ')') if x<0 else s
def p(x,d=1): return f(x*100,d)+'%'
CORTE='2026-11'
TABS=['Premissas','Vendidos','Recebimentos','Ajustes','Estoque','Realizado','Orçado','Medição PLS','Financiamento','Painel','Dashboard','Cenários','Conferências']
css='''*{box-sizing:border-box}body{margin:0;font-family:"Segoe UI",Calibri,Arial,sans-serif;background:#e9e9e9;color:#111}
.win{width:1500px;background:#fff;border:1px solid #bbb}
.tb{background:#107c41;color:#fff;padding:7px 14px;font-size:13px;display:flex;justify-content:space-between}.tb b{font-weight:600}
.fx{display:flex;border-bottom:1px solid #d4d4d4;font-size:12px;background:#fff}.fx .nm{width:90px;border-right:1px solid #d4d4d4;padding:4px 8px}.fx .f{padding:4px 10px;color:#333;font-family:Consolas,monospace}
.grid{overflow:hidden}table{border-collapse:collapse;font-size:12px;table-layout:fixed}
td{border:1px solid #e1e1e1;padding:2px 5px;height:21px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
td.rn{background:#f3f3f3;color:#666;text-align:center;width:34px;border-color:#d4d4d4;font-size:11px}
tr.cl td{background:#f3f3f3;color:#666;text-align:center;font-size:11px;border-color:#d4d4d4}
.n{text-align:right}.h{background:#1f3a4d;color:#fff;font-weight:700}.hc{background:#1f3a4d;color:#fff;font-weight:700;text-align:center}
.sub{background:#dde7ee;font-weight:700}.t{font-size:15px;font-weight:700;border-color:transparent}.ti{border-color:transparent;color:#555}
.in{color:#0b3fbf;background:#fff8dc}.re{background:#eef0f2}.tot{font-weight:700;border-top:2px solid #333}.neg{color:#c00000}.ok{color:#0a7d3e;font-weight:700}.bad{color:#c00000;font-weight:700}
.k{background:#f4f8fb;border:1px solid #c9d6e0}.kb{font-size:16px;font-weight:700}.lk{color:#666;font-size:11px}
.blank{border-color:transparent}.corte{border-left:3px solid #c00000!important}
.tabs{display:flex;background:#f3f3f3;border-top:1px solid #d4d4d4;font-size:12px;padding:0 6px}.tabs span{padding:5px 12px;border-right:1px solid #d4d4d4;color:#444}.tabs span.on{background:#fff;color:#107c41;font-weight:700;border-bottom:3px solid #107c41}
.leg{font-size:11.5px;color:#444;padding:6px 12px;border-top:1px solid #e1e1e1;background:#fafafa}.leg i{display:inline-block;width:12px;height:12px;vertical-align:-2px;margin:0 4px 0 12px;border:1px solid #ccc}
'''
LET='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
def colname(i): return LET[i] if i<26 else LET[i//26-1]+LET[i%26]
def page(tab,widths,rows,fx,nome='A1'):
    cols=''.join(f'<col style="width:{w}px">' for w in [34]+widths)
    h=[f'<tr class="cl"><td class="rn"></td>'+''.join(f'<td>{colname(i)}</td>' for i in range(len(widths)))+'</tr>']
    for r,row in enumerate(rows,1):
        cells=[]
        for c in row:
            if isinstance(c,dict):
                at=f' colspan="{c["cs"]}"' if c.get('cs') else ''
                cells.append(f'<td class="{c.get("c","")}"{at}>{c.get("v","")}</td>')
            else: cells.append(f'<td>{c}</td>')
        h.append(f'<tr><td class="rn">{r}</td>{"".join(cells)}</tr>')
    tabs=''.join(f'<span class="{"on" if t==tab else ""}">{t}</span>' for t in TABS)
    return f'''<!doctype html><meta charset="utf-8"><style>{css}</style><div class="win"><div class="tb"><b>GALLERY - CONTROLE GERENCIAL.xlsx</b><span>Excel · proposta (imagem)</span></div>
<div class="fx"><div class="nm">{nome}</div><div class="f">fx&nbsp;&nbsp;{fx}</div></div><div class="grid"><table>{cols}{''.join(h)}</table></div>
<div class="leg">Legenda:<i style="background:#fff8dc;border-color:#e0c96a"></i>azul = você digita<i style="background:#fff"></i>preto = fórmula<i style="background:#eef0f2"></i>cinza = realizado (até o mês de corte)<i style="background:#fff;border-left:3px solid #c00000"></i>linha vermelha = mês de corte</div><div class="tabs">{tabs}</div></div>'''
C=lambda v,c='',cs=None: {'v':v,'c':c,'cs':cs}
N=lambda x,c='',d=0: C(f(x,d),'n '+c+(' neg' if isinstance(x,(int,float)) and x<0 else ''))
E=lambda: C('','blank')

# ---------- números ----------
vend=[u for u in U if u['st'] in ('VENDIDA','SCP')]
disp=[u for u in U if u['st']=='DISPONÍVEL'];perm=[u for u in U if u['st']=='PERMUTA']
vgvT=sum(u['tab'] for u in U);vgvP=sum(u['tab'] for u in perm);vgvV=sum(u['venda'] for u in vend);est=sum(u['tab'] for u in disp)*0.85
rec=sum(m['rec'] for m in M)
arec=sum(v for u in vend for mm,v in u['pg'] if mm>CORTE)
G=['Terreno','Projetos','Legalização','Obra','Comercial','Outras']
real={g:sum(m[g] for m in M) for g in G}
orc={'Terreno':real['Terreno']*1.0+1.2e6,'Projetos':2.1e6,'Legalização':0.9e6,'Obra':39.1e6,'Comercial':4.3e6,'Outras':3.0e6}
tend={g:orc[g]*(1.0 if g in('Terreno','Legalização') else 1.03 if g=='Obra' else 0.98) for g in G}
imp=0.04*(vgvV+est);jur=10.0e6
custoO=sum(orc.values())+imp+9.0e6;custoT=sum(tend.values())+imp+jur
receita=vgvV+est
print('vgvT',vgvT,'perm',vgvP,'vend',vgvV,'est',est,'rec',rec,'arec',arec,'real',real)
# ---------- 1 Dashboard ----------
W=[230,120,120,120,30,230,120,120,120]
rows=[[C('GALLERY · Resumo gerencial para o fundo','t',4),E(),C('Mês de corte: nov/26 · valores em R$','ti',4)],
 [E()]*9,
 [C('Produto e vendas','h',4),E(),C('Resultado','h',4)],
 [C('','sub'),C('Unid.','sub n'),C('R$','sub n'),C('% VGV','sub n'),E(),C('','sub'),C('Orçado','sub n'),C('Tendência','sub n'),C('Desvio','sub n')],
 [C('VGV total (tabela)'),N(len(U)),N(vgvT),C('100,0%','n'),E(),C('Receita de vendas'),N(receita*1.02),N(receita),N(receita-receita*1.02)],
 [C('(–) Permutas'),N(len(perm)),N(-vgvP),C(p(-vgvP/vgvT),'n neg'),E(),C('(–) Custos e despesas'),N(-custoO),N(-custoT),N(custoO-custoT)],
 [C('Vendido (vendas + SCP)'),N(len(vend)),N(vgvV),C(p(vgvV/vgvT),'n'),E(),C('Lucro','tot'),N(receita*1.02-custoO,'tot'),N(receita-custoT,'tot'),N((receita-custoT)-(receita*1.02-custoO),'tot')],
 [C('Estoque (preço de venda)'),N(len(disp)),N(est),C(p(est/vgvT),'n'),E(),C('Margem'),C(p((receita*1.02-custoO)/(receita*1.02)),'n'),C(p((receita-custoT)/receita),'n'),E()],
 [C('Recebido até o corte'),E(),N(rec),E(),E(),C('TIR (a.a.)'),C('24,1%','n'),C('21,7%','n'),E()],
 [C('A receber das vendas'),E(),N(arec),E(),E(),C('Exposição máxima'),N(-18.2e6),N(-19.6e6),N(-1.4e6)],
 [E()]*9,
 [C('Custos por grupo','h',4),E(),C('Financiamento · Fundo Alfa','h',4)],
 [C('','sub'),C('Orçado','sub n'),C('Realizado','sub n'),C('Tendência','sub n'),E(),C('','sub'),C('','sub'),C('R$','sub n'),C('','sub')],
]
fin=[('Limite contratado',16e6),('Recebido (tranches 1 e 2)',8e6),('Saldo devedor hoje',8e6),('Juros pagos até hoje',365029),('Juros totais projetados',jur)]
for i,g in enumerate(G+['Impostos (RET 4%)','Juros do financiamento']):
    o=orc.get(g, imp if 'Imp' in g else 9.0e6); r=real.get(g,0.3647e6 if 'Imp' in g else 365029); t=tend.get(g, imp if 'Imp' in g else jur)
    row=[C(g),N(o),N(r,'re'),N(t),E()]
    if i<len(fin): row+= [C(fin[i][0]),E(),N(fin[i][1]),E()]
    elif i==len(fin): row+=[C('Quitação prevista'),E(),C('abr/31','n in'),E()]
    elif i==len(fin)+1: row+=[C('Cobertura (a receber + estoque) ÷ saldo','tot'),E(),C(f((arec+est)/8e6,1)+'x','n ok'),E()]
    else: row+=[C('Unidades em garantia'),E(),C('18','n'),E()]
    rows.append(row)
rows.append([C('Total','tot'),N(sum(orc.values())+imp+9e6,'tot'),N(sum(real.values())+365029+0.3647e6,'tot re'),N(custoT,'tot'),E(),C('Físico da obra: 4,9% · financeiro: 5,2%','ti',4)])
rows.append([E()]*9)
rows.append([C('Alertas da aba Conferências','h',9)])
for a in ['✔ Estoque, financiamento, juros e impostos estão dentro do fluxo (Painel)','✔ Soma de unidades por status confere com o espelho (72)','⚠ Unidade 203: preço de venda abaixo de 85% da tabela — confirmar desconto']:
    rows.append([C(a,'ok' if a[0]=='✔' else 'bad',9)])
open(B+'/gerado/1.html','w').write(page('Dashboard',W,rows,"=Painel!D58  (lucro na tendência)",'H7'))
# ---------- 2 Painel ----------
meses=[sm('2026-07',i) for i in range(8)]
mm={m['m']:m for m in M}
W2=[250,110,110,110,110]+[92]*8
hdr=[C('Fluxo de caixa mensal (R$)','h'),C('Orçado','hc'),C('Realizado','hc'),C('A realizar','hc'),C('Tendência','hc')]+[C(ml(m),'hc'+(' corte' if m=='2026-12' else '')) for m in meses]
rows=[[C('GALLERY · Painel (realizado até o corte, tendência depois)','t',8)]+[E()]*5,[E()]*13,hdr]
def linha(nome,real_m,proj,orcv,cls='',tv=None):
    vals=[]
    for m in meses:
        if m<=CORTE: v=real_m(m)
        else: v=proj(m)
        vals.append(v)
    rv=sum(real_m(x['m']) for x in M); ar=(tv if tv is not None else orcv)-rv if orcv else sum(proj(sm('2026-12',i)) for i in range(40))
    t=rv+ar
    return [C(nome,cls),N(orcv,cls),N(rv,'re '+cls),N(ar,cls),N(t,cls)]+[N(v,('re ' if m<=CORTE else '')+cls+(' corte' if m=='2026-12' else '')) for m,v in zip(meses,vals)]
rows.append([C('ENTRADAS','sub')]+[C('','sub')]*12)
rows.append(linha('Recebimento das unidades vendidas',lambda m:mm.get(m,{}).get('rec',0),lambda m:sum(v for u in vend for x,v in u['pg'] if x==m),vgvV))
rows.append(linha('Vendas do estoque (projeção)',lambda m:0,lambda m:est/36*(0.3 if m<'2027-03' else 1),est))
rows.append(linha('Financiamento – tranches (Fundo)',lambda m:4e6 if m in('2026-06','2026-09') else 0,lambda m:4e6 if m=='2027-01' else 0,16e6))
rows.append([C('SAÍDAS','sub')]+[C('','sub')]*12)
proj={'Terreno':0,'Projetos':45000,'Legalização':20000,'Obra':1.05e6,'Comercial':110000,'Outras':60000}
for g in G:
    rows.append(linha(g,lambda m,g=g:-mm.get(m,{}).get(g,0),lambda m,g=g:-proj[g]*(1.25 if g=='Obra' and m>'2027-01' else 1),-orc[g],'',-tend[g]))
rows.append(linha('Impostos (RET 4% s/ recebimentos)',lambda m:-0.04*mm.get(m,{}).get('rec',0),lambda m:-0.04*(sum(v for u in vend for x,v in u['pg'] if x==m)+est/36*(0.3 if m<'2027-03' else 1)),-imp))
rows.append(linha('Juros do financiamento',lambda m:-(52147 if '2026-06'<m<'2026-10' else 104294 if m>='2026-10' else 0),lambda m:-(104294 if m<'2027-02' else 156441),-9e6,'',-jur))
rows.append(linha('Amortização / quitação',lambda m:0,lambda m:0,-16e6))
# totals
def soma(ix):
    tt=[]
    for j in range(1,13):
        s=0
        for r in rows[ix:]:
            c=r[j]['v'] if isinstance(r[j],dict) else ''
            if c and r[0]['c']!='sub':
                neg=c.startswith('(');v=float(c.strip('()').replace('.','').replace(',','.'));s+=-v if neg else v
        tt.append(s)
    return tt
t=soma(3)
rows.append([C('Fluxo do mês','tot')]+[N(x,'tot'+(' re' if j==1 or (j>=4 and meses[j-4]<=CORTE) else '')+(' corte' if j>=4 and meses[j-4]=='2026-12' else '')) for j,x in enumerate(t[:12],0) if True][:12])
acc=-14.8e6;ac=[]
for x in t[4:12]: acc+=x;ac.append(acc)
rows.append([C('Caixa acumulado (exposição)','tot'),E(),E(),E(),E()]+[N(x,'tot'+(' re' if meses[i]<=CORTE else '')+(' corte' if meses[i]=='2026-12' else '')) for i,x in enumerate(ac)])
open(B+'/gerado/2.html','w').write(page('Painel',W2,rows,"=SE(J$3<=Premissas!$C$4; SOMASES(Realizado!$F:$F;Realizado!$C:$C;$A12;Realizado!$B:$B;J$3); Orçado!J12*(1+Premissas!$C$9))",'J12'))
# ---------- 3 Vendidos ----------
W3=[50,80,50,80,105,82,100,100,55,88,48,80,90,48,62,150,95,95]
hd=['Unid.','Tipo','m²','Status','Comprador','Data venda','Tabela','Preço venda','Desc.','Sinal','Nº mens.','Mensal','Chaves','INCC','% corrig.','Dação / permuta','Recebido','A receber']
rows=[[C('GALLERY · Vendidos (espelho) — uma linha por unidade','t',8)]+[E()]*10,[E()]*18,[C(x,'hc') for x in hd]]
sel=vend+perm[:5]+disp[:8]
k=0
for u in sel:
    st=u['st'].capitalize() if u['st']!='SCP' else 'SCP'
    rcb=sum(v for x,v in u['pg'] if x<=CORTE);ar=sum(v for x,v in u['pg'] if x>CORTE)
    pg=u['pg'];vend_=u['st'] in('VENDIDA','SCP')
    if vend_:
        k+=1
        sinal=(pg[0][1] if pg else u['venda']);nm=max(0,len(pg)-2);mens=pg[1][1] if len(pg)>2 else 0;ch=pg[-1][1] if len(pg)>1 else 0
        dac='Apto 302 Ed. Sol (dação)' if u['n']=='22' or k==3 else ''
        rows.append([C(u['n']),C(u['tip'][:12]),N(u['m2'],'',1),C(st),C(f'Cliente {k}' if u['st']=='VENDIDA' else 'Investidor SCP','in'),C(u['dt'] or '','in'),N(u['tab']),N(u['venda'],'in'),C(p(u['venda']/u['tab']-1),'n'),N(sinal,'in'),N(nm,'in'),N(mens,'in'),N(ch,'in'),C('Sim' if u['st']=='VENDIDA' else 'Não','in'),C('70%' if u['st']=='VENDIDA' else '—','n in'),C(dac,'in'),N(rcb,'re'),N(ar)])
    elif u['st']=='PERMUTA':
        rows.append([C(u['n']),C(u['tip'][:12]),N(u['m2'],'',1),C('Permuta'),C('Permutante: J. Terreno','in'),C(''),N(u['tab']),C('—','n'),C(''),C(''),C(''),C(''),C(''),C(''),C(''),C('Valor ref.: '+f(u['tab']*0.8),'in'),C(''),C('')])
    else:
        rows.append([C(u['n']),C(u['tip'][:12]),N(u['m2'],'',1),C('Disponível'),C(''),C(''),N(u['tab']),C(''),C(''),C(''),C(''),C(''),C(''),C(''),C(''),C(''),C(''),C('→ aba Estoque','ti')])
rows.append([C('Total','tot'),C('','tot'),C('','tot'),C(f'{len(U)} unid.','tot'),C('','tot'),C('','tot'),N(vgvT,'tot'),N(vgvV,'tot')]+[C('','tot')]*8+[N(sum(v for u in vend for x,v in u['pg'] if x<=CORTE),'tot re'),N(arec,'tot')])
open(B+'/gerado/3.html','w').write(page('Vendidos',W3,rows,"=SOMASES(Recebimentos!$E7:$CZ7; Recebimentos!$E$3:$CZ$3; \"<=\"&Premissas!$C$4)",'Q7'))
# ---------- 4 Financiamento ----------
W4=[200,110,110,30,90,90,110,110,110,110,110,150]
taxa=(1.043*1.12)**(1/12)-1
rows=[[C('GALLERY · Financiamento (um bloco por contrato)','t',6)]+[E()]*6,[E()]*12,
 [C('Contrato','h',3),E(),C('Movimento mensal','h',8)],
 [C('Credor'),C('Fundo Alfa','in',2),E(),C('Mês','sub'),C('Tipo','sub'),C('Saldo inicial','sub n'),C('Entrada','sub n'),C('Juros','sub n'),C('Amortização','sub n'),C('Saldo final','sub n'),C('Obs.','sub')]]
info=[('Modalidade','Dívida c/ garantia'),('Limite (R$)',f(16e6)),('Indexador','IPCA'),('Spread (% a.a.)','12,00%'),('Taxa equivalente (% a.m.)',p(taxa,3)),('Juros','pagos mês a mês'),('Quitar saldo em','abr/2031'),('',''),('Tranches','')]
tr=[('jun/26',4e6,'recebida'),('set/26',4e6,'recebida'),('jan/27',4e6,'prevista'),('jun/27',4e6,'prevista')]
mv=[];sal=0
for i in range(14):
    m=sm('2026-06',i);ent={'2026-06':4e6,'2026-09':4e6,'2027-01':4e6,'2027-06':4e6}.get(m,0)
    j=sal*taxa;am=0;si=sal;sal=sal+ent-am
    mv.append((m,si,ent,j,am,sal))
L=max(len(info)+len(tr)+2,len(mv))
for i in range(L):
    row=[]
    if i<len(info):
        a,b=info[i]; row=[C(a,'sub' if a=='Tranches' else ''),C(b,('in ' if b and a not in('Taxa equivalente (% a.m.)',) else '')+('n' if a in('Limite (R$)','Spread (% a.a.)','Taxa equivalente (% a.m.)') else ''),2) if a!='Tranches' else C('Data / valor / situação','sub',2)]
    elif i-len(info)<len(tr):
        d0,v,s=tr[i-len(info)]; row=[C(d0,'in'),N(v,'in'),C(s,'ok' if s=='recebida' else 'ti')]
    else: row=[E(),E(),E()]
    row.append(E())
    if i<len(mv):
        m,si,ent,j,am,sf=mv[i]; r='re ' if m<=CORTE else ''
        row+=[C(ml(m),r),C('realizado' if m<=CORTE else 'projetado',r+'ti'),N(si,r),N(ent,r),N(-j,r),N(-am,r),N(sf,r),C('tranche' if ent else '',r+'ti')]
    else: row+=[E()]*8
    rows.append(row)
rows.append([E()]*12)
rows.append([C('Resumo','h',3),E(),C('Unidades em garantia (alienação)','h',8)])
rows.append([C('Juros totais projetados'),N(jur),E(),E(),C('Unidades: 31, 32, 34, 54, 61, 63, 64, 71, 73, 74, 81, 84, 91, 94, 104, 111, 113, 114','',8)])
rows.append([C('Saldo devedor hoje'),N(8e6),E(),E(),C('Cada repasse amortiza o valor de liberação da unidade; o saldo restante é quitado no mês escolhido.','ti',8)])
open(B+'/gerado/4.html','w').write(page('Financiamento',W4,rows,"=F6*((1+Premissas!$C$8)*(1+$C$7))^(1/12)-F6",'I6'))
# ---------- 5 Medição PLS ----------
sub=pls['e'][3]['s'][0]  # 4.1
W5=[50,300,100,50,60,90]+[30]*10+[70,100]
rows=[[C('GALLERY · Medição (formato PLS da Caixa) — exemplo com a PLS do Oak','t',10)]+[E()]*7,[C('Medição atual:','ti'),C('13','in n'),C('dez/26','ti')]+[E()]*15,
 [C('Item','hc'),C('Serviço','h'),C('Custo','hc'),C('Nº ev.','hc'),C('Tipo','hc'),C('R$/evento','hc')]+[C(str(i+1),'hc') for i in range(10)]+[C('Acum. %','hc'),C('Medido R$','hc')]]
for i,it in enumerate(sub['i'][:22]):
    d0,c,n,tp,ev=it;n=n or 0
    evs=(ev+[0]*10)[:10]
    done=sum(1 for x in ev if x);row=[C(f'4.1.{i+1}'),C(d0),N(c),N(n,'in'),C(tp,'in'),N(c/n if n else 0)]
    row+=[C(str(x) if x else '','n in' if j<n else 'n blank') if j<n else C('','n') for j,x in enumerate(evs)]
    row+=[C(p(done/n if n else 0,0),'n'),N(c*done/n if n else 0)]
    rows.append(row)
tc=sum(x[1] for x in sub['i']);md=sum(x[1]*sum(1 for e in x[4] if e)/(x[2] or 1) for x in sub['i'] if x[2])
rows.append([C('4.1','tot'),C('Total Alvenaria/fechamentos ('+str(len(sub['i']))+' serviços)','tot'),N(tc,'tot')]+[C('','tot')]*13+[C(p(md/tc,0),'n tot'),N(md,'tot')])
open(B+'/gerado/5.html','w').write(page('Medição PLS',W5,rows,"=CONT.SE(G4:AP4;\"<=\"&$B$2)/D4",'Q4'))
