// Optional use of the project's existing Gemini configuration; no key, no call.
export async function geminiVision(image,key,timeoutMs=16000){
 if(!key)return{reason:'GEMINI_KEY_MISSING',provider:'google-gemini'};
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{const bytes=new Uint8Array(await image.arrayBuffer());let binary='';for(let n=0;n<bytes.length;n+=0x8000)binary+=String.fromCharCode(...bytes.subarray(n,n+0x8000));
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',{method:'POST',signal:controller.signal,headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{role:'user',parts:[{text:'Identify the exact retail product shown, not merely its category. Inspect the whole object and use visual product-recognition evidence as well as text: silhouette, construction, panel and seam layout, sole/outsole shape, logo placement, buttons, ports, controls, distinctive design details, and packaging. First transcribe only legible text into visibleText. Then determine the most specific brand, product family, model, generation, style code and variant that the photo genuinely supports. Compare plausible lookalike models and use their distinguishing visual features; do not select a popular model just because it is common. For footwear, inspect the toe shape, sole profile, panel pattern, swoosh/logo shape and placement, heel construction, lace area and colour blocking. For electronics, inspect exact form factor, control/port layout and printed model codes. For clothing, inspect garment cut, seams, logos, labels and distinctive design. Return only JSON with name, brand, model, object, category, retailCategory, searchQuery, size, color, barcode, visibleText, confidence. Put the specific model/family in model and make searchQuery include brand + model + variant when supported. If two or more models remain visually indistinguishable, leave model empty and name the closest product family; do not invent a model, size, colourway or barcode. Never infer hidden details from appearance. Include all readable identifying codes in visibleText. Distinguish the product from a compatible accessory. Never infer a medical strength or formulation from branding.'},{inlineData:{mimeType:image.type||'image/jpeg',data:btoa(binary)}}]}],generationConfig:{temperature:0,responseMimeType:'application/json',maxOutputTokens:800,thinkingConfig:{thinkingBudget:0}}})});
  const data=await response.json().catch(()=>({}));if(!response.ok)return{reason:'GEMINI_REQUEST_FAILED',provider:'google-gemini',status:response.status,providerError:String(data.error?.status||'provider request failed')};
  const text=(data.candidates?.[0]?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join('');return{text,provider:'google-gemini'};
 }catch(error){return{reason:error?.name==='AbortError'?'GEMINI_TIMEOUT':'GEMINI_REQUEST_FAILED',provider:'google-gemini'};}finally{clearTimeout(timer);}
}

// Reuse this project's already configured public identification service. Its
// internal Gemini passes count as one claim; independent vision is still required.
export async function existingGeminiVision(image,timeoutMs=16000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const body=new FormData();body.append('image',image,image.name||'product.jpg');
  const response=await fetch('https://findit-nearby.vercel.app/api/search',{method:'POST',body,signal:controller.signal,redirect:'manual'});
  const data=await response.json().catch(()=>null);
  if(!response.ok)return{reason:'GEMINI_SERVICE_FAILED',provider:'google-gemini',status:response.status};
  if(data?.blocked)return{blocked:true,provider:'google-gemini'};
  if(!data?.identification||typeof data.identification!=='object')return{reason:'GEMINI_SERVICE_NO_IDENTITY',provider:'google-gemini'};
  return{text:JSON.stringify(data.identification),provider:'google-gemini'};
 }catch(error){return{reason:error?.name==='AbortError'?'GEMINI_TIMEOUT':'GEMINI_SERVICE_FAILED',provider:'google-gemini',providerError:/redirect/i.test(String(error?.message))?'redirect unsupported':error?.name==='TypeError'?'invalid input':null};}finally{clearTimeout(timer);}
}
