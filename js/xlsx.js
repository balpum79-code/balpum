/* 엑셀(.xlsx) 파일 만들기 — 외부 라이브러리 없이 브라우저에서 바로 생성
   makeXlsx({sheet, cols:[너비…], rows:[[셀…]…], freeze:1, filter:true}) → Blob  (탭 여러 개: {sheets:[{sheet,rows,cols,freeze,filter},…]})
   셀: 문자열 · 숫자 · {v, link, s}  (s: 'head'|'link'|'v'|'i'|'w'|'ok'|'err'|'wrap'|'num') */
(function(g){
  const enc=new TextEncoder();
  const X=s=>String(s==null?'':s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const colName=i=>{let s='';i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;};
  /* 스타일 번호: cellXfs 순서와 같아야 함 */
  const ST={'':0,head:1,link:2,v:3,w:4,ok:5,err:6,wrap:7,num:8,i:9};
  const STYLES=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="7">
<font><sz val="11"/><color rgb="FF000000"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
<font><b/><sz val="11"/><color rgb="FF000000"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
<font><u/><sz val="11"/><color rgb="FF0563C1"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
<font><b/><sz val="11"/><color rgb="FFC00000"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
<font><b/><sz val="11"/><color rgb="FF9C5700"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
<font><b/><sz val="11"/><color rgb="FF006100"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
<font><b/><sz val="11"/><color rgb="FF833C0B"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
</fonts>
<fills count="7">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE7E6E6"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFFC7CE"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFFEB9C"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFC6EFCE"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF8CBAD"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="10">
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="5" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="2" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="6" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="표준" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
  function sheetXml(o,links){
    const rows=o.rows||[];const nC=Math.max(1,...rows.map(r=>r.length));
    let x='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
    x+='<dimension ref="A1:'+colName(nC-1)+Math.max(1,rows.length)+'"/>';
    x+='<sheetViews><sheetView tabSelected="1" workbookViewId="0">'+(o.freeze?'<pane ySplit="'+o.freeze+'" topLeftCell="A'+(o.freeze+1)+'" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A'+(o.freeze+1)+'" sqref="A'+(o.freeze+1)+'"/>':'')+'</sheetView></sheetViews>';
    x+='<sheetFormatPr defaultRowHeight="18"/>';
    if(o.cols&&o.cols.length)x+='<cols>'+o.cols.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(+w||10)+'" customWidth="1"/>').join('')+'</cols>';
    x+='<sheetData>';
    rows.forEach((r,ri)=>{
      x+='<row r="'+(ri+1)+'"'+(ri===0&&o.filter?' ht="24" customHeight="1"':'')+'>';
      r.forEach((c,ci)=>{
        const ref=colName(ci)+(ri+1);
        const cell=(c!==null&&typeof c==='object')?c:{v:c};
        let s=ST[cell.s||'']||0;
        if(cell.link){links.push({ref,url:cell.link});if(!cell.s)s=ST.link;}
        const v=cell.v;
        if(v===''||v==null){x+='<c r="'+ref+'" s="'+s+'"/>';return;}
        if(typeof v==='number'&&isFinite(v))x+='<c r="'+ref+'" s="'+s+'"><v>'+v+'</v></c>';
        else x+='<c r="'+ref+'" s="'+s+'" t="inlineStr"><is><t xml:space="preserve">'+X(v)+'</t></is></c>';
      });
      x+='</row>';
    });
    x+='</sheetData>';
    if(o.filter&&rows.length)x+='<autoFilter ref="A1:'+colName(nC-1)+rows.length+'"/>';
    if(links.length)x+='<hyperlinks>'+links.map((l,i)=>'<hyperlink ref="'+l.ref+'" r:id="rId'+(i+1)+'"/>').join('')+'</hyperlinks>';
    x+='<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/>';
    return x+'</worksheet>';
  }
  /* ZIP(저장 방식, 압축 없음) */
  const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
  const crc32=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
  function zip(files){
    const parts=[],central=[];let off=0;const d=new Date();
    const dt=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate(),tm=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1);
    for(const f of files){
      const name=enc.encode(f.name),data=typeof f.data==='string'?enc.encode(f.data):f.data,crc=crc32(data);
      const h=new DataView(new ArrayBuffer(30));
      h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,tm,true);h.setUint16(12,dt,true);
      h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);h.setUint16(28,0,true);
      parts.push(new Uint8Array(h.buffer),name,data);
      const c=new DataView(new ArrayBuffer(46));
      c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,tm,true);c.setUint16(14,dt,true);
      c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint16(30,0,true);c.setUint16(32,0,true);c.setUint16(34,0,true);c.setUint16(36,0,true);c.setUint32(38,0,true);c.setUint32(42,off,true);
      central.push(new Uint8Array(c.buffer),name);
      off+=30+name.length+data.length;
    }
    const cs=central.reduce((a,b)=>a+b.length,0);
    const e=new DataView(new ArrayBuffer(22));
    e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
    return new Blob([...parts,...central,new Uint8Array(e.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  /* makeXlsx({sheet,rows,cols,freeze,filter,title}) 또는 makeXlsx({title, sheets:[{sheet,rows,cols,freeze,filter},…]}) — 탭 여러 개 */
  function makeXlsx(o){
    const used=new Set();
    const SH=(Array.isArray(o.sheets)&&o.sheets.length?o.sheets:[o]).map((q,i)=>{let name=String(q.sheet||('Sheet'+(i+1))).replace(/[\\\/\?\*\[\]:]/g,' ').slice(0,31);while(used.has(name))name=(name.slice(0,28)+' '+(i+1));used.add(name);
      const links=[];const xml=sheetXml(Object.assign({},q,{first:i===0}),links).replace('<sheetView tabSelected="1"',i===0?'<sheetView tabSelected="1"':'<sheetView');
      const nC=Math.max(1,...(q.rows||[[]]).map(r=>r.length)),nR=(q.rows||[]).length;return {q,name,links,xml,nC,nR};});
    const T='application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const files=[
      {name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+T+'sheet.main+xml"/>'+SH.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="'+T+'worksheet+xml"/>').join('')+'<Override PartName="/xl/styles.xml" ContentType="'+T+'styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>'},
      {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>'},
      {name:'docProps/core.xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>'+X(o.title||SH[0].name)+'</dc:title><dc:creator>부동산 매물광고 검수기</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">'+new Date().toISOString().replace(/\.\d+Z$/,'Z')+'</dcterms:created></cp:coreProperties>'},
      {name:'docProps/app.xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application></Properties>'},
      {name:'xl/workbook.xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="15000" activeTab="0"/></bookViews><sheets>'+SH.map((s,i)=>'<sheet name="'+X(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets>'
        +(SH.some(s=>s.q.filter&&s.nR)?'<definedNames>'+SH.map((s,i)=>s.q.filter&&s.nR?'<definedName name="_xlnm._FilterDatabase" localSheetId="'+i+'" hidden="1">\''+X(s.name).replace(/'/g,"''")+'\'!$A$1:$'+colName(s.nC-1)+'$'+s.nR+'</definedName>':'').join('')+'</definedNames>':'')+'</workbook>'},
      {name:'xl/_rels/workbook.xml.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+SH.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(SH.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
      {name:'xl/styles.xml',data:STYLES},
    ];
    SH.forEach((s,i)=>{files.push({name:'xl/worksheets/sheet'+(i+1)+'.xml',data:s.xml});
      if(s.links.length)files.push({name:'xl/worksheets/_rels/sheet'+(i+1)+'.xml.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+s.links.map((l,k)=>'<Relationship Id="rId'+(k+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="'+X(l.url)+'" TargetMode="External"/>').join('')+'</Relationships>'});});
    return zip(files);
  }
  g.makeXlsx=makeXlsx;
  if(typeof module!=='undefined')module.exports={makeXlsx};
})(typeof window!=='undefined'?window:globalThis);
