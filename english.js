function needsEnglish(value){
 const text=typeof value==='string'?value:JSON.stringify(value)
 if(/[\u0900-\u097f\u0600-\u06ff]/u.test(text))return true
 return (text.match(/\b(?:aapko|kaise|matlab|nahi|nahin|kya|mein|samajh|humne|hai|hain|hota|hoti|hoga|karna|karne|karenge|iske|liye|yeh|aap|humko|dekho|chalo|toh|wala|wali|bachon|agar|lekin|yehi|kisne|theek)\b/gi)||[]).length>=2
}
function englishIssue(l){
 return l.untranslated||needsEnglish(l)
}
function checkLesson(l){
 if(!l.points?.length||!l.cards?.length||!l.quiz?.length)throw Error('Incomplete lesson')
 l.quiz=l.quiz.filter(q=>new Set([q.answer,...q.distractors].map(v=>v.trim().toLowerCase())).size===3)
 if(!l.quiz.length)l.quiz=extractive(l.points.join('. '),0).quiz
 return l
}
async function englishLesson(part,i){
 if(model==='Apple Intelligence'){
 try{
 const l=checkLesson(JSON.parse(await native('english',part)))
 if(!needsEnglish(l))return l
 }catch{}
 if(needsEnglish(part)){
 try{
 const pieces=part.match(/[\s\S]{1,1100}(?:\s|$)|[\s\S]{1,1100}/g)
 const translations=[]
 for(const piece of pieces){
 const output=await native('translate',piece)
 if(!output.trim()||needsEnglish(output))throw Error('Mixed translation')
 translations.push(output)
 }
 const text=translations.join(' ')
 try{
 const l=checkLesson(JSON.parse(await native('english',text)))
 if(!needsEnglish(l))return l
 }catch{}
 return {...extractive(text,i),translated:true}
 }catch{}
 }
 }
 if(!needsEnglish(part))return extractive(part,i)
 return {title:'Section '+(i+1)+' needs translation',untranslated:true,overview:'Use Repair English to retry this section. Your original text is available under Source.',points:[],cards:[],quiz:[]}
}
function repairBar(b){return ''}
function unusedRepairBar(b){
 if(b.kind==='Sample'||b.deleted)return ''
 const count=b.lessons.filter(englishIssue).length
 if(job?.fixing&&job.book===b)return '<div class="notice row" id="repairStatus"><span>Translating section '+job.section+' into English…</span>'+action('cancelFix','Stop')+'</div>'
 if(job?.book===b)return ''
 return '<div class="row" id="translateRow"><span class="muted">'+(count?count+' sections flagged for translation':'Review language')+'</span><div class="group">'+(b.originalLessons?action('undoEnglish','Undo repair'):'')+action('fix','Repair English')+'</div></div>'
}
function refreshBook(b){
 if(current===b&&tab==='Notes')renderBody()
 if(route==='home'||route==='star')renderList()
}
async function repair(b,only){
 if(job)return notify('Pause the current task first.')
 const pending=b.lessons.map((l,i)=>i).filter(i=>only===undefined?englishIssue(b.lessons[i]):only===i)
 if(!pending.length)return notify('No Hindi detected. Use Rewrite in English on any individual section.')
 const run={book:b,fixing:true,section:pending[0]+1}
 job=run
 const parts=chunks(b.source)
 let fixed=0
 for(const index of pending){
 if(job!==run)break
 run.section=index+1
 if(current===b&&$('#repairStatus span'))$('#repairStatus span').textContent='Translating section '+run.section+' into English…'
 else refreshBook(b)
 const result=await englishLesson(parts[index]||JSON.stringify(b.lessons[index]),index)
 if(job!==run)break
 if(result.untranslated||englishIssue(result))continue
 b.originalLessons??={lessons:b.lessons.slice(),answers:{...b.answers},language:b.language}
 const nextAnswers={}
 let oldIndex=0,newIndex=0
 b.lessons.forEach((l,i)=>{
 if(i!==index)l.quiz.forEach((q,j)=>{
 if(b.answers?.[oldIndex+j]!==undefined)nextAnswers[newIndex+j]=b.answers[oldIndex+j]
 })
 oldIndex+=l.quiz.length
 newIndex+=i===index?result.quiz.length:l.quiz.length
 })
 b.answers=nextAnswers
 b.lessons[index]=result
 b.language='english'
 fixed++
 await save(b)
 }
 if(job===run)job=null
 if(current===b&&tab!=='Notepad'){cardIndex=0;reverse=false;openBook(b)}
 else refreshBook(b)
 notify(fixed+' of '+pending.length+' sections updated in English.')
}
function undoEnglish(b){
 if(!b.originalLessons||job)return
 Object.assign(b,b.originalLessons)
 delete b.originalLessons
 cardIndex=0;reverse=false
 save();openBook(b)
}
