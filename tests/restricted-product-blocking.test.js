import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/worker.js';

test('restricted product searches are blocked before external discovery',async t=>{
 let fetchCalls=0;
 t.mock.method(globalThis,'fetch',async()=>{fetchCalls++;return new Response('',{status:404})});
 const call=async(path,body)=>worker.fetch(new Request('https://findit.test'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),{});
 const typed=await call('/api/search',{query:'prescription medication'});
 assert.equal(typed.status,403);
 const info=await call('/api/product-insights',{identification:{name:'anabolic steroid supplement',brand:'Example',category:'supplement'}});
 assert.equal(info.status,403);
 const compare=await call('/api/product-intelligence-v2',{identification:{name:'pesticide concentrate',brand:'Example',category:'garden'}});
 assert.equal(compare.status,403);
 const nearby=await call('/api/nearby',{lat:-25.75,lon:28.19,identification:{name:'pesticide concentrate',category:'garden'}});
 assert.equal(nearby.status,403);
 assert.equal(fetchCalls,0,'blocked queries must not trigger external lookups');
});
