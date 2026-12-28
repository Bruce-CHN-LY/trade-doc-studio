const $=id=>document.getElementById(id),ic=(n,cl='')=>arts[n]?.replace('class="ico"','class="ico '+cl+'"')||'',esc=x=>String(x??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const clean=x=>String(x??'').trim(),empty=x=>clean(x)==='',num=x=>empty(x)||!Number.isFinite(Number(x))||Number(x)<0?null:Number(x),fmt=(v,d=2,m=d)=>v===null?'—':Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:m}),val=x=>empty(x)?'TBC':esc(x);
const docs={QT:['报价单','QUOTATION','报价',31,32,33],PI:['形式发票','PROFORMA INVOICE','PI',24,25,26],CI:['商业发票','INVOICE','发票',21,22],PL:['装箱单','PACKING LIST','装箱',36,37]};
const CURRENCIES=[
 {code:'USD',label:'USD 美元',s:'US DOLLAR',p:'US DOLLARS',cs:'CENT',cp:'CENTS',dec:2},
 {code:'EUR',label:'EUR 欧元',s:'EURO',p:'EUROS',cs:'CENT',cp:'CENTS',dec:2},
 {code:'CNY',label:'CNY 人民币',s:'CHINESE YUAN',p:'CHINESE YUAN',cs:'FEN',cp:'FEN',dec:2},
 {code:'GBP',label:'GBP 英镑',s:'POUND STERLING',p:'POUNDS STERLING',cs:'PENNY',cp:'PENCE',dec:2},
 {code:'HKD',label:'HKD 港币',s:'HONG KONG DOLLAR',p:'HONG KONG DOLLARS',cs:'CENT',cp:'CENTS',dec:2},
 {code:'AUD',label:'AUD 澳元',s:'AUSTRALIAN DOLLAR',p:'AUSTRALIAN DOLLARS',cs:'CENT',cp:'CENTS',dec:2},
 {code:'CAD',label:'CAD 加元',s:'CANADIAN DOLLAR',p:'CANADIAN DOLLARS',cs:'CENT',cp:'CENTS',dec:2},
 {code:'JPY',label:'JPY 日元',s:'JAPANESE YEN',p:'JAPANESE YEN',cs:'',cp:'',dec:0}
];
const curInfo=(c=state.currency)=>CURRENCIES.find(x=>x.code===c)||CURRENCIES[0];
function bigNumWords(n){
 if(n>=1e9)return bigNumWords(Math.floor(n/1e9))+' BILLION'+(n%1e9?' '+bigNumWords(n%1e9):'');
 return numwords(n)
}
function sayMoney(cents,code=state.currency){
 const c=curInfo(code),n=Math.floor(cents/100),f=cents%100;
 if(c.dec===0)return bigNumWords(Math.round(cents/100))+' '+c.p+' ONLY';
 return bigNumWords(n)+' '+(n===1?c.s:c.p)+(f?' AND '+bigNumWords(f)+' '+(f===1?c.cs:c.cp):'')+' ONLY'
}
function fmtMoney(cents,code=state.currency){
 if(cents===null||cents===undefined)return '—';
 const d=curInfo(code).dec;
 return fmt(d===0?Math.round(cents/100):cents/100,d,d)
}
const THEMES=[
 {id:'red-navy',name:'经典红蓝',primary:'#192E40',accent:'#AD3028'},
 {id:'tech-blue',name:'科技蓝',primary:'#153B64',accent:'#2878C8'},
 {id:'emerald',name:'翡翠绿',primary:'#16483E',accent:'#20866B'},
 {id:'black-gold',name:'黑金商务',primary:'#25282D',accent:'#A17C38'},
 {id:'industrial-orange',name:'工业橙',primary:'#293D50',accent:'#C45D20'},
 {id:'slate-purple',name:'深紫灰',primary:'#393550',accent:'#7762A5'}
];
const isHex=v=>/^#[0-9a-fA-F]{6}$/.test(String(v||'').trim());
const normHex=(v,fb)=>{let s=String(v||'').trim();if(/^[0-9a-fA-F]{6}$/.test(s))s='#'+s;return isHex(s)?s.toUpperCase():fb};
const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mixHex=(h1,h2,w)=>{const a=hexRgb(h1),b=hexRgb(h2);return '#'+a.map((v,i)=>Math.round(v*(1-w)+b[i]*w).toString(16).padStart(2,'0')).join('')};
const onColor=h=>{const [r,g,b]=hexRgb(h).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return (0.2126*r+0.7152*g+0.0722*b)>0.42?'#17263e':'#ffffff'};
function firmPalette(f){
 const safe=f||blankFirm();
 const preset=THEMES.find(t=>t.id===safe.theme);
 const primary=normHex(safe.primary,preset?preset.primary:THEMES[0].primary);
 const accent=normHex(safe.accent,preset?preset.accent:THEMES[0].accent);
 const tint=mixHex(primary,'#FFFFFF',0.935),rule=mixHex(primary,'#FFFFFF',0.79),foot=mixHex(primary,'#FFFFFF',0.76),sign=mixHex(primary,'#FFFFFF',0.38),muted=mixHex(primary,'#6B7785',0.62),onP=onColor(primary);
 const name=preset?preset.name:'自定义配色';
 return {primary,accent,tint,rule,foot,sign,muted,onP,name}
}
// Packaged WebViews block style attributes under Tauri's style nonce.
// Carry only validated colors in markup, then set known CSS variables on the DOM.
function palettePair(pal){
 return normHex(pal.primary,THEMES[0].primary)+' '+normHex(pal.accent,THEMES[0].accent)
}
function paintPaper(el,pal){
 const colors={p:pal.primary,a:pal.accent,t:pal.tint,r:pal.rule,f:pal.foot,s:pal.sign,m:pal.muted,'on-p':pal.onP};
 for(const [key,value] of Object.entries(colors))el.style.setProperty('--'+key,value)
}
function paintPalettes(root){
 for(const el of root.querySelectorAll('[data-paper-colors]')){
  const [primary,accent]=el.dataset.paperColors.split(' ');
  paintPaper(el,firmPalette({theme:'custom',primary,accent}))
 }
 for(const el of root.querySelectorAll('[data-swatch-colors],[data-ui-colors]')){
  const prefix=el.dataset.uiColors?'--u':'--s';
  const [primary,accent]=(el.dataset.uiColors||el.dataset.swatchColors).split(' ');
  el.style.setProperty(prefix+'p',primary);
  el.style.setProperty(prefix+'a',accent)
 }
}
const STORAGE_KEY='export_doc_studio_v1';
const UI_THEMES=[
 {id:'classic-blue',name:'经典科技蓝',primary:'#245BD8',accent:'#1746B8'},
 {id:'red-navy',name:'经典红蓝',primary:'#192E40',accent:'#AD3028'},
 {id:'emerald',name:'翡翠绿',primary:'#166552',accent:'#0F4C3E'},
 {id:'black-gold',name:'黑金商务',primary:'#25282D',accent:'#A17C38'},
 {id:'industrial-orange',name:'工业橙',primary:'#C45D20',accent:'#293D50'},
 {id:'slate-purple',name:'深紫灰',primary:'#52458A',accent:'#352E5B'}
];
function applyUiTheme(){
 const ut=state.uiTheme||UI_THEMES[0];
 const p=normHex(ut.primary,UI_THEMES[0].primary);
 const a=normHex(ut.accent,mixHex(p,'#000000',0.22));
 const soft=mixHex(p,'#FFFFFF',0.91);
 const border=mixHex(p,'#FFFFFF',0.74);
 const dark=mixHex(p,'#000000',0.18);
 const root=document.documentElement;
 root.style.setProperty('--blue',p);
 root.style.setProperty('--blue-dark',dark);
 root.style.setProperty('--blue-soft',soft);
 root.style.setProperty('--blue-border',border);
 root.style.setProperty('--blue-grad',`linear-gradient(155deg,${p},${a})`);
}
const uid=(p='id')=>p+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const blankFirm=()=>({id:uid('f'),6:'',7:'',agent:'',8:'',9:'',10:'',beneficiaryAddr:'',11:'',bankAddr:'',12:'',13:'',17:'',18:'',logo:'',stamp:'',showStamp:true,signature:'',showSignature:true,theme:'red-navy',primary:'#192E40',accent:'#AD3028'});
const blankCharges=()=>({freight:'',insurance:'',discount:''});
const blankCustomer=()=>({id:uid('c'),name:'',address:'',consignee:'',consigneeAddr:'',bankName:'',bankAddr:'',account:'',swift:'',beneficiary:'',beneficiaryAddr:'',contact:'',logo:''});
const blankParams=()=>({15:'',16:'',19:'',20:'',21:'',22:'',24:'',25:'',26:'',27:'',28:'',29:'',31:'',32:'',33:'',34:'',36:'',37:'',38:'',39:'',40:'',41:'',42:'',43:'',cBankName:'',cBankAddr:'',cAccount:'',cSwift:'',cBeneficiary:'',cBeneficiaryAddr:''});
const DEFAULT_FX={USD:1,EUR:0.92,CNY:7.25,GBP:0.79,HKD:7.78,AUD:1.52,CAD:1.38,JPY:155};
function fxRate(code){
 const r=Number((state.fxRates||{})[code]??DEFAULT_FX[code]);
 return Number.isFinite(r)&&r>0?r:(DEFAULT_FX[code]||1)
}
function convertAmount(val,fromCode,toCode){
 const n=num(val);if(n===null)return null;
 if(fromCode===toCode)return n;
 const usd=n/fxRate(fromCode);
 const out=usd*fxRate(toCode);
 const d=curInfo(toCode).dec;
 return Number(out.toFixed(d===0?0:2))
}
function resolveCatalogPrice(c,targetCur){
 const pCur=CURRENCIES.some(x=>x.code===c.currency)?c.currency:'USD';
 const custom=c.prices&&typeof c.prices==='object'?c.prices:{};
 if(pCur===targetCur)return {rate:!empty(c.rate)?clean(c.rate):'',source:'base',pCur};
 if(!empty(custom[targetCur])&&num(custom[targetCur])!==null)return {rate:clean(custom[targetCur]),source:'custom',pCur};
 if(!empty(c.rate)&&num(c.rate)!==null){
  const conv=convertAmount(c.rate,pCur,targetCur);
  if(conv!==null)return {rate:String(conv),source:'fx',pCur}
 }
 return {rate:'',source:'none',pCur}
}
const blankCatalog=()=>({id:uid('p'),name:'',unit:'',currency:'USD',rate:'',prices:{},hs:'',img:'',nw:'',gw:'',l:'',w:'',h:''});
const blank=()=>({name:'',unit:'',q:'1',rate:'',s:'',hs:'',img:'',box:'',pkg:'',nw:'',gw:'',l:'',w:'',h:''});
const INCOTERM_TPLS=['FOB Shanghai','FOB Qingdao','FOB Tianjin','FOB Shenzhen','CIF ','CFR ','EXW ','DAP ','DDP '];
const PAYMENT_TPLS=[
 '30% T/T deposit, 70% balance before shipment',
 '100% T/T in advance',
 '50% T/T deposit, 50% against copy of B/L',
 '30% T/T deposit, 70% against copy of B/L',
 '100% irrevocable L/C at sight',
 'T/T 30 days after B/L date'
];
const LEAD_TPLS=[
 'In stock, 3-5 working days after payment',
 '10-15 working days after deposit',
 '20-25 days after deposit',
 '30-35 days after deposit',
 '45 days after deposit / L/C'
];
const curNoteName=(c=state.currency)=>({USD:'US dollars',EUR:'euros',CNY:'Chinese yuan (CNY)',GBP:'pounds sterling',HKD:'Hong Kong dollars',AUD:'Australian dollars',CAD:'Canadian dollars',JPY:'Japanese yen'})[c]||c;
const qtNoteTpls=()=>[
 'Prices are quoted in '+curNoteName()+' and are valid through the date shown above.',
 'Quoted in '+curNoteName()+'. Subject to final confirmation upon order placement. Bank charges outside China are for buyer\'s account.',
 'Prices are quoted in '+curNoteName()+', excluding destination customs duties and import taxes.'
];

// Clean blank initial state — ZERO sample companies, customers, products, orders, or images.
let state={
 version:1,
 demo:false,
 draft:false,
 currency:'USD',
 fxRates:{...DEFAULT_FX},
 charges:blankCharges(),
 org:-1,
 firmId:'',
 firmSnapshot:null,
 customerId:'',
 customerSnapshot:null,
 tempConsignee:false,
 syncUiTheme:true,
 uiTheme:{id:'classic-blue',primary:'#245BD8',accent:'#1746B8'},
 savedUiThemes:[],
 firms:[],
 customers:[],
 catalog:[],
 orders:[],
 orderStatus:'quoting',
 params:blankParams(),
 items:[]
};

let active='QT',dirty=false,zoom=null,pages=[],cur=0,folded=new Set(['trade','shipping']),task,editRow=-1,chargesOpen=false,fxOpen=false,saveTimer=null;
let draftFirm=null,editingFirmId='',draftFirmCustomColor=false,firmFormReturnToEditor=false;
let draftCustLogo='',draftCatImg='',custFormReturnToEditor=false;

// Returns the active firm for preview/export/editor: frozen snapshot on order first, else library selection, else empty placeholder.
const EMPTY_FIRM=Object.freeze({...blankFirm(),id:''});
function firm(){
 if(appMode==='editor'&&state.firmSnapshot&&typeof state.firmSnapshot==='object')return state.firmSnapshot;
 if(state.org>=0&&state.firms[state.org])return state.firms[state.org];
 if(state.firms.length)return state.firms[0];
 return EMPTY_FIRM;
}
function libFirmForHome(){
 if(state.org>=0&&state.firms[state.org])return state.firms[state.org];
 if(state.firms.length)return state.firms[0];
 return EMPTY_FIRM;
}
function fields(){
 return {...state.params,...firm()};
}
function firmDiffersFromLib(snap,lib){
 if(!snap||!lib)return false;
 const keys=['6','7','agent','8','9','10','beneficiaryAddr','11','bankAddr','12','13','17','18','logo','stamp','showStamp','signature','showSignature','theme','primary','accent'];
 return keys.some(k=>String(snap[k]??'')!==String(lib[k]??''));
}
function custDiffersFromLib(snap,lib){
 if(!snap||!lib)return false;
 const keys=['name','address','consignee','consigneeAddr','bankName','bankAddr','account','swift','beneficiary','beneficiaryAddr'];
 return keys.some(k=>String(snap[k]??'')!==String(lib[k]??''));
}
function applyCustomerToParams(c,keepTempConsignee=false){
 if(!c)return;
 state.params[15]=c.name||'';
 state.params[16]=c.address||'';
 if(!keepTempConsignee){
  state.params[38]=c.consignee||'';
  state.params[39]=c.consigneeAddr||'';
 }
 state.params.cBankName=c.bankName||'';
 state.params.cBankAddr=c.bankAddr||'';
 state.params.cAccount=c.account||'';
 state.params.cSwift=c.swift||'';
 state.params.cBeneficiary=c.beneficiary||'';
 state.params.cBeneficiaryAddr=c.beneficiaryAddr||'';
}
function persistStateNow(){
 clearTimeout(saveTimer);
 try{
  if(typeof desk!=='undefined'&&desk.isDesktop()&&desk.configured){
   desk.saveState(state).catch(err=>console.error('SQLite save failed:',err));
  }else{
   localStorage.setItem(STORAGE_KEY,JSON.stringify(state));
  }
 }catch{}
}
function saveLocal(){
 clearTimeout(saveTimer);
 saveTimer=setTimeout(persistStateNow,200);
}
function attr(key){return ' data-key="'+key+'"'}
function field(label,k,ph='',kind='',wide=false){
 let x=fields()[k]??'';
 return '<label class="'+(wide?'wide':'')+'">'+label+(kind==='area'?'<textarea rows="2" maxlength="360"'+attr(k)+' placeholder="'+esc(ph)+'">'+esc(x)+'</textarea>':'<input autocomplete="off" type="'+(kind||'text')+'" maxlength="150" value="'+esc(x)+'"'+attr(k)+' placeholder="'+esc(ph)+'">')+'</label>'
}
const link=(a,title,i,cl='')=>'<button type="button" class="link '+cl+'" data-action="'+a+'">'+(i?ic(i):'')+title+'</button>';
const action=(a,title,cl='primary')=>'<button type="button" class="btn '+cl+'" data-action="'+a+'">'+title+'</button>';
function panel(id,icon,title,body,actions='',count=''){
 let hide=folded.has(id);
 return '<section id="sec-'+id+'" class="panel '+(hide?'fold':'')+'"><div class="hrow"><button type="button" class="heading" aria-expanded="'+(!hide)+'" data-action="toggle:'+id+'">'+ic(icon)+title+count+ic('ChevronDown','arrow')+'</button><div class="actions">'+actions+'</div></div><div class="inside">'+body+'</div></section>'
}
function grid(...s){return '<div class="grid">'+s.join('')+'</div>'}

// Separated Enterprise selector card (no repeated firm form inside order editor!)
function identity(){
 const fCnt=state.firms.length;
 const curF=state.firmSnapshot||(state.org>=0?state.firms[state.org]:null);
 const libF=state.firmId?state.firms.find(x=>x.id===state.firmId):null;
 const isSavedOrd=state.orders.some(o=>o.id===activeOrderId);
 const drifted=isSavedOrd&&libF&&firmDiffersFromLib(curF,libF);
 const opts='<option value="">'+(fCnt?'请选择开单企业抬头…':'尚未建立企业抬头，请点右侧“+ 新建”')+'</option>'+
  state.firms.map(x=>'<option value="'+esc(x.id)+'"'+(curF&&curF.id===x.id?' selected':'')+'>'+esc(x[6]||x[7]||'未命名企业')+'</option>').join('');
 let card='';
 if(!curF||(!curF[6]&&!curF[7])){
  card='<div class="entity-card empty">尚未选择企业抬头。企业名称、Logo、配色、公章、签名及银行账户均在「企业库」统一维护，订单保存时自动冻结快照。</div>';
 }else{
  const pal=firmPalette(curF);
  const logoEl=curF.logo?'<img class="entity-card-logo" src="'+esc(curF.logo)+'" alt="">':'<div class="entity-card-logo-ph">'+ic('Building2')+'</div>';
  const hasBank=!empty(curF[11])&&!empty(curF[12])&&!/[•*]/.test(curF[12]);
  const hasSeal=!!curF.stamp&&curF.showStamp;
  const hasSig=!!curF.signature&&curF.showSignature;
  card='<div class="entity-card">'+
   '<div class="entity-card-top">'+logoEl+'<div class="entity-card-info"><strong>'+esc(curF[6]||curF[7]||'未命名企业')+'</strong><span>'+esc(curF[6]?curF[7]:curF[8])+'</span></div></div>'+
   '<div class="entity-card-meta">'+
    '<span class="meta-chip"><i class="cdot" data-swatch-colors="'+palettePair(pal)+'"></i>'+esc(pal.name)+'</span>'+
    '<span class="meta-chip '+(hasBank?'ok':'warn')+'">'+(hasBank?'银行已配':'银行待完善')+'</span>'+
    (hasSeal?'<span class="meta-chip ok">公章启用</span>':'')+
    (hasSig?'<span class="meta-chip ok">签名启用</span>':'')+
    (isSavedOrd?'<span class="meta-chip snap">快照已冻结</span>':'')+
   '</div>'+
   '<div class="subrow" style="margin-top:2px">'+
    (libF?link('editFirmFromEditor:'+esc(libF.id),'编辑主库企业','Pencil','mute'):'')+
    (drifted?link('syncFirmSnapshot','更新本单为最新企业资料','RefreshCw'):'')+
   '</div>'+
  '</div>';
 }
 const pickRow='<div class="entity-pick-row"><select id="orderFirmSel" aria-label="选择开单企业">'+opts+'</select><button type="button" class="btn" data-action="firms" title="打开企业库管理">'+ic('Building2')+'管理</button><button type="button" class="btn" data-action="newFirmFromEditor" title="新建企业抬头">'+ic('Plus')+'新建</button></div>';
 return panel('company','Building2','开单企业（主库引用）',pickRow+card,'',fCnt?'<span class="n">'+fCnt+'</span>':'');
}

// Separated Customer selector card (no repeated customer form inside order editor!)
function customer(){
 const cCnt=state.customers.length;
 const curC=state.customerSnapshot;
 const libC=state.customerId?state.customers.find(x=>x.id===state.customerId):null;
 const isSavedOrd=state.orders.some(o=>o.id===activeOrderId);
 const drifted=isSavedOrd&&libC&&custDiffersFromLib(curC,libC);
 const opts='<option value="">'+(cCnt?'请选择客户…':'尚未建立客户档案，请点右侧“+ 新建”')+'</option>'+
  state.customers.map(x=>'<option value="'+esc(x.id)+'"'+(curC&&curC.id===x.id?' selected':'')+'>'+esc(x.name||'未命名客户')+'</option>').join('');
 const displayName=clean(state.params[15]||curC?.name||'');
 const displayAddr=clean(state.params[16]||curC?.address||'');
 let card='';
 if(!displayName&&!displayAddr){
  card='<div class="entity-card empty">尚未选择客户。客户地址、收货人与银行信息均在「客户库」统一维护；临时收货地址可在下方「装运与包装」单独覆盖。</div>';
 }else{
  const hasBank=!empty(state.params.cBankName)||!empty(state.params.cAccount)||!empty(state.params.cSwift);
  const logoEl=curC?.logo?'<img class="entity-card-logo" src="'+esc(curC.logo)+'" alt="">':'<div class="entity-card-logo-ph">'+ic('ContactRound')+'</div>';
  card='<div class="entity-card">'+
   '<div class="entity-card-top">'+logoEl+'<div class="entity-card-info"><strong>'+esc(displayName||'未命名客户')+'</strong><span>'+esc(displayAddr||'暂无地址')+'</span></div></div>'+
   '<div class="entity-card-meta">'+
    (hasBank?'<span class="meta-chip ok">含客户银行</span>':'<span class="meta-chip">未填客户银行</span>')+
    (curC?.consignee?'<span class="meta-chip">默认收货人：'+esc(curC.consignee)+'</span>':'')+
    (isSavedOrd?'<span class="meta-chip snap">快照已冻结</span>':'')+
   '</div>'+
   '<div class="subrow" style="margin-top:2px">'+
    (libC?link('editCustFromEditor:'+esc(libC.id),'编辑主库客户','Pencil','mute'):'')+
    (drifted?link('syncCustSnapshot','更新本单为最新客户资料','RefreshCw'):'')+
   '</div>'+
  '</div>';
 }
 const pickRow='<div class="entity-pick-row"><select id="orderCustSel" aria-label="选择客户">'+opts+'</select><button type="button" class="btn" data-action="customers" title="打开客户库管理">'+ic('BookUser')+'管理</button><button type="button" class="btn" data-action="newCustFromEditor" title="新建客户">'+ic('Plus')+'新建</button></div>';
 return panel('buyer','ContactRound','客户信息（主库引用）',pickRow+card,'',cCnt?'<span class="n">'+cCnt+'</span>':'');
}

function simpleInput(x,i,k,title,cls=''){
 if(k==='name')return '<textarea rows="1" data-i="'+i+'" data-key="name" maxlength="260" aria-label="第'+(i+1)+'行品名" placeholder="填写品名及规格">'+esc(x.name)+'</textarea>';
 return '<input data-i="'+i+'"'+attr(k)+' class="'+cls+'" aria-label="第'+(i+1)+'行'+title+'" title="'+esc(x[k])+'" value="'+esc(x[k])+'" placeholder="'+(k==='name'?'填写品名及规格':'—')+'" '+(k==='name'?'maxlength="260"':'inputmode="decimal" maxlength="13"')+'>'
}
function chargesBlock(){
 const ch=state.charges||blankCharges();
 const hasAny=!empty(ch.freight)||!empty(ch.insurance)||!empty(ch.discount);
 if(active==='PL')return '';
 if(!chargesOpen&&!hasAny)return '<div class="subrow" style="margin-top:8px">'+link('toggleCharges','添加运费 / 保险 / 折扣','Receipt','mute')+'</div>';
 return '<div class="charges-box"><div class="charges-head"><strong>运费与优惠（'+state.currency+'，可选）</strong>'+link('toggleCharges',hasAny?'清空费用':'收起',null,'mute')+'</div><div class="charges-grid"><label>运费 Freight<input data-charge="freight" inputmode="decimal" maxlength="13" placeholder="0.00" value="'+esc(ch.freight)+'"></label><label>保险费（可选）<input data-charge="insurance" inputmode="decimal" maxlength="13" placeholder="留空不显示" value="'+esc(ch.insurance)+'"></label><label>折扣减免（可选）<input data-charge="discount" inputmode="decimal" maxlength="13" placeholder="留空不显示" value="'+esc(ch.discount)+'"></label></div><p class="charges-tip">仅填写运费时单证显示整体运费；保险费和折扣留空则不显示。</p></div>'
}
function products(){
 const ship=active==='CI'||active==='PL',pl=active==='PL',code=state.currency;
 const curSel=pl?'':'<select id="currencySel" class="cur-select" aria-label="币种" title="切换结算币种">'+CURRENCIES.map(c=>'<option value="'+c.code+'"'+(c.code===code?' selected':'')+'>'+c.code+'</option>').join('')+'</select>';
 let h='<div class="items"><div class="line thead"><span>#</span><span>品名及规格</span><span>'+(ship?'实发':'数量')+'</span><span>'+(pl?'箱数':'单价 ('+code+')')+'</span><span></span></div>';
 state.items.forEach((x,i)=>{
  const lead=x.img?'<span class="item-meta-tags" title="第'+(i+1)+'行（含产品图）"><img class="item-thumb-mini" src="'+esc(x.img)+'" alt=""></span>':'<span>'+(i+1)+'</span>';
  h+='<div class="line">'+lead+simpleInput(x,i,'name','品名')+simpleInput(x,i,ship?'s':'q',ship?'实发量':'订购量','num')+simpleInput(x,i,pl?'pkg':'rate',pl?'箱数':'单价','num')+'<button type="button" class="sq" title="编辑商品、HS编码、图片、包装、复制或删除" aria-label="编辑第'+(i+1)+'行" data-action="item:'+i+'">'+ic('Ellipsis')+'</button></div>'
 });
 const catCnt=state.catalog.length;
 return panel('items','Package','商品明细',h+'</div>'+chargesBlock()+'<div class="sum">'+link('paste','批量粘贴','ClipboardPaste','mute')+'<span>'+(pl?'包装合计':ship?'本批总额':'订单总额')+'</span><b id="total"></b></div><div id="issues"></div>',curSel+link('catalog','商品库'+(catCnt?' ('+catCnt+')':''),'Boxes','mute')+link('addItem','添加','Plus'),'<span class="n">'+state.items.length+'</span>')
}
function tplSelect(targetKey,placeholder,list){
 return '<select class="tpl-select" data-tpl="'+targetKey+'" aria-label="'+esc(placeholder)+'"><option value="">'+esc(placeholder)+'</option>'+list.map(v=>'<option value="'+esc(v)+'">'+esc(v.length>56?v.slice(0,55)+'…':v)+'</option>').join('')+'</select>'
}
function numField(label,k,ph=''){
 const x=fields()[k]??'';
 return '<label><span>'+label+' <button type="button" class="inline-gen" data-action="autoOne:'+k+'" title="自动生成该编号（也可直接手动输入）">生成</button></span><input autocomplete="off" type="text" maxlength="150" value="'+esc(x)+'"'+attr(k)+' placeholder="'+esc(ph)+'"></label>'
}
function details(){
 let d=docs[active];
 const noteBlock=active==='QT'?'<div class="wide">'+field('报价备注',34,'','area',true)+tplSelect('34','选择常用报价备注模板（自动匹配当前币种）…',qtNoteTpls())+'</div>':'';
 const draftBox='<div class="draft-check-box'+(state.draft?' is-draft':'')+'"><label class="checkline"><input type="checkbox" id="draftChk"'+(state.draft?' checked':'')+'>标记为草稿（在单证右上角显示 DRAFT）</label><small>'+(state.draft?'当前将输出带 DRAFT 标记的内部校稿版。':'默认正式版，导出/打印文件不含 DRAFT 标记。')+'</small></div>';
 return panel('details','FileText','单据信息',grid(numField(d[2]+'编号',d[3],'手动输入或点“生成”'),field('签发日期',d[4],'','date'),numField('合同编号',19,'手动输入或点“生成”'),field('原产国',20,'如 China'),d[5]?field('有效期至',d[5],'','date'):active==='PL'?field('关联发票号',21):'',noteBlock)+draftBox,link('autoNumbers','全部自动编号','Sparkles','mute'))
}
function terms(){
 const chips='<div class="tpl-chips">'+INCOTERM_TPLS.map(v=>'<button type="button" class="tpl-chip" data-action="setInco:'+esc(v)+'">'+esc(v.trim())+'</button>').join('')+'</div>';
 return panel('trade','Handshake','交易条款','<div class="one"><div>'+field('贸易术语及地点',27,'如 FOB Shanghai','')+chips+'</div><div>'+field('付款方式',28,'','area')+tplSelect('28','选择常用付款方式模板…',PAYMENT_TPLS)+'</div><div>'+field('交货期',29,'','area')+tplSelect('29','选择常用交货期模板…',LEAD_TPLS)+'</div></div>')
}
function shipSection(){
 const hasTemp=!!state.tempConsignee||!empty(state.params[38])||!empty(state.params[39]);
 const tempBlock=hasTemp
  ?'<div class="temp-consignee"><div class="temp-consignee-head"><span>本次临时收货地址（仅本单有效）</span>'+link('clearTempConsignee','清空并恢复客户默认',null,'mute')+'</div>'+grid(field('临时收货人 (Consignee)',38,'留空同客户名称','',true),field('临时收货地址',39,'留空同客户地址','area',true))+'</div>'
  :'<div class="subrow" style="margin-top:10px">'+link('enableTempConsignee','填写本次临时收货地址（不改客户库）','MapPin','mute')+'</div>';
 return panel('shipping','Truck','装运与包装',grid(field('唛头',40),field('包装种类',41),field('装运港',42),field('目的港',43))+tempBlock+'<p class="caption">在商品行末点击 ··· 填写 HS 编码、产品图、箱号、重量和单箱尺寸。</p>')
}
function sizeNames(){
 for(let el of document.querySelectorAll('.line textarea')){
  if(!el.clientWidth)continue;el.style.height='auto';el.style.height=(el.scrollHeight+2)+'px'
 }
}
window.addEventListener('resize',sizeNames);
function editor(){
 const e=$('editor'),pos=e.scrollTop;
 e.innerHTML=identity()+customer()+products()+details()+terms()+shipSection()+'<p class="caption">企业库、客户库与商品库集中维护；保存订单时自动冻结当时快照，避免日后改库串改历史单据。</p>';
 paintPalettes(e);
 sizeNames();e.scrollTop=pos;updateTop()
}
function updateTop(){
 if(typeof updateHeader==='function')updateHeader();
 if(typeof updateViewerTabs==='function')updateViewerTabs();
 const dt=$('draftToggle');
 if(dt){dt.classList.toggle('is-draft',!!state.draft);dt.setAttribute('aria-pressed',String(!!state.draft));dt.innerHTML='<i></i>'+(state.draft?'草稿 · DRAFT':'正式版');dt.title=state.draft?'当前单证显示 DRAFT 标记，点击切换为正式版':'当前为正式版（无 DRAFT 标记），点击开启 DRAFT 标记'}
 const dc=$('draftChk');
 if(dc){dc.checked=!!state.draft;const box=dc.closest('.draft-check-box');if(box){box.classList.toggle('is-draft',!!state.draft);const sm=box.querySelector('small');if(sm)sm.textContent=state.draft?'当前将输出带 DRAFT 标记的内部校稿版。':'默认正式版，导出/打印文件不含 DRAFT 标记。'}}
 const aa=$('autoArchiveChk');
 if(aa&&typeof desk!=='undefined')aa.checked=!!desk.autoArchiveOnExport;
}
function todayStr(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function addDaysStr(days){const d=new Date();d.setDate(d.getDate()+days);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function nextDocNumbers(){
 const today=todayStr(),ymd=today.replaceAll('-',''),valid=addDaysStr(15);
 let maxSeq=0;
 const scan=(s)=>{const m=String(s||'').match(new RegExp(ymd+'-(\\d{2,})'));if(m)maxSeq=Math.max(maxSeq,parseInt(m[1],10))};
 [state.params[19],state.params[21],state.params[24],state.params[31],state.params[36]].forEach(scan);
 (state.orders||[]).forEach(o=>{[o.contractNo,o.params?.[21],o.params?.[24],o.params?.[31],o.params?.[36]].forEach(scan)});
 const seq=String(maxSeq+1).padStart(2,'0');
 return {19:'SC-'+ymd+'-'+seq,31:'QT-'+ymd+'-'+seq,32:today,33:valid,24:'PI-'+ymd+'-'+seq,25:today,26:valid,21:'CI-'+ymd+'-'+seq,22:today,36:'PL-'+ymd+'-'+seq,37:today}
}
function archiveCurrentOrder(quiet=false){
 const s=stats('QT');
 const totalTxt=s.total===null?'待确认':state.currency+' '+fmtMoney(s.total,state.currency);
 const contract=clean(state.params[19])||clean(state.params[24])||clean(state.params[31])||'未编号-'+todayStr();
 const cust=clean(state.params[15])||'未填客户';
 const activeFirm=firm();
 const firmName=clean(activeFirm[6]||activeFirm[7]||'未选企业');
 const oid=typeof ensureOrderId==='function'?ensureOrderId():uid('o');
 const existIdx=state.orders.findIndex(o=>o.id===oid);
 const prev=existIdx>=0?state.orders[existIdx]:null;
 const frozenFirm=activeFirm&&(activeFirm[6]||activeFirm[7])?{...activeFirm}:null;
 const frozenCust=state.customerSnapshot?{...state.customerSnapshot}:(cust!=='未填客户'?{...blankCustomer(),id:state.customerId||'',name:cust,address:clean(state.params[16])}:null);
 state.firmSnapshot=frozenFirm;
 const snap={
  id:oid,
  status:state.orderStatus||prev?.status||'quoting',
  createdAt:prev?.createdAt||todayStr(),
  savedAt:new Date().toISOString().slice(0,16).replace('T',' '),
  contractNo:contract,
  customerName:cust,
  firmName,
  firmId:state.firmId||frozenFirm?.id||'',
  customerId:state.customerId||frozenCust?.id||'',
  firmSnapshot:frozenFirm,
  customerSnapshot:frozenCust,
  tempConsignee:!!state.tempConsignee,
  firmIdx:state.org,
  currency:state.currency,
  draft:!!state.draft,
  itemCount:state.items.filter(x=>Object.values(x).some(z=>!empty(z))).length,
  totalText:totalTxt,
  charges:{...(state.charges||blankCharges())},
  params:{...state.params},
  items:state.items.map(x=>({...x}))
 };
 if(existIdx>=0){state.orders.splice(existIdx,1);state.orders.unshift(snap);if(!quiet)notify('已保存订单（快照已冻结）：'+contract)}
 else{state.orders.unshift(snap);if(state.orders.length>500)state.orders.length=500;if(!quiet)notify('已保存并创建订单档案：'+contract)}
 dirty=false;state.demo=false;persistStateNow();
 if(typeof desk!=='undefined'&&desk.isDesktop()&&desk.configured){
  desk.syncOrderFolder(snap).catch(err=>console.warn('syncOrderFolder failed:',err));
 }
 updateTop();
 if(typeof appMode!=='undefined'&&appMode==='home')renderHome();
 else if(typeof appMode!=='undefined'&&appMode==='orders')renderOrdersPage();
 return snap
}
function notify(s){clearTimeout(task);$('toast').textContent=s;$('toast').hidden=false;task=setTimeout(()=>$('toast').hidden=true,3200)}
function show(title,body){$('modalTitle').textContent=title;$('content').innerHTML=body;paintPalettes($('content'));if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0}
function closeModal(){$('modal').close();editRow=-1}
function changed(full=false){dirty=true;saveLocal();if(appMode!=='editor')return;if(full)editor();else updateTop();paint()}

// === Enterprise Library & Create/Edit Modal ===
function profiles(){
 const rows=state.firms.map((x,i)=>{
  const pal=firmPalette(x);
  const inEd=appMode==='editor';
  const isSel=inEd?((state.firmSnapshot?.id||'')===x.id):(state.org===i);
  return '<div class="cust-item'+(isSel?' active-row':'')+'">'+
   '<button type="button" data-action="'+(inEd?'pickFirmForOrder:':'editFirmForm:')+esc(x.id)+'" class="profile '+(isSel?'active':'')+'" style="padding:8px 6px">'+
    (x.logo?'<img src="'+esc(x.logo)+'" alt="">':ic('Building2'))+
    '<span>'+esc(x[6]||x[7]||'未命名企业')+'<small>'+esc(x[7]||pal.name)+'</small></span>'+
    '<i class="profile-dot" title="'+pal.name+'" data-swatch-colors="'+palettePair(pal)+'"></i>'+
    (isSel?ic('Check'):'')+
   '</button>'+
   '<button type="button" class="cust-del" title="编辑企业" aria-label="编辑企业" data-action="editFirmForm:'+esc(x.id)+'">'+ic('Pencil')+'</button>'+
   '<button type="button" class="cust-del" title="删除企业" aria-label="删除企业" data-action="delFirmById:'+esc(x.id)+'">'+ic('Trash2')+'</button>'+
  '</div>'
 }).join('');
 const body='<p class="caption">每家企业独立保存 Logo、配色、公章、授权人签名、代理企业与收款银行。修改主库企业不会影响已保存的历史订单快照。</p>'+
  (rows||'<p class="caption" style="padding:14px 4px">企业库还是空的。点击下方「新增企业」建立第一家抬头。</p>')+
  action('newFirmForm','新增企业')+action('done','关闭','');
 show('企业库 ('+state.firms.length+')',body);
}
function firmLogoBoxHtml(){
 const f=draftFirm||blankFirm();
 return (f.logo?'<img src="'+esc(f.logo)+'" alt="企业 Logo">':'<div class="item-img-placeholder">'+ic('Building2')+'</div>')+
  '<div class="item-img-actions"><div class="row">'+link('uploadFirmLogo',f.logo?'更换 Logo':'上传 Logo','ImagePlus')+(f.logo?link('removeFirmLogo','移除','Trash2','danger'):'')+'</div><span>推荐透明 PNG，小于 4 MB</span></div>';
}
function firmSealBoxHtml(){
 const f=draftFirm||blankFirm();
 return '<div class="stamp-grid">'+
  '<div class="stamp-card"><h4>电子公章 (Company Seal)</h4><div class="stamp-row">'+(f.stamp?'<img src="'+esc(f.stamp)+'" alt="电子公章">':'<div class="item-img-placeholder">'+ic('Stamp')+'</div>')+'<div class="item-img-actions"><div class="row">'+link('uploadFirmStamp',f.stamp?'更换公章':'上传公章','ImagePlus')+(f.stamp?link('removeFirmStamp','移除','Trash2','danger'):'')+'</div><small>推荐透明背景 PNG，小于 4 MB</small></div></div>'+(f.stamp?'<label class="checkline" style="margin-top:8px;margin-bottom:0"><input type="checkbox" id="dfShowStamp"'+(f.showStamp?' checked':'')+'>在单证中显示电子公章</label>':'')+'</div>'+
  '<div class="stamp-card"><h4>授权人签名 (Handwritten Signature)</h4><div class="stamp-row">'+(f.signature?'<img src="'+esc(f.signature)+'" alt="授权人签名">':'<div class="item-img-placeholder">'+ic('Pencil')+'</div>')+'<div class="item-img-actions"><div class="row">'+link('uploadFirmSig',f.signature?'更换签名':'上传签名','ImagePlus')+(f.signature?link('removeFirmSig','移除','Trash2','danger'):'')+'</div><small>推荐白底黑字或透明 PNG，小于 4 MB</small></div></div>'+(f.signature?'<label class="checkline" style="margin-top:8px;margin-bottom:0"><input type="checkbox" id="dfShowSig"'+(f.showSignature?' checked':'')+'>在单证中显示授权人签名</label>':'')+'</div>'+
 '</div>';
}
function firmThemeHtml(){
 const f=draftFirm||blankFirm(),pal=firmPalette(f);
 const dots=THEMES.map(t=>'<button type="button" class="swatch '+(f.theme===t.id?'active':'')+'" data-action="dfTheme:'+t.id+'" title="'+t.name+'"><i class="dot" data-swatch-colors="'+palettePair(t)+'"></i><span>'+t.name+'</span></button>').join('');
 const custom=draftFirmCustomColor?'<div class="custom-colors"><label class="color-field"><span>主色</span><div class="color-ctrl"><input type="color" data-dfcolor="primary" value="'+pal.primary.toLowerCase()+'"><input type="text" data-dfhex="primary" maxlength="7" value="'+pal.primary+'"></div></label><label class="color-field"><span>辅助色</span><div class="color-ctrl"><input type="color" data-dfcolor="accent" value="'+pal.accent.toLowerCase()+'"><input type="text" data-dfhex="accent" maxlength="7" value="'+pal.accent+'"></div></label></div>':'';
 return '<div class="theme-box" style="margin-top:8px;padding-top:10px"><div class="theme-head"><strong>'+ic('Palette')+'单证配色 <span class="cur-name" id="dfThemeName">'+pal.name+'</span></strong>'+link('dfToggleCustom',draftFirmCustomColor?'收起自定义':'自定义','SlidersHorizontal','mute')+'</div><div class="swatches">'+dots+'</div>'+custom+'</div>';
}
function captureDraftFirmInputs(){
 if(!draftFirm)return;
 document.querySelectorAll('[data-fform]').forEach(el=>{draftFirm[el.dataset.fform]=el.value});
 const ss=$('dfShowStamp');if(ss)draftFirm.showStamp=ss.checked;
 const sg=$('dfShowSig');if(sg)draftFirm.showSignature=sg.checked;
}
function firmFormModal(id='',fromEditor=false,reuseDraft=false){
 if(!reuseDraft){
  editingFirmId=id||'';
  firmFormReturnToEditor=fromEditor;
  const orig=id?state.firms.find(x=>x.id===id):null;
  draftFirm=orig?{...orig}:{...blankFirm()};
  draftFirmCustomColor=draftFirm.theme==='custom';
 }
 const f=draftFirm,isNew=!editingFirmId;
 const inp=(k,lbl,ph='',area=false,wide=false)=>'<label class="'+(wide?'wide':'')+'">'+lbl+(area?'<textarea data-fform="'+k+'" rows="2" placeholder="'+esc(ph)+'">'+esc(f[k]||'')+'</textarea>':'<input data-fform="'+k+'" value="'+esc(f[k]||'')+'" placeholder="'+esc(ph)+'">')+'</label>';
 show(isNew?'新增企业抬头':'编辑企业资料',
  '<h4>企业 Logo 与基本信息</h4>'+
  '<div class="item-img-box" id="firmLogoBox" style="margin-bottom:12px">'+firmLogoBoxHtml()+'</div>'+
  grid(
   inp('6','企业中文名称','填写中文公司名称',false,true),
   inp('7','企业英文名称','Company English Name',false,true),
   inp('agent','代理企业英文名（可选）','如 Export Agent: XXX CO., LTD.，留空不显示',false,true),
   inp('8','公司英文地址','用于单证右上 / 发货方地址',true,true),
   inp('9','页脚地址（中英文任选）','可填中文、英文或双语地址，留空不显示',false,true),
   inp('17','发货方英文名称（可选）','留空默认使用企业英文名',false,true),
   inp('18','发货地址（可选）','留空默认使用公司英文地址',true,true)
  )+
  '<div id="firmThemeWrap">'+firmThemeHtml()+'</div>'+
  '<h4>收款银行账户（PI / 商业发票显示）</h4>'+
  grid(
   inp('10','收款人 (Beneficiary)','默认使用企业英文名',false,true),
   inp('beneficiaryAddr','收款人地址 (Beneficiary Add.)','默认使用公司英文地址',true,true),
   inp('11','开户行名称 (Bank Name)','',false,true),
   inp('bankAddr','开户行地址 (Bank Add.)','填写银行英文地址，留空不显示',true,true),
   inp('12','收款账号 (Account No.)'),
   inp('13','SWIFT / BIC')
  )+
  '<h4>电子公章与授权人签名</h4><div id="firmSealBox">'+firmSealBoxHtml()+'</div>'+
  '<div class="form-acts">'+action('submitFirmForm','保存企业')+(fromEditor?action('done','取消',''):action('firms','返回企业库',''))+'</div>'
 );
}

// === Customer Library & Create/Edit Modal ===
function renderCustomersList(q=''){
 const kw=clean(q).toLowerCase();
 const inEd=typeof appMode!=='undefined'&&appMode==='editor';
 const list=state.customers.filter(c=>!kw||[c.name,c.address,c.consignee,c.bankName,c.account,c.contact].some(v=>String(v||'').toLowerCase().includes(kw)));
 if(!list.length)return '<p class="caption" style="padding:14px 4px">'+(state.customers.length?'未找到匹配的客户。':'客户库还是空的。可点击上方「新增客户」直接建立长期客户档案。')+'</p>';
 return list.map(c=>{
  const hasBk=!empty(c.bankName)||!empty(c.account)||!empty(c.swift);
  const thumb=c.logo?'<img class="cat-thumb" src="'+esc(c.logo)+'" alt="">':'<div class="cat-thumb-empty">'+ic('ContactRound')+'</div>';
  return '<div class="cust-item">'+thumb+'<button type="button" class="cust-main" data-action="'+(inEd?'pickCust:':'editCustForm:')+esc(c.id)+'"><strong>'+esc(c.name||'未命名客户')+'</strong><small>'+esc(c.address||'无地址')+(c.consignee?' · 收货人：'+esc(c.consignee):'')+(hasBk?' · 含银行账户':'')+'</small></button><button type="button" class="cust-del" title="编辑客户" aria-label="编辑客户" data-action="editCustForm:'+esc(c.id)+'">'+ic('Pencil')+'</button><button type="button" class="cust-del" title="删除该客户" aria-label="删除客户" data-action="delCust:'+esc(c.id)+'">'+ic('Trash2')+'</button></div>'
 }).join('')
}
function customersModal(q=''){
 show('客户库 ('+state.customers.length+')','<div class="ord-toolbar"><div class="cust-search">'+ic('Search')+'<input id="custQuery" type="text" placeholder="搜索客户名称、地址、收货人或开户行…" value="'+esc(q)+'"></div><button type="button" class="btn primary" data-action="newCustForm">'+ic('UserPlus')+'新增客户</button></div><div id="custList">'+renderCustomersList(q)+'</div>'+action('done','关闭',''))
}

// === Product Catalog Library ===
function renderCatalogList(q=''){
 const kw=clean(q).toLowerCase(),inEd=typeof appMode!=='undefined'&&appMode==='editor',orderCur=state.currency;
 const list=state.catalog.filter(c=>!kw||[c.name,c.hs,c.unit,c.currency].some(v=>String(v||'').toLowerCase().includes(kw)));
 if(!list.length)return '<p class="caption" style="padding:14px 4px">'+(state.catalog.length?'未找到匹配的常用商品。':'商品库还是空的。可点击上方「新增商品」直接建立产品档案。')+'</p>';
 return list.map(c=>{
  const pCur=CURRENCIES.some(x=>x.code===c.currency)?c.currency:'USD';
  const dec=curInfo(pCur).dec,hasRate=!empty(c.rate)&&num(c.rate)!==null;
  const priceTxt=hasRate?(pCur+' '+fmt(num(c.rate),dec,dec===0?0:4)):'未设单价';
  const customPairs=Object.entries(c.prices||{}).filter(([k,v])=>k!==pCur&&!empty(v)&&num(v)!==null).map(([k,v])=>k+' '+fmt(num(v),curInfo(k).dec,curInfo(k).dec===0?0:4));
  let hint='';
  if(inEd&&pCur!==orderCur){
   const res=resolveCatalogPrice(c,orderCur);
   const od=curInfo(orderCur).dec;
   if(res.source==='custom')hint=' <span class="cat-fx-hint">(固定价 '+orderCur+' '+fmt(num(res.rate),od,od===0?0:4)+')</span>';
   else if(res.source==='fx')hint=' <span class="cat-fx-hint">(≈ '+orderCur+' '+fmt(num(res.rate),od,od)+')</span>';
  }
  const customLine=customPairs.length?' · '+customPairs.join(' / '):'';
  return '<div class="cust-item">'+(c.img?'<img class="cat-thumb" src="'+esc(c.img)+'" alt="">':'<div class="cat-thumb-empty">'+ic('Package')+'</div>')+'<div class="cust-main"><strong>'+esc(c.name||'未命名商品')+'</strong><small>'+priceTxt+(c.unit?' / '+esc(c.unit):'')+customLine+(c.hs?' · HS '+esc(c.hs):'')+hint+'</small></div>'+(inEd?'<button type="button" class="btn cat-add" data-action="pickCat:'+esc(c.id)+'">'+ic('Plus')+'加入</button>':'')+'<button type="button" class="cust-del" title="编辑商品" aria-label="编辑商品" data-action="editCatForm:'+esc(c.id)+'">'+ic('Pencil')+'</button><button type="button" class="cust-del" title="删除该常用商品" aria-label="删除商品" data-action="delCat:'+esc(c.id)+'">'+ic('Trash2')+'</button></div>'
 }).join('')
}
function fxBarHtml(){
 const fx=state.fxRates||DEFAULT_FX;
 if(!fxOpen)return '<div class="fx-box"><div class="fx-head"><strong>参考汇率（以 1 USD 为基准）</strong>'+link('toggleFx','展开 / 编辑汇率','SlidersHorizontal','mute')+'</div></div>';
 const fieldsHtml=CURRENCIES.filter(c=>c.code!=='USD').map(c=>'<label>1 USD = '+c.code+'<input data-fx="'+c.code+'" inputmode="decimal" maxlength="12" value="'+esc(fx[c.code]??DEFAULT_FX[c.code])+'"></label>').join('');
 return '<div class="fx-box"><div class="fx-head"><strong>参考汇率（以 1 USD 为基准，跨币种加入订单自动折算）</strong>'+link('toggleFx','收起',null,'mute')+'</div><div class="fx-grid">'+fieldsHtml+'</div></div>'
}
function catalogModal(q=''){
 show('商品库 ('+state.catalog.length+')','<div class="ord-toolbar"><div class="cust-search">'+ic('Search')+'<input id="catQuery" type="text" placeholder="搜索品名、规格、HS 编码或币种…" value="'+esc(q)+'"></div><button type="button" class="btn primary" data-action="newCatForm">'+ic('Plus')+'新增商品</button></div>'+fxBarHtml()+'<div id="catList">'+renderCatalogList(q)+'</div>'+action('done','完成',''))
}
function saveItemToCatalog(idx){
 const x=state.items[idx];if(!x)return;
 const name=clean(x.name);if(!name){notify('请先填写商品名称再入库');return}
 const exist=state.catalog.findIndex(c=>clean(c.name).toLowerCase()===name.toLowerCase());
 if(exist>=0){
  const curC=state.catalog[exist],pCur=curC.currency||'USD';
  const prices={...(curC.prices||{})};
  const updated={...curC,unit:clean(x.unit)||curC.unit,hs:clean(x.hs)||curC.hs,img:x.img||curC.img,nw:clean(x.nw)||curC.nw,gw:clean(x.gw)||curC.gw,l:clean(x.l)||curC.l,w:clean(x.w)||curC.w,h:clean(x.h)||curC.h};
  if(pCur===state.currency)updated.rate=clean(x.rate);
  else if(!empty(x.rate))prices[state.currency]=clean(x.rate);
  updated.prices=prices;
  state.catalog[exist]=updated;
  notify('已更新常用商品（写入 '+state.currency+' 定价）：'+name)
 }else{
  state.catalog.unshift({...blankCatalog(),name,unit:clean(x.unit),currency:state.currency,rate:clean(x.rate),prices:{},hs:clean(x.hs),img:x.img||'',nw:clean(x.nw),gw:clean(x.gw),l:clean(x.l),w:clean(x.w),h:clean(x.h)});
  notify('已存入常用商品库（'+state.currency+'）：'+name)
 }
 saveLocal();editor()
}
function rowForm(i){
 if(!Number.isInteger(i)||i<0||!state.items[i])return;
 editRow=i;let x=state.items[i],code=state.currency;
 let h=(k,label,ph='',wide=false)=>'<label class="'+(wide?'wide':'')+'">'+label+'<input data-i="'+i+'"'+attr(k)+' placeholder="'+esc(ph)+'" value="'+esc(x[k])+'" maxlength="'+(k==='name'?260:40)+'"></label>';
 const imgBox='<div class="wide"><label>产品图片（可选）</label><div class="item-img-box">'+(x.img?'<img src="'+esc(x.img)+'" alt="产品图">':'<div class="item-img-placeholder">'+ic('Image')+'</div>')+'<div class="item-img-actions"><div class="row">'+link('uploadItemImg',x.img?'更换图片':'上传产品图','ImagePlus')+(x.img?link('removeItemImg','移除图片','Trash2','danger'):'')+'</div><span>任意商品添加图片后，报价单 (QT) 和形式发票 (PI) 会自动显示图片列；留空则不显示。</span></div></div></div>';
 show('商品明细  /  '+(i+1),grid(h('name','品名及规格','',true),h('hs','HS 编码（可选）','如 8514.39.00，留空不显示'),h('unit','计量单位','PCS / SET'),h('rate','单价 ('+code+')'),h('q','订购数量'),h('s','本批实发数量','未发填 0'),imgBox)+'<h4>本批包装</h4>'+grid(h('box','箱号范围','1–4'),h('pkg','箱数'),h('nw','该行总净重 (kg)'),h('gw','该行总毛重 (kg)'))+'<div class="grid extra cols-3">'+h('l','长 (cm)')+h('w','宽 (cm)')+h('h','高 (cm)')+'</div><p class="caption">长、宽、高按单箱填写。不同箱型分行录入，避免重复统计箱号。</p>'+action('done','完成')+action('saveCat','存为常用','')+action('copy','复制','')+action('del','删除','danger'))
}
function importRows(){
 let lines=$('pasteText').value.trimEnd().split(/\r?\n/).filter(s=>s.trim());
 let add=lines.map(t=>{let [name,q,rate,unit='',s='',box='',pkg='',nw='',gw='',l='',w='',h='',hs='']=t.split('\t').map(t=>t.trim());return {...blank(),name,q,rate,unit,s,box,pkg,nw,gw,l,w,h,hs}});
 if(!add.length||add.some(x=>!x.name||num(x.q)===null||num(x.rate)===null)){$('pasteError').textContent='请检查前三列是否为品名、订购量、单价，用 Tab 分隔。';return}
 if($('replace').checked)state.items=[];state.items.push(...add);closeModal();changed(true);notify('已导入 '+add.length+' 行商品')
}
async function compressImageFile(file,maxDim=260,keepPng=false){
 let reader=new FileReader();
 let data=await new Promise((ok,bad)=>{reader.onload=()=>ok(reader.result);reader.onerror=bad;reader.readAsDataURL(file)});
 let img=new Image();img.src=data;await img.decode();
 const w=img.naturalWidth||1,h=img.naturalHeight||1,scale=Math.min(1,maxDim/Math.max(w,h));
 const cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale));
 const canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;
 canvas.getContext('2d').drawImage(img,0,0,cw,ch);
 return keepPng||file.type==='image/png'?canvas.toDataURL('image/png'):canvas.toDataURL('image/jpeg',0.85)
}
$('newOrder').onclick=()=>{
 const hasData=dirty&&(state.items.some(x=>!empty(x.name))||!empty(state.params[15]));
 show('新建订单','<p>开启一笔全新订单（自动生成今日编号与独立项目文件夹），企业库、客户库与商品库保持不变。</p>'+(hasData?'<p class="warning">当前订单有未保存的修改，建议先保存。</p>':'')+(hasData?action('archiveAndNew','保存当前并新建'):'')+action('newOrder',hasData?'直接新建空白订单':'新建空白订单',hasData?'':'primary')+action('pickRefOrder','引用旧单新建','')+action('done','取消',''));
};
function openSection(id){folded.delete(id);editor();$('sec-'+id)?.scrollIntoView({behavior:'smooth',block:'start'})}

document.addEventListener('click',e=>{
 let el=e.target.closest('[data-action]');if(!el)return;
 let [a,...rest]=el.dataset.action.split(':'),k=rest.join(':'),id=editRow;
 switch(a){
 case 'toggle':{let hide=!folded.has(k);if(hide)folded.add(k);else folded.delete(k);$('sec-'+k).classList.toggle('fold',hide);el.setAttribute('aria-expanded',String(!hide));if(!hide)sizeNames();break}
 case 'goHome':setAppMode('home');break;
 case 'goOrders':ordersFilterStatus='all';setAppMode('orders');break;
 case 'goOrdersStatus':ordersFilterStatus=k||'all';setAppMode('orders');break;
 case 'filterStatus':ordersFilterStatus=k||'all';renderOrdersPage();break;
 case 'newOrderBlank':startBlankOrder();break;
 case 'pickRefOrder':openRefOrderModal();break;
 case 'openOrder':openOrderById(k,false);break;
 case 'openOrderArchive':openOrderById(k,true);break;
 case 'openOrderFolder':{
  const o=state.orders.find(x=>x.id===k)||(k===activeOrderId?currentOrderMeta():null);
  if(o)desk.openOrderFolder(o).catch(err=>notify('无法打开文件夹：'+(err?.message||err)));
  break
 }
 case 'openCurrentFolder':desk.openOrderFolder(currentOrderMeta()).catch(err=>notify('无法打开文件夹：'+(err?.message||err)));break;
 case 'openDataRoot':desk.openDataRoot().catch(err=>notify('无法打开目录：'+(err?.message||err)));break;
 case 'storageModal':storageModal();break;
 case 'pickDataRoot':{
  desk.pickDataRoot().then(async info=>{
   if(!info||!info.configured)return;
   const loaded=await desk.loadState();
   if(loaded){state=normalize(loaded);applyUiTheme()}
   else{persistStateNow()}
   closeModal();refreshFileCounts();
   if(appMode==='home')renderHome();else if(appMode==='orders')renderOrdersPage();else editor();
   notify('已切换数据目录：'+info.dataRoot);
  }).catch(err=>notify('选择目录失败：'+(err?.message||err)));
  break
 }
 case 'useDefaultDataRoot':{
  desk.useDefaultDataRoot().then(async info=>{
   if(!info||!info.configured)return;
   const loaded=await desk.loadState();
   if(loaded){state=normalize(loaded);applyUiTheme()}
   else{persistStateNow()}
   closeModal();refreshFileCounts();
   if(appMode==='home')renderHome();else if(appMode==='orders')renderOrdersPage();else editor();
   notify('已启用默认数据目录：'+info.dataRoot);
  }).catch(err=>notify('初始化目录失败：'+(err?.message||err)));
  break
 }
 case 'dupOrderGo':duplicateOrderById(k);break;
 case 'packOrder':packOrderZip(k);break;
 case 'packCurrentOrder':packOrderZip(activeOrderId);break;
 case 'saveCurrentOrder':archiveCurrentOrder(false);if(viewerMode==='archive')renderArchivePanel();break;
 case 'delOrdPage':{
  const target=state.orders.find(x=>x.id===k);
  state.orders=state.orders.filter(x=>x.id!==k);
  if(activeOrderId===k)activeOrderId='';
  idbDeleteOrderFiles(k).then(()=>refreshFileCounts());
  if(target&&typeof desk!=='undefined'&&desk.isDesktop()&&desk.configured)desk.deleteOrderData(target).catch(()=>{});
  persistStateNow();updateTop();
  if(appMode==='orders')renderOrdersPage();else if(appMode==='home')renderHome();
  notify('已删除该订单记录及其附件索引');break
 }
 case 'openArchive':viewerMode='archive';updateViewerTabs();renderArchivePanel();break;
 case 'setArchCat':activeArchiveCat=k;renderArchivePanel();break;
 case 'triggerArchUpload':pendingUploadCat=k||activeArchiveCat;$('archFileInput').click();break;
 case 'prevFile':previewArchiveFile(k);break;
 case 'dlFile':downloadArchiveFile(k);break;
 case 'delFile':{
  idbDeleteFile(k).then(()=>{refreshCurrentOrderFiles();notify('已删除附件')});break
 }
 case 'enableTempConsignee':state.tempConsignee=true;folded.delete('shipping');editor();break;
 case 'clearTempConsignee':state.tempConsignee=false;state.params[38]='';state.params[39]='';changed(true);notify('已清空临时收货地址，恢复客户默认');break;
 case 'syncFirmSnapshot':{
  const libF=state.firms.find(x=>x.id===state.firmId);
  if(libF){state.firmSnapshot={...libF};changed(true);notify('已将本单企业信息同步为企业库最新版本')}
  break
 }
 case 'syncCustSnapshot':{
  const libC=state.customers.find(x=>x.id===state.customerId);
  if(libC){state.customerSnapshot={...libC};applyCustomerToParams(libC,state.tempConsignee);changed(true);notify('已将本单客户信息同步为客户库最新版本')}
  break
 }
 case 'uiThemeModal':uiThemeModal();break;
 case 'pickUiTheme':{
  const t=UI_THEMES.find(x=>x.id===k)||(state.savedUiThemes||[]).find(x=>x.id===k);
  if(t){state.uiTheme={id:t.id,primary:t.primary,accent:t.accent};applyUiTheme();saveLocal();uiThemeModal();notify('已切换系统配色：'+t.name)}
  break
 }
 case 'syncUiFromFirm':{
  const pal=firmPalette(libFirmForHome());
  state.uiTheme={id:'custom',primary:pal.primary,accent:pal.accent};
  applyUiTheme();saveLocal();uiThemeModal();notify('系统界面已跟随当前企业配色');break
 }
 case 'saveUiTheme':{
  const name=clean($('newThemeName')?.value||'');
  if(!name){notify('请先输入自定义主题名称');break}
  const ut=state.uiTheme||UI_THEMES[0];
  const entry={id:uid('ut'),name,primary:normHex(ut.primary,UI_THEMES[0].primary),accent:normHex(ut.accent,UI_THEMES[0].accent)};
  if(!Array.isArray(state.savedUiThemes))state.savedUiThemes=[];
  state.savedUiThemes.unshift(entry);
  state.uiTheme={id:entry.id,primary:entry.primary,accent:entry.accent};
  applyUiTheme();saveLocal();uiThemeModal();notify('已保存系统配色：'+name);break
 }
 case 'delSavedTheme':{
  state.savedUiThemes=(state.savedUiThemes||[]).filter(x=>x.id!==k);
  saveLocal();uiThemeModal();notify('已删除自定义配色');break
 }
 case 'homeTheme':{
  const t=THEMES.find(x=>x.id===k);if(!t)break;
  if(state.firms.length){
   const idx=state.org>=0?state.org:0;state.org=idx;
   state.firms[idx].theme=t.id;state.firms[idx].primary=t.primary;state.firms[idx].accent=t.accent;
  }
  if(state.syncUiTheme!==false||!state.firms.length){state.uiTheme={id:t.id,primary:t.primary,accent:t.accent};applyUiTheme()}
  saveLocal();renderHome();notify('已预览并应用配色：'+t.name);break
 }
 case 'homeSavedTheme':{
  const t=(state.savedUiThemes||[]).find(x=>x.id===k);if(!t)break;
  if(state.firms.length){
   const idx=state.org>=0?state.org:0;state.org=idx;
   state.firms[idx].theme='custom';state.firms[idx].primary=t.primary;state.firms[idx].accent=t.accent;
  }
  if(state.syncUiTheme!==false||!state.firms.length){state.uiTheme={id:t.id,primary:t.primary,accent:t.accent};applyUiTheme()}
  saveLocal();renderHome();notify('已套用预设：'+t.name);break
 }
 case 'saveHomeTheme':{
  const name=clean($('homeThemeName')?.value||'');
  if(!name){notify('请先输入自定义配色名称');$('homeThemeName')?.focus();break}
  const f=libFirmForHome(),pal=state.firms.length?firmPalette(f):{primary:normHex(state.uiTheme?.primary,UI_THEMES[0].primary),accent:normHex(state.uiTheme?.accent,UI_THEMES[0].accent)};
  const entry={id:uid('ut'),name,primary:pal.primary,accent:pal.accent};
  if(!Array.isArray(state.savedUiThemes))state.savedUiThemes=[];
  state.savedUiThemes.unshift(entry);
  if(state.syncUiTheme!==false){state.uiTheme={id:entry.id,primary:entry.primary,accent:entry.accent};applyUiTheme()}
  saveLocal();renderHome();notify('已保存预设：'+name);break
 }
 case 'delHomeTheme':{
  state.savedUiThemes=(state.savedUiThemes||[]).filter(x=>x.id!==k);
  saveLocal();renderHome();notify('已删除自定义预设');break
 }
 case 'toggleDraftHome':{
  state.draft=!state.draft;saveLocal();renderHome();
  notify(state.draft?'已开启 DRAFT 草稿标记':'已切换为正式版（去除 DRAFT 标记）');break
 }
 // Enterprise Library modal actions
 case 'firms':profiles();break;
 case 'newFirmForm':firmFormModal('',false);break;
 case 'newFirmFromEditor':firmFormModal('',true);break;
 case 'editFirmForm':firmFormModal(k,false);break;
 case 'editFirmFromEditor':firmFormModal(k,true);break;
 case 'uploadFirmLogo':captureDraftFirmInputs();$('firmLogoFile').click();break;
 case 'removeFirmLogo':captureDraftFirmInputs();if(draftFirm){draftFirm.logo='';const b=$('firmLogoBox');if(b)b.innerHTML=firmLogoBoxHtml()}break;
 case 'uploadFirmStamp':captureDraftFirmInputs();$('firmStampFile').click();break;
 case 'removeFirmStamp':captureDraftFirmInputs();if(draftFirm){draftFirm.stamp='';const b=$('firmSealBox');if(b)b.innerHTML=firmSealBoxHtml()}break;
 case 'uploadFirmSig':captureDraftFirmInputs();$('firmSigFile').click();break;
 case 'removeFirmSig':captureDraftFirmInputs();if(draftFirm){draftFirm.signature='';const b=$('firmSealBox');if(b)b.innerHTML=firmSealBoxHtml()}break;
 case 'dfTheme':{
  captureDraftFirmInputs();
  const t=THEMES.find(x=>x.id===k);
  if(t&&draftFirm){draftFirm.theme=t.id;draftFirm.primary=t.primary;draftFirm.accent=t.accent;const w=$('firmThemeWrap');if(w){w.innerHTML=firmThemeHtml();paintPalettes(w)}}
  break
 }
 case 'dfToggleCustom':{
  captureDraftFirmInputs();
  draftFirmCustomColor=!draftFirmCustomColor;
  const w=$('firmThemeWrap');if(w){w.innerHTML=firmThemeHtml();paintPalettes(w)};
  break
 }
 case 'submitFirmForm':{
  captureDraftFirmInputs();
  if(!draftFirm)break;
  const cn=clean(draftFirm[6]),en=clean(draftFirm[7]);
  if(!cn&&!en){notify('请至少填写企业中文名称或英文名称');break}
  draftFirm[6]=cn;draftFirm[7]=en;
  let savedObj;
  if(editingFirmId){
   const idx=state.firms.findIndex(x=>x.id===editingFirmId);
   if(idx>=0){state.firms[idx]={...draftFirm,id:editingFirmId};savedObj=state.firms[idx];if(state.org<0)state.org=idx}
   notify('已更新企业主库：'+(cn||en)+'（不影响已冻结的历史订单）');
  }else{
   savedObj={...draftFirm,id:uid('f')};
   state.firms.push(savedObj);
   if(state.org<0)state.org=state.firms.length-1;
   notify('已新增企业：'+(cn||en));
  }
  if(firmFormReturnToEditor&&savedObj&&(!state.firmId||state.firmId===savedObj.id)){
   const isSavedOrd=state.orders.some(o=>o.id===activeOrderId);
   if(!isSavedOrd||!state.firmSnapshot){
    state.firmId=savedObj.id;state.firmSnapshot={...savedObj};
    state.org=state.firms.findIndex(x=>x.id===savedObj.id);
   }
  }
  saveLocal();
  if(firmFormReturnToEditor){closeModal();changed(true)}
  else{if(appMode==='home')renderHome();profiles()}
  break
 }
 case 'pickFirmForOrder':{
  const f=state.firms.find(x=>x.id===k);
  if(f){
   state.firmId=f.id;state.org=state.firms.findIndex(x=>x.id===f.id);
   state.firmSnapshot={...f};
   closeModal();changed(true);notify('已选择企业：'+(f[6]||f[7]));
  }
  break
 }
 case 'delFirmById':{
  const idx=state.firms.findIndex(x=>x.id===k);
  if(idx<0)break;
  const removed=state.firms.splice(idx,1)[0];
  if(state.org>=state.firms.length)state.org=state.firms.length-1;
  else if(state.org>idx)state.org--;
  saveLocal();profiles();
  if(appMode==='home')renderHome();else if(appMode==='editor')editor();
  notify('已从企业库删除：'+(removed[6]||removed[7]||'未命名企业')+'（历史订单快照仍保留）');
  break
 }
 // Customer Library modal actions
 case 'customers':customersModal();break;
 case 'newCustForm':custFormReturnToEditor=false;customerFormModal('');break;
 case 'newCustFromEditor':custFormReturnToEditor=true;customerFormModal('');break;
 case 'editCustForm':custFormReturnToEditor=false;customerFormModal(k);break;
 case 'editCustFromEditor':custFormReturnToEditor=true;customerFormModal(k);break;
 case 'uploadCustLogo':$('custLogoFile').click();break;
 case 'removeCustLogo':{draftCustLogo='';const box=$('custLogoBox');if(box)box.innerHTML=custLogoBoxHtml();break}
 case 'submitCustForm':{
  const vals={};document.querySelectorAll('[data-cform]').forEach(el=>vals[el.dataset.cform]=clean(el.value));
  if(!vals.name){notify('请填写客户名称');break}
  vals.logo=draftCustLogo||'';
  let savedC;
  if(k){
   const idx=state.customers.findIndex(x=>x.id===k);
   if(idx>=0){state.customers[idx]={...state.customers[idx],...vals};savedC=state.customers[idx]}
   notify('已更新客户主库：'+vals.name+'（不影响已冻结的历史订单）');
  }else{
   savedC={...blankCustomer(),...vals};
   state.customers.unshift(savedC);
   notify('已新增客户：'+vals.name);
  }
  if(custFormReturnToEditor&&savedC&&(!state.customerId||state.customerId===savedC.id)){
   const isSavedOrd=state.orders.some(o=>o.id===activeOrderId);
   if(!isSavedOrd||!state.customerSnapshot){
    state.customerId=savedC.id;state.customerSnapshot={...savedC};
    applyCustomerToParams(savedC,state.tempConsignee);
   }
  }
  saveLocal();
  if(custFormReturnToEditor){closeModal();changed(true)}
  else{if(appMode==='home')renderHome();customersModal('')}
  break
 }
 case 'pickCust':{
  const c=state.customers.find(x=>x.id===k);
  if(c){
   state.customerId=c.id;state.customerSnapshot={...c};
   applyCustomerToParams(c,state.tempConsignee);
   closeModal();folded.delete('buyer');changed(true);notify('已选择客户：'+c.name)
  }
  break
 }
 case 'delCust':{
  state.customers=state.customers.filter(x=>x.id!==k);saveLocal();
  const q=$('custQuery')?.value||'';customersModal(q);
  if(appMode==='editor')editor();else if(appMode==='home')renderHome();
  notify('已从客户库删除（历史订单快照仍保留）');
  break
 }
 // Catalog modal actions
 case 'newCatForm':catalogFormModal('');break;
 case 'editCatForm':catalogFormModal(k);break;
 case 'uploadCatImg':$('catImgFile').click();break;
 case 'removeCatImg':{draftCatImg='';const box=$('catImgBox');if(box)box.innerHTML=catImgBoxHtml();break}
 case 'submitCatForm':{
  const vals={};document.querySelectorAll('[data-pform]').forEach(el=>vals[el.dataset.pform]=clean(el.value));
  if(!vals.name){notify('请填写商品名称');break}
  const prices={};
  document.querySelectorAll('[data-pprice]').forEach(el=>{
   const curC=el.dataset.pprice,v=clean(el.value);
   if(curC!==vals.currency&&v&&num(v)!==null)prices[curC]=v
  });
  vals.prices=prices;
  vals.img=draftCatImg||'';
  if(k){const idx=state.catalog.findIndex(x=>x.id===k);if(idx>=0)state.catalog[idx]={...state.catalog[idx],...vals};notify('已更新商品：'+vals.name)}
  else{state.catalog.unshift({...blankCatalog(),...vals});notify('已新增商品：'+vals.name)}
  saveLocal();if(appMode==='home')renderHome();catalogModal('');break
 }
 case 'tab':viewerMode='doc';active=k;updateViewerTabs();editor();paint(true);break;
 case 'toggleDraft':state.draft=!state.draft;changed();notify(state.draft?'已开启 DRAFT 草稿标记':'已切换为正式版（去除 DRAFT 标记）');break;
 case 'toggleCharges':{
  const ch=state.charges||blankCharges(),hasAny=!empty(ch.freight)||!empty(ch.insurance)||!empty(ch.discount);
  if(chargesOpen||hasAny){state.charges=blankCharges();chargesOpen=false;changed(true)}
  else{chargesOpen=true;editor()}
  break
 }
 case 'newOrder':closeModal();startBlankOrder();break;
 case 'archiveAndNew':archiveCurrentOrder(true);closeModal();startBlankOrder();break;
 case 'autoNumbers':{
  const nums=nextDocNumbers();
  Object.assign(state.params,nums);
  changed(true);notify('已生成今日全套编号（可随时手动修改）：'+nums[docs[active][3]]);
  break
 }
 case 'autoOne':{
  const nums=nextDocNumbers();
  const key=Number(k);
  if(nums[key]){state.params[key]=nums[key];changed(true);notify('已生成编号：'+nums[key]+'（可继续手动修改）')}
  break
 }
 case 'setInco':{
  state.params[27]=k;changed(true);
  const inp=$('editor').querySelector('[data-key="27"]');
  if(inp){inp.focus();inp.setSelectionRange(k.length,k.length)}
  break
 }
 case 'fixQuoteCurrency':{
  const note=String(state.params[34]||'');
  const nextName=curNoteName();
  const replaced=note.replace(/\b(US dollars?|USD|euros?|EUR|Chinese yuan(?:\s*\(CNY\))?|RMB|CNY|pounds?(?:\s*sterling)?|GBP|Hong Kong dollars?|HKD|Australian dollars?|AUD|Canadian dollars?|CAD|Japanese yen|JPY)\b/gi,nextName);
  state.params[34]=replaced!==note?replaced:'Prices are quoted in '+nextName+' and are valid through the date shown above.';
  changed(true);if($('modal').open)$('check').onclick();
  notify('已将报价备注币种同步为 '+state.currency);
  break
 }
 case 'addItem':state.items.push(blank());folded.delete('items');changed(true);$('editor').querySelector('[data-i="'+(state.items.length-1)+'"]')?.focus();go(pages.length-1);break;
 case 'toggleFx':fxOpen=!fxOpen;catalogModal($('catQuery')?.value||'');break;
 case 'catalog':catalogModal();break;
 case 'saveCat':saveItemToCatalog(id);break;
 case 'pickCat':{
  const c=state.catalog.find(x=>x.id===k);
  if(c){
   const res=resolveCatalogPrice(c,state.currency);
   let msg='已加入订单：'+c.name;
   if(res.source==='custom')msg='已按自定义固定价加入：'+state.currency+' '+res.rate;
   else if(res.source==='fx')msg='未设 '+state.currency+' 固定价，已按参考汇率折算（'+res.pCur+' '+c.rate+' → '+state.currency+' '+res.rate+'）';
   state.items.push({...blank(),name:c.name,unit:c.unit||'',rate:res.rate,q:'1',s:'1',hs:c.hs||'',img:c.img||'',nw:c.nw||'',gw:c.gw||'',l:c.l||'',w:c.w||'',h:c.h||''});
   folded.delete('items');changed(true);notify(msg)
  }
  break
 }
 case 'delCat':{
  state.catalog=state.catalog.filter(x=>x.id!==k);saveLocal();
  catalogModal($('catQuery')?.value||'');
  if(appMode==='editor')editor();else if(appMode==='home')renderHome();
  notify('已从商品库删除');
  break
 }
 case 'item':{const idx=Number(k);if(Number.isInteger(idx)&&state.items[idx])rowForm(idx);break}
 case 'uploadItemImg':$('itemImgFile').click();break;
 case 'removeItemImg':if(editRow>=0&&state.items[editRow]){state.items[editRow].img='';changed(true);rowForm(editRow);notify('已移除产品图片')}break;
 case 'done':closeModal();if(appMode==='editor')editor();break;
 case 'copy':if(id>=0&&state.items[id]){state.items.splice(id+1,0,{...state.items[id],box:''});closeModal();changed(true)}break;
 case 'del':if(id>=0&&state.items[id]){const item=state.items.splice(id,1)[0];closeModal();changed(true);undo={item,id,order:state};$('toast').hidden=false;clearTimeout(task);$('toast').innerHTML='已移除商品　<button class="toast-undo" data-action="undo">撤销</button>';task=setTimeout(()=>$('toast').hidden=true,6000)}break;
 case 'undo':if(undo&&undo.order===state){state.items.splice(undo.id,0,undo.item);undo=null;changed(true);$('toast').hidden=true}break;
 case 'paste':show('批量粘贴商品','<p>从 Excel 复制明细，不含表头。前三列依次为品名、订购量、单价。可继续填写单位、实发量、箱号、箱数、净重、毛重、长、宽、高、HS编码。</p><textarea id="pasteText" rows="7" placeholder="商品名称\t数量\t单价"></textarea><label class="checkline"><input type="checkbox" id="replace">替换当前全部商品</label><div class="danger" id="pasteError"></div>'+action('append','导入明细'));break;
 case 'append':importRows();break;
 case 'openfile':$('file').click();break;
 case 'load':if(pending){
  const fromXlsx=!!pending._fromXlsx;delete pending._fromXlsx;
  state=pending;pending=null;active='QT';dirty=fromXlsx;
  chargesOpen=!empty(state.charges.freight)||!empty(state.charges.insurance)||!empty(state.charges.discount);
  applyUiTheme();persistStateNow();closeModal();
  if(fromXlsx){activeOrderId='';setAppMode('editor')}
  else if(state.orders&&state.orders.length)setAppMode('home');
  else{activeOrderId='';setAppMode('home')}
  notify('已载入资料')
 }break;
 case 'section':closeModal();$('main').dataset.view='edit';$('main').classList.remove('full');mobile('edit');openSection(k);break;
 }
});

let undo,pending;
function applyDraftFirmColor(role,hex,fromText){
 if(!draftFirm)return;
 draftFirm[role]=hex.toUpperCase();
 const matched=THEMES.find(t=>t.primary===draftFirm.primary&&t.accent===draftFirm.accent);
 draftFirm.theme=matched?matched.id:'custom';
 const other=document.querySelector(fromText?'[data-dfcolor="'+role+'"]':'[data-dfhex="'+role+'"]');
 if(other)other.value=fromText?draftFirm[role].toLowerCase():draftFirm[role];
 document.querySelectorAll('#firmThemeWrap .swatch').forEach(b=>b.classList.toggle('active',b.dataset.action==='dfTheme:'+draftFirm.theme));
 const tn=$('dfThemeName');if(tn)tn.textContent=firmPalette(draftFirm).name;
}
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.id==='custQuery'){$('custList').innerHTML=renderCustomersList(t.value);return}
 if(t.dataset.fx){
  const v=num(t.value);
  if(v!==null&&v>0){
   if(!state.fxRates)state.fxRates={...DEFAULT_FX};
   state.fxRates[t.dataset.fx]=v;saveLocal();
   const cl=$('catList');if(cl)cl.innerHTML=renderCatalogList($('catQuery')?.value||'')
  }
  return
 }
 if(t.id==='catQuery'){$('catList').innerHTML=renderCatalogList(t.value);return}
 if(t.id==='refOrdQuery'){$('refOrdList').innerHTML=renderRefOrderModal(t.value);return}
 if(t.id==='ordersPageQuery'){ordersFilterQuery=t.value;const pos=t.selectionStart;renderOrdersPage();const inp=$('ordersPageQuery');if(inp){inp.focus();try{inp.setSelectionRange(pos,pos)}catch{}}return}
 function applyHomeCustom(role,hex,fromText){
  const f=libFirmForHome();
  let nextP=normHex(state.uiTheme?.primary,UI_THEMES[0].primary),nextA=normHex(state.uiTheme?.accent,UI_THEMES[0].accent);
  if(state.firms.length){
   const idx=state.org>=0?state.org:0;state.org=idx;
   state.firms[idx][role]=hex.toUpperCase();
   const matched=THEMES.find(x=>x.primary===state.firms[idx].primary&&x.accent===state.firms[idx].accent);
   state.firms[idx].theme=matched?matched.id:'custom';
   const pal=firmPalette(state.firms[idx]);nextP=pal.primary;nextA=pal.accent;
   const mini=$('miniA4');if(mini)paintPaper(mini,pal);
   document.querySelectorAll('.look-sw').forEach(b=>b.classList.toggle('active',b.dataset.action==='homeTheme:'+state.firms[idx].theme));
  }else{
   if(role==='primary')nextP=hex.toUpperCase();else nextA=hex.toUpperCase();
   const pal=firmPalette({...blankFirm(),theme:'custom',primary:nextP,accent:nextA});
   const mini=$('miniA4');if(mini)paintPaper(mini,pal);
  }
  const other=document.querySelector(fromText?'[data-home-color="'+role+'"]':'[data-home-hex="'+role+'"]');
  if(other)other.value=fromText?hex.toLowerCase():hex.toUpperCase();
  if(state.syncUiTheme!==false||!state.firms.length){state.uiTheme={id:'custom',primary:nextP,accent:nextA};applyUiTheme()}
  saveLocal()
 }
 if(t.dataset.homeColor){applyHomeCustom(t.dataset.homeColor,t.value,false);return}
 if(t.dataset.homeHex){const v=normHex(t.value,null);if(v)applyHomeCustom(t.dataset.homeHex,v,true);return}
 if(t.dataset.dfcolor){applyDraftFirmColor(t.dataset.dfcolor,t.value,false);return}
 if(t.dataset.dfhex){const v=normHex(t.value,null);if(v)applyDraftFirmColor(t.dataset.dfhex,v,true);return}
 if(t.dataset.uicolor){
  const ut=state.uiTheme={id:'custom',primary:state.uiTheme?.primary||UI_THEMES[0].primary,accent:state.uiTheme?.accent||UI_THEMES[0].accent};
  ut[t.dataset.uicolor]=t.value.toUpperCase();
  const hexEl=document.querySelector('[data-uihex="'+t.dataset.uicolor+'"]');if(hexEl)hexEl.value=ut[t.dataset.uicolor];
  applyUiTheme();saveLocal();return
 }
 if(t.dataset.uihex){
  const v=normHex(t.value,null);if(!v)return;
  const ut=state.uiTheme={id:'custom',primary:state.uiTheme?.primary||UI_THEMES[0].primary,accent:state.uiTheme?.accent||UI_THEMES[0].accent};
  ut[t.dataset.uihex]=v;
  const colEl=document.querySelector('[data-uicolor="'+t.dataset.uihex+'"]');if(colEl)colEl.value=v.toLowerCase();
  applyUiTheme();saveLocal();return
 }
 if(t.dataset.charge){state.charges[t.dataset.charge]=t.value;changed();return}
 const k=t.dataset.key;if(!k)return;
 if(t.dataset.i!==undefined){state.items[+t.dataset.i][k]=t.value;t.title=t.value;if(k==='name')sizeNames()}
 else state.params[k]=t.value;
 changed()
});

document.addEventListener('change',e=>{
 const t=e.target;
 if(t.id==='draftChk'){
  state.draft=t.checked;changed();
  notify(state.draft?'已开启 DRAFT 草稿标记':'已切换为正式版（去除 DRAFT 标记）');
  return
 }
 if(t.id==='autoArchiveChk'){
  desk.setAutoArchiveOnExport(t.checked).catch(()=>{});
  notify(t.checked?'已开启：导出单证时顺手归档到本单 01_单证文件/':'已关闭导出自动归档');
  return
 }
 if(t.id==='orderFirmSel'){
  const fid=t.value;
  if(!fid){state.firmId='';state.firmSnapshot=null;changed(true);return}
  const f=state.firms.find(x=>x.id===fid);
  if(f){state.firmId=f.id;state.org=state.firms.findIndex(x=>x.id===f.id);state.firmSnapshot={...f};changed(true);notify('已选择开单企业：'+(f[6]||f[7]))}
  return
 }
 if(t.id==='orderCustSel'){
  const cid=t.value;
  if(!cid){state.customerId='';state.customerSnapshot=null;state.params[15]='';state.params[16]='';changed(true);return}
  const c=state.customers.find(x=>x.id===cid);
  if(c){state.customerId=c.id;state.customerSnapshot={...c};applyCustomerToParams(c,state.tempConsignee);changed(true);notify('已选择客户：'+c.name)}
  return
 }
 if(t.id==='homeFirmSel'){
  state.org=Number(t.value);
  if(state.syncUiTheme!==false&&state.firms[state.org]){const pal=firmPalette(state.firms[state.org]);state.uiTheme={id:'custom',primary:pal.primary,accent:pal.accent};applyUiTheme()}
  saveLocal();renderHome();return
 }
 if(t.id==='syncUiChk'){
  state.syncUiTheme=t.checked;
  if(t.checked&&state.firms.length){const pal=firmPalette(libFirmForHome());state.uiTheme={id:'custom',primary:pal.primary,accent:pal.accent};applyUiTheme()}
  saveLocal();return
 }
 if(t.dataset.homeHex){const pal=firmPalette(libFirmForHome());t.value=pal[t.dataset.homeHex];return}
 if(t.dataset.dfhex&&draftFirm){const pal=firmPalette(draftFirm);t.value=pal[t.dataset.dfhex];return}
 if(t.dataset.pform==='currency'){
  const pCur=t.value,gridEl=document.querySelector('#modal .fx-grid');
  if(gridEl){
   const prev={};gridEl.querySelectorAll('[data-pprice]').forEach(el=>{if(clean(el.value))prev[el.dataset.pprice]=clean(el.value)});
   gridEl.innerHTML=CURRENCIES.filter(x=>x.code!==pCur).map(x=>'<label>'+x.code+' 单价<input data-pprice="'+x.code+'" inputmode="decimal" maxlength="13" placeholder="留空则折算" value="'+esc(prev[x.code]||'')+'"></label>').join('');
  }
  return
 }
 if(t.id==='currencySel'){state.currency=t.value;changed(true);return}
 if(t.id==='statusSel'){state.orderStatus=t.value;const o=state.orders.find(x=>x.id===activeOrderId);if(o)o.status=t.value;changed();return}
 if(t.dataset.ordStatus){const o=state.orders.find(x=>x.id===t.dataset.ordStatus);if(o){o.status=t.value;if(o.id===activeOrderId)state.orderStatus=t.value;saveLocal();if(appMode==='home')renderHome();else if(appMode==='orders')renderOrdersPage();notify('已更新订单状态为：'+statusInfo(t.value).label)}return}
 if(t.dataset.tpl&&t.value){state.params[t.dataset.tpl]=t.value;t.value='';changed(true);notify('已套用常用条款模板');return}
 if(t.id==='dfShowStamp'&&draftFirm){draftFirm.showStamp=t.checked;return}
 if(t.id==='dfShowSig'&&draftFirm){draftFirm.showSignature=t.checked;return}
 if(t.dataset.uihex){const ut=state.uiTheme||UI_THEMES[0];t.value=normHex(ut[t.dataset.uihex],UI_THEMES[0][t.dataset.uihex])}
});
$('close').onclick=closeModal;
$('modal').addEventListener('close',()=>{
 editRow=-1;
 if(previewObjectUrl){URL.revokeObjectURL(previewObjectUrl);previewObjectUrl=null}
 if(appMode==='editor')editor();
 else if(appMode==='home')renderHome();
 else if(appMode==='orders')renderOrdersPage();
});
$('firmLogoFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file||!draftFirm)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>4*1024*1024)return notify('请选择小于 4 MB 的 PNG、JPEG 或 WebP 文件');
 try{draftFirm.logo=await compressImageFile(file,420,true);const b=$('firmLogoBox');if(b)b.innerHTML=firmLogoBoxHtml();notify('已载入企业 Logo，记得点击“保存企业”')}catch{notify('无法读取此图片')}
};
$('firmStampFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file||!draftFirm)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>4*1024*1024)return notify('请选择小于 4 MB 的 PNG、JPEG 或 WebP 文件');
 try{draftFirm.stamp=await compressImageFile(file,480,true);draftFirm.showStamp=true;const b=$('firmSealBox');if(b)b.innerHTML=firmSealBoxHtml();notify('已载入电子公章，记得点击“保存企业”')}catch{notify('无法读取此图片')}
};
$('firmSigFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file||!draftFirm)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>4*1024*1024)return notify('请选择小于 4 MB 的 PNG、JPEG 或 WebP 文件');
 try{draftFirm.signature=await compressImageFile(file,420,true);draftFirm.showSignature=true;const b=$('firmSealBox');if(b)b.innerHTML=firmSealBoxHtml();notify('已载入授权人签名，记得点击“保存企业”')}catch{notify('无法读取此图片')}
};
$('custLogoFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>4*1024*1024)return notify('请选择小于 4 MB 的 PNG、JPEG 或 WebP 图片');
 try{draftCustLogo=await compressImageFile(file,240,true);const box=$('custLogoBox');if(box)box.innerHTML=custLogoBoxHtml();notify('已载入客户 Logo，记得点击“保存客户”')}catch{notify('无法读取此图片')}
};
$('catImgFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>6*1024*1024)return notify('请选择小于 6 MB 的 PNG、JPEG 或 WebP 图片');
 try{draftCatImg=await compressImageFile(file,260,false);const box=$('catImgBox');if(box)box.innerHTML=catImgBoxHtml();notify('已载入商品图片，记得点击“保存商品”')}catch{notify('无法读取此图片')}
};
$('itemImgFile').onchange=async e=>{
 const file=e.target.files[0],idx=editRow;e.target.value='';if(!file||idx<0||!state.items[idx])return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>6*1024*1024)return notify('请选择小于 6 MB 的 PNG、JPEG 或 WebP 图片');
 try{state.items[idx].img=await compressImageFile(file,260,false);changed(true);rowForm(idx);notify('已添加产品图片')}catch{notify('无法读取此图片')}
};
