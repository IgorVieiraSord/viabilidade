// Prévia do controle gerencial — tudo em memória, nada é salvo.
const HOJE = '2026-11';
const INCC_MES = 0.004; // INCC estimado 0,4% a.m. (só para a prévia)
const brl = (x, d = 0) => (x < 0 ? '−' : '') + 'R$ ' + Math.abs(x).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const mi = x => (x < 0 ? '−' : '') + 'R$ ' + (Math.abs(x) / 1e6).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' mi';
const pc = (x, d = 1) => (x * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const ml = s => MES[+s.slice(5, 7) - 1] + '/' + s.slice(2, 4);
const somaMes = (s, n) => { let [y, m] = s.split('-').map(Number); m += n; while (m > 12) { m -= 12; y++ } while (m < 1) { m += 12; y-- } return `${y}-${String(m).padStart(2, '0')}` };
const difMes = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1) };
const $ = id => document.getElementById(id);
const CL = { 'DISPONÍVEL': 'disp', 'VENDIDA': 'vend', 'SCP': 'scp', 'PERMUTA': 'perm' };
const NOME = { 'DISPONÍVEL': 'Disponível', 'VENDIDA': 'Vendida', 'SCP': 'SCP', 'PERMUTA': 'Permuta' };
const ABAS = [['resumo', 'Resumo'], ['espelho', 'Espelho e vendas'], ['receb', 'Recebimentos'], ['fin', 'Financiamentos'], ['obra', 'Obra e medições'], ['realizado', 'Realizado'], ['orcado', 'Orçado × tendência'], ['cen', 'Cenários']];

// ---------- dados: parcelas viram objetos ----------
D.u.forEach(u => {
  const pg = u.pg || [];
  const mx = Math.max(0, ...pg.map(p => p[1]));
  u.parc = pg.map(([m, v], i) => {
    let tipo = 'Mensal';
    if (i === 0 && pg.length > 1) tipo = 'Sinal / ato';
    else if (i === pg.length - 1 && pg.length > 2 && v === mx) tipo = 'Chaves';
    else if (pg.length > 3 && v > 5 * (pg[2]?.[1] || v)) tipo = 'Anual';
    else if (pg.length === 1) tipo = 'À vista';
    return { m, v, tipo, incc: true, base: u.dt ? u.dt.split('/').reverse().slice(0, 2).join('-') : m };
  });
  u.inccPct = 1;
});
const corrigido = (p, u) => p.antecipada ? p.v : (p.incc && p.m > HOJE ? p.v * (1 + (u.inccPct ?? 1) * (Math.pow(1 + INCC_MES, Math.max(0, difMes(HOJE, p.m))) - 1)) : p.v);
const parcelasTodas = () => D.u.flatMap(u => (u.parc || []).map((p, i) => ({ u, p, i })));

// ---------- navegação ----------
$('abas').innerHTML = ABAS.map(([k, t]) => `<a data-k="${k}" onclick="irAba('${k}')" class="${k == 'resumo' ? 'on' : ''}">${t}</a>`).join('');
function ver(v) {
  ['cart', 'proj', 'cont', 'inv', 'rel'].forEach(x => $('v' + x[0].toUpperCase() + x.slice(1)).classList.toggle('on', x == v));
  ['nCart', 'nProj', 'nCont', 'nInv', 'nRel'].forEach(n => $(n).classList.toggle('on', n.slice(1).toLowerCase() == v));
  scrollTo(0, 0);
}
function abrir() { ver('proj'); irAba('resumo') }
function irAba(k) { document.querySelectorAll('.aba').forEach(a => a.classList.toggle('on', a.id == 'a-' + k)); document.querySelectorAll('#abas a').forEach(a => a.classList.toggle('on', a.dataset.k == k)); ver('proj'); }
function modal(html) { $('mod').innerHTML = `<div class="mod-c">${html}<div style="text-align:right;margin-top:12px"><button onclick="fecha()">Fechar</button></div></div>`; $('mod').classList.add('on') }
function fecha() { $('mod').classList.remove('on') }

// ---------- espelho ----------
const andar = n => +n >= 200 ? 20 : Math.floor(+n / 10);
function montaEsp() {
  const by = {}; D.u.forEach(u => (by[andar(u.n)] ??= []).push(u));
  $('esp2').innerHTML = Object.keys(by).sort((a, b) => b - a).map(a => `<div class="and"><span>${a}º</span>${by[a].sort((x, y) => x.n - y.n).map(u => `<div class="u ${CL[u.st]}" data-n="${u.n}" onclick="unid('${u.n}')">${u.n}<small>R$ ${((u.venda || u.tab) / 1e6).toFixed(2).replace('.', ',')} mi</small></div>`).join('')}</div>`).join('');
  const c = {}; D.u.forEach(u => c[u.st] = (c[u.st] || 0) + 1);
  $('leg2').innerHTML = Object.keys(NOME).map(s => `<span><i class="u ${CL[s]}" style="padding:0;width:10px;height:10px;display:inline-block"></i>${NOME[s]} ${c[s] || 0}</span>`).join('');
}
function irUnid(el) { irAba('espelho'); unid(el.firstChild.textContent.trim()) }
function unid(n) {
  const u = D.u.find(x => x.n == n);
  document.querySelectorAll('#esp2 .u').forEach(e => e.classList.toggle('sel', e.dataset.n == n));
  if (u.st == 'DISPONÍVEL') return formVenda(u);
  $('det').innerHTML = detalheUnid(u, true);
}
function detalheUnid(u, acoes) {
  const ps = u.parc || [];
  const pago = ps.filter(p => p.m <= HOJE).reduce((a, p) => a + p.v, 0);
  const falta = ps.filter(p => p.m > HOJE).reduce((a, p) => a + corrigido(p, u), 0);
  const perdas = ps.filter(p => p.antecipada).reduce((a, p) => a + (p.original - p.v), 0);
  const tot = ps.reduce((a, p) => a + p.v, 0) || 1;
  const comInc = ps.filter(p => p.incc && !p.antecipada).reduce((a, p) => a + p.v, 0) / tot * (u.inccPct ?? 1);
  return `<h2>Unidade ${u.n} · <span class="st ${u.st == 'PERMUTA' ? 'av' : 'pg'}">${NOME[u.st]}</span></h2>
  <dl><dt>Tipologia</dt><dd>${u.tip} · ${(u.m2 || 0).toLocaleString('pt-BR')} m²</dd><dt>Preço de tabela</dt><dd>${brl(u.tab)}</dd>
  ${u.venda ? `<dt>Valor da venda</dt><dd>${brl(u.venda)}</dd><dt>Desconto s/ tabela</dt><dd>${pc(u.venda / u.tab - 1)}</dd>` : ''}
  ${u.dt ? `<dt>Data da venda</dt><dd>${u.dt}</dd>` : ''}
  ${ps.length ? `<dt>Correção</dt><dd>INCC em ${pc(comInc, 0)} do fluxo</dd>` : ''}
  <dt>Recebido</dt><dd class="pos">${brl(pago)}</dd><dt>A receber (corrigido)</dt><dd>${brl(falta)}</dd>
  ${perdas ? `<dt>Descontos de antecipação</dt><dd class="neg">${brl(-perdas)}</dd>` : ''}</dl>
  ${ps.length ? `<h3>Parcelas (${ps.length}) ${acoes ? '<span class="nota" style="font-weight:400">· desmarque INCC ou antecipe uma parcela a vencer</span>' : ''}</h3>
  <div class="alt"><table class="t"><thead><tr><th>Mês</th><th>Tipo</th><th class="n">Valor</th><th class="n">Corrigido</th><th>INCC</th><th>Situação</th></tr></thead><tbody>
  ${ps.map((p, i) => `<tr><td>${ml(p.m)}</td><td>${p.tipo}${p.dacao ? `<br><small class="nota">dação: ${p.dacao}</small>` : ''}</td><td class="n">${brl(p.v)}${p.antecipada ? `<br><small class="neg">era ${brl(p.original)}</small>` : ''}</td><td class="n">${p.m > HOJE && !p.antecipada ? brl(corrigido(p, u)) : ''}</td>
   <td>${p.m > HOJE && !p.antecipada && acoes ? `<input type="checkbox" ${p.incc ? 'checked' : ''} onchange="setIncc('${u.n}',${i},this.checked)">` : (p.incc && !p.antecipada ? '✓' : '—')}</td>
   <td>${p.antecipada ? '<span class="st at">antecipada</span>' : p.m <= HOJE ? '<span class="st pg">recebida</span>' : (acoes ? `<button class="mini" onclick="antecipar('${u.n}',${i})">Antecipar</button>` : '<span class="st av">a vencer</span>')}</td></tr>`).join('')}
  </tbody></table></div>` : `<p class="nota">${u.st == 'PERMUTA' ? 'Unidade dada em permuta: não gera recebimento.' : 'Sem parcelas lançadas.'}</p>`}`;
}
function setIncc(n, i, v) { const u = D.u.find(x => x.n == n); u.parc[i].incc = v; unid(n); montaReceb() }
function antecipar(n, i) {
  const u = D.u.find(x => x.n == n), p = u.parc[i], vc = corrigido(p, u);
  const quando = somaMes(HOJE, 1), meses = difMes(quando, p.m), vp = vc / Math.pow(1.01, Math.max(0, meses));
  modal(`<h2>Antecipar parcela · unidade ${u.n}</h2><p class="nota">${p.tipo} de ${ml(p.m)} · valor corrigido estimado ${brl(vc)}. Use quando vender o bem recebido em dação, ou quando o cliente quitar antes. Informe o que você vai receber de fato.</p>
  <div class="frm"><label>Recebo em${campoMes(quando,'anCalc()','anQ')}</label><label>Taxa de desconto (% a.m.)<input type="number" id="anT" value="1" step="0.1" oninput="anCalc()"></label>
  <label>Valor que vou receber (R$)<input type="number" id="anV" value="${Math.round(vp)}" oninput="anCalc(true)"></label><label>Bem dado em pagamento (opcional)<input id="anB" placeholder="ex.: apto 302 Ed. X, terreno, carro" value="${p.dacao || ''}"></label></div>
  <dl class="det"><dt>Desconto / perda</dt><dd class="neg" id="anP"></dd></dl>
  <button class="pri" onclick="anOk('${u.n}',${i})">Aplicar antecipação</button>`);
  window._an = { vc, pm: p.m }; anCalc();
}
function anCalc(manual) {
  const q = $('anQ').value, t = +$('anT').value / 100;
  if (!manual) $('anV').value = Math.round(_an.vc / Math.pow(1 + t, Math.max(0, difMes(q, _an.pm))));
  $('anP').textContent = brl(-(_an.vc - +$('anV').value)) + ' (' + pc(1 - +$('anV').value / _an.vc) + ')';
}
function anOk(n, i) {
  const u = D.u.find(x => x.n == n), p = u.parc[i];
  p.original = corrigido(p, u); p.v = +$('anV').value; p.m = $('anQ').value; p.antecipada = true; p.dacao = $('anB').value || p.dacao;
  u.parc.sort((a, b) => a.m < b.m ? -1 : 1);
  fecha(); unid(n); montaReceb();
}
function novaVenda() { irAba('espelho'); unid(D.u.find(x => x.st == 'DISPONÍVEL').n) }

// ---------- nova venda ----------
let fv = {};
function formVenda(u) { fv = { u, preco: Math.round(u.tab * 0.85), data: '2026-12', sinal: 10, mens: 36, pctm: 20, chaves: '2029-12', incc: true, inccPct: 100, dacao: false, bem: '', off: {} }; desenhaForm() }
function parcelasForm() {
  const f = fv, sinal = f.preco * f.sinal / 100, mensT = f.preco * f.pctm / 100, chav = f.preco - sinal - mensT;
  const ps = [{ m: f.data, v: sinal, tipo: 'Sinal / ato' }];
  for (let i = 0; i < f.mens; i++) ps.push({ m: somaMes(f.data, i + 1), v: mensT / f.mens, tipo: 'Mensal ' + (i + 1) });
  ps.push({ m: f.chaves, v: chav, tipo: f.dacao ? 'Chaves (dação)' : 'Chaves / repasse', dacao: f.dacao ? (f.bem || 'bem a definir') : null });
  ps.forEach((p, i) => p.incc = f.incc && !f.off[i] && !(f.dacao && i == ps.length - 1 && f.off[i] !== false));
  return ps;
}
function desenhaForm() {
  const f = fv, u = f.u, ps = parcelasForm(), tot = f.preco || 1;
  const comInc = ps.filter(p => p.incc).reduce((a, p) => a + p.v, 0) / tot * f.inccPct / 100;
  const corr = p => p.incc ? p.v * (1 + f.inccPct / 100 * (Math.pow(1 + INCC_MES, Math.max(0, difMes(f.data, p.m))) - 1)) : p.v;
  const totCorr = ps.reduce((a, p) => a + corr(p), 0);
  $('det').innerHTML = `<h2>Registrar venda · unidade ${u.n}</h2><p class="nota">Tabela ${brl(u.tab)} · ${u.tip} · ${u.m2} m². As parcelas são geradas ao mudar a condição.</p>
  <div class="frm"><label>Comprador<input placeholder="Nome do cliente"></label><label>Imobiliária / canal<select><option>Venda direta</option><option>Imobiliária parceira</option><option>Corretor autônomo</option></select></label>
  <label>Preço de venda (R$)<input type="number" value="${f.preco}" onchange="fv.preco=+this.value;desenhaForm()"></label><label>Mês da venda${campoMes(f.data,'fv.data=v;desenhaForm()')}</label>
  <label>Sinal (%)<input type="number" value="${f.sinal}" onchange="fv.sinal=+this.value;desenhaForm()"></label><label>Mensais (% do preço)<input type="number" value="${f.pctm}" onchange="fv.pctm=+this.value;desenhaForm()"></label>
  <label>Nº de mensais<input type="number" value="${f.mens}" onchange="fv.mens=Math.max(0,+this.value);desenhaForm()"></label><label>Chaves / repasse em${campoMes(f.chaves,'fv.chaves=v;desenhaForm()')}</label></div>
  <div class="box"><b>Correção INCC</b>
   <div class="frm"><label>Tem correção pelo INCC?<select onchange="fv.incc=this.value=='s';desenhaForm()"><option value="s" ${f.incc ? 'selected' : ''}>Sim, até as chaves (IPCA depois)</option><option value="n" ${f.incc ? '' : 'selected'}>Não, fluxo fixo</option></select></label>
   <label>% do fluxo corrigido<input type="number" value="${f.inccPct}" ${f.incc ? '' : 'disabled'} onchange="fv.inccPct=Math.min(100,Math.max(0,+this.value));desenhaForm()"></label></div>
   <p class="nota" style="margin:0">Resultado: <b>${pc(comInc, 0)} do fluxo com INCC</b>. Desmarque INCC numa parcela específica na tabela abaixo.</p></div>
  <div class="box"><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" ${f.dacao ? 'checked' : ''} onchange="fv.dacao=this.checked;desenhaForm()"> Parcela chaves paga com bem (dação / permuta)</label>
   ${f.dacao ? `<div class="frm"><label>Bem recebido<input value="${f.bem}" placeholder="ex.: apto 302 Ed. X, casa, terreno, carro" onchange="fv.bem=this.value;desenhaForm()"></label><label>Situação<select><option>Fica no nome do cliente até eu vender</option><option>Transferido para a empresa</option></select></label></div><p class="nota" style="margin:0">Fica como parcela chaves, sem INCC. Quando você vender o bem, use “Antecipar” na unidade para lançar o valor real recebido e registrar o desconto ou a perda.</p>` : ''}</div>
  <dl><dt>Desconto s/ tabela</dt><dd>${pc(f.preco / u.tab - 1)}</dd><dt>Saldo nas chaves</dt><dd>${brl(ps[ps.length - 1].v)} (${pc(ps[ps.length - 1].v / tot, 0)})</dd><dt>Total corrigido estimado</dt><dd>${brl(totCorr)}</dd></dl>
  <div class="alt" style="max-height:260px"><table class="t"><thead><tr><th>Parcela</th><th>Mês</th><th class="n">Valor</th><th class="n">Corrigido est.</th><th>INCC</th></tr></thead><tbody>
  ${ps.map((p, i) => `<tr><td>${p.tipo}${p.dacao ? `<br><small class="nota">${p.dacao}</small>` : ''}</td><td>${ml(p.m)}</td><td class="n">${brl(p.v)}</td><td class="n">${brl(corr(p))}</td><td><input type="checkbox" ${p.incc ? 'checked' : ''} ${f.incc ? '' : 'disabled'} onchange="fv.off[${i}]=!this.checked;desenhaForm()"></td></tr>`).join('')}</tbody></table></div>
  <button class="pri" style="margin-top:10px" onclick="salvaVenda()">Salvar venda</button>`;
}
function salvaVenda() {
  const f = fv, u = f.u; u.st = 'VENDIDA'; u.venda = f.preco; u.dt = '01/' + f.data.slice(5) + '/' + f.data.slice(0, 4); u.inccPct = f.inccPct / 100;
  u.parc = parcelasForm().map(p => ({ ...p, tipo: p.tipo.replace(/ \d+$/, '') }));
  montaEsp(); unid(u.n); montaReceb();
}

// ---------- recebimentos ----------
function montaReceb() {
  const fut = {}, pas = {}; let rec = 0, ar = 0;
  parcelasTodas().forEach(({ u, p }) => { const v = corrigido(p, u); if (p.m <= HOJE) { rec += p.v; pas[p.m] = (pas[p.m] || 0) + p.v } else { ar += v; fut[p.m] = (fut[p.m] || 0) + v } });
  const ms = [...new Set([...Object.keys(pas), ...Object.keys(fut)])].sort(), mx = Math.max(...ms.map(m => (fut[m] || 0) + (pas[m] || 0)));
  const prox3 = Object.keys(fut).sort().slice(0, 3).reduce((a, m) => a + fut[m], 0);
  const vend = D.u.filter(u => u.parc && u.parc.length);
  $('a-receb').innerHTML = `<div class="kp" style="grid-template-columns:repeat(4,1fr)"><div><span>Recebido das unidades</span><b class="pos">${mi(rec)}</b><small>até nov/26</small></div><div><span>A receber (corrigido)</span><b>${mi(ar)}</b><small>${vend.length} unidades com parcelas</small></div><div><span>Próximos 3 meses</span><b>${brl(prox3)}</b><small>dez/26 a fev/27</small></div><div><span>Em atraso</span><b>R$ 0</b><small>baixa de parcelas no sistema</small></div></div>
  <div class="card"><div class="card-cab"><h2>Recebimentos mês a mês</h2><span class="nota">clique numa barra para ver de quais parcelas vem o valor</span></div>
  <div class="barras">${ms.map(m => `<div class="${m <= HOJE ? 'pas' : ''}" style="height:${Math.max(1, ((fut[m] || 0) + (pas[m] || 0)) / mx * 100)}%" data-t="${ml(m)}: ${brl((fut[m] || 0) + (pas[m] || 0))}" onclick="compMes('${m}')"></div>`).join('')}</div>
  <div class="eixo"><span>${ml(ms[0])}</span><span>${ml(ms[Math.floor(ms.length / 2)])}</span><span>${ml(ms[ms.length - 1])}</span></div>
  <div class="leg"><span><i style="background:#0a7d52"></i>Recebido</span><span><i style="background:#2f8fb5"></i>A receber (corrigido)</span></div></div>
  <div class="card sem-pad"><div class="card-cab" style="padding:14px 18px 6px"><h2>Por unidade</h2><span class="nota">clique numa unidade para abrir o fluxo mês a mês</span></div><table class="t"><thead><tr><th>Unidade</th><th>Status</th><th class="n">Venda</th><th class="n">Recebido</th><th class="n">A receber</th><th>Próxima parcela</th></tr></thead><tbody>
  ${vend.map(u => { const r = u.parc.filter(p => p.m <= HOJE).reduce((a, p) => a + p.v, 0), f = u.parc.filter(p => p.m > HOJE), a = f.reduce((x, p) => x + corrigido(p, u), 0); return `<tr class="clic" onclick="fluxoUnid('${u.n}')"><td><b>${u.n}</b> <span class="abrir">ver fluxo →</span></td><td>${NOME[u.st]}</td><td class="n">${brl(u.venda || 0)}</td><td class="n">${brl(r)}</td><td class="n">${brl(a)}</td><td>${f[0] ? ml(f[0].m) + ' · ' + brl(corrigido(f[0], u)) : '—'}</td></tr>` }).join('')}</tbody></table></div>`;
}
function compMes(m) {
  const it = parcelasTodas().filter(x => x.p.m == m).sort((a, b) => corrigido(b.p, b.u) - corrigido(a.p, a.u));
  const tot = it.reduce((a, x) => a + corrigido(x.p, x.u), 0);
  modal(`<h2>Composição de ${ml(m)} · ${brl(tot)}</h2><p class="nota">${m <= HOJE ? 'Recebido' : 'A receber, com INCC estimado'} · ${it.length} parcela(s)</p>
  <div class="alt"><table class="t"><thead><tr><th>Unidade</th><th>Parcela</th><th class="n">Valor</th><th class="n">% do mês</th></tr></thead><tbody>
  ${it.map(x => { const nn = x.u.parc.filter((q, j) => q.tipo == x.p.tipo && j <= x.i).length; return `<tr class="clic" onclick="fecha();fluxoUnid('${x.u.n}')"><td><b>${x.u.n}</b></td><td>${x.p.tipo}${/Mensal|Anual/.test(x.p.tipo) ? ' ' + nn : ''}${x.p.antecipada ? ' (antecipada)' : ''}</td><td class="n">${brl(corrigido(x.p, x.u))}</td><td class="n">${pc(corrigido(x.p, x.u) / tot)}</td></tr>` }).join('')}</tbody></table></div>`);
}
function fluxoUnid(n) {
  const u = D.u.find(x => x.n == n), ps = u.parc;
  const mx = Math.max(...ps.map(p => corrigido(p, u)));
  let ac = 0;
  modal(`<h2>Fluxo da unidade ${u.n}</h2><p class="nota">${NOME[u.st]} · venda ${brl(u.venda || 0)} em ${u.dt || '—'}</p>
  <div class="barras" style="height:110px">${ps.map(p => `<div class="${p.m <= HOJE ? 'pas' : ''}" style="height:${Math.max(2, corrigido(p, u) / mx * 100)}%" data-t="${ml(p.m)}: ${brl(corrigido(p, u))}"></div>`).join('')}</div>
  <div class="alt" style="margin-top:10px"><table class="t"><thead><tr><th>Mês</th><th>Parcela</th><th class="n">Recebido</th><th class="n">A receber</th><th class="n">Acumulado recebido</th></tr></thead><tbody>
  ${ps.map(p => { const r = p.m <= HOJE ? p.v : 0; ac += r; return `<tr><td>${ml(p.m)}</td><td>${p.tipo}</td><td class="n pos">${r ? brl(r) : ''}</td><td class="n">${p.m > HOJE ? brl(corrigido(p, u)) : ''}</td><td class="n">${brl(ac)}</td></tr>` }).join('')}</tbody></table></div>
  <button class="sec" onclick="fecha();irAba('espelho');unid('${u.n}')">Abrir a unidade (INCC e antecipação)</button>`);
}

// ---------- financiamento ----------
const FIN = { tr: { '2026-06': 4e6, '2026-09': 4e6, '2027-01': 4e6, '2027-06': 4e6 }, quit: '2030-04', amort: [{ m: '2030-01', v: 5e6, obs: 'repasses' }] };
function montaFin() {
  const tx = Math.pow(1.12, 1 / 12) * 1.0035 - 1; let s = 0, rows = [], jt = 0, m = '2026-06';
  const am = {}; FIN.amort.forEach(a => am[a.m] = (am[a.m] || 0) + a.v);
  while (true) { const ent = FIN.tr[m] || 0, j = s * tx; jt += j; s += ent; let a = Math.min(s, am[m] || 0); if (m == FIN.quit) a = s; s -= a; rows.push([m, ent, j, a, s]); if (m >= FIN.quit) break; m = somaMes(m, 1) }
  $('a-fin').innerHTML = `<div class="g2"><div class="card"><div class="card-cab"><h2>Fundo Alfa <span class="selo">fictício</span></h2><span class="nota">dívida com garantia de unidades</span></div>
  <div class="ct"><div><span>Limite</span><b>R$ 16,0 mi</b></div><div><span>Taxa</span><b>IPCA + 12% a.a.</b></div><div><span>Juros</span><b>pagos mês a mês</b></div><div><span>Garantia</span><b>18 unidades</b></div></div>
  <div class="tl">${Object.entries(FIN.tr).map(([k, v], i) => `<div class="${k <= HOJE ? 'ok' : ''}"><b>Tranche ${i + 1}</b>${mi(v)} · ${ml(k)}<br><small>${k <= HOJE ? 'recebida' : 'prevista'}</small></div>`).join('')}</div>
  <div class="box"><b>Quitação — você decide</b><div class="frm"><label>Quitar o saldo restante em${campoMes(FIN.quit,'FIN.quit=v;montaFin()')}</label><label>Entrega da obra<input value="dez/29" disabled></label></div>
  <p class="nota" style="margin:4px 0 6px">Amortizações antes da quitação (repasses, sobra de caixa):</p>
  <table class="t"><tbody>${FIN.amort.map((a, i) => `<tr><td>${campoMes(a.m,'FIN.amort['+i+'].m=v;montaFin()')}</td><td><input type="number" value="${a.v}" onchange="FIN.amort[${i}].v=+this.value;montaFin()"></td><td><input value="${a.obs}" onchange="FIN.amort[${i}].obs=this.value"></td><td><button class="mini" onclick="FIN.amort.splice(${i},1);montaFin()">remover</button></td></tr>`).join('')}</tbody></table>
  <button class="sec" onclick="FIN.amort.push({m:'2030-02',v:2e6,obs:''});montaFin()">+ Amortização</button></div></div>
  <div class="card"><div class="card-cab"><h2>Resumo</h2></div><div class="det"><dl><dt>Recebido até hoje</dt><dd>R$ 8,0 mi</dd><dt>Saldo devedor hoje</dt><dd class="neg">R$ 8,0 mi</dd><dt>Juros totais projetados</dt><dd>${mi(jt)}</dd><dt>Quitação final</dt><dd>${ml(FIN.quit)}</dd><dt>Meses após a entrega</dt><dd>${difMes('2029-12', FIN.quit)}</dd></dl></div>
  <p class="nota">Mude a data de quitação ou as amortizações e veja os juros totais mudarem. No sistema isso entra no fluxo e na exposição do projeto.</p></div></div>
  <div class="card sem-pad"><div class="card-cab" style="padding:14px 18px 6px"><h2>Movimento mensal projetado</h2><span class="nota">IPCA estimado 4,3% a.a.</span></div><div class="alt" style="border:0;border-radius:0;max-height:380px"><table class="t"><thead><tr><th>Mês</th><th class="n">Entrada (tranche)</th><th class="n">Juros pagos</th><th class="n">Amortização</th><th class="n">Saldo devedor</th></tr></thead><tbody>${rows.map(r => `<tr><td>${ml(r[0])}${r[0] <= HOJE ? ' <span class="st pg">realizado</span>' : ''}</td><td class="n pos">${r[1] ? brl(r[1]) : ''}</td><td class="n neg">${r[2] ? brl(-r[2]) : ''}</td><td class="n neg">${r[3] ? brl(-r[3]) : ''}</td><td class="n">${brl(r[4])}</td></tr>`).join('')}</tbody></table></div></div>`;
}

// ---------- obra: orçamento (PLS) + medições ----------
// ---------- campo de mês que funciona em qualquer navegador (mês + ano) ----------
function campoMes(val, cb = '', id = '') {
  const [y, m] = (val || HOJE).split('-');
  const anos = []; for (let a = 2024; a <= 2036; a++) anos.push(a);
  return `<span class="cmes"><select aria-label="mês" onchange="cmes(this)">${MES.map((t, i) => `<option value="${String(i + 1).padStart(2, '0')}" ${+m == i + 1 ? 'selected' : ''}>${t}</option>`).join('')}</select><select aria-label="ano" onchange="cmes(this)">${anos.map(a => `<option ${a == +y ? 'selected' : ''}>${a}</option>`).join('')}</select><input type="hidden" ${id ? `id="${id}"` : ''} value="${val}" data-cb="${cb}"></span>`;
}
function cmes(el) { const s = el.parentNode, sel = s.querySelectorAll('select'), h = s.querySelector('input'); h.value = sel[1].value + '-' + sel[0].value; if (h.dataset.cb) new Function('v', h.dataset.cb)(h.value) }

// ---------- obra: orçamento importado da PLS, medição por eventos ou por % ----------
const P = D.pls;
P.e.forEach(e => e.s.forEach(s => s.i = s.i.map(([d, c, n, tipo, ev]) => ({ d, c, n, tipo, modo: n ? 'ev' : 'pct', ev: n ? ev.concat(Array(Math.max(0, n - ev.length)).fill(0)) : [], pm: {} }))));
const OBS = { k: 13, ult: 13, vista: 'lancar', ab: { '4': 1, '4.1': 1 }, busca: '', pend: false, bol: {} };
const medMes = k => somaMes(P.inicio, k);
const soma = (a, f) => a.reduce((t, x) => t + f(x), 0);
const frK = (it, k) => it.modo == 'ev' ? it.ev.filter(x => x == k).length / it.n : (+it.pm[k] || 0) / 100;
const frAte = (it, k) => it.modo == 'ev' ? it.ev.filter(x => x && x <= k).length / it.n : Math.min(1, soma(Object.entries(it.pm).filter(([m]) => +m <= k), ([, v]) => +v || 0) / 100);
const itE = e => e.s.flatMap(s => s.i);
let TOTP = soma(P.e, e => soma(itE(e), i => i.c));
const vK = (its, k) => soma(its, i => i.c * frK(i, k));
const vAte = (its, k) => soma(its, i => i.c * frAte(i, k));
const todos = () => P.e.flatMap(itE);
function situacao(k) {
  const R = vAte(todos(), k) / TOTP, pv = P.prev;
  let j = pv.findIndex(x => x >= R - 1e-9); if (j < 0) j = pv.length - 1;
  const eq = j == 0 ? 0 : j - 1 + (R - pv[j - 1]) / ((pv[j] - pv[j - 1]) || 1);
  return { R, eq, dias: Math.round((eq - k) * 30), prevK: pv[Math.min(k, pv.length - 1)] };
}
const barra = f => `<span class="pb"><i style="width:${Math.min(100, f * 100)}%"></i></span>${pc(f, 0)}`;

function montaObra() {
  TOTP = soma(P.e, e => soma(itE(e), i => i.c)) || 1;
  const k = OBS.k, its = todos(), s = situacao(k), vk = vK(its, k), va = vAte(its, k);
  const sel = `<label class="lin">Medição <select onchange="OBS.k=+this.value;montaObra()">${Array.from({ length: OBS.ult }, (_, i) => i + 1).reverse().map(i => `<option value="${i}" ${i == k ? 'selected' : ''}>${i}ª · ${ml(medMes(i))}</option>`).join('')}</select></label>`;
  $('a-obra').innerHTML = `<p class="nota" style="margin:0 0 10px"><span class="selo" style="margin:0 6px 0 0">exemplo</span>Usei a PLS do <b>${P.nome}</b> que você enviou, como se tivesse sido importada: ${its.length} serviços, ${mi(TOTP)}, medições até a 13ª.</p>
  <div class="kp" style="grid-template-columns:repeat(4,1fr)">
   <div><span>Físico acumulado até a ${k}ª</span><b>${pc(s.R, 2)}</b><small>${brl(va)} de ${mi(TOTP)}</small></div>
   <div><span>Nesta medição (${k}ª · ${ml(medMes(k))})</span><b>${brl(vk)}</b><small>${pc(vk / TOTP, 2)} da obra</small></div>
   <div><span>Previsto no cronograma até a ${k}ª</span><b>${pc(s.prevK, 2)}</b><small>etapa equivalente executada: ${s.eq.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</small></div>
   <div><span>Situação pelo cronograma</span><b style="color:${s.dias >= 0 ? 'var(--ok,#0a7d52)' : '#b42323'}">${s.dias >= 0 ? 'Adiantada' : 'Atrasada'} ${Math.abs(s.dias)} dias</b><small>prazo de ${P.prazo} meses · início ${ml(P.inicio)}</small></div></div>
  <div class="card"><div class="card-cab"><div class="pills">${[['config', 'Configurar obra'], ['lancar', 'Lançar medição'], ['rae', 'Relatório da medição (RAE)'], ['cron', 'Cronograma previsto']].map(([v, t]) => `<button class="${OBS.vista == v ? 'on' : ''}" onclick="OBS.vista='${v}';montaObra()">${t}</button>`).join('')}</div>
   <div class="barra-ob">${sel}<button class="mini" onclick="novaMedicao()">+ Nova medição</button><button class="mini" onclick="importaPLS()">Importar PLS (Excel)</button></div></div>
   ${OBS.vista == 'config' ? vistaConfig() : OBS.vista == 'lancar' ? vistaLancar(k) : OBS.vista == 'rae' ? vistaRAE(k) : vistaCron(k)}</div>`;
}
function vistaLancar(k) {
  const b = OBS.busca.toLowerCase();
  const vis = i => (!b || i.d.toLowerCase().includes(b)) && (!OBS.pend || frAte(i, k) < 1 || frK(i, k) > 0);
  let h = `<p class="nota">Cada serviço tem o valor da PLS e o peso é calculado. Escolha como medir cada um: <b>por eventos</b>, igual à Caixa (clique no quadrinho do evento concluído e ele recebe o número da medição), ou <b>por %</b> executado no mês. O resultado sai sempre em R$ e em %.</p>
  <div class="barra-ob" style="margin-bottom:8px"><input type="search" placeholder="Buscar serviço (ex.: pintura, 5º pavimento)" value="${OBS.busca}" oninput="OBS.busca=this.value;montaObraFoco()" id="obBusca" style="flex:1;min-width:200px"><label class="lin"><input type="checkbox" ${OBS.pend ? 'checked' : ''} onchange="OBS.pend=this.checked;montaObra()"> Só o que falta executar</label><button class="mini" onclick="abreTudo(1)">Abrir tudo</button><button class="mini" onclick="abreTudo(0)">Fechar tudo</button></div>
  <div class="scroll"><table class="t ob"><thead><tr><th>Serviço</th><th class="n">Valor</th><th class="n">Peso</th><th>Como mede</th><th>Lançamento na ${k}ª medição</th><th class="n">Nesta medição</th><th class="n">Acumulado</th></tr></thead><tbody>`;
  P.e.forEach((e, ei) => {
    const ie = itE(e).filter(vis); if (!ie.length) return;
    const ab = OBS.ab[e.cod] || b;
    h += `<tr class="l1" onclick="tg('${e.cod}')"><td><span class="seta">${ab ? '▾' : '▸'}</span> ${e.cod} ${e.d}</td><td class="n">${brl(soma(itE(e), i => i.c))}</td><td class="n">${pc(soma(itE(e), i => i.c) / TOTP)}</td><td colspan="2" class="mut">${itE(e).length} serviços</td><td class="n">${brl(vK(itE(e), k))}</td><td class="n">${barra(vAte(itE(e), k) / soma(itE(e), i => i.c))}</td></tr>`;
    if (!ab) return;
    e.s.forEach((s, si) => {
      const is = s.i.filter(vis); if (!is.length) return;
      const as = OBS.ab[s.cod] || b, cs = soma(s.i, i => i.c);
      h += `<tr class="l2" onclick="tg('${s.cod}')"><td><span class="seta">${as ? '▾' : '▸'}</span> ${s.cod} ${s.d}</td><td class="n">${brl(cs)}</td><td class="n">${pc(cs / TOTP, 2)}</td><td colspan="2" class="mut">${s.i.length} serviços</td><td class="n">${brl(vK(s.i, k))}</td><td class="n">${cs ? barra(vAte(s.i, k) / cs) : '—'}</td></tr>`;
      if (!as) return;
      s.i.forEach((it, ii) => {
        if (!vis(it)) return;
        const ref = `${ei},${si},${ii}`;
        const lanc = it.modo == 'ev'
          ? `<div class="evs">${it.ev.map((x, j) => `<button class="evb ${x == k ? 'now' : x && x < k ? 'old' : x > k ? 'fut' : ''}" title="Evento ${j + 1}${x ? ' · concluído na ' + x + 'ª medição' : ' · a executar'}" ${x && x != k ? 'disabled' : ''} onclick="tEv(${ref},${j})">${x || ''}</button>`).join('')}</div><small class="mut">${it.ev.filter(x => x && x <= k).length} de ${it.n} eventos · ${brl(it.c / it.n)} cada</small>`
          : `<span class="lin"><input type="number" class="pct" value="${it.pm[k] ?? ''}" placeholder="0" min="0" max="100" onchange="setPm(${ref},this.value)"> % no mês</span> <small class="mut">antes: ${pc(frAte(it, k - 1), 0)}</small>`;
        h += `<tr class="it"><td>${it.d}${it.tipo ? ` <small class="mut">· por ${it.tipo.toLowerCase()}</small>` : ''}</td><td class="n">${brl(it.c)}</td><td class="n">${pc(it.c / TOTP, 2)}</td>
        <td><select onchange="setModo(${ref},this.value)"><option value="ev" ${it.modo == 'ev' ? 'selected' : ''}>Eventos${it.n ? ' (' + it.n + ')' : ''}</option><option value="pct" ${it.modo == 'pct' ? 'selected' : ''}>% executado</option></select></td>
        <td>${lanc}</td><td class="n">${brl(it.c * frK(it, k))}</td><td class="n">${barra(frAte(it, k))}</td></tr>`;
      });
    });
  });
  h += `<tr class="tot"><td>Total da obra</td><td class="n">${brl(TOTP)}</td><td class="n">100%</td><td colspan="2"></td><td class="n">${brl(vK(todos(), k))}</td><td class="n">${barra(vAte(todos(), k) / TOTP)}</td></tr></tbody></table></div>
  <div class="box"><b>Boletim da construtora desta medição</b><div class="frm" style="grid-template-columns:repeat(3,minmax(0,1fr))"><label>Valor do boletim (R$)<input type="number" value="${OBS.bol[k] ?? ''}" placeholder="0" onchange="OBS.bol[${k}]=+this.value;montaObra()"></label><label>Medido pela PLS<input value="${brl(vK(todos(), k))}" disabled></label><label>Diferença<input value="${OBS.bol[k] ? brl(OBS.bol[k] - vK(todos(), k)) : '—'}" disabled></label></div><small class="mut">No sistema: anexar o PDF do boletim e comparar com o que foi pago no Sienge (aba Realizado).</small></div>`;
  return h;
}
function vistaRAE(k) {
  const ln = (cod, d, its, cls) => { const c = soma(its, i => i.c), p = vK(its, k), a = vAte(its, k); return `<tr class="${cls}"><td>${cod}</td><td>${d}</td><td class="n">${brl(c)}</td><td class="n">${pc(c / TOTP, 2)}</td><td class="n">${brl(p)}</td><td class="n">${c ? pc(p / c, 2) : '—'}</td><td class="n">${brl(a)}</td><td class="n">${c ? pc(a / c, 2) : '—'}</td></tr>` };
  const s = situacao(k);
  let h = `<p class="nota">Mesmo formato do RAE da Caixa. Conferi com a sua PLS: na 13ª medição dá <b>R$ 788.314,10 (4,64%)</b> no período e <b>R$ 11.380.493,45 (67,03%)</b> acumulado, igual à aba RESUMO (RAE).</p>
  <div class="scroll"><table class="t rae"><thead><tr><th>Item</th><th>Etapa</th><th class="n">Custo global</th><th class="n">Incidência</th><th class="n">Executado no período</th><th class="n">% do item</th><th class="n">Acumulado</th><th class="n">% do item</th></tr></thead><tbody>`;
  P.e.forEach(e => { h += ln(e.cod, e.d, itE(e), 'l1'); e.s.forEach(x => h += ln(x.cod, x.d, x.i, 'l2')) });
  h += ln('', 'Total da obra', todos(), 'tot') + `</tbody></table></div>`;
  h += `<div class="g2" style="margin-top:14px"><div class="box"><b>Curva S: previsto × realizado</b>${curvaS(k)}</div><div class="box"><b>Situação na ${k}ª medição</b><dl class="dl2"><dt>Realizado acumulado</dt><dd>${pc(s.R, 2)}</dd><dt>Previsto acumulado</dt><dd>${pc(s.prevK, 2)}</dd><dt>Etapa equivalente executada</dt><dd>${s.eq.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} de ${P.prazo}</dd><dt>Situação</dt><dd>${s.dias >= 0 ? 'adiantada' : 'atrasada'} ${Math.abs(s.dias)} dias</dd><dt>Ritmo médio realizado</dt><dd>${pc(s.R / k, 2)} ao mês</dd></dl><button class="mini" onclick="alert('No sistema: baixa o RAE desta medição em Excel ou PDF, no formato da Caixa.')">Baixar RAE (Excel / PDF)</button></div></div>`;
  return h;
}
function curvaS(k) {
  const W = 520, H = 170, n = P.prev.length - 1, x = i => 30 + i * (W - 40) / n, y = v => H - 20 - v * (H - 34);
  const pv = P.prev.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const rl = Array.from({ length: k + 1 }, (_, i) => `${x(i)},${y(i ? vAte(todos(), i) / TOTP : 0)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;margin-top:6px">${[0, .5, 1].map(v => `<line x1="30" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e8ee"/><text x="2" y="${y(v) + 4}" font-size="10" fill="#6b7a8c">${v * 100}%</text>`).join('')}
  <polyline points="${pv}" fill="none" stroke="#9aa8b8" stroke-width="2" stroke-dasharray="5 4"/><polyline points="${rl}" fill="none" stroke="#0a7d52" stroke-width="2.5"/>
  <line x1="${x(k)}" x2="${x(k)}" y1="10" y2="${H - 20}" stroke="#0d5c7a" stroke-dasharray="2 3"/><text x="${x(k) + 4}" y="20" font-size="10" fill="#0d5c7a">${k}ª</text>
  <text x="30" y="${H - 4}" font-size="10" fill="#6b7a8c">${ml(P.inicio)}</text><text x="${W - 50}" y="${H - 4}" font-size="10" fill="#6b7a8c">${ml(medMes(n))}</text></svg>
  <div class="legc" style="margin-top:2px"><span><i style="background:#9aa8b8"></i>Previsto</span><span><i style="background:#0a7d52"></i>Realizado</span></div>`;
}
function vistaCron(k) {
  let ac = 0;
  return `<p class="nota">O cronograma previsto vem da aba Resumo da PLS (% global previsto por etapa). Pode editar o % de cada mês; o acumulado e a situação da obra são recalculados.</p>
  <div class="scroll alt"><table class="t"><thead><tr><th>Etapa</th><th>Mês</th><th class="n">% previsto no mês</th><th class="n">Previsto acumulado</th><th class="n">Realizado acumulado</th><th class="n">Diferença</th></tr></thead><tbody>
  ${P.prev.slice(1).map((v, i) => { const j = i + 1, mes = v - P.prev[i], r = j <= OBS.ult ? vAte(todos(), j) / TOTP : null; return `<tr class="${j == k ? 'sel' : ''}"><td>${j}</td><td>${ml(medMes(j))}</td><td class="n"><input type="number" class="pct" step="0.01" value="${+(mes * 100).toFixed(2)}" onchange="setPrev(${j},this.value)"> %</td><td class="n">${pc(v, 2)}</td><td class="n">${r == null ? '—' : pc(r, 2)}</td><td class="n">${r == null ? '—' : `<span style="color:${r >= v ? '#0a7d52' : '#b42323'}">${r >= v ? '+' : '−'}${pc(Math.abs(r - v), 2)}</span>`}</td></tr>` }).join('')}</tbody></table></div>`;
}
function setPrev(j, val) { const d = +val / 100 - (P.prev[j] - P.prev[j - 1]); for (let i = j; i < P.prev.length; i++) P.prev[i] = +(P.prev[i] + d).toFixed(6); montaObra() }
function gI(e, s, i) { return P.e[e].s[s].i[i] }
function tEv(e, s, i, j) { const it = gI(e, s, i); it.ev[j] = it.ev[j] == OBS.k ? 0 : OBS.k; montaObra() }
function setPm(e, s, i, v) { const it = gI(e, s, i); const antes = frAte(it, OBS.k - 1) * 100; it.pm[OBS.k] = Math.max(0, Math.min(+v || 0, 100 - antes)); montaObra() }
function setModo(e, s, i, m) {
  const it = gI(e, s, i); if (m == it.modo) return;
  if (m == 'pct') { it.pm = {}; it.ev.forEach(x => { if (x) it.pm[x] = (it.pm[x] || 0) + 100 / it.n }) }
  else { it.n = it.n || 10; it.ev = Array(it.n).fill(0); let j = 0; Object.keys(it.pm).map(Number).sort((a, b) => a - b).forEach(mk => { const alvo = Math.round(frAte(it, mk) * it.n); while (j < alvo && j < it.n) it.ev[j++] = mk }) }
  it.modo = m; montaObra();
}
function tg(c) { OBS.ab[c] = !OBS.ab[c]; montaObra() }
function abreTudo(v) { OBS.ab = {}; if (v) P.e.forEach(e => { OBS.ab[e.cod] = 1; e.s.forEach(s => OBS.ab[s.cod] = 1) }); montaObra() }
function montaObraFoco() { const p = $('obBusca').selectionStart; montaObra(); const b = $('obBusca'); b.focus(); b.setSelectionRange(p, p) }
function novaMedicao() { if (OBS.ult >= P.prazo) return; OBS.ult++; OBS.k = OBS.ult; montaObra() }
function importaPLS() {
  modal(`<h2>Importar PLS (Excel)</h2><p class="nota">No sistema você envia o arquivo da PLS da Caixa (ou a planilha da construtora). O sistema lê:</p>
  <ul style="margin:6px 0 10px 18px;line-height:1.6"><li><b>Etapas e subetapas</b> (1, 1.1…) e cada serviço com o <b>custo</b></li><li>O <b>nº de eventos</b> e o tipo (pavimento etc.) → o serviço fica "por eventos"</li><li>Os <b>números de medição</b> já lançados nos eventos (histórico)</li><li>O <b>cronograma previsto</b> da aba Resumo</li></ul>
  <p class="nota">Serviços sem eventos ficam "por %". Depois você pode trocar a forma de medir de qualquer serviço. Também dá para importar uma planilha simples (serviço; valor) ou cadastrar item a item.</p>`);
}

// ---------- configurar obra: cadastro dos serviços, forma de medir, cronograma, conferência ----------
const VIAB_OBRA = 17.2e6; // custo de obra da viabilidade aprovada (fictício)
const ORIG = JSON.stringify({ e: P.e, prev: P.prev });
const TIPOS = ['pavimento', 'torre', 'bloco', 'unidade', 'mês', 'etapa', 'outro'];
OBS.passo = 1; OBS.lote = { txt: 'Bloco cerâmico', modo: 'ev', n: 1, tipo: 'pavimento' };
function renum() { P.e.forEach((e, i) => { const ab = OBS.ab[e.cod]; e.cod = String(i + 1); e.s.forEach((s, j) => { s.cod = e.cod + '.' + (j + 1) }) }) }
function vistaConfig() {
  const passos = [[1, 'Orçamento (serviços e valores)'], [2, 'Forma de medir'], [3, 'Cronograma previsto'], [4, 'Conferência']];
  return `<div class="passos">${passos.map(([n, t]) => `<button class="${OBS.passo == n ? 'on' : ''}" onclick="OBS.passo=${n};montaObra()"><b>${n}</b>${t}</button>`).join('')}</div>
  ${OBS.passo == 1 ? passo1() : OBS.passo == 2 ? passo2() : OBS.passo == 3 ? vistaCron(OBS.k) : passo4()}
  <div style="display:flex;justify-content:space-between;margin-top:12px">${OBS.passo > 1 ? `<button class="mini" onclick="OBS.passo--;montaObra()">← Voltar</button>` : '<span></span>'}${OBS.passo < 4 ? `<button class="mini pri" onclick="OBS.passo++;montaObra()">Próximo passo →</button>` : `<button class="mini pri" onclick="OBS.vista='lancar';montaObra()">Concluir e lançar medições →</button>`}</div>`;
}
function passo1() {
  let h = `<p class="nota">Monte a árvore <b>etapa → subetapa → serviço</b> com o valor de cada serviço. O peso em % é calculado sozinho. Você pode importar a PLS (Excel) ou cadastrar à mão.</p>
  <div class="barra-ob" style="margin-bottom:10px"><button class="mini" onclick="importaPLS()">Importar PLS (Excel)</button><button class="mini" onclick="if(confirm('Apagar o orçamento da prévia e começar do zero?')){P.e=[{cod:'1',d:'Nova etapa',s:[{cod:'1.1',d:'Nova subetapa',i:[{d:'Novo serviço',c:0,n:null,tipo:'',modo:'pct',ev:[],pm:{}}]}]}];OBS.ab={'1':1,'1.1':1};montaObra()}">Começar do zero (cadastro manual)</button><button class="mini" onclick="const o=JSON.parse(ORIG);P.e=o.e;P.prev=o.prev;OBS.ab={'4':1,'4.1':1};montaObra()">Restaurar exemplo (PLS do Oak)</button><button class="mini" onclick="abreTudo(1)">Abrir tudo</button><button class="mini" onclick="abreTudo(0)">Fechar tudo</button></div>
  <div class="scroll"><table class="t ob cfg"><thead><tr><th>Item</th><th>Descrição</th><th class="n">Valor (R$)</th><th class="n">Peso</th><th></th></tr></thead><tbody>`;
  P.e.forEach((e, ei) => {
    const ce = soma(itE(e), i => i.c), ab = OBS.ab[e.cod];
    h += `<tr class="l1"><td onclick="tg('${e.cod}')"><span class="seta">${ab ? '▾' : '▸'}</span>${e.cod}</td><td><input value="${e.d}" onchange="P.e[${ei}].d=this.value"></td><td class="n">${brl(ce)}</td><td class="n">${pc(ce / TOTP)}</td><td class="acoes"><button class="mini" onclick="P.e[${ei}].s.push({cod:'',d:'Nova subetapa',i:[]});renum();OBS.ab['${e.cod}']=1;montaObra()">+ Subetapa</button><button class="mini" onclick="if(confirm('Remover a etapa ${e.cod} e seus serviços?')){P.e.splice(${ei},1);renum();montaObra()}">remover</button></td></tr>`;
    if (!ab) return;
    e.s.forEach((s, si) => {
      const cs = soma(s.i, i => i.c), as = OBS.ab[s.cod];
      h += `<tr class="l2"><td onclick="tg('${s.cod}')"><span class="seta">${as ? '▾' : '▸'}</span>${s.cod}</td><td><input value="${s.d}" onchange="P.e[${ei}].s[${si}].d=this.value"></td><td class="n">${brl(cs)}</td><td class="n">${pc(cs / TOTP, 2)}</td><td class="acoes"><button class="mini" onclick="P.e[${ei}].s[${si}].i.push({d:'Novo serviço',c:0,n:null,tipo:'',modo:'pct',ev:[],pm:{}});OBS.ab['${s.cod}']=1;montaObra()">+ Serviço</button><button class="mini" onclick="if(confirm('Remover a subetapa ${s.cod}?')){P.e[${ei}].s.splice(${si},1);renum();montaObra()}">remover</button></td></tr>`;
      if (!as) return;
      s.i.forEach((it, ii) => {
        h += `<tr class="it"><td class="mut">${s.cod}.${ii + 1}</td><td><input value="${it.d}" onchange="gI(${ei},${si},${ii}).d=this.value"></td><td class="n"><input type="number" class="num" value="${Math.round(it.c * 100) / 100}" onchange="gI(${ei},${si},${ii}).c=+this.value||0;montaObra()"></td><td class="n">${pc(it.c / TOTP, 2)}</td><td class="acoes"><button class="mini" onclick="P.e[${ei}].s[${si}].i.splice(${ii},1);montaObra()">remover</button></td></tr>`;
      });
    });
  });
  return h + `<tr class="tot"><td></td><td>Total da obra · ${todos().length} serviços</td><td class="n">${brl(soma(todos(), i => i.c))}</td><td class="n">100%</td><td></td></tr></tbody></table></div>
  <div class="barra-ob" style="margin-top:8px"><button class="mini" onclick="P.e.push({cod:'',d:'Nova etapa',s:[{cod:'',d:'Nova subetapa',i:[]}]});renum();OBS.ab[String(P.e.length)]=1;montaObra()">+ Etapa</button></div>`;
}
function passo2() {
  const L = OBS.lote, alvo = todos().filter(i => L.txt && i.d.toLowerCase().includes(L.txt.toLowerCase()));
  let h = `<p class="nota">Para cada serviço, escolha <b>por eventos</b> (informe quantas etapas e o tipo: por pavimento, torre, bloco…) ou <b>por % executado</b>. O valor de cada evento é calculado sozinho.</p>
  <div class="box"><b>Aplicar a vários serviços de uma vez</b><div class="frm" style="grid-template-columns:2fr 1fr .8fr 1fr auto;align-items:end">
   <label>Serviços que contêm<input value="${L.txt}" oninput="OBS.lote.txt=this.value;montaObraFocoId('lt')" id="lt" placeholder="ex.: Bloco cerâmico"></label>
   <label>Medir por<select onchange="OBS.lote.modo=this.value;montaObra()"><option value="ev" ${L.modo == 'ev' ? 'selected' : ''}>Eventos</option><option value="pct" ${L.modo == 'pct' ? 'selected' : ''}>% executado</option></select></label>
   <label>Nº de eventos<input type="number" min="1" value="${L.n}" ${L.modo == 'pct' ? 'disabled' : ''} onchange="OBS.lote.n=Math.max(1,+this.value||1)"></label>
   <label>Tipo<select ${L.modo == 'pct' ? 'disabled' : ''} onchange="OBS.lote.tipo=this.value">${TIPOS.map(t => `<option ${t == L.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
   <button class="mini pri" onclick="aplicaLote()" ${alvo.length ? '' : 'disabled'}>Aplicar a ${alvo.length} serviço(s)</button></div></div>
  <div class="scroll"><table class="t ob cfg"><thead><tr><th>Serviço</th><th class="n">Valor</th><th>Medir por</th><th class="n">Nº de eventos</th><th>Tipo</th><th class="n">R$ por evento</th><th class="n">Já medido</th></tr></thead><tbody>`;
  P.e.forEach((e, ei) => {
    const ab = OBS.ab[e.cod];
    h += `<tr class="l1" onclick="tg('${e.cod}')"><td colspan="7"><span class="seta">${ab ? '▾' : '▸'}</span>${e.cod} ${e.d} <span class="mut" style="font-weight:600">· ${itE(e).filter(i => i.modo == 'ev').length} por eventos · ${itE(e).filter(i => i.modo != 'ev').length} por %</span></td></tr>`;
    if (!ab) return;
    e.s.forEach((s, si) => {
      const as = OBS.ab[s.cod];
      h += `<tr class="l2" onclick="tg('${s.cod}')"><td colspan="7"><span class="seta">${as ? '▾' : '▸'}</span>${s.cod} ${s.d}</td></tr>`;
      if (!as) return;
      s.i.forEach((it, ii) => {
        const ref = `${ei},${si},${ii}`, med = it.modo == 'ev' ? it.ev.filter(x => x).length + ' de ' + it.n + ' eventos' : pc(frAte(it, OBS.ult), 0);
        h += `<tr class="it"><td>${it.d}</td><td class="n">${brl(it.c)}</td><td><select onchange="setModo(${ref},this.value)"><option value="ev" ${it.modo == 'ev' ? 'selected' : ''}>Eventos</option><option value="pct" ${it.modo == 'pct' ? 'selected' : ''}>% executado</option></select></td>
        <td class="n">${it.modo == 'ev' ? `<input type="number" class="pct" min="1" value="${it.n}" onchange="setN(${ref},this.value)">` : '—'}</td>
        <td>${it.modo == 'ev' ? `<select onchange="gI(${ref}).tipo=this.value">${TIPOS.map(t => `<option ${t == (it.tipo || '').toLowerCase() || (!it.tipo && t == 'etapa') ? 'selected' : ''}>${t}</option>`).join('')}</select>` : '—'}</td>
        <td class="n">${it.modo == 'ev' ? brl(it.c / it.n) : '—'}</td><td class="n mut">${med}</td></tr>`;
      });
    });
  });
  return h + `</tbody></table></div>`;
}
function setN(e, s, i, v) {
  const it = gI(e, s, i), n = Math.max(1, Math.round(+v || 1)), feitos = it.ev.filter(x => x);
  if (n < feitos.length) { alert(`Este serviço já tem ${feitos.length} evento(s) medido(s). O nº de eventos não pode ficar menor que isso.`); return montaObra() }
  it.ev = feitos.concat(Array(n - feitos.length).fill(0)); it.n = n; montaObra();
}
function aplicaLote() {
  const L = OBS.lote; let bloq = 0;
  todos().filter(i => i.d.toLowerCase().includes(L.txt.toLowerCase())).forEach(it => {
    if (L.modo == 'pct') { if (it.modo == 'ev') { it.pm = {}; it.ev.forEach(x => { if (x) it.pm[x] = (it.pm[x] || 0) + 100 / it.n }) } it.modo = 'pct'; return }
    const feitos = it.modo == 'ev' ? it.ev.filter(x => x) : [];
    if (it.modo == 'pct' && Object.keys(it.pm).length) { bloq++; return }
    if (L.n < feitos.length) { bloq++; return }
    it.modo = 'ev'; it.n = L.n; it.tipo = L.tipo; it.ev = feitos.concat(Array(L.n - feitos.length).fill(0));
  });
  if (bloq) alert(`${bloq} serviço(s) não foram alterados porque já têm medição lançada que não cabe na nova regra.`);
  montaObra();
}
function montaObraFocoId(id) { const el = $(id), p = el.selectionStart; montaObra(); const b = $(id); b.focus(); b.setSelectionRange(p, p) }
function passo4() {
  const tot = soma(todos(), i => i.c), dif = tot - VIAB_OBRA, cron = P.prev[P.prev.length - 1];
  const semValor = todos().filter(i => !i.c).length, evSemN = todos().filter(i => i.modo == 'ev' && !i.n).length;
  const ck = (ok, t) => `<li class="${ok ? 'ok' : 'bad'}">${ok ? '✔' : '⚠'} ${t}</li>`;
  return `<div class="g2"><div class="box"><b>Orçamento da obra × viabilidade aprovada</b><dl class="dl2"><dt>Orçamento cadastrado</dt><dd>${brl(tot)}</dd><dt>Custo de obra na viabilidade aprovada <span class="selo">fictício</span></dt><dd>${brl(VIAB_OBRA)}</dd><dt>Diferença</dt><dd style="color:${dif > 0 ? '#b42323' : '#0a7d52'}">${dif > 0 ? '+' : '−'}${brl(Math.abs(dif))} (${pc(Math.abs(dif) / VIAB_OBRA)})</dd></dl><p class="nota" style="margin:0">A diferença aparece como desvio da obra em Orçado × tendência. Se o orçamento novo for o correto, ele passa a ser a referência da obra.</p></div>
  <div class="box"><b>Verificações</b><ul class="cks">${ck(!semValor, semValor ? `${semValor} serviço(s) sem valor` : 'Todos os serviços têm valor')}${ck(!evSemN, evSemN ? `${evSemN} serviço(s) por eventos sem nº de eventos` : 'Todos os serviços por eventos têm nº de eventos')}${ck(Math.abs(cron - 1) < 0.001, `Cronograma previsto soma ${pc(cron, 2)}`)}${ck(true, `${todos().filter(i => i.modo == 'ev').length} serviços por eventos · ${todos().filter(i => i.modo != 'ev').length} por %`)}</ul></div></div>`;
}

// ---------- realizado ----------
const GR = ['Terreno', 'Projetos', 'Legalização', 'Obra', 'Comercial', 'Outras'];
const MAN = [];
function montaReal() {
  const mens = D.mens.map(r => ({ ...r }));
  MAN.forEach(l => { let r = mens.find(x => x.m == l.m); if (!r) { r = { m: l.m, rec: 0 }; GR.forEach(g => r[g] = 0); mens.push(r) } r[l.g] += l.v });
  mens.sort((a, b) => a.m < b.m ? -1 : 1);
  const tot = GR.map(g => mens.reduce((a, r) => a + r[g], 0)), recT = mens.reduce((a, r) => a + r.rec, 0);
  $('a-realizado').innerHTML = `<div class="g2"><div class="card"><div class="card-cab"><h2>Lançar manualmente</h2></div>
  <div class="frm"><label>Mês${campoMes('2026-12','','rM')}</label><label>Grupo<select id="rG">${GR.map(g => `<option>${g}</option>`).join('')}</select></label><label>Conta gerencial<input id="rC" placeholder="ex.: 2.01.03.03 Marketing"></label><label>Fornecedor<input id="rF" placeholder="ex.: Agência X"></label><label>Descrição<input id="rD" placeholder="ex.: campanha de lançamento"></label><label>Valor pago (R$)<input type="number" id="rV" placeholder="0"></label></div>
  <button class="pri" onclick="lancar()">Lançar</button></div>
  <div class="card"><div class="card-cab"><h2>Importar do Sienge</h2></div><p class="nota" style="margin:0 0 8px">Envie o relatório de contas pagas (Excel/CSV). O sistema lê a conta gerencial e o mês e lança no grupo certo; o que não reconhecer fica para você classificar. Lançamentos manuais e importados aparecem juntos, com a origem marcada.</p><input type="file" disabled> <span class="nota">(desligado na prévia)</span>
  ${MAN.length ? `<h3>Lançamentos manuais (${MAN.length})</h3><table class="t"><tbody>${MAN.map((l, i) => `<tr><td>${ml(l.m)}</td><td>${l.g}</td><td>${l.d || l.c || ''}</td><td class="n">${brl(-l.v)}</td><td><button class="mini" onclick="MAN.splice(${i},1);montaReal()">excluir</button></td></tr>`).join('')}</tbody></table>` : ''}</div></div>
  <div class="card sem-pad"><div class="card-cab" style="padding:14px 18px 6px"><h2>Realizado mês a mês</h2><span class="nota">sua modelagem (aba Painel) até nov/26 + lançamentos manuais</span></div><div class="scroll"><table class="t"><thead><tr><th>Mês</th><th class="n">Receita vendas</th>${GR.map(g => `<th class="n">${g}</th>`).join('')}<th class="n">Saldo do mês</th></tr></thead><tbody>${mens.map(r => { const s = r.rec - GR.reduce((a, g) => a + r[g], 0); return `<tr><td>${ml(r.m)}</td><td class="n pos">${r.rec ? brl(r.rec) : ''}</td>${GR.map(g => `<td class="n">${r[g] ? brl(-r[g]) : ''}</td>`).join('')}<td class="n ${s < 0 ? 'neg' : 'pos'}">${brl(s)}</td></tr>` }).join('')}
  <tr style="font-weight:800"><td>Total</td><td class="n pos">${brl(recT)}</td>${tot.map(t => `<td class="n">${brl(-t)}</td>`).join('')}<td class="n">${brl(recT - tot.reduce((a, b) => a + b, 0))}</td></tr></tbody></table></div></div>`;
}
function lancar() { const v = +$('rV').value; if (!v) return alert('Informe o valor'); MAN.push({ m: $('rM').value, g: $('rG').value, c: $('rC').value, f: $('rF').value, d: $('rD').value, v }); montaReal() }

function montaOrc() { const t = document.querySelector('#a-resumo .card.sem-pad:last-of-type'); $('a-orcado').innerHTML = '<p class="nota">Orçado vem da versão de viabilidade aprovada (aqui fictício). No sistema, clicar num grupo abre item por item, no modelo da aba Custos.</p>' + (t ? t.outerHTML : '') }
function montaCen() {
  const c = [['Otimista', 'vende o estoque em 18 meses, preço +3%', 'R$ 14,0 mi', '13,0%', 'R$ 6,9 mi', 'mar/30'], ['Provável', 'vende o estoque em 30 meses, preço de tabela −15%', 'R$ 12,1 mi', '11,3%', 'R$ 9,8 mi', 'jun/30'], ['Pessimista', 'vende em 42 meses, preço −20%, obra +5%', 'R$ 7,4 mi', '7,2%', 'R$ 14,6 mi', 'dez/30']];
  $('a-cen').innerHTML = `<p class="nota">Os cenários partem do realizado até hoje e só mudam o que falta acontecer. <span class="selo">valores fictícios</span></p><div class="cen">${c.map((s, i) => `<div class="card ${i == 1 ? 'prov' : ''}"><h2>${s[0]}</h2><p class="nota">${s[1]}</p><dl><dt>Lucro</dt><dd>${s[2]}</dd><dt>Margem</dt><dd>${s[3]}</dd><dt>Exposição máx.</dt><dd class="neg">${s[4]}</dd><dt>Quitação da dívida</dt><dd>${s[5]}</dd></dl></div>`).join('')}</div>`;
}

// ---------- contratos, investidores, relatórios (carteira) ----------
function montaCont() {
  const cs = [['Fundo Alfa', 'Gallery', 'Fundo / dívida', 'IPCA + 12% a.a.', 16e6, 8e6, 8e6, 'abr/30'], ['Caixa — associativo', 'Residencial Exemplo A', 'MCMV associativo', 'TR + 8% a.a.', 32e6, 11.2e6, 11.2e6, 'na entrega'], ['Banco Beta — Plano Empresário', 'Edifício Exemplo B', 'Plano Empresário', 'CDI + 3% a.a.', 28e6, 28e6, 7.6e6, 'mar/27']];
  $('vCont').innerHTML = `<div class="cab"><div><small>Todos os projetos</small><h1>Contratos de financiamento</h1></div><button class="pri" onclick="alert('No sistema: cadastrar contrato — tipo, indexador, spread, tranches, custos, garantias e regra de quitação')">+ Novo contrato</button></div>
  <div class="card sem-pad"><table class="t"><thead><tr><th>Contrato</th><th>Projeto</th><th>Tipo</th><th>Taxa</th><th class="n">Limite</th><th class="n">Recebido</th><th class="n">Saldo devedor</th><th>Quitação</th></tr></thead><tbody>
  ${cs.map(c => `<tr class="${c[1] == 'Gallery' ? 'clic' : ''}" ${c[1] == 'Gallery' ? `onclick="abrir();irAba('fin')"` : ''}><td><b>${c[0]}</b></td><td>${c[1]}</td><td>${c[2]}</td><td>${c[3]}</td><td class="n">${mi(c[4])}</td><td class="n">${mi(c[5])}</td><td class="n neg">${mi(c[6])}</td><td>${c[7]}</td></tr>`).join('')}
  <tr style="font-weight:800"><td>Total</td><td></td><td></td><td></td><td class="n">${mi(76e6)}</td><td class="n">${mi(47.2e6)}</td><td class="n neg">${mi(26.8e6)}</td><td></td></tr></tbody></table></div><p class="nota">Valores fictícios, exceto o desenho. Clique no Fundo Alfa para abrir o contrato no projeto.</p>`;
}
function montaInv() {
  $('vInv').innerHTML = `<div class="cab"><div><small>Todos os projetos</small><h1>Investidores e sócios</h1></div><button class="pri" onclick="alert('No sistema: cadastrar investidor e vincular a projetos (dívida, SCP, % do resultado)')">+ Investidor</button></div>
  <div class="card sem-pad"><table class="t"><thead><tr><th>Quem</th><th>Forma</th><th>Projetos</th><th class="n">Aplicado</th><th class="n">Já devolvido</th><th class="n">A receber</th><th class="n">TIR prevista</th></tr></thead><tbody>
  <tr><td><b>Fundo Alfa</b></td><td>Dívida · IPCA + 12%</td><td>Gallery</td><td class="n">R$ 8,0 mi</td><td class="n">R$ 0,3 mi (juros)</td><td class="n">R$ 9,6 mi</td><td class="n">16,8%</td></tr>
  <tr><td><b>Investidores SCP</b></td><td>7 unidades com desconto</td><td>Gallery</td><td class="n">R$ 5,1 mi</td><td class="n">—</td><td class="n">7 unidades</td><td class="n">—</td></tr>
  <tr><td><b>Sócio Beta</b></td><td>30% do resultado</td><td>Exemplo A</td><td class="n">R$ 2,4 mi</td><td class="n">R$ 0</td><td class="n">R$ 3,1 mi</td><td class="n">21,5%</td></tr></tbody></table></div><p class="nota">Valores fictícios. Cada linha abre o extrato do investidor: aportes, devoluções, juros e o relatório para enviar a ele.</p>`;
}
function montaRel() {
  $('vRel').innerHTML = `<div class="cab"><div><small>Gerados sob demanda</small><h1>Relatórios</h1></div></div>
  <div class="g3">${[['Resumo gerencial do projeto', 'Indicadores, vendas, recebimentos, obra, dívida e resultado atualizado × aprovado. PDF para sócios.'], ['Extrato do investidor', 'Aportes, juros, amortizações e saldo de um investidor, em um ou vários projetos.'], ['Carteira consolidada', 'Todos os projetos: VGV, vendas, caixa, dívida e exposição projetada.'], ['Recebíveis e inadimplência', 'Carteira a receber por mês, por unidade e parcelas em atraso.'], ['Orçado × realizado', 'Por grupo e item, com os desvios. Excel para o financeiro.'], ['Medições de obra', 'Avanço físico por serviço, curva S e valores medidos × pagos.']].map(r => `<div class="card"><h2>${r[0]}</h2><p class="nota">${r[1]}</p><button class="mini" onclick="alert('Na prévia o relatório não é gerado')">Gerar</button></div>`).join('')}</div>`;
}

montaEsp(); montaReceb(); montaFin(); montaObra(); montaReal(); montaOrc(); montaCen(); montaCont(); montaInv(); montaRel();
