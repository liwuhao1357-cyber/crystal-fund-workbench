window.CrystalWorkbench=(()=>{
 const products=[{id:'media',label:'传媒基金',code:'004753',etf:'512980',name:'广发中证传媒ETF联接C'},{id:'nonbank',label:'港股非银基金',code:'020501',etf:'513750',name:'广发中证港股通非银ETF发起式联接C'}];
 const S={data:null,status:null,error:null,holdings:{},range:'1y',from:'',to:'',historyFrom:'',historyTo:'',historyPage:1,historyDesc:true};
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pct=x=>Number.isFinite(x)?`<span class="${x>0?'wb-up':x<0?'wb-down':''}">${x>0?'+':''}${x.toFixed(2)}%</span>`:'—';
 const number=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):'—';
 const localTime=x=>x?new Date(x).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'尚未记录';
 const outcome=x=>({success:'成功',failed:'失败',running:'执行中',partial:'部分完成',dispatched:'已启动采集','never-run':'尚未执行',cooldown:'间隔保护'})[x]||'尚未记录';
 const dateAt=(date,months)=>{const d=new Date(date+'T12:00:00+08:00');d.setUTCMonth(d.getUTCMonth()-months);return d.toISOString().slice(0,10);};
 const filter=(rows,end)=>{if(!rows?.length)return [];const last=end||(S.range==='custom'&&S.to)||rows.at(-1).date,first=S.range==='custom'?(S.from||'0000-01-01'):S.range==='1m'?dateAt(last,1):S.range==='3m'?dateAt(last,3):S.range==='6m'?dateAt(last,6):S.range==='ytd'?last.slice(0,4)+'-01-01':S.range==='1y'?dateAt(last,12):'0000-01-01';return rows.filter(x=>x.date>=first&&x.date<=last);};
 const wealthRows=(fund)=>fund?.rows?.map(x=>({date:x.date,wealth:x.wealth}))||[];
 const portfolioRows=(D)=>D.curve?.map(x=>({date:x.date,wealth:x.fund}))||[];
 const common=(series)=>{if(series.some(x=>x.rows.length<2))return null;const dates=series[0].rows.map(x=>x.date).filter(d=>series.every(s=>s.rows.some(x=>x.date===d)));if(dates.length<2)return null;return {dates,lines:series.map(s=>{const by=new Map(s.rows.map(x=>[x.date,x.wealth]));const base=by.get(dates[0]);return {name:s.name,color:s.color,values:dates.map(d=>(by.get(d)/base-1)*100)};})};};
 const card=(name,inner,sub='')=>`<section class="card wb-card"><div class="wb-card-head"><h2>${esc(name)}</h2>${sub?`<span>${esc(sub)}</span>`:''}</div>${inner}</section>`;
 const chart=(id,label,series,draw,note)=>{const data=common(series);return data?draw(id,label,data.dates,data.lines.map((line,i)=>({...line,dailyValues:data.dates.map(date=>series[i].dailyByDate?.get(date)??null)})),note):`<p class="wb-specific">${esc(label)}：数据日期没有足够共同交集。</p>`;};
 const fund=(code)=>S.data?.funds?.[code];
 const product=(id)=>products.find(x=>x.id===id);
 const navButtons=()=>`<div class="wb-range" aria-label="图表时间区间">${[['1m','近一月'],['3m','近三月'],['6m','近半年'],['ytd','今年以来'],['1y','近一年'],['all','全部']].map(([k,t])=>`<button type="button" data-wb-range="${k}" class="${S.range===k?'active':''}">${t}</button>`).join('')}<label>自定义 <input type="date" data-wb-date="from" value="${esc(S.from)}" aria-label="起始日期"></label><span>—</span><input type="date" data-wb-date="to" value="${esc(S.to)}" aria-label="结束日期"></div>`;
 const periodReturn=(rows,months)=>{if(!rows?.length)return null;const end=rows.at(-1),start=rows.find(x=>x.date>=dateAt(end.date,months));return start?(end.wealth/start.wealth-1)*100:null;};
 const yearReturn=rows=>{if(!rows?.length)return null;const last=rows.at(-1),start=rows.find(x=>x.date>=last.date.slice(0,4)+'-01-01');return start?(last.wealth/start.wealth-1)*100:null;};
 const stat=(label,value,extra='')=>`<div class="wb-stat"><span>${esc(label)}</span><strong>${value}</strong>${extra?`<small>${esc(extra)}</small>`:''}</div>`;
 function global(D,draw){
  const combo=filter(portfolioRows(D)),media=filter(wealthRows(fund('004753'))),nonbank=filter(wealthRows(fund('020501')));
  const comboAll=portfolioRows(D),comboDaily=new Map(comboAll.slice(1).map((row,i)=>[row.date,(row.wealth/comboAll[i].wealth-1)*100]));
  const fundDaily=code=>new Map((fund(code)?.rows||[]).map(row=>[row.date,row.dailyPct]));
  const series=[{name:'基米进取',color:'#3667ac',rows:combo,dailyByDate:comboDaily},{name:'传媒基金',color:'#9a6c32',rows:media,dailyByDate:fundDaily('004753')},{name:'港股非银基金',color:'#626b96',rows:nonbank,dailyByDate:fundDaily('020501')}];
  const overview=series.map((s,i)=>card(s.name,chart(`wb-global-${i}`,s.name,[s],draw,`${i===0?'挖财披露的真实组合收益':'天天基金披露的复权日收益'}；所选区间首个有效交易日归零。`)+`<button class="wb-link" data-page="${['overview','media-overview','nonbank-overview'][i]}">查看详情 →</button>`,s.rows.length?`${s.rows[0].date} 至 ${s.rows.at(-1).date}`:'数据读取中')).join('');
  const full=common(series);
  const combined=card('全部产品累计收益率对比',full?draw('wb-global-all','三产品共同区间收益对比',full.dates,full.lines,'仅使用三个产品共有交易日；同一起点归零。'):'<p class="wb-specific">三个产品的共同交易日数据尚未齐备。</p>',full?`${full.dates[0]} 至 ${full.dates.at(-1)}`:'');
  const periods=[['近一月',r=>periodReturn(r,1)],['近三月',r=>periodReturn(r,3)],['近半年',r=>periodReturn(r,6)],['今年以来',yearReturn],['近一年',r=>periodReturn(r,12)]];
  const table=card('产品阶段业绩',`<div class="table-wrap"><table class="data-table"><thead><tr><th>产品</th>${periods.map(x=>`<th class="number">${x[0]}</th>`).join('')}<th>数据日期</th></tr></thead><tbody>${series.map(s=>`<tr><td>${s.name}</td>${periods.map(x=>`<td class="number wb-return">${pct(x[1](s.rows))}</td>`).join('')}<td>${s.rows.at(-1)?.date||'—'}</td></tr>`).join('')}</tbody></table></div><p class="tiny">各产品阶段收益按各自可用日期计算；组合原始起点 ${D.begin}，单基金使用天天基金复权日收益序列。</p>`);
  const collectedAt=S.schedule?.finishedAt||S.schedule?.startedAt;
  const status=`<div class="wb-global-status"><span>基米进取收益截至 <b>${esc(D.date)}</b></span><span>传媒基金净值截至 <b>${esc(fund('004753')?.rows.at(-1)?.date||'—')}</b></span><span>港股非银基金净值截至 <b>${esc(fund('020501')?.rows.at(-1)?.date||'—')}</b></span><span>上次采集 <b>${esc(localTime(collectedAt))}</b>（北京时间）</span></div>`;
  return `<div class="wb-title"><div><small>GLOBAL MONITOR</small><h1>全局监控</h1><p>基米进取与两只单基金产品的客观业绩表现</p></div>${navButtons()}</div>${status}<div class="wb-grid">${overview}${combined}</div>${table}`;
 }
 function singleOverview(p,draw){
  const f=fund(p.code),etf=fund(p.etf);if(!f)return specific(p.code);
  const rows=filter(wealthRows(f)),erows=filter(wealthRows(etf)),last=f.rows.at(-1),scale=f.scale.at(-1),data=common([{name:p.label,color:'#3667ac',rows},{name:'目标ETF',color:'#9a6c32',rows:erows}]);
  const metrics=`<div class="wb-stats">${stat('单位净值',number(last.unitNav,4),last.date)}${stat('日收益',pct(last.dailyPct),last.date)}${stat('近一月',pct(periodReturn(wealthRows(f),1)))}${stat('今年以来',pct(yearReturn(wealthRows(f))))}${stat('可用历史累计',pct((f.rows.at(-1).wealth/f.rows[0].wealth-1)*100),`${f.rows[0].date} 起`)}${stat('披露规模',scale?`${number(scale.value)} 亿元`:'—',scale?`${scale.date} · 季报披露`:'未取得')}</div>`;
  const dailyMaps=[f,etf].map(x=>new Map((x?.rows||[]).map(row=>[row.date,row.dailyPct])));
  const curveLines=data?.lines.map((line,i)=>({...line,dailyValues:data.dates.map(date=>dailyMaps[i].get(date)??null)}));
  const curve=card('联接基金与目标ETF累计收益',data?draw(`wb-${p.id}-nav`,'联接基金与目标ETF收益走势',data.dates,curveLines,`共同交易日归零；基金 ${p.code}，ETF ${p.etf}。`):'<p class="wb-specific">联接基金与ETF共同日期不足。</p>',data?`${data.dates[0]} 至 ${data.dates.at(-1)}`:`基金 ${last.date} · ETF ${etf?.rows.at(-1)?.date||'—'}`);
  const basic=card('基金资料',`<dl class="wb-dl"><dt>基金名称</dt><dd>${esc(f.name)}</dd><dt>基金代码</dt><dd>${p.code}</dd><dt>目标ETF</dt><dd>${p.etf}</dd><dt>基金经理</dt><dd>${esc(f.manager||'未核实')}</dd><dt>数据来源</dt><dd><a href="${f.sourceUrl}" target="_blank" rel="noopener">天天基金基金档案 ↗</a></dd></dl>`);
  const scaleRows=f.scale.slice(-12),scaleChart=scaleRows.length>1?draw(`wb-${p.id}-scale`,'该份额披露规模',scaleRows.map(x=>x.date),[{name:'规模',color:'#547ca6',values:scaleRows.map(x=>x.value)}],`该份额基金规模；季度披露，单位亿元。`,null,'亿元'):'';
  const filtered=f.rows.filter(x=>(!S.historyFrom||x.date>=S.historyFrom)&&(!S.historyTo||x.date<=S.historyTo));
  const sorted=S.historyDesc?[...filtered].reverse():filtered;
  const pages=Math.max(1,Math.ceil(sorted.length/30));S.historyPage=Math.min(S.historyPage,pages);
  const visible=sorted.slice((S.historyPage-1)*30,S.historyPage*30);
  const detail=card('历史净值明细',`<div class="wb-table-tools"><div class="wb-date-tools"><input type="date" data-wb-history="from" value="${esc(S.historyFrom)}" aria-label="净值起始日期"><span>至</span><input type="date" data-wb-history="to" value="${esc(S.historyTo)}" aria-label="净值结束日期"><button data-wb-history-sort>日期${S.historyDesc?'↓':'↑'}</button></div><button data-wb-export="${p.code}">导出全量 CSV</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>日期</th><th class="number">单位净值</th><th class="number">日收益</th></tr></thead><tbody>${visible.map(x=>`<tr><td>${x.date}</td><td class="number">${number(x.unitNav,4)}</td><td class="number wb-return">${pct(x.dailyPct)}</td></tr>`).join('')}</tbody></table></div><div class="wb-pager"><span>匹配 ${filtered.length} 条 · 第 ${S.historyPage}/${pages} 页</span><button data-wb-history-page="${S.historyPage-1}" ${S.historyPage<=1?'disabled':''}>上一页</button><button data-wb-history-page="${S.historyPage+1}" ${S.historyPage>=pages?'disabled':''}>下一页</button></div>`);
  return `<div class="wb-title"><div><small>${p.code} · 目标ETF ${p.etf}</small><h1>${esc(p.label)} · 基金总览</h1><p>${esc(f.name)}</p></div></div>${metrics}<div class="wb-filter-row">${navButtons()}</div><div class="wb-grid wb-main-grid">${curve}${basic}</div><div class="wb-grid">${card('历史披露规模',scaleChart,scaleRows.length?`${scaleRows[0].date} 至 ${scaleRows.at(-1).date}`:'')}${card('阶段业绩对比',`<div class="table-wrap"><table class="data-table"><thead><tr><th>期间</th><th class="number">联接基金</th><th class="number">目标ETF</th></tr></thead><tbody>${[['近一月',1],['近三月',3],['近半年',6],['近一年',12]].map(([n,m])=>`<tr><td>${n}</td><td class="number wb-return">${pct(periodReturn(wealthRows(f),m))}</td><td class="number wb-return">${pct(periodReturn(wealthRows(etf),m))}</td></tr>`).join('')}</tbody></table></div>`)}</div>${detail}`;
 }
 function singleAssets(p,draw){
  const f=fund(p.code),etf=fund(p.etf),h=S.holdings[p.etf];if(!f||!etf)return specific(p.code);
  const fa=f.allocation.at(-1),ea=etf.allocation.at(-1),alloc=(a,name)=>card(name,a?`<div class="wb-allocation">${a.items.filter(x=>x.value>0).map(x=>`<div><span>${esc(x.name)}</span><strong>${number(x.value)}%</strong></div>`).join('')}</div><p class="tiny">披露净资产 ${number(a.netAssets)} 亿元；配置项目按原来源披露，不强制凑至100%。</p>`:'<p class="wb-specific">配置报告尚未采集。</p>',a?.date||'');
  const top=h?.rows?.slice(0,10)||[],sum=n=>top.slice(0,n).reduce((a,x)=>a+x.weight,0);
  const holdings=h?card('目标ETF已披露股票持仓',`<div class="wb-stats wb-stats-3">${stat('第一大股票',number(sum(1))+'%')}${stat('前五大合计',number(sum(5))+'%')}${stat('前十大合计',number(sum(10))+'%')}</div><div class="table-wrap"><table class="data-table"><thead><tr><th>代码</th><th>证券</th><th class="number">占基金净值</th><th class="number">持股（万股）</th><th class="number">市值（万元）</th></tr></thead><tbody>${h.rows.map(x=>`<tr><td>${x.code}</td><td>${esc(x.name)}</td><td class="number">${number(x.weight)}%</td><td class="number">${number(x.sharesWan)}</td><td class="number">${number(x.valueWan)}</td></tr>`).join('')}</tbody></table></div><p class="tiny">${esc(h.scope)}；不代表全部底层持仓。<a href="${h.sourceUrl}" target="_blank" rel="noopener">查看原始披露 ↗</a></p>`,h.date):'';
  return `<div class="wb-title"><div><small>${p.code} → ${p.etf}</small><h1>${p.label} · 底层资产分析</h1><p>联接基金与目标ETF分别展示，均以披露报告期为准</p></div></div><div class="wb-grid">${alloc(fa,'联接基金资产配置')}${alloc(ea,'目标ETF资产配置')}</div>${holdings}`;
 }
 function singleCapital(p,draw){
  const f=fund(p.code),etf=fund(p.etf);if(!f||!etf)return specific(p.code);
  const scaleCard=(x,name)=>{const s=x.scale.slice(-14);return card(name,s.length>1?draw(`wb-cap-${x.code}`,`${name}披露规模`,s.map(r=>r.date),[{name:'亿元',color:'#547ca6',values:s.map(r=>r.value)}],'季度披露，规模变化不能直接视为资金净流入。',null,'亿元'):'<p class="wb-specific">历史规模不足。</p>',s.at(-1)?.date||'');};
  const table=card('规模与份额披露明细',`<div class="table-wrap"><table class="data-table"><thead><tr><th>对象</th><th>报告期</th><th class="number">该份额规模（亿元）</th><th class="number">披露总份额（亿份）</th></tr></thead><tbody>${[f,etf].flatMap(x=>x.scale.slice(-8).map(s=>{const flow=x.flows.find(a=>a.date===s.date);return `<tr><td>${esc(x.name)} · ${x.code}</td><td>${s.date}</td><td class="number">${number(s.value)}</td><td class="number">${number(flow?.shares)}</td></tr>`;})).join('')}</tbody></table></div><p class="tiny">规模对应基金代码；份额按天天基金报告期披露。规模变化不等于申购净流入。</p>`);
  return `<div class="wb-title"><div><small>${p.code} / ETF ${p.etf}</small><h1>${p.label} · 资金与交易监控</h1><p>仅展示已核对的定期披露规模与份额</p></div></div><div class="wb-stats">${stat('联接基金规模',`${number(f.scale.at(-1)?.value)} 亿元`,f.scale.at(-1)?.date)}${stat('目标ETF规模',`${number(etf.scale.at(-1)?.value)} 亿元`,etf.scale.at(-1)?.date)}${stat('ETF披露份额',`${number(etf.flows.at(-1)?.shares)} 亿份`,etf.flows.at(-1)?.date)}</div><div class="wb-grid">${scaleCard(f,'联接基金历史规模')}${scaleCard(etf,'目标ETF历史规模')}</div>${table}`;
 }
 function riskMetrics(rows){if(rows.length<30)return null;const wealth=rows.map(x=>x.wealth),daily=rows.slice(1).map((x,i)=>x.wealth/rows[i].wealth-1),mean=daily.reduce((a,b)=>a+b,0)/daily.length,sd=Math.sqrt(daily.reduce((a,b)=>a+(b-mean)**2,0)/(daily.length-1))*Math.sqrt(252);let peak=wealth[0],maxdd=0;const dd=wealth.map(v=>{peak=Math.max(peak,v);const d=(v/peak-1)*100;maxdd=Math.min(maxdd,d);return d;});const yrs=daily.length/252,annual=(wealth.at(-1)/wealth[0])**(1/yrs)-1;return {dates:rows.map(x=>x.date),dd,current:dd.at(-1),maxdd,vol:sd*100,down:Math.sqrt(daily.reduce((a,x)=>a+Math.min(0,x)**2,0)/daily.length)*Math.sqrt(252)*100,calmar:maxdd<0?annual/Math.abs(maxdd/100):null};}
 function rollingRisk(rows,windows=[20,60,120]){
  const daily=rows.slice(1).map((x,i)=>x.wealth/rows[i].wealth-1),available=windows.filter(n=>daily.length>=n+1);
  if(!available.length)return null;
  const start=Math.max(...available)-1,dates=daily.slice(start).map((_,i)=>rows[start+i+1].date);
  const volatility=available.map((n,j)=>({name:`${n}日`,color:['#3a67a8','#af7b3c','#6f79a5'][j],values:dates.map((_,i)=>{const sample=daily.slice(start+i-n+1,start+i+1),mean=sample.reduce((a,b)=>a+b,0)/n;return Math.sqrt(sample.reduce((a,b)=>a+(b-mean)**2,0)/(n-1))*Math.sqrt(252)*100;})}));
  const downside=available.map((n,j)=>({name:`${n}日`,color:['#3a67a8','#af7b3c','#6f79a5'][j],values:dates.map((_,i)=>{const sample=daily.slice(start+i-n+1,start+i+1);return Math.sqrt(sample.reduce((a,x)=>a+Math.min(0,x)**2,0)/n)*Math.sqrt(252)*100;})}));
  return {dates,volatility,downside};
 }
 function drawdownEvents(rows){
  if(rows.length<2)return [];
  const events=[];let peak=rows[0].wealth,peakIndex=0,troughIndex=0,inDrawdown=false;
  for(let i=1;i<rows.length;i++){
   const value=rows[i].wealth;
   if(value>=peak){if(inDrawdown)events.push({start:rows[peakIndex].date,trough:rows[troughIndex].date,depth:(rows[troughIndex].wealth/peak-1)*100,recovered:rows[i].date,duration:i-peakIndex});peak=value;peakIndex=i;troughIndex=i;inDrawdown=false;}
   else{inDrawdown=true;if(value<rows[troughIndex].wealth)troughIndex=i;}
  }
  if(inDrawdown)events.push({start:rows[peakIndex].date,trough:rows[troughIndex].date,depth:(rows[troughIndex].wealth/peak-1)*100,recovered:null,duration:rows.length-1-peakIndex});
  return events.sort((a,b)=>a.depth-b.depth).slice(0,5);
 }
 function singleRisk(p,draw){const f=fund(p.code);if(!f)return specific(p.code);const rows=filter(wealthRows(f)),risk=riskMetrics(rows);if(!risk)return `<div class="wb-title"><h1>${p.label} · 风险监控</h1></div><p class="wb-specific">该统计区间不足30个交易日，无法可靠计算风险指标。</p>`;
  const rolling=rollingRisk(rows),events=drawdownEvents(rows),all=wealthRows(f),end=all.at(-1).date;
  const periods=[['近三月',3],['近半年',6],['近一年',12]].map(([label,months])=>{const r=riskMetrics(all.filter(x=>x.date>=dateAt(end,months)));return {label,r};});
  const rollCharts=rolling?`<div class="wb-grid">${card('滚动年化波动率',draw(`wb-risk-vol-${p.id}`,'滚动年化波动率',rolling.dates,rolling.volatility,'20 / 60 / 120个交易日窗口；日收益样本标准差 × √252。'))}${card('滚动下行波动率',draw(`wb-risk-down-${p.id}`,'滚动下行波动率',rolling.dates,rolling.downside,'目标日收益0；下行平方均值开方 × √252。'))}</div>`:'';
  const eventsTable=events.length?card('主要回撤区间',`<div class="table-wrap"><table class="data-table"><thead><tr><th>前高日期</th><th>谷底日期</th><th class="number">最大跌幅</th><th>修复日期</th><th class="number">交易日跨度</th></tr></thead><tbody>${events.map(x=>`<tr><td>${x.start}</td><td>${x.trough}</td><td class="number">${number(x.depth)}%</td><td>${x.recovered||'未修复'}</td><td class="number">${x.duration}</td></tr>`).join('')}</tbody></table></div><p class="tiny">按所选区间内峰谷损失排序；未修复区间的跨度统计至区间末日。</p>`):'';
  const periodTable=card('分区间风险统计',`<div class="table-wrap"><table class="data-table"><thead><tr><th>区间</th><th>起止日期</th><th class="number">最大回撤</th><th class="number">年化波动</th><th class="number">下行波动</th><th class="number">卡玛</th></tr></thead><tbody>${periods.filter(x=>x.r).map(x=>`<tr><td>${x.label}</td><td>${x.r.dates[0]} 至 ${x.r.dates.at(-1)}</td><td class="number">${number(x.r.maxdd)}%</td><td class="number">${number(x.r.vol)}%</td><td class="number">${number(x.r.down)}%</td><td class="number">${number(x.r.calmar)}</td></tr>`).join('')}</tbody></table></div>`);
  return `<div class="wb-title"><div><small>${p.code} · 复权日收益</small><h1>${p.label} · 风险监控</h1><p>统计区间 ${rows[0].date} 至 ${rows.at(-1).date} · 年化按252个交易日</p></div>${navButtons()}</div><div class="wb-stats">${stat('当前回撤',number(risk.current)+'%')}${stat('区间最大回撤',number(risk.maxdd)+'%')}${stat('年化波动率',number(risk.vol)+'%')}${stat('下行波动率',number(risk.down)+'%')}${stat('卡玛比率',number(risk.calmar))}</div>${card('历史回撤走势',draw(`wb-risk-${p.id}`,'基金回撤走势',risk.dates,[{name:'回撤',color:'#4d75a5',values:risk.dd}],'复权收益财富序列相对区间内历史峰值；0%为前高。'))}${rollCharts}${eventsTable}${periodTable}<p class="wb-method">口径：日收益为天天基金披露值；年化波动率为日收益样本标准差 × √252；下行波动率以日收益0为目标；卡玛为区间年化收益 ÷ 最大回撤绝对值。数据截至 ${f.rows.at(-1).date}。</p>`;
 }
 function dataPage(D){const s=S.status,sch=S.schedule,hasRun=Boolean(sch?.lastScheduledSlot),scheduledResult=hasRun?outcome(sch.outcome):'首次计划尚未执行';return `<div class="wb-title"><div><small>DATA SERVICE</small><h1>数据管理</h1><p>披露日期、采集时间与任务执行结果分别展示</p></div></div><div class="wb-grid">${card('挖财组合数据',`<dl class="wb-dl"><dt>组合收益日期</dt><dd>${esc(D.date)}</dd><dt>持仓日期</dt><dd>${esc(D.holdingsAsOf)}</dd><dt>最近成功采集</dt><dd>${esc(localTime(S.comboStatus?.lastSuccessAt))}</dd><dt>最近任务结果</dt><dd>${outcome(S.comboStatus?.outcome)}</dd></dl>`)}${card('天天基金单基数据',`<dl class="wb-dl"><dt>净值所属交易日</dt><dd>${esc(S.data?.funds?.['004753']?.rows?.at(-1)?.date||'—')} · ${esc(S.data?.funds?.['020501']?.rows?.at(-1)?.date||'—')}</dd><dt>最近成功采集</dt><dd>${esc(localTime(s?.lastSuccessAt))}</dd><dt>最近任务结果</dt><dd>${outcome(s?.outcome)}</dd><dt>异常信息</dt><dd>${esc(s?.lastError||'无记录')}</dd></dl>`)}</div>${card('更新计划',`<dl class="wb-dl"><dt>执行时间</dt><dd>每天北京时间 23:00；23:40 和次日 00:20 仅检查是否漏跑</dd><dt>下次计划</dt><dd>${esc(sch?.nextPlannedAt||'等待计划任务')}</dd><dt>最近计划任务</dt><dd>${hasRun?esc(localTime(sch.startedAt)):'首次计划尚未执行'}</dd><dt>任务结果</dt><dd>${scheduledResult}</dd><dt>组合采集</dt><dd>${hasRun?outcome(sch?.wacai):'等待首次计划'}</dd></dl><p class="tiny">${hasRun?'来源尚未披露新值或采集失败时保留历史有效数据。':'现有数据为已保存的有效记录；首次计划执行后将在此记录结果。'}</p>`)}`;}
 function specific(code){return `<p class="wb-specific">${esc(code)} 的计划采集尚未形成有效数据，请在数据管理查看最近执行结果。</p>`;}
 async function load(update){
  const fetchJSON=async url=>{const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw Error(`${url} · HTTP ${response.status}`);return response.json();};
  const [productsResult,comboResult,scheduleResult]=await Promise.allSettled([
   fetchJSON('/api/products'),fetchJSON('/api/snapshot'),fetchJSON('/api/update-status')
  ]);
  if(productsResult.status==='fulfilled'){S.data=productsResult.value.snapshot;S.status=productsResult.value.status;S.error=null;}
  else S.error=productsResult.reason?.message||'单基数据暂不可读取';
  if(comboResult.status==='fulfilled')S.comboStatus=comboResult.value.status;
  if(scheduleResult.status==='fulfilled')S.schedule=scheduleResult.value;
  update();
  await Promise.allSettled(products.map(async p=>{try{S.holdings[p.etf]=await fetchJSON(`/api/etf-holdings?code=${p.etf}`);}catch{}}));
  update();
 }
 function render(page,D,draw){if(page==='global')return global(D,draw);if(page==='data')return dataPage(D);const [id,section]=page.split('-'),p=product(id);if(!p)return '';if(section==='overview')return singleOverview(p,draw);if(section==='assets')return singleAssets(p,draw);if(section==='capital')return singleCapital(p,draw);if(section==='risk')return singleRisk(p,draw);return '';}
 function exportRows(code){const f=fund(code);if(!f)return;const csv='\ufeff日期,单位净值,日收益率(%)\n'+f.rows.map(x=>`${x.date},${x.unitNav},${x.dailyPct}`).join('\n');const a=document.createElement('a'),u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.href=u;a.download=`${code}-历史净值.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
 return {S,render,load,exportRows};
})();
