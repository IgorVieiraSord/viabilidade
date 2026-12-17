const {chromium}=require('playwright');(async()=>{const S=require('path').resolve(__dirname,'..');const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+S+'/controle-gerencial-previa.html');await p.evaluate(()=>{abrir();irAba('obra')});
await p.click('text=Configurar obra');await p.waitForTimeout(150);await p.screenshot({path:S+'/gerado/c1.png',fullPage:true});
// edit a value
const tot0=await p.$eval('table.cfg tr.tot',e=>e.textContent);
await p.fill('table.cfg tr.it input.num >> nth=0','200000');await p.press('table.cfg tr.it input.num >> nth=0','Tab');await p.waitForTimeout(100);
console.log('total',tot0,'->',await p.$eval('table.cfg tr.tot',e=>e.textContent));
await p.click('text=+ Serviço >> nth=0');await p.waitForTimeout(100);console.log('servicos',await p.$eval('table.cfg tr.tot',e=>e.textContent));
// passo 2
await p.click('.passos button >> nth=1');await p.waitForTimeout(150);
await p.fill('#lt','Encunhamento');await p.waitForTimeout(150);const bt=await p.$eval('text=/Aplicar a \\d+/',e=>e.textContent);console.log(bt);
await p.selectOption('#a-obra .box select >> nth=1','pavimento');
await p.click('text=/Aplicar a \\d+/');await p.waitForTimeout(150);
await p.screenshot({path:S+'/gerado/c2.png',fullPage:false});
// setN on first ev item
const ni=await p.$('table.cfg tr.it input.pct');if(ni){await ni.fill('6');await ni.press('Tab');await p.waitForTimeout(100)}
await p.click('.passos button >> nth=3');await p.waitForTimeout(150);await p.screenshot({path:S+'/gerado/c4.png'});
console.log('checks',await p.$$eval('.cks li',e=>e.map(x=>x.textContent)));
// começar do zero
await p.click('.passos button >> nth=0');await p.click('text=Começar do zero');await p.waitForTimeout(150);
await p.fill('table.cfg tr.it input.num','500000');await p.press('table.cfg tr.it input.num','Tab');await p.waitForTimeout(100);
await p.screenshot({path:S+'/gerado/c5.png'});
await p.click('text=Concluir e lançar medições →').catch(()=>{});
await p.evaluate(()=>{OBS.vista='lancar';montaObra()});console.log('kpi zero',await p.$$eval('#a-obra .kp b',e=>e.map(x=>x.textContent)));
await p.evaluate(()=>{OBS.vista='config';OBS.passo=1;montaObra()});await p.click('text=Restaurar exemplo');await p.waitForTimeout(100);
await p.evaluate(()=>{OBS.vista='lancar';montaObra()});console.log('kpi restaurado',await p.$$eval('#a-obra .kp b',e=>e.map(x=>x.textContent)));
const m=await b.newPage({viewport:{width:390,height:844}});await m.goto('file://'+S+'/controle-gerencial-previa.html');await m.evaluate(()=>{abrir();irAba('obra');OBS.vista='config';montaObra()});await m.waitForTimeout(150);console.log('overflow mobile',await m.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
console.log('erros',errs);await b.close()})();
