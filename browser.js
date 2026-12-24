/* Browser edition adapter. Study records stay in this browser. */
(()=>{
const STORE='plum-public-v1';let db;try{db=JSON.parse(localStorage.getItem(STORE))||{books:null,study:null}}catch{db={books:null,study:null}}
const voices=()=>JSON.stringify((window.speechSynthesis?.getVoices?.()||[]).map((v,i)=>({id:v.name,name:v.name,lang:v.lang,gender:'unknown'})))
let mic=null,token='';
const reply=async(op,value='')=>{
if(op==='read')return db.books||'';if(op==='save'){db.books=value;localStorage.setItem(STORE,JSON.stringify(db));return 'saved'}
if(op==='readStudy')return db.study||'';if(op==='saveStudy'){db.study=value;localStorage.setItem(STORE,JSON.stringify(db));return 'saved'}
if(op==='courseRead')return '[]';if(op==='model')return 'Saved in this browser';if(op==='voices')return voices();
if(op==='speak'){const u=new SpeechSynthesisUtterance(value.text||'');u.rate=+(value.rate||1);const v=speechSynthesis.getVoices().find(x=>x.name===value.voice);if(v)u.voice=v;u.onend=()=>window.folioFinished?.(value.ticket);speechSynthesis.speak(u);return 'started'}
if(op==='stopSpeech'||op==='stopLecture'){speechSynthesis.cancel();return ''}
if(op==='pauseSpeech'){speechSynthesis.pause();return ''}if(op==='resumeSpeech'){speechSynthesis.resume();return ''}
if(op==='export'||op==='copyMarkdown'){if(op==='copyMarkdown'){await navigator.clipboard?.writeText(String(value));return 'copied'}let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([String(value)],{type:'text/markdown'}));a.download='Plum study notes.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return 'saved'}
if(op==='focus'||op==='sidebar'||op==='lockBrowsers'||op==='hub')return '';
if(op==='mic'){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)throw Error('Speech recognition is not available in this browser.');mic=new SR();mic.continuous=true;mic.interimResults=true;token=String(value);mic.onresult=e=>{let s='';for(let i=e.resultIndex;i<e.results.length;i++)s+=e.results[i][0].transcript;window.folioTranscript?.(s,false,token)};mic.onend=()=>window.folioTranscript?.('',true,token);mic.start();return 'listening'}
if(op==='micStop'){mic?.stop();mic=null;return ''}
if(op==='exportPlum'){const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([value],{type:'application/json'}));link.download='Plum private backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);return 'saved'}
if(op==='ask')throw Error('Use local note search')
if(op==='paste')return navigator.clipboard.readText()
if(op==='pick'){
 const f=await new Promise(resolve=>{const input=document.createElement('input');input.type='file';input.accept='.txt,.md,.vtt,.srt,.csv';input.onchange=()=>resolve(input.files[0]);input.oncancel=()=>resolve(null);input.click()})
 if(!f)return ''
 if(f.size>2000000)throw Error('Choose a smaller text file.')
 return JSON.stringify({text:await f.text(),title:f.name})
}
if(op==='download')throw Error('Download the file first and use Choose files.')
return ''
}
window.plumBridge=({op,value,...args})=>reply(op,op==='speak'?args:value)
})();
