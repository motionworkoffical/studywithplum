'use strict'
let classSection=0,quietID=0,writingTimer,coverTimer
function setupDesk(){
 setupPlumLens()
 const cover=$('#plumCover')
 function reveal(){
 clearTimeout(coverTimer)
 cover.hidden=true
 $('aside').inert=$('main').inert=false
 if(route==='hub')native('hub','show')
 }
 cover.onclick=reveal
 coverTimer=setTimeout(reveal,2100)
 $('.brand').onclick=()=>{
 clearTimeout(coverTimer)
 stopMic()
 if(route==='hub')native('hub','hide')
 cover.hidden=false
 $('aside').inert=$('main').inert=true
 cover.focus()
 }
 document.addEventListener('keydown',e=>{if(!cover.hidden){e.preventDefault();e.stopImmediatePropagation();reveal()}},true)
 for(const b of document.querySelectorAll('.rail>button[data-go]')){
 b.title=b.textContent.trim()
 b.setAttribute('aria-label',b.title)
 }
 function size(){
 document.body.classList.toggle('narrow',!!study.narrow&&!matchMedia('(max-width:900px)').matches)
 $('#fold').textContent=study.narrow?'Expand':'‹'
 $('#fold').setAttribute('aria-expanded',String(!study.narrow))
 $('#fold').title=study.narrow?'Expand sidebar':'Collapse sidebar'
 $('#fold').setAttribute('aria-label',$('#fold').title)
 native('sidebar',study.narrow?'small':'full')
 }
 $('#fold').onclick=()=>{study.narrow=!study.narrow;size();persistStudy()}
 size()
 if(study.state==='focus')quietMode()
}
async function quietMode(){if($('#quietStatus'))$('#quietStatus').textContent=''}
function courseShelf(){return ''}
function enterClass(){
 if(tab!=='Ask tutor'){remember();classSection=nearest();tab='Ask tutor';openBook(current)}
 else{tool='ask';drawPanel()}
 $('#question')?.focus({preventScroll:true})
 $('.tabs')?.scrollIntoView({block:'start'})
}
function boardChat(chat,animate){
 clearInterval(writingTimer)
 const panel=$('#dialogue'),last=chat.at(-1),pending=asking?.book===current
 if(!panel)return
 const turn=(t,i)=>`<div class="lessonTurn"><b>${esc(t.question)}</b><p>${esc(t.answer)}</p><div class="group">${t.refs.map(n=>btn('goto-'+n,'§ '+(n+1),'mini')).join('')}${btn('replay-'+i,'▶ Replay','mini')}${btn('note-'+i,'Save to pad','mini')}${bookmarkButton('tutor',i)}</div></div>`
 panel.innerHTML=(chat.length>1?`<details><summary>Earlier questions · ${chat.length-1}</summary>${chat.slice(0,-1).map(turn).join('')}</details>`:'')+
 (pending?`<div class="lessonTurn"><b>${esc(asking.question)}</b><p>Preparing your explanation…</p></div>`:last?turn(last,chat.length-1):'<div class="lessonTurn"><b>What would you like to understand?</b><p>Ask a question below or select a passage from your notes and return here.</p></div>')
 if(!animate||pending||!last||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const p=panel.querySelector(':scope > .lessonTurn p'),letters=Array.from(last.answer)
 let end=0
 p.textContent=''
 const finish=()=>{clearInterval(writingTimer);p.textContent=last.answer;p.onclick=null;p.title=''}
 p.title='Click to show the full answer';p.onclick=finish
 writingTimer=setInterval(()=>{
 if(!p.isConnected)return clearInterval(writingTimer)
 const follow=panel.scrollHeight-panel.scrollTop-panel.clientHeight<50
 end+=2;p.textContent=letters.slice(0,end).join('')
 if(follow)panel.scrollTop=panel.scrollHeight
 if(end>=letters.length)finish()
 },32)
}
function definitionPage(){
 current=null;route='definitions'
 show('<h1>Bookmarks</h1>'+bookmarkView())
 if(studyBookmarkTab==='notes')bindDefinitions()
}
function definitionPanel(){
 return `<div class="paper defs"><section class="definitionCompose"><h3>My definitions</h3>${definitionMetadata()}<textarea id="entryText" rows="3" placeholder="Paste a definition or write a memory tip…">${esc(study.definitionDraft)}</textarea><div class="defFilter"><input id="findDef" class="find" placeholder="Search saved material" aria-label="Search saved material"><button id="saveDef" class="primary">Save definition</button></div></section>${bookmarkBar()}<div id="topicSpread"><div class="defTopicView" hidden></div><div id="defList"></div></div><dialog id="definitionTopics" aria-label="Definition topics"></dialog></div>`
}
function bindDefinitions(){
 const area=$('#entryText'),box=$('#defList')
 const items=study.definitions??=[]
 area.oninput=()=>{study.definitionDraft=area.value;persistStudy()}
 function list(){
 const query=$('#findDef').value.trim().toLowerCase()
 const matches=t=>t.toLowerCase().includes(query)
 const filter = definitionTopicFilter
 const saved=items.map((d,i)=>{
   const topicMatch = !filter || (filter==='untagged' ? !d.topic : d.topic===filter)
   return topicMatch && matches((d.title||'')+' '+d.text) ? renderSavedDefinition(d,i) : ''
 })

 const grouped=studyBooks().map(b=>{
 const links=[...(b.pins||[]).map(n=>({key:n+'-0',quote:b.lessons[n]?.title||'Section '+(n+1)})),...(b.marks||[])]
 const lines=links.filter(m=>matches(m.quote+' '+b.title)).map(m=>`<div class="entry"><button class="border" data-ref="${esc(b.id)}" data-loc="${esc(m.key)}">Open · <small>${m.key==='source'?'Source':b.fa!=null?'FA1':'Section '+(parseInt(m.key)+1)}</small></button><br><span data-ink="${esc(b.id)}:${esc(m.id||m.key+":"+m.quote)}" style="background:${colors[m.color]||'transparent'}">${esc(m.quote)}</span></div>`).join('')
 return lines?`<h3>${esc(b.title)}</h3>${lines}`:''
 }).join('')
 const archived=saved.filter((x,i)=>items[i].hidden).join('')
 const visible = saved.filter((x,i)=>!items[i].hidden).join('')
 const topic = (study.definitionTopics || []).find(x=>x.id===filter)
 const header = $('.defTopicView')
 $('#topicSpread').className=filter?'nbSpread topicPages':''
 header.className='defTopicView'+(filter?' nbLeaf nbIndex':'')
 box.className=filter?'nbLeaf nbWriting':''
 header.hidden = !filter
 $('.definitionCompose').hidden = Boolean(filter)
 header.innerHTML = filter ? `<div><small>Topic</small><h3>${esc(topic?.title || 'No topic')}</h3><p>${saved.filter((x,i)=>x&&!items[i].hidden).length} linked definitions</p></div>
   <button type="button" class="border" data-topic-back>‹ All definitions</button>` : ''
 header.querySelector('[data-topic-back]')?.addEventListener('click',()=>{
   definitionTopicFilter='';$('#findDef').value='';list()
 })
 box.innerHTML=(visible||'<p class="muted">No definitions match this view.</p>')+
  (filter ? '' : '<h3>Highlights & bookmarked sections</h3>'+(grouped||'<div class="muted">No matching passages yet.</div>'))+
  (archived?'<details><summary>Archived definitions</summary>'+archived+'</details>':'')
 paintInk(box)
 }
 bindInk(box)
 $('#findDef').oninput=list
 const newTopic = $('#newDefTopic')
 function refreshDefinitionTopics(selected=newTopic.value) {
  newTopic.innerHTML = definitionTopicOptions(selected)
  newTopic.value=selected
  list()
 }
 $('#openDefTopics').onclick = () => openDefinitionTopics({
  onCreate:refreshDefinitionTopics,
  onOpen:id=>{
   const topic=study.definitionTopics.find(t=>t.id===id)
   if(topic)showTopicNotebook(topic)
  }
 })
 $('#saveDef').onclick=()=>{
 if(!area.value.trim())return notify('Paste a definition first.')
 items.unshift({id:crypto.randomUUID(),topic:newTopic.value,text:area.value.trim(),date:dayKey()})
 newTopic.value=''
 if (definitionTopicFilter) {definitionTopicFilter=''}
 study.definitionDraft=area.value='';$('#findDef').value='';list();persistStudy()
 }
 box.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.assignTopic!==undefined){
  const definition=items[Number(b.dataset.assignTopic)]
  if(definition) openDefinitionLink(definition,()=>{refreshDefinitionTopics()})
  return
 }
 if(!getSelection().isCollapsed)return
 if(b.dataset.ref){
 const book=studyBooks().find(t=>t.id===b.dataset.ref)
 if(book){tool='';tab='Notes';openBook(book);jump(b.dataset.loc)}
 }else if(b.dataset.def!=null){const d=items[+b.dataset.def];d.hidden=!d.hidden;list();persistStudy()}
 }
 list()
}

function setupPlumLens(){
 if($('#plumLens'))return
 const lens=document.createElement('div')
 lens.id='plumLens'
 lens.innerHTML=`<button aria-label="Interface zoom" aria-expanded="false" title="Interface zoom"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7" fill="#f1daed"/><path d="M15 15l6 6M7 9q1-3 4-3"/></svg></button><div hidden><button data-step="-10" aria-label="Zoom out">−</button><button data-step="0" title="Reset zoom"></button><button data-step="10" aria-label="Zoom in">+</button></div>`
 document.body.append(lens)
 const toggle=lens.firstElementChild,panel=lens.lastElementChild
 function open(value){
   panel.hidden=!value
   toggle.setAttribute('aria-expanded',String(value))
 }
 function apply(value){
   const level=Math.max(70,Math.min(150,Number(value)||100))
   document.body.style.zoom=level/100
   document.body.style.height='calc(100dvh / '+(level/100)+')'
   panel.children[0].disabled=level<=70
   panel.children[1].textContent=level+'%'
   panel.children[2].disabled=level>=150
   document.querySelectorAll('.nbText').forEach(resizeNotebookBlock)
   return level
 }
 let level=apply(study.interfaceZoom)
 toggle.onclick=()=>open(panel.hidden)
 panel.onclick=e=>{
   const b=e.target.closest('[data-step]')
   if(!b)return
   const step=Number(b.dataset.step)
   study.interfaceZoom=level=apply(step?level+step:100)
   persistStudy()
 }
 document.addEventListener('pointerdown',e=>{if(!lens.contains(e.target))open(false)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){open(false);toggle.focus()}})
}
