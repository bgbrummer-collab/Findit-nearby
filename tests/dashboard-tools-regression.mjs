import { chromium } from 'playwright';

const URL=process.env.FINDIT_URL||'http://127.0.0.1:4173/';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1280,height:900}});
let failures=0;
let slowProductInsights=false;
const pass=m=>console.log('[PASS]',m);
const fail=(m,e='')=>{failures++;console.error('[FAIL]',m,e||'')};
async function check(name,fn){try{await fn();pass(name)}catch(e){fail(name,e?.message||e);await page.evaluate(()=>{const s=document.querySelector('#fxStableModal');if(s){s.classList.add('hidden');s.setAttribute('aria-hidden','true')}const c=document.querySelector('#fxCommerceSafeModal');if(c){c.hidden=true;c.setAttribute('aria-hidden','true')}}).catch(()=>{})}}
const testOffer={retailer:{name:'Test Retailer'},product_name:"Nike Air Force 1 '07 Low White",product_url:'https://example.com/nike-air-force-1-07-low-white',price:1999,currency:'ZAR',availability:'in_stock',verified:true,sourcePageVerified:true,exactProductMatch:true,branchStockVerified:false};

await page.route('**/api/product-insights**',async r=>{if(slowProductInsights)await new Promise(res=>setTimeout(res,4000));await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({researched:true,whatItDoes:'A low-top lifestyle sneaker.',pros:['Durable leather upper.'],cons:['Can feel firm during break-in.']})})});
await page.route('**/api/product-intelligence-v2**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,offers:[testOffer]})}));
await page.route('**/api/product-intelligence**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,offers:[]})}));
await page.route('**/api/assistant**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,answer:'This is a test answer.'})}));

await page.addInitScript(()=>localStorage.setItem('findit_premium_beta','1'));
await page.goto(URL,{waitUntil:'domcontentloaded',timeout:30000});
await page.waitForSelector('#finditExactShell',{state:'visible',timeout:30000});
await page.waitForFunction(()=>typeof window.finditDashboardAction==='function',{timeout:10000});
await page.evaluate((offer)=>{
  const s=window.finditState||window.state||{};
  window.finditState=s;
  s.result={identification:{name:"Nike Air Force 1 '07 Low",brand:'Nike',model:"Air Force 1 '07 Low",object:'sneaker',category:'footwear',retailCategory:'footwear',searchQuery:"Nike Air Force 1 '07 Low white",userConfirmed:true}};
  s.stores=[{name:'Nike',distanceKm:4.7,address:'Pretoria',branchStockVerified:false},{name:'Totalsports',distanceKm:2.5,address:'Pretoria',branchStockVerified:false}];
  s.offers=[offer];
  window.productIntelligence={...(window.productIntelligence||{}),offers:[offer]};
  document.dispatchEvent(new CustomEvent('findit:dashboard-sync'));
},testOffer);

await check('settings restores multiple working controls',async()=>{
  await page.locator('#finditExactShell [data-fx="settings"]').click();
  const body=page.locator('#fxStableBody');
  const text=await body.innerText();
  for(const label of ['Search radius','Store sorting','Verified price & stock checks','Refresh current results','Update my location','Reset settings'])if(!text.includes(label))throw Error(`missing ${label}`);
  await page.selectOption('#fxStableRadius','15');
  await page.selectOption('#fxStableSort','closest');
  await page.uncheck('#fxStableAutoVerify');
  await page.click('#fxStableApplySettings');
  const saved=await page.evaluate(()=>({radius:localStorage.getItem('finditRadius'),sort:localStorage.getItem('finditStoreSort'),auto:localStorage.getItem('finditAutoVerify'),stateRadius:(window.finditState||window.state)?.radius}));
  if(saved.radius!=='15'||saved.sort!=='closest'||saved.auto!=='0'||Number(saved.stateRadius)!==15)throw Error(JSON.stringify(saved));
  await page.locator('.fx-stable-close').click();
});

await check('Product Information opens and renders researched content',async()=>{
  await page.locator('#finditExactShell [data-fx="product"]:visible').first().click();
  await page.waitForSelector('#fxStableResearch');
  await page.waitForFunction(()=>document.querySelector('#fxStableResearch')?.textContent?.includes('A low-top lifestyle sneaker.'),{timeout:5000});
  const text=await page.locator('#fxStableBody').innerText();
  if(!text.includes('Product Information')||!text.includes('Pros')||!text.includes('Cons / considerations'))throw Error(text);
  await page.locator('.fx-stable-close').click();
});

await check('closing Product Information during slow research leaves dashboard responsive',async()=>{
  slowProductInsights=true;
  await page.locator('#finditExactShell [data-fx="product"]:visible').first().click({timeout:3000});
  await page.waitForSelector('#fxStableModal:not(.hidden)',{timeout:2000});
  await page.locator('.fx-stable-close').click({timeout:1500});
  await page.waitForFunction(()=>document.querySelector('#fxStableModal')?.classList.contains('hidden'),{timeout:1500});
  const started=Date.now();
  await page.locator('#finditExactShell [data-fx="settings"]:visible').first().click({timeout:1500});
  await page.waitForFunction(()=>document.querySelector('#fxStableBody')?.textContent?.includes('Search radius'),{timeout:1500});
  if(Date.now()-started>2500)throw Error(`dashboard took ${Date.now()-started}ms after closing Product Information`);
  await page.locator('.fx-stable-close').click({timeout:1500});
  slowProductInsights=false;
});

await check('reopening Product Information after cancellation starts fresh research',async()=>{
 await page.locator('#finditExactShell [data-fx="product"]:visible').first().click({timeout:3000});
 await page.waitForFunction(()=>document.querySelector('#fxStableResearch')?.textContent?.includes('Exact-product web research loaded.'),null,{timeout:8000});
 if(!(await page.locator('#fxStableResearch').innerText()).includes('A low-top lifestyle sneaker.'))throw Error('Reopened research reused an aborted request');
 await page.locator('.fx-stable-close').click({timeout:1500});
});

await check('Compare Prices renders verified exact commerce evidence and stays in-app',async()=>{
  const before=page.url();
  await page.locator('#finditExactShell [data-fx="compare"]:visible').first().click({noWaitAfter:true,timeout:3000});
  await page.waitForFunction(()=>document.querySelector('#fxOnlinePrices')?.textContent?.includes('Test Retailer'),{timeout:7000});
  if(page.url()!==before)throw Error(`Compare navigated away from FindIt: ${before} -> ${page.url()}`);
  const text=await page.locator('#fxCommerceSafeBody').innerText();
  if(!text.includes('Compare Prices')||!/R\s?1[,.]?999/.test(text.replace(/ /g,' ')))throw Error(text);
  await page.locator('.fx-commerce-safe-close').click({noWaitAfter:true,timeout:1500});
  await page.waitForFunction(()=>document.querySelector('#fxCommerceSafeModal')?.hidden===true,{timeout:1500});
  const started=Date.now();
  await page.locator('#finditExactShell [data-fx="settings"]:visible').first().click({noWaitAfter:true,timeout:1500});
  await page.waitForFunction(()=>document.querySelector('#fxStableBody')?.textContent?.includes('Search radius'),{timeout:1500});
  if(Date.now()-started>2500)throw Error(`dashboard took ${Date.now()-started}ms after closing Compare Prices`);
  await page.locator('.fx-stable-close').click({noWaitAfter:true,timeout:1500});
});

await check('Live Stock renders verified online stock separately from branch stock',async()=>{
  const before=page.url();
  const live=page.locator('#finditExactShell [data-fx="stock"]:visible').first();
  await live.waitFor({state:'visible',timeout:5000});
  await live.click({noWaitAfter:true,timeout:3000});
  await page.waitForFunction(()=>document.querySelector('#fxStockRows')?.textContent?.includes('Test Retailer'),{timeout:7000});
  if(page.url()!==before)throw Error(`Live Stock navigated away from FindIt: ${before} -> ${page.url()}`);
  const text=await page.locator('#fxCommerceSafeBody').innerText();
  if(!text.includes('Live Stock')||!text.toLowerCase().includes('in stock'))throw Error(text);
  if(/Verified in stock at this branch/i.test(text))throw Error('branch stock was inferred from online stock');
  await page.locator('.fx-commerce-safe-close').click({noWaitAfter:true,timeout:1500});
  await page.waitForFunction(()=>document.querySelector('#fxCommerceSafeModal')?.hidden===true,{timeout:1500});
});

await check('Ask FindIt uses the polished primary action and returns an answer',async()=>{
  await page.locator('#finditExactShell [data-fx="assistant"]:visible').first().click({noWaitAfter:true,timeout:3000});
  const bg=await page.locator('#fxAskSend').evaluate(el=>getComputedStyle(el).backgroundImage);
  if(!/gradient/i.test(bg))throw Error(`button is not styled: ${bg}`);
  await page.fill('#fxAskQuestion','What is this?');
  await page.click('#fxAskSend',{noWaitAfter:true});
  await page.waitForFunction(()=>document.querySelector('#fxAskAnswer')?.textContent?.includes('test answer'),{timeout:5000});
});

await browser.close();
if(failures)process.exit(1);
console.log('FINDIT_DASHBOARD_TOOLS_REGRESSION_PASS');