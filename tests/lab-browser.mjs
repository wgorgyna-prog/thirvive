import {server} from '../serve.mjs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {once} from 'node:events'
await mkdir('artifacts',{recursive:true})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port
let browser,page
const errors=[],calls=[]
const gl=process.env.LAB_WEBGL==='1'
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,
  args:gl?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:['--disable-webgl']})
 const context=await browser.newContext({viewport:gl?{width:1180,height:820}:{width:1500,height:960},deviceScaleFactor:gl?0.75:1,reducedMotion:'reduce'})
 await context.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
 page=await context.newPage()
 page.setDefaultTimeout(gl?60000:15000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400))})
 page.on('response',res=>{if(res.url().endsWith('/decision'))calls.push(res.status())})
 const panel=page.getByTestId('decision')
 async function read(){
  await panel.waitFor()
  const result=JSON.parse(await panel.getAttribute('data-result'))
  assert.ok(result.verified&&result.run)
  const label=await panel.innerText()
  assert.ok(label.includes(result.codes.join(' + ')))
  return result
 }
 async function click(name,path){
  await Promise.all([page.waitForURL('**/'+path),page.getByRole('button',{name}).first().click()])
 }
 const p=()=>click(/THIRVIVE Professional/,'professional/lab')
 const u=()=>click(/THIRVIVE Universe/,'universe/lab')
 async function toggle(id){
  const before=await read()
  await page.getByTestId(id).click()
  await page.waitForFunction(id=>{const x=document.querySelector('[data-testid=decision]');return x&&JSON.parse(x.dataset.result).decisionId!==id},before.decisionId)
  return read()
 }
 async function shot(name){
  if(gl){
   await page.locator('canvas').first().waitFor()
   await page.waitForTimeout(1800)
   assert.equal(await page.locator('canvas').first().evaluate(c=>!!c.getContext('webgl2')),true)
  }
  await panel.evaluate(el=>{let p=el.parentElement;while(p){if(p.scrollHeight>p.clientHeight)p.scrollTop=0;p=p.parentElement}})
  await page.screenshot({path:'artifacts/'+name+(gl?'-3D':'')+'.png',animations:'disabled'})
 }
 if(process.env.LAB_FRAMING==='1'){
  await page.goto(url+'/professional/lab')
  await read()
  await toggle('delay')
  await toggle('funding')
  await shot('Professional-framing')
  const inspector=await page.locator('aside').boundingBox()
  const cards=await page.locator('.tw-card').evaluateAll(els=>els.map(e=>({l:e.getBoundingClientRect().left,r:e.getBoundingClientRect().right})))
  assert.equal(cards.length,3)
  assert.ok(cards.every(c=>c.l>220&&c.r<=inspector.x),JSON.stringify({cards,inspector}))
  assert.deepEqual(errors,[])
  console.log('PASS three-world framing',cards)
 }else{
 if(gl){
  // Verify each native scene independently before the full round trip.
  for(const name of ['professional','universe']){
   await page.goto(url+'/'+name+'/lab?quality=low')
   await read()
   await shot(name+'-base')
   console.log('Rendered',name)
  }
 }
 await page.goto(url+'/professional/workspace/data')
 await click('Decision Lab','professional/lab')
 const initial=await read()
 assert.deepEqual(initial.codes,['A','B','C'])
 assert.equal(initial.gap,1000000)
 await click(/Return to invoices/,'professional/workspace/data')
 await page.getByRole('button',{name:'New invoice'}).click()
 for(const [k,v] of Object.entries({source:'DOC-40',id:'AR-CHANGE',label:'Delta',day:'40',amount:'10000.25'}))await page.locator('[name='+k+']').fill(v)
 await Promise.all([page.waitForEvent('load'),page.getByRole('button',{name:'Save invoice'}).click()])
 const record=JSON.parse(await page.getByTestId('record').getAttribute('data-record'))
 await click(/THIRVIVE Universe/,'universe/evidence')
 assert.deepEqual(JSON.parse(await page.getByTestId('record').getAttribute('data-record')),record)
 await page.getByTestId('record').getByRole('button',{name:'Decision Lab'}).click()
 await page.waitForURL('**/universe/lab')
 const changed=await read()
 assert.equal(changed.snapshotHash,record.hash)
 assert.notEqual(changed.snapshotHash,initial.snapshotHash)
 assert.equal(changed.gap,0)
 assert.equal(changed.worst,3000025)
 await p()
 assert.deepEqual(await read(),changed)
 const delayed=await toggle('delay')
 assert.equal(delayed.gap,1000000)
 assert.equal(delayed.stress.path[39],2000000)
 await u()
 assert.deepEqual(await read(),delayed)
 const funded=await toggle('funding')
 assert.deepEqual(funded.codes,['A','B','C','F'])
 assert.equal(funded.worst,3500000)
 await page.getByRole('button',{name:'Select for review'}).click()
 await page.getByRole('slider',{name:'Shared day'}).fill('41')
 await page.locator('[data-day="41"]').first().waitFor()
 await shot('Universe-Lab')
 await p()
 assert.deepEqual(await read(),funded)
 assert.equal(await panel.getAttribute('data-selected'),funded.decisionId)
 assert.equal(await panel.getAttribute('data-day'),'41')
 await shot('Professional-Lab')
 await page.reload()
 assert.deepEqual(await read(),funded)
 await page.getByRole('button',{name:'Language'}).click()
 await u()
 assert.deepEqual(await read(),funded)
 await page.waitForFunction(()=>document.documentElement.dir==='rtl')
 assert.equal(await panel.getAttribute('data-selected'),funded.decisionId)
 await shot('Universe-Lab-AR')
 await p()
 assert.deepEqual(await read(),funded)
 await page.waitForFunction(()=>document.documentElement.dir==='rtl')
 await shot('Professional-Lab-AR')
 await toggle('funding')
 assert.equal(await panel.getAttribute('data-selected'),'')
 assert.ok(calls.length>=8&&calls.every(x=>x===200))
 assert.deepEqual(errors,[])
 await writeFile('artifacts/lab-results.json',JSON.stringify({initial,changed,delayed,funded,errors,calls},null,2))
 console.log('PASS',gl?'WebGL':'fallback','invoice → changed plan → robust → financed → review → refresh → RTL round trip · day 41',funded.decisionId,calls.length)
 }
}catch(e){
 console.error(page?.url(),calls,(await page?.locator('body').innerText())?.slice(-680))
 await page?.screenshot({path:'artifacts/lab-failure.png',timeout:5000}).catch(()=>{})
 throw e
}finally{await browser?.close();server.close()}
