'use strict'

const lectureHour = 3600000
const lectureDay = 24 * lectureHour
const lectureDateFormat = new Intl.DateTimeFormat(undefined, {
  weekday:'short', day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'
})
let activeLectureSubject = ''

function progressDuration(ms) {
  const minutes = Math.round(ms / 60000)
  if (!minutes) return 'under a minute'
  if (minutes < 60) return minutes + ' min'
  const hours = Math.round(minutes / 60)
  if (hours < 24) return hours + (hours === 1 ? ' hour' : ' hours')
  const days = Math.floor(hours / 24)
  const rest = hours % 24
  return days + (days === 1 ? ' day' : ' days') + (rest ? ' and ' + rest + (rest === 1 ? ' hour' : ' hours') : '')
}

function lectureSummary(plan, now) {
  const finished = Object.values(plan.lectures).filter(item=>item.completed).sort((a,b)=>a.completed-b.completed)
  const completed = finished.length
  const remaining = plan.total-completed
  const elapsed = completed ? finished[completed-1].completed-plan.started : 0
  const pace = completed >= 2 && elapsed >= 60000 ? elapsed/completed : null
  const finish = pace && remaining ? now+pace*remaining : null
  const paired = []
  for (let i=1; i<completed; i+=2) {
    const last = i===1 ? plan.started : finished[i-2].completed
    paired.push({number:i+1, elapsed:finished[i].completed-last})
  }
  return {finished,completed,remaining,pace,finish,paired}
}

function lectureGraph(plan, summary) {
  const {finished,completed,remaining,finish} = summary
  const end = Math.max(plan.started+1, finish || Date.now(), finished.at(-1)?.completed || 0)
  const horizontal = value => 10+300*Math.max(0,value-plan.started)/(end-plan.started)
  const vertical = count => 104-93*count/plan.total
  let path = 'M10 104'
  finished.forEach((item,i)=>{
    path += ' H'+horizontal(item.completed).toFixed(2)+' V'+vertical(i+1).toFixed(2)
  })
  const latest = horizontal(finished.at(-1)?.completed || plan.started)
  const currentY = vertical(completed)
  const forecast = finish ? `<path d="M${latest} ${currentY} H${horizontal(Date.now())} L310 11" class="lpForecast"/>` : ''
  const percentage = Math.round(completed*100/plan.total)
  return `<div class="lpChart">
    <div class="lpNumbers">
      <div><strong>${completed}</strong><span>Completed</span></div>
      <div><strong>${remaining}</strong><span>Pending</span></div>
      <div><strong>${percentage}%</strong><span>Finished</span></div>
    </div>
    <div class="lpTrack" role="progressbar" aria-label="Lectures completed" aria-valuemin="0" aria-valuemax="${plan.total}" aria-valuenow="${completed}"><span style="width:${percentage}%"></span></div>
    <figure class="lpGraph">
      <figcaption>Completed lectures over time</figcaption>
      <svg viewBox="0 0 320 115" role="img" aria-label="${completed} of ${plan.total} lectures completed${finish ? ', with a projected finish' : ''}">
        <path d="M10 11H310 M10 57H310 M10 104H310" class="lpGridLines"/>
        ${forecast}<path d="${path}" class="lpActual"/><circle cx="${latest}" cy="${currentY}" r="3" class="lpEndpoint"/>
      </svg>
      <div class="lpAxis"><span>Started</span><span>${finish ? 'Estimated finish' : 'Today'}</span></div>
      ${finish ? '<p class="lpLegend">Solid · Completed &nbsp; / &nbsp; Dashed · Estimate</p>' : ''}
    </figure></div>`
}

function lecturePaceView(summary) {
  const {pace,finish,remaining,paired} = summary
  const pairList = paired.map((pair,i)=>`<li><span>${i===0?'First 2':'Next 2'} · ${pair.number} completed</span><strong>${progressDuration(pair.elapsed)}</strong></li>`).join('')
  const prediction = !remaining ? 'All lectures complete. Nice work!'
    : finish ? `About ${progressDuration(pace*remaining)} to go` : 'Your finish estimate is warming up'
  return `<section class="lpPace">
    <h3>${prediction}</h3>
    ${remaining?'<button id="specificDeadline" class="primary" type="button">Specific deadline</button>':''}
    <p>${finish ? `Estimated finish · ${esc(lectureDateFormat.format(finish))}` : remaining ? 'Log two lectures with some elapsed time to see a finish estimate.' : 'Your full lecture list is checked off.'}</p>
    ${pace ? `<p><strong>${progressDuration(pace)} per lecture</strong> on average, from your subject start to the latest completion. The remaining lectures are projected from today at that same pace.</p>` : ''}
    ${pairList ? `<details ${paired.length<=3?'open':''}><summary>Progress in pairs</summary><ol>${pairList}</ol></details>` : ''}
  </section>`
}

function planProgressPage(id=activeLectureSubject,picked) {
  const plans = study.lecturePlans || []
  const plan = plans.find(item=>item.id===id) || plans[0]
  activeLectureSubject = plan?.id || ''
  current = null
  route = 'lecture-progress'
  const summary = plan ? lectureSummary(plan,Date.now()) : null
  const options = plans.map(item=>`<option value="${esc(item.id)}"${item===plan?' selected':''}>${esc(item.subject)}</option>`).join('')
  show(`<section id="lectureProgress">
    <header class="lpWelcome"><div><small>Little steps count</small><h1>Progress</h1><p>Give each subject a finish line. Check off lectures as you go.</p><div class="transferTools"><button type="button" class="border" id="exportToPhone">Export my data</button></div></div><img src="fruit.png" alt=""></header>
    <div class="lpActions">${plan ? `<label>Subject<select id="lpSubjectPicker">${options}</select></label>` : ''}<button type="button" class="primary" id="lpAddPlan">＋ Add subject</button></div>
    ${plan ? `<section class="lpSubject">
      <header class="lpSubjectTitle"><div><h2>${esc(plan.subject)}</h2><p>✦ Progress started on ${esc(lectureDateFormat.format(plan.started))}</p></div><button type="button" class="border" id="lpEditPlan">Edit subject</button></header>
      <div class="lpFeatureRow">${plumOrchard(plan,summary,picked)}<div><div class="lpOverview">${lectureGraph(plan,summary)}${lecturePaceView(summary)}</div></div></div>${lectureRoutine(plan,summary)}
      <section class="lpChecklist"><h3>Lecture checklist</h3><p>Tap a box to log a lecture or see its details.</p>
        <div class="lpBoxGrid">${Array.from({length:plan.total},(_,i)=>{
          const item = plan.lectures[i]
          const checked = Boolean(item?.completed)
          const title = 'Lecture '+(i+1)+(item?.title ? ' · '+item.title : '')
          return `<button type="button" role="checkbox" aria-checked="${checked}" aria-label="${esc(title)}" title="${esc(title)}" data-lecture="${i}">
            <span class="lpCheck" aria-hidden="true">${checked?'✓':''}</span><b>${i+1}</b></button>`
        }).join('')}</div></section>
    </section>` : '<section class="lpEmpty"><h2>Ready for lecture one?</h2><p>Add a subject and enter your total number of lectures. Plum will make a checklist for you.</p></section>'}
    <dialog id="lpDialog" aria-labelledby="lpDialogTitle"></dialog>
  </section>`)
  const root = $('#lectureProgress')
  const picker = $('#lpSubjectPicker')
  if (picker) picker.onchange = () => planProgressPage(picker.value)
  $('#exportToPhone').onclick=async()=>{
    try{
      const [studyData,libraryData]=await Promise.all([native('readStudy'),native('read')])
      const payload=JSON.stringify({format:'plum-transfer',version:1,exportedAt:new Date().toISOString(),study:JSON.parse(studyData||'{}'),books:JSON.parse(libraryData||'[]')})
      await native('exportPlum',payload)
      notify('Saved a local copy. Keep your export private.')
    }catch{notify('Could not export Plum data.')}
  }
  $('#lpAddPlan').onclick = () => openLecturePlanDialog()
  if (plan) {
    $('#specificDeadline')?.addEventListener('click',()=>openSpecificDeadline(plan,summary))
    $('#lpEditPlan').onclick = () => openLecturePlanDialog(plan)
    root.querySelector('.lpBoxGrid').onclick = e => {
      const button = e.target.closest('[data-lecture]')
      if (button) openLectureDetails(plan,Number(button.dataset.lecture))
    }
  }
}

function lectureInputDate(time) {
  if (!time) return ''
  const date = new Date(time)
  return dayKey(date)+'T'+String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0')
}

function lectureDialog(title, content, handler, pending) {
  const dialog = $('#lpDialog')
  dialog.innerHTML = `<form><header><h2 id="lpDialogTitle">${esc(title)}</h2><button type="button" data-dismiss class="border" aria-label="Close">×</button></header>
    ${content}<p class="lpError" role="alert"></p>
    <footer>${pending ? '<button type="button" class="border" data-pending>Mark pending</button>' : ''}<button type="submit" class="primary">${pending ? 'Save changes' : 'Save'}</button></footer></form>`
  const form = dialog.querySelector('form')
  dialog.querySelector('[data-dismiss]').onclick = () => dialog.close()
  dialog.oncancel = event => { if (form.dataset.saving) event.preventDefault() }
  async function submit(makePending=false) {
    if (form.dataset.saving) return
    const error = form.querySelector('.lpError')
    error.textContent = ''
    form.dataset.saving = 'true'
    const buttons = Array.from(form.querySelectorAll('button'))
    buttons.forEach(button=>button.disabled=true)
    try { await handler(new FormData(form),makePending) }
    catch(e) { error.textContent = e.message }
    finally { delete form.dataset.saving; buttons.forEach(button=>button.disabled=false) }
  }
  form.onsubmit = event => { event.preventDefault();submit() }
  if (pending) dialog.querySelector('[data-pending]').onclick = () => submit(true)
  dialog.showModal()
}

async function saveLecturePlan(next, id, picked) {
  const previous = study.lecturePlans
  study.lecturePlans = next
  if (!await persistStudy()) {
    study.lecturePlans = previous
    throw Error('Could not save. Check the available storage and try again.')
  }
  const dialog = $('#lpDialog')
  if (!dialog) return
  dialog.close()
  planProgressPage(id,picked)
  if (Number.isInteger(picked)) {
    const orchard = $('.lpOrchard')
    if (orchard) orchard.scrollIntoView({block:'nearest',behavior:'instant'})
  }
}

function openLecturePlanDialog(plan) {
  const started = plan?.started || Date.now()
  const numberFloor = plan ? Math.max(1,...Object.keys(plan.lectures).map(index=>Number(index)+1)) : 1
  lectureDialog(plan ? 'Edit subject' : 'Add a subject',`
    <label>Subject<input name="subject" required maxlength="100" placeholder="e.g. Financial Accounting" value="${esc(plan?.subject)}"></label>
    <label>Total lectures<input name="total" type="number" inputmode="numeric" required min="${numberFloor}" max="1000" step="1" placeholder="36" value="${plan?.total || ''}"></label>
    ${numberFloor>1 ? `<p class="lpHint">You have an entry at lecture ${numberFloor}, so the total must be at least ${numberFloor}.</p>` : ''}
    <label>Progress started on<input name="started" type="datetime-local" required value="${lectureInputDate(started)}"></label>
    <label>Finish by <span>(optional)</span><input name="deadline" type="datetime-local" value="${lectureInputDate(plan?.deadline)}"></label>
    <label>Average minutes per lecture <span>(for the deadline routine)</span><input name="average" type="number" inputmode="numeric" min="1" max="1440" step="1" placeholder="e.g. 45" value="${plan?.averageMinutes || ''}"></label>`,
    async fields => {
      const subject = fields.get('subject').trim()
      const total = Number(fields.get('total'))
      const date = new Date(fields.get('started')).getTime()
      const deadline = fields.get('deadline') ? new Date(fields.get('deadline')).getTime() : null
      const averageMinutes = Number(fields.get('average')) || null
      if (deadline && deadline<=date) throw Error('Set the deadline after the subject start.')
      if (deadline && !averageMinutes) throw Error('Enter the average minutes per lecture to get your routine.')
      if (!subject) throw Error('Enter a subject name.')
      if (!Number.isInteger(total)||total<numberFloor||total>1000) throw Error('Enter a valid lecture count.')
      if (!Number.isFinite(date)||date>Date.now()) throw Error('Choose a start time in the past.')
      if (Object.values(plan?.lectures || {}).some(item=>item.completed && item.completed<date)) {
        throw Error('Choose a start time on or before your earliest lecture completion.')
      }
      const next = {...plan,id:plan?.id || crypto.randomUUID(),subject,total,started:date,deadline,averageMinutes,lectures:plan?.lectures || {}}
      const plans = study.lecturePlans || []
      await saveLecturePlan(plan ? plans.map(item=>item.id===plan.id ? next : item) : [...plans,next],next.id)
    })
}

function openLectureDetails(plan, index) {
  const item = plan.lectures[index]
  lectureDialog('Lecture '+(index+1),`
    <p class="lpHint">${item?.completed ? '✓ Completed · '+esc(lectureDateFormat.format(item.completed)) : 'Pending · Save a title to check off this lecture.'}</p>
    <label>Lecture title<input name="title" required maxlength="160" placeholder="e.g. The accounting equation" value="${esc(item?.title)}"></label>
    <label>Lecture start <span>(optional)</span><input type="datetime-local" name="start" value="${lectureInputDate(item?.start)}"></label>
    <label>Lecture end <span>(optional)</span><input type="datetime-local" name="end" value="${lectureInputDate(item?.end)}"></label>
    <p class="lpHint">If you enter an end time, Plum uses it as the completion time. Otherwise Plum uses the time you first check it off.</p>`,
    async (fields,makePending) => {
      const lectures = {...plan.lectures}
      if (makePending) lectures[index] = {...item,completed:null}
      else {
        const title = fields.get('title').trim()
        const start = fields.get('start') ? new Date(fields.get('start')).getTime() : null
        const end = fields.get('end') ? new Date(fields.get('end')).getTime() : null
        const now = Date.now()
        const completed = end || (!item?.end && item?.completed) || now
        if (!title) throw Error('Enter the lecture title.')
        if (completed>now) throw Error('Completion cannot be in the future.')
        if (start && start>completed) throw Error('The lecture start must be before its completion.')
        if (completed<plan.started) throw Error('Completion is before the subject start. Edit the subject start first.')
        lectures[index] = {title,start,end,completed}
      }
      await saveLecturePlan(study.lecturePlans.map(other=>other.id===plan.id ? {...plan,lectures} : other),plan.id,!makePending && !item?.completed ? index : undefined)
    }, Boolean(item?.completed))
}

function openSpecificDeadline(plan,summary) {
  lectureDialog('Specific deadline',`
    <p class="lpHint">${summary.remaining} pending · Completed lectures are excluded.</p>
    <label>Average minutes per pending lecture<input name="average" required type="number" min="1" max="1440" step="1" value="${plan.averageMinutes||''}" placeholder="45"></label>
    <label>Finish by (local date and time)<input name="deadline" required type="datetime-local" value="${lectureInputDate(plan.deadline)}"></label>
    <div id="deadlinePreview" aria-live="polite"></div>`,async fields=>{
      const deadline=new Date(fields.get('deadline')).getTime()
      const averageMinutes=Number(fields.get('average'))
      if(!(deadline>Math.max(Date.now(),plan.started))) throw Error('Choose a future time after the start of this subject.')
      await saveLecturePlan(study.lecturePlans.map(p=>p.id===plan.id?{...p,deadline,averageMinutes}:p),plan.id)
    })
  const form=$('#lpDialog form')
  form.oninput=()=>{
    const deadline=new Date(form.elements.deadline.value).getTime()
    const averageMinutes=form.elements.average.valueAsNumber
    $('#deadlinePreview').innerHTML=deadline && form.elements.average.validity.valid
      ? lectureRoutine({deadline,averageMinutes},summary)
      : '<p class="lpHint">Enter both values to see your daily study time.</p>'
  }
  form.oninput()
}
