const newId=()=>crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16)).join("-");
const clamp=(n,min,max,fallback)=>Number.isFinite(Number(n))?Math.max(min,Math.min(max,Math.round(Number(n)))):fallback;
const str=(v,limit=60000)=>typeof v==="string"?v.slice(0,limit):"";
const choice=(key,index,language="ko")=>catalog.find(c=>c.key===key)?.[language][index]??"";
const display=c=>String(c+1).padStart(2,"0");
const own=(array,i)=>array[((i%array.length)+array.length)%array.length];
const lengthOf=s=>Array.from(s).length;
const clean=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
const keysForPlan=["topic","story","lyricStyle","hook","firstLine","key","chords","intro","introChords","introBars","melody","groove","bass","guitar","drums","phrasing","instrumentOrder","arrangement","structure","structureEn","englishNotes","exclude","mixNotes","notes","youtube"];
const outputs=["lyrics","styles","excludeStyles","composition","youtube"];
function standardSettings(source={}) {
  const s=structuredClone(defaults);
  for(const {key,ko,multi} of catalog) {
    if(multi&&Array.isArray(source[key])) s[key]=[...new Set(source[key].filter(i=>Number.isInteger(i)&&i>=0&&i<ko.length))];
    if(!multi) s[key]=clamp(source[key]??s[key],0,ko.length-1,s[key]);
  }
  for(const k of ["weirdness","styleInfluence","audioInfluence"]) s[k]=clamp(source[k]??s[k],0,100,s[k]);
  if(Array.isArray(source.volumes)) s.volumes=s.volumes.map((v,i)=>clamp(source.volumes[i]??v,0,100,v));
  s.balance=typeof source.balance==="boolean"?source.balance:s.balance;
  return s;
}
const genreRhythm=[4,0,7,3,4,2,9,3,3,2,11,6,8,5];
const genreLead=[1,0,4,7,8,3,4,7,5,3,0,5,1,3];
function design(i,a,settings,used=[],variation=0) {
  const s=standardSettings(settings), strength=a.strength, j=i+variation;
  const homeRhythm=genreRhythm[s.genre], homeLead=genreLead[s.genre];
  const selector=(base,index,total)=>strength===0?base:strength===1?(base+index%4)%total:strength===3?(base+index*5)%total:(base+index)%total;
  s.rhythm=a.keepBeat?4:selector(homeRhythm,j,choiceOptions("rhythm"));
  s.lead=selector(homeLead,j,choiceOptions("lead"));
  s.emotion=(settings.emotion+j)%choiceOptions("emotion");
  s.expression=(settings.expression+j)%choiceOptions("expression");
  const pickSeed=own(themes,i);
  const base=i<themes.length?pickSeed:pickSeed+" · "+(Math.floor(i/themes.length)+1);
  let title=base, number=2;
  const existing=new Set(used.map(x=>clean(x.title)));
  while(existing.has(clean(title))) title=base+" ("+number+++ ")";
  const key=own(keys,j), minor=key.endsWith("m");
  const progression=chords.filter(x=>minor?x.startsWith("i–"):x.startsWith("I–"));
  const paired=Math.floor(j/2);
  return {id:newId(),title,settings:s,bpm:strength===0?clamp(rhythms[homeRhythm]+(j%5-2)*2,40,240,96):own(rhythms,j)+Math.floor(j/12)%7,key,chords:own(progression,paired),
    intro:choice("lead",s.lead,"en")+" "+own(intros,j),introChords:own(progression,paired+1),introBars:[2,4,6,8][j%4],
    melody:own(melodies,j),groove:choice("rhythm",s.rhythm,"en"),bass:own(["root-fifth","walking","pedal tones","syncopated roots","descending fills"],j),guitar:own(["soft downstrokes","fingerpicking","offbeat chops","muted strums","sparse chords"],j+1),drums:own(["brushes","cross-stick","light shuffle","kick and rim","soft tom accents"],j),
    phrasing:own(["breath before the hook","short pickups","relaxed behind the beat","sustained line endings","delayed vibrato"],j),
    instrumentOrder:own(["lead then bass and drums","bass then lead and brushes","solo lead then strings","voice then lead and bass"],j),
    structure,structureEn:"intro > verse 1 > chorus > instrumental break > verse 2 > chorus",
    topic:pickSeed,story:own(["한 장면에서 기억을 떠올리고 현재의 결심으로 마무리","물건 하나를 발견하고 그 주인에게 말을 건네듯 전개","기다림의 장면으로 시작해 일상의 작은 위로로 마무리","두 장소를 대비하고 마지막에 한 가지 약속을 남김","현재에서 시작해 과거를 지나 다시 현재로 돌아오는 구성"],j),lyricStyle:"쉬운 한국어, 자연스러운 구어체",hook:"",firstLine:"",arrangement:"",englishNotes:"",exclude:"",mixNotes:"",notes:"",
    target:210,status:0,rating:0,favorite:false,history:[],lyrics:"",styles:"",excludeStyles:"",composition:"",youtube:"",audioName:"",duration:0};
}
const choiceOptions=key=>catalog.find(c=>c.key===key).ko.length;
function newAlbum(title,settings,count=8) {
  const a={id:newId(),title,folder:"",theme:"추억과 인생 이야기",audience:"6070 세대",order:"",notes:"",diversity:"",strength:2,keepBeat:false,settings:standardSettings(settings),tracks:[]};
  for(let i=0;i<count;i++) a.tracks.push(design(i,a,a.settings,a.tracks));
  return a;
}
function safeTrack(value,a,i) {
  if(!value||typeof value!=="object"||Array.isArray(value)) throw Error("곡 데이터 형식이 올바르지 않습니다.");
  const t=design(i,a,a.settings);
  for(const key of new Set(["title",...keysForPlan,...outputs])) if(typeof value[key]==="string") t[key]=str(value[key]);
  t.title=t.title.trim()||"곡 "+display(i);
  t.settings=standardSettings(value.settings??a.settings);
  t.bpm=clamp(value.bpm??t.bpm,40,240,t.bpm); t.target=clamp(value.target??210,1,3600,210);
  t.introBars=clamp(value.introBars??t.introBars,0,64,t.introBars);
  t.status=clamp(value.status,0,3,0); t.rating=clamp(value.rating,0,5,0); t.favorite=value.favorite===true;
  t.duration=typeof value.duration==="number"&&Number.isFinite(value.duration)&&value.duration>0?value.duration:0;
  t.audioName=str(value.audioName,250);
  if(Array.isArray(value.history)) t.history=value.history.slice(-12).filter(x=>x&&typeof x==="object").map(x=>({at:str(x.at,80),track:snapshot(safeTrack({...x.track,history:[]},a,i))}));
  return t;
}
function safeAlbum(raw) {
  if(!raw||typeof raw.title!=="string"||!Array.isArray(raw.tracks)||raw.tracks.length<1||raw.tracks.length>200) throw Error("앨범 데이터와 곡 수(1~200)를 확인하세요.");
  const a=newAlbum(raw.title.trim().slice(0,200)||"복원한 앨범",raw.settings??defaults,0);
  for(const k of ["folder","theme","audience","order","notes","diversity"]) a[k]=str(raw[k],12000);
  a.strength=clamp(raw.strength??2,0,4,2); a.keepBeat=raw.keepBeat===true;
  a.tracks=raw.tracks.map((t,i)=>safeTrack(t,a,i));
  return a;
}
function snapshot(t) {
  const {history,id,audioName,duration,...rest}=t;
  return structuredClone(rest);
}
function settingsText(t) {
  const s=t.settings;
  return catalog.map(({key,label,multi,ko})=>label+" — "+(multi?s[key].map(i=>ko[i]).join(", "):ko[s[key]])).concat([
    "음량 지시 — "+volumes.map((v,i)=>v+" "+s.volumes[i]+"%").join(", ")+(s.balance?" / 자동 균형":""),
    "추가 믹싱 지시 — "+t.mixNotes,"직접 지정 제외 — "+t.exclude
  ]).join("\n");
}
function planText(t) {
  return [
    ["소재",t.topic],["전개",t.story],["문체",t.lyricStyle],["첫 소절",t.firstLine],["후렴 핵심",t.hook],
    ["BPM",t.bpm],["조성",t.key],["코드",t.chords],["전주",t.intro+" / "+t.introChords+" / "+t.introBars+"마디"],["핵심 멜로디",t.melody],
    ["리듬",t.groove],["베이스",t.bass],["기타",t.guitar],["드럼",t.drums],["프레이징",t.phrasing],["악기 등장",t.instrumentOrder],
    ["편곡",t.arrangement],["구성",t.structure],["목표 길이",t.target+"초"],["영문 추가 지시",t.englishNotes],["메모",t.notes]
  ].map(([k,v])=>k+" — "+v).join("\n");
}
function validateStyles(text) {
  if(!text.trim()) return "Styles를 입력하세요.";
  if(lengthOf(text)>950) return "Styles가 950자를 초과했습니다.";
  return /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(text)||!/[a-z]/i.test(text)?"Styles에 영어로 입력하세요.":"";
}
function makeStyles(t) {
  const s=t.settings, en=k=>choice(k,s[k],"en"), list=k=>s[k].map(i=>choice(k,i,"en")).join(", ");
  const phrase = [en("genre")+ " with "+en("emotion")+"; "+t.bpm+" BPM, "+t.key+", "+t.chords,
    s.voice===6?"Instrumental, no vocals":en("tone")+" Korean "+en("voice")+", "+en("expression")+", "+list("recording"),
    t.introBars+"-bar "+t.intro+", intro chords "+t.introChords, "Melody: "+t.melody, "Groove: "+t.groove,
    en("lead")+" lead"+(s.backing.length?", backing: "+list("backing"):""),
    t.structureEn, "Target "+t.target+" seconds; no extra chorus repeats",
    [en("quality"),en("mix"),en("space")].join(", "),
    t.englishNotes, "Arrangement: "+t.instrumentOrder+"; "+t.bass+" bass, "+t.guitar+" guitar, "+t.drums+" drums; "+t.phrasing,
    "Relative balance "+(s.balance?"(automatic) ":"")+s.volumes.join("/")+" (vocals/lead/drums/bass/guitar/piano/strings/other)"];
  let text="";
  for(const part of phrase.map(x=>x.trim()).filter(Boolean)) {
    if(/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(part)) continue;
    const next=(text?text+". ":"")+part.replace(/\.$/,"");
    if(lengthOf(next)+1<=950) text=next;
  }
  return text?text+".":"";
}
const makeExclusions=t=>[...t.settings.exclusions.map(i=>choice("exclusions",i,"en")),t.exclude.trim()].filter(Boolean).join(", ");
function aiBrief(a,t,all,recommend=false) {
  const other=all.filter(x=>x.id!==t.id).slice(0,75).map(x=>[x.title,x.topic,x.hook||lyricLine(x,true),x.firstLine||lyricLine(x),x.key+" "+x.chords,x.intro,x.groove].join(" / "));
  return [
    "당신은 한국어 작사가 겸 작곡·편곡 기획자입니다. 기존 노래를 복제하지 말고 독창적인 결과를 만드세요.",
    recommend?"이 곡의 기획을 발전시킬 추천안을 먼저 composition에 설명하세요.":"곡의 결과물을 만들어 주세요.",
    "아래 구성을 따르고 한국어 가사는 섹션 태그를 붙이세요. 연주곡은 lyrics를 빈 문자열로 두세요.",
    "styles는 영어로 950자 이하이며 제외 요소는 영어 excludeStyles에 따로 쓰세요. Youtube 제목·설명·태그는 youtube에 작성하세요.",
    "코드, 멜로디의 음정/리듬 모티프, 보컬 음역, 편곡 및 믹싱 지시는 composition에 상세히 쓰세요. 목표 시간과 불필요한 후렴 반복 방지를 고려하세요.",
    "설명이나 마크다운 없이 다음 키만 갖는 JSON 객체로 답하세요: title, lyrics, styles, excludeStyles, composition, youtube. 모든 값은 문자열입니다.",
    "앨범: "+a.title+" / "+a.theme+" / "+a.audience+" / "+a.order+" / "+a.notes,
    "차별화: "+["약하게","보통","강하게","매우 강하게","직접 설정"][a.strength]+" / "+a.diversity+(a.keepBeat?" / 정통 트로트 2박 유지":""),
    Object.entries(diversityRules).map(([k,v])=>k+": "+v).join("\n"),
    "곡: "+t.title,planText(t),settingsText(t),"Suno 기준 초안: "+makeStyles(t),
    "중복을 피할 곡 목록(최대 75곡):",...other
  ].join("\n\n");
}
function lyricLine(t,chorus=false) {
  const lines=t.lyrics.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(!chorus) return lines.find(x=>!/^\[|^#/.test(x))??"";
  const i=lines.findIndex(x=>/^\[?(후렴|chorus)/i.test(x));
  return i<0?"":(lines[i+1]??"");
}
const grams=s=>{
  const chars=Array.from(clean(s));
  return new Set(chars.length<2?chars:chars.slice(0,8000).slice(0,-1).map((c,i)=>c+chars[i+1]));
};
function similarity(a,b) {
  const x=grams(a),y=grams(b);
  if(!x.size||!y.size)return 0;
  const overlap=[...x].filter(v=>y.has(v)).length;
  return overlap/(x.size+y.size-overlap);
}
function comparisons(t,others,strength) {
  const cutoff=[.89,.78,.66,.55,.66][strength];
  return others.filter(x=>x.id!==t.id).flatMap(x=>{
    const hit=[];
    for(const [label,left,right] of [["제목",t.title,x.title],["소재",t.topic,x.topic],["첫 소절",t.firstLine||lyricLine(t),x.firstLine||lyricLine(x)],["후렴",t.hook||lyricLine(t,true),x.hook||lyricLine(x,true)],["전주",t.intro,x.intro],["코드",t.chords,x.chords],["리듬",t.groove,x.groove],["멜로디",t.melody,x.melody]]) if(clean(left)&&clean(left)===clean(right)) hit.push(label);
    for(const [label,k] of [["가사","lyrics"],["Styles","styles"]]) {
      const sim=similarity(t[k],x[k]);
      if(sim>=cutoff)hit.push(label+" "+Math.round(sim*100)+"%");
    }
    return hit.length?[{title:x.title,hit}]:[];
  });
}
function parseAI(text) {
  const data=JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""));
  if(!data||typeof data!=="object"||Array.isArray(data)||!outputs.some(k=>typeof data[k]==="string")) throw Error("결과 JSON에 편집 가능한 출력 필드가 없습니다.");
  const patch={};
  for(const k of ["title",...outputs]) if(typeof data[k]==="string"&&(k!=="title"||data[k].trim())) patch[k]=str(data[k]);
  return patch;
}
function durationText(seconds) {
  if(!seconds)return "—";
  const total=Math.floor(seconds);
  return Math.floor(total/60)+":"+String(total%60).padStart(2,"0");
}