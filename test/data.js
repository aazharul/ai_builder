const S=require('./server.js');(async()=>{const [s,u]=await S.serve(),b=await S.open(),p=await b.newPage({viewport:{width:1360,height:900}});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&!/404|ERR_/.test(m.text())&&console.log('CON',m.text()));
const shot=(n,f)=>p.screenshot({path:'shots/'+n+'.png',fullPage:!!f});
await p.goto(u+'#data');await p.waitForTimeout(700);await shot('d0');
await p.click('[data-dp=sample]');await p.waitForTimeout(200);await shot('d1');await p.click('#s-file [data-dp=next]');await p.waitForTimeout(200);await p.evaluate(()=>document.querySelector('.work,#view').scrollTop+=0);await shot('d2');console.log(await p.locator('.nums').innerText(),'|',await p.locator('.fixes').innerText());
await p.locator('#s-file .pair [data-k=new]').first().click();await p.click('#s-file [data-dp=next]');await p.waitForTimeout(150);await shot('d3');await p.click('[data-dp=commit]');await p.waitForTimeout(200);console.log(await p.locator('.list').innerText(),await p.locator('.hub').innerText());
for(const d of ['his','convertai','convertai','billing']){await p.click(`#src-${d} [data-dp=event]`);await p.waitForTimeout(80);console.log(d,await p.locator('.said').innerText())}
await p.click('#src-abha [data-dp=on]');for(const _ of [1,2]){await p.click('#src-abha [data-dp=event]');console.log('abha',await p.locator('.said').innerText())}
await p.click('#src-his [data-dp=down]');await p.locator('#s-src').scrollIntoViewIfNeeded();await p.waitForTimeout(200);await shot('d4');await p.locator('#s-who').scrollIntoViewIfNeeded();await shot('d5');
await p.goto(u+'#app-sample-beds');await p.waitForTimeout(700);await shot('d6');await p.goto(u+'#data');await p.click('[data-dp=undo]');await p.waitForTimeout(200);console.log('undone',await p.locator('.hub').innerText());
require('fs').writeFileSync('/tmp/own.csv','Patient Name,Sex,Contact No,Aadhaar,Consultant\nREAL PERSON,F,1,2,3\n');await p.setInputFiles('#ownfile','/tmp/own.csv');await p.waitForTimeout(300);console.log(await p.locator('.map').innerText());
await b.close();s.close()})().catch(e=>{console.log(e.message);process.exit(1)})
