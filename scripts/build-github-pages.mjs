import {readFile,writeFile,mkdir,cp,rm} from 'node:fs/promises';
import {resolve} from 'node:path';

const root=resolve(import.meta.dirname,'..');
const output=resolve(root,'.pages-out');
const data=resolve(root,'pages-data');
const snapshot=JSON.parse(await readFile(resolve(data,'snapshot.json'),'utf8'));
const required=['snapshot-response.json','products.json','observations.json','update-status.json'];
for(const name of required)await readFile(resolve(data,name));
await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
await cp(data,resolve(output,'data'),{recursive:true});

let html=await readFile(resolve(root,'public/index.html'),'utf8');
const embedded=/window\.JIMI_SNAPSHOT\s*=\s*\{[\s\S]*?\};/;
if(!embedded.test(html))throw Error('未找到原始组合快照，停止构建');
html=html.replace(embedded,()=>`window.JIMI_SNAPSHOT = ${JSON.stringify(snapshot)};`);
html=html.replace("if(location.protocol==='file:')location.replace('https://jimi-risk-workbench.netlify.app/');",'');
if(!html.includes('src="/workbench.js"'))throw Error('工作台脚本入口已变化，停止构建');
html=html.replace('src="/workbench.js"','src="workbench.js"');
if(!html.includes('src="/observations.js"'))throw Error('观察产品脚本入口已变化，停止构建');
html=html.replace('src="/observations.js"','src="observations.js"');
html=html.replaceAll("'/api/snapshot'","'data/snapshot-response.json'");
const optionCall="fetch('/api/fund-option?code='+encodeURIComponent(code)+'&end='+encodeURIComponent(D.date),";
if(!html.includes(optionCall))throw Error('基金档案请求位置已变化，停止构建');
html=html.replace(optionCall,"fetch('data/fund-options/'+encodeURIComponent(code)+'.json',");
html=html.replace('const data=await response.json();if(!response.ok)throw Error(data.error||\'基金历史净值暂不可用\');',"if(!response.ok)throw Error('该基金档案尚未完成公开数据核验');const data=await response.json();");
html=html.replace("fetch('/api/refresh',","fetch('data/update-status.json',");
await writeFile(resolve(output,'index.html'),html);

let workbench=await readFile(resolve(root,'public/workbench.js'),'utf8');
for(const [from,to] of [['/api/products','data/products.json'],['/api/snapshot','data/snapshot-response.json'],['/api/update-status','data/update-status.json']])workbench=workbench.replaceAll(from,to);
workbench=workbench.replace('/api/etf-holdings?code=${p.etf}','data/etf-holdings/${p.etf}.json');
if(workbench.includes('/api/'))throw Error('工作台仍有动态接口，停止构建');
await writeFile(resolve(output,'workbench.js'),workbench);
await cp(resolve(root,'public/addition-cost.js'),resolve(output,'addition-cost.js'));
await cp(resolve(root,'public/observations.js'),resolve(output,'observations.js'));
await writeFile(resolve(output,'.nojekyll'),'');
console.log(`GitHub Pages 构建完成：${snapshot.seriesAsOf}，${snapshot.holdings.length} 只持仓基金`);
