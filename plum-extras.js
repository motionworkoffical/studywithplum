'use strict'

function expandedPalette(render) {
  const names = Object.keys(colors)
  return names.slice(0,6).map(render).join('') +
    `<details class="morePalette"><summary>More colours</summary><div class="extraSwatches">${names.slice(6).map(render).join('')}</div></details>`
}

let definitionTopicFilter = ''
function definitionTopicOptions(selected='', all=false) {
  const top = all ? '<option value="">All topics</option><option value="untagged">No topic</option>'
    : '<option value="">No topic</option>'
  return top+(study.definitionTopics || []).map(topic=>
    `<option value="${esc(topic.id)}" ${selected===topic.id?'selected':''}>${esc(topic.title)}</option>`).join('')
}

function topicBook(){
 return '<svg viewBox="0 0 32 32" width="29" height="29" aria-hidden="true"><path fill="#542440" d="M4 6Q4 3 8 3H27V28H8Q4 28 4 24Z"/><path fill="#ffebbf" d="M8 22H26V26H8Q4 24 8 22"/><path fill="#914569" d="M9 3H28V21H9Z"/><path stroke="#f2cb84" fill="none" d="M11 5H26V19H11ZM6 7H8M6 17H8"/><path fill="#ffe1a2" d="M18 8L21 12L18 16L15 12Z"/></svg>'
}
function definitionMetadata(){
 return `<div class="defComposeTop"><div id="draftDetails" hidden>
 <label>Topic for the next definition<select id="newDefTopic">${definitionTopicOptions()}</select></label></div>
 <button type="button" id="openDefTopics" class="topicWardrobe" aria-label="Open topic bookshelf">
 <strong>Topics</strong><span class="miniShelf">Open</span></button></div>`
}
let wardrobeSaving=false
function openDefinitionTopics({onCreate,onOpen}){
 const dialog=$('#definitionTopics'),details=$('#draftDetails'),home=details.parentNode
 const colours=['#74365c','#24635e','#94412f','#304f79','#80541b','#574681','#9a425d','#396038']
 dialog.innerHTML=`<div class="topicCloset bookRoom">
 <header><h2>Topics</h2><button type="button" data-remove>Delete topic</button><button type="button" class="border" data-exit aria-label="Close bookshelf">×</button></header>
 <div class="bookShelves"></div>
 <form hidden class="shelfForm"><label>New topic<input required maxlength="75" name="topic" autocomplete="off"></label><button class="primary">Add topic</button></form>
 <div hidden class="deletePrompt"><p></p><button type="button" data-cancel>Cancel</button><button type="button" class="primary" data-confirm>Delete topic</button></div>
 <p role="status"></p></div>`
 const q=s=>dialog.querySelector(s),shelf=q('.bookShelves'),form=q('form'),prompt=q('.deletePrompt'),status=q('[role=status]')
 q('.bookRoom').append(details)
 details.hidden=false
 dialog.onclose=()=>{details.hidden=true;home.append(details);dialog.onclose=null}
 dialog.oncancel=e=>{if(wardrobeSaving)e.preventDefault()}
 q('[data-exit]').onclick=()=>{if(!wardrobeSaving)dialog.close()}
 let deleting=false,selected=null
 function draw(){
   const topics=study.definitionTopics||[]
   const columns=matchMedia('(max-width:560px)').matches?1:matchMedia('(max-width:800px)').matches?2:3
   const stacks=Math.ceil((topics.length+1)/(columns*5))*columns
   q('[data-remove]').disabled=!topics.length
   q('[data-remove]').textContent=deleting?'Done':'Delete topic'
   status.textContent=deleting?'Choose a book to delete.':''
   form.hidden=prompt.hidden=true
   shelf.innerHTML=Array.from({length:stacks},(_,j)=>'<div class="bookPile">'+Array.from({length:5},(_,k)=>{
     const i=j*5+k,t=topics[i]
     return `<button type="button" class="shelfBook ${t?'filled':'vacant'}" data-slot="${i}" style="--cloth:${t?colours[i%colours.length]:'#b6aa98'}" title="${t?esc(t.title):'Add topic'}" ${!t&&deleting?'disabled':''}><span>${t?(deleting?'− ':'')+esc(t.title):'＋ Add topic'}</span></button>`
   }).join('')+'</div>').join('')
 }
 q('[data-remove]').onclick=()=>{if(!wardrobeSaving){deleting=!deleting;draw()}}
 q('[data-cancel]').onclick=()=>{if(!wardrobeSaving){deleting=false;draw()}}
 shelf.onclick=e=>{
   const b=e.target.closest('[data-slot]')
   if(!b||wardrobeSaving)return
   selected=study.definitionTopics?.[Number(b.dataset.slot)]
   status.textContent=''
   if(!selected){form.hidden=false;form.elements.topic.focus();return}
   if(deleting){
     prompt.hidden=false
     q('.deletePrompt p').textContent='Delete “'+selected.title+'”? Definitions stay in Bookmarks. Written pages move to My Notebook.'
     q('[data-cancel]').focus()
   }else{dialog.close();onOpen(selected.id)}
 }
 async function commit(next,removed){
   if(wardrobeSaving)return false
   wardrobeSaving=true
   const before=study.definitionTopics
   const linked=removed?(study.definitions||[]).filter(d=>d.topic===removed.id):[]
   const chapter=removed?.chapter
   const keep=chapter && chapterSheets(chapter).some(page=>page.blocks.some(b=>b.image||b.text?.trim()))
   if(keep)manualNotebook().pages.push(chapter)
   study.definitionTopics=next
   linked.forEach(d=>d.topic='')
   try{
     if(!await persistStudy())throw Error()
     return true
   }catch{
     if(keep)manualNotebook().pages=manualNotebook().pages.filter(p=>p!==chapter)
     study.definitionTopics=before
     linked.forEach(d=>d.topic=removed.id)
     status.textContent='Could not save. Please try again.'
     return false
   }finally{wardrobeSaving=false}
 }
 q('[data-confirm]').onclick=async()=>{
   if(!selected||!deleting||wardrobeSaving)return
   const removed=selected
   if(await commit(study.definitionTopics.filter(t=>t.id!==removed.id),removed)){
     onCreate($('#newDefTopic').value===removed.id?'':$('#newDefTopic').value)
     deleting=false;draw();status.textContent='Topic deleted. Definitions kept.'
   }
 }
 form.onsubmit=async e=>{
   e.preventDefault()
   const title=form.elements.topic.value.trim(),topics=study.definitionTopics||[]
   if(!title||topics.some(t=>t.title.toLowerCase()===title.toLowerCase())){
     status.textContent=title?'That topic already exists.':'Enter a topic name.';return
   }
   const topic={id:crypto.randomUUID(),title}
   if(await commit([...topics,topic])){
     onCreate(topic.id);form.reset();draw()
     shelf.querySelector('[data-slot="'+topics.length+'"]').focus()
   }
 }
 draw();dialog.showModal()
}

function openDefinitionLink(def, refresh) {
  const dialog=$('#definitionTopics')
  dialog.innerHTML=`<div class="topicCloset topicLink">
    <header><h2>Link a topic</h2><button type="button" class="border" data-close-link aria-label="Close topic picker">×</button></header>
    <p>Choose an existing topic or type a new one for this definition.</p>
    <form>
      <label>Topic<select name="topic">${definitionTopicOptions(def.topic)}</select></label>
      <label>New topic <small>optional</small><input name="newTopic" maxlength="75" placeholder="Type a topic name"></label>
      <button type="submit" class="primary">Save link</button><p role="status"></p>
    </form></div>`
  dialog.querySelector('[data-close-link]').onclick=()=>{if(!wardrobeSaving) dialog.close()}
  dialog.oncancel=event=>{if(wardrobeSaving) event.preventDefault()}
  const form=dialog.querySelector('form')
  form.onsubmit=async event=>{
    event.preventDefault()
    if(wardrobeSaving) return
    const before=study.definitionTopics || []
    const previousTopic=def.topic
    const label=form.elements.newTopic.value.trim()
    const existing=before.find(topic=>topic.title.toLowerCase()===label.toLowerCase())
    const topic=label && !existing ? {id:crypto.randomUUID(),title:label} : existing
    if (topic && !existing) study.definitionTopics=[...before,topic]
    def.topic=topic?.id || form.elements.topic.value
    wardrobeSaving=true
    form.querySelector('button').disabled=true
    try {
      if(!await persistStudy()) {
        if(keep)manualNotebook().pages=manualNotebook().pages.filter(p=>p!==chapter)
     study.definitionTopics=before
        def.topic=previousTopic
        form.querySelector('[role=status]').textContent='Could not save the link.'
        return
      }
      dialog.close()
      refresh()
    } finally {
      wardrobeSaving=false
      form.querySelector('button').disabled=false
    }
  }
  dialog.showModal()
  form.elements.topic.focus()
}

function renderSavedDefinition(d,i) {
  const topic = (study.definitionTopics || []).find(x=>x.id===d.topic)
  return `<article class="entry savedDefinition">
    <div class="defEntryHead"><div>
      ${d.title ? `<h4>${esc(d.title)}</h4>` : ''}
      <small>${esc(d.date)}${topic ? ' · '+esc(topic.title) : ''}</small>
    </div>
    <div class="definitionActions"><button type="button" data-def="${i}">${d.hidden?'Restore':'Archive'}</button><button type="button" class="defBook" data-assign-topic="${i}" title="${topic?'Change topic':'Link a topic'}" aria-label="${topic?'Change topic':'Link a topic'}">${topicBook()}</button></div></div>
    <div class="defText" data-ink="d${esc(d.id ??= crypto.randomUUID())}">${esc(d.text)}</div>
</article>`
}

function lectureRoutine(plan, summary, now=Date.now()) {
  if (!plan.deadline || !plan.averageMinutes || !summary.remaining) return ''
  const available = plan.deadline-now
  const required = summary.remaining*plan.averageMinutes*60000
  const heading = available>0 ? 'Your deadline routine' : 'Your deadline has passed'
  const target = available>0 ? required/available*lectureDay : null
  const remainingDays = Math.ceil(available/lectureDay)
  const lectureRate = available>0 ? summary.remaining*lectureDay/available : null
  const perDay = lectureRate ? new Intl.NumberFormat(undefined,{maximumFractionDigits:1}).format(lectureRate) : ''
  const urgent = available>0 && required>available
  const dailyTime = value => {
    const minutes=Math.ceil(value/60000)
    const hours=Math.floor(minutes/60)
    return (hours ? hours+'h' : '')+(hours && minutes%60 ? ' ' : '')+(minutes%60 ? (minutes%60)+'m' : '')
  }
  const suggested = available>0 && !urgent && remainingDays>1
    ? Math.min(summary.remaining,Math.ceil(lectureRate)) : 0
  return `<section class="lpRoutine"><div><small>Deadline plan</small><h3>${heading}</h3><p>Aim for ${esc(lectureDateFormat.format(plan.deadline))} · ${plan.averageMinutes} min per lecture</p></div>
    ${available<=0 ? '<p>Open Specific deadline to set a new deadline.</p>'
      : urgent ? `<p><strong>This deadline is too tight.</strong> You need ${dailyTime(required)} of lecture time and have only ${dailyTime(available)} left. Move the deadline or update the average duration.</p>`
      : available<=lectureDay ? `<p>Complete <strong>${summary.remaining} ${summary.remaining===1?'lecture':'lectures'} in about ${dailyTime(required)}</strong> before your deadline. That leaves ${dailyTime(available-required) || 'no extra time'}${available>required?' for breaks or extra time':''}.</p>`
      : `<div class="lpRoutineTarget"><b>${dailyTime(target)} a day</b><span>${perDay} lectures per day on average</span></div>
        <p>Start with ${suggested} ${suggested===1?'lecture':'lectures'} in about ${dailyTime(suggested*plan.averageMinutes*60000)}. Plum adjusts your daily target as you check off more.</p>`}
  </section>`
}

function orchardPoint(index,total) {
  const angle=index*2.399963229728653
  const spread=Math.sqrt((index+.5)/total)
  return [177+Math.cos(angle)*120*spread,181+Math.sin(angle)*77*spread]
}

function plumOrchard(plan,summary,picked) {
  const moving=Number.isInteger(picked)
  const radius=Math.max(2.1,Math.min(10.5,66/Math.sqrt(plan.total)))
  const fruit=Array.from({length:plan.total},(_,index)=>{
    if(plan.lectures[index]?.completed) return ''
    const [x,y]=orchardPoint(index,plan.total)
    return `<use href="#plumFruit" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${radius.toFixed(2)})"/>`
  }).join('')
  const basket=Array.from({length:Math.min(summary.completed,16)},(_,index)=>
    `<use href="#plumFruit" transform="translate(${393+index%6*10} ${354-Math.floor(index/6)*7}) scale(6)"/>`).join('')
  const [x,y]=moving ? orchardPoint(picked,plan.total) : [0,0]
  return `<figure class="lpOrchard">
    <svg class="${moving?'lpPicking':''}" viewBox="0 0 480 425" role="img" aria-label="Plum Orchard, ${summary.remaining} plums on the tree and ${summary.completed} harvested">
      <defs>
        <linearGradient id="orchardSky" x2="0.34" y2="1"><stop stop-color="#fce8c7"/><stop offset="1" stop-color="#fff8e9"/></linearGradient>
        <linearGradient id="orchardLeaf" x2="0.4" y2="1"><stop stop-color="#ccdea9"/><stop offset=".54" stop-color="#aabf82"/><stop offset="1" stop-color="#78965b"/></linearGradient>
        <linearGradient id="orchardBark"><stop stop-color="#754c36"/><stop offset=".5" stop-color="#aa7351"/><stop offset="1" stop-color="#724735"/></linearGradient>
        <linearGradient id="orchardSkin" x2="0.7" y2="1"><stop stop-color="#b571a5"/><stop offset=".48" stop-color="#7d4186"/><stop offset="1" stop-color="#4c275e"/></linearGradient>
        <linearGradient id="orchardDenim" x2=".4" y2="1"><stop stop-color="#9e80a6"/><stop offset="1" stop-color="#674c79"/></linearGradient>
        <linearGradient id="orchardGround" x2="0" y2="1"><stop stop-color="#e4edc5"/><stop offset="1" stop-color="#bad098"/></linearGradient>
        <linearGradient id="orchardFace"><stop stop-color="#e9af84"/><stop offset="1" stop-color="#cf876c"/></linearGradient>
        <path id="orchardLetterArc" d="M28 104Q175-8 324 102"/>
        <g id="plumFruit"><path d="M-.05-.76Q-.2-1.37.08-1.54" fill="none" stroke="#604432" stroke-width=".15"/><path d="M0-.93Q.13-1.43.79-1.32Q.63-.94 0-.93" fill="#446548"/><ellipse rx=".84" ry="1" fill="url(#orchardSkin)" stroke="#4a2856" stroke-width=".06"/><path d="M-.52-.38Q-.5-.65-.22-.73" fill="none" stroke="#f8c4df" stroke-width=".14" stroke-linecap="round"/><path d="M.2.7Q.66.47.62-.05" stroke="#552b62" stroke-width=".07" fill="none"/></g>
      </defs>
      <rect width="480" height="425" rx="21" fill="url(#orchardSky)"/>
      <circle cx="409" cy="77" r="34" fill="#f4bd67" opacity=".84"/>
      <path d="M319 94q16-21 34-6 15-13 37 5m-18 27q21-12 43-4" stroke="#fff7e1" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M0 329Q68 277 154 320t169-7q80-48 157 2v110H0Z" fill="#d5e2bc"/>
      <path d="M0 359Q86 333 178 369t166-8q85-31 136-6v70H0Z" fill="url(#orchardGround)"/>
      <path d="M0 406q105-43 202-17t278-14" fill="none" stroke="#f6e8bc" stroke-width="18"/>
      <ellipse cx="169" cy="377" rx="118" ry="16" fill="#75814e" opacity=".23"/>
      <path d="M128 369c38-39 38-106 29-156l27-5c11 52 2 128 43 162-41-13-55 2-99-1Z" fill="url(#orchardBark)" stroke="#744b3a" stroke-width="3"/>
      <path d="M174 299q-11-63-51-79m57 57q13-42 56-60m-63 124q-18 16-23 27m35-51q7 36 19 47" fill="none" stroke="#754b39" stroke-width="8" stroke-linecap="round"/>
      <path d="M32 184q-15-43 39-58 1-39 56-36 25-30 67-10 46-13 71 26 47 4 48 44 33 30 9 66-8 34-55 38-23 32-73 18-35 26-73 2-48 11-73-24-37-9-38-40-15-17 2-26Z" fill="url(#orchardLeaf)" stroke="#789260" stroke-width="3"/>
      <path d="M41 164q21-30 63-23 20-45 75-31 26-23 63 4m-194 91q5 28 44 31m125 18q25 3 49-21m-102 12q22 13 39 12" fill="none" stroke="#77925c" stroke-width="5" opacity=".43" stroke-linecap="round"/>
      <path d="M57 139q36-14 55 1m15-32q21-9 50 1m66 22q26-5 45 14" stroke="#e5ebbc" fill="none" stroke-width="5" opacity=".6" stroke-linecap="round"/>
      ${fruit}
      <text fill="#5d354c" font-family="Georgia,serif" font-weight="700" font-style="italic" font-size="32" letter-spacing=".9"><textPath href="#orchardLetterArc" startOffset="50%" text-anchor="middle">Plum Orchard</textPath></text>
      <ellipse cx="374" cy="394" rx="84" ry="13" fill="#778957" opacity=".26"/>
      <g class="orchardFarmer" transform="translate(-42 -46) scale(1.12)">
        <path d="M326 350h30l-2 41h-36zm38 0h26l8 40h-33z" fill="#684c78" stroke="#4f385d" stroke-width="3"/>
        <path d="M328 379q11 4 26 0v16h-43q-5-12 17-16m41 0q13 4 24 0 17 4 16 16h-39z" fill="#754738" stroke="#52332f" stroke-width="3"/>
        <path d="M337 247h32v46h-32z" fill="url(#orchardFace)"/>
        <path d="M319 269q36-23 73 4 17 22 6 47l-15-3-1 51h-57l2-55-20 4q-9-20 12-48Z" fill="#fff0c6" stroke="#ba855e" stroke-width="2"/>
        <path d="M325 275v31m54-31v31m-54-8h58v68h-58z" fill="url(#orchardDenim)" stroke="#6c517b" stroke-width="5" stroke-linejoin="round"/>
        <path d="M342 315h24v17l-12 6-12-6z" fill="#b597b9" stroke="#5f476b" stroke-width="2"/>
        <path d="M334 299v57m38-58v59" stroke="#d2b8cf" stroke-width="1.2" stroke-dasharray="2 3"/>
        <circle cx="329" cy="300" r="4" fill="#f3d397"/><circle cx="378" cy="300" r="4" fill="#f3d397"/>
        <path d="M322 302q-13 19 13 34" stroke="#d59370" stroke-width="14" stroke-linecap="round" fill="none"/>
        <path d="M311 204q-1-45 42-47 45 0 45 55l-10 24-66-4z" fill="#754934"/>
        <ellipse cx="319" cy="223" rx="9" ry="12" fill="#d89673"/><ellipse cx="390" cy="221" rx="9" ry="12" fill="#d89673"/>
        <path d="M322 205q33 3 64-7l1 27q-2 31-33 36-29-4-32-32z" fill="url(#orchardFace)" stroke="#b6795c" stroke-width="1.5"/>
        <path d="M307 202q-8-9 14-14l7-29q28-16 56-2l7 29q25 1 24 11-16 18-108 5Z" fill="#deac66" stroke="#a6724d" stroke-width="3"/>
        <path d="M321 188q35 6 69-2l-2 8q-31 8-66 1z" fill="#88543c"/>
        <path d="M324 174q23-14 54-12m-67 37q36 8 88 0" stroke="#f6cd8d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <path d="M331 214q6-5 13-1m21 0q8-5 14-2" stroke="#6b4439" stroke-width="2.6" stroke-linecap="round" fill="none"/>
        <ellipse cx="340" cy="221" rx="3.4" ry="4.6" fill="#483039"/><ellipse cx="372" cy="220" rx="3.4" ry="4.6" fill="#483039"/>
        <ellipse cx="332" cy="235" rx="6.4" ry="3.4" fill="#d97d73" opacity=".7"/><ellipse cx="380" cy="233" rx="6.4" ry="3.4" fill="#d97d73" opacity=".7"/>
        <path d="M354 221q-5 11 0 10m-9 9q9 11 20-1" stroke="#7d493f" stroke-width="2" stroke-linecap="round" fill="none"/>
        <g class="lpFarmerArm"><path d="M387 287q13 13 15 37l17 14" stroke="#d99571" stroke-width="15" fill="none" stroke-linecap="round"/><ellipse cx="421" cy="338" rx="10" ry="8" fill="#e8aa7d" stroke="#ba7d62" stroke-width="1.5"/></g>
      </g>
      <g>
        <path d="M385 360q-1-30 31-30t32 30" fill="none" stroke="#a9714a" stroke-width="5"/>
        ${basket}
        <path d="M380 356h75l-8 31q-28 12-60 0Z" fill="#ca9c63" stroke="#a47149" stroke-width="3"/>
        <path d="M381 357h73m-70 9h67m-64 9h62m-60 9h56m-56-27 9 31m5-31 5 34m7-34v34m11-34-4 34m16-34-8 31" stroke="#efd1a0" stroke-width="2.8" fill="none"/>
      </g>
      ${moving?`<g transform="translate(${x} ${y})"><g class="lpFlyingFruit" style="--orchard-x:${416-x}px;--orchard-y:${352-y}px"><use href="#plumFruit" transform="scale(14)"/></g></g><g class="orchardSpark" transform="translate(450 323)"><path d="M0-12V12M-12 0h24m-20-8 16 16m-16 0 16-16" stroke="#ae7752" stroke-width="2" stroke-linecap="round"/></g>`:''}
      <path d="M29 387q2-8 5-11m8 16q-1-8 3-12m219 13q-1-9 6-14m-14 17q-3-9-5-11m201 19q0-7 6-13" stroke="#748c53" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    </svg>
    <figcaption class="orchardStats">
      <div><b>${summary.completed}</b><span>Picked</span></div><div><b>${summary.remaining}</b><span>On the tree</span></div>
      <p>${summary.remaining?'Finish a lecture to harvest a plum.':'Every plum is in the basket.'}</p>
    </figcaption>
  </figure>`
}
