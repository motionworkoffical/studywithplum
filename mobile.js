(()=>{
const phone=matchMedia('(max-width: 900px)'),body=document.body,nav=document.querySelector('#navigation'),edge=document.querySelector('#edgeMenu'),fold=document.querySelector('#fold'),main=document.querySelector('main')
function toggle(open){
 body.classList.toggle('menuOpen',open)
 edge.setAttribute('aria-expanded',String(open))
 main.inert=open
 nav.inert=phone.matches&&!open
 if(open)fold.focus()
 else if(phone.matches)edge.focus({preventScroll:true})
}
function sync(){
 body.classList.toggle('narrow',!phone.matches&&!!study.narrow)
 toggle(false)
 fold.title=phone.matches?'Close menu':study.narrow?'Expand sidebar':'Collapse sidebar'
 fold.setAttribute('aria-label',fold.title)
}
phone.addEventListener('change',sync)
sync()
edge.onclick=()=>toggle(true)
document.querySelector('#shade').onclick=()=>toggle(false)
nav.addEventListener('click',e=>{
 if(!phone.matches)return
 if(e.target.closest('#fold')){e.stopPropagation();toggle(false)}
 else if(e.target.closest('[data-go],#recent button,.brand'))toggle(false)
},true)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&body.classList.contains('menuOpen'))toggle(false)})
let start
nav.addEventListener('touchstart',e=>{start=e.touches[0]},{passive:true})
nav.addEventListener('touchend',e=>{
 const end=e.changedTouches[0]
 if(phone.matches&&start&&start.clientX-end.clientX>65&&Math.abs(start.clientY-end.clientY)<45)toggle(false)
},{passive:true})
})()
