const catalog = [
["genre","장르","정통 트로트|발라드 트로트|세미 트로트|댄스 트로트|국악 트로트|포크 트로트|재즈 트로트|록 트로트|복고 가요|포크|발라드|블루스|샹송|라틴","traditional trot|ballad trot|semi-trot|dance trot|gugak trot|folk trot|jazz trot|rock trot|retro Korean pop|folk|ballad|blues|chanson|Latin"],
["voice","보컬","여성 솔로|남성 솔로|혼성 듀엣|여성 듀엣|남성 듀엣|합창|연주곡","female solo|male solo|mixed duet|female duet|male duet|choir|instrumental"],
["tone","음색","따뜻하고 성숙한|맑고 투명한|허스키|부드러운 저음|풍성한 중음|시원한 고음|전통 창법","warm mature|clear airy|husky|soft low register|full midrange|bright upper register|traditional singing"],
["expression","창법","자연스러운 꺾기|절제된 비브라토|깊은 비브라토|담담한 프레이징|호소력 있는 프레이징|낭송형","natural pitch bends|subtle vibrato|deep vibrato|restrained phrasing|emotive phrasing|spoken cadence"],
["rhythm","리듬","서정적 2박자|셔플|6/8박자|고고|정통 쿵짝|룸바|블루스|세미 트로트|왈츠|스윙|탱고|발라드 4/4","lyrical two-beat|shuffle|6/8|go-go beat|classic trot oom-pah|rumba|blues pulse|semi-trot groove|waltz|swing|tango|ballad in 4/4"],
["lead","주도 악기","피아노|아코디언|바이올린|어쿠스틱 기타|색소폰|하모니카|첼로|일렉트릭 기타|가야금|대금|트럼펫|클라리넷","piano|accordion|violin|acoustic guitar|saxophone|harmonica|cello|electric guitar|gayageum|daegeum|trumpet|clarinet"],
["emotion","감정","그리움|따뜻함|위로|애절함|희망|기쁨|담담함|설렘","longing|warmth|comfort|heartache|hope|joy|restraint|anticipation"],
["quality","녹음 품질 지향","48kHz 스튜디오|44.1kHz CD|96kHz 고해상도|60~70년대 아날로그|80~90년대 복고풍|현대 디지털|라이브 공연장|장르 자동","48 kHz studio target|44.1 kHz CD target|96 kHz high-resolution target|60s–70s analog character|80s–90s retro character|modern digital studio|live venue|genre-appropriate recording"],
["mix","믹싱 스타일","따뜻한 아날로그|맑고 깨끗한 디지털|부드럽고 감미로운|풍성하고 웅장한|차분하고 서정적인|중저음이 풍부한|고음이 선명한|장르 자동","warm analog mix|clean digital mix|soft mellow mix|rich expansive mix|calm lyrical mix|full low mids|clear highs|genre-appropriate mix"],
["space","공간감","건조하고 선명한 스튜디오|은은한 리버브|따뜻한 공간감|넓은 스테레오|콘서트홀|카페 라이브|모노 복고풍|과도한 에코 방지|장르 자동","dry clear studio|subtle reverb|warm ambience|wide stereo|concert hall|intimate cafe|retro mono|minimal echo|genre-appropriate space"],
["backing","반주 악기","피아노|기타|스트링|베이스|드럼|아코디언|색소폰|하모니카|브라스|국악기|타악기","piano|guitar|strings|bass|drums|accordion|saxophone|harmonica|brass|Korean instruments|percussion",true],
["recording","보컬 녹음","선명한 목소리|정확한 한국어 발음|가사 전달력|반주보다 앞에 배치|자연스러운 호흡|잡음 최소화|과도한 오토튠 방지|과도한 음성 효과 방지|자연스러운 사람 목소리","clear voice|clear Korean diction|intelligible lyrics|upfront vocal|natural breath|low noise|minimal pitch correction|minimal vocal effects|natural human voice",true],
["exclusions","제외 요소","과도한 전자음|EDM|트랩 비트|강한 신시사이저|과도한 드럼 연주|불필요한 코러스 보컬|관객 소리|배경 잡음|과도한 압축|왜곡 및 클리핑","excessive electronic sounds|EDM|trap beats|heavy synths|busy drums|unneeded backing vocals|audience noise|background noise|heavy compression|distortion and clipping",true],
["mastering","마스터링·검수 목표","앨범 전체 음량 균일화|곡별 음량 차이 최소화|유튜브 감상용|이어폰 감상용|스피커 감상용|보컬과 악기 선명도 검사|완성 음원 음질 분석|실제 재생 시간 확인|앨범 음질 비교","consistent album loudness|minimal track loudness variation|YouTube playback|headphone playback|speaker playback|check clarity|review audio quality|check duration|compare album audio quality",true]
].map(([key,label,ko,en,multi])=>({key,label,ko:ko.split("|"),en:en.split("|"),multi}));
const range = n => Array.from({length:n},(_,i)=>i);
const defaults = {genre:1,voice:0,tone:0,expression:0,rhythm:0,lead:0,emotion:0,quality:0,mix:0,space:1,backing:[2,3,4],recording:range(9),exclusions:range(10),mastering:[0,1,2,5,7],volumes:[85,74,28,48,55,54,40,45],balance:true,weirdness:20,styleInfluence:80,audioInfluence:50};
const structure = "전주 → 1절 → 후렴 → 간주 → 2절 → 후렴";
const volumes = ["보컬","주도 악기","드럼","베이스","기타","피아노","스트링","기타 악기"];
const statuses = ["기획","작사·작곡 중","검토 중","완료"];
const themes = ["오래된 편지","해 질 녘 정류장","골목 끝 불빛","어머니의 찻잔","돌아오는 기차","강가의 약속","비 오는 장날","봄이 오는 길","낡은 사진첩","저녁 바다","새벽 우체국","첫눈 내리던 날","한낮의 다리","시골집 대문","달빛 아래 자전거","여름 이불","동네 이발소","가을 운동장","느티나무 그늘","마지막 버스"];
const rhythms = [96,108,88,112,92,104,84,116,98,102,90,106];
const keys = ["Am","G","Dm","C","Em","F","Bm","D","Gm","A","Cm","E","F#m","Bb","Eb","Ab","B","Db","Fm","G#m","C#m","Bbm","Ebm","F#"];
const chords = ["i–VI–III–VII","I–vi–IV–V","i–iv–V–i","I–IV–ii–V","i–VII–VI–V","I–V–vi–IV","i–III–iv–V","I–iii–IV–V","i–iv–VI–V","I–IV–I–V"];
const intros = ["arpeggio","solo pickup","sustained opening","syncopated riff","call and response","unaccompanied phrase","pedal tone","rising ostinato"];
const melodies = ["rising third then stepwise descent","falling fifth with a rising chorus","narrow verse with a sixth leap at the hook","repeated notes opening into a long arch","short ascending phrases and a sustained answer","descending verse and an octave response","alternating short notes and held tones"];
const diversityRules = {
"전주":"첫 멜로디, 전주 코드, 주도 악기, 리듬, 길이, 악기 투입 순서, 이전 곡과 유사성 방지",
"멜로디":"첫 소절·후렴 윤곽, 상행·하행, 음표 길이, 음역과 음정, 독립 모티프",
"코드·조성":"코드 진행, 장·단조, 키, 정통 트로트·발라드·복고풍 코드, 국악 음계, 장르에 맞는 화성",
"리듬":"리듬 패턴, BPM, 베이스, 기타 스트로크, 드럼, 보컬 박자, 트로트 2박 유지 가능",
"가사":"제목, 첫 소절, 후렴 핵심 문장, 소재, 어휘 반복, 감정과 이야기 전개, 이전 앨범 비교",
"보컬":"꺾기, 비브라토, 감정 강도, 호흡·프레이징, 음색 유지, 고음·저음 배치"
};