import {boundedSettled} from './bounded-tasks.js';
import {boundedResponseText} from './bounded-response.js';
import {marketRetailers,marketLabel,offerMarket} from './retailer-markets.js';
import {authorizedRetailerCatalogue} from './authorized-retailer-catalogue.js';
import {selectDiscoveryCandidates,productCandidateKey} from './discovery-candidates.js';
import {specializedProductFamily} from './specialized-product-routing.js';
import {selectComparablePrice,priceComparisonIssue} from './offer-comparison.js';
import {categoryWords} from './category-words.js';
import {normalizeProductQuantities} from './product-quantities.js';
import {validGtin} from './public-barcode-catalogue.js';
import {publicHttpsUrl,fetchPublicProductPage} from './public-product-page.js';
import {productPagePriceConditions} from './product-description-specs.js';
import {selectedVariantInventory} from './selected-variant-inventory.js';
import {shopifyPageProduct} from './shopify-page-product.js';
import {wooProductData} from './public-woo-products.js';
import { nativeRetailerUrls } from './native-retailer-discovery.js';
import {photoVariantNeedsConfirmation} from './photo-retailer-variants.js';
const BLOCKED = /\b(firearm|gun|rifle|pistol|ammunition|ammo|weapon|knife|knives|machete|sword|switchblade|taser|stun gun|pepper spray|mace|brass knuckles|fireworks|explosive|vape|nicotine|cigarette|cigar|alcohol|beer|wine|liquor|cannabis|marijuana|thc|cbd|psilocybin|magic mushroom|gambling|sports betting|casino|pornography|adult sex toy|sex toy|vibrator|dildo|sex doll|bdsm gear|prescription medication|prescription drug|controlled substance|opioid|benzodiazepine|cocaine|heroin|methamphetamine|meth|mdma|ecstasy|lsd|ketamine|fentanyl|crack cocaine|recreational drug|illicit drug|drug paraphernalia|steroid|anabolic steroid|hormone supplement|diet pill|laxative|pseudoephedrine|dnp diet pill|poison|pesticide|toxin|radioactive material|chemical weapon|cbrn|spyware|malware|keylogger|wiretap|surveillance device|hidden camera)\b/i;
const clean=(v,n=700)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
const norm=v=>normalizeProductQuantities(clean(v,50000)).toLowerCase().replace(/['’]/g,'').replace(/\bheadphones?\b/g,'headset').replace(/\b(?:rowing machines?|indoor rowers?)\b/g,'rower').replace(/\bglucometers?\b/g,'blood glucose meter').replace(/(\d)\s*[x×]\s*(?=\d)/gi,'$1 ').replace(/&amp;/g,' and ').replace(/\b(\d+)\s*(ml|mg|g|kg|l|gb|tb|oz|rolls?|pack|ply|cm|mm|inch|inches)\b/g,'$1$2').replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();
const STOP=new Set(['the','and','for','with','from','this','that','new','product','item','online','shop','buy','model','official','sale','price','store','retailer','south','africa','available','stock']);
const toks=v=>[...new Set(norm(v).split(' ').filter(x=>x.length>2&&!STOP.has(x)))];
const now=()=>new Date().toISOString();
const TRUSTED_DOMAINS=new Set('pricecheck.co.za takealot.com dischem.co.za clicks.co.za mopanipharmacy.co.za loot.co.za makro.co.za game.co.za incredible.co.za hificorp.co.za computermania.co.za amazon.co.za amazon.com amazon.co.uk ebay.com ebay.co.uk ubuy.za.com checkers.co.za pnp.co.za shoprite.co.za woolworths.co.za builders.co.za leroymerlin.co.za buco.co.za mica.co.za sportscene.co.za totalsports.co.za jdsports.co.za bash.com superbalist.com nike.com adidas.co.za autotrader.co.za cars.co.za webuycars.co.za ford.co.za'.split(' '));
function trustedRetailerHost(value){const h=String(value||'').toLowerCase().replace(/\.$/,'');return [...TRUSTED_DOMAINS].some(d=>h===d||h.endsWith('.'+d));}
const BAD_HOST=/^(?:localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|::1$)|google\.|bing\.com$|duckduckgo\.com$|facebook\.|instagram\.|tiktok\.|pinterest\.|reddit\.|youtube\.|youtu\.be$|x\.com$|twitter\.|linkedin\.|gstatic\.|googleusercontent\./i;
const NON_COMMERCE=/wikipedia\.|wikihow\.|medium\.com$|blogspot\.|wordpress\.com$|quora\.com$|stackexchange\.|stackoverflow\.|news\.|bbc\.|cnn\.|reuters\.|nytimes\.|theguardian\./i;

function ident(b={}){const i=b.identification||b;return{identificationMethod:clean(i.identificationMethod,100),userConfirmed:i.userConfirmed===true||i.userConfirmed==='true',requiresModelConfirmation:i.requiresModelConfirmation===true||i.requiresModelConfirmation==='true',brand:clean(i.brand,120),model:clean(i.model,280),name:clean(i.name||i.object,380),object:clean(i.object,200),category:clean(i.retailCategory||i.category,180),barcode:clean(i.barcode||i.gtin||i.ean,32),size:clean(i.size,80),color:clean(i.color||i.colour,80),searchQuery:clean(i.searchQuery||i.query||i.name||i.model||i.object,560),visibleText:Array.isArray(i.visibleText)?i.visibleText.map(x=>clean(x,160)).filter(Boolean).slice(0,12):[],features:Array.isArray(i.features)?i.features.map(x=>clean(x,160)).filter(Boolean).slice(0,12):[]}}
function query(i){return clean(i.searchQuery||[i.brand,i.model,i.name||i.object,i.size,i.color,i.barcode].filter(Boolean).join(' '),560)}
function family(i){const specialized=specializedProductFamily(i);if(specialized)return specialized;const s=norm(`${i.category} ${i.object} ${i.name} ${i.brand} ${i.model}`);if(categoryWords(/\b(?:dressing|coffee|dining|bedside) tables?\b/,s))return'furniture';if(categoryWords(/\b(?:drill|hammer|screwdriver|wrench|spanner)\b|\bbosch\s+(?:professional\s+)?(?:gsb|gsr)\b/,s))return'hardware';if(categoryWords(/microphone|guitar|ukulele|violin|piano|synth(?:esi[sz]er)?|\btuners?\b|metronome|musical instrument|audio interface/,s))return'music';if(categoryWords(/\b(car|vehicle|sedan|coupe|hatchback|suv|bakkie|pickup|motorcycle|mustang)\b/,s))return'vehicle';if(categoryWords(/mouse|keyboard|monitor|printer|tablet|router|webcam|appliance|fridge|microwave|air fryer|washing machine|vacuum|toaster|kettle|oven|microphone|headphone|headset|earbud|speaker|phone|smartphone|cellphone|earphone|laptop|computer|electronics|camera|television|charger|adapter|cable|usb|sony wh ?1000xm\d/,s))return'electronics';if(categoryWords(/topical cream|medicated cream|antihistamine cream|cream tube|skin care|skincare|deodorant|anti[ -]?perspirant|personal care|conditioner|shampoo|\bhair\b|beauty|cosmetic|\bskin\b|perfume|fragrance|lotion|body wash/,s))return'beauty';if(categoryWords(/shoe|sneaker|footwear|trainer|boot|air force|air max/,s))return'footwear';if(categoryWords(/toilet paper|tissue|detergent|household|grocer(?:y|ies)?|food|drink|coca cola|beverage|cereal|corn flakes|coffee|biscuits/,s))return'household';if(categoryWords(/clothing|apparel|jeans|shirt|trousers|\bdress(?:es)?\b/,s))return'clothing';if(categoryWords(/toy|lego|building blocks|puzzle|board game/,s))return'toys';if(categoryWords(/furniture|bookcase|bookshelf|bookshelves|sofa|(?:arm)?chair|wardrobe|mattress/,s))return'furniture';if(categoryWords(/drill|tool|hardware|paint|hammer|wrench|spanner|fastener|bearing|gasket|\bbosch\s+(?:professional\s+)?(?:gsb|gsr)\b/,s))return'hardware';if(categoryWords(/stationery|pencil|\bpens?\b|notebook|calculator/,s))return'stationery';if(categoryWords(/bag|pouch|case|wallet|luggage|backpack/,s))return'bags';if(categoryWords(/kitchen|cookware|utensil|mug|plate|pan|pot/,s))return'home';return'general'}
export function mergeRetailerStatusRows(sellerStatus=[],baseStatus=[],limit=20){
 const exact=Array.isArray(sellerStatus)?sellerStatus:[],candidates=(Array.isArray(baseStatus)?baseStatus:[]).filter(x=>!exact.some(y=>norm(y?.name)===norm(x?.name)));
 const max=Math.max(1,Math.min(40,Number(limit)||20)),reserve=Math.min(candidates.length,max),exactSlots=Math.max(0,max-reserve);
 const ordered=[...exact.slice(0,exactSlots),...candidates,...exact.slice(exactSlots)],seen=new Set(),rows=[];
 for(const row of ordered){const key=norm(row?.name);if(!key||seen.has(key))continue;seen.add(key);rows.push(row);if(rows.length>=max)break}
 return rows;
}
function retailerStatus(i,country='ZA'){if(country!=='ZA')return marketRetailers(country);const m={pet:[['Petworld','https://petworld.co.za/'],['Central Vet Midwater','https://centralvet.co.za/'],['Absolute Pets','https://www.absolutepets.com/']],medical:[['Clicks','https://clicks.co.za/'],['Dis-Chem','https://www.dischem.co.za/']],fitness:[['Fitness Network','https://www.fitnessnetwork.co.za/'],['MiFitness','https://mifitness.co.za/']],music:[['Marshall Music','https://www.marshallmusic.co.za/'],['Bothners','https://bothners.co.za/'],['Music Connection','https://musicconnection.co.za/']],clothing:[['Bash','https://bash.com/'],['Superbalist','https://www.superbalist.com/']],toys:[['Toys R Us','https://www.toysrus.co.za/'],['Takealot','https://www.takealot.com/']],furniture:[['Mr Price Home','https://www.mrphome.com/'],['Decofurn','https://www.decofurnsa.co.za/'],['Weylandts','https://www.weylandts.co.za/']],beauty:[['Clicks','https://www.clicks.co.za/'],['Dis-Chem','https://www.dischem.co.za/'],['Takealot','https://www.takealot.com/']],footwear:[['Nike','https://www.nike.com/za/'],['Sportscene','https://www.sportscene.co.za/'],['Totalsports','https://www.totalsports.co.za/'],['JD Sports','https://www.jdsports.co.za/'],['Bash','https://bash.com/']],electronics:[['Incredible Connection','https://www.incredible.co.za/'],['Game','https://www.game.co.za/'],['Makro','https://www.makro.co.za/'],['Takealot','https://www.takealot.com/']],household:[['Checkers','https://www.checkers.co.za/'],['Pick n Pay','https://www.pnp.co.za/'],['Shoprite','https://www.shoprite.co.za/'],['Woolworths','https://www.woolworths.co.za/'],['Makro','https://www.makro.co.za/']],hardware:[['Builders','https://www.builders.co.za/'],['Leroy Merlin','https://www.leroymerlin.co.za/'],['BUCO','https://www.buco.co.za/'],['Mica','https://www.mica.co.za/'],['Game','https://www.game.co.za/'],['Makro','https://www.makro.co.za/']],vehicle:[...(/\bford\b/i.test(`${i.brand} ${i.name} ${i.searchQuery}`)?[['Ford South Africa','https://www.ford.co.za/']]:[]),['AutoTrader','https://www.autotrader.co.za/'],['Cars.co.za','https://www.cars.co.za/'],['WeBuyCars','https://www.webuycars.co.za/']],stationery:[['PNA','https://www.pna.co.za/'],['Waltons','https://www.waltons.co.za/'],['Takealot','https://www.takealot.com/']],bags:[['Takealot','https://www.takealot.com/'],['Bash','https://bash.com/'],['Superbalist','https://www.superbalist.com/']],home:[['Woolworths','https://www.woolworths.co.za/'],['Makro','https://www.makro.co.za/'],['Takealot','https://www.takealot.com/']],general:[['Takealot','https://www.takealot.com/'],['Makro','https://www.makro.co.za/'],['PriceCheck','https://www.pricecheck.co.za/']]};return(family(i)==='clothing'&&/\blevi(?:s)?\b/.test(norm(i.name+' '+i.brand))?[['Levi’s South Africa','https://www.levi.co.za/'],...m.clothing]:m[family(i)]||m.general).map(([name,searchUrl])=>({name,searchUrl,exactProductMatch:false,stockVerified:false,branchStockVerified:false,directionsAvailable:false,status:'candidate_retailer'}))}
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'').toLowerCase()}catch{return''}};
function safe(v){if(!publicHttpsUrl(v))return null;try{const u=new URL(String(v||''));const h=u.hostname.toLowerCase();if(u.protocol!=='https:'||u.username||u.password||u.port||h.startsWith('[')||!h||BAD_HOST.test(h)||NON_COMMERCE.test(h)||/\.(jpg|jpeg|png|gif|webp|svg|pdf|zip)(?:$|\?)/i.test(u.pathname))return null;if(/^\d+\.\d+\.\d+\.\d+$/.test(h))return null;return u.href}catch{return null}}
function retailer(u){const h=host(u),pairs=[['pepstores.com','PEP'],['ackermans.co.za','Ackermans'],['mrprice.com','Mr Price'],['sportsmanswarehouse.co.za','Sportsmans Warehouse'],['firstshop.co.za','FirstShop'],['tmbsupplies.co.za','TMB Supplies'],['lego-gybc.co.za','LEGO Certified Stores'],['toykingdom.co.za','Toy Kingdom'],['levi.co.za','Levi’s South Africa'],['onestopmusic.co.za','OneStopMusic'],['marshallmusic.co.za','Marshall Music'],['bothners.co.za','Bothners'],['musicconnection.co.za','Music Connection'],['toms.co.za','TOMS'],['distrinode.co.za','DistriNode'],['clicks.co.za','Clicks'],['toysrus.co.za','Toys R Us'],['dischem.co.za','Dis-Chem'],['takealot.com','Takealot'],['woolworths.co.za','Woolworths'],['checkers.co.za','Checkers'],['pnp.co.za','Pick n Pay'],['shoprite.co.za','Shoprite'],['makro.co.za','Makro'],['game.co.za','Game'],['incredible.co.za','Incredible Connection'],['hificorp.co.za','HiFi Corp'],['computermania.co.za','Computer Mania'],['builders.co.za','Builders'],['leroymerlin.co.za','Leroy Merlin'],['buco.co.za','BUCO'],['mica.co.za','Mica'],['sportscene.co.za','Sportscene'],['totalsports.co.za','Totalsports'],['jdsports.co.za','JD Sports'],['bash.com','Bash'],['superbalist.com','Superbalist'],['nike.com','Nike'],['adidas.co.za','adidas'],['pricecheck.co.za','PriceCheck'],['amazon.co.za','Amazon South Africa'],['amazon.com','Amazon'],['ebay.com','eBay'],['ubuy.za.com','Ubuy South Africa'],['autotrader.co.za','AutoTrader'],['cars.co.za','Cars.co.za'],['webuycars.co.za','WeBuyCars'],['ford.co.za','Ford South Africa'],['pna.co.za','PNA'],['waltons.co.za','Waltons']];for(const[d,n]of pairs)if(h===d||h.endsWith('.'+d))return n;return h}
function identityParts(i){const bt=toks(i.brand),generic=new Set([...toks(i.object),...toks(i.category)]),specific=toks(`${i.model} ${i.name} ${i.searchQuery} ${i.visibleText.join(' ')}`).filter(x=>!generic.has(x)&&!bt.includes(x));const feature=toks(i.features.join(' ')).filter(x=>!generic.has(x)&&!bt.includes(x));return{bt,specific:[...new Set(specific)].slice(0,24),feature:[...new Set(feature)].slice(0,12),generic:[...generic]}}
// Identity terms must match complete tokens, including short model numbers.
function barcodeOnly(i){return Boolean(i.barcode&&/^(?:barcode\s+)?\d{8,14}$/i.test(clean(i.searchQuery||i.name)))}
function packageEvidence(text){if(/\b(?:kit|bundle)\b/i.test(text))return true;if(/\b(?:bare tool|tool only|body only|machine only|solo)\b|\b(?:without|no|excluding)\s+(?:a\s+)?(?:batter(?:y|ies)|charger)\b|\b(?:batter(?:y|ies)|charger)\b.{0,32}\b(?:not included|sold separately)\b/i.test(text))return false;return /\bbatter(?:y|ies)\b/i.test(text)&&/\bcharger\b/i.test(text);}
function containsIdentityToken(target,term,targetTokens){
 const needle=norm(term);if((' '+target+' ').includes(' '+needle+' '))return true;
 if(!/^[a-z0-9]+$/.test(needle)||!/[a-z]/.test(needle)||!/[0-9]/.test(needle))return false;
 const tokens=targetTokens||target.split(' ');for(let at=0;at<tokens.length;at++){let joined=tokens[at];for(let length=2;length<=4&&at+length<=tokens.length;length++){joined+=tokens[at+length-1];if(joined===needle)return true;if(joined.length>=needle.length)break;}}return false;
}
// Base camera codes and their video/later-generation models are separate items.
// Retailers may join the suffix to the code, so compare both spellings equally.
function cameraGenerationConflict(title,i){
 const requested=[i.object,i.category,i.name,i.model,i.searchQuery].filter(Boolean).join(' ');
 if(!/\b(?:camera|mirrorless|dslr)\b/i.test(requested))return false;
 const generations=text=>{const rows=new Map();for(const m of String(text).toLowerCase().matchAll(/\b([a-z]{1,5}[- ]?\d{1,5})(?:[- ]*(?:mark|mk)\s*([ivx]+|\d+)|[- ]*(v|viii|vii|vi|iv|iii|ii|ix|x))\b/g))rows.set(m[1].replace(/[- ]/g,''),(m[2]?'mark ':'')+(m[2]||m[3]));return rows;};
 const wanted=generations(requested),got=generations(title);
 for(const code of new Set([...wanted.keys(),...got.keys()])){
  if((wanted.has(code)||containsIdentityToken(norm(requested),code))&&(got.has(code)||containsIdentityToken(norm(title),code))&&(wanted.get(code)||'')!==(got.get(code)||''))return true;
 }
 return false;
}
// A model-family code does not establish an adjacent generation suffix.
// For example, a sensor named HERO cannot turn a G502 X into a G502 HERO.
function technicalSuffixConflict(text,i){
 const requested=[i.name,i.model,i.searchQuery].filter(Boolean).join(' ');
 const suffixes=value=>{const found=new Map();for(const match of norm(value).matchAll(/\b([a-z]{1,6}\d[a-z0-9]*)\s+(x|s|se|v\d+|mark\s+(?:[ivx]+|\d+)|mk\s*\d+|ii|iii|iv)\b/g))found.set(match[1],match[2].replace(/\s+/g,''));return found;};
 const wanted=suffixes(requested),got=suffixes(text);
 for(const code of new Set([...wanted.keys(),...got.keys()]))if(containsIdentityToken(norm(requested),code)&&containsIdentityToken(norm(text),code)&&(wanted.get(code)||'')!==(got.get(code)||''))return true;
 return false;
}
function identityMatches(text,i){
 if(barcodeOnly(i))return true;
 if(cameraGenerationConflict(text,i)||technicalSuffixConflict(text,i))return false;
 const target=norm(text),targetTokens=target.split(' '),has=term=>containsIdentityToken(target,term,targetTokens);
 const words=v=>norm(v).split(' ').filter(Boolean);
 if([...words(i.size),...words(i.color).filter(t=>t!=='and')].some(t=>!has(t)))return false;
 if(words(i.brand).some(t=>!has(t)))return false;
 const model=words(i.model).filter(t=>!STOP.has(t)&&!(['kit','bundle'].includes(t)&&packageEvidence(text)));
 if(model.length&&model.some(t=>!has(t))){const tokens=target.split(' '),key=model.join(''),technical=/[a-z]/i.test(key)&&/\d/.test(key)&&model.length<=6;let joined=false;if(technical)for(let at=0;at<tokens.length&&!joined;at++)for(let length=1;length<=6;length++)if(tokens.slice(at,at+length).join('')===key){joined=true;break}if(!joined)return false;}
 const requested=norm([i.name,i.searchQuery,i.size,i.color].filter(Boolean).join(' '));
 for(const m of requested.matchAll(/\bquantity\d+comma\d+[a-z]+\b|\b\d+(?:p\d+)?(?:ml|mg|g|kg|l|gb|tb|oz|rolls?|pack|ply|cm|mm|inch|inches)\b/g))if(!has(m[0]))return false;
 const colors=['black','white','blue','red','green','pink','brown','grey','gray','silver','gold','beige','purple','orange','yellow'];
 const wanted=colors.filter(c=>(' '+requested+' ').includes(' '+c+' '));
 if(wanted.some(c=>!has(c)))return false;
 if(wanted.length&&colors.some(c=>!wanted.includes(c)&&has(c)))return false;
 // A typed name has no parsed brand/model: require its meaningful identity words.
 if(!model.length){const meaningful=words(i.searchQuery||i.name).filter(t=>!STOP.has(t)&&!(['kit','bundle'].includes(t)&&packageEvidence(text)));if(meaningful.length){const found=meaningful.map(has);for(let at=0;at<meaningful.length;at++)for(let length=2;length<=4&&at+length<=meaningful.length;length++){const joined=meaningful.slice(at,at+length).join('');if(/^[a-z]{1,5}\d[a-z0-9]*$/.test(joined)&&has(joined))for(let n=at;n<at+length;n++)found[n]=true;}if(found.some(value=>!value))return false;}}
 return true;
}
function matchScore(text,i){if(barcodeOnly(i))return 8;if(!identityMatches(text,i))return-100;const s=' '+norm(text)+' ',p=identityParts(i),hit=x=>s.includes(' '+x+' ');return ((!i.model&&!i.brand&&norm(i.searchQuery||i.name).split(' ').filter(t=>!STOP.has(t)).length>=2)?8:0)+p.bt.filter(hit).length*5+p.specific.filter(hit).length*4+Math.min(6,p.feature.filter(hit).length*2)+Math.min(4,p.generic.filter(hit).length)}
function exact(text,i){return matchScore(text,i)>=5}
function namedSize(value,short=false){const text=String(value||'').toLowerCase();for(const [size,re]of [['xxxl',/\b(?:3xl|xxxl|triple extra large)\b/],['xxl',/\b(?:2xl|xxl|double extra large)\b/],['xl',/\b(?:xl|extra[ -]large)\b/],['xs',/\b(?:xs|extra[ -]small)\b/],['l',/\blarge\b/],['m',/\bmedium\b/],['s',/\bsmall\b/]])if(re.test(text))return size;return short?(text.match(/\b(?:s|m|l)\b/)||[])[0]||'':'';}
function purchaseCount(value){const s=norm(value),match=s.match(/\b(?:pack|set|case|box) of (\d+)\b|\b(\d+)\s*(?:pack|pieces?|pcs|count)\b/);return match?Number(match[1]||match[2]):null;}
function petFoodStageConflict(title,i){
 const requested=[i.object,i.category,i.name,i.model,i.searchQuery].filter(Boolean).join(' ');
 if(!/\b(?:dog|cat|pet|puppy|kitten)\b/i.test(requested)||!/\b(?:food|kibble|diet)\b/i.test(requested))return false;
 const stages=text=>new Set((String(text).toLowerCase().match(/\b(?:adult|puppy|kitten|senior|junior|starter)\b/g)||[]));
 const wanted=stages(requested),got=stages(title);if(wanted.size>0&&got.size>0&&[...got].some(stage=>!wanted.has(stage)))return true;
 // Breed-specific and special-diet foods are separate formulations even when
 // their descriptions repeat the generic age range and pack size.
 const variants=[/\bsterili[sz]ed\b/i,/\bneutered\b/i,/\bpersian\b/i,/\bmaine coon\b/i,/\bbritish shorthair\b/i,/\bsiamese\b/i,/\bbengal\b/i,/\bragdoll\b/i,/\bsensitive\b/i,/\bhypoallergenic\b/i,/\banallergenic\b/i,/\brenal\b/i,/\burinary\b/i,/\bgastrointestinal\b/i,/\bhepatic\b/i,/\bdiabetic\b/i,/\bhydroly[sz]ed\b/i,/\bindoor\b/i,/\bhairball\b/i,/\b(?:weight (?:control|care|management)|light)\b/i];
 return variants.some(pattern=>pattern.test(title)!==pattern.test(requested));
}
function typeConflict(title,i){if(cameraGenerationConflict(title,i)||technicalSuffixConflict(title,i)||petFoodStageConflict(title,i))return true;const requested=[i.object,i.category,i.name,i.model,i.searchQuery].join(' ');const offeredCount=purchaseCount(title),requestedCount=purchaseCount(requested);if(offeredCount>1&&offeredCount!==(requestedCount||1))return true;const pad=/\bmouse ?pad\b/i.test(requested),wantedSize=namedSize(i.size,true)||namedSize(requested),actualSize=namedSize(title,pad);if(wantedSize&&actualSize&&wantedSize!==actualSize)return true;for(const pattern of [/\bplus\b|\d\+/i,/\bpro\b/i,/\bmax\b/i,/\bmini\b/i,/\bultra\b/i,/\bxl\b/i,/\bpro\s+x\b/i])if(pattern.test(title)!==pattern.test(requested))return true;const wanted=norm(`${i.object} ${i.category} ${i.name} ${i.model} ${i.searchQuery}`),got=norm(title);if(/\b(?:anti perspirant|deodorant|shampoo|conditioner|lotion|body wash|skin cream)\b/.test(wanted)){for(const marker of [/\bextreme\b/,/\bespresso\b/,/\bsensitive\b/,/\binvisible\b/,/\bcool kick\b/,/\bdry fresh\b/,/\bpearl(?: and beauty)?\b/,/\broll on\b/])if(marker.test(got)!==marker.test(wanted))return true;}if(/\bjeans\b/.test(wanted)){for(const pattern of [/\bshrink to fit\b/i,/\btherm[ao]dapt\b/i,/\b90s\b/i,/\bloose\b/i])if(pattern.test(got)!==pattern.test(wanted))return true;}// Packages with added components are different purchase variants even when retailers omit the word kit.
 const packageExtras=/\b(?:batter(?:y|ies)|charger)\b/i,packagePattern=/\b(?:batter(?:y|ies)|charger)\b[\s\S]*\b(?:batter(?:y|ies)|charger)\b/i;
 if(packagePattern.test(got)&&!packageExtras.test(wanted)&&!(/\b(?:kit|bundle)\b/.test(wanted)&&packageEvidence(got)))return true;
 if(/\b(?:kit|bundle)\b/.test(wanted)&&!packageEvidence(got))return true;
 const camera=/\b(?:camera|mirrorless|dslr)\b/.test(wanted)&&!/\b(?:cage|rig|lens|lens kit|camera bag|camera strap|camera battery)\b/.test(wanted);
 if(camera&&/\b(?:camera cage|full camera cage|camera rig|camera bag|camera strap|lens adapter|lens adaptor|lens mount)\b/.test(got))return true;
 if(camera&&/\b(?:body|body only)\b/.test(wanted)&&(/\blens\b/.test(got)||/\d+\s+\d+mm/.test(got)))return true;
 const mousePad=/\bmouse ?pad\b/.test(wanted),gotPad=/\bmouse ?pad\b/.test(got);if(mousePad!==gotPad&&(mousePad||/\bmouse\b/.test(wanted)))return true;
 if(/\bkeyboard\b/.test(wanted)&&!/\b(?:keycaps?|keyboard cover|keyboard case|keyboard switches?)\b/.test(wanted)&&/\b(?:keycaps?|keyboard cover|keyboard case|keyboard switches?)\b/.test(got))return true;
 const accessory=/\b(replacement|spare|earpads?|ear pads?|ear cushions?|protective case|screen protector|cover only|accessory|accessories)\b/;if(accessory.test(got)&&!accessory.test(wanted))return true;if(/\b(bundle|multi pack|kit)\b/.test(got)&&!/\b(bundle|multi pack|kit)\b/.test(wanted))return true;if(/\bmicrophone\b/.test(wanted)&&!/\bmicrophone\b/.test(got))return true;const audio=/\b(headset|headphone|headset|headphones|earbud|earbuds)\b/;if(audio.test(wanted)){if(!audio.test(got))return true;if(/\b(mouse|keyboard|webcam|camera|speaker|controller|gamepad)\b/.test(got))return true}if(/\bmouse\b/.test(wanted)&&!/\bmouse\b/.test(got))return true;if(/\bkeyboard\b/.test(wanted)&&!/\bkeyboard\b/.test(got))return true;if(/\bconditioner\b/.test(wanted)&&/\bshampoo\b/.test(got)&&!/\bconditioner\b/.test(got))return true;return false}
function strictTitle(title,i){const n=norm(title);if(!n||/open prime modal|prime modal|search results|sign in|shop online for electronics apparel computers|access denied|captcha|just a moment|home page|welcome to/i.test(title)||typeConflict(title,i))return false;return matchScore(title,i)>=4||matchScore(`${title} ${i.object}`,i)>=5}
function productish(u){try{const x=new URL(u),p=x.pathname.toLowerCase();if(/amazon\./.test(x.hostname)&&!(/\/dp\//.test(p)||/\/gp\/product\//.test(p)))return false;if(/\/(search|category|categories|collections?|brands?|browse|blog|blogs|news|article|articles|forum|forums)(\/|$)|\/shop\/c\//.test(p)||/[?&](q|query|search|text)=/i.test(x.search))return false;return p.split('/').filter(Boolean).length>=1}catch{return false}}
function htmlText(v){return String(v||'').replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&apos;|&#39;/gi,"'").replace(/&quot;/gi,'"').replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_,code)=>{const n=code[0].toLowerCase()==='x'?parseInt(code.slice(1),16):Number(code);return n>0&&n<=0x10ffff?String.fromCodePoint(n):' ';}).replace(/\s+/g,' ').trim()}
function amount(v){let x=String(v||'').replace(/[^0-9.,]/g,'');if(!x)return null;if(x.includes(',')&&x.includes('.'))x=x.lastIndexOf('.')>x.lastIndexOf(',')?x.replace(/,/g,''):x.replace(/\./g,'').replace(',','.');else if(x.includes(','))x=x.split(',').at(-1).length===2?x.replace(',','.'):x.replace(/,/g,'');const n=Number(x);return Number.isFinite(n)&&n>0&&n<1e8?n:null}
function availabilityValue(v){const s=String(v||'').toLowerCase();if(/outofstock|out_of_stock|out of stock|sold out|currently unavailable/.test(s))return'out_of_stock';if(/instock|in_stock|\bin stock\b|available now|available for delivery|available for click and collect/.test(s))return'in_stock';if(/preorder|pre-order/.test(s))return'preorder';if(/backorder|back-order/.test(s))return'backorder';return null}
function flattenJsonLd(root){
 const out=[],stack=[root];while(stack.length){const x=stack.pop();if(Array.isArray(x)){stack.push(...x);continue}if(!x||typeof x!=='object')continue;
 const types=[x['@type']].flat().map(t=>String(t).toLowerCase());if(types.includes('itemlist')||types.includes('listitem'))continue;
 out.push(x);for(const key of ['@graph','mainEntity','hasVariant'])if(x[key]&&typeof x[key]==='object')stack.push(x[key]);
 }return out;
}
function sameProductPage(record,pageUrl){
 if(!pageUrl)return true;const value=record.url||record['@id'];if(!value)return true;
 const address=typeof value==='object'?value['@id']:value;if(typeof address!=='string')return false;
 if(!record.url&&!/^(?:https?:|\/|#)/i.test(address))return true;
 try{const actual=new URL(address,pageUrl),expected=new URL(pageUrl),host=u=>u.hostname.toLowerCase().replace(/^www\./,'');return /^https?:$/.test(actual.protocol)&&host(actual)===host(expected)&&actual.pathname.replace(/%[0-9a-f]{2}/gi,code=>code.toUpperCase()).replace(/\/$/,'')===expected.pathname.replace(/%[0-9a-f]{2}/gi,code=>code.toUpperCase()).replace(/\/$/,'');}catch{return false;}
}
function productOffers(value){
 const out=[],stack=[value];while(stack.length&&out.length<100){const x=stack.pop();if(Array.isArray(x)){stack.push(...x);continue}if(!x||typeof x!=='object')continue;if(x.offers){stack.push(x.offers);continue;}out.push(x);}return out;
}
// Some retailers generate JSON-LD from a literal. Read JSON only; never execute scripts.
function productJsonPayloads(raw){
 const text=String(raw||''),out=[];
 for(const script of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
  const source=script[2];
  if(/\btype\s*=\s*["']application\/ld\+json["']/i.test(script[1])){out.push(source);continue;}
  if(!source.includes('application/ld+json'))continue;
  if(!/\.type\s*=\s*["']application\/ld\+json["']/.test(source))continue;
  for(const start of source.matchAll(/\.text(?:Content)?\s*=\s*JSON\.stringify\(\s*(?=\{)/g)){
   const at=start.index+start[0].length;let depth=0,quoted=false,escaped=false;
   for(let n=at;n<source.length&&n-at<200000;n++){
    const c=source[n];
    if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue;}
    if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){
     if(/^\s*\)/.test(source.slice(n+1)))out.push(source.slice(at,n+1));break;
    }
   }
  }
 }
 return out;
}
function structuredProductNodes(raw,pageUrl){const nodes=[];for(const payload of productJsonPayloads(raw)){try{const root=JSON.parse(payload.replace(/("image"\s*:\s*)[A-Za-z_$][\w$]*(?=\s*[,}])/g,'$1null'));const native=shopifyPageProduct(root,raw);if(native)nodes.push(native);nodes.push(...flattenJsonLd(root).filter(x=>sameProductPage(x,pageUrl)));}catch{}}return nodes;}
function productCodeConflict(record){
 if(!record)return false;
 // A retailer's model-like code must not contradict an attached Plus suffix.
 // Arbitrary internal SKUs are not interpreted as manufacturer model numbers.
 const title=String(record.model||record.name||''),codes=[record.mpn,record.sku].filter(Boolean).map(v=>String(v).replace(/^sku\s*/i,'').replace(/[^a-z0-9+]/gi,'').toLowerCase());
 for(const m of title.matchAll(/\b([a-z]{1,8}\d[a-z0-9-]*)\+/gi)){const base=m[1].replace(/-/g,'').toLowerCase();if(codes.some(code=>code.startsWith(base)&&!code.startsWith(base+'+')))return true;}
 return false;
}
function structuredIdentityScore(name,description,i,record=null){
 if(productCodeConflict(record)||typeConflict(name,i))return -100;
 name=[name,...[typeof record?.brand==='object'?record.brand?.name:record?.brand,record?.model,record?.sku,record?.mpn,record?.size,record?.color].filter(v=>typeof v==='string'||typeof v==='number')].filter(Boolean).join(' ');
 const direct=matchScore(name,i);if(direct>=4)return direct;
 // Descriptive catalogue titles may be abbreviated. Evidence must come from
 // this Product node, never recommendations, navigation or whole-page text.
 if(i.model||typeConflict(name,i))return -100;
 // Clothing descriptions often repeat broad style/search terms. They cannot
 // establish that a differently named garment is the exact requested item.
 if(categoryWords(/jeans|clothing|apparel|shirt|trousers|jacket|hoodie|dress/i,`${i.category} ${i.object} ${i.name} ${i.searchQuery}`))return -100;
 const required={...i,name:'',searchQuery:[i.brand,i.size,i.color].filter(Boolean).join(' ')};
 if(!identityMatches(name,required))return -100;
 const wanted=norm(i.searchQuery||i.name),title=norm(name);
 for(const token of wanted.split(' ').filter(t=>/\d/.test(t)))if(!containsIdentityToken(title,token))return -100;
 // Technical product variants must be established on their identity record.
 // A description can mention the desired model as a sensor, comparison or compatibility.
 if(wanted.split(' ').some(t=>/^[a-z]{1,6}\d/.test(t)))return -100;
 const significant=toks(name).filter(t=>!toks(i.brand).includes(t)&&!STOP.has(t));
 if(significant.length<2)return -100;
 return matchScore(name+' '+clean(description,6000),i);
}
function structuredProduct(raw,i,pageUrl,nodes){const matches=[];for(const x of nodes||structuredProductNodes(raw,pageUrl)){const types=Array.isArray(x['@type'])?x['@type']:[x['@type']];if(!types.some(t=>String(t).toLowerCase()==='product'))continue;const rawName=clean(htmlText(x.name||''),420),brand=clean(htmlText(typeof x.brand==='object'?x.brand?.name:x.brand),120),nm=brand&&norm(rawName)===norm(brand)?clean(x.description||rawName,420):rawName;const identityScore=structuredIdentityScore(nm,x.description,i,x);if(!nm||identityScore<4||typeConflict(nm,i))continue;const codes=[x.gtin,x.gtin8,x.gtin12,x.gtin13,x.gtin14].filter(Boolean).map(String);if(i.barcode&&(!validGtin(i.barcode)||!codes.some(code=>validGtin(code)&&code.padStart(14,'0')===i.barcode.padStart(14,'0'))))continue;const offers=productOffers(x.offers).filter(o=>sameProductPage(o,pageUrl)),offerVariantsUnresolved=offers.length>1&&offers.some(v=>!v.sku),offerPriceIncomplete=offers.length>1&&([x.offers].flat().some(v=>v?.offers)||new Set(offers.map(v=>v.sku).filter(Boolean)).size>1)&&offers.some(v=>!amount(v.price));for(const o of offers.length?offers:[null])matches.push({price:amount(o?.price),currency:validCurrency(o?.priceCurrency),availability:availabilityValue(o?.availability),name:nm,identityScore,offerVariantsUnresolved,offerPriceIncomplete,sku:clean(o?.sku||x.sku||x.mpn||'',100),comparisonAttributes:{size:['string','number'].includes(typeof x.size)?clean(x.size,100):'',color:typeof x.color==='string'?clean(x.color,100):''}});}
 if(!matches.length)return null;const same=matches,priced=same.filter(x=>x.price),chosen=priced[0]||same[0],prices=new Set(priced.map(x=>x.price+'|'+x.currency)),stocks=new Set(same.map(x=>x.availability).filter(Boolean));const variants=new Set(same.map(x=>JSON.stringify([norm(x.name),x.comparisonAttributes,x.sku]))),ambiguous=variants.size>1||same.some(x=>x.offerVariantsUnresolved);return {...chosen,sku:ambiguous?'':chosen.sku,comparisonAmbiguous:ambiguous,...(prices.size>1?{price:null,currency:null,priceConflict:true}:{}),...(same.some(x=>x.offerPriceIncomplete)?{price:null,currency:null,priceIncomplete:true}:{}),availability:stocks.size===1&&same.every(x=>x.availability)?[...stocks][0]:null};}

function validCurrency(v){const c=String(v||'').toUpperCase();return /^[A-Z]{3}$/.test(c)?c:null}
function currencyFrom(){return null}
function structuralPrice(raw,plain,i,title,u,structured=structuredProduct(raw,i)){if(structured?.priceConflict||structured?.priceIncomplete)return null;if(structured?.price)return{price:structured.price,currency:structured.currency};if(i.barcode||!strictTitle(title,i))return null;
 // Only product-specific price metadata is acceptable outside Product JSON-LD.
 const metas=[...String(raw).matchAll(/<meta\b[^>]*>/gi)].map(m=>{const attrs={};for(const a of m[0].matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g))attrs[a[1].toLowerCase()]=a[2];return attrs});
 const value=k=>metas.find(m=>(m.property||m.name||'').toLowerCase()===k)?.content;
 const price=amount(value('product:price:amount')),currency=validCurrency(value('product:price:currency'));
 return price?{price,currency}:null; // Do not infer the product price from unscoped page text
}
function pageAvailability(raw,plain,i,title,structured=structuredProduct(raw,i),url){
 // Only product-scoped structured data is strong enough to claim availability.
 // General page text often describes unrelated recommendations or site-wide promotions.
 const selected=selectedVariantInventory(raw,url,structured?.sku);
 return selected!==undefined?selected:structured?.availability||null;
}
async function fetchPage(u,i,observe){
 const report=row=>{try{observe?.({host:host(u),phase:'product',...row})}catch{}};
 let finalUrl=u,invalidDestination=false;
 const direct=async()=>{try{const r=await fetchPublicProductPage(u,{headers:{'user-agent':'Mozilla/5.0 (compatible; FindItNearby/42.0)','accept-language':'en-ZA,en;q=0.9','accept':'text/html,application/xhtml+xml'},signal:AbortSignal.timeout(12000)},productish);if(r.url){const target=safe(r.url);if(!target||host(target)!==host(u)||!productish(target)){invalidDestination=true;return '';}finalUrl=target;}if(!r.ok){if([401,403,429,451].includes(r.status))invalidDestination=true;report({status:r.status,outcome:'http-error'});return '';}if(!/text|html|json/i.test(r.headers.get('content-type')||'')){report({status:r.status,outcome:'unsupported-content'});return '';}
 const raw=await boundedResponseText(r,2000000),challenge=/verify (?:that )?you are human|checking your browser|cf-chl-/i.test(raw.slice(0,20000));report({status:r.status,outcome:challenge?'verification-required':'read',characters:raw.length});if(challenge){invalidDestination=true;return '';}return raw;
 }catch(error){if(error?.code==='UNSAFE_PUBLIC_PAGE'||error?.code==='PUBLIC_PAGE_REDIRECT_LIMIT')invalidDestination=true;report({outcome:/Abort|Timeout/.test(error?.name||'')?'timeout':invalidDestination?'invalid-destination':'fetch-error'});return''}};
 const readable=async()=>{try{const r=await fetch('https://r.jina.ai/'+u,{headers:{'user-agent':'FindItNearby/42.0'},signal:AbortSignal.timeout(7500)});return r.ok?await boundedResponseText(r,650000):''}catch{return''}};
 const raw=await direct();
 if(invalidDestination)return {raw:'',reader:'',finalUrl:u,structured:null};
 // Parse once before paying for a reader and full-page text conversion.
 // Product-scoped JSON already carries the identity, currency and availability.
 const structured=raw?structuredProduct(raw,i,finalUrl):null;
 if(structured)return {raw,reader:'',finalUrl,structured};
 return {raw,reader:await readable(),finalUrl,structured:null};
}
function pageTitle(raw,reader){return clean((reader.match(/^Title:\s*(.+)$/mi)||raw.match(/<title[^>]*>([^<]+)<\/title>/i)||[])[1],420)}
function commerceSignals(raw,plain,u,i,sp=structuredProduct(raw,i)){let n=0;if(sp)n+=5;if(/add to cart|add to basket|buy now|checkout|shopping cart|product price|in stock|out of stock/i.test(plain))n+=3;if(/R\s*\d|ZAR\b|\$\s*\d|£\s*\d|€\s*\d/.test(plain))n+=2;if(trustedRetailerHost(host(u)))n+=2;return n}
async function verify(u,i,observe){if(i.requiresModelConfirmation)return null;u=safe(u);if(!u||!productish(u))return null;const api=await wooProductData(u),d=api?{raw:'<script type="application/ld+json">'+JSON.stringify(api.node)+'</script>',reader:''}:await fetchPage(u,i,observe);if(!d.raw&&!d.reader)return null;const structured=api?structuredProduct(d.raw,i,u):d.structured,t=pageTitle(d.raw,d.reader),plain=structured?'':`${htmlText(d.raw)} ${htmlText(d.reader)}`.slice(0,180000),identityText=`${t} ${structured?.name||''} ${u}`;if((structured?.identityScore??matchScore(identityText,i))<5||(!structured&&!identityMatches(t,i))||i.barcode&&!structured)return null;if(!strictTitle(t||structured?.name||'',i)&&(structured?.identityScore??matchScore(structured?.name||'',i))<4)return null;const signals=commerceSignals(d.raw,plain,u,i,structured);if(signals<3)return null;const title=structured?.name||t||query(i);if(typeConflict(title+' '+norm(decodeURIComponent(u)),i))return null;const p=structuralPrice(d.raw,plain,i,title,u,structured),a=pageAvailability(d.raw,plain,i,title,structured,d.finalUrl||u);if(!p&&!a&&signals<5)return null;return{product_name:clean(title,420),product_url:api?.canonicalUrl||d.finalUrl||u,sku:structured?.sku||'',comparisonAttributes:structured?.comparisonAttributes||null,comparisonAmbiguous:structured?.comparisonAmbiguous===true,retailer:{name:retailer(u)},price:p?.price??null,currency:p?.currency||structured?.currency||currencyFrom(d.raw,plain,u),availability:a,priceConditions:productPagePriceConditions(d.raw),verified:true,exactProductMatch:true,sourcePageVerified:true,...(api?{retailerApiVerified:true,evidenceUrl:api.evidenceUrl}:{}),source:api?'Verified from public retailer product API':p?'Verified directly on exact retailer product page':'Exact retailer product page verified; price not published',matchScore:Math.min(100,80+Math.max(0,matchScore(identityText,i))),stockScope:a?'online/general retailer availability only':'not supplied',branchStockVerified:false,directionsAvailable:false,checkedAt:now(),retailerDomain:host(u),trustedRetailerDomain:trustedRetailerHost(host(u))}}
function hints(i){const b=norm(i.brand).replace(/\s+/g,''),p=norm(`${i.model} ${i.name} ${i.searchQuery}`),o=[];if((b==='marcanthony'||/\bmarc anthony\b/.test(p))&&/conditioner/.test(p)&&/3x|moist|strictly curls|triple blend/.test(p))o.push('https://clicks.co.za/marc-anthony_3x-moisture-conditioner-250-ml/p/335689','https://www.dischem.co.za/marc-anthony-3x-moist-conditioner-250ml-818','https://www.takealot.com/marc-anthony-strictly-curls-3xmoisture-nourishing-curl-condition/PLID72198666');// Public permalinks are discovery hints only. Each retailer still supplies
// the current identity, price, currency and availability on every verification.
 if(/\bkorg\b/.test(norm(i.brand+' '+p))&&/\bpitchclip 2\b/.test(p)&&!(/\bpitchclip\s*2\s*(?:\+|plus)/i.test(query(i))))
  o.push('https://onestopmusic.co.za/product/osm-xtmt-kat002','https://distrinode.co.za/korg-pitchclip-2-clip-on-tuner-black');
 return o}
function sites(i){const m={music:['marshallmusic.co.za','bothners.co.za','musicconnection.co.za','onestopmusic.co.za','distrinode.co.za'],sport:['sportsmanswarehouse.co.za','outdoorwarehouse.co.za'],pet:['petworld.co.za','centralvet.co.za','absolutepets.com'],medical:['clicks.co.za','dischem.co.za'],fitness:['fitnessnetwork.co.za','mifitness.co.za'],clothing:['bash.com','superbalist.com','woolworths.co.za','mrprice.com','pepstores.com','ackermans.co.za'],toys:['takealot.com','makro.co.za','loot.co.za'],furniture:['makro.co.za','woolworths.co.za','takealot.com'],beauty:['clicks.co.za','dischem.co.za','takealot.com'],footwear:['nike.com','sportscene.co.za','totalsports.co.za','jdsports.co.za','bash.com'],electronics:['makro.co.za','incredible.co.za','game.co.za','takealot.com','hificorp.co.za'],household:['checkers.co.za','pnp.co.za','shoprite.co.za','woolworths.co.za','makro.co.za'],hardware:['builders.co.za','leroymerlin.co.za','game.co.za','makro.co.za'],vehicle:[...(/\bford\b/i.test(`${i.brand} ${i.name} ${i.searchQuery}`)?['ford.co.za']:[]),'autotrader.co.za','cars.co.za','webuycars.co.za'],stationery:['pna.co.za','waltons.co.za','takealot.com'],bags:['takealot.com','bash.com','superbalist.com'],home:['woolworths.co.za','makro.co.za','takealot.com'],general:['takealot.com','makro.co.za','pricecheck.co.za']};return m[family(i)]||m.general}
function xml(v){return String(v||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&amp;/gi,'&').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()}
function rss(v){const out=[];for(const m of String(v||'').matchAll(/<item>([\s\S]*?)<\/item>/gi)){const b=m[1],get=n=>xml((b.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)<\\/${n}>`,'i'))||[])[1]);out.push({title:get('title'),link:get('link'),description:get('description')})}return out}
function queryVariants(i,country='ZA'){const q=query(i),obj=clean(i.object||i.category,160),extra=clean([...i.visibleText,...i.features].join(' '),220),out=[`${q} product price`,`${q} South Africa`,`"${q}" South Africa`,`${q} price South Africa`,`${q} buy online South Africa`,`${q} in stock South Africa`];if(obj&&norm(obj)!==norm(q))out.push(`${q} ${obj} retailer`);if(extra)out.push(`${q} ${extra} buy`);out.push(`"${q}" product`);return[...new Set(out.filter(Boolean).map(value=>country==='ZA'?value:value.replace(/South Africa/g,marketLabel(country))))].slice(0,9)}
async function bing(q,timeoutMs=6500){try{const r=await fetch(`https://www.bing.com/search?format=rss&q=${encodeURIComponent(q)}`,{headers:{'user-agent':'Mozilla/5.0 FindItNearby/42.0'},signal:AbortSignal.timeout(timeoutMs)});if(!r.ok)return[];return rss(await boundedResponseText(r,512000))}catch{return[]}}
export async function googleSearchRetailerUrls(i,env={},country='ZA',observe=()=>{}) {
 const key=clean(env?.GEMINI_API_KEY,500);
 const term=query(i);
 if(!key){observe({phase:'google-search',outcome:'missing-api-key'});return [];}
 if(!term||BLOCKED.test(term)||i.requiresModelConfirmation){observe({phase:'google-search',outcome:'skipped-unconfirmed-or-invalid-identity'});return [];}
 const market=country==='ZA'?'South Africa':marketLabel(country);
 const prompt='Use Google Search to find current retailer product-detail pages for this exact product: '+term+'. Search market: '+market+'. Prioritise retailers that sell this product in that market. Return grounded search results only. Exclude category pages, search pages, sponsored roundup pages, unrelated products and adjacent variants. Do not invent prices, availability or stock. Direct retailer product pages only.';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7500);
 try{
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',{
   method:'POST',signal:controller.signal,
   headers:{'content-type':'application/json','x-goog-api-key':key},
   body:JSON.stringify({contents:[{parts:[{text:prompt}]}],tools:[{google_search:{}}],generationConfig:{temperature:0}})
  });
  if(!response.ok){observe({phase:'google-search',status:response.status,outcome:'http-error'});return [];}
  const data=await response.json();
  const rows=(data?.candidates||[]).flatMap(candidate=>candidate?.groundingMetadata?.groundingChunks||[]);
  const urls=[];
  for(const row of rows){
   const title=clean(row?.web?.title,360),url=safe(row?.web?.uri);
   if(!url||!productish(url)||matchScore(title,i)<4||urls.includes(url))continue;
   urls.push(url);
   if(urls.length>=16)break;
  }
  observe({phase:'google-search',outcome:urls.length?'grounded-results':'no-grounded-results',candidates:urls.length});
  return urls;
 }catch(error){
  observe({phase:'google-search',outcome:error?.name==='AbortError'?'timeout':'unavailable'});
  return [];
 }finally{clearTimeout(timer);}
}
async function discoverUrls(i,country='ZA'){const q=query(i),domains=country==='ZA'?sites(i):marketRetailers(country).map(r=>r.domain),qs=[...domains.map(s=>`site:${s} "${q}"`),...queryVariants(i,country)],out=[];const deadline=Date.now()+6500,jobs=await boundedSettled(qs.slice(0,14),async x=>{const remaining=deadline-Date.now();return remaining<250?[]:(await bing(x,remaining)).filter(z=>matchScore(`${z.title} ${z.description}`,i)>=5).map(z=>safe(z.link)).filter(u=>u&&productish(u));},2);for(const j of jobs)if(j.status==='fulfilled')out.push(...j.value);return[...new Set(out)].slice(0,32)}
function dedupe(a){const m=new Map();for(const o of a){if(!o)continue;const k=o.sku?`${o.retailer?.name}|${norm(o.sku)}|${norm(o.product_name)}`:`${o.retailer?.name}|${productCandidateKey(o.product_url)}`,old=m.get(k);if(old?.priceConflict)continue;if(old&&old.price!=null&&o.price!=null&&(Number(old.price)!==Number(o.price)||old.currency!==o.currency)){m.set(k,{...old,price:null,currency:null,verified:false,priceConflict:true,source:'Conflicting published prices for the same retailer SKU'});continue;}const score=x=>Number(x.sourcePageVerified)*100+Number(x.price!=null)*20+Number(x.availability!=null)*10+Number(x.trustedRetailerDomain)*5+Number(x.matchScore||0);if(!old||score(o)>score(old))m.set(k,o)}return[...m.values()].sort((a,b)=>Number(b.trustedRetailerDomain)-Number(a.trustedRetailerDomain)||Number(b.price!=null)-Number(a.price!=null)||Number(b.availability==='in_stock')-Number(a.availability==='in_stock')||((a.price??1e15)-(b.price??1e15))).slice(0,15)}
function catalogueOffer(entry,i){
 const {row,url,domain,retailer,checkedAt,price,currency,availability}=entry;
 if(!safe(url)||!productish(url))return null;
 const node={name:clean(row.title,420),model:clean(row.model,120),size:clean(row.size,80),color:clean(row.color,80),sku:clean(row.sku,100)};
 if(i.barcode&&(!validGtin(i.barcode)||typeof row.gtin!=='string'||!validGtin(row.gtin)||row.gtin.padStart(14,'0')!==i.barcode.padStart(14,'0')))return null;
 const score=structuredIdentityScore(node.name,'',i,node);
 if(score<5||typeConflict(node.name,i)||price===null&&availability===null)return null;
 return {
  product_name:node.name,product_url:url,sku:node.sku,retailer:{name:retailer},retailerDomain:domain,
  price,currency,availability,retailerCountry:row.country,priceConditions:clean(row.priceConditions,240),
  comparisonAttributes:{size:node.size,color:node.color},verified:true,exactProductMatch:true,
  sourcePageVerified:true,retailerApiVerified:true,source:'Verified from authorized retailer catalogue',
  matchScore:Math.min(100,80+score),stockScope:availability?'online/general retailer availability only':'not supplied',
  branchStockVerified:false,directionsAvailable:false,checkedAt
 };
}
function commerceCountry(input,headers){
 for(const value of [input.country,headers?.['cf-ipcountry']]){
  const country=typeof value==='string'?value.trim().toUpperCase():'';
  if(/^[A-Z]{2}$/.test(country)&&!['XX','T1'].includes(country))return country;
 }
 return 'ZA';
}
async function discover(i,diagnostics={},env,country){const sourceReads=[],observe=row=>{if(sourceReads.length<48)sourceReads.push(row)};diagnostics.sourceReads=sourceReads;const catalogue=authorizedRetailerCatalogue(env,country,query(i),i.barcode,observe);const known=country==='ZA'?hints(i):[],native=country==='ZA'?nativeRetailerUrls(i,{observe:row=>observe({phase:'catalogue',...row})}):Promise.resolve([]),google=googleSearchRetailerUrls(i,env,country,observe),discovery=Promise.allSettled([discoverUrls(i,country),native,google]),knownJobs=Promise.allSettled(known.slice(0,4).map(u=>verify(u,i,observe)));const rows=await discovery,bingUrls=rows[0].status==='fulfilled'?rows[0].value:[],nativeUrls=rows[1].status==='fulfilled'?rows[1].value:[],googleUrls=rows[2].status==='fulfilled'?rows[2].value:[],urls=selectDiscoveryCandidates(known,[...googleUrls,...bingUrls],nativeUrls),remaining=urls.filter(u=>!known.slice(0,4).includes(u)),jobs=[...await knownJobs,...await boundedSettled(remaining,u=>verify(u,i,observe),4)],out=[];for(const j of jobs)if(j.status==='fulfilled'&&j.value)out.push(j.value);diagnostics.candidates={known:known.length,web:bingUrls.length,google:googleUrls.length,native:nativeUrls.length,selected:urls.length,accepted:out.length};const feed=(await catalogue).map(entry=>catalogueOffer(entry,i)).filter(Boolean);diagnostics.authorizedOffers=feed.length;const all=dedupe([...feed,...out]).map(offer=>offerMarket(offer,country));if(country!=='ZA')return all;const preferred=sites(i);const local=all.filter(o=>{const h=host(o.product_url);return feed.some(entry=>entry.product_url===o.product_url)||preferred.some(d=>h===d||h.endsWith('.'+d))||/\.co\.za$/.test(h)||['takealot.com','bash.com','superbalist.com','pricecheck.co.za'].some(d=>h===d||h.endsWith('.'+d))});return local.length?local:all}

export default async function handler(req,res){res.setHeader('Cache-Control','no-store');if(!['GET','POST'].includes(req.method))return res.status(405).json({ok:false,error:'Method not allowed'});const b=req.method==='POST'?(req.body||{}):(req.query||{}),i=ident(b),q=query(i),country=commerceCountry(b,req.headers),baseStatus=retailerStatus(i,country);if(i.requiresModelConfirmation)return res.status(200).json({ok:true,matched:false,exactMatchVerified:false,offers:[],retailerStatus:baseStatus,webRetailers:baseStatus,requiresModelConfirmation:true,message:'Confirm the exact model before matching product prices or stock.'});if(!q)return res.status(200).json({ok:true,matched:false,offers:[],retailerStatus:baseStatus,webRetailers:baseStatus,searchQuery:''});if(BLOCKED.test(q))return res.status(403).json({ok:false,error:'Unsupported product type',offers:[],retailerStatus:[],webRetailers:[]});try{const discoveryDiagnostics={},discovered=await discover(i,discoveryDiagnostics,req.env??globalThis.process?.env,country),possibleOffers=discovered.filter(o=>photoVariantNeedsConfirmation(o,i,family(i))).map(o=>({...o,exactProductMatch:false,photoVariantConfirmed:false,variantConfirmationNote:'This listing matches the model, but its colour or size is not confirmed by your photo.'})),offers=discovered.filter(o=>!photoVariantNeedsConfirmation(o,i,family(i))),priced=offers.filter(x=>Number(x.price)>0),stock=offers.filter(x=>x.availability==='in_stock'),sellerStatus=offers.map(o=>({name:o.retailer?.name||retailer(o.product_url),searchUrl:o.product_url,exactProductMatch:true,stockVerified:o.availability!=null,branchStockVerified:false,directionsAvailable:false,status:'verified_exact_online_listing'})).concat(possibleOffers.map(o=>({name:o.retailer?.name||retailer(o.product_url),searchUrl:o.product_url,exactProductMatch:false,stockVerified:false,branchStockVerified:false,directionsAvailable:false,status:'variant_confirmation_required'}))),retailerStatus=mergeRetailerStatusRows(sellerStatus,baseStatus,20);return res.status(200).json({ok:true,matched:offers.length>0,exactMatchVerified:offers.length>0,searchQuery:q,bestProduct:offers[0]?{name:offers[0].product_name}:null,bestPrice:selectComparablePrice(offers),priceComparisonIssue:priceComparisonIssue(offers),priceComparisonNote:priceComparisonIssue(offers)&&priced.length?'Listing variants, currencies or price conditions differ. Compare each listing separately.':'',offers,possibleOffers,variantConfirmationRequired:possibleOffers.length>0,retailerStatus,webRetailers:retailerStatus,verifiedOfferCount:offers.length,verifiedSellerCount:new Set(offers.map(x=>x.retailer?.name)).size,inStockOfferCount:stock.length,priceVerifiedCount:priced.length,discoveryDiagnostics,nearbyBranchStockVerified:false,branchStockNote:'Nearby branches are only marked in stock when branch-specific inventory evidence is available.',discoveryMethod:'FindIt searches both known retailers and the wider web, then accepts only exact product pages that pass identity and commerce verification. This allows uncommon products and niche retailers without inventing price or stock.',providerSearchUrl:family(i)==='vehicle'||country!=='ZA'?null:`https://www.pricecheck.co.za/search?search=${encodeURIComponent(q)}`,checkedAt:now()})}catch(e){console.error('product-intelligence-core',e);return res.status(200).json({ok:true,matched:false,offers:[],retailerStatus:baseStatus,webRetailers:baseStatus,searchQuery:q,error:'Retailer discovery temporarily unavailable',checkedAt:now()})}}

export { typeConflict as productVariantConflict, family as productFamily, structuredIdentityScore, hints as retailerCandidateUrls, ident, query, identityMatches, matchScore, structuredProduct, structuredProductNodes, structuralPrice, verify, dedupe };
