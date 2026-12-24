'use strict'
const sampleScenario='Started business with capital $50,000; bought van $12,000 cash; bought goods on credit from Ali $8,000; sold goods for cash $6,000; paid rent $500 cash; closing inventory $4,000.'
function panda(side){
 return `<button type="button" class="panda" aria-label="Talk to panda accountant"><svg viewBox="0 0 224 157" aria-hidden="true">
 <path fill="#674951" d="M31 128V91Q30 76 45 76H146Q161 76 161 91V128"/>
 <g fill="#302838"><ellipse cx="95" cy="110" rx="49" ry="41"/><circle cx="54" cy="34" r="19"/><circle cx="133" cy="34" r="19"/></g>
 <g transform="rotate(${side?6:-5} 95 59)"><path fill="#fffdf6" stroke="#302838" stroke-width="2.2" d="M43 61Q46 14 95 16Q144 15 147 61C154 115 36 115 43 61"/>
 <g fill="#302838"><ellipse cx="71" cy="60" rx="14" ry="18" transform="rotate(29 71 60)"/><ellipse cx="119" cy="60" rx="14" ry="18" transform="rotate(-29 119 60)"/><ellipse cx="95" cy="71" rx="5" ry="3"/></g>
 <g fill="white"><circle cx="75" cy="60" r="3"/><circle cx="115" cy="60" r="3"/></g><g fill="#ffbdab"><ellipse cx="59" cy="76" rx="8" ry="4"/><ellipse cx="131" cy="76" rx="8" ry="4"/></g>
 <g fill="none" stroke="#b28139" stroke-width="2"><circle cx="70" cy="63" r="18"/><circle cx="120" cy="63" r="18"/><path d="M88 64Q95 60 102 64"/></g>
 <path d="M89 77q6 6 12 0" fill="none" stroke="#302838" stroke-width="2"/></g>
 <path d="M9 134H207V143H9Z" fill="#a36a42"/><path d="M15 143H201V149H15Z" fill="#643d35"/>
 <path d="M37 87L95 95L153 87L144 134H47Z" fill="#fff8dc" stroke="#967e68" stroke-width="1.5"/>
 <path stroke="#ae9275" d="M95 95V134M49 107L86 111M49 112L86 116M51 117L86 121M53 122L86 126M103 101L143 96M104 106L142 101M126 111L141 109M126 116L141 114M126 121L140 119"/>
 <path fill="#73516a" d="M103 112L122 109V126H103Z"/>
 <text transform="rotate(7 47 101)" x="47" y="101" font-family="Georgia" font-size="10" font-weight="bold" fill="#48384d">Ledger</text>
 <g fill="#302838"><ellipse cx="46" cy="115" rx="12" ry="10"/><ellipse cx="145" cy="114" rx="12" ry="10"/></g>
 <g fill="none" stroke="#915548" stroke-width="3"><path d="M191 115Q207 113 202 122Q201 126 190 126"/><path stroke="#b18a6a" stroke-width="1" d="M181 104q-6-4 0-10t0-10M188 101q-4-3 0-7"/></g>
 <path d="M170 110H194L191 134H174Z" fill="${side?'#52736c':'#ae5964'}"/><ellipse cx="182" cy="110" rx="12" ry="3" fill="#614437"/></svg></button>`
}
function scenarioPage(){
 current=null;route='scenario'
 const state=study.workbench??={raw:'',manual:{},simple:false}
 show(`<div id="bench">
 <header><div><small>FA1 &nbsp; / &nbsp; Practice desk</small><h1>Scenario Analyzer</h1></div>
 <div class="modePick"><button data-mode="simple">Simple mode</button><button data-mode="full">Full exam mode</button></div></header>
 <div class="deskInput"><label for="story">What happened in the business?</label>
 <textarea id="story" placeholder="${esc(sampleScenario)}">${esc(state.raw)}</textarea>
 <div class="row"><span>Use a new line or semicolon per transaction. ⌘ Return to analyze.</span><div class="group"><button data-run="sample">Try example</button><button class="compute" data-run="analyze">Analyze ↵</button></div></div>
 </div>
 <div class="accountants">${panda(false)}<div class="deskSign"><div id="cloud" role="status" hidden>Hi, what happened?</div><small>☾ &nbsp; PLUM ACCOUNTING</small><span id="statusLine">Your working paper will appear here.</span></div>${panda(true)}</div>
 <div id="receiptHost"></div><dialog id="correction"></dialog></div>`)
 const root=$('#bench'),story=$('#story'),host=$('#receiptHost'),dialog=$('#correction')
 let r,doc
 const modes=()=>root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mode==='simple')===state.simple)))
 modes()
 function redraw(){
 if(!story.value.trim()){story.focus();notify('Paste a business scenario first.');return}
 state.raw=story.value;state.ready=true;persistStudy()
 r=FAEngine.analyze(state.raw,state.manual)
 doc=receipt(r,state.simple)
 const total=r.rows.filter(t=>t.entries.length).length
 $('#statusLine').textContent=total+' posted · '+r.rows.filter(t=>t.error).length+' to review'
 host.innerHTML=`<div class="bill"><div class="billBar"><b>FA1 &nbsp; / &nbsp; Working paper</b><div class="group"><button data-run="copy">Copy as Markdown</button><button data-run="journal">Save to Journal</button></div></div>
 <details class="reviewList" ${r.rows.some(t=>t.error)?'open':''}><summary>Review entries · ${r.rows.length} lines</summary>
 ${r.rows.map(t=>`<button data-fix="${t.id-1}"><b>${t.ref}</b><span>${esc(t.desc)}</span><i>${t.error?'Needs review':state.manual[t.id-1]?'Edited':'Review'} ›</i></button>`).join('')}</details>
 ${doc.html}<footer>☾ &nbsp; End of working paper &nbsp; · &nbsp; Check assumptions before revision</footer></div>`
 }
 function change(){
 state.raw=story.value;state.ready=false;state.manual={};r=doc=null;host.replaceChildren()
 $('#statusLine').textContent='Analyze to update your working paper.'
 persistStudy()
 }
 story.oninput=change
 story.onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();redraw()}}
 function correct(i){
 const t=r.rows[i]
 dialog.innerHTML=`<small>Review · T${i+1}</small><h3>${esc(t.desc)}</h3><p>${esc(t.error||t.why)}</p>
 <div id="journalRows"></div><button id="addPosting">＋ Add line</button><p id="correctionStatus" role="status"></p>
 <div class="row"><button id="clearPosting">Reset to automatic</button><div><button id="dismissPosting">Cancel</button><button id="commitPosting" class="compute">Recalculate</button></div></div>`
 function line(a,n){
 $('#journalRows').insertAdjacentHTML('beforeend',`<div class="jRow"><select aria-label="Side"><option value="1">Dr</option><option value="-1" ${n<0?'selected':''}>Cr</option></select><select aria-label="Account">${Object.keys(r.types).sort().map(k=>`<option ${a===k?'selected':''}>${k}</option>`).join('')}</select><input type="number" aria-label="Amount" step=".01" min="0" placeholder="0.00" value="${n?(Math.abs(n)/100).toFixed(2):''}"><button aria-label="Remove line">×</button></div>`)
 $('#journalRows').lastElementChild.querySelector('button').onclick=e=>e.target.parentElement.remove()
 }
 if(t.entries.length)t.entries.forEach(e=>line(e.a,e.n));else{line('Cash',0);line('Capital',-1);$('#journalRows').lastElementChild.querySelector('input').value=''}
 $('#addPosting').onclick=()=>line('Cash',0)
 $('#dismissPosting').onclick=()=>dialog.close()
 $('#clearPosting').onclick=()=>{delete state.manual[i];dialog.close();redraw()}
 $('#commitPosting').onclick=()=>{
 const lines=[...dialog.querySelectorAll('.jRow')].map(el=>[el.children[1].value,Number(el.children[0].value)*FAEngine.number(el.children[2].value)])
 const diff=lines.reduce((n,x)=>n+x[1],0)
 if(diff||lines.length<2||lines.some(x=>!x[1]||!Number.isSafeInteger(x[1]))||new Set(lines.map(x=>x[0])).size<2){$('#correctionStatus').textContent='Use at least two accounts and equal positive debit and credit amounts. Difference '+r.fmt(Math.abs(diff));return}
 state.manual[i]=lines;dialog.close();redraw()
 }
 dialog.showModal()
 }
 root.onclick=async e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.closest('dialog'))return
 const {mode,run,fix}=b.dataset
 if(b.classList.contains('panda')){$('#cloud').hidden=!$('#cloud').hidden;return}
 if(fix!==undefined)return correct(+fix)
 if(mode){state.simple=mode==='simple';modes();persistStudy();if(doc)redraw();return}
 if(run==='sample'){if(story.value.trim()&&story.value!==sampleScenario&&!b.dataset.confirm){b.dataset.confirm='1';b.textContent='Replace with example?';return}story.value=sampleScenario;b.textContent='Try example';delete b.dataset.confirm;change();redraw();return}
 if(run==='analyze')return redraw()
 if(!doc)return
 try{
 if(run==='copy'){await native('copyMarkdown',doc.md);notify('Markdown copied.')}
 if(run==='journal'){
 const day=study.days[dayKey()]??={}
 if((day.learned||'').includes(doc.journal))return notify('Already saved to today’s Journal.')
 day.learned=[day.learned,doc.journal].filter(Boolean).join('\n\n')
 if(await persistStudy())notify('Saved to today’s Journal under What I learned.')
 }
 if(run==='pdf'||run==='print'){
 b.disabled=true
 window.print()
 }
 }catch(error){notify(error.message||'Unable to complete this action.')}finally{b.disabled=false}
 }
 if(state.ready&&state.raw.trim())redraw()
}
