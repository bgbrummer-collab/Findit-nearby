import test from 'node:test';
import assert from 'node:assert/strict';
import {marcAnthonyConditionerCandidates} from '../lib/price-comparison-discovery.js';
import worker from '../cloudflare/worker.js';
import {readFile} from 'node:fs/promises';

test('broad Marc Anthony conditioner search returns distinct variants and comparison prices without claiming stock',async t=>{
 const page=[
 'Marc Anthony Big Volume Conditioner 250ML',
 'Recommended Offers',
 'Dis-Chem Conditioner 250ML - Big Volume 16:59 R110.00',
 'Clicks Marc Anthony Big Volume Conditioner 250ML 17:02 R200.00',
 'Haircare',
 'Marc Anthony Grow Long Caffeine Ginseng Conditioner - 250ml',
 'Recommended Offers',
 'Dis-Chem Grow Long Caffeine & Ginseng Conditioner 250ML 16:57 R219.99',
 'takealot.com Grow Long Caffeine Ginseng Conditioner - 250ML 17:29 R229.00 R179.00',
 'Haircare',
 'Marc Anthony 3X Moisture Conditioner 250ML',
 'Recommended Offers',
 'Dis-Chem 3X Moist Conditioner 250ML 17:02 R209.99',
 'takealot.com Strictly Curls 3X Moist Conditioner 250ML 17:29 R279.00 R208.00',
 'Haircare'
 ].join('\n');
 t.mock.method(globalThis,'fetch',async input=>String(input).startsWith('https://r.jina.ai/https://www.pricecheck.co.za/categories/300/Haircare')?new Response(page,{status:200}):new Response('',{status:404}));
 const rows=await marcAnthonyConditionerCandidates({brand:'Marc Anthony',name:'Marc Anthony conditioner',object:'conditioner',query:'Marc Anthony conditioner'});
 assert.equal(rows.length,3);
 assert.equal(rows[0].productName,'Marc Anthony Big Volume Conditioner 250ML');
 assert.deepEqual(rows[0].offers.map(x=>[x.retailer,x.price]),[['Dis-Chem',110],['Clicks',200]]);
 assert.equal(rows[1].offers.find(x=>x.retailer==='Takealot').price,179);
 assert.equal(rows[2].lowestListedPrice,208);
 assert.equal(rows.every(x=>x.exactVariantSelected===false&&x.stockVerified===false),true);
 assert.ok(rows.every(x=>x.sourceUrl.includes('pricecheck.co.za')));
});


test('Cloudflare Shopping Planner API attaches non-exact conditioner variants and their listed prices',async t=>{
 const page=[
  'Marc Anthony Big Volume Conditioner 250ML','Recommended Offers',
  'Dis-Chem Conditioner 250ML - Big Volume 16:59 R110.00',
  'Clicks Marc Anthony Big Volume Conditioner 250ML 17:02 R200.00','Haircare',
  'Marc Anthony Grow Long Caffeine Ginseng Conditioner - 250ml','Recommended Offers',
  'Dis-Chem Grow Long Caffeine & Ginseng Conditioner 250ML 16:57 R219.99',
  'takealot.com Grow Long Caffeine Ginseng Conditioner - 250ML 17:29 R229.00 R179.00','Haircare'
 ].join('\n');
 t.mock.method(globalThis,'fetch',async input=>{
  const target=String(input);
  if(target.startsWith('https://r.jina.ai/https://www.pricecheck.co.za/categories/300/Haircare'))return new Response(page,{status:200});
  if(/bing\.com|google\.com|duckduckgo\.com/.test(target))return new Response('<rss/>',{status:200});
  return new Response('',{status:404});
 });
 const response=await worker.fetch(new Request('https://findit.test/api/product-intelligence-v2',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({identification:{brand:'Marc Anthony',name:'Marc Anthony conditioner',object:'conditioner',category:'beauty',searchQuery:'Marc Anthony conditioner'},lat:-25.75,lon:28.19})}),{});
 const data=await response.json();
 assert.equal(data.variantSelectionRequired,true,JSON.stringify(data));
 assert.ok(data.variantCandidates.length>=2);
 assert.ok(data.variantCandidates.some(x=>x.productName.includes('Big Volume')&&x.offers.some(o=>o.retailer==='Dis-Chem'&&o.price===110)));
 assert.ok(data.variantCandidates.every(x=>x.exactVariantSelected===false&&x.stockVerified===false));
});

test('Shopping Planner renders variant choices separately from exact verified retailer offers',async()=>{
 const ui=await readFile(new URL('../shopping-assistant-ui.js',import.meta.url),'utf8');
 const client=await readFile(new URL('../product-intelligence-v2-client.js',import.meta.url),'utf8');
 const sellers=await readFile(new URL('../exact-retailer-fix.js',import.meta.url),'utf8');
 assert.match(ui,/variantCandidates:/);
 assert.match(ui,/data-choose-variant/);
 assert.match(ui,/selectShoppingVariant/);
 assert.match(ui,/Choose an exact product variant/);
 assert.match(client,/Choose the exact conditioner/);
 assert.match(client,/Stock not verified/);
 assert.match(client,/variantSelectionRequired|variantCandidates/);
 assert.match(client,/PriceCheck-listed price/);
 assert.match(client,/retailer page not independently verified/i);
 assert.match(sellers,/PriceCheck-listed prices/);
 assert.match(sellers,/stock not verified/);
});


test('exact South African product lookup returns clearly separated PriceCheck price leads when retailer pages cannot be verified',async t=>{
 const page=[
  'Comparing 4 offers for Marc Anthony Strictly Curls 3X Moisture Triple Blend Conditioner 250ml',
  'Dis-Chem','Marc Anthony 3x Moist Conditioner 250ml','R229.99',
  'Loot.co.za','Marc Anthony Strictly Curls 3x Moisture Triple Blend Conditioner (250ml)','R250.00',
  'Mopani Pharmacy','Marc Anthony 3x Moisture Conditioner 250ml','R199.90',
  'takealot.com','Strictly Curls 3X Moist Conditioner 250ML','R206.00',
  'PriceCheck South Africa'
 ].join('\n');
 t.mock.method(globalThis,'fetch',async input=>{
  const target=String(input);
  if(target.startsWith('https://r.jina.ai/https://www.pricecheck.co.za/offers/208040553/'))return new Response(page,{status:200,headers:{'content-type':'text/plain'}});
  if(target.includes('bing.com/search'))return new Response('<rss/>',{status:200,headers:{'content-type':'application/xml'}});
  return new Response('',{status:404});
 });
 const response=await worker.fetch(new Request('https://findit.test/api/product-intelligence-v2',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({identification:{brand:'Marc Anthony',name:'Marc Anthony Strictly Curls Triple Blend Conditioner 250ml',model:'Strictly Curls Triple Blend',object:'conditioner',category:'beauty',retailCategory:'beauty',searchQuery:'Marc Anthony Strictly Curls 3X Moisture Triple Blend Conditioner 250ml',requiresModelConfirmation:false},lat:-25.75,lon:28.19})}),{});
 const data=await response.json();
 const lead=(data.priceComparisonOffers||[]).find(x=>x.retailer?.name==='Mopani Pharmacy');
 assert.ok(lead,JSON.stringify(data));
 assert.equal(lead.price,199.9);
 assert.equal(lead.currency,'ZAR');
 assert.equal(lead.priceComparisonVerified,true);
 assert.equal(lead.sourcePageVerified,false);
 assert.equal(lead.availability,null);
 assert.ok(data.priceComparisonOffers.length>=4,JSON.stringify(data.priceComparisonOffers));
 assert.equal((data.offers||[]).some(x=>x.retailer?.name==='Mopani Pharmacy'),false,'comparison evidence must not be promoted to a verified retailer page');
});
