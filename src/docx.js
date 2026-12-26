// Pure client-side OOXML (.docx) & ZIP builder (ECMA-376 compliant, zero external deps)
const CRC_TABLE=(()=>{
 const t=new Uint32Array(256);
 for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c>>>0}
 return t
})();
function crc32(bytes){
 let c=0xffffffff;
 for(let i=0;i<bytes.length;i++)c=CRC_TABLE[(c^bytes[i])&0xff]^(c>>>8);
 return (c^0xffffffff)>>>0
}
function makeZip(entries){
 const enc=new TextEncoder(),now=new Date();
 const dosTime=((now.getHours()&31)<<11)|((now.getMinutes()&63)<<5)|((now.getSeconds()>>1)&31);
 const dosDate=(((Math.max(1980,now.getFullYear())-1980)&127)<<9)|(((now.getMonth()+1)&15)<<5)|(now.getDate()&31);
 const parts=[],central=[];let offset=0;
 for(const e of entries){
  const name=enc.encode(e.name),data=typeof e.data==='string'?enc.encode(e.data):e.data,crc=crc32(data),len=data.length;
  const lh=new Uint8Array(30+name.length),lv=new DataView(lh.buffer);
  lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(8,0,true);
  lv.setUint16(10,dosTime,true);lv.setUint16(12,dosDate,true);lv.setUint32(14,crc,true);lv.setUint32(18,len,true);
  lv.setUint32(22,len,true);lv.setUint16(26,name.length,true);lv.setUint16(28,0,true);lh.set(name,30);
  parts.push(lh,data);
  const cd=new Uint8Array(46+name.length),cv=new DataView(cd.buffer);
  cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);
  cv.setUint16(10,0,true);cv.setUint16(12,dosTime,true);cv.setUint16(14,dosDate,true);cv.setUint32(16,crc,true);
  cv.setUint32(20,len,true);cv.setUint32(24,len,true);cv.setUint16(28,name.length,true);cv.setUint16(30,0,true);
  cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);cv.setUint32(38,0,true);cv.setUint32(42,offset,true);
  cd.set(name,46);central.push(cd);
  offset+=lh.length+len
 }
 const cdSize=central.reduce((s,b)=>s+b.length,0);
 const eocd=new Uint8Array(22),ev=new DataView(eocd.buffer);
 ev.setUint32(0,0x06054b50,true);ev.setUint16(4,0,true);ev.setUint16(6,0,true);ev.setUint16(8,entries.length,true);
 ev.setUint16(10,entries.length,true);ev.setUint32(12,cdSize,true);ev.setUint32(16,offset,true);ev.setUint16(20,0,true);
 const out=new Uint8Array(offset+cdSize+22);let pos=0;
 for(const p of [...parts,...central,eocd]){out.set(p,pos);pos+=p.length}
 return out
}
function xEsc(s){return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')}
function hexNoHash(h){return String(h||'192E40').replace(/^#/,'').toUpperCase()}

async function preparePng(dataUrl,maxW,maxH,maxPx=420){
 if(!dataUrl)return null;
 try{
  const img=new Image();img.src=dataUrl;await img.decode();
  const w=img.naturalWidth||1,h=img.naturalHeight||1;
  const scale=Math.min(1,maxPx/Math.max(w,h));
  const cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale));
  const canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;
  canvas.getContext('2d').drawImage(img,0,0,cw,ch);
  const pngUrl=canvas.toDataURL('image/png');
  const bin=atob(pngUrl.split(',')[1]),bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  const fit=Math.min(maxW/w,maxH/h);
  return {bytes,cx:Math.round(w*fit),cy:Math.round(h*fit)}
 }catch{return null}
}

function wRun(text,o={}){
 const parts=[];
 const font=o.font||'Arial';
 parts.push(`<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="Microsoft YaHei"/>`);
 if(o.bold)parts.push('<w:b/><w:bCs/>');
 if(o.color)parts.push(`<w:color w:val="${hexNoHash(o.color)}"/>`);
 if(o.spacing)parts.push(`<w:spacing w:val="${Math.round(o.spacing)}"/>`);
 if(o.sz){const s=Math.round(o.sz);parts.push(`<w:sz w:val="${s}"/><w:szCs w:val="${s}"/>`)}
 const rPr=`<w:rPr>${parts.join('')}</w:rPr>`;
 const lines=String(text??'').split(/\r?\n/);
 const body=lines.map((ln,i)=>(i?'<w:br/>':'')+`<w:t xml:space="preserve">${xEsc(ln)}</w:t>`).join('');
 return `<w:r>${rPr}${body}</w:r>`
}
function wPara(content,o={}){
 const p=[];
 if(o.keepNext)p.push('<w:keepNext/>');
 if(o.keepLines)p.push('<w:keepLines/>');
 if(o.borderBottom)p.push(`<w:pBdr><w:bottom w:val="single" w:sz="${o.borderBottom.sz||6}" w:space="${o.borderBottom.space||4}" w:color="${hexNoHash(o.borderBottom.color)}"/></w:pBdr>`);
 if(o.before!==undefined||o.after!==undefined||o.line!==undefined){
  const a=[];
  if(o.before!==undefined)a.push(`w:before="${Math.round(o.before)}"`);
  if(o.after!==undefined)a.push(`w:after="${Math.round(o.after)}"`);
  if(o.line!==undefined)a.push(`w:line="${Math.round(o.line)}" w:lineRule="${o.lineRule||'auto'}"`);
  p.push(`<w:spacing ${a.join(' ')}/>`);
 }else p.push('<w:spacing w:before="0" w:after="0"/>');
 if(o.align)p.push(`<w:jc w:val="${o.align}"/>`);
 if(o.rSz)p.push(`<w:rPr><w:sz w:val="${Math.round(o.rSz)}"/><w:szCs w:val="${Math.round(o.rSz)}"/></w:rPr>`);
 const pPr=p.length?`<w:pPr>${p.join('')}</w:pPr>`:'';
 return `<w:p>${pPr}${content}</w:p>`
}
const wGap=(keepNext=false)=>wPara('',{keepNext,before:0,after:0,line:20,lineRule:'exact',rSz:2});
function wBorders(b={}){
 const side=(k,v)=>{
  if(!v||v==='none')return `<w:${k} w:val="none" w:sz="0" w:space="0" w:color="auto"/>`;
  return `<w:${k} w:val="single" w:sz="${v.sz||4}" w:space="0" w:color="${hexNoHash(v.color)}"/>`
 };
 return `<w:tcBorders>${side('top',b.top)}${side('left',b.left)}${side('bottom',b.bottom)}${side('right',b.right)}</w:tcBorders>`
}
function wCell(inner,w,o={}){
 const pr=[`<w:tcW w:w="${w}" w:type="dxa"/>`];
 if(o.span>1)pr.push(`<w:gridSpan w:val="${o.span}"/>`);
 if(o.borders)pr.push(wBorders(o.borders));
 if(o.fill)pr.push(`<w:shd w:val="clear" w:color="auto" w:fill="${hexNoHash(o.fill)}"/>`);
 if(o.mar){
  const m=o.mar;
  pr.push(`<w:tcMar><w:top w:w="${m.t??0}" w:type="dxa"/><w:left w:w="${m.l??0}" w:type="dxa"/><w:bottom w:w="${m.b??0}" w:type="dxa"/><w:right w:w="${m.r??0}" w:type="dxa"/></w:tcMar>`);
 }
 if(o.vAlign)pr.push(`<w:vAlign w:val="${o.vAlign}"/>`);
 return `<w:tc><w:tcPr>${pr.join('')}</w:tcPr>${inner||wPara('')}</w:tc>`
}
function wRow(cells,o={}){
 const pr=[];
 if(o.cantSplit!==false)pr.push('<w:cantSplit/>');
 if(o.height)pr.push(`<w:trHeight w:val="${o.height}" w:hRule="atLeast"/>`);
 if(o.header)pr.push('<w:tblHeader/>');
 return `<w:tr>${pr.length?`<w:trPr>${pr.join('')}</w:trPr>`:''}${cells.join('')}</w:tr>`
}
function wTable(widths,rows,o={}){
 const total=widths.reduce((a,b)=>a+b,0);
 const tblBdr=o.borders?`<w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(k=>{
  const v=o.borders[k];
  return v&&v!=='none'?`<w:${k} w:val="single" w:sz="${v.sz||4}" w:space="0" w:color="${hexNoHash(v.color)}"/>`:`<w:${k} w:val="none" w:sz="0" w:space="0" w:color="auto"/>`
 }).join('')}</w:tblBorders>`:'<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>';
 const cellMar=o.cellMar?`<w:tblCellMar><w:top w:w="${o.cellMar.t??0}" w:type="dxa"/><w:left w:w="${o.cellMar.l??0}" w:type="dxa"/><w:bottom w:w="${o.cellMar.b??0}" w:type="dxa"/><w:right w:w="${o.cellMar.r??0}" w:type="dxa"/></w:tblCellMar>`:'<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar>';
 const grid=widths.map(w=>`<w:gridCol w:w="${w}"/>`).join('');
 return `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/>${tblBdr}<w:tblLayout w:type="fixed"/>${cellMar}</w:tblPr><w:tblGrid>${grid}</w:tblGrid>${rows.join('')}</w:tbl>`
}
function wDrawing(rId,docId,name,cx,cy){
 return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${docId}" name="${xEsc(name)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${docId}" name="${xEsc(name)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`
}
function wField(instr,o={}){
 const rPr=`<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Microsoft YaHei"/>${o.bold?'<w:b/>':''}<w:color w:val="${hexNoHash(o.color)}"/><w:sz w:val="${o.sz||16}"/><w:szCs w:val="${o.sz||16}"/></w:rPr>`;
 return `<w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${rPr}<w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r><w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r><w:r>${rPr}<w:t>1</w:t></w:r><w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>`
}

async function buildDocxBytes(type){
 const s=stats(type),p=fields(),d=docs[type],{pl,pre,items,subtotal,total,sum,code,hasImg,hasHs,charges}=s,qt=type==='QT';
 const pal=firmPalette(firm());
 const P=pal.primary,A=pal.accent,T=pal.tint,R=pal.rule,F=pal.foot,S=pal.sign,M=pal.muted,ONP=pal.onP;
 const vText=k=>empty(p[k])?'TBC':clean(p[k]);
 const orText=(a,b)=>!empty(p[a])?vText(a):vText(b);
 const W=10318,dec=curInfo(code).dec;

 // Prepare embedded media registry
 const media=[];let imgSeq=1;
 function addMedia(png,baseName){
  if(!png)return null;
  const id=imgSeq++,rId='rIdImg'+id,file='media/'+baseName+'-'+id+'.png';
  media.push({rId,file,bytes:png.bytes});
  return {rId,docId:id,name:baseName+'-'+id+'.png',cx:png.cx,cy:png.cy}
 }
 const logo=addMedia(await preparePng(p.logo,609600,609600,420),'logo');
 const sig=p.signature&&p.showSignature?addMedia(await preparePng(p.signature,1143000,482600,420),'sig'):null;
 const stamp=p.stamp&&p.showStamp?addMedia(await preparePng(p.stamp,1397000,711200,480),'stamp'):null;
 const itemPhotos=hasImg?await Promise.all(items.map(x=>x.img?preparePng(x.img,457200,457200,240):null)):[];
 const itemMedia=itemPhotos.map((png,i)=>addMedia(png,'item'+i));

 // 1. Masthead
 const mastCells=[],mastWidths=[];
 if(logo){
  mastWidths.push(1100);
  mastCells.push(wCell(wPara(wDrawing(logo.rId,logo.docId,logo.name,logo.cx,logo.cy)),1100,{vAlign:'center',mar:{r:120,b:180}}));
 }
 const titleW=type==='PI'?3750:3450,whoW=W-(logo?1100:0)-titleW;
 mastWidths.push(whoW,titleW);
 const cnName=clean(p[6]||p[7]||'企业名称'),enName=clean(p[6]?p[7]:''),agentName=clean(p.agent);
 const whoHtml=wPara(wRun(cnName,{bold:true,sz:30,color:P}),{after:enName||agentName?45:0,line:250})+(enName?wPara(wRun(enName,{bold:true,sz:17,color:M}),{after:agentName?30:0,line:230}):'')+(agentName?wPara(wRun(agentName,{sz:15,color:M}),{line:220}):'');
 mastCells.push(wCell(whoHtml,whoW,{vAlign:'center',mar:{r:140,b:180}}));
 const h1Sz=type==='PI'?35:42;
 const kindHtml=wPara(wRun(d[1],{bold:true,sz:h1Sz,color:P}),{align:'right',after:state.draft?50:0})+(state.draft?wPara(wRun('DRAFT',{bold:true,sz:17,color:A,spacing:14}),{align:'right'}):'');
 mastCells.push(wCell(kindHtml,titleW,{vAlign:'center',mar:{b:180}}));
 const mastTbl=wTable(mastWidths,[wRow(mastCells)],{borders:{bottom:{sz:12,color:A}}});

 // 2. Metadata row (5 cols)
 const metaWidths=[2450,2820,1850,1400,1798];
 const metaItems=[
  [({QT:'QUOTE',PI:'PI',CI:'INVOICE',PL:'PACKING LIST'})[type]+' NUMBER',vText(d[3]),'left'],
  [pl?'INVOICE NUMBER':'CONTRACT NUMBER',vText(pl?21:19),'left'],
  ['ISSUE DATE',vText(d[4]),'left'],
  ['ORIGIN',vText(20),'left'],
  [pre?'VALID UNTIL':pl?'PACKAGING':'CURRENCY',pre?vText(d[5]):pl?vText(41):code,'right']
 ];
 const metaTbl=wTable(metaWidths,[wRow(metaItems.map(([lbl,valTxt,al],idx)=>wCell(
  wPara(wRun(lbl,{bold:true,sz:16,color:M}),{align:al,after:55})+
  wPara(wRun(valTxt,{bold:true,sz:19,color:P}),{align:al}),
  metaWidths[idx],{vAlign:'top',mar:{t:220,b:260,r:idx<4?120:0}}
 )))]);

 // 3. Parties (2 cols)
 const partyWidths=[4960,398,4960];
 const leftTitle=pl?'CONSIGNEE':qt?'QUOTED TO':'BILL TO';
 const leftName=pl?orText(38,15):vText(15),leftAddr=pl?orText(39,16):vText(16);
 const rightTitle=qt?'SUPPLIER':'SHIPPER';
 const rightName=qt?vText(7):orText(17,7),rightAddr=qt?vText(8):orText(18,8);
 const partyCell=(title,name,addr,w)=>wCell(
  wPara(wRun(title,{bold:true,sz:17,color:A,spacing:12}),{after:60})+
  wPara(wRun(name,{bold:true,sz:20,color:P}),{after:60})+
  wPara(wRun(addr,{sz:18,color:M}),{line:280}),
  w,{vAlign:'top',mar:{b:260}}
 );
 const partyTbl=wTable(partyWidths,[wRow([
  partyCell(leftTitle,leftName,leftAddr,partyWidths[0]),
  wCell(wPara(''),partyWidths[1]),
  partyCell(rightTitle,rightName,rightAddr,partyWidths[2])
 ])]);

 // 4. Items table (dynamic Photo & HS Code columns)
 const cols=tableCols(pl,hasImg,hasHs,code);
 const colWidths=pl?[1020,3018,1020,920,1440,1440,1460]
  :hasImg&&hasHs?[520,1030,2990,1340,930,1650,1858]
  :hasImg?[620,1135,3715,1030,1858,1960]
  :hasHs?[620,3610,1340,1030,1750,1968]
  :[720,4540,1040,1960,2058];
 const alignMap={l:'left',c:'center',r:'right'};
 const itemRows=[];
 itemRows.push(wRow(cols.labels.map((lbl,i)=>wCell(
  wPara(wRun(lbl,{bold:true,sz:pl||(hasImg&&hasHs)?17:18,color:ONP}),{align:alignMap[cols.aligns[i]]}),
  colWidths[i],{fill:P,vAlign:'center',mar:{t:120,b:120,l:i===0?90:80,r:i===cols.labels.length-1?120:80}}
 )),{header:true,cantSplit:true}));

 const splitDesc=raw=>{
  const str=clean(raw)||'—';
  const m=str.match(/^(.*?)\s*(\([^()]*[×*][^()]*\))$/);
  return m?[m[1].trim(),m[2].trim()]:[str,'']
 };
 if(!items.length){
  itemRows.push(wRow([wCell(wPara(wRun('No items',{sz:19,color:M}),{align:'center'}),W,{span:colWidths.length,vAlign:'center',mar:{t:280,b:280}})]));
 }else{
  items.forEach((x,idx)=>{
   const fill=idx%2===1?T:null;
   const [mainName,spec]=splitDesc(x.name);
   const hasPlHs=pl&&!empty(x.hs),hasDim=pl&&x.dim.every(v=>v>0);
   const descParts=[wPara(wRun(mainName,{sz:pl?18:19,color:P}),{line:260,after:spec||hasPlHs||hasDim?30:0})];
   if(spec)descParts.push(wPara(wRun(spec,{sz:pl?16:17,color:M}),{line:240,after:hasPlHs||hasDim?30:0}));
   if(hasPlHs)descParts.push(wPara(wRun('HS: '+clean(x.hs),{sz:16,color:M}),{line:240,after:hasDim?30:0}));
   if(hasDim)descParts.push(wPara(wRun(x.dim.join(' × ')+' cm',{sz:16,color:M}),{line:240}));
   const qtyHtml=wPara(wRun(fmt(x.q,0),{sz:pl?18:19,color:P}),{align:'right',after:x.unit?20:0})+(x.unit?wPara(wRun(clean(x.unit),{sz:16,color:M}),{align:'right'}):'');
   const ph=itemMedia[idx];
   const cellMap={
    no:wPara(wRun(String(idx+1),{sz:19,color:M}),{align:'center'}),
    img:ph?wPara(wDrawing(ph.rId,ph.docId,ph.name,ph.cx,ph.cy),{align:'center'}):wPara(wRun('—',{sz:18,color:M}),{align:'center'}),
    desc:descParts.join(''),
    hs:wPara(wRun(empty(x.hs)?'—':clean(x.hs),{sz:17,color:M}),{align:'left'}),
    q:qtyHtml,
    rate:wPara(wRun(fmt(x.rate,dec,dec===0?0:4),{sz:19,color:P}),{align:'right'}),
    amt:wPara(wRun(fmtMoney(x.cents,code),{bold:true,sz:19,color:P}),{align:'right'}),
    box:wPara(wRun(clean(x.box)||'—',{sz:18,color:M}),{align:'left'}),
    pkg:wPara(wRun(fmt(x.pkg,0),{sz:18,color:P}),{align:'right'}),
    nw:wPara(wRun(fmt(x.nw,3),{sz:18,color:P}),{align:'right'}),
    gw:wPara(wRun(fmt(x.gw,3),{sz:18,color:P}),{align:'right'}),
    vol:wPara(wRun(fmt(x.vol,3),{bold:true,sz:18,color:P}),{align:'right'})
   };
   itemRows.push(wRow(cols.types.map((ct,ci)=>wCell(cellMap[ct],colWidths[ci],{
    fill,vAlign:'center',mar:{t:ct==='img'?70:110,b:ct==='img'?70:110,l:ci===0?90:80,r:ci===cols.types.length-1?120:80}
   })),{cantSplit:true,height:hasImg?640:420}));
  });
 }
 const itemsTbl=wTable(colWidths,itemRows,{borders:{bottom:{sz:10,color:P}}});

 // 5. Summary section
 let sumTbl;
 if(pl){
  const sw=[2579,2579,2580,2580];
  const sLabels=['PACKAGES','NET WEIGHT (KG)','GROSS WEIGHT (KG)','VOLUME (CBM)'];
  const sKeys=['pkg','nw','gw','vol'];
  sumTbl=wTable(sw,[wRow(sLabels.map((lbl,i)=>wCell(
   wPara(wRun(lbl,{bold:true,sz:16,color:M}),{align:i===3?'right':'left',after:60})+
   wPara(wRun(fmt(sum(sKeys[i]),i?3:0),{bold:true,sz:28,color:P}),{align:i===3?'right':'left'}),
   sw[i],{vAlign:'top',mar:{t:220,b:220,r:i<3?120:0}}
  )))],{borders:{bottom:{sz:6,color:R}}});
 }else{
  const sw=[6318,4000];
  let chargeTbl='';
  if(charges.hasAny){
   const cLines=[['Subtotal',fmtMoney(subtotal,code)]];
   if(charges.freight.has)cLines.push(['Freight',fmtMoney(charges.freight.cents,code)]);
   if(charges.insurance.has)cLines.push(['Insurance',fmtMoney(charges.insurance.cents,code)]);
   if(charges.discount.has)cLines.push(['Discount','-'+fmtMoney(charges.discount.cents,code)]);
   chargeTbl=wTable([2100,1900],cLines.map(([k,v],idx)=>wRow([
    wCell(wPara(wRun(k,{sz:17,color:M}),{align:'left'}),2100,{mar:{b:idx===cLines.length-1?100:45}}),
    wCell(wPara(wRun(v,{bold:true,sz:18,color:P}),{align:'right'}),1900,{mar:{b:idx===cLines.length-1?100:45}})
   ])),{borders:{bottom:{sz:4,color:R}}})+wPara('',{before:0,after:80,line:20,lineRule:'exact',rSz:2});
  }
  sumTbl=wTable(sw,[wRow([
   wCell(
    wPara(wRun('AMOUNT IN WORDS',{bold:true,sz:16,color:M}),{after:60})+
    wPara(wRun(total===null?'To be confirmed':sayMoney(total,code),{bold:true,sz:18,color:P}),{line:270}),
    sw[0],{vAlign:'top',mar:{t:220,b:220,r:200}}
   ),
   wCell(
    chargeTbl+
    wPara(wRun((qt?'QUOTED ':'')+'TOTAL ('+code+')',{bold:true,sz:17,color:A,spacing:12}),{align:'right',after:45})+
    wPara(wRun(fmtMoney(total,code),{bold:true,sz:40,color:P}),{align:'right'}),
    sw[1],{vAlign:'top',mar:{t:220,b:220}}
   )
  ])],{borders:{bottom:{sz:6,color:R}}});
 }

 // 6. Terms section (QT / PI / PL)
 let termsTbl='';
 if(type!=='CI'){
  const tw=[3439,3439,3440];
  const tNames=pl?['SHIPPING MARKS','PORT OF LOADING','PORT OF DISCHARGE']:['TRADE TERMS','PAYMENT TERMS','LEAD TIME'];
  const tKeys=pl?[40,42,43]:[27,28,29];
  termsTbl=wTable(tw,[wRow(tNames.map((n,i)=>wCell(
   wPara(wRun(n,{bold:true,sz:17,color:A,spacing:12}),{after:60})+
   wPara(wRun(clean(p[tKeys[i]])||'To be confirmed',{sz:19,color:P}),{line:270}),
   tw[i],{vAlign:'top',mar:{t:200,b:210,r:i<2?160:0}}
  )))],{borders:{bottom:{sz:6,color:R}}});
 }

 // 7. Bank / Notes + Signature (with optional electronic stamp)
 const footW=[6100,418,3800];
 let leftFootHtml='';
 if(qt){
  leftFootHtml=wPara(wRun('QUOTATION NOTES',{bold:true,sz:17,color:A,spacing:12}),{after:70})+
   wPara(wRun(clean(p[34])||'—',{sz:18,color:M}),{line:270});
 }else if(pl){
  leftFootHtml=wPara(wRun('PACKING DETAILS',{bold:true,sz:17,color:A,spacing:12}),{after:70})+
   wPara(wRun('Dimensions in cm. Weights in kg. Volume in m³.\nA dash indicates unconfirmed packing data.',{sz:18,color:M}),{line:270});
 }else{
  const bkRows=[['Beneficiary',orText(10,7)]];
  const bAddr=!empty(p.beneficiaryAddr)?clean(p.beneficiaryAddr):clean(p[8]);
  if(bAddr)bkRows.push(['Beneficiary Add.',bAddr]);
  bkRows.push(['Bank',vText(11)]);
  if(!empty(p.bankAddr))bkRows.push(['Bank Add.',clean(p.bankAddr)]);
  bkRows.push(['Account no.',vText(12)],['SWIFT',vText(13)]);
  const bkTbl=wTable([1650,4450],bkRows.map(([k,v])=>wRow([
   wCell(wPara(wRun(k,{sz:16,color:M}),{line:240}),1650,{vAlign:'top',mar:{b:55,r:80}}),
   wCell(wPara(wRun(v,{sz:16,color:P}),{line:240}),4450,{vAlign:'top',mar:{b:55}})
  ])));
  leftFootHtml=wPara(wRun('BANK DETAILS',{bold:true,sz:17,color:A,spacing:12}),{after:75})+bkTbl+wGap();
 }
 const signContent=(sig?wDrawing(sig.rId,sig.docId,sig.name,sig.cx,sig.cy):'')+(stamp?(sig?wRun('  ',{sz:12}):'')+wDrawing(stamp.rId,stamp.docId,stamp.name,stamp.cx,stamp.cy):'');
 const signLine=signContent
  ?wPara(signContent,{align:'right',before:60,after:80,borderBottom:{sz:6,space:4,color:S}})
  :wPara('',{before:760,after:80,borderBottom:{sz:6,space:4,color:S}});
 const rightFootHtml=wPara(wRun('AUTHORIZED SIGNATURE',{bold:true,sz:17,color:A,spacing:12}),{align:'right',after:40})+
  signLine+
  wPara(wRun('Signature and company seal',{sz:16,color:M}),{align:'right'});
 const bankTbl=wTable(footW,[wRow([
  wCell(leftFootHtml,footW[0],{vAlign:'top',mar:{t:240}}),
  wCell(wPara(''),footW[1],{mar:{t:240}}),
  wCell(rightFootHtml,footW[2],{vAlign:'top',mar:{t:240}})
 ],{cantSplit:true})]);

 // Footer XML
 const ftrTbl=wTable([8200,2118],[wRow([
  wCell(wPara(wRun(clean(p[9]),{sz:16,color:M})),8200,{vAlign:'center',mar:{t:110}}),
  wCell(wPara(
   wRun(type+'    ',{bold:true,sz:16,color:M})+
   wField('PAGE',{bold:true,sz:16,color:M})+
   wRun('  /  ',{bold:true,sz:16,color:M})+
   wField('NUMPAGES',{bold:true,sz:16,color:M}),
   {align:'right'}
  ),2118,{vAlign:'center',mar:{t:110}})
 ])],{borders:{top:{sz:6,color:F}}});

 const footerXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${ftrTbl}${wGap()}</w:ftr>`;

 const endingInner=[sumTbl,termsTbl,bankTbl].filter(Boolean).join(wGap())+wGap();
 const endingBlock=wTable([W],[wRow([wCell(endingInner,W)],{cantSplit:true})]);
 const bodyXml=[mastTbl,metaTbl,partyTbl,itemsTbl,endingBlock].join(wGap())+wGap();
 const documentXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
<w:body>
${bodyXml}
<w:sectPr>
 <w:footerReference w:type="default" r:id="rIdFooter"/>
 <w:pgSz w:w="11906" w:h="16838"/>
 <w:pgMar w:top="680" w:right="794" w:bottom="820" w:left="794" w:header="360" w:footer="420" w:gutter="0"/>
</w:sectPr>
</w:body>
</w:document>`;

 const stylesXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Microsoft YaHei"/><w:sz w:val="19"/><w:szCs w:val="19"/><w:color w:val="${hexNoHash(P)}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" w:line="260" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
</w:styles>`;

 const settingsXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:updateFields w:val="true"/>
<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>
</w:settings>`;

 const contentTypes=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
${media.length?'<Default Extension="png" ContentType="image/png"/>':''}
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`;

 const rootRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

 const docRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
<Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
${media.map(m=>`<Relationship Id="${m.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${m.file}"/>`).join('\n')}
</Relationships>`;

 const zipFiles=[
  {name:'[Content_Types].xml',data:contentTypes},
  {name:'_rels/.rels',data:rootRels},
  {name:'word/document.xml',data:documentXml},
  {name:'word/styles.xml',data:stylesXml},
  {name:'word/settings.xml',data:settingsXml},
  {name:'word/footer1.xml',data:footerXml},
  {name:'word/_rels/document.xml.rels',data:docRels},
  ...media.map(m=>({name:'word/'+m.file,data:m.bytes}))
 ];
 return makeZip(zipFiles)
}

function docFileName(type){
 const slug={QT:'QUOTATION',PI:'PROFORMA_INVOICE',CI:'INVOICE',PL:'PACKING_LIST'}[type];
 const no=clean(fields()[docs[type][3]]||fields()[19]||'').replace(/[^a-z0-9_\u3400-\u9fff-]+/gi,'_').replace(/^_|_$/g,'');
 return type+'-'+slug+(no?'-'+no:'')+'.docx'
}
function triggerDownload(bytes,filename,mime){
 const blob=new Blob([bytes],{type:mime}),a=document.createElement('a');
 a.href=URL.createObjectURL(blob);a.download=filename;a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
async function ensureOrderForArchive(){
 const oid=ensureOrderId();
 if(!state.orders.some(o=>o.id===oid))archiveCurrentOrder(true);
 return currentOrderMeta();
}
async function exportWord(all){
 $('wordMenu').hidden=true;
 try{
  const wantArch=!!(typeof desk!=='undefined'&&desk.autoArchiveOnExport);
  const orderMeta=wantArch?await ensureOrderForArchive():null;
  if(!all){
   const bytes=await buildDocxBytes(active),fn=docFileName(active);
   const res=await desk.exportWithDialog({bytes,defaultName:fn,mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',filterName:'Word 文档',extensions:['docx'],orderMeta,archiveToOrder:wantArch});
   if(res.cancelled)return;
   if(res.archived&&typeof refreshCurrentOrderFiles==='function')await refreshCurrentOrderFiles();
   notify('已导出可编辑 Word：'+fn+(res.archived?'（已同步归档至 01_单证文件/）':''))
  }else{
   const files=[];
   for(const t of Object.keys(docs))files.push({name:docFileName(t),data:await buildDocxBytes(t)});
   const ref=clean(fields()[19]||'出口单证').replace(/[^a-z0-9_\u3400-\u9fff-]+/gi,'_');
   const zipName='四单Word-'+ref+'.zip';
   const res=await desk.exportWithDialog({bytes:makeZip(files),defaultName:zipName,mime:'application/zip',filterName:'ZIP 压缩包',extensions:['zip'],orderMeta,archiveToOrder:wantArch});
   if(res.cancelled)return;
   if(res.archived&&typeof refreshCurrentOrderFiles==='function')await refreshCurrentOrderFiles();
   notify('已打包导出全部 4 份可编辑 Word：'+zipName+(res.archived?'（已同步归档至 01_单证文件/）':''))
  }
 }catch(err){
  notify('导出 Word 失败：'+(err?.message||err))
 }
}
$('wordBtn').onclick=e=>{e.stopPropagation();$('printMenu').hidden=true;$('wordMenu').hidden=!$('wordMenu').hidden};
$('wordOne').onclick=()=>exportWord(false);
$('wordAll').onclick=()=>exportWord(true);
