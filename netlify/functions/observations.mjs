import {readJson} from '../../lib/store.mjs';
import {collectObservations} from '../../lib/observation-store.mjs';

export default async function handler(request){
  if(request.method!=='GET')return new Response(null,{status:405});
  try{
    let current=await readJson('observations/current');
    if(!current)current=await collectObservations();
    return Response.json(current,{headers:{'Cache-Control':'no-store'}});
  }catch(error){return Response.json({error:String(error.message||error).slice(0,180)},{status:503});}
}
export const config={path:'/api/observations'};
