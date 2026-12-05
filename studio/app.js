const $=id=>document.getElementById(id);
const h=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[x]);
const storeKey="6070-studio-v1:"+document.querySelector('meta[name="studio-account"]').content;
function loadState() {
  try {
    const saved=JSON.parse(localStorage.getItem(storeKey));
    if(saved?.albums?.length&&saved.albums.every(a=>a.tracks?.length)) return saved;
  } catch {}
  const seed=newAlbum("살아보니 인생이더라",defaults);
  return {albums:[seed],albumId:seed.id,trackId:seed.tracks[0].id,preferences:{light:false,zoom:0,settings:structuredClone(defaults)}};
}
const state=loadState();
const album=()=>state.albums.find(a=>a.id===state.albumId)??state.albums[0];
const track=()=>album().tracks.find(t=>t.id===state.trackId)??album().tracks[0];
const allTracks=()=>state.albums.flatMap(a=>a.tracks);
let activeTab=0,favoriteOnly=false, audioUrl="",renderVersion=0,checkpoint;

const assembly=["앨범 기획","곡 설계","녹음·믹싱","작사·Suno","차별화 검토","음원·평가","내보내기"];
const message=(text,error=false)=>{$("status").textContent=text;$("status").classList.toggle("warn",error);};
function save(note="자동 저장됨") {
  try {localStorage.setItem(storeKey,JSON.stringify(state));message(note);return true;}
  catch {message("브라우저 저장에 실패했습니다. 내보내기에서 백업하세요.",true);return false;}
}
function revision(t,old=snapshot(t)) {
  t.history.push({at:new Date().toISOString(),track:old});
  t.history=t.history.slice(-12);
}
function editStart() {checkpoint={id:track().id,data:snapshot(track())};}
function commitEdit() {
  if(checkpoint?.id===track().id&&JSON.stringify(checkpoint.data)!==JSON.stringify(snapshot(track()))) {
    revision(track(),checkpoint.data);save();
  }
  checkpoint=null;
}
function stylePreferences() {
  const p=state.preferences;
  document.documentElement.classList.toggle("light",p.light);
  document.documentElement.style.fontSize=[16,18,20][p.zoom] + "px";
  $("zoom").textContent="글자 "+[100,112,125][p.zoom]+"%";
  $("theme").textContent=p.light?"다크 모드":"라이트 모드";
}
function shell() {
  const a=album(),t=track(),complete=a.tracks.filter(x=>x.status===3).length;
  $("projects").innerHTML=state.albums.map(x=>'<option value="'+h(x.id)+'" '+(x.id===a.id?"selected":"")+'>'+h((x.folder?x.folder+" / ":"")+x.title)+'</option>').join("");
  $("album-title").textContent=a.title;
  $("album-meta").textContent=choice("genre",a.settings.genre)+" · "+choice("voice",a.settings.voice);
  $("album-desc").textContent=[a.theme,a.folder].filter(Boolean).join(" · ");
  $("progress-label").textContent="제작 진행률  "+complete+" / "+a.tracks.length+"곡";
  $("progress").value=100*complete/a.tracks.length;
  $("favorites").setAttribute("aria-pressed",favoriteOnly);
  $("favorites").textContent=favoriteOnly?"★ 즐겨찾기만":"☆ 즐겨찾기만";
  $("tracklist").innerHTML=a.tracks.map((x,i)=>favoriteOnly&&!x.favorite?"":'<button class="track" data-select="'+h(x.id)+'" aria-current="'+(x.id===t.id)+'" title="'+h(statuses[x.status])+'"><span>'+display(i)+'</span><span>'+h(x.title)+'</span><span class="stars">'+(x.favorite?"★":x.status===3?"✓":"")+'</span></button>').join("")||'<small>즐겨찾기한 곡이 없습니다.</small>';
  $("tabs").innerHTML=assembly.map((v,i)=>'<button data-tab="'+i+'" aria-current="'+(i===activeTab)+'">'+v+'</button>').join("");
}
const btn=(label,act,primary=false)=>'<button data-act="'+act+'"'+(primary?' class="primary"':'')+'>'+label+'</button>';
const box=(title,body)=>'<div class="card"><h2>'+title+'</h2>'+body+'</div>';
const grid=(...els)=>'<div class="grid">'+els.join("")+'</div>';
const actions=(...els)=>'<div class="actions">'+els.join("")+'</div>';
const det=(title,body,open=false)=>'<details'+(open?" open":"")+'><summary>'+title+'</summary>'+body+'</details>';
function field(label,path,value,kind="text",extra="") {
  const attrs=' data-bind="'+path+'" '+extra;
  return '<label>'+label+(kind==="area"?'<textarea'+attrs+'>'+h(value)+'</textarea>':kind==="check"?'<input type="checkbox"'+attrs+(value?" checked":"")+'>':'<input type="'+kind+'" value="'+h(value)+'"'+attrs+'>')+'</label>';
}
const select=(label,path,value,options)=>'<label>'+label+'<select data-bind="'+path+'">'+options.map((name,i)=>'<option value="'+i+'" '+(i===value?"selected":"")+'>'+h(name)+'</option>').join("")+'</select></label>';
const link=(s,url)=>'<a class="link" href="'+url+'" target="_blank" rel="noopener noreferrer">'+s+'</a>';
const vfield=(s,k,settings,label=s.label)=>select(label,k+s.key,settings[s.key],s.ko);
const single=(key,prefix,settings)=>vfield(catalog.find(x=>x.key===key),prefix,settings);
function multiple(key,t) {
  const c=catalog.find(x=>x.key===key);
  return det(c.label,'<div class="checks">'+c.ko.map((name,i)=>'<label><input type="checkbox" data-pick="'+key+'" value="'+i+'" '+(t.settings[key].includes(i)?"checked":"")+'>'+h(name)+'</label>').join("")+'</div>',true);
}
function slider(label,path,value,step=1) {
  return '<label><span>'+label+' <output>'+value+'%</output></span><input type="range" min="0" max="100" step="'+step+'" data-bind="'+path+'" value="'+value+'"></label>';
}
const value=(k,label,t,area=false)=>field(label,"t."+k,t[k],area?"area":"text");
const pane=(a,t)=>[
  ()=>box("앨범 정보",'<div class="stack">'+grid(field("앨범 이름","a.title",a.title),field("앨범 폴더 / 분류","a.folder",a.folder),field("앨범 주제","a.theme",a.theme),field("청취 대상","a.audience",a.audience))+grid(field("트랙 순서·콘셉트","a.order",a.order,"area"),field("제작 메모","a.notes",a.notes,"area"))+'</div>')+
    box("기본 설정과 트랙 계획",'<div class="stack">'+grid(single("genre","a.settings.",a.settings),single("voice","a.settings.",a.settings),single("tone","a.settings.",a.settings),select("곡별 차별화 강도","a.strength",a.strength,["약하게","보통","강하게","매우 강하게","직접 설정"]))+
    grid(field("트로트 2박자 유지","a.keepBeat",a.keepBeat,"check"),field("직접 지정할 차별화 기준","a.diversity",a.diversity))+
    '<label>곡 수 (1~50 또는 직접 입력, 최대 200)<input id="count" type="number" min="1" max="200" value="'+a.tracks.length+'"></label>'+
    actions(btn("곡 수 적용","count",true),btn("앨범 전체 자동 설계","redesign-album"),btn("앨범 기본값을 곡에 적용","apply-defaults"),btn("다음 앨범의 기본값으로 저장","save-defaults"),btn("설정 초기화","reset-settings"))+'</div>')+
    box("제작 관리표",table(summaryRows(a))),
  ()=>box(h(t.title),' <div class="stack">'+grid(value("title","곡 제목",t),select("제작 상태","t.status",t.status,statuses),field("목표 길이 (초)","t.target",t.target,"number",'min="1" max="3600"'),field("즐겨찾기","t.favorite",t.favorite,"check"))+
    actions(btn("장르별 추천","recommend",true),btn("차별화 자동 설계","redesign"),btn("앞으로 이동","move-up"),btn("뒤로 이동","move-down"),btn("미리보기","preview"),btn("다음 곡","next"))+'</div>')+
    det("장르·보컬·리듬·악기",grid(...["genre","voice","tone","expression","rhythm","lead","emotion"].map(k=>single(k,"t.settings.",t.settings)),field("BPM","t.bpm",t.bpm,"number",'min="40" max="240"'))+multiple("backing",t),true)+
    det("가사 기획",grid(value("topic","소재",t),value("lyricStyle","가사 문체·언어·운율",t),value("firstLine","첫 소절",t),value("hook","후렴 핵심 문장",t),value("story","이야기와 감정 전개",t,true),value("notes","가사 제한 및 제작 메모",t,true)),true)+
    det("구성·멜로디·편곡",grid(value("structure","노래 구성",t),value("structureEn","영문 구성 (Styles 반영)",t),value("key","조성",t),value("chords","본문 코드 진행",t),value("intro","전주 모티프·악기",t),value("introChords","전주 코드",t),field("전주 마디","t.introBars",t.introBars,"number",'min="0" max="64"'),value("melody","첫 멜로디·후렴 윤곽과 음역",t),value("groove","리듬 패턴",t),value("bass","베이스 패턴",t),value("guitar","기타 스트로크",t),value("drums","드럼 패턴",t),value("phrasing","보컬 호흡·박자·프레이징",t),value("instrumentOrder","악기 등장 순서",t),value("arrangement","추가 편곡 지시",t,true),value("englishNotes","영문 Styles 추가 지시",t,true)),true)+
    det("곡 수정 이력",history(t)),
  ()=>box("녹음·믹싱 지시",'<p class="muted">샘플레이트, 악기별 음량과 효과는 제작 지시로 저장됩니다.</p>'+grid(...["quality","mix","space"].map(k=>single(k,"t.settings.",t.settings)))+multiple("recording",t))+
    box("악기별 음량",'<div class="stack">'+grid(...volumes.map((label,i)=>slider(label,"t.settings.volumes."+i,t.settings.volumes[i])))+field("자동 음량 균형","t.settings.balance",t.settings.balance,"check")+actions(...["보컬 중심","악기 중심","경쾌한 트로트","감성 발라드","기본값"].map((name,i)=>btn(name,"mix-"+i)))+value("mixNotes","추가 믹싱·검수 지시",t,true)+actions(btn("믹싱 설정 복사","copy-mix"))+'</div>')+
    multiple("exclusions",t)+box("직접 입력",value("exclude","추가 제외 요소 (Suno용 영어 권장)",t,true))+multiple("mastering",t),
  ()=>box("ChatGPT 작업 흐름",'<p class="muted">요청서 복사 → ChatGPT에 붙여넣기 → 결과 JSON 가져오기.</p>'+
    actions(btn("ChatGPT 요청서 복사","copy-ai",true),btn("AI 추천 요청서 복사","ai-recommend"),link("ChatGPT 열기","https://chatgpt.com/"),btn("결과 JSON 붙여넣기","paste-ai")))+
    box("가사·작곡 결과",'<div class="stack">'+value("lyrics","한국어 가사",t,true)+actions(btn("가사 복사","copy-lyrics"),btn("가사 TXT","txt-lyrics"))+value("composition","작곡·편곡 설계",t,true)+value("youtube","유튜브 제목·설명·태그",t,true)+'</div>')+
    box("Suno 프롬프트",'<div class="stack">'+actions(btn("Styles·제외 스타일 다시 만들기","suno",true),link("Suno 열기","https://suno.com/create"))+
    value("styles","Styles (영어 · 최대 950자)",t,true)+'<div id="validation" aria-live="polite"></div>'+actions(btn("Styles 복사","copy-styles"))+
    value("excludeStyles","Exclude Styles",t,true)+actions(btn("제외 스타일 복사","copy-exclude"))+
    grid(slider("Weirdness","t.settings.weirdness",t.settings.weirdness,5),slider("Style Influence","t.settings.styleInfluence",t.settings.styleInfluence,5),slider("Audio Influence (참조 음원)","t.settings.audioInfluence",t.settings.audioInfluence,5))+
    actions(btn("전체 Suno 설정 복사","copy-suno"),btn("Suno TXT","txt-suno"),btn("미리보기","preview"),btn("다음 곡","next"))+'</div>'),
  ()=>box("앨범 차별화 분석표",'<p class="muted">설계값 일치와 가사·Styles의 문자 쌍 유사도를 비교합니다. 실제 음원의 멜로디 유사도는 별도 분석이 필요합니다.</p>'+
    table([["곡","BPM","조성","전주","코드","리듬","주도 악기","멜로디"],...a.tracks.map(x=>[x.title,x.bpm,x.key,x.intro,x.chords,x.groove,choice("lead",x.settings.lead),x.melody])]))+
    box(h(t.title)+" — 비교 결과",comparisonHTML(t)+actions(btn("현재 곡 설계 다시 추천","redesign")))+
    det("차별화 항목",Object.entries(diversityRules).map(([k,v])=>'<p><b>'+k+'</b> · '+v+'</p>').join(""),true),
  ()=>box(h(t.title)+" — 완성 음원",'<div class="stack"><p class="muted">MP3·WAV는 브라우저에 저장됩니다. 플레이어로 재생하고 실제 길이를 확인하세요.</p><label>MP3 또는 WAV 등록<input id="audio-input" type="file" accept=".mp3,.wav,audio/mpeg,audio/wav"></label><div id="audio-player"><small>음원 불러오는 중…</small></div><div id="audio-duration">등록된 길이 · '+durationText(t.duration)+'</div>'+actions(btn("음원 등록 해제","audio-remove"))+'</div>')+
    box("평가 및 진행 상태",grid(select("별점","t.rating",t.rating,["미평가","★","★★","★★★","★★★★","★★★★★"]),select("제작 상태","t.status",t.status,statuses),field("즐겨찾기","t.favorite",t.favorite,"check"))+value("notes","평가·품질 비교 메모",t,true)+actions(btn("다음 곡","next"))),
  ()=>box("앨범 제작 자료",'<div class="stack">'+actions(btn("앨범 전체 TXT","txt-album"),btn("Excel 제작 관리표","xlsx"),btn("PDF 다운로드","pdf"),btn("인쇄","print"),btn("앨범 ZIP","zip",true))+
    '<p class="muted">텍스트 검색이 가능한 PDF는 인쇄 창에서 PDF로 저장을 선택하세요. ZIP은 등록 음원, 앨범 TXT, 제작 관리표와 JSON을 포함합니다.</p></div>')+
    box("프로젝트 백업 및 복원",actions(btn("현재 앨범 JSON","json"),btn("전체 프로젝트 JSON","all-json"),btn("JSON·ZIP 불러오기","import"))+
    '<p class="muted">복원한 앨범은 새 사본으로 추가됩니다. 음원까지 복원하려면 앨범 ZIP을 사용하세요.</p>')+
    box("현재 곡",actions(btn("가사 TXT","txt-lyrics"),btn("Suno TXT","txt-suno"),btn("전체 자료 복사","copy-track")))
][activeTab]();
function table(rows) {
  return '<div class="table"><table><thead><tr>'+rows[0].map(v=>'<th>'+h(v)+'</th>').join("")+'</tr></thead><tbody>'+
    rows.slice(1).map(row=>'<tr>'+row.map(v=>'<td>'+h(v)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
}
function summaryRows(a) {
  return [["순서","제목","장르","상태","별점","BPM","조성","목표(초)","실제(초)","음원","소재","리듬","전주","코드","주도 악기","Styles 길이","메모"],
    ...a.tracks.map((t,i)=>[i+1,t.title,choice("genre",t.settings.genre),statuses[t.status],t.rating,t.bpm,t.key,t.target,t.duration||"",t.audioName,t.topic,t.groove,t.intro,t.chords,choice("lead",t.settings.lead),lengthOf(t.styles),t.notes])];
}
function comparisonHTML(t) {
  const matches=comparisons(t,allTracks(),album().strength);
  return matches.length?table([["비교 곡","겹치는 항목"],...matches.map(x=>[x.title,x.hit.join(", ")])]):'<p>설정한 기준에서 겹치는 항목이 없습니다.</p>';
}
function history(t) {
  return t.history.length?t.history.map((r,i)=>actions('<small>'+h(new Date(r.at).toLocaleString("ko-KR"))+' · '+h(r.track.title)+'</small>',btn("이 버전 복원","restore-"+i))).reverse().join(""):'<p class="muted">곡을 수정하면 이전 버전이 여기에 표시됩니다.</p>';
}
function checkStyles() {
  if(!$("validation"))return;
  const t=track(),error=validateStyles(t.styles);
  $("validation").textContent=lengthOf(t.styles)+" / 950자"+(error?" · "+error:" · 사용 가능");
  $("validation").className=error&&t.styles?"warn":"muted";
  for(const button of document.querySelectorAll('[data-act="copy-styles"],[data-act="copy-suno"],[data-act="txt-suno"]')) button.disabled=!!error;
}
function render() {
  if(audioUrl){URL.revokeObjectURL(audioUrl);audioUrl="";}
  const version=++renderVersion;
  shell();
  $("panel").className="stack";
  $("panel").innerHTML=pane(album(),track());
  checkStyles();
  if(activeTab===5) loadAudio(track(),version);
}
function navigate(tab) {commitEdit();activeTab=tab;render();}
function choose(t) {commitEdit();state.trackId=t.id;save();render();}
function selectedRoot(parts) {return parts[0]==="a"?album():track();}
$("panel").addEventListener("focusin",e=>{if(e.target.dataset.bind?.startsWith("t."))editStart();});
$("panel").addEventListener("focusout",e=>{if(e.target.dataset.bind?.startsWith("t."))commitEdit();});
$("panel").addEventListener("input",e=>{
  const input=e.target,path=input.dataset.bind;
  if(!path)return;
  if(input.type==="number"&&!input.value)return;
  const parts=path.split("."), prop=parts.at(-1);
  let dest=selectedRoot(parts);
  for(const k of parts.slice(1,-1))dest=dest[k];
  let v=input.value;
  if(input.type==="checkbox")v=input.checked;
  if(["number","range","select-one"].includes(input.type))v=clamp(v,Number(input.min||0),Number(input.max||9999),dest[prop]);
  dest[prop]=v;
  if(input.type==="range")input.parentElement.querySelector("output").textContent=v+"%";
  if(["title","folder","theme","genre","voice","status","favorite"].includes(prop))shell();
  if(prop==="styles")checkStyles();
  save();
});
$("panel").addEventListener("change",e=>{
  const input=e.target,key=input.dataset.pick;
  if(key){
    const t=track(),value=Number(input.value);
    revision(t);
    t.settings[key]=input.checked?[...t.settings[key],value].sort((a,b)=>a-b):t.settings[key].filter(i=>i!==value);
    save();
  }
  if(input.type==="number"&&input.dataset.bind){
    const parts=input.dataset.bind.split(".");
    input.value=selectedRoot(parts)[parts[1]];
  }
  if(input.id==="audio-input"&&input.files[0]) registerAudio(input.files[0]).catch(report);
});

function modal(title,body) {
  $("dialog-body").innerHTML="<h2>"+h(title)+"</h2>"+body;
  if(!$("dialog").open)$("dialog").showModal();
}
function report(error) {
  const text=error?.message||String(error);
  message(text,true);
  if($("dialog").open) {
    let feedback=$("dialog-feedback");
    if(!feedback){feedback=document.createElement("p");feedback.id="dialog-feedback";feedback.className="warn";$("dialog-body").append(feedback);}
    feedback.textContent=text;
  } else modal("작업을 완료할 수 없습니다.",'<p class="warn">'+h(text)+'</p>');
}
async function copy(text) {
  if(!text.trim())throw Error("복사할 내용이 없습니다.");
  try {await navigator.clipboard.writeText(text);message("클립보드에 복사됨");}
  catch {
    modal("내용 복사",'<p>선택된 내용을 Ctrl+C로 복사하세요.</p><textarea id="copy-fallback" rows="10">'+h(text)+'</textarea>');
    $("copy-fallback").select();
  }
}
function sunoText(t) {
  const s=t.settings;
  return ["제목 · "+t.title,"Styles",t.styles,"Exclude Styles",t.excludeStyles,
    "Weirdness "+s.weirdness+"% / Style Influence "+s.styleInfluence+"% / Audio Influence "+s.audioInfluence+"% (참조 음원)","Lyrics",t.lyrics].join("\n\n");
}
function trackText(t) {
  return [t.title+" / "+statuses[t.status]+" / 별점 "+t.rating+"/5",planText(t),settingsText(t),sunoText(t),
    "작곡·편곡 결과\n"+t.composition,"유튜브 자료\n"+t.youtube,"음원: "+(t.audioName||"미등록")+" / "+durationText(t.duration)].join("\n\n");
}
function albumText(a) {
  return [[a.title,a.folder,a.theme,a.audience,a.order,a.notes].filter(Boolean).join("\n"),...a.tracks.map((t,i)=>display(i)+" · "+trackText(t))].join("\n\n━━━━━━━━━━━━━━━━\n\n");
}
const backup=albums=>JSON.stringify({format:"6070-studio",version:1,albums,preferences:state.preferences},null,2);
function validateOrThrow(t) {
  const error=validateStyles(t.styles);
  if(error)throw Error(error);
}
function printReport(a) {
  document.querySelector(".print-report")?.remove();
  const report=document.createElement("div");
  report.className="print-report";
  report.innerHTML="<h1>"+h(a.title)+"</h1><p>"+h([a.folder,a.theme,a.audience].filter(Boolean).join(" · "))+"</p><pre>"+h([a.order,a.notes].filter(Boolean).join("\n"))+"</pre>"+
    table(summaryRows(a).map(row=>row.slice(0,9)))+a.tracks.map((t,i)=>"<article><h2>"+display(i)+" · "+h(t.title)+"</h2><pre>"+h(trackText(t))+"</pre></article>").join("");
  document.body.append(report);
  window.print();
}
const audioType=name=>/\.mp3$/i.test(name)?"audio/mpeg":/\.wav$/i.test(name)?"audio/wav":"";
async function registerAudio(file) {
  const t=track(),type=audioType(file.name);
  if(!type||!file.size)throw Error("내용이 있는 MP3 또는 WAV를 선택하세요.");
  const old=await readAudio(t.id);
  await saveAudio(t.id,new Blob([file],{type}));
  const previous={audioName:t.audioName,duration:t.duration};
  t.audioName=file.name;t.duration=0;
  if(!save("음원 등록됨")) {
    Object.assign(t,previous);
    if(old)await saveAudio(t.id,old);else await removeAudio(t.id);
    throw Error("프로젝트 정보를 저장하지 못했습니다.");
  }
  render();
}
async function loadAudio(t,version) {
  try {
    const blob=t.audioName?await readAudio(t.id):null;
    if(version!==renderVersion)return;
    const container=$("audio-player");
    if(!blob){container.textContent=t.audioName?"이 브라우저에 음원 데이터가 없습니다. 다시 등록하세요.":"등록된 음원이 없습니다.";return;}
    const player=document.createElement("audio"),label=document.createElement("div");
    label.textContent=t.audioName;player.controls=true;player.preload="metadata";
    player.onloadedmetadata=()=>{
      if(version!==renderVersion||!Number.isFinite(player.duration))return;
      if(t.duration!==player.duration){t.duration=player.duration;save();}
      $("audio-duration").textContent="실제 길이 · "+durationText(t.duration)+" ("+t.duration.toFixed(2)+"초)";
    };
    player.onerror=()=>{if(version===renderVersion)$("audio-duration").textContent="브라우저에서 이 파일을 해독할 수 없습니다.";};
    audioUrl=URL.createObjectURL(blob);player.src=audioUrl;container.replaceChildren(label,player);
  } catch {if(version===renderVersion)$("audio-player").textContent="음원 저장소를 열 수 없습니다.";}
}
async function albumZip(a) {
  const entries=[["project.json",backup([a])],["앨범 제작 자료.txt","\ufeff"+albumText(a)],["제작 관리표.xlsx",new Uint8Array(await xlsx(summaryRows(a)).arrayBuffer())]];
  for(const [i,t] of a.tracks.entries()){
    const dir="곡/"+display(i)+" "+filename(t.title)+"/";
    entries.push([dir+"가사.txt","\ufeff"+t.lyrics],[dir+"제작 설정.txt","\ufeff"+trackText(t)]);
    if(!validateStyles(t.styles))entries.push([dir+"Suno.txt","\ufeff"+sunoText(t)]);
    if(t.audioName){
      const blob=await readAudio(t.id);
      if(!blob)throw Error(t.title+"의 로컬 음원이 없습니다. 음원을 다시 등록하거나 등록을 해제하세요.");
      entries.push(["audio/"+(i+1)+(audioType(t.audioName)==="audio/mpeg"?".mp3":".wav"),new Uint8Array(await blob.arrayBuffer())]);
    }
  }
  return zip(entries);
}
async function restoreFile(file) {
  const zipped=/\.zip$/i.test(file.name)?unzipStudio(await file.arrayBuffer()):null;
  const data=JSON.parse(zipped?decoder.decode(zipped.get("project.json")):await file.text());
  if(data.format!=="6070-studio"||data.version!==1||!Array.isArray(data.albums)||!data.albums.length||data.albums.length>100||(zipped&&data.albums.length!==1))throw Error("스튜디오에서 내보낸 버전 1 백업을 선택하세요.");
  const restored=data.albums.map(safeAlbum), blobs=[];
  for(const a of restored)for(const [i,t] of a.tracks.entries()){
    if(!t.audioName)continue;
    const type=audioType(t.audioName), name="audio/"+(i+1)+(type==="audio/mpeg"?".mp3":".wav");
    const bytes=type&&zipped?.get(name);
    if(bytes) blobs.push([t.id,new Blob([bytes],{type})]);
    else{t.audioName="";t.duration=0;}
  }
  const old={albums:state.albums,albumId:state.albumId,trackId:state.trackId,preferences:state.preferences};
  if(blobs.length)await saveAudioBatch(blobs);
  state.albums=[...state.albums,...restored];state.albumId=restored[0].id;state.trackId=restored[0].tracks[0].id;
  if(data.preferences?.settings)state.preferences={light:data.preferences.light===true,zoom:clamp(data.preferences.zoom,0,2,0),settings:standardSettings(data.preferences.settings)};
  if(!save("프로젝트 복원됨")){
    Object.assign(state,old);
    await Promise.all(blobs.map(([id])=>removeAudio(id)));
    throw Error("저장 공간이 부족해 복원을 완료할 수 없습니다.");
  }
  stylePreferences();navigate(0);
}
const designFields=["bpm","key","chords","intro","introChords","introBars","melody","groove","bass","guitar","drums","phrasing","instrumentOrder"];
function suggest(a,t,diverse) {
  const i=a.tracks.indexOf(t), others=a.tracks.filter(x=>x!==t);
  const candidates=range(diverse?72:1).map(j=>design(i,a,t.settings,others,j));
  const score=x=>others.reduce((sum,y)=>sum+["bpm","key","chords","intro","melody","groove"].reduce((n,k)=>n+(x[k]===y[k]?(k==="intro"?5:1):0),0),0);
  let best=candidates[0], bestScore=score(best);
  for(const candidate of candidates.slice(1)){const rating=score(candidate);if(rating<bestScore){best=candidate;bestScore=rating;}}
  revision(t);
  for(const k of designFields)t[k]=best[k];
  for(const k of ["lead","rhythm","emotion","expression"])t.settings[k]=best.settings[k];
}
function mixedPreset(t,i) {
  const presets=[[95,68,25,40,45,54,37,45],[68,95,40,57,67,65,54,61],[88,78,58,64,62,49,32,50],[86,81,22,43,53,70,59,45],defaults.volumes];
  revision(t);t.settings.volumes=[...presets[i]];
}
function applyAI(t,text) {
  const patch=parseAI(text);
  revision(t);Object.assign(t,patch);
  if(t.status===0)t.status=1;
  save(validateStyles(t.styles)&&t.styles?"AI 결과 저장됨 · Styles 확인 필요":"AI 결과 저장됨");
  render();
}
async function act(action) {
  commitEdit();
  const a=album(),t=track(),basename=filename(a.title),trackName=filename(t.title),i=a.tracks.indexOf(t);
  if(action.startsWith("restore-")){
    const entry=t.history[Number(action.slice(8))];if(!entry)return;
    revision(t);Object.assign(t,structuredClone(entry.track));
  } else if(action.startsWith("mix-"))mixedPreset(t,Number(action.slice(4)));
  else switch(action){
    case "create":{
      const title=$("new-title").value.trim();
      if(!title)throw Error("앨범 이름을 입력하세요.");
      const newProject=newAlbum(title,state.preferences.settings,clamp($("new-count").value||8,1,200,8));
      state.albums.push(newProject);state.albumId=newProject.id;state.trackId=newProject.tracks[0].id;
      $("dialog").close();activeTab=0;break;
    }
    case "count":{
      const n=clamp($("count").value||a.tracks.length,1,200,a.tracks.length);
      if(n<a.tracks.length){
        if(!confirm("마지막 "+(a.tracks.length-n)+"곡과 등록 음원이 제거됩니다. 계속하시겠습니까?"))return;
        const removed=a.tracks.slice(n);a.tracks=a.tracks.slice(0,n);
        if(!save()){a.tracks.push(...removed);return;}
        for(const x of removed.filter(x=>x.audioName)) await removeAudio(x.id);
        if(!a.tracks.includes(t))state.trackId=a.tracks[0].id;
      }
      while(a.tracks.length<n)a.tracks.push(design(a.tracks.length,a,a.settings,allTracks()));
      break;
    }
    case "apply-defaults":
      for(const x of a.tracks){revision(x);for(const k of ["genre","voice","tone"])x.settings[k]=a.settings[k];}
      break;
    case "save-defaults": state.preferences.settings=standardSettings(a.settings);save("다음 앨범 기본값 저장됨");return;
    case "reset-settings":
      if(!confirm("현재 앨범과 곡의 제작 설정 및 화면 기본값을 초기화하시겠습니까?"))return;
      a.settings=standardSettings(defaults);a.strength=2;a.keepBeat=false;a.diversity="";
      state.preferences={light:false,zoom:0,settings:standardSettings(defaults)};
      for(const x of a.tracks){revision(x);x.settings=standardSettings(defaults);}
      stylePreferences();break;
    case "redesign-album":
      if(!confirm("앨범의 곡별 조성, 템포와 편곡 설계를 다시 추천하시겠습니까?"))return;
      for(const x of a.tracks)suggest(a,x,true);
      break;
    case "recommend":case "redesign":suggest(a,t,action==="redesign");break;
    case "move-up":case "move-down":{
      const j=i+(action==="move-up"?-1:1);
      if(j<0||j>=a.tracks.length)return;
      [a.tracks[i],a.tracks[j]]=[a.tracks[j],a.tracks[i]];break;
    }
    case "next":
      if(i===a.tracks.length-1){message("앨범의 마지막 곡입니다.");return;}
      choose(a.tracks[i+1]);return;
    case "preview":modal(t.title,"<pre>"+h(trackText(t))+"</pre>");return;
    case "suno":revision(t);t.styles=makeStyles(t);t.excludeStyles=makeExclusions(t);if(t.status===0)t.status=1;break;
    case "copy-ai":return copy(aiBrief(a,t,allTracks()));
    case "ai-recommend":return copy(aiBrief(a,t,allTracks(),true));
    case "copy-mix":return copy(settingsText(t));
    case "copy-track":return copy(trackText(t));
    case "copy-lyrics":return copy(t.lyrics);
    case "copy-exclude":return copy(t.excludeStyles);
    case "copy-styles":validateOrThrow(t);return copy(t.styles);
    case "copy-suno":validateOrThrow(t);return copy(sunoText(t));
    case "paste-ai":modal("ChatGPT 결과 가져오기",'<p>ChatGPT가 반환한 JSON을 붙여넣으세요. 포함된 필드는 현재 곡에 반영됩니다.</p><textarea id="ai-result" rows="10" aria-label="결과 JSON"></textarea>'+actions(btn("곡에 반영","apply-ai",true)));return;
    case "apply-ai":applyAI(t,$("ai-result").value);$("dialog").close();return;

    case "audio-remove":{
      if(!t.audioName)return;
      if(!confirm("등록한 음원을 제거하시겠습니까?"))return;
      const oldName=t.audioName,oldDuration=t.duration;
      t.audioName="";t.duration=0;
      if(!save()){t.audioName=oldName;t.duration=oldDuration;return;}
      try {await removeAudio(t.id);} catch(error) {t.audioName=oldName;t.duration=oldDuration;save();throw error;}
      render();return;
    }
    case "txt-lyrics":download(trackName+" 가사.txt",t.lyrics);return;
    case "txt-suno":validateOrThrow(t);download(trackName+" Suno.txt",sunoText(t));return;
    case "txt-album":download(basename+" 전체.txt",albumText(a));return;
    case "xlsx":download(basename+" 제작 관리표.xlsx",xlsx(summaryRows(a)));return;
    case "pdf":{
      message("PDF 만드는 중…");
      const summary=[a.folder,a.theme,a.audience,a.order,a.notes,"곡목 및 제작 상태",...a.tracks.map((x,n)=>display(n)+" · "+x.title+" / "+statuses[x.status]+" / "+x.bpm+" BPM / "+durationText(x.duration))].filter(Boolean).join("\n");
      download(basename+".pdf",await albumPdf(a.title,summary,a.tracks.map((x,n)=>[display(n)+" · "+x.title,trackText(x)])));
      message("PDF 다운로드 시작");return;
    }
    case "print":printReport(a);return;
    case "json":download(basename+".json",backup([a]),"application/json");return;
    case "all-json":download("6070 전체 프로젝트.json",backup(state.albums),"application/json");return;
    case "zip":message("앨범 ZIP 만드는 중…");download(basename+".zip",await albumZip(a));message("앨범 ZIP 다운로드 시작");return;
    case "import":$("import").click();return;
    default:return;
  }
  save();render();
}
document.addEventListener("click",event=>{
  const target=event.target.closest("button");
  if(!target)return;
  if(target.dataset.select){const t=album().tracks.find(x=>x.id===target.dataset.select);if(t)choose(t);}
  if(target.dataset.tab!==undefined)navigate(Number(target.dataset.tab));
  if(target.dataset.act)act(target.dataset.act).catch(report);
});
$("projects").onchange=e=>{commitEdit();state.albumId=e.target.value;state.trackId=album().tracks[0].id;save();navigate(0);};
$("new").onclick=()=>modal("새 앨범 프로젝트",'<div class="stack"><label>앨범 이름<input id="new-title" maxlength="200" autofocus></label><label>곡 수<input id="new-count" type="number" min="1" max="200" value="8"></label>'+actions(btn("앨범 만들기","create",true))+'</div>');
$("favorites").onclick=()=>{favoriteOnly=!favoriteOnly;shell();};
$("save").onclick=()=>{commitEdit();save("프로젝트 저장됨");};
$("zoom").onclick=()=>{state.preferences.zoom=(state.preferences.zoom+1)%3;stylePreferences();save();};
$("theme").onclick=()=>{state.preferences.light=!state.preferences.light;stylePreferences();save();};
$("import").onchange=e=>{const file=e.target.files[0];e.target.value="";if(file)restoreFile(file).catch(report);};
window.addEventListener("pagehide",()=>commitEdit());
stylePreferences();render();
