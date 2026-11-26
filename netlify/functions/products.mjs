import {readJson} from '../../lib/store.mjs';
import {collectProducts} from '../../lib/product-store.mjs';
export default async function handler(req){
 if(req.method!=='GET')return new Response(null,{status:405});
 try{
  let current=await readJson('products/current');
  if(!current){
   const status=await readJson('products/status');
   if(status?.lastAttemptAt&&Date.now()-Date.parse(status.lastAttemptAt)<10*60_000)throw Error('首次采集正在进行或稍后重试');
   await collectProducts();
   current=await readJson('products/current');
  }
  const status=await readJson('products/status');
  return Response.json({snapshot:current,status},{headers:{'Cache-Control':'no-store'}});
 }catch(error){return Response.json({error:String(error.message||error).slice(0,160)},{status:503});}
}
export const config={path:'/api/products'};
