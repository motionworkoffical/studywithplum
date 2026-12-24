'use strict'
const colors={Honey:'#ffe493',Mint:'#bce7ca',Rose:'#ffc7ce',Sky:'#bfe0ff',Lilac:'#dacafa',Red:'#ff8589',Lemon:'#fff59e',Gold:'#ffd071',Peach:'#ffcb9f',Apricot:'#ffb178',Coral:'#ff9f91',Blush:'#f7a9cf',Orchid:'#e2aaf4',Lavender:'#eee5ff',Periwinkle:'#aab9fc',Aqua:'#9de6e6',Lime:'#d3ed9d',Sage:'#a9ceab'}
const sendAudio=(op,params={})=>window.plumBridge({op,...params})
let studioBook=null,tool='',selected=[],chosen='',voiceList=[],playing=null,serial=0
let asking=null,mic=false,baseQuestion='',micPending=false
const btn=(id,title,cls='border')=>`<button data-tool="${id}" class="${cls}">${title}</button>`
const clean=s=>String(s||'').replace(/\s+/g,' ').trim()
const noteText=l=>[l.title,l.overview,...l.points,l.example].filter(Boolean).join('\n')
const nodes=()=>[...document.querySelectorAll('#body [data-read],.faHeading [data-read]')]
const nodeFor=id=>nodes().find(el=>el.dataset.read===id)
const sectionFor=el=>Number(el.dataset.read.split('-')[0])
const swatch=c=>`<button class="dot" data-color="${c}" aria-label="Highlight ${c}" title="${c}" style="background:${colors[c]}"></button>`
async function getVoices(){
 try{
 const available=JSON.parse(await native('voices'))
 const names=new Set()
 voiceList=available.filter(v=>{
 const key=v.id
 if(names.has(key))return false
 names.add(key);return true
 })
 if(!voiceList.some(v=>v.id===study.voice))study.voice=voiceList[0]?.id||''
 if(tool==='listen'||tool==='voices')drawPanel()
 }catch{notify('Using the default browser voice.')}
}
function syncStudio(){
 if(studioBook!==current){
 stopReader()
 stopMic()
 studioBook=current
 tool='';selected=[];chosen=''
 }
 if(!$('#studio'))return
 $('#studio').classList.toggle('classroom',tab==='Ask tutor')
 $('#studio').innerHTML=`<div class="bar"><small>Study tools</small>
 ${expandedPalette(swatch)}
 <button data-tool="erase" title="Erase a selected highlight">Erase</button>
 <span class="divider"></span>
 ${btn('saved','Saved','')}${btn('voices','Voices','')}${btn('listen','▶ Listen','')}${btn('ask','Ask tutor','primary')}${btn('more','Aa','')}
 </div><div id="now"></div><div class="panel"></div>`
 $('#studio .bar').addEventListener('mousedown',e=>e.preventDefault())
 drawPanel();drawPlayer()
}
function indexText(){
 if(!current||!$('#studio'))return
 const source=$('#body .source')
 if(source)source.dataset.read='source'
 document.querySelectorAll('#body article').forEach((article,i)=>{
 article.dataset.section=i
 article.querySelectorAll('h2,p,li,.example span').forEach((el,j)=>el.dataset.read=i+'-'+j)
 article.lastElementChild.insertAdjacentHTML('afterbegin',btn('read-'+i,'▶ Read section')+btn('pin-'+i,(current.pins||[]).includes(i)?'★ Bookmarked':'☆ Bookmark','border pin'))
 })
 document.documentElement.style.setProperty('--reading',(study.fontSize||16)+'px')
 paint()
}
// Emphasise only a short subject or explicit label. Leave manual highlights alone.
function leadPoint(el,text){
 const match=text.match(/^([^:：\n]{2,40})(?=[:：]\s)/u) ||
 text.match(/^(.{2,38}?)(?=\s+(?:is|are|was|were|can|may|must|should|has|have|includes?|means?|refers?|represents?|uses?|ensures?|helps?|allows?|supports?|provides?|requires?|involves?|increases?|decreases?|records?|owes?|pays?|reduces?|results?|depends?|assesses?|assess|evaluates?|evaluate|compares?|compare|differs?|defines?|changes?|occurs?|creates?|shows?|explains?|emphasizes?|determines?|forms?|gives?|consists?|remains?|becomes?|arises?)\b)/i)
 if(!match)return
 const lead=match[1].trimEnd()
 if(!lead||lead.split(/\s+/).length>5||/[.,;!?]/.test(lead)||/^(?:it|they|this|there|these|we|you|he|she|that|the lesson|the passage|the example|example|note|for example|a|an|the)$/i.test(lead))return
 const strong=document.createElement('strong')
 strong.textContent=lead
 el.replaceChildren(strong,text.slice(lead.length))
}
function paint(){
 const marks=current.marks||[]
 for(const el of nodes()){
 const text=el.textContent
 const hits=marks.filter(m=>m.key===el.dataset.read&&text.slice(m.start,m.end)===m.quote).sort((a,b)=>a.start-b.start)
 if(!hits.length){
 if(el.querySelector('mark'))el.textContent=text
 if(el.tagName==='LI'&&!el.querySelector('strong'))leadPoint(el,text)
 continue
 }
 const fragments=[]
 let last=0
 for(const m of hits){
 if(m.start<last)continue
 const mark=document.createElement('mark')
 mark.style.backgroundColor=colors[m.color]
 mark.dataset.mark=m.id;mark.textContent=m.quote;mark.title='Click to review this highlight'
 fragments.push(text.slice(last,m.start),mark)
 last=m.end
 }
 el.replaceChildren(...fragments,text.slice(last))
 }
}
function remember(){
 const selection=window.getSelection()
 if(!current||!selection.rangeCount||selection.isCollapsed)return
 const range=selection.getRangeAt(0)
 if(!$('#body')?.contains(range.commonAncestorContainer)&&!$('.faHeading h1')?.contains(range.commonAncestorContainer))return
 const ranges=[]
 for(const el of nodes()){
 if(!range.intersectsNode(el))continue
 function offset(node,index,otherwise){
 if(!el.contains(node))return otherwise
 const before=document.createRange()
 before.selectNodeContents(el);before.setEnd(node,index)
 return before.toString().length
 }
 const text=el.textContent
 const start=offset(range.startContainer,range.startOffset,0),end=offset(range.endContainer,range.endOffset,text.length)
 const quote=text.slice(start,end)
 if(quote.trim())ranges.push({key:el.dataset.read,start,end,quote})
 }
 selected=ranges;chosen=ranges.map(m=>m.quote).join(' ')
 if(tool==='ask'||tool==='listen')updateQuote()
}
document.addEventListener('selectionchange',remember)
document.addEventListener('mousedown',e=>{
 if(e.target.closest('#body,.faHeading')&&!e.target.closest('mark'))clearSelection()
})
function clearSelection(){
 selected=[];chosen=''
 window.getSelection()?.removeAllRanges()
 updateQuote()
}
function applyColor(color){
 remember()
 if(!selected.length)return notify('Select words in Notes or Source, then choose a colour.')
 let marks=current.marks||[]
 for(const item of selected){
 const el=nodeFor(item.key)
 if(!el||el.textContent.slice(item.start,item.end)!==item.quote)continue
 const next=[]
 for(const m of marks){
 if(m.key!==item.key||item.start>=m.end||item.end<=m.start){next.push(m);continue}
 const split=(start,end)=>({...m,id:crypto.randomUUID(),start,end,quote:el.textContent.slice(start,end)})
 if(m.start<item.start)next.push(split(m.start,item.start))
 if(m.end>item.end)next.push(split(item.end,m.end))
 }
 if(color)next.push({...item,color,id:crypto.randomUUID()})
 marks=next
 }
 current.marks=marks
 clearSelection();paint();save()
 if(tool==='saved')drawPanel()
 notify(color?'Highlight saved':'Highlight erased')
}
function jump(key){
 stopMic()
 tool='';clearSelection()
 const desired=key==='source'?'Source':'Notes'
 if(tab!==desired){tab=desired;openBook(current)}
 drawPanel()
 const el=nodeFor(key)
 if(!el)return
 el.scrollIntoView({block:'center',behavior:'smooth'})
 el.classList.add('locate')
 setTimeout(()=>el.classList.remove('locate'),1700)
}
function savedPanel(){
 const marks=current.marks||[],pins=current.pins||[]
 return `<div class="row"><b>${marks.length} highlights · ${pins.length} bookmarks</b>${btn('copyMarks','Add to notepad','mini')}</div>
 ${pins.map(p=>btn('goto-'+p,'★ '+esc(current.lessons[p]?.title),'mini')).join('')}
 ${marks.length?marks.map(m=>`<div class="line"><div class="row"><small>${m.key==='source'?'Source':current.fa!=null?'FA1':'Section '+(parseInt(m.key)+1)} · ${m.color}</small>
 <div>${btn('find:'+m.id,'Show','mini')}${btn('remove:'+m.id,'Remove','mini')}</div></div>
 <span style="background:${colors[m.color]}">${esc(m.quote)}</span></div>`).join(''):'<p class="empty">Select text in your notes or source, then click a colour. Bookmark sections to find them here.</p>'}`
}
function drawPanel(){
 const panel=$('#studio .panel')
 if(!panel)return
 document.querySelectorAll('#studio .bar [data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===tool))
 let html=''
 if(tool==='voices')html=gallery()
 if(tool==='saved')html=savedPanel()
 if(tool==='more')html=`<div class="row"><div class="group">${btn('smaller','A−')}<span>${study.fontSize||16}px</span>${btn('larger','A+')}</div><select id="jumpSection" aria-label="Jump to section"><option value="">Jump to section</option>${(current.fa!=null?courseData:current.lessons).map((l,i)=>`<option value="${i}">${i+1}. ${esc(l.title)}</option>`).join('')}</select></div>`
 if(tool==='listen')html=`<div class="row"><div class="group"><select aria-label="Voice" id="voice">${voiceList.map(v=>`<option value="${esc(v.id)}" ${study.voice===v.id?'selected':''}>${esc(voiceLabel(v))}</option>`).join('')}</select>
 <select aria-label="Speed" id="rate">${[0.75,0.9,1,1.15,1.3,1.5].map(r=>`<option value="${r}" ${Number(study.rate||1)===r?'selected':''}>${r}×</option>`).join('')}</select></div>${btn('all','Read notes','primary')}</div>
 <div id="quote"></div><div class="group" style="margin-top:12px">${btn('selection','Read selection')}${btn('marked','Read highlights')}${btn('podcast','Podcast recap')}</div>
 <p class="hint">Recap explains your selection or the nearest section using a short spoken example.</p>`
 if(tool==='ask')html=`<div class="row"><b>Classroom</b><label><input type="checkbox" id="aloud" ${study.aloud===false?'':'checked'}> Speak answers</label></div>
 <div id="quote"></div><div class="scrollBox" id="dialogue" tabindex="0" aria-label="Classroom board"></div>
 <textarea rows="2" id="question" placeholder="Ask a question about your notes…">${esc(current.draftQuestion)}</textarea>
 <div class="row"><div class="group">${btn('talk','Talk to tutor','primary')}${btn('cancelMic','Cancel','mini')}${btn('dictate','Dictate','mini')}${btn('simplify','Explain simply','mini')}${btn('example','Give an example','mini')}</div>
 ${btn('send','Ask ↵','border')}</div><p class="hint" role="status" id="micHint"></p>`
 panel.innerHTML=html
 panel.scrollTop=0;micUI()
 updateQuote();drawDialogue()
 if($('#jumpSection'))$('#jumpSection').onchange=e=>{if(e.target.value)current.fa!=null?readOffline(+e.target.value):jump(e.target.value+'-0')}
 for(const key of ['voice','rate','aloud']){
 const control=$('#'+key)
 if(control)control.onchange=()=>{
 study[key]=key==='aloud'?control.checked:control.value
 persistStudy()
 if(playing&&key!=='aloud')speakPart()
 }
 }
 if($('#question')){
 $('#question').oninput=e=>{if(mic||micPending)stopMic();current.draftQuestion=e.target.value}
 $('#question').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();askTutor()}}
 }
}
function updateQuote(){
 if(!$('#quote'))return
 $('#quote').innerHTML=chosen?`<div class="row"><div class="pill">${esc(chosen.slice(0,140))}</div>${btn('clear','Clear','mini')}</div>`:''
}
function drawDialogue(write=false){
 if(!$('#dialogue'))return
 const chat=current.chat||[]
 boardChat(chat,write)
}
function drawPlayer(){
 if(!$('#now'))return
 $('#now').innerHTML=playing?`<div class="playing"><span>${esc(playing.label)} · ${playing.index+1} / ${playing.items.length}</span>${btn('prevAudio','‹','')}${btn('pauseAudio',playing.paused?'Resume':'Pause','')}${btn('nextAudio','›','')}${btn('stopAudio','Stop','')}</div>`:''
}
function stopReader(){
 if(playing)native('stopSpeech').catch(()=>{})
 playing=null
 $('.readingNow')?.classList.remove('readingNow')
 drawPlayer()
}
function startReader(items,label){
 items=items.filter(i=>clean(i.text))
 if(!items.length)return notify('No text to read yet.')
 stopReader();stopMic()
 playing={items,label,index:0}
 speakPart()
}
async function speakPart(){
 if(!playing)return
 if(playing.index>=playing.items.length)return stopReader()
 const item=playing.items[playing.index]
 const ticket=String(++serial)
 playing.ticket=ticket;playing.paused=false
 drawPlayer()
 $('.readingNow')?.classList.remove('readingNow')
 const el=nodeFor(item.key)
 if(el){
 el.classList.add('readingNow')
 if(el.getBoundingClientRect().top<$('#studio').getBoundingClientRect().bottom||el.getBoundingClientRect().bottom>innerHeight)el.scrollIntoView({block:'center',behavior:'smooth'})
 }
 const text=clean(item.text).replace(/\bDr\b/g,'Debit').replace(/\bCr\b/g,'Credit').replace(/×/g,' times ').replace(/÷/g,' divided by ').replace(/−/g,' minus ')
 try{await sendAudio('speak',{ticket,text,rate:String(study.rate||1),voice:item.voice||study.voice||''})}
 catch{stopReader();notify('Unable to start the browser voice.')}
}
window.folioFinished=ticket=>{
 if(playing?.ticket===ticket){playing.index++;speakPart()}
}
function readNotes(section){
 const items=[]
 current.lessons.forEach((l,i)=>{
 if(section!==undefined&&i!==section)return
 ;[l.title,l.overview,...l.points,l.example].forEach((text,j)=>items.push({text,key:i+'-'+j}))
 })
 tool='';if(tab==='Ask tutor'){tab='Notes';openBook(current)}else drawPanel()
 if(current.fa!=null&&current.readItems)return startReader(current.readItems,current.lessons[0].title)
 startReader(items,section===undefined?'Reading notes':'Section '+(section+1))
}
function nearest(){
 const top=$('#studio')?.getBoundingClientRect().bottom||0
 const el=[...document.querySelectorAll('#body article')].find(el=>el.getBoundingClientRect().bottom>top+35)
 return Number(el?.dataset.section||0)
}
function contextFor(b,question,recap){
 const last=b.chat?.at(-1)
 const terms=s=>new Set(s.toLowerCase().match(/[\p{L}\d]{3,}/gu)?.filter(t=>!['what','who','the','explain','how','and','for','does','why','can','you','with','please','this','that','example','from','are'].includes(t))||[])
 const words=terms(question)
 const focus=selected.length&&selected[0].key!=='source'?Number(selected[0].key.split('-')[0]):(tab==='Ask tutor'?classSection:nearest())
 const ranked=b.lessons.map((l,i)=>{
 const body=terms(noteText(l)),heading=terms(l.title)
 let score=i===focus?1:0
 for(const word of words)score+=heading.has(word)?5:body.has(word)?2:0
 if((chosen||recap)&&i===focus)score+=100
 if(words.size<2&&last?.refs.includes(i)&&!chosen&&!recap)score+=4
 return {i,score}
 }).sort((a,b)=>b.score-a.score)
 const refs=ranked.slice(0,recap?1:2).map(r=>r.i)
 function passage(l){
 const full=noteText(l)
 if(b.fa==null||full.length<=1700)return full.slice(0,1700)
 const lines=full.split('\n')
 const scores=lines.map((text,j)=>({j,score:[...terms(text)].filter(t=>words.has(t)).length}))
 const best=scores.sort((a,b)=>b.score-a.score)[0]
 const excerpt=best.score?lines.slice(Math.max(0,best.j-1)).join('\n'):full
 return l.title+'\n'+excerpt.slice(0,1350)+'\n'+full.slice(-260)
 }
 const notes=refs.map(i=>'Section '+(i+1)+'\n'+passage(b.lessons[i])).join('\n')
 const previous=last&&!recap?'Last exchange: '+last.question.slice(0,300)+' '+last.answer.slice(0,520):''
 return {refs,prompt:[notes,previous,chosen?'Focus on this passage: '+chosen.slice(0,1400):'','Student asks: '+question.slice(0,900)].join('\n\n')}
}
async function askTutor(question,recap=false,spoken=false){
 if(asking)return notify('Finishing the previous explanation…')
 const b=current
 question=clean(question||$('#question')?.value)
 if(!question)return notify('Type or dictate a question first.')
 stopMic();stopReader()
 const {refs,prompt}=contextFor(b,question,recap)
 if(tab!=='Ask tutor')enterClass()
 asking={book:b,question}
 tool='ask';b.draftQuestion='';drawPanel()
 try{
 let answer
 try{answer=await native('ask',prompt);if(!answer.trim())throw Error()}
 catch{
 const terms=new Set(question.toLowerCase().match(/[\p{L}\d]{3,}/gu)?.filter(w=>!['the','what','how','explain','does','and','why','this','can','are','you','please'].includes(w))||[])
 const hits=refs.flatMap(i=>noteText(b.lessons[i]).split(/\n+|(?<=[.!?])\s+/).map(line=>({i,line,score:[...terms].filter(w=>line.toLowerCase().includes(w)).length})))
 .filter(x=>x.line.length>20&&(x.score||recap||chosen)).sort((a,b)=>b.score-a.score).slice(0,3)
 if(!hits.length)return notify('Local search found no matching passage. Try a keyword from your notes.')
 answer='Local search · excerpts from your notes\n\n'+hits.map(h=>'Section '+(h.i+1)+' — '+h.line.slice(0,480)).join('\n\n')
 }
 if(!answer.trim())throw Error()
 b.chat??=[]
 b.chat.push({question,answer,refs})
 await save(b)
 if(current===b&&tool==='ask'&&(study.aloud!==false||recap||spoken))startReader([{text:answer}],'Tutor')
 else if(current!==b||tool!=='ask')notify('Your tutor response is in Ask tutor.')
 }catch{
 b.draftQuestion=question
 if(current===b&&$('#question'))$('#question').value=question
 notify('Try a keyword from your notes.')
 }finally{asking=null;if(current===b)drawDialogue(true)}
}
function addToPad(text){
 if(!text)return notify('Nothing to add yet.')
 current.pad=[current.pad,text].filter(Boolean).join('\n\n')
 if($('.pad'))$('.pad').value=current.pad
 if($('#marginNote'))$('#marginNote').value=current.pad
 save();notify('Added to Notepad')
}
document.addEventListener('click',async event=>{
 if(!current)return
 const target=event.target.closest('[data-tool],[data-color],[data-mark]')
 if(!target)return
 const {tool:key,color,mark}=target.dataset
 if(color)return applyColor(color)
 if(mark){
 stopMic()
 if(!window.getSelection().isCollapsed)return
 const m=current.marks.find(m=>m.id===mark)
 selected=[m];chosen=m.quote;tool='saved';drawPanel();return
 }
 if(key==='talk')return dictate(true)
 if(key==='cancelMic'){current.draftQuestion=$('#question').value=baseQuestion;return stopMic()}
 if(key==='refresh')return getVoices()
 if(key==='languages'){allLanguages=!allLanguages;return drawPanel()}
 if(key.startsWith('preview-')||key.startsWith('choose-')){
 const v=voiceList[Number(key.split('-')[1])]
 if(key.startsWith('preview-'))return startReader([{voice:v.id,text:'Imagine you own a small shop. When you pay rent, your bank balance falls. Let’s explore why.'}],'Preview · '+v.name)
 stopReader();study.voice=v.id;persistStudy()
 const pos=$('#studio .panel').scrollTop
 drawPanel();$('#studio .panel').scrollTop=pos
 return notify(v.name+' selected for notes and tutor replies.')
 }
 if(key==='ask')return enterClass()
 if(['voices','listen','saved','more'].includes(key)){
 if(playing?.items[0]?.voice)stopReader()
 if(key==='voices')allLanguages=!!study.voice&&!voiceList.find(v=>v.id===study.voice)?.lang.startsWith('en')
 if(tool==='ask')stopMic()
 tool=tool===key?'':key
 drawPanel()
 if(tool==='ask')$('#question').focus()
 return
 }
 if(key==='clear')return clearSelection()
 if(key==='erase')return applyColor()
 if(key.startsWith('pin-')){
 const i=+key.slice(4)
 const pins=new Set(current.pins||[])
 pins.has(i)?pins.delete(i):pins.add(i)
 current.pins=[...pins];target.textContent=pins.has(i)?'★ Bookmarked':'☆ Bookmark'
 save();if(tool==='saved')drawPanel();return
 }
 if(key.startsWith('goto-'))return jump(key.slice(5)+'-0')
 if(key.startsWith('find:')||key.startsWith('remove:')){
 const m=current.marks.find(m=>m.id===key.split(':')[1])
 if(key.startsWith('find:'))return jump(m.key)
 current.marks=current.marks.filter(item=>item!==m)
 clearSelection();paint();save();drawPanel();return
 }
 if(key==='copyMarks')return addToPad((current.marks||[]).map(m=>'• '+m.quote).join('\n'))
 if(key==='larger'||key==='smaller'){
 study.fontSize=Math.min(26,Math.max(13,(study.fontSize||16)+(key==='larger'?1:-1)))
 document.documentElement.style.setProperty('--reading',study.fontSize+'px')
 persistStudy();drawPanel();return
 }
 if(key==='all')return readNotes()
 if(key.startsWith('read-'))return readNotes(+key.slice(5))
 if(key==='marked')return startReader((current.marks||[]).map(m=>({text:m.quote,key:m.key})),'Highlights')
 if(key==='selection')return startReader([{text:chosen}],'Selection')
 if(key==='stopAudio')return stopReader()
 if(playing&&key==='pauseAudio'){
 const run=playing
 const response=await native(run.paused?'resumeSpeech':'pauseSpeech')
 if(run===playing&&response==='ok')run.paused=!run.paused
 drawPlayer();return
 }
 if(playing&&['prevAudio','nextAudio'].includes(key)){
 playing.index=Math.max(0,playing.index+(key==='prevAudio'?-1:1));return speakPart()
 }
 if(key==='podcast')return askTutor('Give me a short podcast recap of this passage. Open with a relatable situation, explain the main idea, and finish with a memory tip.',true)
 if(key==='send')return askTutor()
 if(key==='simplify')return askTutor(chosen?'Explain the selected passage in simple words.':'Explain this concept in simpler words.')
 if(key==='example')return askTutor('Walk me through a practical example step by step.')
 if(key==='dictate')return dictate()
 if(key.startsWith('replay-'))return startReader([{text:current.chat[+key.slice(7)].answer}],'Tutor')
 if(key.startsWith('note-')){
 const turn=current.chat[+key.slice(5)]
 return addToPad(turn.question+'\n'+turn.answer)
 }
})

let allLanguages=false, micToken=0, silenceTimer, talking=false, heard=''
function voiceLabel(v){
 let locale=v.lang
 try{locale=new Intl.DisplayNames(['en'],{type:'language'}).of(v.lang)}catch{}
 return v.name+' · '+locale+(v.quality==='Standard'?'':' · '+v.quality)
}
function gallery(){
 const pick=voiceList.find(v=>v.id===study.voice)
 return `<div class="row"><b>Device voices · ${esc(pick?.name||'Browser default')}</b><div class="group">${btn('languages',allLanguages?'English only':'All languages','mini')}${btn('refresh','Refresh','mini')}</div></div>
 <p class="hint">Preview at your reading speed. Your choice applies to notes and tutor replies. Questions and answers are in English.</p>
 <div class="voices">${voiceList.map((v,i)=>!allLanguages&&!v.lang.startsWith('en')?'':`<div class="voiceCard ${v===pick?'picked':''}"><strong>${esc(voiceLabel(v))}</strong><div class="group"><button data-tool="preview-${i}" aria-label="Preview ${esc(voiceLabel(v))}">▶ Preview</button><button class="border" data-tool="choose-${i}" aria-label="Use ${esc(voiceLabel(v))}">${v===pick?'✓ Selected':'Use voice'}</button></div></div>`).join('')||'No matching voices found. Try Refresh.'}</div>`
}
function micUI(){
 const button=$('[data-tool="talk"]')
 if(!button)return
 button.textContent=micPending?'Starting…':mic&&talking?'Answer now':'Talk to tutor'
 $('[data-tool="cancelMic"]').hidden=!(micPending||mic)
 $('[data-tool="dictate"]').textContent=mic&&!talking?'Finish dictation':'Dictate'
 $('#micHint').textContent=micPending?'Waiting for microphone access…':mic?(talking?'Listening… Pause for two seconds to send, or press Answer now.':'Listening… Finish dictation to review your question.'):'Talk to ask in English and hear a reply. Dictate lets you review before sending.'
}
function stopMic(){
 clearTimeout(silenceTimer)
 micToken++
 if(mic||micPending)native('micStop').catch(()=>{})
 mic=micPending=talking=false
 micUI()
}
function finishTurn(){
 const send=talking&&!!heard&&!!$('#question')?.value.trim()
 stopMic()
 if(send)return askTutor(undefined,false,true)
 if(!heard)notify('No speech recognised. Try again or type a question.')
}
window.folioTranscript=(text,end,token)=>{
 if(String(micToken)!==token||(!mic&&!micPending)||!$('#question'))return
 if(text&&clean(text)!==heard){
 heard=clean(text)
 current.draftQuestion=$('#question').value=clean(baseQuestion+' '+heard)
 clearTimeout(silenceTimer)
 if(talking&&heard)silenceTimer=setTimeout(finishTurn,2000)
 }
 if(end)finishTurn()
}
async function dictate(auto=false){
 if(asking)return notify('Wait for your tutor to finish answering.')
 if(micPending)return
 if(mic)return talking&&auto?finishTurn():stopMic()
 stopReader()
 const b=current,token=++micToken
 baseQuestion=$('#question').value
 heard='';talking=auto;micPending=true
 micUI()
 try{
 await native('mic',String(token))
 if(token!==micToken)return
 if(current!==b||tool!=='ask')return stopMic()
 micPending=false;mic=true;micUI()
 }catch(e){if(token===micToken){stopMic();notify(e.message||'Dictation unavailable. Type your question.')}}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMic()})
