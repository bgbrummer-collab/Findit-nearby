import {chromium} from 'playwright';
import fs from 'node:fs';
const base=process.env.FINDIT_URL||'http://127.0.0.1:4173/';
const browser=await chromium.launch({headless:true});
try{
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:1000}});
  const typedQueries=[];
  await page.route('**/api/**',async route=>{
   const path=new URL(route.request().url()).pathname;
   let body={offers:[],stores:[],researched:false};
   if(path==='/api/search'){
    const headers=route.request().headers();
    const raw=route.request().postData()||'';
    if(String(headers['content-type']||'').includes('application/json')){
     const input=JSON.parse(raw||'{}');typedQueries.push(input.query||'');
     body={identification:{name:input.query,searchQuery:input.query,object:'conditioner',userConfirmed:true}};
    }else{
     body={identification:{name:'Marc Anthony conditioner',brand:'Marc Anthony',object:'conditioner',color:'Yellow packaging',visibleText:['Yellow packaging'],model:'',requiresModelConfirmation:false,confidence:0.85,suggestedLabel:'Marc Anthony Strictly Curls 3X Moisture Triple Blend Conditioner'},code:'PHOTO_PARTIALLY_IDENTIFIED',message:'Confirm the exact label.'};
    }
   }
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  });
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
  await page.locator('#photo').setInputFiles({name:'conditioner.jpg',mimeType:'image/jpeg',buffer:Buffer.from(fs.readFileSync('tests/user-images/marc-anthony.jpg.b64','utf8').trim(),'base64')});
  await page.locator('#fxSearchNow').click();
  await page.locator('#fxPhotoRecovery').waitFor({state:'visible',timeout:15000});
  await page.locator('#finditExactShell button[data-fx="product"]:visible').first().click();
  await page.locator('#fxStableModal:not(.hidden)').waitFor({state:'visible',timeout:10000});
  const text=await page.locator('#fxStableBody').innerText();
  if(!text.includes('Exact model not confirmed yet')||!text.includes('general product-type overview only'))throw Error('Partial identity was not clearly marked as unconfirmed');
  if(!text.includes('Marc Anthony')||!text.includes('conditioner')||!text.includes('Yellow packaging'))throw Error('Supported brand, product type or visible evidence was lost');
  if(!text.includes('What it does')||!text.includes('General product-type overview'))throw Error('Useful general product-type information was not shown');
  if(text.includes('Best verified online price')||text.includes('Verified online availability')||text.includes('PriceCheck-listed price'))throw Error('Unconfirmed identity exposed exact-product commerce claims');
  const state=await page.evaluate(()=>({userConfirmed:window.finditState?.result?.identification?.userConfirmed,requiresModelConfirmation:window.finditState?.result?.identification?.requiresModelConfirmation,exactIdentityVerified:window.finditState?.result?.identification?.exactIdentityVerified}));
  if(state.userConfirmed===true||state.exactIdentityVerified===true)throw Error('Partial photo identity was incorrectly marked as confirmed');
  if(typedQueries.length)throw Error('An uncertain label was submitted without user confirmation');
  console.log('PARTIAL_IDENTITY_PRODUCT_INFO_PASS',width);
  await page.close();
 }

 const exactPage=await browser.newPage({viewport:{width:1280,height:900},geolocation:{latitude:-25.75,longitude:28.19},permissions:['geolocation']});
 await exactPage.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  let body={ok:true,offers:[],stores:[],researched:false};
  if(path==='/api/search')body={identification:{name:'Marc Anthony Strictly Curls Triple Blend Conditioner 250ml',brand:'Marc Anthony',model:'Strictly Curls Triple Blend',object:'conditioner',category:'beauty',retailCategory:'beauty',searchQuery:'Marc Anthony Strictly Curls Triple Blend Conditioner 250ml',visibleText:['MARC ANTHONY','STRICTLY CURLS','TRIPLE BLEND CONDITIONER','250ml'],confidence:.93,requiresModelConfirmation:false,userConfirmed:false}};
  if(path==='/api/product-insights')body={researched:true,whatItDoes:'A conditioner for curly hair.',pros:['Helps condition curly hair.'],cons:[],sources:[{title:'Marc Anthony Strictly Curls Triple Blend Conditioner 250ml',url:'https://marcanthony.com/products/strictly-curls-triple-blend-conditioner'}]};
  if(path==='/api/product-intelligence-v2')body={ok:true,offers:[],retailerStatus:[],webRetailers:[]};
  if(path==='/api/nearby')body={ok:true,stores:[],message:'No nearby stores found in this test.'};
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 await exactPage.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
 await exactPage.locator('#photo').setInputFiles({name:'marc-anthony.jpg',mimeType:'image/jpeg',buffer:Buffer.from(fs.readFileSync('tests/user-images/marc-anthony.jpg.b64','utf8').trim(),'base64')});
 await exactPage.locator('#search').evaluate(el=>el.click());
 await exactPage.waitForFunction(()=>/Search complete\./i.test(document.querySelector('#fxStatus')?.textContent||''),null,{timeout:30000});
 await exactPage.waitForFunction(()=>{const i=window.finditState?.result?.identification||{};return i.exactIdentityVerified===true||Boolean(window.finditExactIdentityDiagnostic?.reason)},null,{timeout:5000});
 const exactState=await exactPage.evaluate(()=>window.finditState?.result?.identification||{});
 if(exactState.exactIdentityVerified!==true)throw Error('Visible label and matching product source did not verify the exact model: '+JSON.stringify({exactState,diagnostic:await exactPage.evaluate(()=>window.finditExactIdentityDiagnostic)}));
 if(!Array.isArray(exactState.exactIdentityEvidence)||!exactState.exactIdentityEvidence.some(x=>/source matches/i.test(x)))throw Error('Exact identity evidence did not record the source match');
 console.log('LABEL_SOURCE_EXACT_IDENTITY_PASS');
 await exactPage.close();
}finally{await browser.close()}