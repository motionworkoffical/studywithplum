'use strict'
function offlineShelf(){return ''}
const studyBooks=()=>active()
const reportBooks=()=>active()
const colours=['#fff0a1','#ffcabc','#ceeacd','#d6cff8','#bde6f3','#f8cce3']
let wallFilter='All'
function wall(){
 current=null;route='questions'
 const pins=study.pins??=[]
 show(`<div class="row"><small>For later</small><span id="pinCount"></span></div><h1>Question wall</h1>
 <div class="pinForm"><textarea rows="2" id="draftQ" aria-label="Question" placeholder="What would you like to clear up?">${esc(study.draftQ||'')}</textarea><button id="pinQ" class="primary">Pin question ↵</button></div>
 <div class="row"><div class="group" id="pinFilters"></div><span class="muted">Shift + Enter for a new line</span></div>
 <div id="cork"></div><dialog id="enlarged"></dialog>`)
 const q=$('#draftQ'),d=$('#enlarged')
 function draw(){
 const count=pins.filter(x=>x.done).length
 $('#pinCount').textContent=count+' of '+pins.length+' cleared'
 $('#pinFilters').innerHTML=['All','Open','Cleared'].map(f=>`<button aria-pressed="${f===wallFilter}">${f}</button>`).join('')
 $('#cork').innerHTML=pins.map((x,i)=>wallFilter==='All'||(wallFilter==='Cleared')===x.done?`<button data-pin="${i}" class="sticky" style="--paper:${colours[x.c]};--tilt:${[-2,1.3,-.8,2][x.c%4]}deg"><span>${esc(x.text)}</span><small>${esc(x.date)}</small>${x.done?'<strong aria-label="Cleared">✓</strong>':''}</button>`:'').join('')||`<div class="blankPin">${pins.length?'No questions in this view.':'Type a question above and press Enter to pin it here.'}</div>`
 }
 function openPin(i){
 const x=pins[i]
 d.style.setProperty('--paper',colours[x.c])
 d.innerHTML=`<div class="row"><small>${esc(x.date)}</small><button id="closeQ" aria-label="Close">✕</button></div><div class="bigText">${esc(x.text)}</div>
 <textarea id="solution" placeholder="How did it click? Add an explanation…">${esc(x.solution||'')}</textarea>
 <div class="row"><label><input id="clearQ" type="checkbox" ${x.done?'checked':''}> Concept clear</label><button id="unpin">Unpin</button><button class="border" id="doneQ">Done</button></div>`
 $('#solution').oninput=e=>{x.solution=e.target.value;persistStudy()}
 $('#closeQ').onclick=$('#doneQ').onclick=()=>d.close()
 $('#clearQ').onchange=e=>{x.done=e.target.checked;persistStudy();draw()}
 $('#unpin').onclick=()=>{pins.splice(i,1);d.close();draw();persistStudy();const undo=document.createElement('button');undo.textContent='Undo unpin';undo.onclick=()=>{pins.splice(i,0,x);draw();persistStudy();undo.remove()};$('#pinFilters').after(undo)}
 d.showModal()
 }
 d.onclick=e=>{if(e.target===d&&e.clientX!==0){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}
 $('#cork').onclick=e=>{const b=e.target.closest('[data-pin]');if(b)openPin(+b.dataset.pin)}
 $('#pinFilters').onclick=e=>{if(e.target.matches('button')){wallFilter=e.target.textContent;draw()}}
 q.oninput=()=>{study.draftQ=q.value;persistStudy()}
 $('#pinQ').onclick=()=>{
 if(!q.value.trim())return q.focus()
 pins.unshift({text:q.value.trim(),date:new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}),c:pins.length%colours.length,done:false})
 wallFilter='All';study.draftQ=q.value='';persistStudy();draw();q.focus()
 }
 q.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('#pinQ').click()}}
 draw();q.focus()
}
