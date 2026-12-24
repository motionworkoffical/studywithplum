let courseData=[],cleanupSpace,roomClock
function leaveSpace(){cleanupSpace?.();cleanupSpace=null;clearInterval(roomClock)}
function setLock(){native('lockBrowsers',study.browserLock&&study.state==='focus'?'on':'off').catch(()=>{})}
const goSpace=(id,label,cls='border')=>`<button class="${cls}" data-space="${esc(id)}">${esc(label)}</button>`
function bookmarkBar(){return `<div class="inkBar"><strong>Highlight saved text</strong> ${expandedPalette(n=>`<button data-pen="${n}" style="background:${colors[n]}" aria-label="${n}" title="${n}"></button>`)}<button data-pen="">Erase</button></div>`}
function paintInk(box){
 for(const el of box.querySelectorAll('[data-ink]')){
 const s=el.textContent;el.replaceChildren();let pos=0
 for(const m of study.ink?.[el.dataset.ink]||[]){
 if(s.slice(m.a,m.b)!==m.quote)continue
 const tag=document.createElement('mark');tag.style.background=colors[m.c];tag.textContent=m.quote
 el.append(s.slice(pos,m.a),tag);pos=m.b
 }
 el.append(s.slice(pos))
 }
}
function bindInk(box){
 const bar=$('.inkBar')
 bar.onmousedown=e=>e.preventDefault()
 bar.onclick=e=>{
 const c=e.target.dataset.pen;if(c===undefined)return
 const sel=getSelection(),range=sel.rangeCount&&sel.getRangeAt(0)
 const el=[...box.querySelectorAll('[data-ink]')].find(n=>range&&n.contains(range.commonAncestorContainer))
 if(!el||sel.isCollapsed)return notify('Select words in one saved passage first.')
 const before=range.cloneRange();before.selectNodeContents(el);before.setEnd(range.startContainer,range.startOffset)
 const a=before.toString().length,b=a+range.toString().length,s=el.textContent
 const ink=study.ink??={},key=el.dataset.ink,marks=[]
 const add=(a,b,c)=>{if(a<b)marks.push({a,b,c,quote:s.slice(a,b)})}
 for(const m of ink[key]||[]){add(m.a,Math.min(a,m.b),m.c);add(Math.max(b,m.a),m.b,m.c)}
 if(c)add(a,b,c)
 ink[key]=marks.sort((x,y)=>x.a-y.a);sel.removeAllRanges();paintInk(box);persistStudy()
 }
}
const spaces={campus:'Campus',paper:'The Plum Times',review:'Today’s revision',exam:'Exam simulator',ready:'Exam readiness',mistakes:'Mistake Museum',room:'Midnight Study Room',cafe:'Plum & Co.',pod:'Two-voice podcast',teach:'Feynman mode',map:'Mind map',canvas:'Infinite whiteboard',capsule:'Time capsule',wrapped:'Study Wrapped',buddy:'Panda companion',lock:'Focus Lock',sync:'Transfer study data'}
const descs=['','Your daily edition','Spaced repetition','50 questions · 100 marks','Progress and targets','Retry missed questions','Rain, light & focus','Run a café','Interrupt and ask','Explain it aloud','Explore a chapter','Draw, pan & zoom','Write to future you','Monthly highlights','Your desk & rewards','Full-screen study','Export personal notes']
function frame(title,body){
 current=null;route='campus'
 show(`<section id="camp"><div class="row">${title==='Campus'?'<small>PLUM  ·  STUDENT LIFE</small>':goSpace('campus','‹ Campus','')}${goSpace('search','Search   ⌘ K','')}</div><h1>${esc(title)}</h1>${body}</section>`)
}
const faUnits=()=>courseData.map((x,i)=>({title:x.title,i,x})).filter(u=>u.x.extra)
function bank(){
 const questions=[]
 for(const {i,x} of faUnits()){
 const lesson=faBook(i).lessons[0]
 for(const q of lesson.quiz)questions.push({...q,topic:'Chapter '+x.ch,ref:i})
 }
 for(const b of (faUnits().length?[]:active()))for(const l of b.lessons)for(const q of l.quiz)questions.push({...q,topic:b.title})
 return [...new Map(questions.filter(q=>q.answer&&q.distractors?.length>=2).map(q=>[q.question,q])).values()]
}
function logError(q,answer,topic){
 if(q.answer===answer)return
 const errors=study.errors??=[]
 const rec={q,answer:answer||'Unanswered',topic:topic||q.topic,date:dayKey(),done:false}
 const found=errors.find(e=>e.q.question===q.question)
 if(found)Object.assign(found,rec);else errors.unshift(rec)
 persistStudy()
}
function cards(){
 const arr=[]
 function collect(b,i,l){
 const grade=b.confidence?.[i]?.value||0
 l.cards.forEach((c,j)=>{
 const id=b.id+':'+i+':'+j,m=study.memory?.[id]||{}
 arr.push({...c,id,grade,title:l.title,...m})
 })
 }
 for(const b of active())b.lessons.forEach((l,i)=>collect(b,i,l))
 for(const {i} of faUnits()){const b=faBook(i);collect(b,0,b.lessons[0])}
 return arr.filter(c=>!c.due||c.due<=dayKey()).sort((a,b)=>(a.grade||2.5)-(b.grade||2.5)||Number(!!b.due)-Number(!!a.due))
}
function review(){
 const list=cards(),c=list[0]
 frame(spaces.review,c?`<div class="paper"><small>${list.length} due · ${esc(c.title)} · ${levels[c.grade-1]||'Unrated'}</small><h2>${esc(c.front)}</h2><details><summary>Reveal answer</summary><p>${esc(c.back)}</p><div class="group">${['Again','Hard','Good','Easy'].map((s,i)=>`<button class="border" data-recall="${i}">${s}</button>`).join('')}</div></details></div><p>Low and medium ratings come first. Successful recalls extend the interval. Missed cards return tomorrow.</p>`:'<p>No cards due. Add a notebook or come back tomorrow.</p>')
 if(c)$('#camp').onclick=e=>{
 const n=e.target.dataset.recall;if(n==null)return
 const interval=Math.min(365,[1,Math.max(1,Math.round((c.interval||1)*1.2)),(c.interval||1)*2,(c.interval||1)*4][+n])
 ;(study.memory??={})[c.id]={due:offsetDay(dayKey(),interval),interval,tries:(c.tries||0)+1,hits:(c.hits||0)+Number(+n>=2),last:+n}
 const day=study.recallLog??={},v=day[dayKey()]??=[0,0];v[0]+=Number(+n>=2);v[1]++
 persistStudy();review()
 }
}
function campus(){
 const unlocked=(study.mocks||[]).length+Object.keys(study.memory||{}).length
 frame('Campus',`<div class="companion">${panda(false)}<div><small>${unlocked} stars · ${dayKey()}</small><h2>${study.state==='focus'?'Let’s study together.':cards().length+' cards ready for review'}</h2>${goSpace('paper','Read today’s paper','primary')}</div></div><div class="destinations">${Object.entries(spaces).slice(1).map(([k,v],i)=>`<button data-space="${k}"><small>${String(i+1).padStart(2,'0')}</small><b>${v}</b><span>${descs[i+1]}</span></button>`).join('')}</div>`)
 $('#camp .panda').onclick=buddy
}
function buddy(){
 const stars=Object.keys(study.memory||{}).length+(study.mocks||[]).length
 const behind=study.goals?.some(g=>!g.archived&&!goalStats(g).onTrack)
 const mood=study.state==='focus'?'📖 Studying with you': ['long','short','paused'].includes(study.state)?'💤 Resting up':behind?'Let’s catch up on one small topic.':stars?'Excellent work! Keep going.':'Ready when you are.'
 frame(spaces.buddy,`<div class="companion"><div>${panda(false)}<h2>${study.prize||'☕'}</h2></div><div><h2>${mood}</h2><p>${stars} stars · one per distinct card reviewed or mock finished.</p>${['☕','🌱','🏆','🌙'].map((v,i)=>`<button class="border" data-prize="${v}" ${stars<i*5?'disabled':''}>${v} ${i*5} ★</button>`).join('')}</div></div>${goSpace('review','Review cards')}`)
 $('#camp').onclick=e=>{if(e.target.dataset.prize){study.prize=e.target.dataset.prize;persistStudy();buddy()}}
}
function exam(){
 const m=study.sitting
 if(!m){
 const count=bank().length
 frame(spaces.exam,`<div class="paper"><h2>50 questions · 2 hours</h2><p>2 marks per correct answer. Pass at 50%. The timer continues if you leave. Practice questions come from your own notebooks.</p>${count>=50?goSpace('begin','Start timed mock','primary'):'Only '+count+' unique questions. Add more notebooks to reach 50.'}</div>${(study.mocks||[]).map((r,j)=>`<details class="paper"><summary>${r.date} · ${r.score}% · ${r.score>=50?'Pass':'Review'}</summary>${Object.entries(r.topics).map(([k,v])=>`<p>${esc(k)} · ${v[0]}/${v[1]}</p>`).join('')}${r.results?.map((q,i)=>`<p>${i+1}. ${esc(q.question)}<br>Your answer · ${esc(q.pick||'—')}<br>Correct · ${esc(q.answer)}<br>${esc(q.reason)}</p>`).join('')}</details>`).join('')}`)
 return
 }
 if(m.end<=Date.now())return submitMock()
 const q=m.q[m.i]
 frame('Mock · '+(m.i+1)+' / 50',`<div class="row"><b id="examClock"></b><button id="flag" class="border">${m.flags[m.i]?'★ Flagged':'☆ Flag'}</button></div><div class="paper"><h2>${esc(q.question)}</h2>${q.options.map((o,j)=>`<button class="entry" data-pick="${j}">${q.pick===o?'●':'○'} ${esc(o)}</button>`).join('')}</div>
 <div class="row"><button data-num="${Math.max(0,m.i-1)}">Previous</button><button data-num="${Math.min(49,m.i+1)}">Next →</button></div><div class="numgrid">${m.q.map((t,i)=>`<button data-num="${i}" class="${i===m.i?'primary':t.pick?'filled':''}">${m.flags[i]?'★':''}${i+1}</button>`).join('')}</div><button class="border" id="submitMock">Finish mock</button>`)
 const tickExam=()=>{if(Date.now()>=m.end)return submitMock();$('#examClock').textContent=duration(m.end-Date.now())+' left · '+m.q.filter(q=>!q.pick).length+' unanswered'}
 roomClock=setInterval(tickExam,1000);tickExam()
 $('#camp').onclick=e=>{
 const {pick,num}=e.target.dataset
 if(num!==undefined)m.i=+num
 else if(pick!==undefined)q.pick=q.options[+pick]
 else if(e.target.id==='flag')m.flags[m.i]=!m.flags[m.i]
 else if(e.target.id==='submitMock')return confirmPlum('Submit all 50 questions? Unanswered questions score zero.',submitMock)
 else return
 persistStudy();exam()
 }
}
function submitMock(){
 const m=study.sitting;if(!m)return
 const topics=Object.create(null);let score=0
 for(const q of m.q){
 const v=topics[q.topic]??=[0,0];v[1]++
 if(q.pick===q.answer){score+=2;v[0]++}else logError(q,q.pick)
 }
 ;(study.mocks??=[]).unshift({date:dayKey(),score,topics,results:m.q})
 delete study.sitting;persistStudy();exam();notify('Mock result · '+score+'%')
}
function mistakes(){
 const errors=study.errors||[]
 frame(spaces.mistakes,errors.map((e,i)=>{
 const similar=bank().find(q=>q.topic===e.topic&&q.question!==e.q.question)
 return `<details class="paper"><summary>${e.done?'✓ ':''}${esc(e.q.question)}</summary><p>Chosen · ${esc(e.answer)}</p><p>Correct · ${esc(e.q.answer)}</p><p>${esc(e.q.reason)}</p>${similar?`<details><summary>Try another · ${esc(similar.question)}</summary>${esc(similar.answer)} — ${esc(similar.reason)}</details>`:''}<button class="border" data-fixed="${i}">${e.done?'Reopen':'I finally understand'}</button></details>`
 }).join('')||'<p>Missed quiz and mock questions will appear here.</p>')
 $('#camp').onclick=e=>{const i=e.target.dataset.fixed;if(i!=null){errors[i].done=!errors[i].done;persistStudy();mistakes()}}
}
function ready(){
 const ms=study.mocks||[],mem=Object.values(study.memory||{}),units=allUnits().map(u=>u.value),avg=(a,b)=>b?Math.round(a/b*100)+'%':'—'
 const weak=Object.entries(ms[0]?.topics||{}).sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]).filter(x=>x[1][0]<x[1][1])
 frame(spaces.ready,`<div class="paper">${[['Topics rated',avg(units.filter(Boolean).length,units.length)],['High understanding',avg(units.filter(v=>v===3).length,units.length)],['Mean mock score',avg(ms.reduce((n,m)=>n+m.score,0),100*ms.length)],['Good or easy recalls',avg(mem.reduce((a,b)=>a+b.hits,0),mem.reduce((a,b)=>a+b.tries,0))],['Target','96% · 48 / 50'],...(study.goals||[]).filter(g=>!g.archived).map(g=>[g.title||'Exam',countDays(dayKey(),g.date)+' days'])].map(([k,v])=>`<p class="row">${esc(k)}<b>${v}</b></p>`).join('')}</div><p>Based on ratings, self-reported recall and practice results. This does not predict an exam score.</p><h2>Recent recall</h2>${Object.entries(study.recallLog||{}).slice(-7).map(([day,[hits,total]])=>`<p>${day} <progress value="${hits}" max="${total}"></progress> ${avg(hits,total)} · ${total} attempts</p>`).join('')||'Review flashcards to see daily recall.'}<h2>Revision plan</h2>${weak.slice(0,3).map(([k,v])=>`<p>Revisit ${esc(k)} · correct ${v[1]-v[0]} missed questions, then retest tomorrow.</p>`).join('')||'Complete a mock and review due cards.'}${goSpace('mistakes','Review mistakes')}${goSpace('review','Revise now')}`)
}
