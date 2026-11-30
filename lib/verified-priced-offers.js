export function verifiedCommerceOffers(offers){
 return (Array.isArray(offers)?offers:[]).filter(offer=>{
  if(!offer||typeof offer!=='object'||offer.verified!==true||offer.sourcePageVerified!==true||offer.exactProductMatch!==true)return false;
  const price=Number(offer.price),availability=String(offer.availability||'').toLowerCase();
  return Number.isFinite(price)&&price>0||['in_stock','out_of_stock','preorder'].includes(availability);
 });
}
export function verifiedPricedOffers(offers){
 return verifiedCommerceOffers(offers).filter(offer=>{
  const price=Number(offer.price);
  return Number.isFinite(price)&&price>0;
 });
}
