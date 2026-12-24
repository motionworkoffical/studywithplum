'use strict'
const views={report:reportPage,heat:heatPage,goals:()=>goalPage(),profile:profilePage}
const metrics=[['mood','Mood',['Very low','Low','Okay','Good','Great']],['energy','Energy',['Drained','Tired','Steady','Energised','Full']],['focus','Focus',['Distracted','Scattered','Steady','Focused','Deep']]]
const levels=['Low','Medium','High']
const tones=['#cb8066','#dfb760','#337660','#e4e6dc']
const countDays=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)
const pct=(x,n)=>n?Math.round(x/n*100)+'%':'—'
const shortDate=k=>dateAt(k).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
const spanKeys=(end,n)=>Array.from({length:n},(_,i)=>offsetDay(end,i-n+1))
const compact=ms=>ms<60000?(ms?'<1 min':'0 min'):ms<3600000?Math.floor(ms/60000)+' min':Math.floor(ms/3600000)+'h '+Math.floor(ms/60000%60)+'m'
const tile=(name,value,detail='')=>`<div><small>${name}</small><h2>${value}</h2><div class="muted">${detail}</div></div>`
const tiles=(...rows)=>'<div class="figures">'+rows.join('')+'</div>'
function accountLabel(){
 const name=study.profile?.name||'Set up profile'
 $('#account').innerHTML=`<b>${avatarImage(study.profile?.photo)||esc(Array.from(name)[0].toUpperCase())}</b><span>${esc(name)}<em>Profile & settings</em></span><strong>⚙</strong>`
}
function checkIn(day){
 return `<div class="paper inset"><div class="row"><h3>Daily check-in</h3><span class="muted">Tap again to clear</span></div><div class="checkGrid">${metrics.map(([key,label,words])=>`<div><b>${label}</b><div class="scale">${words.map((w,i)=>`<button data-metric="${key}" data-score="${i+1}" title="${w}" aria-label="${label} ${i+1} · ${w}" aria-pressed="${day[key]===i+1}">${key==='mood'?['😞','🙁','😐','🙂','😄'][i]:i+1}</button>`).join('')}</div><div class="muted">${words[day[key]-1]||'1 '+words[0]+' · 5 '+words[4]}</div></div>`).join('')}</div></div>`
}
function ratingRow(b,i){
 const value=b.confidence?.[i]?.value
 return `<div class="rating"><div><b>My understanding</b><div class="muted">${['Not clear yet','Needs practice','I can explain it'][value-1]||'How clear is this concept?'}</div></div><div>${levels.map((l,j)=>`<button data-rate="${i}" data-score="${j+1}" aria-pressed="${value===j+1}" title="${['Not clear yet','Needs practice','I can explain it'][j]} · Tap again to clear">${l}</button>`).join('')}</div></div>`
}
function allUnits(scope=''){
 return reportBooks().filter(b=>!scope||scope===b.id).flatMap(b=>b.lessons.map((l,i)=>({b,i,title:l.title,value:b.confidence?.[i]?.value||0})))
}
function openView(key,title,content){
 current=null;route=key
 show(`<div class="insight"><div class="row"><small>Plum &nbsp; / &nbsp; ${esc(study.profile?.name||'')}</small>${key==='profile'?'':`<button class="muted" data-go="${key}">↻ Refresh</button>`}</div><h1>${title}</h1>${content}</div>`)
}
function average(days,k){
 const vals=days.map(d=>study.days[d]?.[k]).filter(Boolean)
 return vals.length?(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(1):'—'
}
function quizStats(list){
 const results=list.flatMap(b=>b.lessons.flatMap(l=>l.quiz).map((q,i)=>b.answers?.[i]===undefined?null:q.answer===b.answers[i]))
 const answered=results.filter(x=>x!==null).length,correct=results.filter(Boolean).length
 return {answered,correct,total:results.length,score:pct(correct,answered)}
}
let period=7,reviewFilter='weak',heatEnd='',heatMetric='time'
function reportPage(){
 const keys=spanKeys(dayKey(),period),logs=keys.map(k=>daily(k)),sum=k=>logs.reduce((s,l)=>s+l[k],0)
 const list=reportBooks(),units=allUnits(),q=quizStats(list),attempts=list.flatMap(b=>b.attempts||[]).filter(a=>keys.includes(a.day))
 const counts=[1,2,3,0].map(v=>units.filter(u=>u.value===v).length)
 const total=units.length,checkDays=keys.filter(k=>metrics.some(([m])=>study.days[k]?.[m]))
 const peak=Math.max(1,...logs.map(x=>x.focus))
 const focusDays=logs.filter(l=>l.focus).length
 const ratings=list.flatMap(b=>b.ratingLog||[]).filter(e=>keys.includes(e.day))
 openView('report','Learning report',`
 <div class="row"><div class="muted">${shortDate(keys[0])} – ${shortDate(dayKey())}</div><select id="period" aria-label="Report period">${[7,30,90].map(n=>`<option ${period===n?'selected':''} value="${n}">Last ${n} days</option>`).join('')}</select></div>
 ${tiles(tile('Study time',compact(sum('focus')),focusDays+' active days'),tile('Breaks',compact(sum('rest')),'Timer records'),tile('Quiz attempts',attempts.length,pct(attempts.filter(a=>a.correct).length,attempts.length)+' correct'),tile('Check-ins',checkDays.length,ratings.length+' section ratings'))}
 <div class="paper"><div class="row"><h3>Study rhythm</h3><button data-go="heat" class="border">Heatmap ↗</button></div>
 <div class="rhythm">${logs.map((d,i)=>`<button data-day="${keys[i]}" title="${keys[i]} · ${duration(d.focus)}" style="height:${Math.max(3,100*d.focus/peak)}%"></button>`).join('')}</div>
 <div class="row muted"><span>${shortDate(keys[0])}</span><span>Today</span></div>
 <div class="checkGrid">${metrics.map(([k,label])=>`<div><b>${label} · ${average(keys,k)} / 5</b><div class="dots">${keys.map(d=>`<button data-day="${d}" title="${d} · ${study.days[d]?.[k]||'Unlogged'}" style="background:${heatColors[study.days[d]?.[k]||0]}"></button>`).join('')}</div></div>`).join('')}</div><div class="muted">Averages use logged scores only. Select a day to open its journal.</div></div>
 <small>Current library · Notebooks and study notes</small>
 ${tiles(tile('Rated',pct(total-counts[3],total),(total-counts[3])+' of '+total+' sections'),tile('Quiz score',q.score,q.correct+' of '+q.answered+' answered correctly'),tile('Highlights',list.reduce((a,b)=>a+(b.marks?.length||0),0),list.reduce((a,b)=>a+(b.pins?.length||0),0)+' bookmarks'))}
 <div class="paper"><h3>Understanding</h3><div class="stack">${counts.map((n,i)=>`<i style="flex:${n};background:${tones[i]}"></i>`).join('')}</div>
 <div class="legend">${counts.map((n,i)=>`<span><i style="background:${tones[i]}"></i>${levels[i]||'Unrated'} · ${n}</span>`).join('')}</div>
 <div class="row"><h3>Review list</h3><select id="filter" aria-label="Review list">${['weak','Low','Medium','High','Unrated'].map(k=>`<option value="${k}" ${reviewFilter===k?'selected':''}>${k==='weak'?'Low + Medium':k}</option>`).join('')}</select></div><div id="queue"></div></div>
 <div class="paper"><h3>By notebook</h3>${list.map(b=>{const qs=quizStats([b]);return `<button data-id="${b.id}" class="entry"><b>${esc(b.title)}</b><div class="muted">${allUnits(b.id).filter(u=>u.value===3).length} / ${b.lessons.length} High · Quiz ${qs.correct} correct from ${qs.answered} answered · ${qs.total} questions</div></button>`}).join('')||'No notebooks yet.'}</div>
 <div class="paper"><h3>Journal highlights</h3>${keys.slice().reverse().map(k=>{const d=study.days[k];return d&&fields.some(([f])=>d[f])?`<button data-day="${k}" class="entry"><b>${shortDate(k)}</b>${fields.map(([f,title])=>d[f]?`<div>${title} · ${esc(d[f])}</div>`:'').join('')}</button>`:''}).join('')||'<div class="muted">Your reflections and weak spots will appear here.</div>'}</div>
 <p class="muted">Dated quiz attempts and rating changes are tracked from this update. Current quiz scores include saved answers from earlier versions.</p>`)
 $('#period').onchange=e=>{period=+e.target.value;reportPage()}
 function queue(){
 const rows=units.filter(u=>reviewFilter==='weak'?[1,2].includes(u.value):(levels[u.value-1]||'Unrated')===reviewFilter).sort((a,b)=>a.value-b.value)
 $('#queue').innerHTML=rows.map(u=>`<button class="entry" data-unit="${u.i}" data-book="${u.b.id}"><small>${levels[u.value-1]||'Unrated'} · § ${u.i+1}</small> &nbsp; ${esc(u.title)}<div class="muted">${esc(u.b.title)}</div></button>`).join('')||'<div class="muted">No matching sections. Rate your understanding in Notes or choose another filter.</div>'
 }
 $('#filter').onchange=e=>{reviewFilter=e.target.value;queue()};queue()
}
const heatColors=['#e9ebe3','#d1e4d1','#9dc6aa','#609980','#34735f','#154839']
function heatPage(){
 const today=dayKey(),end=heatEnd||today
 const last=offsetDay(end,(7-dateAt(end).getDay())%7)
 const keys=spanKeys(last,26*7),metric=heatMetric
 let streak=0,best=0,activeDays=0,ms=0
 const cells=keys.map(k=>{
 if(k>end)return '<span></span>'
 const time=daily(k).focus
 ms+=time
 const v=metric==='time'?time:study.days[k]?.[metric]
 if(v){activeDays++;streak++;best=Math.max(best,streak)}else streak=0
 const shade=metric==='time'?(v?[15,30,60,120].filter(t=>v>=t*60000).length+1:0):v||0
 const label=shortDate(k)+' · '+(metric==='time'?duration(v):v?v+' / 5':'Not logged')
 return `<button data-day="${k}" title="${label}" aria-label="${label}" style="background:${heatColors[shade]}"></button>`
 }).join('')
 const months=keys.filter((k,i)=>i%7===0).map((k,i)=>`<span style="grid-column:${i+1}">${dateAt(k).getDate()<8||!i&&dateAt(k).getDate()<16?dateAt(k).toLocaleDateString('en',{month:'short'}):''}</span>`).join('')
 openView('heat','Heatmap',`<div class="row"><div class="group"><button class="border" id="earlier">‹ Earlier</button><button id="latest">Today</button><button class="border" id="later" ${end===today?'disabled':''}>Later ›</button></div>
 <select id="metric" aria-label="Heatmap metric">${[['time','Study time'],...metrics].map(([k,n])=>`<option value="${k}" ${metric===k?'selected':''}>${n}</option>`).join('')}</select></div>
 <div class="paper"><h3>${shortDate(keys[0])} – ${shortDate(end)}</h3>
 <div class="calendar"><div></div><div class="months">${months}</div><div class="weekdays">Mon<span>Tue</span>Wed<span>Thu</span>Fri<span>Sat</span>Sun</div><div class="matrix">${cells}</div></div>
 <div class="legend">${(metric==='time'?['None','<15m','15m+','30m+','1h+','2h+']:['Unlogged',1,2,3,4,5]).map((n,i)=>`<span><i style="background:${heatColors[i]}"></i>${n}</span>`).join('')}</div>
 <div id="dayDetail" class="muted">Hover over a day for details. Click to open the journal.</div></div>
 ${tiles(tile(metric==='time'?'Study time':'Average',metric==='time'?compact(ms):average(keys.filter(k=>k<=end),metric)+' / 5'),tile(metric==='time'?'Study days':'Logged days',activeDays),tile('Best streak',best+' days','Within this view'))}`)
 $('#metric').onchange=e=>{heatMetric=e.target.value;heatPage()}
 $('#earlier').onclick=()=>{heatEnd=offsetDay(keys[0],-1);heatPage()}
 $('#later').onclick=()=>{const k=offsetDay(end,182);heatEnd=k>=today?'':k;heatPage()}
 $('#latest').onclick=()=>{heatEnd='';heatPage()}
 $('.matrix').onmouseover=$('.matrix').onfocusin=e=>{if(e.target.title)$('#dayDetail').textContent=e.target.title}
}
function goalStats(g,today=dayKey()){
 const units=g.scope?allUnits(g.scope):allUnits().filter(u=>u.b.id!=='fa1-course'),total=units.length,high=units.filter(u=>u.value===3).length
 const days=countDays(today,g.date),left=total-high
 const lastWeek=spanKeys(today,7)
 const changes=units.filter(u=>u.value===3&&lastWeek.includes(u.b.confidence[u.i].since||u.b.confidence[u.i].day)).length
 const onTrack=days>0&&changes*days>=left*7
 const minutes=lastWeek.reduce((a,d)=>a+daily(d).focus,0)/60000
 return {total,high,days,left,changes,onTrack,minutes}
}
function goalCard(g){
 const {total,high,days,left,changes,onTrack,minutes}=goalStats(g)
 const scope=g.scope?reportBooks().find(b=>b.id===g.scope)?.title||'Notebook unavailable':'Personal notebooks'
 const state=days<0?'Exam date passed':!days?'Exam day':!total?'Add sections to measure pace':!left?'All sections rated High':onTrack?'On pace':changes?'Below target pace':'Building a baseline'
 const required=days>0&&total?Math.ceil(left/days*10)/10:'—'
 return `<div class="paper"><div class="row"><small>${shortDate(g.date)} · ${state}</small><div class="group"><button data-archive="${g.id}">Archive</button><button class="border" data-edit="${g.id}">Edit</button></div></div><h2>${esc(g.name)}</h2><div class="muted">${esc(scope)}</div>
 ${tiles(tile('Days left',days<0?'Past':days||'Today'),tile('High',high+' / '+total,'Self-rated sections'),tile('Needed daily',required,'Sections before exam'))}
 <progress value="${high}" max="${total||1}"></progress>
 <div>${left} sections below High or unrated · ${changes} newly High in the last 7 days.</div>
 <div class="muted">Current pace · ${(changes/7).toFixed(2)} sections per day. ${days>0&&left&&changes?'At this rate, allow about '+Math.ceil(left*7/changes)+' days.':''}</div>
 <div class="target"><b>Daily study · ${compact(daily(dayKey()).focus)} of ${g.minutes} min</b><progress value="${Math.min(g.minutes,daily(dayKey()).focus/60000)}" max="${g.minutes}"></progress><div class="muted">7-day average · ${Math.round(minutes/7)} min per day across all study sessions</div></div>
 <button data-go="report" class="border">Review sections ↗</button></div>`
}
function goalPage(editId){
 const saved=study.goals||[],goals=saved.filter(x=>!x.archived),g=goals.find(x=>x.id===editId)
 const form=!goals.length||editId
 openView('goals','Goals',`<div class="row"><span class="muted">Plan your revision up to the day before your exam.</span>${form?'':'<button id="addGoal" class="primary">＋ New goal</button>'}</div>
 ${form?`<form class="paper" id="plan"><h3>${g?'Edit goal':'Set an exam goal'}</h3>
 <label>Exam name<input required maxlength="96" id="exam" placeholder="Your learning goal" value="${esc(g?.name||study.profile?.course)}"></label>
 <div class="pair"><label>Exam date<input required type="date" id="deadline" min="${g?.date<dayKey()?g.date:dayKey()}" max="9999-12-31" value="${g?.date||''}"></label><label>Daily study target in minutes<input required type="number" min="1" max="1440" id="minutes" value="${g?.minutes||60}"></label></div>
 <label>Sections to cover<select id="scope"><option value="">Personal notebooks</option>${reportBooks().map(b=>`<option value="${esc(b.id)}" ${g?.scope===b.id?'selected':''}>${esc(b.title)}</option>`).join('')}</select></label>
 <div class="row"><button class="primary">Save goal</button>${goals.length?'<button type="button" id="cancelPlan">Cancel</button>':''}</div></form>`:''}
 ${goals.filter(x=>x!==g).sort((a,b)=>a.date.localeCompare(b.date)).map(goalCard).join('')}
 ${saved.some(x=>x.archived)?'<details class="paper"><summary>Archived goals</summary>'+saved.filter(x=>x.archived).map(x=>`<div class="row"><span>${esc(x.name)} · ${shortDate(x.date)}</span><button data-archive="${x.id}">Restore</button></div>`).join('')+'</details>':''}
 <div class="muted">Pace counts sections currently rated High that reached High in the last seven calendar days. It measures your confidence, not an exam prediction. Time targets use the shared study timer.</div>`)
 if($('#addGoal'))$('#addGoal').onclick=()=>goalPage('new')
 if($('#cancelPlan'))$('#cancelPlan').onclick=()=>goalPage()
 if($('#plan'))$('#plan').onsubmit=async e=>{
 e.preventDefault()
 const name=$('#exam').value.trim()
 if(!name)return notify('Enter an exam name.')
 const plan={id:g?.id||crypto.randomUUID(),name,date:$('#deadline').value,scope:$('#scope').value,minutes:+$('#minutes').value}
 study.goals=[...saved.filter(x=>x!==g),plan]
 if(await persistStudy())goalPage()
 }
}
function profilePage(){
 const p=study.profile||{}
 openView('profile','Profile & settings',`<form class="paper" id="preferences">
 <h3>About you</h3>${photoEditor(p)}<div class="pair"><label>Display name<input id="displayName" maxlength="60" value="${esc(p.name||'')}" placeholder="What should Plum call you?"></label><label>Course or qualification<input id="course" maxlength="96" placeholder="Your course" value="${esc(p.course)}"></label></div>
 <label>Personal study motto<input id="motto" maxlength="120" placeholder="A reminder for your home screen" value="${esc(p.motto)}"></label>
 <h3>Study preferences</h3>
 <div class="pair"><label>New notebooks<select id="prefLang"><option value="english">English</option><option value="original" ${study.language==='original'?'selected':''}>Source language</option></select></label><label>Reading size<select id="fontPref">${Array.from({length:14},(_,i)=>`<option value="${13+i}" ${13+i===(study.fontSize||16)?'selected':''}>${13+i} px</option>`).join('')}</select></label></div>
 <label class="switch"><input id="readReplies" type="checkbox" ${study.aloud===false?'':'checked'}> Speak typed tutor replies</label>
 <label hidden style="display:none"><input id="quietPref" type="checkbox" ${study.quiet===false?'':'checked'}> Do Not Disturb during timed study</label><button class="primary">Save settings</button></form>
 <div class="muted">Local profile · Saved in this browser alongside your study history. Open Voices in a notebook to compare narrators.</div>`)
 const getPhoto=bindPhotoEditor(p.photo)
 $('#preferences').onsubmit=async e=>{
 e.preventDefault()
 const name=$('#displayName').value.trim()
 if(!name&&$('#course').value.trim()||!name&&$('#motto').value.trim())return notify('Add a name if you want Plum to personalise your home screen.')
 const previousProfile=study.profile
 study.profile={name,photo:getPhoto(),course:$('#course').value.trim(),motto:$('#motto').value.trim()}
 study.quiet=$('#quietPref').checked;quietMode();study.aloud=$('#readReplies').checked;study.language=$('#prefLang').value;study.fontSize=+$('#fontPref').value
 if(await persistStudy()){profilePage();notify('Settings saved.')}
 else study.profile=previousProfile
 }
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('button')
 if(!el)return
 const {metric,score,rate,unit,book,edit}=el.dataset
 if(el.dataset.archive){
 const g=study.goals.find(x=>x.id===el.dataset.archive)
 g.archived=!g.archived
 if(await persistStudy())goalPage()
 return
 }
 if(edit)return goalPage(edit)
 if(unit!==undefined){
 if(book==='fa1-course')return readOffline(+unit)
 const b=reportBooks().find(b=>b.id===book)
 if(b){openBook(b);jump(unit+'-0')}
 return
 }
 if(metric){
 const d=study.days[journalDate]??={}
 if(d[metric]===+score)delete d[metric];else d[metric]=+score
 const panel=el.closest('.inset')
 panel.outerHTML=checkIn(d)
 await persistStudy()
 }
 if(rate!==undefined&&current&&!current.deleted){
 const values=current.confidence??={},previous=values[rate]?.value
 const value=previous===+score?0:+score
 const entry={day:dayKey(),value}
 if(value)values[rate]=entry;else delete values[rate]
 ;(current.ratingLog??=[]).push({...entry,index:+rate})
 if(current.fa!=null)document.querySelectorAll('.faBody .rating').forEach(r=>r.outerHTML=ratingRow(current,+rate))
 else el.closest('.rating').outerHTML=ratingRow(current,+rate)
 await save()
 }
})
