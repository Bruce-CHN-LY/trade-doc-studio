// Home Dashboard, Order Management, Order File Archive, Storage Settings & Onboarding
const ORDER_STATUSES=[
 {id:'quoting',label:'报价中',cls:'st-quoting'},
 {id:'signed',label:'已签约',cls:'st-signed'},
 {id:'pending_ship',label:'待出货',cls:'st-ship'},
 {id:'customs',label:'已报关',cls:'st-customs'},
 {id:'done',label:'已完结',cls:'st-done'}
];
const statusInfo=id=>ORDER_STATUSES.find(s=>s.id===id)||ORDER_STATUSES[0];

let appMode='home'; // 'home' | 'orders' | 'editor'
let activeOrderId='';
let activeArchiveCat='contract';
let viewerMode='doc'; // 'doc' | 'archive'
let currentOrderFiles=[];
let fileCountsByOrder={};
let ordersFilterStatus='all';
let ordersFilterQuery='';
let pendingUploadCat='contract';
let previewObjectUrl=null;

function ensureOrderId(){
 if(!activeOrderId)activeOrderId=uid('o');
 return activeOrderId
}
function currentOrderMeta(){
 const existing=state.orders.find(o=>o.id===activeOrderId);
 return {
  id:activeOrderId||'',
  status:state.orderStatus||existing?.status||'quoting',
  createdAt:existing?.createdAt||todayStr(),
  savedAt:existing?.savedAt||todayStr(),
  contractNo:clean(state.params[19])||clean(state.params[24])||clean(state.params[31])||'未编号订单',
  customerName:clean(state.params[15])||'未填客户'
 }
}
async function refreshFileCounts(){
 fileCountsByOrder=await idbCountAllByOrder();
 if(appMode==='home')renderHome();
 else if(appMode==='orders')renderOrdersPage();
 updateViewerTabs()
}
async function refreshCurrentOrderFiles(){
 currentOrderFiles=activeOrderId?await idbListOrderFiles(activeOrderId):[];
 fileCountsByOrder[activeOrderId]=currentOrderFiles.length;
 updateViewerTabs();
 if(viewerMode==='archive')renderArchivePanel()
}
function setAppMode(mode){
 appMode=mode;
 document.body.dataset.mode=mode;
 if(mode==='home'){renderHome();refreshFileCounts()}
 else if(mode==='orders'){renderOrdersPage();refreshFileCounts()}
 else if(mode==='editor'){
  viewerMode='doc';
  editor();paint(true);updateViewerTabs();
  refreshCurrentOrderFiles();
  setTimeout(()=>{sizeNames();layout()},30)
 }
 updateHeader()
}
function updateHeader(){
 const isEd=appMode==='editor',isOrd=appMode==='orders';
 $('backHome').hidden=appMode==='home';
 $('orderMetaWrap').hidden=!isEd;
 $('newOrder').hidden=!isEd;
 $('open').hidden=false;
 $('save').hidden=!isEd;
 $('wordBtnWrap').hidden=!isEd;
 $('printBtnWrap').hidden=!isEd;
 $('headerLibBtns').hidden=isEd||isOrd;
 $('mobileTabs').style.display='';
 const sb=$('storageBtn');
 if(sb)sb.hidden=isEd;
 if(isEd){
  $('ordername').textContent=state.params[19]||state.params[24]||state.params[31]||'未编号订单';
  $('badge').textContent=dirty?'未保存修改':'已保存';
  const os=$('statusSel');
  if(os)os.value=state.orderStatus||'quoting';
 }
}
function updateViewerTabs(){
 const fCnt=currentOrderFiles.length;
 const tabsEl=$('tabs');if(!tabsEl)return;
 tabsEl.innerHTML=Object.keys(docs).map(k=>'<button data-action="tab:'+k+'" class="'+(viewerMode==='doc'&&active===k?'active':'')+'" aria-pressed="'+(viewerMode==='doc'&&active===k)+'">'+docs[k][0]+' <small>'+k+'</small></button>').join('')+
  '<button data-action="openArchive" class="tab-archive '+(viewerMode==='archive'?'active':'')+'" aria-pressed="'+(viewerMode==='archive')+'">'+ic('FolderArchive')+'订单档案 <small>'+fCnt+'</small></button>';
 const vEl=$('viewer');
 if(vEl)vEl.classList.toggle('show-archive',viewerMode==='archive');
}
function statusOptionsHtml(selected){
 return ORDER_STATUSES.map(s=>'<option value="'+s.id+'"'+(s.id===selected?' selected':'')+'>'+s.label+'</option>').join('')
}
function renderOrderRow(o,compact=false){
 const st=statusInfo(o.status),fCnt=fileCountsByOrder[o.id]||0;
 const folder=orderFolderName(o);
 const isDesk=typeof desk!=='undefined'&&desk.isDesktop()&&desk.configured;
 return '<div class="proj-row" data-ord-id="'+esc(o.id)+'">'+
  '<div class="proj-main" data-action="openOrder:'+esc(o.id)+'">'+
   '<div class="proj-top"><strong>'+esc(o.contractNo||'未编号订单')+'</strong><span class="proj-amt">'+esc(o.totalText||'')+'</span></div>'+
   '<div class="proj-sub"><span>'+esc(o.customerName||'未填客户')+'</span><i>·</i><span>'+esc(o.firmName||'未选企业')+'</span><i>·</i><span>'+(o.itemCount||0)+' 行商品</span><i>·</i><span class="proj-files">'+ic('Paperclip')+fCnt+' 个附件</span></div>'+
   (compact?'':'<div class="proj-folder">'+ic('Folder')+esc(folder)+'/　<small>更新于 '+esc(o.savedAt||'')+'</small></div>')+
  '</div>'+
  '<div class="proj-acts">'+
   '<select class="st-select '+st.cls+'" data-ord-status="'+esc(o.id)+'" aria-label="订单状态">'+statusOptionsHtml(o.status)+'</select>'+
   '<button type="button" class="btn" data-action="openOrder:'+esc(o.id)+'">打开编辑</button>'+
   '<button type="button" class="btn" title="复制客户、商品和条款，生成新编号与新文件夹（不带旧附件）" data-action="dupOrderGo:'+esc(o.id)+'">'+ic('Copy')+'引用新建</button>'+
   '<button type="button" class="btn" title="查看或上传客户合同、报关资料等附件" data-action="openOrderArchive:'+esc(o.id)+'">'+ic('FolderOpen')+'档案'+(fCnt?' ('+fCnt+')':'')+'</button>'+
   (isDesk?'<button type="button" class="btn" title="在系统文件管理器中打开订单文件夹" data-action="openOrderFolder:'+esc(o.id)+'">'+ic('ExternalLink')+'文件夹</button>':'')+
   '<button type="button" class="btn" title="一键打包导出该订单的四单 Word/Excel、参数快照及全部上传附件 (.zip)" data-action="packOrder:'+esc(o.id)+'">'+ic('Download')+'打包</button>'+
   (compact?'':'<button type="button" class="cust-del" title="删除订单及其全部附件" aria-label="删除订单" data-action="delOrdPage:'+esc(o.id)+'">'+ic('Trash2')+'</button>')+
  '</div></div>'
}
function miniDocPreviewHtml(){
 const f=libFirmForHome(),hasFirm=state.firms.length>0;
 const pal=hasFirm?firmPalette(f):firmPalette({...blankFirm(),theme:'custom',primary:normHex(state.uiTheme?.primary,UI_THEMES[0].primary),accent:normHex(state.uiTheme?.accent,UI_THEMES[0].accent)});
 const cn=esc(hasFirm?(f[6]||f[7]||'企业中文名称'):'企业中文名称');
 const en=esc(hasFirm?(f[6]?f[7]:''):'COMPANY ENGLISH NAME');
 const ag=hasFirm&&!empty(f.agent)?'<small>'+esc(clean(f.agent))+'</small>':'';
 const logo=hasFirm&&f.logo?'<img src="'+esc(f.logo)+'" alt="">':'<div class="mini-logo-ph">LOGO</div>';
 const sig=hasFirm&&f.signature&&f.showSignature?'<img class="msig" src="'+esc(f.signature)+'" alt="">':'';
 const seal=hasFirm&&f.stamp&&f.showStamp?'<img class="mseal" src="'+esc(f.stamp)+'" alt="">':'';
 return '<div class="mini-a4" id="miniA4" data-paper-colors="'+palettePair(pal)+'">'+
  '<div class="mini-mast">'+logo+'<div class="mini-who"><strong>'+cn+'</strong><span>'+en+'</span>'+ag+'</div><div class="mini-kind"><b>QUOTATION</b>'+(state.draft?'<em>DRAFT</em>':'')+'</div></div>'+
  '<div class="mini-meta"><div><span>QUOTE NO.</span><b>QT-YYYYMMDD-01</b></div><div><span>DATE</span><b>'+todayStr()+'</b></div><div style="text-align:right"><span>CURRENCY</span><b>'+esc(state.currency)+'</b></div></div>'+
  '<div class="mini-parties"><div><h5>QUOTED TO</h5><p></p><p></p></div><div><h5>SUPPLIER</h5><p></p><p></p></div></div>'+
  '<div class="mini-tbl"><div class="mini-th"><span>#</span><span>Description</span><span>Qty</span><span>Amount</span></div>'+
   '<div class="mini-tr"><span>1</span><span>Sample Line Item A</span><span>1</span><span>0.00</span></div>'+
   '<div class="mini-tr"><span>2</span><span>Sample Line Item B</span><span>2</span><span>0.00</span></div>'+
   '<div class="mini-tr"><span>3</span><span>Sample Line Item C</span><span>4</span><span>0.00</span></div>'+
   '<div class="mini-tr"><span>4</span><span>Sample Line Item D</span><span>1</span><span>0.00</span></div>'+
  '</div>'+
  '<div class="mini-sum"><div class="mini-words"><span>AMOUNT IN WORDS</span><i></i></div><div class="mini-total"><span>TOTAL ('+esc(state.currency)+')</span><b>0.00</b></div></div>'+
  '<div class="mini-bottom"><div class="mini-bank"><span>BANK DETAILS</span><i></i><i></i></div><div class="mini-sign"><span>SIGNATURE</span>'+sig+seal+'<em>Authorized seal</em></div></div>'+
  '<div class="mini-foot"><span>'+esc(hasFirm?(f[9]||'企业页脚地址（中英文任选）'):'企业页脚地址（中英文任选）')+'</span><b>QT  1 / 1</b></div>'+
 '</div>'
}
function renderAppearanceCard(){
 const hasFirm=state.firms.length>0;
 const f=libFirmForHome();
 const pal=hasFirm?firmPalette(f):{primary:normHex(state.uiTheme?.primary,UI_THEMES[0].primary),accent:normHex(state.uiTheme?.accent,UI_THEMES[0].accent)};
 const activeThemeId=hasFirm?f.theme:(state.uiTheme?.id||'');
 const firmOpts=hasFirm
  ?'<select id="homeFirmSel" class="look-firm-sel" aria-label="选择要配色的企业">'+state.firms.map((x,i)=>'<option value="'+i+'"'+(i===(state.org>=0?state.org:0)?' selected':'')+'>'+esc(x[6]||x[7]||'未命名企业')+'</option>').join('')+'</select>'
  :'<button type="button" class="btn" style="height:30px;padding:0 10px;font-size:12px" data-action="newFirmForm">'+ic('Plus')+'先添加企业抬头</button>';
 const sw=THEMES.map(t=>'<button type="button" class="look-sw'+(activeThemeId===t.id?' active':'')+'" data-action="homeTheme:'+t.id+'" title="'+t.name+'（'+t.primary+' / '+t.accent+'）"><i data-swatch-colors="'+palettePair(t)+'"></i><span>'+t.name+'</span></button>').join('');
 const saved=(state.savedUiThemes||[]).length?'<div class="look-saved"><small>已存预设：</small>'+state.savedUiThemes.map(t=>'<span class="saved-th"><button type="button" class="st-pick" data-action="homeSavedTheme:'+esc(t.id)+'"><i data-ui-colors="'+palettePair(t)+'"></i>'+esc(t.name)+'</button><button type="button" class="st-x" title="删除预设" data-action="delHomeTheme:'+esc(t.id)+'">×</button></span>').join('')+'</div>':'';
 return '<div class="look-card">'+
  '<div class="look-head"><h2>'+ic('Palette')+'单证与界面外观</h2><div class="look-head-right">'+
   '<button type="button" class="draft-pill'+(state.draft?' is-draft':'')+'" data-action="toggleDraftHome"><i></i>'+(state.draft?'草稿 · DRAFT':'正式版')+'</button>'+
   firmOpts+
   '<label class="look-sync"><input type="checkbox" id="syncUiChk"'+(state.syncUiTheme!==false?' checked':'')+'>同步系统界面配色</label>'+
  '</div></div>'+
  '<div class="look-body">'+
   '<div class="look-controls">'+
    '<div class="look-swatches">'+sw+'</div>'+
    saved+
    '<div class="look-custom-row">'+
     '<label class="color-field"><span>主色（标题 / 表头）</span><div class="color-ctrl"><input type="color" data-home-color="primary" value="'+pal.primary.toLowerCase()+'"><input type="text" data-home-hex="primary" maxlength="7" value="'+pal.primary+'"></div></label>'+
     '<label class="color-field"><span>辅助色（分割线 / 小标题）</span><div class="color-ctrl"><input type="color" data-home-color="accent" value="'+pal.accent.toLowerCase()+'"><input type="text" data-home-hex="accent" maxlength="7" value="'+pal.accent+'"></div></label>'+
     '<div class="look-save-row"><input id="homeThemeName" placeholder="自定义名称，如：经典红蓝"><button type="button" class="btn primary" data-action="saveHomeTheme">存为预设</button></div>'+
    '</div>'+
   '</div>'+
   '<div class="mini-stage" title="实时单证缩略效果">'+miniDocPreviewHtml()+'</div>'+
  '</div></div>'
}
function storageBannerHtml(){
 const isDesk=typeof desk!=='undefined'&&desk.isDesktop();
 if(isDesk&&desk.configured){
  return '<div class="storage-banner"><div class="sb-left">'+ic('HardDrive')+'<span>数据与订单档案目录：</span><code>'+esc(desk.dataRoot)+'</code></div><div class="sb-acts"><button type="button" class="btn" data-action="openDataRoot">'+ic('ExternalLink')+'打开目录</button><button type="button" class="btn" data-action="storageModal">'+ic('FolderCog')+'更换 / 设置</button></div></div>';
 }
 if(isDesk&&!desk.configured){
  return '<div class="storage-banner"><div class="sb-left">'+ic('HardDrive')+'<span>尚未选择数据与订单档案总目录（程序与数据分离存储）</span></div><div class="sb-acts"><button type="button" class="btn primary" data-action="storageModal">立即设置</button></div></div>';
 }
 return '<div class="storage-banner"><div class="sb-left">'+ic('HardDrive')+'<span>当前运行于浏览器预览模式（桌面版支持 SQLite 数据库与本地真实订单文件夹）</span></div><div class="sb-acts"><button type="button" class="btn" data-action="storageModal">查看存储说明</button></div></div>';
}
function renderHome(){
 const el=$('homeView');if(!el)return;
 const orders=state.orders||[];
 const recent=orders.slice(0,5);
 const counts=Object.fromEntries(ORDER_STATUSES.map(s=>[s.id,orders.filter(o=>o.status===s.id).length]));
 const totalFiles=Object.values(fileCountsByOrder).reduce((a,b)=>a+b,0);
 const latest=orders[0];
 const heroLatest=latest
  ?'<div class="entry-card" data-action="openOrder:'+esc(latest.id)+'"><div class="entry-ico c-green">'+ic('Clock')+'</div><strong>继续最近订单</strong><p>'+esc(latest.contractNo)+' · '+esc(latest.customerName)+'</p><span class="entry-foot">'+statusInfo(latest.status).label+' · '+esc(latest.totalText||'')+'</span></div>'
  :'<div class="entry-card" data-action="newOrderBlank"><div class="entry-ico c-green">'+ic('Clock')+'</div><strong>继续最近订单</strong><p>当前暂无历史订单，可先新建一笔订单</p><span class="entry-foot">点击立即建单</span></div>';
 el.innerHTML='<div class="home-inner">'+
  '<div class="home-hero"><div><h1>外贸单证工作台</h1><p>Export Doc Studio · 一单一档管理报价单（QT）、PI、商业发票（CI）、装箱单（PL）及合同报关附件。</p></div>'+
   '<div class="home-stats"><div><b>'+orders.length+'</b><span>订单档案</span></div><div><b>'+state.firms.length+'</b><span>企业抬头</span></div><div><b>'+state.customers.length+'</b><span>常用客户</span></div><div><b>'+state.catalog.length+'</b><span>常用商品</span></div><div><b>'+totalFiles+'</b><span>归档附件</span></div></div></div>'+
  storageBannerHtml()+
  '<div class="entry-grid">'+
   '<div class="entry-card primary-card" data-action="newOrderBlank"><div class="entry-ico c-blue">'+ic('FilePlus2')+'</div><strong>新建空白订单</strong><p>自动生成今日编号与全新独立订单文件夹，开始录入参数</p><span class="entry-foot">新建项目夹 →</span></div>'+
   '<div class="entry-card" data-action="pickRefOrder"><div class="entry-ico c-indigo">'+ic('Copy')+'</div><strong>引用旧单新建</strong><p>选取老客户历史订单，复制商品和条款，生成全新编号与新文件夹</p><span class="entry-foot">不带旧合同/旧附件 →</span></div>'+
   heroLatest+
   '<div class="entry-card" data-action="goOrders"><div class="entry-ico c-slate">'+ic('LayoutGrid')+'</div><strong>订单管理</strong><p>按状态筛选、搜索合同与客户、管理所有订单文件夹与附件</p><span class="entry-foot">共 '+orders.length+' 笔订单 →</span></div>'+
  '</div>'+
  '<div class="lib-strip">'+
   '<button type="button" class="lib-card" data-action="firms">'+ic('Building2')+'<div><strong>企业库</strong><span>集中管理抬头、Logo、配色、公章、签名与收款银行</span></div><b>'+state.firms.length+'</b></button>'+
   '<button type="button" class="lib-card" data-action="customers">'+ic('BookUser')+'<div><strong>客户库</strong><span>集中维护客户地址、收货人与银行账户</span></div><b>'+state.customers.length+'</b></button>'+
   '<button type="button" class="lib-card" data-action="catalog">'+ic('Boxes')+'<div><strong>商品库</strong><span>维护常用产品、多币种单价、HS 编码与图片</span></div><b>'+state.catalog.length+'</b></button>'+
  '</div>'+
  renderAppearanceCard()+
  '<div class="home-section"><div class="hs-head"><h2>最近订单</h2><div class="hs-filters">'+
   ORDER_STATUSES.map(s=>'<button type="button" class="st-filter" data-action="goOrdersStatus:'+s.id+'">'+s.label+' <b>'+(counts[s.id]||0)+'</b></button>').join('')+
   link('goOrders','查看全部','ArrowLeft','mute hide-arrow')+
  '</div></div>'+
  (recent.length?'<div class="proj-list">'+recent.map(o=>renderOrderRow(o,true)).join('')+'</div>':'<div class="empty-box">'+ic('FolderOpen')+'<p>全新空白工作台已就绪。可先在上方「企业库 / 客户库」建好基础档案，再点击「新建空白订单」开始第一笔业务。</p></div>')+
  '</div></div>'
 paintPalettes(el);
}
function renderOrdersPage(){
 const el=$('ordersView');if(!el)return;
 const orders=state.orders||[];
 const kw=clean(ordersFilterQuery).toLowerCase();
 const list=orders.filter(o=>{
  if(ordersFilterStatus!=='all'&&o.status!==ordersFilterStatus)return false;
  if(!kw)return true;
  return [o.contractNo,o.customerName,o.firmName,o.savedAt,orderFolderName(o),...(o.items||[]).map(x=>x.name)].some(v=>String(v||'').toLowerCase().includes(kw))
 });
 const pill=(id,label,cnt)=>'<button type="button" class="f-pill'+(ordersFilterStatus===id?' active':'')+'" data-action="filterStatus:'+id+'">'+label+' <span>'+cnt+'</span></button>';
 el.innerHTML='<div class="home-inner">'+
  '<div class="orders-head"><div><h1>订单管理与档案库</h1><p>每笔订单独立归档，冻结当时企业与客户快照，并关联客户合同/报关资料附件。</p></div><div class="orders-head-acts">'+
   '<button type="button" class="btn" data-action="pickRefOrder">'+ic('Copy')+'引用旧单新建</button>'+
   '<button type="button" class="btn primary" data-action="newOrderBlank">'+ic('FilePlus2')+'新建空白订单</button>'+
  '</div></div>'+
  '<div class="orders-bar"><div class="cust-search">'+ic('Search')+'<input id="ordersPageQuery" type="text" placeholder="搜索合同号、客户、企业、品名或文件夹名…" value="'+esc(ordersFilterQuery)+'"></div>'+
   '<div class="f-pills">'+pill('all','全部',orders.length)+ORDER_STATUSES.map(s=>pill(s.id,s.label,orders.filter(o=>o.status===s.id).length)).join('')+'</div></div>'+
  (list.length?'<div class="proj-list">'+list.map(o=>renderOrderRow(o,false)).join('')+'</div>':'<div class="empty-box">'+ic('FolderOpen')+'<p>'+(orders.length?'没有符合筛选条件的订单。':'暂无订单档案，点击右上角新建。')+'</p></div>')+
  '</div>'
}
function renderRefOrderModal(q=''){
 const kw=clean(q).toLowerCase();
 const list=(state.orders||[]).filter(o=>!kw||[o.contractNo,o.customerName,o.firmName,o.savedAt,...(o.items||[]).map(x=>x.name)].some(v=>String(v||'').toLowerCase().includes(kw)));
 if(!list.length)return '<p class="caption" style="padding:14px 4px">'+(state.orders.length?'未找到匹配的历史订单。':'目前没有可引用的历史订单，请先新建并保存一笔订单。')+'</p>';
 return list.map(o=>'<div class="ord-item"><div class="ord-main"><div class="ord-top"><strong>'+esc(o.contractNo)+'</strong><span class="st-pill '+statusInfo(o.status).cls+'">'+statusInfo(o.status).label+'</span></div><div class="ord-meta"><b class="ord-amt">'+esc(o.totalText||'')+'</b> · '+esc(o.customerName)+' · '+(o.itemCount||0)+' 行商品</div></div><div class="ord-acts"><button type="button" class="btn primary" data-action="dupOrderGo:'+esc(o.id)+'">'+ic('Copy')+'引用新建</button></div></div>').join('')
}
function openRefOrderModal(){
 show('引用旧单新建订单','<p class="caption">选择一笔历史订单作为模板，将自动复制客户、商品、条款与币种，并生成<strong>全新的单据编号和独立订单文件夹</strong>（不会带入旧合同或旧报关附件）。</p><div class="cust-search">'+ic('Search')+'<input id="refOrdQuery" type="text" placeholder="搜索合同号、客户或品名…" value=""></div><div id="refOrdList">'+renderRefOrderModal('')+'</div>'+action('done','取消',''))
}
function storageModal(){
 const isDesk=typeof desk!=='undefined'&&desk.isDesktop();
 if(!isDesk){
  show('数据存储说明',
   '<p>当前在浏览器环境中运行，数据保存在本机浏览器的 <code>localStorage</code>（参数与三库）与 <code>IndexedDB</code>（大附件）。</p>'+
   '<p class="caption">打包为 Windows / macOS 桌面版后，此处将显示真实的硬盘目录，支持：</p>'+
   '<ul class="onboard-list"><li><code>database.sqlite</code> 集中存储企业库、客户库、商品库、订单索引</li><li><code>YYYY/YYYY-MM-DD_合同号_客户名/</code> 每笔订单独立真实子文件夹</li><li>原生「另存为」导出对话框，自由选择任意位置并记住上次路径</li><li>一键在资源管理器 / 访达中打开任意订单文件夹</li></ul>'+
   '<div class="form-acts">'+action('done','知道了')+'</div>'
  );
  return;
 }
 show('数据与档案存储目录',
  '<p class="caption">本软件采用<strong>程序与数据分离</strong>设计：所有企业、客户、商品、SQLite 数据库与订单附件均保存在你选择的独立目录中，卸载或升级软件不会丢失任何数据。</p>'+
  (desk.configured
   ?'<div class="storage-path-box">'+esc(desk.dataRoot)+'</div><p class="caption">数据库文件：<code>'+esc(desk.dbPath)+'</code></p>'
   :'<div class="onboard-card"><strong>首次使用：请选择你的数据总目录</strong><p>推荐放到独立盘符（如 <code>D:\\外贸订单档案\\</code>）或 OneDrive / 坚果云等同步文件夹，方便自动备份。</p></div>')+
  '<div class="onboard-card"><strong>目录结构说明</strong><ul class="onboard-list"><li><code>database.sqlite</code>（企业、客户、商品、订单索引与设置）</li><li><code>assets/</code>（企业 Logo、电子公章、签名、商品图）</li><li><code>YYYY/YYYY-MM-DD_合同号_客户名/</code>（含 <code>01_单证文件</code>、<code>02_客户合同</code>、<code>03_报关资料</code>、<code>04_其他附件</code> 与 <code>order.json</code> 快照）</li></ul></div>'+
  '<div class="form-acts">'+
   action('pickDataRoot',desk.configured?'更换数据目录':'选择自定义目录','primary')+
   (!desk.configured?action('useDefaultDataRoot','使用默认「文档/外贸订单档案」',''):'')+
   (desk.configured?action('openDataRoot','打开目录',''):'')+
   (desk.configured?action('done','关闭',''):'')+
  '</div>'
 );
}
function onboardingModal(){
 storageModal();
}

function renderArchivePanel(){
 const el=$('archivePanel');if(!el)return;
 const meta=currentOrderMeta();
 const folder=orderFolderPath(meta);
 const catCounts=Object.fromEntries(ARCHIVE_CATS.map(c=>[c.id,currentOrderFiles.filter(f=>f.category===c.id).length]));
 const activeCatObj=ARCHIVE_CATS.find(c=>c.id===activeArchiveCat)||ARCHIVE_CATS[1];
 const files=currentOrderFiles.filter(f=>f.category===activeArchiveCat);
 const totalBytes=currentOrderFiles.reduce((s,f)=>s+(Number(f.size)||0),0);
 const isUnsaved=!state.orders.some(o=>o.id===activeOrderId);
 const isDesk=typeof desk!=='undefined'&&desk.isDesktop()&&desk.configured;
 el.innerHTML='<div class="arch-inner">'+
  '<div class="arch-head"><div><h2>'+ic('FolderArchive')+'订单档案与附件</h2><div class="arch-path" title="订单附件存储目录">'+ic('Folder')+esc(folder)+esc(activeCatObj.label)+'/</div></div>'+
   '<div class="arch-head-meta"><span>共 '+currentOrderFiles.length+' 个文件 · '+fmtBytes(totalBytes)+'</span>'+
   (isDesk?'<button type="button" class="btn" data-action="openCurrentFolder">'+ic('ExternalLink')+'打开文件夹</button>':'')+
   '<button type="button" class="btn" data-action="packCurrentOrder">'+ic('Download')+'打包下载本单</button>'+
   (isUnsaved?'<button type="button" class="btn primary" data-action="saveCurrentOrder">'+ic('Save')+'先保存订单</button>':'')+
  '</div></div>'+
  '<div class="arch-cats">'+ARCHIVE_CATS.map(c=>'<button type="button" class="arch-cat'+(activeArchiveCat===c.id?' active':'')+'" data-action="setArchCat:'+c.id+'" data-drop-cat="'+c.id+'">'+ic(c.icon)+'<div><strong>'+c.label+'</strong><small>'+c.desc+'</small></div><b>'+catCounts[c.id]+'</b></button>').join('')+'</div>'+
  '<div class="dropzone" id="archDropzone" data-drop-cat="'+activeArchiveCat+'">'+ic('FileUp')+'<strong>拖拽文件到这里，或点击选择文件上传到「'+activeCatObj.label+'」</strong><small>'+(isDesk?'文件将直接写入订单真实子文件夹并登记到 SQLite 数据库':'支持 PDF、Word、Excel、图片、压缩包等（浏览器模式存于 IndexedDB）')+'</small><button type="button" class="btn primary" data-action="triggerArchUpload:'+activeArchiveCat+'">'+ic('Upload')+'选择文件上传</button></div>'+
  '<div class="arch-files">'+(files.length?files.map(f=>{
   const canPrev=/^image\//.test(f.type)||f.type==='application/pdf'||/\.pdf$/i.test(f.name);
   const ext=(f.name.split('.').pop()||'FILE').slice(0,5).toUpperCase();
   return '<div class="arch-file"><span class="file-ext">'+esc(ext)+'</span><div class="af-main"><strong>'+esc(f.name)+'</strong><small>'+fmtBytes(f.size)+' · 上传于 '+esc(f.uploadedAt||'')+'</small></div><div class="af-acts">'+(canPrev?'<button type="button" class="btn" data-action="prevFile:'+esc(f.id)+'">'+ic('Eye')+'预览</button>':'')+'<button type="button" class="btn" data-action="dlFile:'+esc(f.id)+'">'+ic('Download')+'另存为</button><button type="button" class="cust-del" title="删除附件" data-action="delFile:'+esc(f.id)+'">'+ic('Trash2')+'</button></div></div>'
  }).join(''):'<div class="empty-box small">'+ic('FolderOpen')+'<p>「'+activeCatObj.label+'」还没有文件，上传后将自动归入当前订单档案。</p></div>')+'</div>'+
  '</div>';
 const dz=$('archDropzone');
 if(dz){
  ['dragenter','dragover'].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.add('drag')}));
  ['dragleave','drop'].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.remove('drag')}));
  dz.addEventListener('drop',e=>{if(e.dataTransfer?.files?.length)handleArchiveFiles(e.dataTransfer.files,activeArchiveCat)});
 }
 el.querySelectorAll('.arch-cat[data-drop-cat]').forEach(btn=>{
  btn.addEventListener('dragover',e=>{e.preventDefault();btn.classList.add('drag')});
  btn.addEventListener('dragleave',()=>btn.classList.remove('drag'));
  btn.addEventListener('drop',e=>{e.preventDefault();btn.classList.remove('drag');if(e.dataTransfer?.files?.length)handleArchiveFiles(e.dataTransfer.files,btn.dataset.dropCat)});
 });
}
async function handleArchiveFiles(fileList,category){
 const oid=ensureOrderId();
 if(!state.orders.some(o=>o.id===oid))archiveCurrentOrder(true);
 const meta=currentOrderMeta();
 let ok=0;
 for(const file of [...fileList]){
  if(file.size>100*1024*1024){notify('单个文件超过 100 MB，暂不支持：'+file.name);continue}
  const rec={
   id:uid('f'),
   orderId:oid,
   category:category||activeArchiveCat,
   name:file.name,
   type:file.type||'application/octet-stream',
   size:file.size,
   uploadedAt:new Date().toISOString().slice(0,16).replace('T',' '),
   blob:file
  };
  await idbPutFile(rec,meta);ok++;
 }
 if(ok){
  activeArchiveCat=category||activeArchiveCat;
  await refreshCurrentOrderFiles();
  notify('已上传 '+ok+' 个文件到「'+(ARCHIVE_CATS.find(c=>c.id===activeArchiveCat)?.label||'')+'」')
 }
}
async function previewArchiveFile(id){
 const rec=await idbGetFile(id);if(!rec)return notify('找不到该附件');
 if(previewObjectUrl)URL.revokeObjectURL(previewObjectUrl);
 previewObjectUrl=URL.createObjectURL(rec.blob);
 const isImg=/^image\//.test(rec.type||rec.mimeType||'')||/\.(png|jpe?g|webp|gif)$/i.test(rec.name);
 const isPdf=(rec.type||rec.mimeType)==='application/pdf'||/\.pdf$/i.test(rec.name);
 const body=isImg?'<div class="prev-box"><img src="'+previewObjectUrl+'" alt="'+esc(rec.name)+'"></div>'
  :isPdf?'<iframe class="prev-pdf" src="'+previewObjectUrl+'" title="'+esc(rec.name)+'"></iframe>'
  :'<p>该文件类型暂不支持弹窗预览，请另存为后打开。</p>';
 show(rec.name,body+'<div class="row" style="margin-top:12px">'+action('dlFile:'+esc(id),'另存为文件')+action('done','关闭','')+'</div>');
}
async function downloadArchiveFile(id){
 const rec=await idbGetFile(id);if(!rec)return notify('找不到该附件');
 const bytes=rec.bytes?rec.bytes:new Uint8Array(await rec.blob.arrayBuffer());
 const ext=(rec.name.split('.').pop()||'').toLowerCase();
 await desk.exportWithDialog({bytes,defaultName:rec.name,mime:rec.type||rec.mimeType||'application/octet-stream',filterName:'附件文件',extensions:ext?[ext]:[]});
}

function custLogoBoxHtml(){
 return (draftCustLogo?'<img src="'+esc(draftCustLogo)+'" alt="客户 Logo">':'<div class="item-img-placeholder">'+ic('Building2')+'</div>')+
  '<div class="item-img-actions"><div class="row">'+link('uploadCustLogo',draftCustLogo?'更换 Logo':'上传客户 Logo','ImagePlus')+(draftCustLogo?link('removeCustLogo','移除','Trash2','danger'):'')+'</div><span>用于在客户库中快速识别客户</span></div>'
}
function catImgBoxHtml(){
 return (draftCatImg?'<img src="'+esc(draftCatImg)+'" alt="商品图">':'<div class="item-img-placeholder">'+ic('Image')+'</div>')+
  '<div class="item-img-actions"><div class="row">'+link('uploadCatImg',draftCatImg?'更换图片':'上传商品图片','ImagePlus')+(draftCatImg?link('removeCatImg','移除','Trash2','danger'):'')+'</div><span>加入订单后会自动带入 QT / PI 图片列</span></div>'
}
function uiThemeModal(){
 const ut=state.uiTheme||UI_THEMES[0];
 const curP=normHex(ut.primary,UI_THEMES[0].primary),curA=normHex(ut.accent,UI_THEMES[0].accent);
 const presets=UI_THEMES.map(t=>'<button type="button" class="ui-sw'+(ut.id===t.id?' active':'')+'" data-action="pickUiTheme:'+t.id+'"><i data-ui-colors="'+palettePair(t)+'"></i><span>'+t.name+'</span></button>').join('');
 const saved=(state.savedUiThemes||[]).length?'<h4>我保存的自定义配色</h4><div class="saved-themes">'+state.savedUiThemes.map(t=>'<span class="saved-th"><button type="button" class="st-pick" data-action="pickUiTheme:'+esc(t.id)+'"><i data-ui-colors="'+palettePair(t)+'"></i>'+esc(t.name)+'</button><button type="button" class="st-x" title="删除预设" data-action="delSavedTheme:'+esc(t.id)+'">×</button></span>').join('')+'</div>':'';
 show('系统界面配色','<p class="caption">控制整个工作台（首页、按钮、导航、高亮标签）的主题色，可自定义并保存为你的专属预设。</p><div class="ui-swatches">'+presets+'</div>'+saved+'<h4>自定义配色</h4><div class="custom-colors"><label class="color-field"><span>主色（按钮 / 高亮）</span><div class="color-ctrl"><input type="color" data-uicolor="primary" value="'+curP.toLowerCase()+'"><input type="text" data-uihex="primary" maxlength="7" value="'+curP+'"></div></label><label class="color-field"><span>渐变辅色（首页主卡）</span><div class="color-ctrl"><input type="color" data-uicolor="accent" value="'+curA.toLowerCase()+'"><input type="text" data-uihex="accent" maxlength="7" value="'+curA+'"></div></label></div><div class="ord-toolbar" style="margin-top:12px;margin-bottom:0"><div class="cust-search" style="margin:0"><input id="newThemeName" style="padding-left:11px" placeholder="给当前配色起个名字，如：经典红蓝"></div><button type="button" class="btn primary" data-action="saveUiTheme">保存为预设</button></div><div class="form-acts">'+(state.firms.length?action('syncUiFromFirm','跟随当前企业单证配色',''):'')+action('done','完成','')+'</div>')
}
function customerFormModal(id=''){
 const isNew=!id,c=isNew?blankCustomer():state.customers.find(x=>x.id===id)||blankCustomer();
 draftCustLogo=c.logo||'';
 const inp=(k,lbl,ph='',area=false,wide=false)=>'<label class="'+(wide?'wide':'')+'">'+lbl+(area?'<textarea data-cform="'+k+'" rows="2" placeholder="'+esc(ph)+'">'+esc(c[k]||'')+'</textarea>':'<input data-cform="'+k+'" value="'+esc(c[k]||'')+'" placeholder="'+esc(ph)+'">')+'</label>';
 show(isNew?'新增客户':'编辑客户资料','<h4>基本信息与 Logo</h4><div class="item-img-box" id="custLogoBox" style="margin-bottom:12px">'+custLogoBoxHtml()+'</div>'+grid(inp('name','客户名称','',false,true),inp('contact','联系人 / 备注','选填',false,true),inp('address','客户地址','',true,true))+'<h4>默认收货信息（装箱单）</h4>'+grid(inp('consignee','收货人','留空同客户名称',false,true),inp('consigneeAddr','收货地址','留空同客户地址',true,true))+'<h4>客户银行账户</h4>'+grid(inp('beneficiary','账户名','留空同客户名称',false,true),inp('beneficiaryAddr','账户地址 (Beneficiary Add.)','',true,true),inp('bankName','开户行名称','',false,true),inp('bankAddr','开户行地址 (Bank Add.)','',true,true),inp('account','账号 / IBAN'),inp('swift','SWIFT / BIC'))+'<div class="form-acts">'+action('submitCustForm:'+(isNew?'':esc(c.id)),'保存客户')+(custFormReturnToEditor?action('done','取消',''):action('customers','返回客户库',''))+'</div>');
}
function catalogFormModal(id=''){
 const isNew=!id,c=isNew?{...blankCatalog(),currency:state.currency}:state.catalog.find(x=>x.id===id)||blankCatalog();
 const pCur=CURRENCIES.some(x=>x.code===c.currency)?c.currency:'USD';
 const customPrices=c.prices&&typeof c.prices==='object'?c.prices:{};
 draftCatImg=c.img||'';
 const curSelect='<label>默认货币<select data-pform="currency">'+CURRENCIES.map(x=>'<option value="'+x.code+'"'+(x.code===pCur?' selected':'')+'>'+x.label+'</option>').join('')+'</select></label>';
 const inp=(k,lbl,ph='',wide=false)=>'<label class="'+(wide?'wide':'')+'">'+lbl+'<input data-pform="'+k+'" value="'+esc(c[k]||'')+'" placeholder="'+esc(ph)+'"></label>';
 const otherCurGrid='<div class="fx-box" style="margin-top:12px;margin-bottom:4px"><div class="fx-head"><strong>其他币种自定义单价（可选，优先于汇率折算）</strong></div><div class="fx-grid">'+
  CURRENCIES.filter(x=>x.code!==pCur).map(x=>'<label>'+x.code+' 单价<input data-pprice="'+x.code+'" inputmode="decimal" maxlength="13" placeholder="留空则折算" value="'+esc(customPrices[x.code]||'')+'"></label>').join('')+
 '</div></div>';
 show(isNew?'新增常用商品':'编辑常用商品','<div class="item-img-box" id="catImgBox" style="margin-bottom:12px">'+catImgBoxHtml()+'</div>'+grid(inp('name','品名及规格','',true),inp('hs','HS 编码','如 8514.39.00'),inp('unit','计量单位','PCS / SET'),'<div class="wide cur-price-row">'+curSelect+inp('rate','默认参考单价','如 680.00')+'</div>')+otherCurGrid+'<h4>包装参考（可选）</h4>'+grid(inp('nw','参考净重 (kg)'),inp('gw','参考毛重 (kg)'))+'<div class="grid extra" style="grid-template-columns:repeat(3,1fr)">'+inp('l','长 (cm)')+inp('w','宽 (cm)')+inp('h','高 (cm)')+'</div><div class="form-acts">'+action('submitCatForm:'+(isNew?'':esc(c.id)),'保存商品')+action('catalog','返回商品库','')+'</div>');
}
function startBlankOrder(){
 const nums=nextDocNumbers();
 const defaultFirm=state.firms.length?(state.firms[state.org>=0?state.org:0]):null;
 activeOrderId=uid('o');
 state={
  ...state,
  demo:false,
  draft:false,
  orderStatus:'quoting',
  charges:blankCharges(),
  firmId:defaultFirm?defaultFirm.id:'',
  firmSnapshot:defaultFirm?{...defaultFirm}:null,
  customerId:'',
  customerSnapshot:null,
  tempConsignee:false,
  params:{...blankParams(),...nums,34:'Prices are quoted in '+curNoteName()+' and are valid through the date shown above.'},
  items:[]
 };
 chargesOpen=false;dirty=true;active='QT';viewerMode='doc';
 folded.delete('company');folded.delete('buyer');folded.delete('details');folded.delete('items');
 saveLocal();setAppMode('editor');
 board.scrollTop=0;$('editor').scrollTop=0;
 notify('已新建空白订单（新编号 '+nums[19]+'）')
}
function openOrderById(id,toArchive=false){
 const o=state.orders.find(x=>x.id===id);if(!o)return;
 activeOrderId=o.id;
 state.params={...blankParams(),...(o.params||{})};
 state.items=(o.items||[]).map(x=>({...blank(),...x}));
 state.charges={...blankCharges(),...(o.charges||{})};
 state.currency=CURRENCIES.some(c=>c.code===o.currency)?o.currency:'USD';
 state.draft=!!o.draft;state.demo=false;state.orderStatus=o.status||'quoting';
 state.firmId=o.firmId||o.firmSnapshot?.id||'';
 state.firmSnapshot=o.firmSnapshot?{...o.firmSnapshot}:(o.firmId?state.firms.find(f=>f.id===o.firmId):null)||null;
 if(state.firmId){const fi=state.firms.findIndex(f=>f.id===state.firmId);if(fi>=0)state.org=fi}
 state.customerId=o.customerId||o.customerSnapshot?.id||'';
 state.customerSnapshot=o.customerSnapshot?{...o.customerSnapshot}:null;
 state.tempConsignee=!!o.tempConsignee||!empty(state.params[38])||!empty(state.params[39]);
 chargesOpen=!empty(state.charges.freight)||!empty(state.charges.insurance)||!empty(state.charges.discount);
 dirty=false;active='QT';closeModal();
 setAppMode('editor');
 if(toArchive){viewerMode='archive';updateViewerTabs();renderArchivePanel()}
 notify('已打开订单（保留原快照）：'+o.contractNo)
}
function dupFileName(used,dir,name){
 let key=dir+name,idx=1;
 if(!used.has(key)){used.add(key);return key}
 const dot=name.lastIndexOf('.');
 const stem=dot>0?name.slice(0,dot):name,ext=dot>0?name.slice(dot):'';
 while(used.has(dir+stem+'('+idx+')'+ext))idx++;
 key=dir+stem+'('+idx+')'+ext;used.add(key);return key
}
async function packOrderZip(orderId){
 const target=state.orders.find(o=>o.id===orderId);
 const isCurrent=!target&&orderId===activeOrderId;
 if(!target&&!isCurrent){notify('找不到要打包的订单');return}
 const snap=target||{
  id:activeOrderId||'draft',status:state.orderStatus||'quoting',
  createdAt:todayStr(),savedAt:new Date().toISOString().slice(0,16).replace('T',' '),
  contractNo:clean(state.params[19])||clean(state.params[24])||clean(state.params[31])||'DRAFT',
  customerName:clean(state.params[15])||'CLIENT',
  firmId:state.firmId,firmSnapshot:state.firmSnapshot||firm(),
  customerId:state.customerId,customerSnapshot:state.customerSnapshot,
  currency:state.currency,draft:!!state.draft,
  charges:{...(state.charges||blankCharges())},params:{...state.params},items:state.items.map(x=>({...x}))
 };
 notify('正在生成订单全套资料压缩包，请稍候…');
 const savedCtx={params:state.params,items:state.items,charges:state.charges,currency:state.currency,draft:state.draft,firmSnapshot:state.firmSnapshot,customerSnapshot:state.customerSnapshot,appMode};
 const rootDir=orderFolderName(snap)+'/';
 const entries=[
  {name:rootDir+'01_单证文件/',data:new Uint8Array(0)},
  {name:rootDir+'02_客户合同/',data:new Uint8Array(0)},
  {name:rootDir+'03_报关资料/',data:new Uint8Array(0)},
  {name:rootDir+'04_其他附件/',data:new Uint8Array(0)}
 ];
 const used=new Set();
 try{
  if(target){
   appMode='editor';
   state.params={...blankParams(),...(target.params||{})};
   state.items=(target.items||[]).map(x=>({...blank(),...x}));
   state.charges={...blankCharges(),...(target.charges||{})};
   state.currency=CURRENCIES.some(c=>c.code===target.currency)?target.currency:'USD';
   state.draft=!!target.draft;
   state.firmSnapshot=target.firmSnapshot?{...target.firmSnapshot}:(target.firmId?state.firms.find(f=>f.id===target.firmId):null);
  }
  const orderSnapshot={
   version:1,id:snap.id,status:snap.status,createdAt:snap.createdAt,savedAt:snap.savedAt,
   contractNo:snap.contractNo,customerName:snap.customerName,currency:state.currency,draft:state.draft,
   firm:firm(),customer:snap.customerSnapshot||null,charges:state.charges,params:state.params,items:state.items
  };
  entries.push({name:dupFileName(used,rootDir,'order.json'),data:JSON.stringify(orderSnapshot,null,2)});
  for(const t of Object.keys(docs)){
   const bytes=await buildDocxBytes(t);
   entries.push({name:dupFileName(used,rootDir+'01_单证文件/',docFileName(t)),data:bytes});
  }
  const ref=sanitizePathSeg(snap.contractNo||'出口单证');
  entries.push({name:dupFileName(used,rootDir+'01_单证文件/','四单合一-'+ref+'.xlsx'),data:await buildXlsxBytes(Object.keys(docs))});
  const files=await idbListOrderFiles(snap.id);
  const catDir={docs:'01_单证文件/',contract:'02_客户合同/',customs:'03_报关资料/',other:'04_其他附件/'};
  for(const f of files){
   const dir=rootDir+(catDir[f.category]||'04_其他附件/');
   const rec=f.blob?f:await idbGetFile(f.id);
   if(!rec)continue;
   const buf=rec.bytes?rec.bytes:new Uint8Array(await rec.blob.arrayBuffer());
   entries.push({name:dupFileName(used,dir,f.name||'attachment'),data:buf});
  }
  const zipBytes=makeZip(entries);
  const zipName=orderFolderName(snap)+'.zip';
  const res=await desk.exportWithDialog({bytes:zipBytes,defaultName:zipName,mime:'application/zip',filterName:'ZIP 压缩包',extensions:['zip']});
  if(res.cancelled)return;
  notify('已打包导出：'+zipName+'（含四单 Word/Excel、快照及 '+files.length+' 个附件）')
 }catch(err){
  notify('打包订单失败：'+(err?.message||err))
 }finally{
  state.params=savedCtx.params;state.items=savedCtx.items;state.charges=savedCtx.charges;
  state.currency=savedCtx.currency;state.draft=savedCtx.draft;
  state.firmSnapshot=savedCtx.firmSnapshot;state.customerSnapshot=savedCtx.customerSnapshot;
  appMode=savedCtx.appMode;
 }
}
function duplicateOrderById(id){
 const o=state.orders.find(x=>x.id===id);if(!o)return;
 const nums=nextDocNumbers();
 activeOrderId=uid('o');
 state.params={...blankParams(),...(o.params||{}),...nums};
 state.items=(o.items||[]).map(x=>({...blank(),...x,box:''}));
 state.charges={...blankCharges(),...(o.charges||{})};
 state.currency=CURRENCIES.some(c=>c.code===o.currency)?o.currency:'USD';
 state.draft=false;state.demo=false;state.orderStatus='quoting';
 state.firmId=o.firmId||o.firmSnapshot?.id||'';
 state.firmSnapshot=o.firmSnapshot?{...o.firmSnapshot}:(o.firmId?state.firms.find(f=>f.id===o.firmId):null);
 state.customerId=o.customerId||o.customerSnapshot?.id||'';
 state.customerSnapshot=o.customerSnapshot?{...o.customerSnapshot}:null;
 state.tempConsignee=!!o.tempConsignee;
 chargesOpen=!empty(state.charges.freight)||!empty(state.charges.insurance)||!empty(state.charges.discount);
 dirty=true;active='QT';closeModal();folded.delete('details');folded.delete('items');
 saveLocal();setAppMode('editor');
 notify('已引用旧单新建：生成新编号 '+nums[19]+' 与全新文件夹（未复制旧附件）')
}
