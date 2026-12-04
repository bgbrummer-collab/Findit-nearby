import { chromium } from 'playwright';
import fs from 'node:fs';

const URL=process.env.FINDIT_URL||'https://findit-nearby.vercel.app/';
const img='/tmp/findit-marc-user-value.jpg';
fs.writeFileSync(img,Buffer.from(fs.readFileSync('tests/user-images/marc-anthony.jpg.b64','utf8').trim(),'base64'));

const browser=await chromium.launch({headless:true});
const ctx=await browser.newContext({viewport:{width:1440,height:900},geolocation:{latitude:-25.7479,longitude:28.2293},permissions:['geolocation']});
const page=await ctx.newPage();
page.setDefaultTimeout(120000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const api=[];page.on('response',r=>{if(/\/api\/(product-insights|product-intelligence-v2)/.test(r.url()))api.push([r.status(),r.url()])});
const fail=m=>{throw new Error(m)};
async function closeModal(){
  const stable=page.locator('#fxStableModal .fx-stable-close').first();
  if(await stable.count()&&await stable.isVisible().catch(()=>false))await stable.click({force:true}).catch(()=>{});
  const commerce=page.locator('#fxCommerceSafeModal .fx-commerce-safe-close').first();
  if(await commerce.count()&&await commerce.isVisible().catch(()=>false))await commerce.click({force:true}).catch(()=>{});
  await page.keyboard.press('Escape').catch(()=>{});
  await page.waitForTimeout(100);
}
async function openAction(a){await closeModal();const el=page.locator(`#finditExactShell [data-fx="${a}"]:visible,#finditExactShell [data-fxnav="${a}"]:visible`).first();if(!await el.count())fail(`missing ${a} action`);await el.click({force:true});await page.waitForTimeout(250)}
async function commerceText(){
  const safe=page.locator('#fxCommerceSafeModal:not([hidden]) #fxCommerceSafeBody');
  if(await safe.count()&&await safe.isVisible().catch(()=>false))return safe.innerText();
  return page.locator('#fxStableBody').innerText();
}

await page.goto(URL,{waitUntil:'domcontentloaded',timeout:60000});
await page.waitForSelector('#finditExactShell',{state:'visible'});
await page.evaluate(()=>localStorage.setItem('findit_premium_beta','1'));
await page.reload({waitUntil:'domcontentloaded'});
await page.waitForSelector('#finditExactShell',{state:'visible'});
await page.locator('#finditExactShell [data-location-direct]').click();
await page.waitForFunction(()=>Number.isFinite(Number(window.finditState?.coords?.lat)));
await page.locator('#photo').setInputFiles(img);
await page.waitForTimeout(300);
await page.locator('#fxSearchNow').click();
await page.waitForFunction(()=>/Search complete\./i.test(document.querySelector('#fxStatus')?.textContent||''),null,{timeout:120000});
const ident=await page.evaluate(()=>window.finditState?.result?.identification||{});
if(!/marc anthony/i.test(`${ident.brand} ${ident.name} ${ident.model}`))fail(`wrong product identity ${JSON.stringify(ident)}`);
if(ident.exactIdentityVerified!==true||ident.requiresModelConfirmation===true)fail(`visible Marc Anthony label was not source-confirmed as an exact product: ${JSON.stringify(ident)}`);
console.log('REAL_IDENTITY_OK',JSON.stringify({name:ident.name,brand:ident.brand,model:ident.model,query:ident.searchQuery}));
const commerceDiagnostics=await page.evaluate(()=>({requiresModelConfirmation:window.finditState?.result?.identification?.requiresModelConfirmation,exactIdentityVerified:window.finditState?.result?.identification?.exactIdentityVerified,offers:(window.finditState?.offers||[]).map(o=>({retailer:o.retailer?.name||o.retailer,title:o.product_name||o.title,price:o.price,currency:o.currency,verified:o.verified,sourcePageVerified:o.sourcePageVerified,exact:o.exactProductMatch,url:o.product_url||o.url})),priceComparisonOffers:(window.productIntelligence?.priceComparisonOffers||[]).map(o=>({retailer:o.retailer?.name||o.retailer,title:o.product_name,price:o.price,currency:o.currency,priceComparisonVerified:o.priceComparisonVerified,sourcePageVerified:o.sourcePageVerified,source:o.comparisonSourceUrl||o.product_url})),diagnostics:window.productIntelligence?.discoveryDiagnostics,commerceMessage:window.productIntelligence?.message||window.productIntelligence?.error}));
console.log('LIVE_COMMERCE_DIAGNOSTICS',JSON.stringify(commerceDiagnostics));


await openAction('product');
await page.waitForFunction(()=>/Exact-product web research loaded\./i.test(document.querySelector('#fxStableResearch')?.textContent||''),null,{timeout:70000});
const product=await page.locator('#fxStableResearch').innerText();
if(!/What it does/i.test(product)||!/Pros/i.test(product)||!/Cons|considerations/i.test(product))fail(`missing product sections: ${product}`);
if(!/moist|curl|detang|frizz/i.test(product))fail(`product information is still generic: ${product}`);
if(!/Best for/i.test(product)||!/Stand-out point/i.test(product))fail(`product information lacks useful buying context: ${product}`);
if(/Exact-product research could not be loaded|conservative guidance/i.test(product))fail(`fallback shown despite live research: ${product}`);
if(/professional-grade|salon-quality|accessible pricing/i.test(product))fail(`ungrounded marketing language leaked into product information: ${product}`);
if(!/R\s*\d/i.test(product)||!/Clicks|Dis-Chem|Takealot|Loot|Mopani/i.test(product))fail(`South African retailer price evidence not used in Product Information: ${product}`);
if(!/Best verified online price|PriceCheck-listed price/i.test(product))fail(`Product Information did not label the price evidence correctly: ${product}`);
console.log('REAL_PRODUCT_INFO_OK',product.replace(/\s+/g,' ').slice(0,900));

await openAction('compare');
await page.waitForFunction(()=>{const t=(document.querySelector('#fxOnlinePrices')?.textContent||'')+(document.querySelector('#fxPriceLeads')?.textContent||'');return /Clicks|Dis-Chem|Takealot|Loot|Mopani/i.test(t)&&/R\s*\d+/i.test(t)},null,{timeout:90000});
let compare=await commerceText();
if(/R\s*0(?:[,.]00)?\b/i.test(compare))fail(`zero price shown: ${compare}`);
if(!/Clicks|Dis-Chem|Takealot|Loot|Mopani/i.test(compare))fail(`no South African retailer in comparison: ${compare}`);
if(/PriceCheck comparison listings/i.test(compare)&&(!/not independently verified/i.test(compare)||!/stock is not verified/i.test(compare)))fail(`PriceCheck leads were overstated: ${compare}`);
if(!/R\s*\d/i.test(compare))fail(`no ZAR price evidence in comparison: ${compare}`);
if(/US\$|JOD|Walgreens|CVS|Wellnessbetter|Curlthecurls/i.test(compare))fail(`foreign commerce displaced local results: ${compare}`);
if(/Refreshing exact retailer pages/i.test(compare))fail(`stale refreshing status remained after local results rendered: ${compare}`);
console.log('REAL_COMPARE_OK',compare.replace(/\s+/g,' ').slice(0,1000));

await openAction('stock');
await page.waitForFunction(()=>/In stock online|Out of stock online|Pre-order online|No verified stock evidence is available yet/i.test(document.querySelector('#fxCommerceSafeBody')?.textContent||document.querySelector('#fxStableBody')?.textContent||''),null,{timeout:90000});
const stock=await commerceText();
if(/In stock online|Out of stock online|Pre-order online/i.test(stock)&&!/Clicks|Takealot|Dis-Chem|Loot/i.test(stock))fail(`stock status missing its retailer: ${stock}`);
if(/No verified stock evidence is available yet/i.test(stock)&&/in stock/i.test(stock))fail(`stock panel contradicted its no-evidence status: ${stock}`);
if(!/branch stock|branch/i.test(stock))fail(`branch-vs-online stock distinction missing: ${stock}`);
if(/verified in stock at this branch/i.test(stock))fail(`branch stock was invented: ${stock}`);
if(/US\$|JOD|Walgreens|CVS|Wellnessbetter|Curlthecurls/i.test(stock))fail(`foreign stock displaced local results: ${stock}`);
console.log('REAL_STOCK_OK',stock.replace(/\s+/g,' ').slice(0,1000));

const state=await page.evaluate(()=>({offers:(window.finditState?.offers||[]).map(o=>({retailer:o.retailer?.name||o.retailer,title:o.product_name||o.title||'',price:o.price,currency:o.currency,availability:o.availability,verified:o.verified,sourcePageVerified:o.sourcePageVerified,exact:o.exactProductMatch,branch:o.branchStockVerified,url:o.product_url||o.url})),priceLeads:(window.productIntelligence?.priceComparisonOffers||[]).map(o=>({retailer:o.retailer?.name||o.retailer,title:o.product_name,price:o.price,currency:o.currency,priceComparisonVerified:o.priceComparisonVerified,sourcePageVerified:o.sourcePageVerified,url:o.comparisonSourceUrl||o.product_url})),stores:(window.finditState?.stores||[]).map(s=>({name:s.name,distance:s.distanceKm,branch:s.branchStockVerified,stock:s.stockStatus||s.stock||s.availability||null}))}));
const priced=state.offers.filter(o=>Number(o.price)>0&&o.verified===true&&o.sourcePageVerified===true&&o.exact!==false);
const leads=state.priceLeads.filter(o=>Number(o.price)>0&&String(o.currency).toUpperCase()==='ZAR'&&o.priceComparisonVerified===true&&o.sourcePageVerified===false);
if(!priced.some(o=>String(o.currency).toUpperCase()==='ZAR')&&!leads.length)fail(`no direct verified price or clearly sourced ZAR comparison lead reached UI state: ${JSON.stringify(state)}`);
if(state.offers.some(o=>/\bshampoo\b/i.test(`${o.title} ${o.url}`)&&!/\bconditioner\b/i.test(`${o.title} ${o.url}`)))fail(`wrong product type reached actual UI state: ${JSON.stringify(state.offers)}`);
if(state.stores.some(s=>s.branch!==true&&/^(in_stock|out_of_stock|preorder|backorder)$/i.test(String(s.stock||''))))fail(`unverified branch stock reached UI state: ${JSON.stringify(state.stores)}`);
if(errors.length)fail(`page errors: ${errors.join(' | ')}`);
if(api.some(([s])=>s>=500))fail(`5xx product API response: ${JSON.stringify(api)}`);
console.log('LIVE_USER_VALUE_PASS',JSON.stringify({url:URL,verifiedPrices:priced.length,priceLeads:leads.length,offers:state.offers.length,stores:state.stores.length,apiCalls:api.length}));
await browser.close();
