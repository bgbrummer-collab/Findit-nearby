import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/worker.js';
import {manufacturerResearchUrls} from '../lib/manufacturer-product-information.js';

// The live Cloudflare worker must expose verified model facts and concrete buying guidance.
test('TP-Link TL-WA850RE Product Information uses exact manufacturer facts and source links', async t => {
 const url='https://www.tp-link.com/za/home-networking/range-extender/tl-wa850re/';
 const html=[
 '<html><head><title>TL-WA850RE | 300Mbps Wi-Fi Range Extender | TP-Link South Africa</title></head><body>',
 '<h1>TL-WA850RE 300Mbps Wi-Fi Range Extender</h1>',
 '<p>TP-Link range extender connects to your router wirelessly, strengthening and expanding its signal into areas it cannot reach on its own.</p>',
 '<p>Range Extender mode boosts wireless signal to previously unreachable or hard-to-wire areas.</p>',
 '<p>Ethernet port allows the Extender to function as a wireless adapter to connect wired devices.</p>',
 '<p>Tether App allows easy access and management using any mobile device.</p>',
 '<p>5 signal lights show the strength of signal that TL-WA850RE receives from the existing router.</p>',
 '<p>Working Modes | Range Extender/Access Point</p>',
 '<p>1 x 10/100Mbps Ethernet Port (RJ45)</p>',
 '<p>Wireless Standards | IEEE 802.11n, IEEE 802.11g, IEEE 802.11b</p>',
 '<p>Frequency | 2.4~2.4835GHz</p>',
 '<p>Signal Rate | 11n: Up to 300Mbps (dynamic)</p>',
 '<p>Max. Power Consumption | About 3W</p>',
 '<p>Dimensions | 110.0 x 65.8 x 75.2mm</p>',
 '</body></html>'
 ].join('\n');
 t.mock.method(globalThis,'fetch',async input=>{
  const target=String(input);
  if(target===url)return new Response(html,{status:200});
  return new Response('<html><body>No matching results.</body></html>',{status:200});
 });
 const response=await worker.fetch(new Request('https://findit.test/api/product-insights',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({identification:{brand:'TP-Link',model:'TL-WA850RE',name:'TP-Link TL-WA850RE Wi-Fi range extender',object:'Wi-Fi range extender',category:'electronics',searchQuery:'TP-Link TL-WA850RE Wi-Fi range extender'}})}),{});
 const data=await response.json();
 assert.deepEqual(manufacturerResearchUrls({brand:'TP-Link',model:'TL-WA850RE',name:'TP-Link TL-WA850RE Wi-Fi range extender'}),[url]);
 assert.equal(data.researched,true,JSON.stringify(data));
 assert.match(data.whatItDoes,/extends its 2.4 GHz Wi-Fi coverage/i);
 assert.ok(data.pros.some(x=>/Tether app/i.test(x)),JSON.stringify(data.pros));
 assert.ok(data.pros.length>=3,JSON.stringify(data.pros));
 assert.ok(data.pros.some(x=>/Ethernet port/i.test(x)));
 assert.ok(data.cons.some(x=>/does not provide 5 GHz/i.test(x)));
 assert.ok(data.cons.some(x=>x.includes('10/100 Mbps')));
 assert.match(data.bestFor,/2.4 GHz Wi-Fi router signal/i);
 assert.match(data.standOut,/signal-strength lights|Tether app/i);
 assert.match(data.valueVerdict,/not a match for 5 GHz or Gigabit networking/i);
 assert.ok(data.specifications.some(x=>x.name==='Maximum signal rate'&&/300 Mbps/.test(x.value)&&x.sourceUrl===url));
 assert.ok(data.specifications.some(x=>x.name==='Ethernet port'&&x.value.includes('10/100 Mbps')));
 assert.ok(data.sources.some(x=>x.url===url));
});
