(()=>{
'use strict';
if(window.__finditAiProductInsightsV5)return;window.__finditAiProductInsightsV5=true;
const $=(s,r=document)=>r.querySelector(s);
const esc=(v='')=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();
function state(){try{return window.finditState||window.state||null}catch{return null}}
function identification(){return state()?.result?.identification||{}}
function panel(){const b=$('#fxPanelBody');return b&&/^Product Information$/i.test(b.querySelector('.fx-panel-title')?.textContent?.trim()||'')?b:null}
function key(i){return [i.brand,i.model,i.name,i.object,i.searchQuery,(i.visibleText||[]).join('|')].join('::')}
let cachedKey='',cached=null,pending=null;
function researchBox(body){let g=body.querySelector('.fx-insight-grid');if(!g){g=document.createElement('div');g.className='fx-insight-grid';body.appendChild(g)}return g}
function showLoading(body){researchBox(body).innerHTML='<section class="fx-insight full"><h3>Researching this exact product online…</h3><p>Checking current product pages for useful, product-specific information.</p></section>'}
function showUnavailable(body){researchBox(body).innerHTML='<section class="fx-insight full"><h3>No verified research available yet</h3><p>FindIt could not verify enough exact-product evidence. It will not fill this section with unrelated reviews or guesses.</p></section>'}
function cleanPoint(v){return String(v||'').replace(/^[-*•#>]+\s*/,'').replace(/\[[^\]]+\]\([^\)]+\)/g,'').replace(/https?:\/\/\S+/g,'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim()}
function junk(v){const s=cleanPoint(v),n=norm(s);return !s||s.length<12||/^verified (buyer|purchase)/.test(n)||/trustpilot|customer review|reviewer|shipping|delivery|refund|seller review|return experience/i.test(s)||/^\d{1,2}\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+20\d{2}/i.test(s)||/^[A-Z][a-z]{2,20}$/.test(s)}
function identityTokens(){const i=identification();return [...new Set(norm([i.brand,i.model,i.searchQuery,i.name,i.object].filter(Boolean).join(' ')).split(' ').filter(x=>x.length>3&&!['with','from','this','that','product','item'].includes(x)))]}
function relevant(v){const h=norm(v),t=identityTokens();if(!h||!t.length)return false;return t.filter(x=>h.includes(x)).length>=Math.min(2,t.length)}
function cleanList(a){return [...new Set((Array.isArray(a)?a:[]).map(cleanPoint).filter(x=>!junk(x)&&relevant(x)))].slice(0,4)}
function sources(a){const out=[],seen=new Set();for(const x of Array.isArray(a)?a:[]){const u=x?.url||x?.link||x?.source||'';if(!/^https?:\/\//i.test(u)||seen.has(u))continue;seen.add(u);out.push({title:cleanPoint(x?.title||x?.name||'Source')||'Source',url:u})}return out.slice(0,4)}
function sanitize(d,forced){if(!d)return null;const what=cleanPoint(d.whatItDoes||d.what_it_does||d.description||'').replace(/^Title:.*?Markdown Content:\s*/i,'').slice(0,700),pros=cleanList(d.pros),cons=cleanList(d.cons),src=sources(d.sources||[]);const raw=d.source;if(/^https?:\/\//i.test(raw||''))src.unshift({title:forced?.title||'Retailer source',url:raw});if(forced?.url&&/^https?:\/\//i.test(forced.url)&&!src.some(x=>x.url===forced.url))src.unshift(forced);const cleanSources=sources(src);const cleanWhat=!junk(what)&&relevant(what)&&!/shipping|delivery|refund|buyer/i.test(what)?what:'';if(!cleanWhat&&!pros.length&&!cons.length)return null;return{researched:true,whatItDoes:cleanWhat,pros,cons,sources:cleanSources,bestFor:cleanPoint(d.bestFor||''),standOut:cleanPoint(d.standOut||''),valueVerdict:cleanPoint(d.valueVerdict||'')}}
function verifiedRetailerPrices(){
 const i=identification(),rows=Array.isArray(state()?.offers)?state().offers:[];
 const wanted=norm([i.brand,i.name,i.model,i.searchQuery,i.object].filter(Boolean).join(' '));
 const tokens=wanted.split(' ').filter(x=>x.length>2&&!['the','and','with','from','product','item'].includes(x));
 const out=rows.filter(o=>{
  const title=String(o?.product_name||o?.title||'').trim();
  const retailer=String(o?.retailer?.name||o?.retailer||'').trim();
  const price=Number(o?.price),currency=String(o?.currency||'').toUpperCase();
  if(!title||!retailer||!(price>0)||o?.verified!==true||o?.sourcePageVerified!==true||o?.exactProductMatch===false)return false;
  if(!/^[A-Z]{3}$/.test(currency)||!/^https?:\/\//i.test(String(o?.product_url||o?.url||'')))return false;
  const t=norm(title);
  const matched=tokens.filter(x=>t.includes(x));
  return matched.length>=Math.min(2,tokens.length)&&(!i.brand||t.includes(norm(i.brand)));
 }).sort((a,b)=>Number(a.price)-Number(b.price));
 return out.slice(0,3);
}
function priceHTML(){
 const rows=verifiedRetailerPrices();if(!rows.length)return'';
 return '<section class="fx-insight full" id="fxProductVerifiedPrices"><h3>Verified retailer prices</h3><p>Exact-product prices published by retailer pages and verified by FindIt. Online prices can differ from branch prices.</p><ul>'+rows.map(o=>{
  const retailer=o.retailer?.name||o.retailer||'Retailer',title=o.product_name||o.title||'Exact product',currency=String(o.currency||'ZAR').toUpperCase(),price=Number(o.price),url=o.product_url||o.url;
  let amount;try{amount=new Intl.NumberFormat('en-ZA',{style:'currency',currency}).format(price)}catch{amount=currency+' '+price.toFixed(2)}
  return '<li><strong>'+esc(amount)+' · '+esc(retailer)+'</strong> — '+esc(title)+' · <a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Retailer source</a></li>';
 }).join('')+'</ul></section>';
}
function render(body,d){const src=sources(d.sources);researchBox(body).innerHTML=`${d.whatItDoes?`<section class="fx-insight full"><h3>What it does</h3><p>${esc(d.whatItDoes)}</p></section>`:''}${d.bestFor?`<section class="fx-insight"><h3>Best for</h3><p>${esc(d.bestFor)}</p></section>`:''}${d.standOut?`<section class="fx-insight"><h3>What makes it stand out</h3><p>${esc(d.standOut)}</p></section>`:''}<section class="fx-insight"><h3>Pros</h3>${d.pros?.length?`<ul>${d.pros.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p>No well-supported product-specific strengths found yet.</p>'}</section><section class="fx-insight"><h3>Cons / considerations</h3>${d.cons?.length?`<ul>${d.cons.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p>No well-supported product-specific drawbacks found yet.</p>'}</section>${d.valueVerdict?`<section class="fx-insight full"><h3>Value verdict</h3><p>${esc(d.valueVerdict)}</p></section>`:''}${priceHTML()}${src.length?`<section class="fx-insight full"><h3>Research sources</h3><ul>${src.map(x=>`<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title||'Source')}</a></li>`).join('')}</ul></section>`:''}`}
async function fetchJson(url,body,timeout=18000){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeout);try{const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:c.signal});const d=await r.json().catch(()=>({}));return r.ok?d:null}catch{return null}finally{clearTimeout(t)}}
async function intelFallback(i){const payload={identification:i,query:i.searchQuery||i.name||i.object||'',searchQuery:i.searchQuery||'',name:i.name||i.object||'',object:i.object||'',brand:i.brand||'',model:i.model||'',category:i.retailCategory||i.category||'',retailCategory:i.retailCategory||i.category||'',visibleText:Array.isArray(i.visibleText)?i.visibleText:[]};for(const url of ['/api/product-intelligence-v2','/api/product-intelligence']){const d=await fetchJson(url,payload,url.endsWith('-v2')?22000:18000);if(!d)continue;let os=Array.isArray(d.offers)?d.offers:[];if(window.finditTrustAudit?.filterOffers)os=window.finditTrustAudit.filterOffers(os,i);const best=os.find(o=>o?.research&&(o.research.whatItDoes||o.research.description||o.research.pros?.length||o.research.cons?.length));if(best){const x=sanitize(best.research,{title:best.retailer?.name||best.retailer||'Retailer source',url:best.product_url||best.url||''});if(x)return x}}return null}
async function getResearch(){const i=identification(),k=key(i);if(!String(i.name||i.model||i.object||'').trim())return null;if(cached&&cachedKey===k)return cached;if(pending&&cachedKey===k)return pending;cachedKey=k;pending=(async()=>{const primary=await fetchJson('/api/product-insights',{identification:i,offers:state()?.offers||[]},16000);let d=sanitize(primary);if(!d)d=await intelFallback(i);if(d){cached=d;return d}return null})().finally(()=>{pending=null});return pending}
async function run(){const b=panel();if(!b)return;showLoading(b);const d=await getResearch();const current=panel();if(!current)return;if(d)render(current,d);else showUnavailable(current)}
function reset(){cached=null;cachedKey='';pending=null}
window.addEventListener('click',e=>{if(e.target?.closest?.('#finditExactShell [data-fx="product"]'))setTimeout(run,80)},true);
document.addEventListener('findit:results-rendered',()=>{reset();setTimeout(()=>getResearch(),180)});
document.addEventListener('findit:nearby-updated',()=>{reset();if(panel())setTimeout(run,100)});
document.addEventListener('findit:dashboard-sync',()=>{if(panel())setTimeout(run,80)});
})();
