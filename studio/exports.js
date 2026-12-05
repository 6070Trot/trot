const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8",{fatal:true});
const crcTable = range(256).map(value => {
  for (let bit=0;bit<8;bit++) value=(value>>>1)^((value&1)?0xedb88320:0);
  return value>>>0;
});
function crc32(bytes) {
  let crc=0xffffffff;
  for (const byte of bytes) crc=(crc>>>8)^crcTable[(crc^byte)&255];
  return (crc^0xffffffff)>>>0;
}
function zip(entries) {
  const files=[], directory=[];
  let offset=0, directorySize=0;
  if (entries.length>65535) throw Error("압축 파일 항목 수가 너무 많습니다.");
  for (const [name,contents] of entries) {
    const path=encoder.encode(name), bytes=typeof contents==="string"?encoder.encode(contents):contents;
    const crc=crc32(bytes);
    const local=new Uint8Array(30+path.length), central=new Uint8Array(46+path.length);
    const a=new DataView(local.buffer), b=new DataView(central.buffer);
    const words=(view,pairs)=>pairs.forEach(([at,v])=>view.setUint16(at,v,true));
    const longs=(view,pairs)=>pairs.forEach(([at,v])=>view.setUint32(at,v,true));
    words(a,[[4,20],[6,0x800],[12,33],[26,path.length]]);
    longs(a,[[0,0x04034b50],[14,crc],[18,bytes.length],[22,bytes.length]]);
    words(b,[[4,20],[6,20],[8,0x800],[14,33],[28,path.length]]);
    longs(b,[[0,0x02014b50],[16,crc],[20,bytes.length],[24,bytes.length],[42,offset]]);
    local.set(path,30); central.set(path,46);
    files.push(local,bytes); directory.push(central);
    offset+=local.length+bytes.length; directorySize+=central.length;
    if(offset+directorySize>0xffffffff-22) throw Error("압축 파일이 ZIP 크기 한도를 넘었습니다.");
  }
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);
  end.setUint16(8,entries.length,true); end.setUint16(10,entries.length,true);
  end.setUint32(12,directorySize,true); end.setUint32(16,offset,true);
  return new Blob([...files,...directory,end.buffer],{type:"application/zip"});
}
function unzipStudio(buffer) {
  const entries=new Map(), bytes=new Uint8Array(buffer), view=new DataView(buffer);
  let p=0;
  while(p+30<=bytes.length&&view.getUint32(p,true)===0x04034b50) {
    if(view.getUint16(p+6,true)!==0x800||view.getUint16(p+8,true)!==0) throw Error("스튜디오에서 내보낸 ZIP을 선택하세요.");
    const length=view.getUint32(p+18,true), nameLength=view.getUint16(p+26,true);
    const start=p+30+nameLength+view.getUint16(p+28,true), end=start+length;
    if(end>bytes.length||view.getUint32(p+22,true)!==length) throw Error("ZIP 항목이 손상되었습니다.");
    const name=decoder.decode(bytes.subarray(p+30,p+30+nameLength)), data=bytes.subarray(start,end);
    if(entries.has(name)||crc32(data)!==view.getUint32(p+14,true)) throw Error("ZIP 무결성 확인에 실패했습니다.");
    entries.set(name,data); p=end;
  }
  if(!entries.has("project.json")) throw Error("ZIP에 project.json이 없습니다.");
  return entries;
}
const xml = value=>String(value??"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]);
const xmlHead='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const sheetNamespace="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const officeRel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const pkgRel="http://schemas.openxmlformats.org/package/2006/relationships";
function xlsx(rows) {
  const column = index => index<26?String.fromCharCode(65+index):column(Math.floor(index/26)-1)+column(index%26);
  const cells=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>{
    const cell='<c r="'+column(j)+(i+1)+'"';
    return typeof v==="number"&&Number.isFinite(v)?cell+'><v>'+v+'</v></c>':cell+' t="inlineStr"><is><t xml:space="preserve">'+xml(Array.from(String(v??"")).slice(0,32767).join(""))+'</t></is></c>';
  }).join("")+'</row>').join("");
  return zip([
    ["[Content_Types].xml",xmlHead+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'],
    ["_rels/.rels",xmlHead+'<Relationships xmlns="'+pkgRel+'"><Relationship Id="rId1" Type="'+officeRel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ["xl/workbook.xml",xmlHead+'<workbook xmlns="'+sheetNamespace+'" xmlns:r="'+officeRel+'"><sheets><sheet name="앨범 제작 관리표" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ["xl/_rels/workbook.xml.rels",xmlHead+'<Relationships xmlns="'+pkgRel+'"><Relationship Id="rId1" Type="'+officeRel+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],
    ["xl/worksheets/sheet1.xml",xmlHead+'<worksheet xmlns="'+sheetNamespace+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="2" max="5" width="23" customWidth="1"/><col min="9" max="17" width="30" customWidth="1"/></cols><sheetData>'+cells+'</sheetData><autoFilter ref="A1:'+column(rows[0].length-1)+rows.length+'"/></worksheet>']
  ]).slice(0,undefined,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
function filename(s) {
  return String(s).replace(/[<>:"/\\|?*\u0000-\u001F]/g,"_").trim().replace(/[. ]+$/g,"").slice(0,90)||"앨범";
}
function download(name, data, type="text/plain;charset=utf-8") {
  const blob=data instanceof Blob?data:new Blob([type.startsWith("text/")?"\ufeff":"",data],{type});
  const url=URL.createObjectURL(blob), link=document.createElement("a");
  link.href=url; link.download=name; document.body.append(link); link.click(); link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
let audioDb;
function audioStore() {
  audioDb??=new Promise((resolve,reject)=>{
    const req=indexedDB.open("6070-studio-audio:"+document.querySelector('meta[name="studio-account"]').content,1);
    req.onupgradeneeded=()=>req.result.createObjectStore("audio");
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
  });
  return audioDb;
}
async function audioOperation(mode, operation) {
  const db=await audioStore();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("audio",mode), request=operation(tx.objectStore("audio"));
    tx.oncomplete=()=>resolve(request?.result); tx.onabort=()=>reject(tx.error);
  });
}
const readAudio=id=>audioOperation("readonly",s=>s.get(id));
const saveAudio=(id,blob)=>audioOperation("readwrite",s=>s.put(blob,id));
const removeAudio=id=>audioOperation("readwrite",s=>s.delete(id));
const saveAudioBatch=items=>audioOperation("readwrite",s=>{for(const [id,blob] of items)s.put(blob,id);});
function pdfImageDocument(images,width,height) {
  const encode=s=>encoder.encode(s), parts=[encode("%PDF-1.4\n")], offsets=[0];
  let position=parts[0].length;
  function push(...blocks) {
    for(const block of blocks) {
      const bytes=typeof block==="string"?encode(block):block;
      parts.push(bytes);position+=bytes.length;
    }
  }
  function object(id,...blocks){offsets[id]=position;push(id+" 0 obj\n",...blocks,"\nendobj\n");}
  object(1,"<< /Type /Catalog /Pages 2 0 R >>");
  object(2,"<< /Type /Pages /Count "+images.length+" /Kids ["+images.map((_,i)=>(3+i*3)+" 0 R").join(" ")+"] >>");
  for(const [i,bytes] of images.entries()) {
    const page=3+i*3, contents=page+1, image=page+2;
    object(page,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /PageImage "+image+" 0 R >> >> /Contents "+contents+" 0 R >>");
    const commands="q\n595.28 0 0 841.89 0 0 cm\n/PageImage Do\nQ\n";
    object(contents,"<< /Length "+commands.length+" >>\nstream\n",commands,"endstream");
    object(image,"<< /Type /XObject /Subtype /Image /Width "+width+" /Height "+height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+bytes.length+" >>\nstream\n",bytes,"\nendstream");
  }
  const startXref=position;
  push("xref\n0 "+offsets.length+"\n0000000000 65535 f \n",
    offsets.slice(1).map(offset=>String(offset).padStart(10,"0")+" 00000 n \n").join(""),
    "trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+startXref+"\n%%EOF\n");
  return new Blob(parts,{type:"application/pdf"});
}
async function albumPdf(albumTitle,summary,tracks) {

  const canvas=document.createElement("canvas");
  canvas.width=1240;canvas.height=1754;
  const ctx=canvas.getContext("2d"),images=[];
  const margin=104,maxWidth=canvas.width-margin*2;
  const fontFamily='"Malgun Gothic","Apple SD Gothic Neo",sans-serif';
  let y=0,page=0;
  function draw(text,x,at,font,color="#21251e") {
    ctx.fillStyle=color;ctx.font=font;
    ctx.fillText(text,x,at);
  }
  function newPage() {
    page++;
    ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
    draw("6070 AI 작사·작곡 스튜디오",margin,76,"bold 20px "+fontFamily,"#67502a");
    draw(String(page),canvas.width-margin-32,canvas.height-64,"20px "+fontFamily,"#575d50");
    ctx.fillStyle="#d9d6cc";ctx.fillRect(margin,95,maxWidth,2);
    y=145;
  }
  function flush() {
    const data=canvas.toDataURL("image/jpeg",.92);
    if(!data.startsWith("data:image/jpeg;base64,"))throw Error("PDF 페이지를 만들 수 없습니다.");
    const base64=data.slice(data.indexOf(",")+1);
    images.push(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)));
  }
  function wrap(line,font) {
    ctx.font=font;
    if(ctx.measureText(line).width<=maxWidth)return [line];
    const result=[];
    let current="";
    for(const c of line) {
      if(current&&ctx.measureText(current+c).width>maxWidth){result.push(current.trimEnd());current="";}
      current+=c;
    }
    if(current)result.push(current);
    return result;
  }
  async function write(text,heading=false) {
    const font=(heading?"bold 38px ":"23px ")+fontFamily, step=heading?58:37;
    for(const source of text.split(/\r?\n/))for(const line of wrap(source,font)) {
      if(y>canvas.height-125){await flush();newPage();}
      draw(line,margin,y,font);y+=step;
    }
  }
  newPage();
  await write(albumTitle,true);await write(summary);
  for(const [title,body] of tracks) {
    await flush();newPage();
    await write(title,true);await write(body);
  }
  await flush();
  return pdfImageDocument(images,canvas.width,canvas.height);
}