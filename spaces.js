
function popup(body){
 const d=document.createElement('dialog');d.className='plDialog';d.innerHTML=body+'<button class="border" id="dismiss">Cancel</button>'
 document.body.append(d);d.onclose=()=>d.remove();d.querySelector('#dismiss').onclick=()=>d.close();d.showModal();return d
}
function confirmPlum(msg,fn){
 const d=popup(`<p>${esc(msg)}</p><button class="primary" id="accept">Continue</button>`)
 $('#accept').onclick=()=>{d.close();d.remove();fn()}
}
function palette(){
 if(document.querySelector('dialog[open]'))return
 const d=popup('<input type="search" id="spot" placeholder="Search tools, notes, chapters and bookmarks"><div id="hits"></div>')
 const rows=Object.entries(spaces).map(([k,v])=>[v,'',()=>visit(k)])
 for(const b of document.querySelectorAll('aside [data-go]'))rows.push([b.textContent||b.dataset.go,b.dataset.go,()=>b.click()])
 active().forEach(b=>rows.push([b.title,b.source+' '+b.pad,()=>openBook(b)]))
 courseData.forEach((x,i)=>rows.push([x.title,JSON.stringify(x.blocks)+' '+study.faNotes?.[i],()=>readOffline(i)]))
 for(const item of study.definitions||[])rows.push([item.text,'Bookmarks',definitionPage])
 for(const [date,v] of Object.entries(study.days))rows.push(['Journal · '+date,JSON.stringify(v),()=>journal(date)])
 const input=$('#spot')
 input.oninput=()=>{
 const matches=rows.filter(([a,b])=>(a+' '+b).toLowerCase().includes(input.value.toLowerCase())).slice(0,40)
 $('#hits').replaceChildren(...matches.map(([label,,fn])=>{const b=document.createElement('button');b.className='entry';b.textContent=label.slice(0,110);b.onclick=()=>{d.close();fn()};return b}))
 }
 input.onkeydown=e=>{if(e.key==='Enter')$('#hits button')?.click()};input.oninput();input.focus()
}
document.addEventListener('click',e=>{const k=e.target.closest('[data-space]')?.dataset.space;if(k)visit(k)})
function visit(k){
 const run={campus,buddy,exam,review,ready,mistakes,search:palette,room:studyRoom,cafe:coffeeShop,canvas:sketchBoard}
 if(Object.hasOwn(run,k))return run[k]()
 if(k==='begin'){
 study.sitting={q:shuffle(bank()).slice(0,50).map(q=>({...q,options:shuffle([...new Set([q.answer,...q.distractors])])})),end:Date.now()+7200000,i:0,flags:{}}
 persistStudy();return exam()
 }

 if(k==='personal')return frame('Saved course notes',[...new Set([...Object.keys(study.faNotes||{}),...Object.keys(study.faTools||{})])].map(i=>{
 const b=study.faTools?.[i]||{},s=[study.faNotes?.[i],...(b.marks||[]).map(m=>m.quote),...(b.chat||[]).map(t=>t.question+'\n'+t.answer)].filter(Boolean).join('\n\n')
 return s?`<article class="paper"><b>Section ${+i+1}</b><p style="white-space:pre-wrap">${esc(s)}</p></article>`:''
 }).join('')||'No saved notes.')
 if(['teach','map','pod'].includes(k))return lessonLab(k)
 if(k==='lock'){
 frame(spaces.lock,'<p>Enter full screen to reduce distractions. Silence notifications using your device’s Focus settings.</p><button id="toggleLock" class="primary">Toggle full screen</button>')
 $('#toggleLock').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('Use full screen or Focus from your device settings.')}}
 }
 if(k==='paper'){
 const today=dayKey(),due=cards(),errors=(study.errors||[]).filter(e=>!e.done)
 frame(spaces.paper,`<article class="gazette"><small>${today} · MORNING EDITION</small><h2>${esc(study.profile?.name||'Plum')}, your first assignment</h2><p>${esc(due[0]?.front||'Explain one topic in your own words.')}</p>${goSpace('review',due.length+' cards due')}<hr><h2>From the desk</h2><p>${duration(daily(today).focus)} studied today · ${errors.length} mistakes open</p>${(study.goals||[]).filter(g=>!g.archived).map(g=>`<p>${esc(g.title)} · ${countDays(today,g.date)} days left</p>`).join('')}<hr><h2>Daily challenge</h2>Clear one mistake and explain the correction without notes.<p>${goSpace('mistakes','Open museum')} ${goSpace('teach','Teach it back')} ${goSpace('capsule','Letters')}</p></article>`)
 }
 if(k==='wrapped'){
 const month=dayKey().slice(0,7),days=[...Array(new Date(+month.slice(0,4),+month.slice(-2),0).getDate())].map((_,i)=>daily(month+'-'+pad2(i+1)).focus)
 frame(spaces.wrapped,`<p>${month} · Your month so far</p><div class="destinations wrapStats">${[[duration(days.reduce((a,b)=>a+b,0)),'Hours of focus'],[days.filter(Boolean).length,'Study days'],[duration(Math.max(...days)),'Best day'],[(study.mocks||[]).filter(m=>m.date.startsWith(month)).length,'Mocks completed'],[(study.errors||[]).filter(e=>e.done&&e.date.startsWith(month)).length,'Monthly mistakes resolved']].map(([n,t],i)=>`<article style="animation-delay:${i*.22}s"><h2>${n}</h2>${t}</article>`).join('')}</div>`)
 }
 if(k==='capsule'){
 frame(spaces.capsule,`<textarea id="letter" rows="6" placeholder="Dear future me…"></textarea><input id="when" type="date" min="${dayKey()}" value="${offsetDay(dayKey(),7)}"><button class="primary" id="seal">Seal letter</button>${(study.letters||[]).map(l=>`<p class="paper">${l.date} · ${l.date<=dayKey()?esc(l.text):'Sealed until this date'}</p>`).join('')}`)
 $('#seal').onclick=()=>{if($('#letter').value.trim()&&$('#when').value>=dayKey()){(study.letters??=[]).push({date:$('#when').value,text:$('#letter').value});persistStudy();visit(k)}}
 }
 if(k==='sync'){
 frame('Take your notes with you','<p>Export active notebook text, course notes and definitions as a readable Markdown file. On another Mac, import the file through New notebook → Files. This creates a new notebook. Progress and settings stay here.</p><button id="take" class="primary">Export personal notes</button><button data-go="new" class="border">New notebook</button>')
 $('#take').onclick=()=>native('export',[...active().map(b=>'# '+b.title+'\n'+b.source+'\n'+(b.pad||'')),...Object.values(study.faNotes||{}),...(study.definitions||[]).map(d=>d.text)].join('\n\n')).catch(notify)
 }
}
let labSpeech
const baseSpeech=window.folioTranscript
window.folioTranscript=(t,end,key)=>{if(key===labSpeech&&$('#explain')){$('#explain').value=t;if(end){labSpeech=null;$('#speakIn').textContent='Speak'}}else baseSpeech(t,end,key)}
function lessonLab(k,idx=0){
 const list=active().flatMap(b=>b.lessons).concat(faUnits().map(u=>faBook(u.i).lessons[0]))
 const l=list[idx];if(!l)return frame(spaces[k],'Add a notebook to get started.')
 const points=[l.overview,...l.points,l.example].filter(Boolean).map(String)
 const pick=`<select id="topicPick">${list.map((x,i)=>`<option value="${i}" ${idx===i?'selected':''}>${esc(x.title)}</option>`).join('')}</select>`
 const pod=k==='pod',map=k==='map'
 let script=points.map((p,i)=>[i?'How does point '+(i+1)+' fit in?':'Can you explain '+l.title+'?',p]).flat()
 frame(spaces[k],pick+(map?`<div class="branches"><h2>${esc(l.title)}</h2>${points.map(p=>`<details><summary>${esc(p.slice(0,65))}…</summary>${esc(p)}</details>`).join('')}</div>`:`<div id="now"></div>${pod?'<button class="primary" id="generateLab">Create AI dialogue</button><button class="primary" id="playLab">Play dialogue</button> <button class="border" id="interrupt">Interrupt</button>':'<p>Explain this topic simply, include a reason and give an example. Keep your notes closed.</p>'}<textarea rows="4" id="explain" placeholder="${pod?'Ask a question…':'Teach me…'}"></textarea><button class="border" id="speakIn">Speak</button><button class="primary" id="coach">${pod?'Ask tutor':'Get feedback'}</button><p id="feedback"></p>${pod?'<div id="dialogue">'+script.map((s,i)=>`<p><b>${i%2?'Tutor':'Host'}</b> · ${esc(s)}</p>`).join('')+'</div>':''}`))
 $('#topicPick').onchange=e=>lessonLab(k,+e.target.value)
 if(map)return
 let cursor=0,alive=true
 const halt=()=>{if(labSpeech)native('micStop');labSpeech=null;$('#speakIn').textContent='Speak'}
 cleanupSpace=()=>{alive=false;halt();stopReader()}
 const pause=()=>{if(playing?.label==='Dialogue')cursor+=playing.index;stopReader()}
 if(pod){
 $('#generateLab').onclick=async e=>{
 const btn=e.target;btn.disabled=true;btn.textContent='Writing…';pause()
 try{
 const res=await native('ask','Write a study podcast in English. Alternate a curious student asking a question and a tutor answering it. Give 3 pairs with one utterance per line and no labels. Explain these notes with an example. '+l.title+' '+points.join(' ').slice(0,4200))
 if(!alive)return
 const parts=res.split(/\n+/).filter(Boolean)
 if(!parts.length)throw Error()
 script=parts.length>1?parts:['Can you explain '+l.title+'?',res];cursor=0
 $('#dialogue').innerHTML=script.map((s,i)=>'<p><b>'+(i%2?'Tutor':'Host')+'</b> · '+esc(s)+'</p>').join('')
 }catch{if(alive)notify('AI unavailable. The original reading is still available.')}
 finally{btn.disabled=false;btn.textContent='Create AI dialogue'}
 }
 $('#interrupt').onclick=()=>{pause();$('#explain').focus()}
 $('#playLab').onclick=()=>{halt();startReader(script.map((text,i)=>({text,voice:voiceList[i%2]?.id||study.voice})).slice(cursor),'Dialogue')}
 }
 $('#speakIn').onclick=async()=>{pause();if(labSpeech)return halt();labSpeech='lab'+Date.now();$('#speakIn').textContent='Stop mic';try{await native('mic',labSpeech)}catch(e){if(alive){halt();notify(String(e))}}}
 $('#coach').onclick=async()=>{
 halt();pause();const text=$('#explain').value.trim();if(!text)return
 const el=$('#feedback');el.textContent='Thinking…'
 try{const reply=await native('ask',(pod?'Answer this question':'Assess my explanation. Point out missing ideas, correct errors and suggest a clearer example')+'\n'+text.slice(0,1200)+'\nReference notes\n'+points.join('\n').slice(0,4200));if(alive){el.textContent=reply;startReader([{text:reply}],'Tutor')}}
 catch{el.textContent='Tutor unavailable. Compare with the notes · '+points.slice(0,2).join(' ')}
 }
}

const cafeDays=["Started business with capital $50,000 bank","Bought furniture $3000 by bank","Bought goods on credit from Ali $8000","Sold goods for cash $6000","Sold goods on credit to Mia $2000","Paid wages $900 by bank","Paid supplier $7800 by bank discount received $200","Wrote off irrecoverable debt $200","Bank charges $25","Closing inventory $4000"]

function coffeeShop(){
 const i=study.cafeStep||1,r=FAEngine.analyze(cafeDays.slice(0,i).join(';')),next=FAEngine.analyze(cafeDays.join(';')).rows[i]
 const options=next?shuffle([...new Set([...next.entries.map(e=>e.a),'Bank','Sales','Capital','Purchases','Cash','Wages'])]):[]
 frame(spaces.cafe,`<div class="paper"><small>☕ CAFÉ LEDGER · ${i}/10</small><h2>Bank ${r.fmt(r.bal.Bank)} · Till ${r.fmt(r.bal.Cash||0)}</h2><p>Opening bank deposit $50,000. Stock is counted at period end.</p>${next?`<h3>${esc(next.desc)}</h3><p>${i===8?'The bank statement shows $38,275 with no timing differences. Reconcile the charge.':''} Choose each account.</p>${next.entries.map(e=>`<label>${e.n>0?'Dr':'Cr'} ${r.fmt(Math.abs(e.n))} <select class="postChoice"><option value="">Account</option>${options.map(a=>`<option>${a}</option>`).join('')}</select></label>`).join('')}<button class="primary" id="postCafe">Post</button><p id="hintCafe"></p>`:'Books closed · review your financial statements below. <button class="border" id="resetCafe">Play again</button>'}</div><div id="bench"><div class="bill">${receipt(r,false).html}</div></div>`)
 if(next)$('#postCafe').onclick=()=>{
 const ok=[...document.querySelectorAll('.postChoice')].every((s,j)=>s.value===next.entries[j].a)
 if(!ok){$('#hintCafe').textContent=next.why+' '+next.entries.map(e=>(e.n>0?'Dr ':'Cr ')+e.a).join(' · ');return}
 study.cafeStep=i+1;persistStudy();coffeeShop()
 }
 else $('#resetCafe').onclick=()=>{study.cafeStep=1;persistStudy();coffeeShop()}
}
function studyRoom(){
 frame(spaces.room,`<div class="den"><div class="window"><i></i><b>☾</b></div><div class="deskScene">💡 ${panda(false)} ☕</div><h2 id="walltime"></h2><p><button id="studyNow"></button> <button id="expandRoom">Expand / exit</button></p><label>Goal in minutes <input type="number" id="aim" min="1" max="720" value="${study.aim||60}"></label><select id="sky"><option>Midnight</option><option>Sunset</option><option>Day</option></select><select id="amb"><option>Quiet</option><option>Rain</option><option>Fireplace</option><option>Library</option><option>Café</option></select></div>`)
 const den=$('.den'),update=()=>{$('#walltime').textContent=duration(daily(dayKey()).focus)+' / '+(study.aim||60)+' min today';$('#studyNow').textContent=study.state==='focus'?'Pause':'Start study'}
 $('#studyNow').onclick=()=>{changeTimer(study.state==='focus'?'paused':'focus');update()}
 $('#aim').onchange=e=>{study.aim=Math.max(1,Math.min(720,+e.target.value||60));persistStudy();update()}
 $('#sky').onchange=e=>den.dataset.sky=e.target.value
 $('#expandRoom').onclick=()=>den.classList.toggle('wide')
 $('.den .panda').onclick=()=>notify(daily(dayKey()).focus>=(study.aim||60)*60000?'Goal reached! Enjoy your break.':'One page at a time.')
 let ac
 $('#amb').onchange=e=>{
 ac?.close();ac=null
 const n=e.target.selectedIndex;if(!n)return
 ac=new AudioContext();ac.resume()
 const rate=ac.sampleRate,buf=ac.createBuffer(1,rate*12,rate),a=buf.getChannelData(0)
 let s=0,p=0
 for(let j=0;j<a.length;j++){
 const t=j/rate,z=Math.random()*2-1
 s=.975*s+.025*z;p*=.996
 if(Math.random()<.00016)p=Math.random()
 a[j]=[0,z*.045,s*.35+p*z*.19,s*.08+p*z*.025,s*(.25+.13*Math.sin(t*Math.PI))+Math.sin(t*880)*p*.02][n]
 }
 const src=ac.createBufferSource();src.buffer=buf;src.loop=true;src.connect(ac.destination);src.start()
 }
 update();roomClock=setInterval(update,1000);cleanupSpace=()=>ac?.close()
}
function sketchBoard(){
 frame(spaces.canvas,`<div class="group"><select id="modeBoard"><option>Pen</option><option>Pan</option><option>Text</option></select><input type="color" id="penBoard" value="#502d4e"><button id="undoBoard">Undo</button><button id="origin">Home</button><input id="expr" placeholder="12 * 50 or a sticky note"><button id="calc">=</button></div><p>Scroll to zoom · drag in Pan mode · Text places the field above.</p><canvas id="sheet" width="1600" height="960"></canvas>`)
 const c=$('#sheet'),ctx=c.getContext('2d'),lines=study.board??=[]
 let x=0,y=0,z=1,drag
 const xy=e=>{const b=c.getBoundingClientRect();return [(e.clientX-b.left)*1600/b.width,(e.clientY-b.top)*960/b.height]}
 function draw(){
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,1600,960);ctx.setTransform(z,0,0,z,x,y);ctx.lineWidth=4;ctx.lineCap='round';ctx.font='28px Georgia'
 for(const a of lines){ctx.strokeStyle=ctx.fillStyle=a.color;if(a.text)ctx.fillText(a.text,...a.pts[0]);else{ctx.beginPath();for(const p of a.pts)ctx.lineTo(...p);ctx.stroke()}}
 }
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);const [u,v]=xy(e),mode=$('#modeBoard').value
 if(mode==='Pan'){drag={u,v};return}
 const line={color:$('#penBoard').value,pts:[[(u-x)/z,(v-y)/z]],text:mode==='Text'?$('#expr').value:''}
 lines.push(line);if(!line.text)drag={line};draw()}
 c.onpointermove=e=>{if(!drag)return;const [u,v]=xy(e);if(drag.line)drag.line.pts.push([(u-x)/z,(v-y)/z]);else{x+=u-drag.u;y+=v-drag.v;drag={u,v}}draw()}
 c.onpointerup=c.onpointercancel=()=>{drag=null;persistStudy()}
 c.onwheel=e=>{e.preventDefault();const [u,v]=xy(e),n=Math.max(.05,Math.min(12,z*Math.exp(-e.deltaY*.004)));x=u-(u-x)*n/z;y=v-(v-y)*n/z;z=n;draw()}
 $('#undoBoard').onclick=()=>{lines.pop();draw();persistStudy()}
 $('#origin').onclick=()=>{x=y=0;z=1;draw()}
 $('#calc').onclick=()=>{const a=$('#expr'),m=a.value.match(/^\s*(-?[\d.]+)\s*([+*/-])\s*(-?[\d.]+)\s*$/);if(!m)return notify('Try 12 * 50');const l=+m[1],r=+m[3],v={'+':l+r,'-':l-r,'*':l*r,'/':l/r}[m[2]];if(Number.isFinite(v))a.value+=' = '+v;else notify('Invalid calculation')}
 draw()
}

