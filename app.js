'use strict'
const $=s=>document.querySelector(s)
const page=$('#page')
const native=(op,value='')=>window.plumBridge({op,value})
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icons={
"lecture-progress":"M3 19h18M5 15l5-5 4 3 6-8M15 5h5v5",
campus:'M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v9',
scenario:'M4 3h16v18H4z M4 9h16M12 9v12M7 13h2m6 0h2M7 17h2m6 0h2',
questions:'M3 3h18v14H11l-6 4v-4H3z M9 8a3 3 0 1 1 4 3l-1 1m0 2v.2',
Voice:'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
definitions:'M6 3h12v18l-6-4-6 4z',
hub:'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14',
report:'M3 20h18M6 16v-5m6 5V4m6 12V8',
heat:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
goals:'M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4m0 4 9-9m-5 0h5v5',
journal:'M4 3h16v18H4z M8 3v18 M11 8h6 M11 12h5',
home:'M3 4h4v16H3z M10 4h3v16h-3z M16 5l3-1 3 15-3 1z',
star:'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z',
trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
YouTube:'M3 5h18v14H3z M10 9l5 3-5 3z',
Text:'M4 4h16M4 9h12M4 14h16M4 19h9',
Files:'M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8M8 16h6',
Screenshot:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M6 16l4-5 3 3 2-2 3 4M16 8h1',
Sample:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'
}
const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[k]||icons.Sample}"/></svg>`
for(const b of document.querySelectorAll('aside [data-go]:not(.primary)'))b.insertAdjacentHTML('afterbegin',icon(b.dataset.go))
let books=[],current,model,toastTimer,job=null,mode='Text',tab='Notes',cardIndex=0,reverse=false,route='home'
function notify(text){
 clearTimeout(toastTimer)
 $('#toast').textContent=text
 toastTimer=setTimeout(()=>$('#toast').textContent='',5500)
}
function save(b=current){
 if(b?.fa!=null)return persistStudy()
 return native('save',JSON.stringify(books)).catch(()=>notify('Could not save the library. Export your notes before closing.'))
}
const active=()=>books.filter(b=>!b.deleted)
const when=b=>new Date(b.date).toLocaleDateString('en-GB',{day:'numeric',month:'short'})
function sidebar(){
 accountLabel()
 $('#recent').innerHTML=active().slice(0,12).map(b=>`<button data-id="${b.id}" class="${current===b?'active':''}">${esc(b.title||'Untitled notebook')}</button>`).join('')
 document.querySelectorAll('[data-go]').forEach(b=>b.classList.toggle('active',b.dataset.go===route))
}
function show(html){
 leaveSpace()
 if(route!=='hub'&&$('#hubnav'))native('hub','hide')
 stopMic()
 page.innerHTML=html
 syncStudio()
 $('main').scrollTop=0
 sidebar()
}
function action(name,label,style='border'){return `<button class="${style}" data-action="${name}">${label}</button>`}
const types=['Text','YouTube','Files','Screenshot','Voice']
const labels=['Paste text','YouTube link','PDF or file','Screenshot','Voice']
const art=`<svg viewBox="0 0 420 218" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
<defs><linearGradient id="mist"><stop stop-color="#f5e6c8"/><stop offset="1" stop-color="#f5e6c8" stop-opacity="0"/></linearGradient></defs>
<circle cx="307" cy="80" r="53" fill="#caa46b"/><circle cx="307" cy="80" r="61" stroke="#cfb48b" fill="none"/>
<path fill="#d3b891" d="M0 162L128 109 159 116 207 85 238 105 260 100 310 130 420 82V218H0Z"/>
<path fill="#a27869" d="M0 184L107 154 159 153 205 128 245 119 294 138 349 107 420 96V218H0Z"/>
<path fill="#69414b" d="M0 207Q142 142 210 155T420 119V218H0Z"/>
<path fill="#1c473d" d="M88 218Q198 168 253 177T420 145V218Z"/>
${Array.from({length:17},(_,i)=>`<path d="M110 ${194+i*4}Q200 ${149+i*4} 273 ${166+i*4}T440 ${118+i*5}" fill="none" stroke="#f6dfaa" opacity=".32"/>`).join('')}
<path d="M209 53q6-2 10 3 4-7 12-6M189 66q5-1 8 3 3-6 10-5" fill="none" stroke="#315347" stroke-width="1.6"/>
<rect width="190" height="218" fill="url(#mist)"/></svg>`
function library(where='home'){
 current=null;route=where
 show(`<div class="row top"><small>Personal library</small><input class="find" id="search" placeholder="Search your library   ⌘ K"></div>
 ${where==='home'?`<div class="banner"><small>Study space</small><h1>Welcome, ${esc(study.profile?.name||'student')}.</h1><p>${esc(study.profile?.motto||"Create notes, flashcards and quizzes. Your work stays in this browser. Export important notes before clearing site data.")}</p>${action('new','＋ &nbsp; New notebook','primary')}</div>
 <div class="tiles">${types.map((t,i)=>action(t,icon(t)+labels[i],'')).join('')}</div>`:''}
 <div class="row"><h2>${where==='home'?'Notebooks':where==='star'?'Starred':'Trash'}</h2><span class="muted" id="total"></span>${where==='trash'?'<button id="emptyBin" class="danger">Empty Trash</button>':''}</div><div id="list"></div>${where==='home'?offlineShelf():''}`)
 $('#search').oninput=renderList
 if($('#emptyBin')){
  $('#emptyBin').disabled=!books.some(b=>b.deleted)
  $('#emptyBin').onclick=emptyPlumTrash
 }
 renderList()
}
function renderList(){
 const query=$('#search').value.toLowerCase()
 const matches=books.filter(b=>(route==='trash'?b.deleted:!b.deleted&&(route!=='star'||b.star))&&[b.title,b.source,b.pad,...b.lessons.map(l=>l.title)].join(' ').toLowerCase().includes(query))
 $('#total').textContent=matches.length+' saved'
 $('#list').innerHTML=matches.map(notebookTile).join('')||'<p class="muted">No matching notebooks.</p>'
}
function make(type='Text'){
 current=null;route='new';mode=type
 show(`<div class="top">${action('home','‹ &nbsp; Library','')}</div><h1>New notebook</h1>
 <div class="tabs">${types.map((t,i)=>action('mode'+i,labels[i],t===mode?'selected':'')).join('')}</div>
 <div id="import"></div><div class="row" style="margin:15px 0"><div><b>Study language</b><div class="muted">Browser study guides use your source text. Automatic translation requires the Mac app.</div></div><select id="language" aria-label="Study language"><option value="english">English</option><option value="original">Source language</option></select></div><label for="title">Notebook title</label><input id="title" placeholder="Use the first topic automatically">
 <div class="row"><label for="source">Source text</label><span id="words" class="muted"></span></div>
 <textarea id="source" placeholder="Paste your notes or a lecture transcript here."></textarea>
 <div class="row"><span class="muted">Long sources are studied in sections. You can pause and resume.</span>${action('create','Create study guide','primary')}</div><div id="work" role="status"></div>`)
 $('#language').value=study.language
 $('#language').onchange=e=>{study.language=e.target.value;persistStudy()}
 $('#source').oninput=countWords
 choose(mode)
}
function choose(type){
 mode=type
 document.querySelectorAll('.tabs button').forEach((b,i)=>b.classList.toggle('selected',types[i]===mode))
 for(const el of [$('#language').parentElement,$('label[for=title]'),$('#title'),$('#source').previousElementSibling,$('#source'),$('#source').nextElementSibling])el.hidden=false
 if(mode==='Voice')return voiceInput()
 $('#import').innerHTML=mode==='YouTube'?`<div class="row"><input id="link" placeholder="Paste a YouTube lecture URL">${action('fetch','Open video','primary')}</div><p class="muted">Open the video, then paste its transcript below.</p>`:mode==='Files'?`<div class="group">${action('pick','Choose files')}<span class="muted">Text, Markdown or subtitles. Copy text from PDFs.</span></div>`:mode==='Screenshot'?`<div class="group">${action('paste','Paste text','primary')}${''}<span class="muted">Paste text copied using Live Text or Google Lens</span></div>`:action('paste','Paste from clipboard')
}
function countWords(){
 const value=$('#source').value
 $('#words').textContent=(value.match(/\S+/g)||[]).length+' words'
}
function clipID(link){
 try{
 const u=new URL(/^https?:/.test(link)?link:'https://'+link)
 if(!/^(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)$/.test(u.hostname))return ''
 const id=u.hostname.endsWith('youtu.be')?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1]
 return /^[\w-]{11}$/.test(id)?id:''
 }catch{return ''}
}
async function ingest(op){
 const box=$('#source'),status=$('#work')
 if(!box||box.disabled)return
 const id=op==='download'?$('#fileLink')?.value.trim():clipID($('#link')?.value.trim()||box.value.trim())
 if(op==='download'&&!/^https:\/\//i.test(id))return notify('Use a direct HTTPS file link.')
 if(op==='fetch'&&!id)return notify('Enter a valid YouTube video link.')
 if(op==='fetch'){window.open('https://www.youtube.com/watch?v='+id,'_blank','noopener,noreferrer');box.focus();return}
 box.disabled=true
 status.textContent=op==='fetch'?'Looking for captions…':'Reading source…'
 try{
 const response=await native(op==='fetch'?'youtube':op,id)
 if(!box.isConnected)return
 if(!response&&op==='pick')return
 const result=op==='paste'?{text:response}:JSON.parse(response||'{}')
 if(!result.text?.trim())throw Error('empty')
 if(result.title&&!$('#title').value)$('#title').value=result.title
 box.value=[clipID(box.value.trim())?'':box.value.trim(),result.text.trim()].filter(Boolean).join('\n\n')
 countWords()
 }catch(e){notify(op==='download'?e.message||'Unable to import this file.':op==='fetch'?'Captions unavailable. Paste the transcript in Source text.':'No readable text found. Try a clearer image or unlocked PDF.')}
 finally{box.disabled=false;status.textContent=''}
}
function chunks(source){
 const parts=[]
 let text=source.trim()
 while(text.length>2900){
 let end=Math.max(text.lastIndexOf('\n',2850),text.lastIndexOf('. ',2850))+1
 if(end<1500)end=text.lastIndexOf(' ',2850)
 if(end<1500)end=2850
 parts.push(text.slice(0,end).trim())
 text=text.slice(end).trim()
 }
 if(text)parts.push(text)
 return parts
}
function extractive(text,index){
 const sentences=text.split(/(?<=[.!?。])\s+|\n+/).map(s=>s.trim()).filter(Boolean)
 const points=sentences.length>1?sentences.slice(1):[text]
 const pool=[...new Set(text.match(/[\p{L}\p{N}]{4,}/gu)||[])]
 const cards=[],quiz=[]
 for(const s of sentences){
 const word=pool.filter(w=>s.includes(w)).sort((a,b)=>b.length-a.length)[0]
 if(!word)continue
 const front=s.replaceAll(word,'_____')
 cards.push({front,back:word})
 const distractors=pool.filter(w=>w.toLowerCase()!==word.toLowerCase()).slice(0,2)
 quiz.push({question:front,answer:word,distractors,reason:s})
 if(cards.length===4)break
 }
 return {title:'Source review · '+(index+1),overview:sentences[0],points,example:'',cards,quiz,extract:true}
}
async function build(b){
 if(job)return notify('A notebook is already being prepared.')
 const parts=chunks(b.source)
 const run={book:b};job=run;tab='Notes';openBook(b)
 while(job===run&&b.next<parts.length){
 const i=b.next,part=parts[i]
 let lesson
 if(b.language!=='original')lesson=extractive(part,i)
 else{
 try{lesson=checkLesson(JSON.parse(await native('lesson',part)))}
 catch{lesson=extractive(part,i)}
 }
 if(job!==run)return
 b.lessons.push(lesson)
 if(i===0&&(!b.title||(b.language==='english'&&needsEnglish(b.title))))b.title=lesson.extract&&!lesson.translated?part.slice(0,54):lesson.title
 b.next++
 if(b.next===parts.length)delete b.next
 await save(b)
 if(current===b&&tab==='Notes')renderBody()
 if(!$('#body')&&$('#list'))renderList()
 sidebar()
 if(b.next===undefined)break
 }
 if(job!==run)return
 job=null
 if(current===b&&tab==='Notes')openBook(b)
 else if(current===b&&tab==='Notepad')notify('Study guide ready')
 else if(current===b)renderBody()
 else notify('Study guide ready · '+b.title)
}
async function create(){
 if($('#source').disabled)return
 if(clipID($('#source').value.trim())||(!$('#source').value.trim()&&$('#link')?.value)) {
 mode='YouTube';await ingest('fetch')
 }
 if(!$('#source'))return
 const source=$('#source').value.trim()
 if(clipID(source)||source.length<15)return notify('Add a passage or import a captioned lecture first.')
 if(job)return notify('Finish or pause your current study guide first.')
 const b={id:crypto.randomUUID(),language:study.language,title:$('#title').value.trim(),source,kind:mode,date:Date.now(),pad:'',lessons:[],next:0}
 books.unshift(b);save();build(b)
}
const tabs=['Notes','Flashcards','Quiz','Ask tutor','Bookmarks','Notepad','Source']
function openBook(b){
 if(b?.fa!=null)return openOffline(b)
 if(b!==current){tab='Notes';cardIndex=0;reverse=false}
 else if(tab!=='Ask tutor'){selected=[];chosen=''}
 if(tab==='Ask tutor')tool='ask';else if(tool==='ask')tool=''
 current=b;route='book'
 show(`<div class="row top">${action('home','‹ &nbsp; Library','')}<div class="group">
 ${b.deleted?action('restore','Restore','primary'):action('favorite',b.star?'★ Starred':'☆ Star')+action('rename','Rename')+action('export','Export')+(job?.book===b?'':action('remove','Trash','danger'))}
 </div></div><div id="rename"></div><br><small>${b.kind} &nbsp; / &nbsp; ${when(b)}</small>
 <h1>${esc(b.title||'Preparing notes…')}</h1>
 <div class="tabs">${tabs.map(name=>action(name,name,name===tab?'selected':'')).join('')}</div>
 <div id="studio"></div><div id="body"></div>`)
 renderBody()
}
function shuffle(values){
 const result=[...values]
 for(let i=result.length-1;i>0;i--){
 const j=Math.floor(Math.random()*(i+1))
 ;[result[i],result[j]]=[result[j],result[i]]
 }
 return result
}
function renderBody(){
 const b=current,body=$('#body')
 const lessons=b.lessons
 const cards=lessons.flatMap(l=>l.cards)
 const questions=lessons.flatMap(l=>l.quiz)
 if(b.fa!=null&&tab==='Notes')return openOffline(b)
 if(tab==='Ask tutor'){body.innerHTML='';return}
 if(tab==='Bookmarks'){body.innerHTML=bookmarkView();if(studyBookmarkTab==='notes')bindDefinitions();return}
 if(tab==='Notes'){
 const busy=job?.book===b
 const count=chunks(b.source).length
 const progress=b.next===undefined?'':`<div class="notice"><div class="row"><span>${busy?'Preparing section '+(b.next+1):'Paused after '+b.next} of ${count}</span>${action(busy?'pause':'resume',busy?'Pause':'Resume')}</div><progress max="${count}" value="${b.next}"></progress></div>`
 body.innerHTML=repairBar(b)+(job?.fixing&&busy?"":progress)+`<p class="muted">${sections(lessons.length)} &nbsp; · &nbsp; ${cards.length} flashcards &nbsp; · &nbsp; ${questions.length} questions ${b.kind==='Sample'?'':' &nbsp; · &nbsp; Check generated details against Source'}</p>`+lessons.map((l,i)=>`<article class="paper"><small>${l.translated?'Translated excerpts':l.extract?'Source excerpts · Model unavailable for this section':'Section '+(i+1)}</small><h2>${esc(l.title)}</h2><p>${esc(l.overview)}</p><ul>${l.points.map(p=>'<li>'+esc(p)+'</li>').join('')}</ul>${l.example?'<div class="example"><small>In practice</small><span>'+esc(l.example)+'</span></div>':''}${b.deleted?'':ratingRow(b,i)}<div style="margin-top:15px">${b.kind==='Sample'||b.deleted?'':'<button class="muted border" data-rewrite="'+i+'">Rewrite in English</button>'}</div></article>`).join('')
 indexText()
 if(b.title)$('h1').textContent=b.title
 }else if(tab==='Source'){
 body.innerHTML='<div class="paper source">'+esc(b.source)+'</div>'
 indexText()
 }else if(tab==='Notepad'){
 body.innerHTML=`<div class="paper"><div class="row"><h3>My notes</h3><span id="saved" class="muted">Saves in this browser</span></div><br><textarea class="pad" placeholder="Write what clicked, a question, or a worked example…"></textarea></div>`
 $('.pad').value=b.pad
 $('.pad').oninput=async e=>{
 b.pad=e.target.value
 const status=$('#saved')
 status.textContent='Saving…'
 try{if(b.fa!=null){if(!await persistStudy())throw Error()}else await native('save',JSON.stringify(books));status.textContent='Saved'}catch{status.textContent='Save failed · Export a copy'}
 }
 }else if(tab==='Flashcards'){
 if(!cards.length){body.textContent='Cards appear as sections finish.';return}
 cardIndex=cardIndex%cards.length
 const item=cards[cardIndex]
 body.innerHTML=`<div class="row"><small>Card ${cardIndex+1} of ${cards.length}</small>${bookmarkButton("cards",cardIndex)}</div>
 <button class="paper flip ${reverse?'answer':''}" data-action="flip"><small>${reverse?'Answer':'Recall'}</small><h2>${esc(reverse?item.back:item.front)}</h2><span>Click to turn over ↻</span></button>
 <div class="row">${action('previous','← Previous')}${action('next','Next card →','primary')}</div>`
 }else{
 if(!questions.length){body.textContent='Questions appear as sections finish.';return}
 b.answers=b.answers||{}
 const done=questions.filter((q,i)=>b.answers[i]!==undefined).length
 const correct=questions.filter((q,i)=>b.answers[i]===q.answer).length
 body.innerHTML=`<div class="row"><h3>${correct} correct · ${done} of ${questions.length} answered</h3>${action('retry','Try again')}</div><progress max="${questions.length}" value="${done}"></progress>`+questions.map((q,i)=>{
 const selected=b.answers[i]
 q.options=q.options||shuffle([...new Set([q.answer,...q.distractors])])
 return `<div class="paper"><div class="row"><small>Question ${i+1}</small>${bookmarkButton("quiz",i)}</div><p>${esc(q.question)}</p>${q.options.map((opt,j)=>`<button data-q="${i}" data-opt="${j}" class="option ${selected===undefined?'':opt===q.answer?'yes':opt===selected?'no':''}" ${selected===undefined?'':'disabled'}>${String.fromCharCode(65+j)} &nbsp; ${esc(opt)}</button>`).join('')}${selected===undefined?'':'<div class="example"><small>'+(selected===q.answer?'Correct':'Review · '+esc(q.answer))+'</small>'+esc(q.reason)+'</div>'}</div>`
 }).join('')
 }
}
function exportBook(b){
 const sections=b.lessons.map(l=>['## '+l.title,l.overview,l.points.map(s=>'- '+s).join('\n'),l.example,'### Flashcards',...l.cards.map(c=>c.front+' — '+c.back),'### Quiz',...l.quiz.map(q=>q.question+'\n\n'+q.answer+' · '+q.reason)].join('\n\n'))
 return native('export',['# '+b.title,...sections,'## Highlights',...(b.marks||[]).map(m=>'- '+m.quote),'## Tutor',...(b.chat||[]).map(t=>t.question+'\n\n'+t.answer),'## My notes',b.pad,'## Source',b.source].join('\n\n'))
}
document.addEventListener('click',async event=>{
 const button=event.target.closest('button')
 if(!button)return
 const {id,action:key,go,q,opt}=button.dataset
 if(go&&Object.hasOwn(views,go))return views[go]()
 if(go==='campus')return campus()
 if(go==='scenario')return scenarioPage()
 if(go==='questions')return wall()
 if(go==='lecture-progress')return planProgressPage()
 if(go==='my-notebook')return showNotebook(notebookPageId)
 if(go==='definitions')return definitionPage()
 if(button.dataset.course)return studyHub(button.dataset.course)
 if(go==='hub')return studyHub()
 if(go==='journal')return journal(dayKey())
 if(button.dataset.rewrite!==undefined)return repair(current,Number(button.dataset.rewrite))
 if(key==='exportDay')return exportDay()
 if(key==='fix')return repair(current)
 if(key==='undoEnglish')return undoEnglish(current)
 if(key==='cancelFix'){job=null;openBook(current);return}

 if(id)return openBook(books.find(b=>b.id===id))
 if(go)return go==='new'?make():library(go)
 if(q!==undefined){
 const item=current.lessons.flatMap(l=>l.quiz)[q]
 current.answers[q]=item.options[opt];logError(item,current.answers[q],current.title)
 ;(current.attempts??=[]).push({day:dayKey(),correct:item.options[opt]===item.answer});save();renderBody();return
 }
 if(!key)return
 if(key==='home')return library()
 if(key==='new')return make()
 if(types.includes(key))return make(key)
 if(key.startsWith('mode'))return choose(types[+key.slice(4)])
 if(['fetch','pick','paste','download'].includes(key))return ingest(key)
 if(key==='create')return create()
 if(tabs.includes(key)){if(current?.fa!=null&&key!=='Ask tutor'){selected=[];chosen=''};if(key==='Ask tutor')return enterClass();tool='';tab=key;openBook(current);return}
 const b=current
 if(key==='pause'){job=null;openBook(b);return}
 if(key==='resume')return build(b)
 if(key==='rename'){
 $('#rename').innerHTML='<div class="row"><input id="newname">'+action('apply','Save','primary')+'</div>'
 $('#newname').value=b.title;$('#newname').select();return
 }
 if(key==='apply'){b.title=$('#newname').value.trim()||b.title;save();openBook(b);return}
 if(key==='favorite'){b.star=!b.star;save();openBook(b);return}
 if(key==='remove'||key==='restore'){b.deleted=key==='remove';save();library();return}
 if(key==='export'){try{if(await exportBook(b))notify('Notes exported')}catch{notify('Could not save this file.')}return}
 if(key==='flip')reverse=!reverse
 if(key==='previous'||key==='next'){
 const n=b.lessons.flatMap(l=>l.cards).length
 cardIndex=(cardIndex+(key==='next'?1:-1)+n)%n;reverse=false
 }
 if(key==='retry'){b.answers={};save()}
 renderBody()
})
document.addEventListener('keydown',e=>{
 if(e.metaKey&&e.key==='k'){e.preventDefault();palette();return}
 if(e.target.matches('input,textarea'))return
 if(current&&tab==='Flashcards'){
 const key={' ':'flip',ArrowLeft:'previous',ArrowRight:'next'}[e.key]
 if(key){e.preventDefault();document.querySelector('[data-action="'+key+'"]')?.click()}
 }
})
document.addEventListener('paste',event=>{
 if(!$('#source'))return
 if(Array.from(event.clipboardData.items).some(i=>i.type.startsWith('image/'))){
 event.preventDefault();choose('Screenshot');ingest('paste')
 }
})
async function start(){
 try{
 await initStudy();setupDesk()
 courseData=JSON.parse(await native('courseRead').catch(()=>'')||'[]')
 setLock()
 getVoices()
 model=await native('model')
 $('#device').textContent=model
 const data=await native('read')
 books=data?JSON.parse(data):[]
 library()
 }catch(err){page.textContent='Unable to read the library. '+err.message}
}
start()
function studyHub(){window.open('https://www.accaglobal.com/uk/en/student/your-study-options/studyhub.html','_blank','noopener,noreferrer')}
function refreshSlip(){
 const button=$('#resumeSlip')
 if(!button)return
 button.onclick=()=>showSlip()
 button.querySelector('small')?.remove()
 if(study.place?.text||study.place?.nextStep){
  const line=document.createElement('small')
  line.textContent=study.place.text||study.place.nextStep
  button.append(line)
 }
}
function plumSheet(content){
 const box=document.createElement('dialog')
 box.className='plumSheet'
 box.setAttribute('aria-labelledby','sheetHeading')
 box.innerHTML=content+'<div class="sheetError" role="alert"></div>'
 box.onclose=()=>box.remove()
 box.onclick=e=>{e.stopPropagation();if(e.target.closest('[data-dismiss]'))box.close()}
 box.onkeydown=e=>e.stopPropagation()
 box.onpaste=e=>e.stopPropagation()
 document.body.append(box);box.showModal()
 return box
}
function resolvePlace(p){
 if(!p)return null
 if(p.fa!=null)return courseData[p.fa]?faBook(p.fa):null
 return active().find(b=>b.id===p.id)
}
function showSlip(mode='manual'){
 if($('dialog.plumSheet[open]'))return
 const returning=mode==='resume'
 const old=study.place, saved=resolvePlace(old)
 const here=['book','offline'].includes(route)&&current&&!current.deleted?current:null
 const where=here?{id:here.id,fa:here.fa,offset:tab==='Notes'?$('main').scrollTop:0}:null
 const box=plumSheet(`
 <button data-dismiss class="sheetClose" aria-label="Close">×</button>
 <small>STUDY TIMER &nbsp; / &nbsp; ${old?esc(new Date(old.time).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})):'A NOTE FOR LATER'}</small>
 <h2 id="sheetHeading">${returning?"Welcome back":mode==="stop"?"Before you go":"Pick up here"}</h2>
 ${saved?'<button id="jumpSlip">↗ &nbsp; '+esc(saved.title||'Open notebook')+'</button>':''}
 <label class="slipLabel" for="slipText">Where I left off</label>
 <textarea ${returning?'':'autofocus'} maxlength="1200" id="slipText"  aria-label="Where I left off" placeholder="Lecture 8, 23:40 — the second example…"></textarea>
 <label class="slipLabel" for="slipNext">What to do next</label>
 <textarea id="slipNext" maxlength="1200" placeholder="Try it without notes, then take the quiz…"></textarea>
 ${here?'<label class="linkHere"><input type="checkbox" id="slipLink"> Link to '+esc(here.title||'this notebook')+'</label>':''}
 <div class="sheetActions">${old?'<button id="clearSlip">Clear</button>':''}<button data-dismiss>${returning?"Continue":mode==="stop"?"Skip":"Cancel"}</button><button class="sheetSave" id="saveSlip">Save note</button></div>`)
 const text=box.querySelector('textarea'),link=box.querySelector('#slipLink')
 const nextStep=box.querySelector('#slipNext')
 nextStep.value=old?.nextStep||''
 text.value=old?.text||''
 if(link)link.checked=!old||!saved||saved.id===here.id
 if(saved)box.querySelector('#jumpSlip').onclick=()=>{
  box.close();tab='Notes';openBook(saved)
  requestAnimationFrame(()=>{$('main').scrollTop=old.offset||0})
 }
 async function commit(clear){
  if(!clear&&!text.value.trim()&&!nextStep.value.trim()){text.focus();box.querySelector('.sheetError').textContent='Write a note or choose Clear.';return}
  const location=link?.checked?where:saved&&(!link||saved.id!==here.id)?old:{}
  if(clear)delete study.place
  else study.place={...location,text:text.value.trim(),nextStep:nextStep.value.trim(),time:Date.now()}
  if(await persistStudy()){refreshSlip();box.close();notify(clear?'Note cleared':'Saved for your next session')}
  else{study.place=old;box.querySelector('.sheetError').textContent='Could not save. Please try again.'}
 }
 box.querySelector('#saveSlip').onclick=()=>commit(false)
 if(old)box.querySelector('#clearSlip').onclick=()=>commit(true)
}
function emptyPlumTrash(){
 const removed=books.filter(b=>b.deleted)
 if(!removed.length)return
 const box=plumSheet(`<small>PERSONAL LIBRARY</small><h2 id="sheetHeading">Empty Trash?</h2>
 <p>Permanently delete all ${removed.length} trashed notebook${removed.length===1?'':'s'}, including any hidden by search? You can’t undo this in the library. Existing backups stay intact.</p>
 <div class="sheetActions"><button data-dismiss autofocus>Cancel</button><button id="purgeBin">Delete permanently</button></div>`)
 box.querySelector('#purgeBin').onclick=async e=>{
  const button=e.currentTarget;button.disabled=true
  box.oncancel=event=>event.preventDefault()
  box.querySelector('[data-dismiss]').disabled=true
  const kept=books.filter(b=>!removed.includes(b))
  try{await native('save',JSON.stringify(kept))}
  catch{
   box.oncancel=null;box.querySelector('[data-dismiss]').disabled=false;button.disabled=false
   box.querySelector('.sheetError').textContent='Unable to empty Trash. Try again.';return
  }
  books=kept;box.close();library('trash');notify('Trash emptied')
 }
}
const sections=n=>n+" section"+(n===1?"":"s")
