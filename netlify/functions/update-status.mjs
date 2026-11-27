import {readJson} from '../../lib/store.mjs';
import {chinaTime,isTradingDay} from '../../lib/trading-calendar.mjs';
export default async function handler(request){
 if(request.method!=='GET')return new Response(null,{status:405});
 const saved=await readJson('schedule/latest');
 // Ignore a record copied from the previous host: it does not prove this
 // Worker's 22:00 trigger has run.
 const latest=saved?.origin==='cloudflare-worker'?saved:null;
 const now=chinaTime(),base=new Date(now.date+'T12:00:00+08:00');let nextPlannedAt=null;
 for(let i=0;i<40;i++){
  const date=new Date(base.getTime()+i*86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});
  const trading=isTradingDay(date);if(trading===null)break;
  if(trading&&(i>0||now.hour<22)){nextPlannedAt=date+' 22:00';break;}
 }
 return Response.json({...latest||{outcome:'never-run'},nextPlannedAt},{headers:{'Cache-Control':'no-store'}});
}
export const config={path:'/api/update-status'};
