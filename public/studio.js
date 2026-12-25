const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)]
const dialog=$('dialog'), plan=$('#plan'), field=$('#plan input'), statusLine=$('dialog [role=status]')
const date=d=>d.toLocaleDateString('ru',{day:'numeric',month:'long'})
function show(name,note,booking=true){
 $('#selected').textContent=name
 $('#note').textContent=note
 statusLine.replaceChildren()
 if(plan){
 plan.hidden=!booking
 const d=new Date()
 d.setDate(d.getDate()+1)
 field.value=field.min=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
 $('select').selectedIndex=0
 }
 dialog.showModal()
 dialog.scrollTop=0
}
if(plan)plan.onsubmit=e=>{
 e.preventDefault()
 plan.hidden=true
 statusLine.textContent='План визита на '+date(new Date(field.value+'T12:00'))+' в '+$('select').value+'. Бронь не создана.'
 $('.close').focus()
}
all('[data-book]').forEach(b=>b.onclick=()=>show(b.dataset.book,b.dataset.note))
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
function enter(el,shift=14){
 el.animate([{opacity:0,translate:reduce.matches?'none':'0 '+shift+'px'},{opacity:1,translate:'none'}],{duration:reduce.matches?130:480,easing:'cubic-bezier(.2,.7,.2,1)'})
}
const observer=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
 if(isIntersecting){observer.unobserve(target);enter(target,24)}
}),{threshold:.04})
all('#visit,#questions,.consult,.bays,#job,.looks img,#studio,.memo,.events article,#rules,.extra').forEach(el=>observer.observe(el))
function tabs(selector,change){
 const list=all(selector)
 list.forEach((b,i)=>b.onclick=()=>{
  list.forEach(t=>t.setAttribute('aria-pressed',String(t===b)))
  change(i,b)
 })
}
tabs('.pills button',i=>all('.consult').forEach((el,j)=>{el.hidden=i!==j;if(!el.hidden)enter(el)}))
tabs('.filters button',(i,b)=>{
 all('.service').forEach(el=>el.hidden=i!==0&&(i===1?el.dataset.duration>60:el.dataset.duration<=60))
 all('.events article').forEach(el=>el.hidden=i!==0&&el.dataset.type!==b.textContent)
})
if($('.drive')){
 const slides=[['apex-hero','Плановое','ТО','Автомобиль на трассе'],['motor','Проверка','двигателя','Диагностика двигателя'],['apex-inside','Ремонт','привода','Привод двигателя']]
 let n=0
 all('.drive aside button').forEach((b,i)=>b.onclick=()=>{
  n=(n+(i?1:2))%3
  const [file,label,title,alt]=slides[n]
  $('.drive img').src=file+'.webp'
  $('.drive img').alt=alt
  $('h1').innerHTML=label+'<br><em>'+title+'</em>'
  $('.drive aside span').textContent='0'+(n+1)+' / 03'
  enter($('h1'))
 })
 const jobs=all('.work input'), button=$('.est .go')
 function calc(){
  const chosen=jobs.filter(j=>j.checked)
  $('.receipt').innerHTML=chosen.map(j=>'<div><span>'+j.dataset.job+'</span><b>'+j.value+' ₽</b></div>').join('')||'Выберите работы из списка'
  const sum=chosen.reduce((n,j)=>n+Number(j.value),0),minutes=chosen.reduce((n,j)=>n+Number(j.dataset.min),0)
  $('output').textContent=sum+' ₽ · '+minutes+' мин'
  button.disabled=!chosen.length
  button.onclick=()=>show('Визит в сервис',chosen.map(j=>j.dataset.job).join(', ')+'. '+$('output').textContent)
 }
 $('#basic').onclick=()=>$('.presets button').click()
 jobs.forEach(j=>j.onchange=calc)
 all('.presets button').forEach((b,i)=>b.onclick=()=>{
  jobs.forEach((j,k)=>j.checked=[[0,1],[2,3,6],[]][i].includes(k))
  calc()
 })
 calc()
}
if($('#looks')){
 const looks=JSON.parse($('#looks').textContent)
 all('[data-look]').forEach((b,i)=>b.onclick=()=>{
  const [file,name,text,service]=looks[i]
  const target=all('[data-book]').find(el=>el.dataset.book===service)
  show(name,text+' '+service+' · '+target.dataset.note)
  const photo=document.createElement('img')
  photo.src=file+'.webp'
  photo.alt=name
  $('#note').append(photo)
 })
 dialog.addEventListener('close',()=>$('#note').replaceChildren())
}
if($('#events')){
 const list=JSON.parse($('#events').textContent)
 const now=new Date(),start=new Date(now.getFullYear(),now.getMonth(),now.getDate()+(7-now.getDay())%7+1)
 try{
  const until=Number(localStorage.getItem('krug-start'))
  if(until>0 && until+21*86400000>Date.now())start.setTime(until)
  else localStorage.setItem('krug-start',String(start.getTime()))
 }catch{}
 const key='krug-'+start.toDateString()
 const days=list.map((_,i)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+i*4))
 let saved=new Set()
 try{saved=new Set(JSON.parse(localStorage.getItem(key)||'[]').filter(i=>list[i]))}catch{}
 const when=i=>date(days[i])+' · '+list[i][3]
 $('.feature b').textContent=when(0)
 function refresh(){
  $('.rail b').textContent=saved.size
  all('.save').forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(saved.has(i)))
   b.setAttribute('aria-label',(saved.has(i)?'Убрать из плана — ':'Добавить в план — ')+list[i][0])
   b.textContent=saved.has(i)?'✓':'+'
  })
  const box=$('#saved div')
  box.textContent=saved.size?'':'Нажмите «+» на встрече, чтобы добавить её в свой план.'
  ;[...saved].sort().forEach(i=>{
   const b=document.createElement('button')
   b.textContent=when(i)+'　'+list[i][0]+' ↗'
   b.onclick=()=>openEvent(i)
   box.append(b)
  })
 }
 function toggle(i){
  if(saved.has(i))saved.delete(i);else saved.add(i)
  try{localStorage.setItem(key,JSON.stringify([...saved]))}catch{$('#saved p').textContent='Сохранение недоступно. План виден до перезагрузки.'}
  refresh()
 }
 function openEvent(i){
  const [title,mode,,time,minutes,q,steps]=list[i]
  show(title,when(i)+' · '+mode+' · '+minutes+' мин. '+q,false)
  const button=document.createElement('button')
  button.className='go'
  function render(){button.textContent=saved.has(i)?'Убрать из плана':'В мой план +'}
  button.onclick=()=>{toggle(i);render()}
  render()
  statusLine.innerHTML='<ol>'+steps.split('|').map(s=>'<li>'+s+'</li>').join('')+'</ol>'
  statusLine.append(button)
 }
 all('[data-event]').forEach((b,i)=>{b.querySelector('time').textContent=when(i);b.onclick=()=>openEvent(i)})
 all('.save').forEach((b,i)=>b.onclick=()=>toggle(i))
 $('.feature button').onclick=()=>openEvent(0)
 refresh()
}
