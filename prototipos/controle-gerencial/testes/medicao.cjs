const {chromium}=require('playwright');(async()=>{const S=require('path').resolve(__dirname,'..');const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+S+'/controle-gerencial-previa.html');await p.evaluate(()=>{abrir();irAba('obra')});await p.waitForTimeout(200);
const kp=await p.$$eval('#a-obra .kp b',e=>e.map(x=>x.textContent));console.log('kpis',kp);
await p.screenshot({path:S+'/gerado/o1.png',fullPage:false});
// marcar um evento vazio na 13ª
const antes=await p.$eval('#a-obra .kp b',e=>e.textContent);
await p.click('#a-obra .evb:not([disabled]):not(.now)');await p.waitForTimeout(100);
console.log('fisico antes/depois',antes,await p.$eval('#a-obra .kp b',e=>e.textContent));
// trocar modo para %
await p.selectOption('#a-obra table.ob tr.it select >> nth=2','pct');await p.waitForTimeout(100);
await p.fill('#a-obra input.pct >> nth=0','50');await p.press('#a-obra input.pct >> nth=0','Tab');await p.waitForTimeout(100);
console.log('apos pct',await p.$eval('#a-obra .kp b',e=>e.textContent));
await p.screenshot({path:S+'/gerado/o2.png',fullPage:false,clip:{x:0,y:380,width:1440,height:900}});
await p.click('text=Relatório da medição (RAE)');await p.waitForTimeout(150);
await p.screenshot({path:S+'/gerado/o3.png',fullPage:true});
const tot=await p.$$eval('table.rae tr.tot td',e=>e.map(x=>x.textContent));console.log('rae total',tot);
await p.click('text=Cronograma previsto');await p.waitForTimeout(100);await p.screenshot({path:S+'/gerado/o4.png'});
await p.click('text=Lançar medição');await p.click('text=+ Nova medição');await p.waitForTimeout(100);console.log('nova',await p.$$eval('#a-obra .kp span',e=>e[1].textContent));
// busca
await p.fill('#obBusca','pintura');await p.waitForTimeout(150);console.log('linhas busca',await p.$$eval('table.ob tr.it',e=>e.length));
// month picker: financiamentos
await p.evaluate(()=>irAba('fin'));await p.waitForTimeout(100);
const j0=await p.$eval('#a-fin',e=>e.textContent.match(/Juros[^R]*R\$ [\d.,]+ mi/)?.[0]);
const sels=await p.$$('#a-fin .cmes select');await sels[1].selectOption('2031');await p.waitForTimeout(100);
console.log('juros',j0,'->',await p.$eval('#a-fin',e=>e.textContent.match(/Juros[^R]*R\$ [\d.,]+ mi/)?.[0]));
await p.screenshot({path:S+'/gerado/o5.png'});
// venda form month
await p.evaluate(()=>{irAba('espelho');novaVenda()});await p.waitForTimeout(100);const s2=await p.$$('#det .cmes select');await s2[3].selectOption('2030');await p.waitForTimeout(100);console.log('chaves',await p.evaluate(()=>fv.chaves));
// mobile
const m=await b.newPage({viewport:{width:390,height:844}});await m.goto('file://'+S+'/controle-gerencial-previa.html');await m.evaluate(()=>{abrir();irAba('obra')});await m.waitForTimeout(150);console.log('overflow mobile',await m.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await m.screenshot({path:S+'/gerado/o6.png'});
console.log('erros',errs);await b.close()})();
