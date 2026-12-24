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
const errors=[]
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-webgl','--disable-background-networking']})
 const context=await browser.newContext({viewport:{width:1440,height:960},reducedMotion:'reduce'})
 await context.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
 page=await context.newPage()
 page.setDefaultTimeout(12000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,250))})
 const record=page.getByTestId('record')
 const read=async()=>JSON.parse(await record.getAttribute('data-record'))
 const go=async(name,path)=>{
  await Promise.all([page.waitForURL('**/'+path),page.getByRole('button',{name:new RegExp(name)}).first().click()])
  await record.waitFor()
 }
 const submit=async()=>{
  await Promise.all([page.waitForEvent('load'),page.getByRole('button',{name:'Save invoice'}).click()])
  await record.waitFor()
 }
 const compare=async(c)=>{
  assert.deepEqual(await read(),c)
  assert.equal(await record.getAttribute('data-snapshot'),c.hash)
  assert.equal(Number(await record.getAttribute('data-cash')),c.expected)
  assert.equal(Number(await record.getAttribute('data-customers')),c.district)
  const actual=(await record.innerText()).replaceAll('\u00a0',' ')
  for(const item of [c.id,c.source,c.date,c.hash])assert.ok(actual.includes(item),item)
  if(c.lang==='en'){
   const format=v=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'EGP'}).format(v/100)
   for(const value of [c.amount,c.expected,c.safety,c.closing,c.district])assert.ok(actual.includes(format(value).replaceAll('\u00a0',' ')),format(value))
   assert.equal(await page.getByTestId('reconciled').textContent(),format(c.expected))
  }
 }
 await page.goto(url+'/')
 const first=await read()
 assert.equal(first.id,'AR-A-49')
 assert.equal(first.closing,7000000)
 await page.locator('[name=source]').fill('DOC-49-R2')
 await page.getByRole('button',{name:/THIRVIVE Universe/}).click()
 await page.getByRole('alert').waitFor()
 assert.equal(await page.locator('[name=source]').inputValue(),'DOC-49-R2')
 await submit()
 const second=await read()
 assert.equal(second.source,'DOC-49-R2')
 assert.equal(second.closing,first.closing)
 assert.notEqual(second.hash,first.hash)
 await go('THIRVIVE Universe','universe/evidence')
 await compare(second)
 await page.reload()
 await compare(second)
 await go('THIRVIVE Professional','professional/workspace/data')
 assert.deepEqual(await read(),second)
 await page.getByRole('button',{name:'New invoice'}).click()
 for(const [k,v] of Object.entries({source:'DOC-NEW-45',id:'AR-NEW',label:'Customer test',day:'45',amount:'123.45'}))await page.locator('[name='+k+']').fill(v)
 await submit()
 const added=await read()
 assert.equal(added.expected,-3487655)
 assert.equal(added.safety,-3500000)
 assert.equal(added.closing,7012345)
 await page.screenshot({path:'artifacts/Professional.png'})
 await go('THIRVIVE Universe','universe/evidence')
 await compare(added)
 await page.screenshot({path:'artifacts/Universe.png',animations:'disabled'})
 await page.getByRole('button',{name:'العربية',exact:true}).last().click()
 await go('THIRVIVE Professional','professional/workspace/data')
 assert.deepEqual(await read(),{...added,lang:'ar'})
 await page.waitForFunction(()=>document.documentElement.dir==='rtl')
 await go('THIRVIVE Universe','universe/evidence')
 await compare({...added,lang:'ar'})
 await page.waitForFunction(()=>document.documentElement.dir==='rtl')
 await page.goto(url+'/')
 await page.waitForURL('**/universe/evidence')
 await compare({...added,lang:'ar'})
 assert.deepEqual(errors,[])
 console.log('PASS document edit, draft guard, reload, create, daily reconciliation, round trip, RTL, preference',JSON.stringify(added))
 await writeFile('artifacts/results.json',JSON.stringify({first,second,added,errors},null,2))
} catch(e){
 console.error(page?.url(),(await page?.locator('body').innerText())?.slice(0,650))
 await page?.screenshot({path:'artifacts/failure.png'})
 throw e
} finally{await browser?.close();server.close()}
