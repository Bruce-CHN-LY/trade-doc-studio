$('save').onclick=()=>archiveCurrentOrder(false);
$('exportJson').onclick=async()=>{
 $('wordMenu').hidden=true;
 const bytes=new TextEncoder().encode(JSON.stringify(state,null,2));
 const fn='单证工作台备份-'+todayStr()+'.json';
 const res=await desk.exportWithDialog({bytes,defaultName:fn,mime:'application/json',filterName:'JSON 备份文件',extensions:['json']});
 if(res.cancelled)return;
 notify('已导出整库 JSON 备份：'+fn+'（含企业、客户、商品及订单快照；大附件保存在订单文件夹中）')
};
$('archFileInput').onchange=async e=>{
 const files=e.target.files;if(!files?.length)return;
 await handleArchiveFiles(files,pendingUploadCat||activeArchiveCat);
 e.target.value=''
};
$('open').onclick=()=>show('打开本地文件','<p>选择本工作台保存的 JSON 备份，或配套的「四单参数.xlsx」。</p><p class="caption">Excel 只读取制单资料和商品明细，当前企业库与客户库会保留。资料仅在本机读取。</p>'+action('openfile','选择文件'));
const validImgData=s=>/^data:image\/(png|jpeg|webp);base64,[0-9A-Za-z+/=]+$/.test(s);
function pickObj(base,from){return Object.fromEntries(Object.keys(base).map(k=>[k,typeof base[k]==='boolean'?(from&&typeof from[k]==='boolean'?from[k]:base[k]):clean(from?.[k])]))}
function cleanFirmObj(f,idx=0){
 const b=pickObj(blankFirm(),f);
 if(!b.id)b.id='f_imp_'+idx;
 if(!validImgData(b.logo))b.logo='';
 if(!validImgData(b.stamp))b.stamp='';
 if(!validImgData(b.signature))b.signature='';
 const preset=THEMES.find(t=>t.id===b.theme);
 if(!preset&&b.theme!=='custom')b.theme='red-navy';
 const fb=preset||THEMES[0];
 b.primary=normHex(b.primary,fb.primary);
 b.accent=normHex(b.accent,fb.accent);
 return b;
}
function cleanCustObj(c,idx=0){
 const b=pickObj(blankCustomer(),c);
 if(!b.id)b.id='c_imp_'+idx;
 if(!validImgData(b.logo))b.logo='';
 return b;
}
function normalize(raw){
 if(!raw||raw.version!==1||!Array.isArray(raw.firms)||!Array.isArray(raw.items)||!raw.params||raw.items.length>1500){
  throw Error('不支持的备份格式或行数超过 1,500 行');
 }
 const firms=raw.firms.slice(0,100).map((f,i)=>cleanFirmObj(f,i));
 const org=firms.length?(Number.isInteger(raw.org)&&raw.org>=0&&raw.org<firms.length?raw.org:0):-1;
 const customers=Array.isArray(raw.customers)?raw.customers.slice(0,1000).map((c,i)=>cleanCustObj(c,i)).filter(c=>c.name||c.address):[];
 const catalog=Array.isArray(raw.catalog)?raw.catalog.slice(0,2000).map((c,i)=>{
  const b=pickObj(blankCatalog(),c);
  if(!b.id)b.id='p_imp_'+i;
  if(!CURRENCIES.some(x=>x.code===b.currency))b.currency='USD';
  const prices={};
  if(c?.prices&&typeof c.prices==='object'){
   for(const cur of CURRENCIES){
    const v=clean(c.prices[cur.code]);
    if(cur.code!==b.currency&&v&&num(v)!==null)prices[cur.code]=v;
   }
  }
  b.prices=prices;
  if(!validImgData(b.img))b.img='';
  return b;
 }).filter(c=>c.name):[];
 const fxRates={...DEFAULT_FX};
 if(raw.fxRates&&typeof raw.fxRates==='object'){
  for(const c of CURRENCIES){
   const v=Number(raw.fxRates[c.code]);
   if(Number.isFinite(v)&&v>0)fxRates[c.code]=v;
  }
 }
 const items=raw.items.map(x=>{
  const b=pickObj(blank(),x);
  if(!validImgData(b.img))b.img='';
  return b;
 });
 const orders=Array.isArray(raw.orders)?raw.orders.slice(0,500).map((o,i)=>({
  id:clean(o?.id)||'o_imp_'+i,
  status:ORDER_STATUSES.some(s=>s.id===o?.status)?o.status:'quoting',
  createdAt:clean(o?.createdAt)||String(o?.savedAt||'').slice(0,10)||todayStr(),
  savedAt:clean(o?.savedAt),
  contractNo:clean(o?.contractNo),
  customerName:clean(o?.customerName),
  firmName:clean(o?.firmName),
  firmId:clean(o?.firmId),
  customerId:clean(o?.customerId),
  firmSnapshot:o?.firmSnapshot?cleanFirmObj(o.firmSnapshot,i):null,
  customerSnapshot:o?.customerSnapshot?cleanCustObj(o.customerSnapshot,i):null,
  tempConsignee:!!o?.tempConsignee,
  firmIdx:Number.isInteger(o?.firmIdx)?o.firmIdx:0,
  currency:CURRENCIES.some(c=>c.code===o?.currency)?o.currency:'USD',
  draft:!!o?.draft,
  itemCount:Number.isFinite(Number(o?.itemCount))?Number(o.itemCount):Array.isArray(o?.items)?o.items.length:0,
  totalText:clean(o?.totalText),
  charges:pickObj(blankCharges(),o?.charges||{}),
  params:pickObj(blankParams(),o?.params||{}),
  items:Array.isArray(o?.items)?o.items.slice(0,500).map(x=>{const b=pickObj(blank(),x);if(!validImgData(b.img))b.img='';return b}):[]
 })):[];
 const currency=CURRENCIES.some(c=>c.code===raw.currency)?raw.currency:'USD';
 const charges=pickObj(blankCharges(),raw.charges||{});
 const orderStatus=ORDER_STATUSES.some(s=>s.id===raw.orderStatus)?raw.orderStatus:'quoting';
 const uiTheme=raw.uiTheme&&typeof raw.uiTheme==='object'
  ?{id:clean(raw.uiTheme.id)||'classic-blue',primary:normHex(raw.uiTheme.primary,UI_THEMES[0].primary),accent:normHex(raw.uiTheme.accent,UI_THEMES[0].accent)}
  :{id:'classic-blue',primary:'#245BD8',accent:'#1746B8'};
 const savedUiThemes=Array.isArray(raw.savedUiThemes)?raw.savedUiThemes.slice(0,30).map((t,i)=>({
  id:clean(t?.id)||'ut_'+i,name:clean(t?.name)||'自定义配色',primary:normHex(t?.primary,UI_THEMES[0].primary),accent:normHex(t?.accent,UI_THEMES[0].accent)
 })):[];
 const firmSnapshot=raw.firmSnapshot?cleanFirmObj(raw.firmSnapshot,0):null;
 const customerSnapshot=raw.customerSnapshot?cleanCustObj(raw.customerSnapshot,0):null;
 return {
  version:1,org,firms,firmId:clean(raw.firmId),firmSnapshot,
  customers,customerId:clean(raw.customerId),customerSnapshot,
  tempConsignee:!!raw.tempConsignee,
  catalog,fxRates,orders,orderStatus,
  syncUiTheme:raw.syncUiTheme!==false,uiTheme,savedUiThemes,
  currency,charges,params:pickObj(blankParams(),raw.params),items,
  demo:false,draft:!!raw.draft
 };
}
async function xlsx(file){
 const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer),u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true),decode=b=>new TextDecoder().decode(b);
 let pos=bytes.length-22;while(pos>=0&&u32(pos)!==0x06054b50)pos--;
 if(pos<0)throw Error('未识别为 Excel 文件');
 const entries=new Map(),n=u16(pos+10);pos=u32(pos+16);
 for(let i=0;i<n;i++){
  if(u32(pos)!==0x02014b50)throw Error('读取文件目录失败');
  let l=u16(pos+28),name=decode(bytes.subarray(pos+46,pos+46+l)),idx=u32(pos+42),start=idx+30+u16(idx+26)+u16(idx+28);
  entries.set(name,{method:u16(pos+10),data:bytes.slice(start,start+u32(pos+20)),length:u32(pos+24)});
  pos+=46+l+u16(pos+30)+u16(pos+32);
 }
 async function xml(name){
  let b=entries.get(name);if(!b)throw Error('缺少工作表，请使用配套参数表');if(b.length>10000000)throw Error('工作表数据过大');
  let data=b.data;
  if(b.method===8){
   let reader=new Blob([b.data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),a=new Uint8Array(b.length),j=0;
   while(true){let {value,done}=await reader.read();if(done)break;a.set(value,j);j+=value.length}data=a
  }
  return new DOMParser().parseFromString(decode(data),'application/xml')
 }
 const elements=(node,key)=>[...node.getElementsByTagNameNS('*',key)];
 const ss=entries.has('xl/sharedStrings.xml')?elements(await xml('xl/sharedStrings.xml'),'si').map(x=>elements(x,'t').map(z=>z.textContent).join('')):[];
 const wb=await xml('xl/workbook.xml'),rels=elements(await xml('xl/_rels/workbook.xml.rels'),'Relationship');
 async function tab(name){
  const sheet=elements(wb,'sheet').find(el=>el.getAttribute('name')===name);if(!sheet)throw Error('未找到工作表「'+name+'」');
  const id=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),target=rels.find(r=>r.getAttribute('Id')===id).getAttribute('Target');
  let z=await xml(target.startsWith('/')?target.slice(1):'xl/'+target),values={};
  for(let a of elements(z,'c')){
    let t=a.getAttribute('t'),v=elements(a,'v')[0]?.textContent||'',r=a.getAttribute('r');
    if(['D10','D17','D18','D38','D39'].includes(r)&&name==='制单资料'&&elements(a,'f').length)continue;
    values[r]=t==='s'?ss[+v]:t==='inlineStr'?elements(a,'t').map(v=>v.textContent).join(''):v
  }return values
 }
 let a=await tab('制单资料'),b=await tab('商品明细'),profile=blankFirm(),params=blankParams(),items=[];
 for(let key of Object.keys(profile))if(!['id','logo','stamp','showStamp','signature','showSignature','theme','primary','accent','agent','beneficiaryAddr','bankAddr'].includes(key))profile[key]=a['D'+key]||'';
 for(let k of Object.keys(params)){
  let x=a['D'+k]||'';
  if([22,25,26,32,33,37].includes(+k)&&x){
   if(Number.isFinite(+x))x=new Date((+x-25569)*864e5).toISOString().slice(0,10);
   else if(/^\d{4}-\d{2}-\d{2}T/.test(x))x=x.slice(0,10);
  }
  params[k]=x;
 }
 const xlsxCols=['name','unit','q','rate','s','box','pkg','nw','gw','l','w','h'];
 let indices=[...new Set(Object.keys(b).filter(k=>/^[B-M]\d+$/.test(k)).map(k=>+k.slice(1)).filter(i=>i>=8))].sort((x,y)=>x-y);
 for(let i of indices){let obj={...blank(),...Object.fromEntries(xlsxCols.map((k,j)=>[k,b['BCDEFGHIJKLM'[j]+i]||'']))};if(Object.values(obj).some(x=>!empty(x)))items.push(obj)}
 const hasProfile=!empty(profile[6])||!empty(profile[7]);
 const firms=hasProfile?[...state.firms,profile]:[...state.firms];
 return {version:1,firms,org:hasProfile?firms.length-1:state.org,firmId:hasProfile?profile.id:state.firmId,firmSnapshot:hasProfile?{...profile}:state.firmSnapshot,customers:state.customers,catalog:state.catalog,orders:state.orders,currency:state.currency,charges:blankCharges(),params,items,demo:false,draft:state.draft}
}
$('file').onchange=async e=>{
 let file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>25e6)throw Error('请选择小于 25 MB 的参数表或备份文件');
  const isXl=file.name.toLowerCase().endsWith('.xlsx');
  pending=normalize(isXl?await xlsx(file):JSON.parse(await file.text()));
  if(isXl)pending._fromXlsx=true;
  show('载入资料','<p>'+esc(file.name)+'<br>'+pending.firms.length+' 家企业，'+pending.customers.length+' 个常用客户，'+pending.orders.length+' 笔订单，'+pending.items.length+' 行当前明细。</p><p>载入后将替换当前工作台的全部内容，原文件保持不变。</p>'+action('load','确认载入')+action('done','取消',''))
 }catch(err){show('无法打开文件','<p>'+esc(err.message)+'</p>'+action('openfile','重新选择'))}
};

(async function initApp(){
 const status=await desk.init();
 if(status.isDesktop&&status.configured){
  try{
   const saved=await desk.loadState();
   if(saved)state=normalize(saved);
  }catch(err){console.error('Failed to load SQLite state:',err)}
 }else if(!status.isDesktop){
  try{
   const saved=localStorage.getItem(STORAGE_KEY);
   if(saved)state=normalize(JSON.parse(saved));
  }catch{}
 }
 chargesOpen=!empty(state.charges.freight)||!empty(state.charges.insurance)||!empty(state.charges.discount);
 applyUiTheme();
 setAppMode('home');
 if(status.isDesktop&&!status.configured){
  onboardingModal();
 }
})();
