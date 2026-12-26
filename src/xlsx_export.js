// Pure client-side native OOXML (.xlsx) exporter (formulas, theme styling, Logo & stamp drawings, A4 print setup)
function xlCol(n){
 let s='';while(n>0){let m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}
 return s
}
function xlRef(c,r){return xlCol(c)+r}
function xlStr(c,r,text,s=0){
 const t=String(text??'');
 return `<c r="${xlRef(c,r)}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${xEsc(t)}</t></is></c>`
}
function xlRich(c,r,runs,s=0){
 const inner=runs.map(rn=>`<r><rPr>${rn.bold?'<b/>':''}<sz val="${rn.sz}"/><color rgb="FF${hexNoHash(rn.color)}"/><rFont val="Arial"/></rPr><t xml:space="preserve">${xEsc(rn.text)}</t></r>`).join('');
 return `<c r="${xlRef(c,r)}" t="inlineStr" s="${s}"><is>${inner}</is></c>`
}
function xlNum(c,r,val,s=0){
 if(val===null||val===undefined||!Number.isFinite(Number(val)))return xlStr(c,r,'—',s);
 return `<c r="${xlRef(c,r)}" s="${s}"><v>${Number(val)}</v></c>`
}
function xlFormula(c,r,formula,cached,s=0){
 const v=(cached===null||cached===undefined||!Number.isFinite(Number(cached)))?'':`<v>${Number(cached)}</v>`;
 return `<c r="${xlRef(c,r)}" s="${s}"><f>${xEsc(formula)}</f>${v}</c>`
}
function xlBlank(c,r,s=0){return `<c r="${xlRef(c,r)}" s="${s}"/>`}

function buildXlStyles(pal){
 const P=hexNoHash(pal.primary),A=hexNoHash(pal.accent),T=hexNoHash(pal.tint),R=hexNoHash(pal.rule),S=hexNoHash(pal.sign),M=hexNoHash(pal.muted),ONP=hexNoHash(pal.onP);
 const fnt=(sz,color,bold=false)=>`<font>${bold?'<b/>':''}<sz val="${sz}"/><color rgb="FF${color}"/><name val="Arial"/></font>`;
 const fonts=[
  fnt(10,P,false),    // 0: body normal
  fnt(10,P,true),     // 1: body bold
  fnt(9,M,false),     // 2: muted normal
  fnt(8.5,M,true),    // 3: label muted bold
  fnt(9,A,true),      // 4: accent section title bold
  fnt(15,P,true),     // 5: company CN title
  fnt(20,P,true),     // 6: document H1 title
  fnt(17,P,true),     // 7: PI H1 title / big total
  fnt(9.5,ONP,true),  // 8: table header
  fnt(19,P,true),     // 9: grand total
  fnt(8.5,M,false)    // 10: footer/small
 ];
 const fills=[
  '<fill><patternFill patternType="none"/></fill>',
  '<fill><patternFill patternType="gray125"/></fill>',
  `<fill><patternFill patternType="solid"><fgColor rgb="FF${P}"/><bgColor indexed="64"/></patternFill></fill>`, // 2: primary header
  `<fill><patternFill patternType="solid"><fgColor rgb="FF${T}"/><bgColor indexed="64"/></patternFill></fill>`  // 3: even row tint
 ];
 const bdr=(o={})=>`<border>${['left','right','top','bottom'].map(k=>o[k]?`<${k} style="${o[k].st||'thin'}"><color rgb="FF${o[k].c}"/></${k}>`:`<${k}/>`).join('')}<diagonal/></border>`;
 const borders=[
  bdr(),                                      // 0: none
  bdr({bottom:{st:'medium',c:A}}),            // 1: masthead accent bottom
  bdr({bottom:{st:'medium',c:P}}),            // 2: table bottom primary
  bdr({bottom:{st:'thin',c:R}}),              // 3: section divider bottom
  bdr({top:{st:'thin',c:R}}),                 // 4: footer top divider
  bdr({bottom:{st:'thin',c:S}})               // 5: signature line
 ];
 const xf=(fontId,fillId,borderId,numFmtId=0,h='left',v='center',wrap=true)=>
  `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="${h}" vertical="${v}" wrapText="${wrap?1:0}"/></xf>`;
 // numFmts: 164 = #,##0.00 ; 165 = #,##0 ; 166 = #,##0.00## ; 167 = 0.000
 const numFmts=`<numFmts count="4">
  <numFmt numFmtId="164" formatCode="#,##0.00"/>
  <numFmt numFmtId="165" formatCode="#,##0"/>
  <numFmt numFmtId="166" formatCode="#,##0.00##"/>
  <numFmt numFmtId="167" formatCode="0.000"/>
 </numFmts>`;
 const xfs=[
  xf(0,0,0,0,'left','center',true),        // 0: default body left
  xf(5,0,0,0,'left','bottom',false),       // 1: company CN
  xf(3,0,1,0,'left','top',true),           // 2: company EN (+ optional agent) + mast accent bottom
  xf(6,0,0,0,'right','center',false),      // 3: doc title H1 (QT/CI/PL)
  xf(7,0,0,0,'right','center',false),      // 4: doc title PI
  xf(4,0,1,0,'right','top',false),         // 5: DRAFT / mast accent bottom right
  xf(0,0,1,0,'left','center',false),       // 6: mast accent bottom blank
  xf(3,0,0,0,'left','bottom',false),       // 7: meta label left
  xf(3,0,0,0,'right','bottom',false),      // 8: meta label right
  xf(1,0,0,0,'left','top',true),           // 9: meta value left
  xf(1,0,0,0,'right','top',true),          // 10: meta value right
  xf(4,0,0,0,'left','bottom',false),       // 11: accent heading left
  xf(4,0,0,0,'right','bottom',false),      // 12: accent heading right
  xf(2,0,0,0,'left','top',true),           // 13: muted address/notes left
  xf(8,2,0,0,'center','center',true),      // 14: table header center
  xf(8,2,0,0,'left','center',true),        // 15: table header left
  xf(8,2,0,0,'right','center',true),       // 16: table header right
  // Data rows (odd = fill 0, even = fill 3)
  xf(2,0,0,0,'center','center',true),      // 17: odd center muted (No.)
  xf(2,3,0,0,'center','center',true),      // 18: even center muted
  xf(0,0,0,0,'left','center',true),        // 19: odd left body (Desc / Box)
  xf(0,3,0,0,'left','center',true),        // 20: even left body
  xf(2,0,0,0,'left','center',true),        // 21: odd left muted (HS)
  xf(2,3,0,0,'left','center',true),        // 22: even left muted
  xf(0,0,0,165,'right','center',true),     // 23: odd int right (Qty/Pkgs)
  xf(0,3,0,165,'right','center',true),     // 24: even int right
  xf(0,0,0,166,'right','center',true),     // 25: odd rate right
  xf(0,3,0,166,'right','center',true),     // 26: even rate right
  xf(1,0,0,164,'right','center',true),     // 27: odd amount bold 2dec
  xf(1,3,0,164,'right','center',true),     // 28: even amount bold 2dec
  xf(1,0,0,165,'right','center',true),     // 29: odd amount bold 0dec (JPY)
  xf(1,3,0,165,'right','center',true),     // 30: even amount bold 0dec (JPY)
  xf(0,0,0,167,'right','center',true),     // 31: odd weight/vol 3dec
  xf(0,3,0,167,'right','center',true),     // 32: even weight/vol 3dec
  xf(1,0,0,167,'right','center',true),     // 33: odd vol bold 3dec
  xf(1,3,0,167,'right','center',true),     // 34: even vol bold 3dec
  // Bottom primary line spacer
  xf(0,0,2,0,'left','center',false),       // 35: table bottom border
  // Summary & Charges
  xf(1,0,0,0,'left','top',true),           // 36: amount in words
  xf(2,0,0,0,'right','center',false),      // 37: charge label right
  xf(1,0,0,164,'right','center',false),    // 38: charge value 2dec
  xf(1,0,0,165,'right','center',false),    // 39: charge value 0dec
  xf(9,0,3,164,'right','center',false),    // 40: grand total 2dec + bottom divider
  xf(9,0,3,165,'right','center',false),    // 41: grand total 0dec + bottom divider
  xf(0,0,3,0,'left','top',true),           // 42: bottom divider blank/text
  xf(7,0,3,165,'left','center',false),     // 43: PL tot packages
  xf(7,0,3,167,'left','center',false),     // 44: PL tot weight
  xf(7,0,3,167,'right','center',false),    // 45: PL tot vol right
  xf(0,0,5,0,'right','bottom',false),      // 46: signature line
  xf(10,0,0,0,'right','top',false),        // 47: signature caption
  xf(10,0,4,0,'left','center',false),      // 48: footer left
  xf(3,0,4,0,'right','center',false)       // 49: footer right
 ];
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${numFmts}
<fonts count="${fonts.length}">${fonts.join('')}</fonts>
<fills count="${fills.length}">${fills.join('')}</fills>
<borders count="${borders.length}">${borders.join('')}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>
</styleSheet>`
}

function buildSheetXml(type,s,p,pal,hasLogo,hasStamp){
 const d=docs[type],{pl,pre,items,subtotal,total,sum,code,hasHs,charges}=s,qt=type==='QT',dec=curInfo(code).dec;
 const vText=k=>empty(p[k])?'TBC':clean(p[k]);
 const orText=(a,b)=>!empty(p[a])?vText(a):vText(b);
 // Column design: always 7 columns (A..G) so meta/parties/terms/bank align cleanly across all 4 doc types!
 // Non-PL without HS uses B+C merged for Description; Non-PL with HS uses B=Desc, C=HS; PL uses A..G directly.
 const widths=pl?[11,34,9,8,12,12,12]
  :hasHs?[7,35,14,10,12,11,13] // wait: let's keep total width ~98 chars cleanly
  :[7,26,22,10,11,11,13];
 // Refined widths (total ~98 Excel width units fits A4 portrait cleanly at ~100%)
 const colW=pl?[13,28.5,10,9.5,12.5,12.5,13.5]
  :hasHs?[13,27.5,13.5,8.5,11.5,12.5,13.5]
  :[13,21,20,8.5,11.5,12.5,13.5];
 // Column roles in 7-col grid for Non-PL:
 // Col A(1): No.
 // Col B(2)..C(3): Description (merged B:C if !hasHs; else B=Desc, C=HS Code)
 // Col D(4): Qty
 // Col E(5): Unit
 // Col F(6): Unit Price
 // Col G(7): Amount  (formula =ROUND(D*F, dec)!)
 // Actually separating Qty & Unit makes Excel Qty a pure number so formulas (=ROUND(D*F,2)) ALWAYS WORK!
 const rows=[],merges=[];
 const addRow=(r,ht,cells)=>rows.push(`<row r="${r}" ht="${ht}" customHeight="1">${cells.join('')}</row>`);
 const merge=(c1,r1,c2,r2)=>merges.push(`<mergeCell ref="${xlRef(c1,r1)}:${xlRef(c2,r2)}"/>`);
 let r=1;

 // 1. Masthead (rows 1-2, logo sits over A1:A2 if present)
 const cn=clean(p[6]||p[7]||'企业名称'),en=clean(p[6]?p[7]:''),agent=clean(p.agent);
 const nameStart=hasLogo?2:1;
 const r1Cells=[],r2Cells=[];
 if(hasLogo){r1Cells.push(xlBlank(1,r,0));r2Cells.push(xlBlank(1,r+1,6))}
 r1Cells.push(xlStr(nameStart,r,cn,1));
 for(let c=nameStart+1;c<=4;c++)r1Cells.push(xlBlank(c,r,1));
 merge(nameStart,r,4,r);
 r1Cells.push(xlStr(5,r,d[1],type==='PI'?4:3),xlBlank(6,r,type==='PI'?4:3),xlBlank(7,r,type==='PI'?4:3));
 merge(5,r,7,r);
 if(agent){
  const runs=[];
  if(en)runs.push({text:en+'\n',sz:8.5,bold:true,color:pal.muted});
  runs.push({text:agent,sz:7.5,bold:false,color:pal.muted});
  r2Cells.push(xlRich(nameStart,r+1,runs,2));
 }else r2Cells.push(xlStr(nameStart,r+1,en,2));
 for(let c=nameStart+1;c<=4;c++)r2Cells.push(xlBlank(c,r+1,2));
 merge(nameStart,r+1,4,r+1);
 r2Cells.push(xlStr(5,r+1,state.draft?'DRAFT':'',5),xlBlank(6,r+1,5),xlBlank(7,r+1,5));
 merge(5,r+1,7,r+1);
 addRow(r,28,r1Cells);addRow(r+1,agent?30:20,r2Cells);r+=2;

 addRow(r++,8,[]); // spacer

 // 2. Metadata (2 rows: labels + values)
 const mLabels=[({QT:'QUOTE',PI:'PI',CI:'INVOICE',PL:'PACKING LIST'})[type]+' NUMBER',pl?'INVOICE NUMBER':'CONTRACT NUMBER','ISSUE DATE','ORIGIN',pre?'VALID UNTIL':pl?'PACKAGING':'CURRENCY'];
 const mVals=[vText(d[3]),vText(pl?21:19),vText(d[4]),vText(20),pre?vText(d[5]):pl?vText(41):code];
 // Slots across 7 cols: [1-2], [3-4], [5], [6], [7]
 const mSlots=[[1,2],[3,4],[5,5],[6,6],[7,7]];
 const mlCells=[],mvCells=[];
 mSlots.forEach(([a,b],idx)=>{
  const right=idx===4;
  mlCells.push(xlStr(a,r,mLabels[idx],right?8:7));
  mvCells.push(xlStr(a,r+1,mVals[idx],right?10:9));
  for(let c=a+1;c<=b;c++){mlCells.push(xlBlank(c,r,right?8:7));mvCells.push(xlBlank(c,r+1,right?10:9))}
  if(b>a){merge(a,r,b,r);merge(a,r+1,b,r+1)}
 });
 addRow(r,16,mlCells);addRow(r+1,24,mvCells);r+=2;

 addRow(r++,8,[]); // spacer

 // 3. Parties (3 rows: heading, name, address)
 const lTitle=pl?'CONSIGNEE':qt?'QUOTED TO':'BILL TO',lName=pl?orText(38,15):vText(15),lAddr=pl?orText(39,16):vText(16);
 const rTitle=qt?'SUPPLIER':'SHIPPER',rName=qt?vText(7):orText(17,7),rAddr=qt?vText(8):orText(18,8);
 addRow(r,16,[xlStr(1,r,lTitle,11),xlBlank(2,r,11),xlBlank(3,r,11),xlStr(4,r,rTitle,11),xlBlank(5,r,11),xlBlank(6,r,11),xlBlank(7,r,11)]);
 merge(1,r,3,r);merge(4,r,7,r);r++;
 const nameLines=Math.max(Math.ceil(lName.length/34),Math.ceil(rName.length/34),1);
 addRow(r,Math.max(20,nameLines*15+4),[xlStr(1,r,lName,9),xlBlank(2,r,9),xlBlank(3,r,9),xlStr(4,r,rName,9),xlBlank(5,r,9),xlBlank(6,r,9),xlBlank(7,r,9)]);
 merge(1,r,3,r);merge(4,r,7,r);r++;
 const addrLines=Math.max(Math.ceil(lAddr.length/42),Math.ceil(rAddr.length/48),2);
 addRow(r,Math.max(30,addrLines*14.5),[xlStr(1,r,lAddr,13),xlBlank(2,r,13),xlBlank(3,r,13),xlStr(4,r,rAddr,13),xlBlank(5,r,13),xlBlank(6,r,13),xlBlank(7,r,13)]);
 merge(1,r,3,r);merge(4,r,7,r);r++;

 addRow(r++,8,[]); // spacer

 // 4. Items table header
 const headerRow=r;
 if(pl){
  const hdr=['Case no.','Goods / size','Qty','Pkgs','N.W. (kg)','G.W. (kg)','CBM'];
  addRow(r,24,hdr.map((t,i)=>xlStr(i+1,r,t,i<2?15:16)));
 }else if(hasHs){
  const hdr=['No.','Description of goods','HS Code','Qty','Unit','Unit price ('+code+')','Amount ('+code+')'];
  addRow(r,24,hdr.map((t,i)=>xlStr(i+1,r,t,i===0?14:i<=2?15:i===4?14:16)));
 }else{
  addRow(r,24,[xlStr(1,r,'No.',14),xlStr(2,r,'Description of goods',15),xlBlank(3,r,15),xlStr(4,r,'Qty',16),xlStr(5,r,'Unit',14),xlStr(6,r,'Unit price ('+code+')',16),xlStr(7,r,'Amount ('+code+')',16)]);
  merge(2,r,3,r);
 }
 r++;

 const firstItemRow=r;
 if(!items.length){
  addRow(r,34,[xlStr(1,r,'No items',17),...Array.from({length:6},(_,k)=>xlBlank(k+2,r,17))]);
  merge(1,r,7,r);r++;
 }else{
  items.forEach((x,idx)=>{
   const ev=idx%2===1?1:0;
   const nameTxt=clean(x.name)||'—';
   if(pl){
    const parts=[nameTxt];
    if(!empty(x.hs))parts.push('HS: '+clean(x.hs));
    if(x.dim.every(v=>v>0))parts.push(x.dim.join(' × ')+' cm');
    const desc=parts.join('\n');
    const estLines=parts.reduce((a,ln)=>a+Math.max(1,Math.ceil(ln.length/30)),0);
    addRow(r,Math.max(24,estLines*14.5+6),[
     xlStr(1,r,clean(x.box)||'—',21+ev),
     xlStr(2,r,desc,19+ev),
     xlNum(3,r,x.q,23+ev),
     xlNum(4,r,x.pkg,23+ev),
     xlNum(5,r,x.nw,31+ev),
     xlNum(6,r,x.gw,31+ev),
     xlNum(7,r,x.vol,33+ev)
    ]);
   }else{
    const estLines=Math.max(1,Math.ceil(nameTxt.length/(hasHs?33:44)));
    const amtStyle=(dec===0?29:27)+ev;
    const rateStyle=(dec===0?23:25)+ev;
    const amtVal=x.cents===null?null:(dec===0?Math.round(x.cents/100):x.cents/100);
    const amtCell=(x.q!==null&&x.rate!==null)
     ?xlFormula(7,r,`ROUND(D${r}*F${r},${dec})`,amtVal,amtStyle)
     :xlStr(7,r,'—',amtStyle);
    const cells=[xlNum(1,r,idx+1,17+ev),xlStr(2,r,nameTxt,19+ev)];
    if(hasHs)cells.push(xlStr(3,r,empty(x.hs)?'—':clean(x.hs),21+ev));
    else{cells.push(xlBlank(3,r,19+ev));merge(2,r,3,r)}
    cells.push(xlNum(4,r,x.q,23+ev),xlStr(5,r,clean(x.unit)||'',17+ev),xlNum(6,r,x.rate,rateStyle),amtCell);
    addRow(r,Math.max(24,estLines*14.5+8),cells);
   }
   r++;
  });
 }
 const lastItemRow=r-1;
 // Primary table closing rule
 addRow(r++,4,Array.from({length:7},(_,i)=>xlBlank(i+1,r-1,35)));

 // 5. Summary (real Excel SUM / arithmetic formulas!)
 if(pl){
  addRow(r,16,[xlStr(1,r,'PACKAGES',7),xlBlank(2,r,7),xlStr(3,r,'NET WEIGHT (KG)',7),xlBlank(4,r,7),xlStr(5,r,'GROSS WEIGHT (KG)',7),xlBlank(6,r,7),xlStr(7,r,'VOLUME (CBM)',8)]);
  merge(1,r,2,r);merge(3,r,4,r);merge(5,r,6,r);r++;
  const hasRows=items.length>0;
  addRow(r,28,[
   hasRows?xlFormula(1,r,`SUM(D${firstItemRow}:D${lastItemRow})`,sum('pkg'),43):xlStr(1,r,'—',43),xlBlank(2,r,43),
   hasRows?xlFormula(3,r,`SUM(E${firstItemRow}:E${lastItemRow})`,sum('nw'),44):xlStr(3,r,'—',44),xlBlank(4,r,44),
   hasRows?xlFormula(5,r,`SUM(F${firstItemRow}:F${lastItemRow})`,sum('gw'),44):xlStr(5,r,'—',44),xlBlank(6,r,44),
   hasRows?xlFormula(7,r,`SUM(G${firstItemRow}:G${lastItemRow})`,sum('vol'),45):xlStr(7,r,'—',45)
  ]);
  merge(1,r,2,r);merge(3,r,4,r);merge(5,r,6,r);r++;
 }else{
  const words=total===null?'To be confirmed':sayMoney(total,code);
  const subVal=subtotal===null?null:(dec===0?Math.round(subtotal/100):subtotal/100);
  const totVal=total===null?null:(dec===0?Math.round(total/100):total/100);
  const valStyle=dec===0?39:38,grandStyle=dec===0?41:40;
  const sumFormula=items.length?`SUM(G${firstItemRow}:G${lastItemRow})`:'0';
  if(!charges.hasAny){
   addRow(r,17,[xlStr(1,r,'AMOUNT IN WORDS',7),xlBlank(2,r,7),xlBlank(3,r,7),xlBlank(4,r,7),xlStr(5,r,(qt?'QUOTED ':'')+'TOTAL ('+code+')',12),xlBlank(6,r,12),xlBlank(7,r,12)]);
   merge(1,r,4,r);merge(5,r,7,r);r++;
   addRow(r,30,[xlStr(1,r,words,42),xlBlank(2,r,42),xlBlank(3,r,42),xlBlank(4,r,42),xlFormula(5,r,sumFormula,totVal,grandStyle),xlBlank(6,r,grandStyle),xlBlank(7,r,grandStyle)]);
   merge(1,r,4,r);merge(5,r,7,r);r++;
  }else{
   const wordsStart=r,subRow=r;
   addRow(r,18,[xlStr(1,r,'AMOUNT IN WORDS',7),xlBlank(2,r,7),xlBlank(3,r,7),xlBlank(4,r,7),xlStr(5,r,'Subtotal',37),xlFormula(6,r,sumFormula,subVal,valStyle),xlBlank(7,r,valStyle)]);
   merge(1,r,4,r);merge(6,r,7,r);r++;
   const wordsRowIdx=rows.length;
   const addParts=[`F${subRow}`];
   const pushCharge=(lbl,cents,isNeg)=>{
    const v=dec===0?Math.round(cents/100):cents/100;
    addRow(r,17,[xlBlank(1,r,36),xlBlank(2,r,36),xlBlank(3,r,36),xlBlank(4,r,36),xlStr(5,r,lbl,37),xlNum(6,r,isNeg?-v:v,valStyle),xlBlank(7,r,valStyle)]);
    merge(6,r,7,r);
    addParts.push(`F${r}`);r++;
   };
   if(charges.freight.has)pushCharge('Freight',charges.freight.cents,false);
   if(charges.insurance.has)pushCharge('Insurance',charges.insurance.cents,false);
   if(charges.discount.has)pushCharge('Discount',charges.discount.cents,true);
   addRow(r,16,[xlBlank(1,r,36),xlBlank(2,r,36),xlBlank(3,r,36),xlBlank(4,r,36),xlStr(5,r,(qt?'QUOTED ':'')+'TOTAL ('+code+')',12),xlBlank(6,r,12),xlBlank(7,r,12)]);
   merge(5,r,7,r);r++;
   addRow(r,30,[xlBlank(1,r,42),xlBlank(2,r,42),xlBlank(3,r,42),xlBlank(4,r,42),xlFormula(5,r,addParts.join('+'),totVal,grandStyle),xlBlank(6,r,grandStyle),xlBlank(7,r,grandStyle)]);
   merge(5,r,7,r);
   rows[wordsRowIdx]=rows[wordsRowIdx].replace(`<c r="A${wordsStart+1}" s="36"/>`,xlStr(1,wordsStart+1,words,36));
   merge(1,wordsStart+1,4,r);
   r++;
  }
 }

 // 6. Terms (QT / PI / PL)
 if(type!=='CI'){
  const tNames=pl?['SHIPPING MARKS','PORT OF LOADING','PORT OF DISCHARGE']:['TRADE TERMS','PAYMENT TERMS','LEAD TIME'];
  const tKeys=pl?[40,42,43]:[27,28,29];
  const tVals=tKeys.map(k=>clean(p[k])||'To be confirmed');
  addRow(r,18,[xlStr(1,r,tNames[0],11),xlBlank(2,r,11),xlStr(3,r,tNames[1],11),xlBlank(4,r,11),xlStr(5,r,tNames[2],11),xlBlank(6,r,11),xlBlank(7,r,11)]);
  merge(1,r,2,r);merge(3,r,4,r);merge(5,r,7,r);r++;
  const tHt=Math.max(24,...tVals.map(v=>Math.ceil(v.length/24)*14.5+8));
  addRow(r,tHt,[xlStr(1,r,tVals[0],42),xlBlank(2,r,42),xlStr(3,r,tVals[1],42),xlBlank(4,r,42),xlStr(5,r,tVals[2],42),xlBlank(6,r,42),xlBlank(7,r,42)]);
  merge(1,r,2,r);merge(3,r,4,r);merge(5,r,7,r);r++;
 }

 addRow(r++,10,[]); // spacer

 // 7. Bank / Notes + Authorized Signature
 const signHeadRow=r;
 const leftHead=qt?'QUOTATION NOTES':pl?'PACKING DETAILS':'BANK DETAILS';
 addRow(r,18,[xlStr(1,r,leftHead,11),xlBlank(2,r,11),xlBlank(3,r,11),xlBlank(4,r,11),xlStr(5,r,'AUTHORIZED SIGNATURE',12),xlBlank(6,r,12),xlBlank(7,r,12)]);
 merge(1,r,4,r);merge(5,r,7,r);r++;
 const stampStartRow=r;
 if(qt||pl){
  const note=qt?(clean(p[34])||'—'):'Dimensions in cm. Weights in kg. Volume in m³.\nA dash indicates unconfirmed packing data.';
  addRow(r,56,[xlStr(1,r,note,13),xlBlank(2,r,13),xlBlank(3,r,13),xlBlank(4,r,13),xlBlank(5,r,46),xlBlank(6,r,46),xlBlank(7,r,46)]);
  merge(1,r,4,r);merge(5,r,7,r);r++;
  addRow(r,16,[xlBlank(1,r,0),xlBlank(2,r,0),xlBlank(3,r,0),xlBlank(4,r,0),xlStr(5,r,'Signature and company seal',47),xlBlank(6,r,47),xlBlank(7,r,47)]);
  merge(5,r,7,r);r++;
 }else{
  const bk=[['Beneficiary',orText(10,7)]];
  const bAddr=!empty(p.beneficiaryAddr)?clean(p.beneficiaryAddr):clean(p[8]);
  if(bAddr)bk.push(['Beneficiary Add.',bAddr]);
  bk.push(['Bank',vText(11)]);
  if(!empty(p.bankAddr))bk.push(['Bank Add.',clean(p.bankAddr)]);
  bk.push(['Account no.',vText(12)],['SWIFT',vText(13)]);
  const sigLineIdx=bk.length-2,sigCapIdx=bk.length-1;
  bk.forEach(([k,v],bi)=>{
   const isSigLine=bi===sigLineIdx,isSigCap=bi===sigCapIdx;
   const rCells=[xlStr(1,r,k,13),xlStr(2,r,v,0),xlBlank(3,r,0),xlBlank(4,r,0)];
   if(isSigLine)rCells.push(xlBlank(5,r,46),xlBlank(6,r,46),xlBlank(7,r,46));
   else if(isSigCap)rCells.push(xlStr(5,r,'Signature and company seal',47),xlBlank(6,r,47),xlBlank(7,r,47));
   else rCells.push(xlBlank(5,r,0),xlBlank(6,r,0),xlBlank(7,r,0));
   const lines=Math.max(1,Math.ceil(v.length/44));
   addRow(r,Math.max(isSigLine?24:18,lines*14+4),rCells);
   merge(2,r,4,r);if(isSigLine||isSigCap)merge(5,r,7,r);r++;
  });
 }

 addRow(r++,12,[]); // spacer
 // Footer row
 addRow(r,20,[xlStr(1,r,clean(p[9]),48),xlBlank(2,r,48),xlBlank(3,r,48),xlBlank(4,r,48),xlBlank(5,r,48),xlStr(6,r,type,49),xlBlank(7,r,49)]);
 merge(1,r,5,r);merge(6,r,7,r);

 const colsXml=`<cols>${colW.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>`;
 const mergeXml=merges.length?`<mergeCells count="${merges.length}">${merges.join('')}</mergeCells>`:'';
 const drawingRef=(hasLogo||hasStamp)?'<drawing r:id="rIdDrawing"/>':'';
 const xml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>
<sheetFormatPr defaultRowHeight="18"/>
${colsXml}
<sheetData>${rows.join('')}</sheetData>
${mergeXml}
<pageMargins left="0.45" right="0.45" top="0.45" bottom="0.55" header="0.2" footer="0.25"/>
<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>
<headerFooter><oddFooter>&amp;R&amp;8${type}  &amp;P / &amp;N</oddFooter></headerFooter>
${drawingRef}
</worksheet>`;
 return {xml,headerRow,stampStartRow}
}

function buildXlDrawing(logo,sig,stamp,stampRow){
 const anchors=[];let id=1;
 if(logo){
  anchors.push(`<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>30000</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>20000</xdr:rowOff></xdr:from><xdr:ext cx="${logo.cx}" cy="${logo.cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id++}" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${logo.cx}" cy="${logo.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`);
 }
 if(sig){
  anchors.push(`<xdr:oneCellAnchor><xdr:from><xdr:col>4</xdr:col><xdr:colOff>60000</xdr:colOff><xdr:row>${Math.max(0,stampRow-1)}</xdr:row><xdr:rowOff>80000</xdr:rowOff></xdr:from><xdr:ext cx="${sig.cx}" cy="${sig.cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id++}" name="Signature"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rIdSig"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${sig.cx}" cy="${sig.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`);
 }
 if(stamp){
  anchors.push(`<xdr:oneCellAnchor><xdr:from><xdr:col>5</xdr:col><xdr:colOff>140000</xdr:colOff><xdr:row>${Math.max(0,stampRow-1)}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${stamp.cx}" cy="${stamp.cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id++}" name="Stamp"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rIdStamp"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${stamp.cx}" cy="${stamp.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`);
 }
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${anchors.join('')}</xdr:wsDr>`
}

async function buildXlsxBytes(types){
 const p=fields(),pal=firmPalette(firm());
 const logo=await preparePng(p.logo,540000,540000,380);
 const sig=p.signature&&p.showSignature?await preparePng(p.signature,880000,380000,380):null;
 const stamp=p.stamp&&p.showStamp?await preparePng(p.stamp,1100000,520000,440):null;
 const sheetNames={QT:'QT-报价单',PI:'PI-形式发票',CI:'CI-商业发票',PL:'PL-装箱单'};
 const files=[],sheetDefs=[],wbRels=[],overrides=[],definedNames=[];
 if(logo)files.push({name:'xl/media/logo.png',data:logo.bytes});
 if(sig)files.push({name:'xl/media/sig.png',data:sig.bytes});
 if(stamp)files.push({name:'xl/media/stamp.png',data:stamp.bytes});

 types.forEach((t,idx)=>{
  const n=idx+1,s=stats(t);
  const built=buildSheetXml(t,s,p,pal,!!logo,!!(stamp||sig));
  const sName=sheetNames[t];
  sheetDefs.push(`<sheet name="${xEsc(sName)}" sheetId="${n}" r:id="rIdSheet${n}"/>`);
  wbRels.push(`<Relationship Id="rIdSheet${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`);
  overrides.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
  definedNames.push(`<definedName name="_xlnm.Print_Titles" localSheetId="${idx}">'${sName}'!$${built.headerRow}:$${built.headerRow}</definedName>`);
  files.push({name:`xl/worksheets/sheet${n}.xml`,data:built.xml});
  if(logo||sig||stamp){
   overrides.push(`<Override PartName="/xl/drawings/drawing${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
   files.push({name:`xl/worksheets/_rels/sheet${n}.xml.rels`,data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdDrawing" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${n}.xml"/></Relationships>`});
   files.push({name:`xl/drawings/drawing${n}.xml`,data:buildXlDrawing(logo,sig,stamp,built.stampStartRow)});
   const dRels=[];
   if(logo)dRels.push('<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/logo.png"/>');
   if(sig)dRels.push('<Relationship Id="rIdSig" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/sig.png"/>');
   if(stamp)dRels.push('<Relationship Id="rIdStamp" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/stamp.png"/>');
   files.push({name:`xl/drawings/_rels/drawing${n}.xml.rels`,data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${dRels.join('')}</Relationships>`});
  }
 });

 const workbookXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheetDefs.join('')}</sheets>
<definedNames>${definedNames.join('')}</definedNames>
<calcPr calcId="191029" fullCalcOnLoad="1"/>
</workbook>`;
 const wbRelsXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${wbRels.join('')}
<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
 const contentTypes=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
${(logo||sig||stamp)?'<Default Extension="png" ContentType="image/png"/>':''}
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${overrides.join('')}
</Types>`;
 const rootRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

 return makeZip([
  {name:'[Content_Types].xml',data:contentTypes},
  {name:'_rels/.rels',data:rootRels},
  {name:'xl/workbook.xml',data:workbookXml},
  {name:'xl/_rels/workbook.xml.rels',data:wbRelsXml},
  {name:'xl/styles.xml',data:buildXlStyles(pal)},
  ...files
 ])
}

async function exportExcel(all){
 $('wordMenu').hidden=true;
 try{
  const wantArch=!!(typeof desk!=='undefined'&&desk.autoArchiveOnExport);
  const orderMeta=wantArch?await ensureOrderForArchive():null;
  const types=all?Object.keys(docs):[active];
  const bytes=await buildXlsxBytes(types);
  const ref=clean(fields()[19]||'出口单证').replace(/[^a-z0-9_\u3400-\u9fff-]+/gi,'_');
  const fn=all?'四单合一-'+ref+'.xlsx':docFileName(active).replace(/\.docx$/,'.xlsx');
  const res=await desk.exportWithDialog({bytes,defaultName:fn,mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',filterName:'Excel 工作簿',extensions:['xlsx'],orderMeta,archiveToOrder:wantArch});
  if(res.cancelled)return;
  if(res.archived&&typeof refreshCurrentOrderFiles==='function')await refreshCurrentOrderFiles();
  notify((all?'已导出四单合一 Excel：':'已导出正式 Excel：')+fn+(res.archived?'（已同步归档至 01_单证文件/）':''))
 }catch(err){
  notify('导出 Excel 失败：'+(err?.message||err))
 }
}
$('xlsxOne').onclick=()=>exportExcel(false);
$('xlsxAll').onclick=()=>exportExcel(true);
