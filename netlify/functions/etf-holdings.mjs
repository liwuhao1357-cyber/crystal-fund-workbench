import {readJson} from '../../lib/store.mjs';
import {writeJson} from '../../lib/store.mjs';
import {fetchLatestEtfHoldings} from '../../lib/etf-holdings.mjs';
export default async function handler(request){
 const code=new URL(request.url).searchParams.get('code');
 if(request.method!=='GET'||!['512980','513750'].includes(code))return new Response(null,{status:400});
 try{
  let data=await readJson(`etf-holdings/${code}`);
  if(!data){data=await fetchLatestEtfHoldings(code);await writeJson(`etf-holdings/history/${code}/${data.date}`,data,{onlyIfNew:true});await writeJson(`etf-holdings/${code}`,data);}
  return Response.json(data,{headers:{'Cache-Control':'no-store'}});
 }catch(error){return Response.json({error:String(error.message||error)},{status:503});}
}
export const config={path:'/api/etf-holdings'};
