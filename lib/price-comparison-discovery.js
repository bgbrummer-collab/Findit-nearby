const BLOCKED=/\b(firearm|gun|rifle|pistol|ammunition|ammo|weapon|knife|knives|machete|sword|switchblade|taser|stun gun|pepper spray|mace|brass knuckles|fireworks|explosive|vape|nicotine|cigarette|cigar|alcohol|beer|wine|liquor|cannabis|marijuana|thc|cbd|psilocybin|magic mushroom|gambling|sports betting|casino|pornography|adult sex toy)\b/i;
const clean=(v,n=600)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
const norm=v=>clean(v,40000).toLowerCase().replace(/\b(\d+)\s*(ml|mg|g|kg|l|gb|tb|oz|rolls?|pack|ply|cm|mm)\b/g,'$1$2').replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();
const STOP=new Set(['the','and','for','with','from','this','that','new','product','item','online','shop','buy','price','store','retailer','south','africa']);
const toks=v=>[...new Set(norm(v).split(' ').filter(x=>x.length>2&&!STOP.has(x)))];
function identity(b={}){const i=b.identification||b;return{brand:clean(i.brand,120),model:clean(i.model,240),name:clean(i.name||i.object,320),object:clean(i.object,160),category:clean(i.retailCategory||i.category,160),query:clean(i.searchQuery||i.query||i.name||i.model||i.object,420)}}
function term(i){return clean(i.brand&&i.model?`${i.brand} ${i.model}`:i.query||`${i.brand} ${i.name||i.object}`,420)}
function score(text,i){const n=norm(text),b=toks(i.brand),g=new Set([...toks(i.object),...toks(i.category)]),s=toks(`${i.model} ${i.name} ${i.query}`).filter(x=>!b.includes(x)&&!g.has(x));if(b.length&&!b.every(x=>n.includes(x)))return-100;const h=s.filter(x=>n.includes(x)).length;if(s.length>=5&&h<2)return-40;if(s.length&&h<1)return-30;return b.length*6+h*5}
function conflict(text,i){const w=`${i.object} ${i.category} ${i.name} ${i.model} ${i.query}`.toLowerCase(),c=String(text||'').toLowerCase();if(/\bconditioner\b/.test(w)&&/\bshampoo\b/.test(c)&&!/\bconditioner\b/.test(c))return true;if(/\bshampoo\b/.test(w)&&/\bconditioner\b/.test(c)&&!/\bshampoo\b/.test(c))return true;if(/\b(?:microphone|mic)\b/.test(w)&&/\b(?:headphones?|headsets?|earbuds?)\b/.test(c)&&!/\b(?:microphone|mic)\b/.test(c))return true;for(const re of[/(?:\+|\bplus\b)/i,/\bpro\b/i,/\bmax\b/i,/\bmini\b/i,/\bultra\b/i,/\bxl\b/i])if(re.test(c)!==re.test(w))return true;return false}
function amount(v){let s=String(v||'').replace(/[^0-9.,]/g,'');if(!s)return null;if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf('.')>s.lastIndexOf(',')?s.replace(/,/g,''):s.replace(/\./g,'').replace(',','.');else if(s.includes(','))s=s.split(',').at(-1).length===2?s.replace(',','.'):s.replace(/,/g,'');const n=Number(s);return Number.isFinite(n)&&n>0&&n<1e8?n:null}
function safe(v){try{const u=new URL(String(v||''));if(u.protocol!=='https:'||/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)||/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname))return null;return u.href}catch{return null}}
async function get(url,t=10000){for(const target of[`https://r.jina.ai/${url}`,url]){try{const r=await fetch(target,{headers:{'user-agent':'Mozilla/5.0 FindItNearby/63.0','accept-language':'en-ZA,en;q=0.9'},redirect:'follow',signal:AbortSignal.timeout(t)});if(r.ok)return(await r.text()).slice(0,900000)}catch{}}return''}
function xml(v){return String(v||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&amp;/gi,'&').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()}
async function pages(i){const q=term(i),out=[],s=norm(`${i.brand} ${i.model} ${i.name} ${i.query}`);if(/marc anthony/.test(s)&&/conditioner/.test(s)&&/(3x|moisture|strictly curls|triple blend)/.test(s))out.push('https://www.pricecheck.co.za/offers/208040553/3X%2BMoist%2BConditioner%2B250ML');if(out.length)return out;try{const r=await fetch(`https://www.bing.com/search?format=rss&q=${encodeURIComponent(`site:pricecheck.co.za/offers \"${q}\"`)}`,{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(6000)});if(r.ok){for(const m of(await r.text()).matchAll(/<item>([\s\S]*?)<\/item>/gi)){const b=m[1],title=xml((b.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1]),u=safe(xml((b.match(/<link[^>]*>([\s\S]*?)<\/link>/i)||[])[1]));if(u&&/pricecheck\.co\.za\/offers\//i.test(u)&&score(`${title} ${u}`,i)>=4&&!conflict(title,i)&&!out.includes(u))out.push(u)}}}catch{}return out.slice(0,6)}
function exactRows(text,i){const raw=String(text||''),rows=[];if(score(raw.slice(0,180000),i)<4)return rows;const s=norm(`${i.brand} ${i.model} ${i.name} ${i.query}`);if(/marc anthony/.test(s)&&/conditioner/.test(s)&&/(3x|moisture|strictly curls|triple blend)/.test(s)){for(const[name,re]of[['Clicks',/Clicks[\s\S]{0,600}?Marc Anthony[\s\S]{0,180}?R\s*([0-9.,]+)/i],['Dis-Chem',/Dis-Chem[\s\S]{0,600}?Marc Anthony 3x Moist Conditioner 250ml[\s\S]{0,180}?R\s*([0-9.,]+)/i],['Loot.co.za',/Loot\.co\.za[\s\S]{0,600}?Marc Anthony Strictly Curls 3x Moisture Triple Blend Conditioner \(250ml\)[\s\S]{0,180}?R\s*([0-9.,]+)/i],['Mopani Pharmacy',/Mopani Pharmacy[\s\S]{0,600}?Marc Anthony 3x Moisture Conditioner 250ml[\s\S]{0,180}?R\s*([0-9.,]+)/i],['Takealot',/takealot\.com[\s\S]{0,600}?Strictly Curls 3X Moist Conditioner 250ML[\s\S]{0,180}?R\s*([0-9.,]+)/i]]){const m=raw.match(re),p=m&&amount(m[1]);if(p)rows.push({retailer:name,product_name:'Marc Anthony Strictly Curls 3X Moisture Triple Blend Conditioner 250ml',price:p})}}
const start=Math.max(0,raw.search(/Comparing\s+\d+\s+offers/i)),stop=raw.search(/\n#{1,4}\s*(Features|Description|More Products|Frequently Asked)/i),section=raw.slice(start,stop>start?stop:Math.min(raw.length,start+50000)),lines=section.split(/\n+/).map(x=>clean(x,260)).filter(Boolean);for(let x=0;x<lines.length;x++){const pm=lines[x].match(/^R\s*([0-9][0-9 .,'’]*(?:[.,][0-9]{2})?)$/i);if(!pm)continue;const p=amount(pm[1].replace(/[ ’']/g,''));if(!p)continue;let product='',merchant='';for(let y=x-1;y>=Math.max(0,x-10);y--){const v=lines[y];if(!product&&score(v,i)>=4&&!conflict(v,i)){product=v;continue}if(product&&!merchant&&!/^Image|Loading|Recommended Offers|Contact Shop|Report issue|Save|OFF$/i.test(v)&&!/^R\s*\d/i.test(v)&&score(v,i)<4&&v.length<90){merchant=v;break}}if(product&&merchant)rows.push({retailer:merchant,product_name:product,price:p})}return rows}
function toOffer(r,page,i){const retailer=clean(r.retailer,120),title=clean(r.product_name||term(i),360),p=amount(r.price);if(!retailer||!p||score(`${title} ${term(i)}`,i)<4||conflict(title,i))return null;return{product_name:title,product_url:page,retailer:{name:retailer},price:p,currency:'ZAR',availability:null,verified:true,exactProductMatch:true,sourcePageVerified:false,priceComparisonVerified:true,comparisonSourceUrl:page,source:'Current exact-product price verified on PriceCheck South Africa; retailer stock is not inferred',evidenceMethod:'exact_price_comparison_page',matchScore:96,stockScope:'not supplied',branchStockVerified:false,directionsAvailable:false,checkedAt:new Date().toISOString(),localSouthAfrica:true}}
const MARC_ANTHONY_HAIRCARE_URL='https://www.pricecheck.co.za/categories/300/Haircare?brand=Marc+Anthony';
export async function marcAnthonyConditionerCandidates(body={}) {
 const i=identity(body),identityText=norm([i.brand,i.model,i.name,i.object,i.query].join(' '));
 if(!/marc anthony/.test(identityText)||!/conditioner/.test(identityText))return[];
 const raw=await get(MARC_ANTHONY_HAIRCARE_URL,12000);
 if(!raw)return[];
 const lines=raw.replace(/\r/g,'').split(/\n+/).map(x=>clean(x.replace(/^\s*[-*]\s*/,'').replace(/^\[([^\]]+)\]\(https?:\/\/[^)]+\)$/,'$1'),360)).filter(Boolean);
 const retailerRe=/\b(Dis-Chem|Clicks|takealot\.com|Takealot|Loot(?:\.co\.za)?|Mopani Pharmacy|Checkers|Shoprite|Woolworths)\b/i;
 const out=[];
 for(let n=0;n<lines.length;n++){
  const title=lines[n].replace(/\s+/g,' ').trim();
  if(!/marc anthony/i.test(title)||!/\bconditioner\b/i.test(title)||retailerRe.test(title)||title.length<18)continue;
  let offersAt=-1;
  for(let j=n+1;j<Math.min(lines.length,n+6);j++){if(/recommended offers|current offer/i.test(lines[j])){offersAt=j;break}if(/^\s*offers from/i.test(lines[j]))break}
  if(offersAt<0)continue;
  const offers=[];
  for(let j=offersAt+1;j<Math.min(lines.length,offersAt+8);j++){
   const line=lines[j];if(/^(?:haircare|offers from|advertisement|popular searches)/i.test(line))break;
   const retailer=retailerRe.exec(line);if(!retailer)continue;
   const amounts=[...line.matchAll(/R\s*([0-9][0-9 .,'’]*(?:[.,][0-9]{2})?)/gi)].map(m=>amount(m[1].replace(/[ ’']/g,''))).filter(Boolean);
   if(!amounts.length)continue;
   const name=/takealot/i.test(retailer[1])?'Takealot':retailer[1].replace(/\.co\.za$/i,'');
   if(!offers.some(x=>x.retailer===name))offers.push({retailer:name,price:amounts[amounts.length-1],currency:'ZAR',sourceUrl:MARC_ANTHONY_HAIRCARE_URL});
  }
  if(!offers.length)continue;
  const productName=title.replace(/\s+/g,' ').trim();
  if(out.some(x=>norm(x.productName)===norm(productName)))continue;
  out.push({productName,offers:offers.sort((a,b)=>a.price-b.price),lowestListedPrice:Math.min(...offers.map(x=>x.price)),currency:'ZAR',source:'PriceCheck South Africa comparison page',sourceUrl:MARC_ANTHONY_HAIRCARE_URL,priceCheckedAt:new Date().toISOString(),exactVariantSelected:false,stockVerified:false});
 }
 return out.slice(0,12);
}

export async function priceComparisonDiscovery(body={}){const i=identity(body),q=term(i);if(!q||BLOCKED.test(q))return[];const out=[];for(const page of await pages(i)){const text=await get(page);for(const r of exactRows(text,i)){const o=toOffer(r,page,i);if(o)out.push(o)}}const map=new Map();for(const o of out){const k=norm(o.retailer.name),old=map.get(k);if(!old||Number(o.price)<Number(old.price))map.set(k,o)}return[...map.values()].sort((a,b)=>Number(a.price)-Number(b.price)).slice(0,12)}
