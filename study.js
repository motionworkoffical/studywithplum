let study={language:'english',entries:[],days:{},state:'idle',since:0}
let journalDate=''
let studyReady=false
const pad2=n=>String(n).padStart(2,'0')
function dayKey(date=new Date()){
 return [date.getFullYear(),pad2(date.getMonth()+1),pad2(date.getDate())].join('-')
}
function dateAt(key){return new Date(key+'T00:00:00')}
function offsetDay(key,step){
 const d=dateAt(key)
 d.setDate(d.getDate()+step)
 return dayKey(d)
}
function duration(ms){
 const seconds=Math.max(0,Math.floor(ms/1000))
 return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad2).join(':')
}
function clock(ms){return new Date(ms).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}
async function persistStudy(){
 if(!studyReady)return false
 try{await native('saveStudy',JSON.stringify(study));return true}
 catch{notify('Unable to save your timer and journal. Please export your journal.')}
}
function daily(key,now=Date.now()){
 const from=+dateAt(key),to=+dateAt(offsetDay(key,1))
 const spans=[...study.entries]
 if(study.since)spans.push({start:study.since,end:now,type:study.state,topic:study.topic,live:true})
 const entries=spans.filter(s=>s.start<to&&s.end>from).map(s=>({...s,start:Math.max(s.start,from),end:Math.min(s.end,to)}))
 const sum=focus=>entries.filter(s=>(s.type==='focus')===focus).reduce((total,s)=>total+Math.max(0,s.end-s.start),0)
 return {entries,focus:sum(true),rest:sum(false)}
}
const labelsForTime={focus:'Studying',short:'Short break',long:'Long break',paused:'Paused',idle:'Study timer',ended:'Day complete'}
function timeButton(id,label){return '<button data-time="'+id+'">'+label+'</button>'}
function drawTimer(){
 const state=study.state
 let controls=timeButton('focus','▶  Start study')
 if(state==='focus') controls=timeButton('paused','Ⅱ   Stop study')
 if(state==='paused')controls=timeButton('short','Short break')+timeButton('long','Long break')+timeButton('focus','Resume')+timeButton('ended','End day')
 if(state==='short'||state==='long')controls=timeButton('focus','Resume study')+timeButton('ended','End day')
 $('#timer').innerHTML='<div class="timerhead">'+labelsForTime[state]+'</div><div id="elapsed"></div><div id="today"></div><div class="timekeys">'+controls+'</div><div id="quietStatus"></div><button id="resumeSlip" title="Where I left off"><span aria-hidden="true">⚑</span> <b>Pick up here</b></button>'
 refreshSlip()
 tick()
}
function changeTimer(next){
 const now=Date.now(),prev=study.state
 if(study.since)study.entries.push({type:prev,start:study.since,end:now,topic:study.topic})
 if(next==='focus')study.topic=current?.title||(['idle','ended'].includes(prev)?'Independent study':study.topic)
 study.since=['focus','short','long'].includes(next)?now:0
 study.state=next;setLock()
 if(next==='focus'||prev==='focus')quietMode()
 if(next==='ended'){
 const key=dayKey()
 study.days[key]={...study.days[key],ended:now}
 }
 persistStudy()
 drawTimer()
 if(next==='ended'&&route!=='new')journal(dayKey())
 else if(route==='journal')journal(journalDate)
 else if(next==='ended')notify('Day saved. Open Journal to add your reflection.')
 if(prev==='focus'&&next==='paused')showSlip('stop')
 else if(next==='focus'&&prev!=='focus'&&(study.place?.text||study.place?.nextStep))showSlip('resume')
}
function tick(){
 const now=Date.now(),today=dayKey()
 if(!$('#elapsed'))return
 if(study.state==='ended'&&study.days[today]?.ended===undefined){
 study.state='idle';drawTimer();return
 }
 const total=daily(today,now)
 $('#elapsed').textContent=duration(study.since?now-study.since:total.focus)
 $('#today').textContent=study.since?'Today · '+duration(total.focus)+' study':'Study time today'
 if(route==='journal'&&$('#focusTotal')){
 const d=daily(journalDate,now)
 $('#focusTotal').textContent=duration(d.focus)
 $('#breakTotal').textContent=duration(d.rest)
 if($('#liveTime'))$('#liveTime').textContent=duration(d.entries.at(-1).end-d.entries.at(-1).start)
 }
}
const fields=[['goal','Study goal','What do you want to understand?'],['learned','What I learned','Explain it in your own words…'],['review','Questions & weak spots','What needs another look?'],['next','Next session','Where will you start?']]
function journal(key){
 current=null;route='journal';journalDate=key
 const day=study.days[key]||{},d=daily(key),today=dayKey()
 const recentDays=Array.from({length:7},(_,i)=>offsetDay(key,i-6))
 const values=recentDays.map(k=>daily(k).focus)
 const peak=Math.max(...values,1)
 const history=d.entries.map(e=>`<div class="row log"><span>${clock(e.start)} – ${e.live?'now':clock(e.end)}</span><b>${esc(e.type==='focus'?e.topic:labelsForTime[e.type])}</b><span ${e.live?'id="liveTime"':''}>${duration(e.end-e.start)}</span></div>`).join('')
 show(`<div class="row"><small>Daily journal</small>${action('exportDay','Export day')}</div>
 <h1>${dateAt(key).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</h1>
 <div class="row"><div class="group">${timeButton('back','‹')}<input type="date" id="date" value="${key}" max="${today}">${key<today?timeButton('forward','›')+timeButton('today','Today'):''}</div><span class="muted">${day.ended?'Day ended at '+clock(day.ended):''}</span></div>
 <div class="paper summary"><div><small>Study</small><h2 id="focusTotal">${duration(d.focus)}</h2><small>Breaks</small><h2 id="breakTotal">${duration(d.rest)}</h2></div>
 <div class="week">${values.map((v,i)=>`<button data-day="${recentDays[i]}" title="${recentDays[i]} · ${duration(v)}"><i style="height:${3+v/peak*78}px"></i>${dateAt(recentDays[i]).toLocaleDateString('en',{weekday:'short'})}</button>`).join('')}</div></div>
 ${checkIn(day)}<div class="paper"><div class="row"><h3>Reflection</h3><span id="journalSave" class="muted">Autosaves locally</span></div>
 ${fields.map(([id,title,placeholder])=>`<label for="${id}">${title}</label><textarea id="${id}" data-field="${id}" rows="${id==='learned'?4:2}" placeholder="${placeholder}">${esc(day[id])}</textarea>`).join('')}</div>
 <div class="paper"><h3>Session log</h3>${history||'<p class="muted">Start the timer to record your first session.</p>'}</div>`)
 $('#date').onchange=e=>{if(e.target.value&&e.target.value<=today)journal(e.target.value)}
 for(const area of document.querySelectorAll('[data-field]'))area.oninput=async()=>{
 const entry=study.days[key]??={}
 entry[area.dataset.field]=area.value
 $('#journalSave').textContent='Saving…'
 const ok=await persistStudy()
 if(area.isConnected)$('#journalSave').textContent=ok?'Saved locally':'Save failed'
 }
}
async function exportDay(){
 const day=study.days[journalDate]||{},d=daily(journalDate)
 const lines=['# '+journalDate,'Study '+duration(d.focus)+' · Breaks '+duration(d.rest),...metrics.map(([id,label])=>label+' · '+(day[id]?day[id]+'/5':'Not logged')),...fields.map(([id,title])=>'## '+title+'\n'+(day[id]||'')),'## Sessions',...d.entries.map(e=>clock(e.start)+' – '+clock(e.end)+' · '+(e.type==='focus'?e.topic:labelsForTime[e.type])+' · '+duration(e.end-e.start))]
 try{await native('export',lines.join('\n\n'))}catch{notify('Unable to export journal.')}
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button')
 if(!button||!studyReady)return
 const {time,day}=button.dataset
 if(day)return journal(day)
 if(!time)return
 if(time==='back'||time==='forward')return journal(offsetDay(journalDate,time==='back'?-1:1))
 if(time==='today')return journal(dayKey())
 changeTimer(time)
})
async function initStudy(){
 try{
 const stored=await native('readStudy')
 if(stored)Object.assign(study,JSON.parse(stored))
 studyReady=true
 drawTimer()
 setInterval(tick,1000)
 }catch{notify('Unable to load study history.')}
}
