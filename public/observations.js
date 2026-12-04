window.CrystalObservations=(()=>{
 const CONFIG={
  semi:{label:'半导体',code:'008888',etf:'159995',index:'国证半导体芯片指数 980017',sub:'华夏国证半导体芯片 ETF 联接 C',indexUrl:'https://www.cnindex.com.cn/module/index-detail.html?act_menu=1&indexCode=980017',scaleUrl:'https://dataclouds.cninfo.com.cn/sjother2/fund/2026/20261027/12b6d3f43d3aaad23ac5fd7cb8223a94.pdf',strategies:[
   {title:'指数跟踪',author:'华夏基金 · 基金三季报',date:'2026-10-27',summary:'主要投资目标 ETF，目标是贴近国证半导体芯片指数。',detail:'报告披露通过交易所买卖或申购赎回目标 ETF 来跟踪指数，也可投资指数成份股。观察这一路径时，核对基金、目标 ETF 与国证芯片指数的收益差，并区分基金费用和申赎带来的影响。',scope:'对应本页基金 008888；这是基金自身运作方式。',url:'https://dataclouds.cninfo.com.cn/sjother2/fund/2026/20261027/12b6d3f43d3aaad23ac5fd7cb8223a94.pdf'},
   {title:'分批观察高波动',author:'嘉实基金 · 半导体投教文章',date:'2026-11-03',summary:'认为高弹性芯片品种可用定投淡化择时，同时关注买入起点。',detail:'嘉实基金讨论的是科创芯片 ETF 588200 及其联接基金，强调定投可分散一次性买入时点的影响，但不能消除高波动与估值风险。这里保留其研究思路，不直接套用到华夏 008888。',scope:'来源产品跟踪上证科创板芯片指数，与本页国证芯片指数不同。',url:'https://www.jsfund.cn/main/a/20261103/484266.shtml'},
   {title:'估值与产业链观察',author:'嘉实基金 · 芯片主题研究',date:'2026-12-01',summary:'分开看产业链覆盖、历史估值位置与盈利兑现。',detail:'嘉实基金文章讨论科创芯片指数覆盖设计、制造、设备材料和封测，并提示历史估值分位与企业盈利兑现需要一起看。该观点用于形成观察问题；本页展示的是被动指数基金，基金经理不会按这篇文章主动挑选成份股。',scope:'产业观点，不代表 008888 的投资指令或组合调仓规则。',url:'https://www.jsfund.cn/main/a/20261201/484300.shtml'}]},
  gold:{label:'黄金',code:'002611',etf:'159937',index:'上海黄金交易所 Au99.99',sub:'博时黄金 ETF 联接 C',scaleUrl:'https://static.howbuy.com/gkxx/ggfile/2026/2026-10/2026-10-27/5609164.pdf',strategies:[
   {title:'黄金现货跟踪',author:'博时基金 · 基金三季报',date:'2026-10-27',summary:'联接基金主要持有目标 ETF；目标 ETF 以 Au99.99 为主要投资对象。',detail:'博时基金披露联接基金至少以基金资产净值的 90% 投资目标 ETF，目的是紧密跟踪黄金现货表现。观察重点是联接基金、目标 ETF、Au99.99 三者的同期差异。',scope:'对应本页基金 002611；比例来自基金合同口径，不是本站建议仓位。',url:'https://static.howbuy.com/gkxx/ggfile/2026/2026-10/2026-10-27/5609164.pdf'},
   {title:'控制杠杆与择时风险',author:'华安基金许之彦 · 访谈',date:'2026-02-26',summary:'强调黄金波动时控制风险，避免杠杆和一次性重仓。',detail:'许之彦在访谈中指出，对多数投资者而言短期择时困难，应把黄金放在整体资产配置里考虑风险承受能力。这里仅记录其公开观点，不移植访谈中的比例作为本站阈值。',scope:'华安基金经理的市场观点；不是博时基金的实际交易记录。',url:'https://www.huaan.com.cn/news/2026-02-27/234518_1.shtml'},
   {title:'宏观驱动核查',author:'易方达基金张泽峰 · 投研手记',date:'2026-10',summary:'同时观察实际利率、美元及央行购金，避免仅凭单一因素解释金价。',detail:'张泽峰讨论黄金与美国实际利率、美元信用和央行储备多元化的关系，并指出其管理的黄金 ETF 跟踪上金所 Au99.99。本站把这些因素列为研究线索，不据此自动推导加减仓。',scope:'易方达基金经理观点；文中数据和判断有各自统计日期。',url:'https://edu.efunds.com.cn/c/49/49627.shtml'}]}
 };
 const S={data:null,error:null,range:'3m',choices:{semi:0,gold:0},redraw:null};
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const fmt=x=>Number.isFinite(x)?`${x>0?'+':''}${x.toFixed(2)}%`:'—';
 const pct=x=>`<span class="${x>0?'wb-up':x<0?'wb-down':''}">${fmt(x)}</span>`;
 const monthsBefore=(date,n)=>{const [y,m,d]=date.split('-').map(Number),x=new Date(Date.UTC(y,m-1-n,1)),last=new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+1,0)).getUTCDate();return `${x.getUTCFullYear()}-${String(x.getUTCMonth()+1).padStart(2,'0')}-${String(Math.min(d,last)).padStart(2,'0')}`;};
 const stat=(label,value,foot)=>`<div class="wb-stat"><span>${label}</span><strong>${value}</strong><small>${esc(foot)}</small></div>`;
 const card=(title,body,sub='')=>`<section class="card wb-card"><div class="wb-card-head"><h2>${esc(title)}</h2><span>${esc(sub)}</span></div>${body}</section>`;
 function chartData(id){
  const p=CONFIG[id],f=S.data.funds[p.code],last=f.rows.at(-1).date,first=S.range==='all'?'0000-01-01':monthsBefore(last,Number(S.range.slice(0,-1)));
  const selected=f.rows.filter(x=>x.date>=first&&x.date<=last),compare=id==='gold'?S.data.gold.rows:S.data.funds[p.etf].rows;
  const other=new Map(compare.map(x=>[x.date,id==='gold'?x.close:x.wealth]));
  const rows=selected.filter(x=>other.has(x.date));
  if(rows.length<2)return null;
  const baseFund=rows[0].wealth,baseOther=other.get(rows[0].date);
  return {dates:rows.map(x=>x.date),lines:[{name:p.sub,color:'#3667ac',values:rows.map(x=>(x.wealth/baseFund-1)*100),dailyValues:rows.map(x=>x.dailyPct)},{name:id==='gold'?'Au99.99 现货收盘价':'目标 ETF 159995',color:'#9a6c32',values:rows.map(x=>(other.get(x.date)/baseOther-1)*100)}]};
 }
 function render(id,draw){
  const p=CONFIG[id];if(!p)return '';
  if(!S.data)return `<div class="wb-title"><div><small>观察产品 · ${p.label}</small><h1>${p.label} · 基金总览</h1></div></div>${card('观察产品资料',`<p class="wb-specific">${esc(S.error||'正在读取已保存的基金与标的行情…')}</p>`)}`;
  const f=S.data.funds[p.code],etf=S.data.funds[p.etf],last=f.rows.at(-1),scale=f.scale.at(-1),line=chartData(id),selected=p.strategies[S.choices[id]];
  const controls=`<div class="wb-range ob-range" aria-label="观察产品走势图区间">${[['1m','近一月'],['3m','近三月'],['6m','近半年'],['12m','近一年'],['all','全部']].map(([key,label])=>`<button type="button" data-ob-range="${key}" class="${S.range===key?'active':''}">${label}</button>`).join('')}</div>`;
  const note=id==='gold'?'棕线为上金所 Au99.99 收盘价；博时联接基金正式业绩基准为 Au99.99 收益率×95%＋活期存款税后利率×5%。':'棕线为目标 ETF 159995 的复权净值，不是国证芯片指数曲线；<a href="'+p.indexUrl+'" target="_blank" rel="noopener">查看指数编制方 ↗</a>。指数日线未核齐前不以 ETF 冒充指数。';
  const chart=card(id==='gold'?'基金与黄金现货累计收益':'基金与目标 ETF 累计收益',`${line?draw(`wb-ob-${id}`,'观察产品共同日期累计收益',line.dates,line.lines,'共同交易日归零；基金使用复权净值。'): '<p class="wb-specific">共同交易日不足，无法绘制对照曲线。</p>'}<p class="wb-method">${note}</p>`,line?`${line.dates[0]} 至 ${line.dates.at(-1)}`:'');
  const basic=card('基金资料',`<dl class="wb-dl"><dt>基金名称</dt><dd>${esc(f.name)}</dd><dt>基金代码</dt><dd>${p.code}</dd><dt>目标 ETF</dt><dd>${p.etf}</dd><dt>跟踪标的</dt><dd>${esc(p.index)}</dd><dt>基金经理</dt><dd>${esc(f.manager||'以基金公告为准')}</dd><dt>基金净值源</dt><dd><a href="${esc(f.sourceUrl)}" target="_blank" rel="noopener">天天基金公开档案 ↗</a></dd><dt>规模来源</dt><dd><a href="${p.scaleUrl}" target="_blank" rel="noopener">2026 年三季报 ↗</a></dd>${id==='gold'?'<dt>现货行情源</dt><dd><a href="https://www.sge.com.cn/sjzx/quotation_daily_new" target="_blank" rel="noopener">上海黄金交易所 Au99.99 ↗</a></dd>':''}</dl>`);
  const cards=p.strategies.map((x,i)=>`<button type="button" class="ob-strategy ${S.choices[id]===i?'active':''}" data-ob-choice="${i}" aria-pressed="${S.choices[id]===i}"><span>0${i+1} / ${esc(x.author)}</span><strong>${esc(x.title)}</strong><small>${esc(x.summary)}</small></button>`).join('');
  const detail=card(selected.title,`<p class="ob-detail-text">${esc(selected.detail)}</p><p class="wb-method">适用范围：${esc(selected.scope)}</p><a class="ob-source" href="${esc(selected.url)}" target="_blank" rel="noopener">查看原始资料 · ${esc(selected.author)} ↗</a>`,selected.date);
  return `<div class="wb-title"><div><small>观察产品 · ${p.code} → ${p.etf}</small><h1>${p.label} · 基金总览</h1><p>${esc(p.sub)} · 与现有组合分开观察</p></div></div><div class="wb-stats ob-stats">${stat('单位净值',last.unitNav.toFixed(4),last.date)}${stat('日收益',pct(last.dailyPct),last.date)}${stat('近一月',pct((last.wealth/f.rows.find(x=>x.date>=monthsBefore(last.date,1)).wealth-1)*100),'复权净值')}${stat('披露规模',scale?`${scale.value.toFixed(2)} 亿元`:'—',scale?`${scale.date} · 该份额`:'未核实')}</div><div class="wb-filter-row">${controls}</div><div class="wb-grid wb-main-grid">${chart}${basic}</div><div class="ob-section-title"><h2>策略选择</h2><p>以下是不同管理人的公开方法与观点。点击查看依据，不形成本站加减仓建议。</p></div><div class="ob-strategies">${cards}</div>${detail}<p class="wb-method">${esc(S.data.source)} · 基金净值截至 ${last.date} · 最近采集 ${new Date(S.data.fetchedAt).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}。规模是季度披露值，不等于实时规模。</p>`;
 }
 async function load(update){S.redraw=update;try{let response=await fetch('data/observations.json',{cache:'no-store'});if(!response.ok)response=await fetch('/api/observations',{cache:'no-store'});if(!response.ok)throw Error(`观察产品数据 HTTP ${response.status}`);const data=await response.json();for(const p of Object.values(CONFIG))if(!data.funds?.[p.code]?.rows?.length||!data.funds?.[p.etf]?.rows?.length)throw Error(`${p.code} 净值序列缺失`);if(!data.gold?.rows?.length)throw Error('黄金现货序列缺失');S.data=data;S.error=null;}catch(e){S.error=`观察产品数据未能读取：${e.message}`;}update();}
 document.addEventListener('click',event=>{const range=event.target.closest('[data-ob-range]');if(range){S.range=range.dataset.obRange;S.redraw?.();return;}const choice=event.target.closest('[data-ob-choice]');if(choice){const id=document.querySelector('[data-page^="observe-"].active')?.dataset.page.split('-')[1];if(id){S.choices[id]=Number(choice.dataset.obChoice);S.redraw?.();}}});
 return {CONFIG,S,render,load};
})();
