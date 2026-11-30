import { chromium } from 'playwright';
const BASE=process.env.FINDIT_URL||'http://127.0.0.1:4173/';
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1365,height:900}});
await context.addInitScript(()=>localStorage.setItem('findit_premium_beta','1'));
const page=await context.newPage();
const offers=[
 {retailer:{name:'Loot.co.za'},product_name:'Marc Anthony Strictly Curls 3x Moisture Triple Blend Conditioner (250ml)',price:200,currency:'ZAR',availability:null,product_url:'https://www.loot.co.za/product/marc-anthony-conditioner',verified:true,sourcePageVerified:true,exactProductMatch:true,matchScore:92},
 {retailer:{name:'Dis-Chem'},product_name:'Marc Anthony Strictly Curls 3 x Moisture Triple Blend Conditioner 250ml',price:229.99,currency:'ZAR',availability:null,product_url:'https://www.dischem.co.za/marc-anthony-conditioner',verified:true,sourcePageVerified:true,exactProductMatch:true,matchScore:92},
 {retailer:{name:'PriceCheck'},product_name:'Marc Anthony Strictly Curls Triple Blend Conditioner',price:null,currency:'ZAR',availability:null,product_url:'https://www.pricecheck.co.za/offers/example',verified:true,sourcePageVerified:true,exactProductMatch:true,matchScore:96},
 {retailer:{name:'Amazon South Africa'},product_name:'Marc Anthony Strictly Curls Conditioner',price:null,currency:'ZAR',availability:null,product_url:'https://www.amazon.co.za/example',verified:true,sourcePageVerified:true,exactProductMatch:true,matchScore:92}
];
const priceLeads=[{retailer:{name:'Clicks'},product_name:'Marc Anthony Strictly Curls Triple Blend Conditioner 250ml',price:230,currency:'ZAR',priceComparisonVerified:true,sourcePageVerified:false,comparisonSourceUrl:'https://www.pricecheck.co.za/offers/example'}];
await page.route('**/api/product-insights?**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({researched:true,whatItDoes:'A moisturising conditioner made for curly hair that adds slip and helps reduce frizz.',pros:['Adds moisture to dry curls.','Provides slip for easier detangling.','Helps improve manageability and shine.'],cons:['Rich conditioning may feel heavy on some fine hair types.'],bestFor:'Dry or frizz-prone curly hair',standOut:'Marula oil, coconut and shea butter blend',sources:[{title:'Marc Anthony',url:'https://marcanthony.com/products/strictly-curls-conditioner'}]})}));
await page.route('**/api/product-intelligence-v2**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,matched:true,exactMatchVerified:true,offers,priceComparisonOffers:priceLeads})}));
await page.route('**/api/product-intelligence**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,matched:true,exactMatchVerified:true,offers})}));
await page.goto(BASE,{waitUntil:'domcontentloaded',timeout:35000});
await page.waitForSelector('#finditExactShell',{state:'visible',timeout:15000});
await page.waitForFunction(()=>window.__finditDashboardRetailerRelevance===true&&window.__finditCompareStockReliability===true&&window.__finditProductInfoClickFix===true,{timeout:15000});
await page.evaluate(({offers,priceLeads})=>{
 const i={name:'Marc Anthony Strictly Curls Triple Blend Conditioner 250ml',brand:'Marc Anthony',model:'Strictly Curls Triple Blend',object:'conditioner',category:'beauty',retailCategory:'beauty',searchQuery:'Marc Anthony Strictly Curls Triple Blend Conditioner 250ml',summary:'A yellow squeeze tube of Marc Anthony Strictly Curls Triple Blend Conditioner, 250ml.',features:['yellow tube','squeeze tube','hair conditioner'],visibleText:['MARC ANTHONY','STRICTLY CURLS','Triple Blend CONDITIONER','Marula, Coconut + Shea','8.4 fl. oz. | 250 ml'],confidence:.97,exactIdentityVerified:true};
 window.finditState=window.finditState||{};
 window.finditState.result={identification:i};window.finditState.offers=offers;
 window.finditState.stores=[{name:'Clicks',distanceKm:2.1,address:'Pretoria',branchStockVerified:false,branchPriceVerified:false},{name:'Woolworths',distanceKm:2.4,address:'Pretoria',branchStockVerified:false,branchPriceVerified:false},{name:'Dis-Chem',distanceKm:5.6,address:'Pretoria',branchStockVerified:false,branchPriceVerified:false},{name:'Makro',distanceKm:7.8,address:'Pretoria',branchStockVerified:false,branchPriceVerified:false}];
 window.productIntelligence={offers,priceComparisonOffers:priceLeads};
 document.dispatchEvent(new CustomEvent('findit:results-rendered',{detail:{result:window.finditState.result}}));document.dispatchEvent(new CustomEvent('findit:dashboard-sync'));document.dispatchEvent(new CustomEvent('findit:nearby-updated'));
},{offers,priceLeads});
await page.waitForTimeout(350);
console.log('PRODUCT_INFO_TEST_OFFERS',JSON.stringify(await page.evaluate(()=>({offers:window.finditState?.offers?.map(o=>({retailer:o.retailer?.name||o.retailer,price:o.price,verified:o.verified,sourcePageVerified:o.sourcePageVerified,exact:o.exactProductMatch})),windowOffers:window.productIntelligence?.offers?.length,requiresModelConfirmation:window.finditState?.result?.identification?.requiresModelConfirmation,clickFixReady:window.__finditProductInfoClickFixReady}))));
const product=page.locator('#finditExactShell [data-fx="product"]').filter({visible:true}).first();
await product.click();
await page.waitForFunction(()=>/What it does/i.test(document.querySelector('#fxStableBody')?.innerText||'')&&/Adds moisture/i.test(document.querySelector('#fxStableBody')?.innerText||''),null,{timeout:7000});
let txt=await page.locator('#fxStableBody').innerText();
if(!/Pros/i.test(txt)||!/Cons \/ considerations/i.test(txt)||!/curly hair/i.test(txt))throw Error(`Product info incomplete: ${txt.slice(0,700)}`);
if(!/Best verified online price/i.test(txt)||!/Loot\.co\.za/i.test(txt)||!/R\s?200/i.test(txt))throw Error(`Verified exact-product price missing from Product Information: ${txt.slice(0,900)}`);
await page.locator('#fxStableModal .fx-stable-close').click();
const leadPage=await context.newPage();
await leadPage.route('**/api/product-insights?**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({researched:true,whatItDoes:'A moisturising conditioner made for curly hair that adds slip and helps reduce frizz.',pros:['Adds moisture to dry curls.','Provides slip for easier detangling.'],cons:['Rich conditioning may feel heavy on some fine hair types.'],bestFor:'Dry or frizz-prone curly hair',standOut:'Marula oil, coconut and shea butter blend',sources:[{title:'Marc Anthony',url:'https://marcanthony.com/products/strictly-curls-conditioner'}]})}));
await leadPage.route('**/api/product-intelligence-v2**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,offers:[],priceComparisonOffers:priceLeads})}));
await leadPage.route('**/api/product-intelligence**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,offers:[],priceComparisonOffers:priceLeads})}));
await leadPage.goto(BASE,{waitUntil:'domcontentloaded',timeout:35000});
await leadPage.waitForSelector('#finditExactShell',{state:'visible',timeout:15000});
await leadPage.waitForFunction(()=>window.__finditProductInfoClickFix===true,{timeout:15000});
await leadPage.evaluate(({priceLeads})=>{
 const i={name:'Marc Anthony Strictly Curls Triple Blend Conditioner 250ml',brand:'Marc Anthony',model:'Strictly Curls Triple Blend',object:'conditioner',category:'beauty',retailCategory:'beauty',searchQuery:'Marc Anthony Strictly Curls Triple Blend Conditioner 250ml',confidence:.97,exactIdentityVerified:true,userConfirmed:true};
 window.finditState=window.finditState||window.state||{};
 window.finditState.result={identification:i};
 window.finditState.offers=[];
 window.productIntelligence={offers:[],priceComparisonOffers:priceLeads};
 document.dispatchEvent(new CustomEvent('findit:results-rendered',{detail:{result:window.finditState.result}}));
 document.dispatchEvent(new CustomEvent('findit:dashboard-sync'));
},{priceLeads});
const leadProduct=leadPage.locator('#finditExactShell [data-fx="product"]').filter({visible:true}).first();
await leadProduct.click();
await leadPage.waitForFunction(()=>/PriceCheck-listed price/i.test(document.querySelector('#fxStableResearch')?.textContent||''),null,{timeout:12000});
const leadText=await leadPage.locator('#fxStableResearch').innerText();
if(!/PriceCheck-listed price/i.test(leadText)||!/not independently verified at retailer/i.test(leadText)||!/Clicks/i.test(leadText)||!/R\s*230/i.test(leadText))throw Error('PriceCheck price lead was missing or overstated: '+leadText);
if(/Best verified online price/i.test(leadText))throw Error('PriceCheck comparison lead was incorrectly labelled as a verified retailer price');
await leadPage.locator('#fxStableModal .fx-stable-close').click();
await leadPage.close();

const compare=page.locator('#finditExactShell [data-fx="compare"],#finditExactShell [data-fxnav="compare"]').filter({visible:true}).first();
await compare.click({noWaitAfter:true,timeout:3000});
await page.waitForFunction(()=>/Loot\.co\.za/i.test(document.querySelector('#fxCommerceSafeBody')?.innerText||''),null,{timeout:7000});
await page.waitForFunction(()=>/Clicks/i.test(document.querySelector('#fxPriceLeads')?.textContent||'')&&/230/i.test(document.querySelector('#fxPriceLeads')?.textContent||''),null,{timeout:7000});
txt=await page.locator('#fxCommerceSafeBody').innerText();
if(!/Compare Prices/i.test(txt)||!/R\s?200[,.]00/i.test(txt)||!/R\s?229[,.]99/i.test(txt))throw Error(`Real prices missing: ${txt.slice(0,900)}`);
if(/(^|\n)R\s*0[,.]00(\n|$)/i.test(txt))throw Error(`Unknown price rendered as zero: ${txt.slice(0,900)}`);
if(!/Price not published/i.test(txt)||!/PriceCheck/i.test(txt))throw Error('Unpriced exact listings are not labelled honestly');
if(!/Nearby retailers/i.test(txt)||!/Dis-Chem/i.test(txt)||!/Branch stock unknown/i.test(txt))throw Error('Truthful nearby retailer context missing');
if(!/PriceCheck comparison listings/i.test(txt)||!/not independently verified/i.test(txt)||!/stock is not verified/i.test(txt))throw Error('PriceCheck leads were not clearly separated from direct retailer prices');
await page.locator('#fxCommerceSafeModal .fx-commerce-safe-close').click();
await page.waitForFunction(()=>document.querySelector('#fxCommerceSafeModal')?.hidden===true,{timeout:1500});

const stock=page.locator('#finditExactShell [data-fx="stock"],#finditExactShell [data-fx="nearby"]').filter({hasText:'Live Stock'}).first();
await stock.click({noWaitAfter:true,timeout:3000});
await page.waitForFunction(()=>/No retailer currently publishes a trustworthy online stock signal/i.test(document.querySelector('#fxStockStatus')?.textContent||''),null,{timeout:7000});
txt=await page.locator('#fxCommerceSafeBody').innerText();
if(!/Live Stock/i.test(txt)||!/No retailer currently publishes a trustworthy online stock signal/i.test(txt))throw Error(`Stock truthfulness missing: ${txt.slice(0,700)}`);
if(/Verified in stock at this branch/i.test(txt))throw Error('Branch stock was fabricated');
await page.locator('#fxCommerceSafeModal .fx-commerce-safe-close').click();
await page.waitForFunction(()=>document.querySelector('#fxCommerceSafeModal')?.hidden===true,{timeout:1500});
await page.waitForTimeout(200);
const firstStore=await page.locator('#fxStoreList .fx-store b').first().innerText();
if(firstStore!=='Dis-Chem')throw Error(`Dashboard did not prioritize a nearby retailer that actually lists the exact product: ${firstStore}`);
const best=await page.locator('#fxBestPrice').innerText();
if(!/200/.test(best)||/^R\s*0(?:[,.]00)?$/i.test(best.trim()))throw Error(`Best verified price wrong: ${best}`);
console.log('PRICE_STOCK_PRODUCT_INFO_REGRESSION_PASS',JSON.stringify({best,firstStore}));
await browser.close();