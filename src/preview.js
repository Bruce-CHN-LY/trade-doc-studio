function chargeCents(raw,label,issues){
 if(empty(raw))return {has:false,cents:0};
 const n=num(raw);
 if(n===null||n>=1e9){issues.push(label+'金额格式不正确');return {has:true,cents:null}}
 return {has:n>0,cents:Math.round(n*100)}
}
function stats(type){
 const pl=type==='PL',pre=type==='QT'||type==='PI',alerts=[],code=state.currency;
 const addAlert=(level,msg,fix='',section='')=>{
  if(!alerts.some(a=>a.msg===msg))alerts.push({level,msg,fix,section})
 };
 const items=state.items.filter(x=>Object.values(x).some(z=>!empty(z))&&(pre||num(x.s)!==0)).map((x,i)=>{
 let q=num(pre?x.q:x.s),rate=num(x.rate),pkg=num(x.pkg),nw=num(x.nw),gw=num(x.gw);
 if(q===0||!Number.isInteger(q))q=null;
 if(q===null||!x.name||!pl&&rate===null)addAlert('err','第 '+(i+1)+' 行缺少品名、数量或单价','','items');
 if(!pre&&q>num(x.q)&&num(x.q)!==null)addAlert('err','第 '+(i+1)+' 行实发数量超过订单数量','','items');
 let cents=rate===null||q===null?null:Math.round(Math.round(rate*10000)*q/100);
 if(cents>=1e11||rate!==null&&Math.abs(rate*1e4-Math.round(rate*1e4))>1e-5){addAlert('err','请核对单价精度或总额','','items');cents=null}
 let dim=[x.l,x.w,x.h].map(num),vol=dim.every(z=>z>0)&&pkg>0?dim[0]*dim[1]*dim[2]*pkg/1e6:null;
 if(pl&&(!x.box||!Number.isInteger(pkg)||pkg<=0||nw===null||gw===null||vol===null))addAlert('warn','箱号、箱数、重量或尺寸不完整','','items');
 if(pl&&nw!==null&&gw!==null&&gw<nw)addAlert('err','第 '+(i+1)+' 行毛重低于净重，请核对','','items');
 const hsClean=clean(x.hs).replace(/\./g,'');
 if(!empty(x.hs)&&(!/^[0-9.]+$/.test(clean(x.hs))||hsClean.length<6))addAlert('warn','第 '+(i+1)+' 行 HS 编码（'+clean(x.hs)+'）格式异常或不足 6 位','','items');
 return {...x,q,rate,cents,dim,vol,pkg,nw,gw}
 });
 if(!items.length)addAlert('warn','没有可显示的商品明细','','items');
 const sum=k=>!items.length||items.some(x=>x[k]===null)?null:items.reduce((s,x)=>s+x[k],0);
 let subtotal=sum('cents');if(subtotal>=1e11)subtotal=null;
 const ch=state.charges||blankCharges(),rawIssues=[];
 const fr=pl?{has:false,cents:0}:chargeCents(ch.freight,'运费',rawIssues);
 const ins=pl?{has:false,cents:0}:chargeCents(ch.insurance,'保险费',rawIssues);
 const dis=pl?{has:false,cents:0}:chargeCents(ch.discount,'折扣',rawIssues);
 rawIssues.forEach(m=>addAlert('err',m,'','items'));
 const hasCharges=fr.has||ins.has||dis.has;
 let total=subtotal;
 if(!pl&&subtotal!==null){
  if(fr.cents===null||ins.cents===null||dis.cents===null)total=null;
  else{
   total=subtotal+fr.cents+ins.cents-dis.cents;
   if(total<0){addAlert('err','折扣金额不得超过订单总额','','items');total=null}
   else if(total>=1e11)total=null;
  }
 }
 const hasImg=(type==='QT'||type==='PI')&&items.some(x=>!!x.img);
 const hasHs=items.some(x=>!empty(x.hs));
 const p=fields(),d=docs[type];
 if(!p[7]||!p[8])addAlert('warn','请补充企业英文名称与地址','','company');
 if(!p[15]||!p[16])addAlert('warn','请补充客户名称与地址','','buyer');
 if(!p[d[3]]||!p[d[4]])addAlert('warn','单据编号或日期待填写','','details');
 if(pre&&(!p[27]||!p[28]||!p[29]))addAlert('warn','请确认贸易术语、付款方式与交货期','','trade');
 if((type==='PI'||type==='CI')&&(!p[12]||/[•*]/.test(p[12])))addAlert('warn','收款账号未填写完整（含掩码或为空）','','company');
 // Cross-field consistency checks
 const isDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(clean(s));
 if(type==='QT'&&isDate(p[32])&&isDate(p[33])&&p[33]<p[32])addAlert('err','报价有效期（'+p[33]+'）早于签发日期（'+p[32]+'）','','details');
 if(type==='PI'&&isDate(p[25])&&isDate(p[26])&&p[26]<p[25])addAlert('err','PI 有效期（'+p[26]+'）早于签发日期（'+p[25]+'）','','details');
 if(type==='CI'&&isDate(p[25])&&isDate(p[22])&&p[22]<p[25])addAlert('err','发票日期（'+p[22]+'）早于 PI 日期（'+p[25]+'）','','details');
 if(type==='PL'&&isDate(p[25])&&isDate(p[37])&&p[37]<p[25])addAlert('err','装箱单日期（'+p[37]+'）早于 PI 日期（'+p[25]+'）','','details');
 if(type==='QT'&&!empty(p[34])){
  const note=String(p[34]).toLowerCase();
  const patterns=[
   ['USD',/\b(us dollars?|usd)\b/],
   ['EUR',/\b(euros?|eur)\b/],
   ['CNY',/\b(chinese yuan|rmb|cny)\b/],
   ['GBP',/\b(pounds? sterling|gbp)\b/],
   ['HKD',/\b(hong kong dollars?|hkd)\b/],
   ['AUD',/\b(australian dollars?|aud)\b/],
   ['CAD',/\b(canadian dollars?|cad)\b/],
   ['JPY',/\b(japanese yen|jpy)\b/]
  ];
  const hit=patterns.find(([k,re])=>k!==code&&re.test(note));
  if(hit)addAlert('err','当前结算币种为 '+code+'，但报价备注中仍写着 '+hit[0]+' 币种描述','fixQuoteCurrency','details');
 }
 if(state.demo)addAlert('info','当前含示例资料，请核对日期、编号、条款及收款账号','','details');
 const issues=alerts.map(a=>a.msg);
 return {pl,pre,items,subtotal,total,sum,code,hasImg,hasHs,charges:{freight:fr,insurance:ins,discount:dis,hasAny:hasCharges},alerts,issues}
}
function tableCols(pl,hasImg,hasHs,code){
 if(pl)return {widths:[10,29,10,9,14,14,14],labels:['Case no.','Goods / size','Qty','Pkgs','N.W. (kg)','G.W. (kg)','CBM'],aligns:['l','l','r','r','r','r','r'],types:['box','desc','q','pkg','nw','gw','vol']};
 if(hasImg&&hasHs)return {widths:[6,10,28,13,9,16,18],labels:['No.','Photo','Description of goods','HS Code','Qty','Unit price ('+code+')','Amount ('+code+')'],aligns:['c','c','l','l','r','r','r'],types:['no','img','desc','hs','q','rate','amt']};
 if(hasImg)return {widths:[6,11,36,10,18,19],labels:['No.','Photo','Description of goods','Qty','Unit price ('+code+')','Amount ('+code+')'],aligns:['c','c','l','r','r','r'],types:['no','img','desc','q','rate','amt']};
 if(hasHs)return {widths:[6,35,13,10,17,19],labels:['No.','Description of goods','HS Code','Qty','Unit price ('+code+')','Amount ('+code+')'],aligns:['c','l','l','r','r','r'],types:['no','desc','hs','q','rate','amt']};
 return {widths:[7,44,10,19,20],labels:['No.','Description of goods','Qty','Unit price ('+code+')','Amount ('+code+')'],aligns:['c','l','r','r','r'],types:['no','desc','q','rate','amt']}
}
function documents(t,s=stats(t)){
 const p=fields(),d=docs[t],{pl,pre,items,subtotal,total,sum,code,hasImg,hasHs,charges}=s,qt=t==='QT',pal=firmPalette(firm());
 const f=k=>val(p[k]),or=(a,b)=>p[a]?f(a):f(b),lbl=(name,v)=>'<div><span class="label">'+name+'</span><b>'+v+'</b></div>';
 const agentLine=!empty(p.agent)?'<small>'+esc(clean(p.agent))+'</small>':'';
 const head='<div class="mast">'+(p.logo?'<img alt="" src="'+esc(p.logo)+'">':'')+'<div class="who"><strong>'+esc(p[6]||p[7]||'企业名称')+'</strong><span>'+esc(p[6]?p[7]:'')+'</span>'+agentLine+'</div><div class="kind"><h1>'+d[1]+'</h1><em>DRAFT</em></div></div>'+
 '<div class="meta">'+lbl(({QT:'QUOTE',PI:'PI',CI:'INVOICE',PL:'PACKING LIST'})[t]+' NUMBER',f(d[3]))+lbl(pl?'INVOICE NUMBER':'CONTRACT NUMBER',f(pl?21:19))+lbl('ISSUE DATE',f(d[4]))+lbl('ORIGIN',f(20))+lbl(pre?'VALID UNTIL':pl?'PACKAGING':'CURRENCY',pre?f(d[5]):pl?f(41):code)+'</div>'+
 '<div class="parties"><div><h3>'+(pl?'CONSIGNEE':qt?'QUOTED TO':'BILL TO')+'</h3><b>'+(pl?or(38,15):f(15))+'</b><p>'+(pl?or(39,16):f(16))+'</p></div><div><h3>'+(qt?'SUPPLIER':'SHIPPER')+'</h3><b>'+(qt?f(7):or(17,7))+'</b><p>'+(qt?f(8):or(18,8))+'</p></div></div>';
 const cols=tableCols(pl,hasImg,hasHs,code);
 const th='<table><colgroup>'+cols.widths.map(v=>'<col width="'+v+'%">').join('')+'</colgroup><thead><tr>'+cols.labels.map((v,i)=>'<th class="col-'+cols.aligns[i]+'">'+v+'</th>').join('')+'</tr></thead><tbody>';
 const dec=curInfo(code).dec;
 let rows=items.map((x,i)=>{
  const descBase=esc(x.name||'—').replace(/\s*(\([^()]*[×*][^()]*\))/g,'<span class="spec">$1</span>');
  const desc=pl?descBase+(!empty(x.hs)?'<span class="hs-sub">HS: '+esc(clean(x.hs))+'</span>':'')+(x.dim.every(v=>v>0)?'<small>'+x.dim.join(' × ')+' cm</small>':''):descBase;
  const q=fmt(x.q,0)+(x.unit?'<span class="unit">'+esc(x.unit)+'</span>':'');
  const map={
   no:i+1,
   img:x.img?'<img alt="" src="'+esc(x.img)+'">':'—',
   desc,
   hs:empty(x.hs)?'—':esc(clean(x.hs)),
   q,
   rate:fmt(x.rate,dec,dec===0?0:4),
   amt:fmtMoney(x.cents,code),
   box:esc(x.box||'—'),
   pkg:fmt(x.pkg,0),
   nw:fmt(x.nw,3),
   gw:fmt(x.gw,3),
   vol:fmt(x.vol,3)
  };
  return '<tr>'+cols.types.map((ct,ci)=>{
   const extra=ct==='img'?' col-img':ct==='hs'?' col-hs':'';
   return '<td class="col-'+cols.aligns[ci]+extra+'">'+map[ct]+'</td>'
  }).join('')+'</tr>'
 });
 if(!rows.length)rows.push('<tr><td colspan="'+cols.labels.length+'" class="empty">No items</td></tr>');
 let chargeRows='';
 if(!pl&&charges.hasAny){
  const lines=[['Subtotal',fmtMoney(subtotal,code)]];
  if(charges.freight.has)lines.push(['Freight',fmtMoney(charges.freight.cents,code)]);
  if(charges.insurance.has)lines.push(['Insurance',fmtMoney(charges.insurance.cents,code)]);
  if(charges.discount.has)lines.push(['Discount','-'+fmtMoney(charges.discount.cents,code)]);
  chargeRows='<div class="amount-lines">'+lines.map(([k,v])=>'<div class="amount-line"><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div>';
 }
 const summary=pl?'<div class="totpack">'+['PACKAGES','NET WEIGHT (KG)','GROSS WEIGHT (KG)','VOLUME (CBM)'].map((x,i)=>lbl(x,fmt(sum(['pkg','nw','gw','vol'][i]),i?3:0))).join('')+'</div>':'<div class="amount">'+lbl('AMOUNT IN WORDS',total===null?'To be confirmed':sayMoney(total,code))+'<div>'+chargeRows+'<h3>'+(qt?'QUOTED ':'')+'TOTAL ('+code+')</h3><strong>'+fmtMoney(total,code)+'</strong></div></div>';
 const terms=t==='CI'?'':'<div class="terms">'+(pl?['SHIPPING MARKS','PORT OF LOADING','PORT OF DISCHARGE']:['TRADE TERMS','PAYMENT TERMS','LEAD TIME']).map((n,i)=>'<div><h3>'+n+'</h3>'+esc(p[(pl?[40,42,43]:[27,28,29])[i]]||'To be confirmed')+'</div>').join('')+'</div>';
 const sigImg=p.signature&&p.showSignature?'<img class="sig-img" alt="授权人签名" src="'+esc(p.signature)+'">':'';
 const stampImg=p.stamp&&p.showStamp?'<img class="seal-img" alt="电子公章" src="'+esc(p.stamp)+'">':'';
 const bankRows=[['Beneficiary',or(10,7)]];
 const bAddr=p.beneficiaryAddr?f('beneficiaryAddr'):p[8]?f(8):'';
 if(bAddr)bankRows.push(['Beneficiary Add.',bAddr]);
 bankRows.push(['Bank',f(11)]);
 if(!empty(p.bankAddr))bankRows.push(['Bank Add.',f('bankAddr')]);
 bankRows.push(['Account no.',f(12)],['SWIFT',f(13)]);
 const tail='<div class="ending">'+summary+terms+'<div class="bank"><div><h3>'+(qt?'QUOTATION NOTES':pl?'PACKING DETAILS':'BANK DETAILS')+'</h3>'+(qt||pl?'<p>'+ (qt?esc(p[34]||'—'):'Dimensions in cm. Weights in kg. Volume in m³.<br>A dash indicates unconfirmed packing data.')+'</p>':'<dl>'+bankRows.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>')+'</div><div class="sign"><h3>AUTHORIZED SIGNATURE</h3><div class="sign-pad">'+sigImg+stampImg+'</div><small>Signature and company seal</small></div></div></div>';
 const begin=short=>'<article class="paper '+t.toLowerCase()+(short?' short':'')+(state.draft?'':' formal')+'" data-paper-colors="'+palettePair(pal)+'"><div class="flow">'+head+th;
 const foot=(i,n)=>'<footer><span>'+esc(p[9])+'</span><b>'+t+'　　 '+(i+1)+'　/　'+n+'</b></footer></article>';
 const mount=$('measure');
 mount.innerHTML=begin(false)+rows.join('')+'</tbody></table>'+tail+'</div></article>';
 paintPalettes(mount);
 const paper=mount.firstElementChild;
 let rowEls=[...paper.querySelectorAll('tbody tr')],heights=rowEls.map(e=>e.getBoundingClientRect().height),used=heights.reduce((x,y)=>x+y,0),bottom=paper.querySelector('.ending').getBoundingClientRect().height;
 const avail=()=>1032-(paper.querySelector('tbody').getBoundingClientRect().top-paper.getBoundingClientRect().top);
 const first=avail();paper.classList.add('short');const more=avail();mount.replaceChildren();
 let parts=[],index=0;let tooTall=false;
 while(index<rows.length){
  let space=index===0?first:more,start=index,last=used+bottom<=space,room=space-(last?bottom:50);
  if(last){parts.push(rows.slice(index));break}
  while(index<rows.length-1&&heights[index]<=room){
   if(index>start&&rows.length-index===2&&used+bottom<=more)break;
   room-=heights[index];used-=heights[index++]
  }
  if(index===start){if(start===rows.length-1||heights[start]>space-50)tooTall=true;used-=heights[index++]}
  parts.push(rows.slice(start,index));
 }
 if(tooTall){const m='内容过长，请缩短抬头、商品描述或条款后再打印';if(!s.alerts.some(a=>a.msg===m)){s.alerts.push({level:'err',msg:m,fix:'',section:'items'});s.issues.push(m)}}
 const html=parts.map((a,i)=>begin(i>0)+a.join('')+'</tbody></table>'+(i===parts.length-1?tail:'<div class="continued">Continued on page '+(i+2)+'</div>')+'</div>'+foot(i,parts.length));
 return {html,tooTall}
}
const board=$('board');
function factor(){return zoom??Math.max(.22,Math.min(.93,Math.floor((board.clientWidth-(innerWidth<=860?32:74))/794*100)/100,Math.max(.74,Math.round(innerHeight/1110*100)/100)))}
function layout(){
 if(!board.clientWidth)return;let z=factor();$('pct').textContent=Math.round(z*100)+'%';
 for(let w of $('pages').children){w.style.width=794*z+'px';w.style.height=1122*z+'px';w.firstChild.style.transform='scale('+z+')'}
 pageNav();
}
function pageNav(){
 let list=[...$('pages').children];if(!list.length)return;
 cur=Math.max(0,list.findLastIndex(w=>w.getBoundingClientRect().top<=board.getBoundingClientRect().top+board.clientHeight*.52));
 $('count').textContent=(cur+1)+' / '+list.length;$('prev').disabled=cur===0;$('next').disabled=cur===list.length-1;
}
function go(i){let w=$('pages').children[i];if(w)board.scrollTo({top:w.getBoundingClientRect().top-board.getBoundingClientRect().top+board.scrollTop-18,behavior:'smooth'})}
function paint(reset=false){
 let s=stats(active);let doc=documents(active,s);pages=doc.html;
 $('pages').innerHTML=pages.map(h=>'<div class="wrap">'+h+'</div>').join('');
 paintPalettes($('pages'));
 if(reset)board.scrollTo(0,0);
 layout();$('total').innerHTML=s.pl?fmt(s.sum('pkg'),0)+' <small>件</small>':'<small>'+s.code+'</small>'+fmtMoney(s.total,s.code);
 const errs=s.alerts.filter(a=>a.level==='err').length,warns=s.alerts.filter(a=>a.level==='warn').length;
 const chkBtn=$('check');
 chkBtn.classList.toggle('has-err',errs>0);
 chkBtn.classList.toggle('has-warn',errs===0&&warns>0);
 chkBtn.classList.toggle('is-ok',errs===0&&warns===0);
 $('checkText').textContent=errs>0?'发现 '+errs+' 项异常':warns>0?'待确认 '+warns:'检查通过';
 $('issues').innerHTML=s.alerts.filter(a=>a.level==='err').map(a=>'<div class="alert-item err"><span>'+ic('AlertTriangle')+esc(a.msg)+'</span>'+(a.fix?'<button type="button" class="btn" data-action="'+a.fix+'">一键修复</button>':'')+'</div>').join('');
}
$('check').onclick=()=>{
 let s=stats(active);documents(active,s);
 const body=s.alerts.length?s.alerts.map(a=>'<div class="alert-item '+a.level+'"><span>'+ic(a.level==='err'?'AlertTriangle':a.level==='warn'?'AlertTriangle':'ListChecks')+esc(a.msg)+'</span>'+(a.fix?'<button type="button" class="btn" data-action="'+a.fix+'">一键更正</button>':a.section?'<button type="button" class="btn" data-action="section:'+a.section+'">去修改</button>':'')+'</div>').join(''):'<p style="color:#067647">✓ 未发现异常或缺项。建议最终发送前再核对一次金额、地址和装箱数据。</p>';
 show('出单检查 / '+docs[active][0],body+'<p class="caption">'+(state.draft?'当前为草稿模式，打印/导出的文件将包含 DRAFT 标记（可在预览区顶部切换为正式版）。':'当前为正式模式，打印/导出的文件不含 DRAFT 标记（如需内部校稿，可在预览区顶部开启 DRAFT）。')+'</p>'+action('section:details','单据信息','')+action('section:'+(s.pl?'shipping':'trade'),s.pl?'装箱信息':'交易条款',''))
};
board.onscroll=pageNav;$('next').onclick=()=>go(cur+1);$('prev').onclick=()=>go(cur-1);
function adjust(z){let old=factor();zoom=z;let ratio=factor()/old;let y=(board.scrollTop+board.clientHeight/2)*ratio-board.clientHeight/2;layout();board.scrollTop=y;board.scrollLeft=(board.scrollWidth-board.clientWidth)/2}
$('in').onclick=()=>adjust(Math.min(1.65,factor()+.1));$('out').onclick=()=>adjust(Math.max(.25,factor()-.1));$('fit').onclick=()=>{adjust(Math.min((board.clientWidth-40)/794,(board.clientHeight-54)/1122));go(cur)};$('pct').onclick=()=>adjust(null);
function full(on){$('main').classList.toggle('full',on);$('full').innerHTML=ic(on?'Minimize2':'Maximize2');$('full').title=on?'返回编辑':'展开预览';zoom=null;sizeNames();layout()}
$('full').onclick=()=>full(!$('main').classList.contains('full'));
function mobile(v){$('main').dataset.view=v;document.querySelectorAll('[data-v]').forEach(b=>b.classList.toggle('sel',b.dataset.v===v));sizeNames();layout()}
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>mobile(b.dataset.v));
new ResizeObserver(layout).observe(board);
$('export').onclick=e=>{e.stopPropagation();$('wordMenu').hidden=true;$('printMenu').hidden=!$('printMenu').hidden};
document.addEventListener('click',e=>{if(!e.target.closest('.menuwrap')){$('printMenu').hidden=true;$('wordMenu').hidden=true}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modal').open){$('printMenu').hidden=true;$('wordMenu').hidden=true;full(false)}});
let printAll=false;
function prepare(){let a=(printAll?Object.keys(docs):[active]).map(t=>documents(t));$('printArea').innerHTML=a.map(d=>d.html.join('')).join('');paintPalettes($('printArea'));return !a.some(d=>d.tooTall)}
async function printNow(all){$('printMenu').hidden=true;printAll=all;if(!prepare()){printAll=false;notify('有内容超出页面，请缩短过长的说明再试');return}await Promise.all([...$('printArea').querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));window.print();printAll=false}
$('one').onclick=()=>printNow(false);$('all').onclick=()=>printNow(true);window.onbeforeprint=()=>{if(!$('printArea').childElementCount)prepare()};window.onafterprint=()=>{$('printArea').replaceChildren();printAll=false};
