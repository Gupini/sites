const $=q=>document.querySelector(q), rows=[...document.querySelectorAll('.row')]
const club=document.body.classList.contains('krug'), auto=document.body.classList.contains('apex')
const day=n=>{const d=new Date();d.setDate(d.getDate()+n);return d}
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const date=d=>d.toLocaleDateString('ru',{day:'numeric',month:'long'})
const plan=$('#plan'),field=$('input'),statusText=$('[role=status]'),time=$('select')
field.min=iso(day(1))
function show(name,note,event){
 $('#selected').textContent=name
 $('#note').textContent=note
 statusText.textContent=''
 plan.hidden=false
 field.value=iso(day(1))
 time.selectedIndex=0
 if(event){
  plan.hidden=true
  statusText.textContent=event+' · Участие бесплатное'
 }
 $('dialog').showModal()
}
plan.onsubmit=e=>{
 e.preventDefault()
 plan.hidden=true
 statusText.textContent='План визита на '+date(new Date(field.value+'T12:00'))+' в '+time.value+'. Бронь не создана.'
}
rows.forEach((row,i)=>{
 const d=row.dataset,when=club?date(day(3+i*5))+' · '+['18:00','19:30','09:00','18:30'][i]:''
 if(club)row.querySelector('small').textContent=when
 row.onclick=()=>{
  if(!auto)return show(d.label,row.querySelector('span span').textContent+' · '+d.time+' мин · '+(club?d.mode:d.price+' ₽'),when)
  const on=row.getAttribute('aria-pressed')!='true'
  row.setAttribute('aria-pressed',String(on))
  row.querySelector('i').textContent=on?'−':'+'
  const chosen=rows.filter(r=>r.getAttribute('aria-pressed')=='true')
  const sum=k=>chosen.reduce((v,r)=>v+Number(r.dataset[k]),0)
  $('output').textContent=chosen.length?'Итого '+sum('price')+' ₽ · '+sum('time')+' мин':'Работы не выбраны'
  $('.total button').disabled=!chosen.length
  $('.total button').onclick=()=>show('Визит в сервис',chosen.map(r=>r.dataset.label).join(', ')+'. '+$('output').textContent)
 }
})
const tabs=[...document.querySelectorAll('.tabs button')]
tabs.forEach((tab,i)=>tab.onclick=()=>{
 tabs.forEach(t=>t.setAttribute('aria-pressed',String(t===tab)))
 rows.forEach(r=>r.hidden=i!==0&&(club?r.dataset.mode!==tab.textContent:i===1?r.dataset.time>60:r.dataset.time<=60))
})
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const motion=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
  if(!isIntersecting)return
  motion.unobserve(target)
  target.animate([{opacity:0,transform:'translateY(35px)'},{opacity:1,transform:'translateY(0)'}],{duration:760,easing:'cubic-bezier(.2,.7,.2,1)'})
 }),{threshold:.08})
 document.querySelectorAll('.intro,.bar,.row,#about>*,footer').forEach(el=>motion.observe(el))
}
