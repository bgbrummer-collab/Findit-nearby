import test from 'node:test';
import assert from 'node:assert/strict';
import {marcAnthonyConditionerCandidates} from '../lib/price-comparison-discovery.js';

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
 ].join('\\n');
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
