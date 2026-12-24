import {subscribe} from './realtime.js'
let realtime,refreshTimer
function refresh(version){
 if(document.hidden||version<=room?.version||refreshTimer)return
 refreshTimer=setTimeout(()=>{refreshTimer=null;if(busy)refresh(version);else if(!(version<=room?.version))sync()},120)
}
import {scenes,uid,distance} from './data.js'
import {icon} from './icons.js'
import {paintMap} from './art.js'
import {playEffect} from './fx.js'
import {openSheet} from './sheet.js'
const $=id=>document.getElementById(id)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const sq=(act,i,title,extra='',css='')=>`<button type="button" class="sq ${css}" title="${esc(title)}" aria-label="${esc(title)}" data-act="${act}" ${extra}>${icon(i)}</button>`
const portrait=a=>`<img class="pf" draggable="false" alt="" src="${esc(a.portrait)}">`
const item=(action,name,suffix='',extra='')=>`<button type="button" class="invite" data-act="${action}" ${extra}><span class="desc">${esc(name)}<small>${esc(suffix)}</small></span></button>`
const pageURL=location.origin+location.pathname
const board=$('board'),stage=$('stage'),dialog=$('dialog'),terrain=$('terrain'),overlay=$('overlay')
const params=new URLSearchParams(location.hash.slice(1)), shared=params.get('mesa')&&params.get('acesso')
let access=shared?{id:params.get('mesa'),key:params.get('acesso')}:JSON.parse(localStorage.getItem('nexoRoom')||'null')
let room,s,gm,selected='jovan',pane='combat',tool='select',targets=[],power=null,center=null,busy=false,moving=null,preview=null
let grid=true,showNames=true,scene,zoom=1,cx=18,cy=12,cell=36,w,h,keySpace=false,toastTimer,panels=innerWidth>880
const get=id=>s?.actors.find(a=>a.id===id),current=()=>get(selected),control=a=>a&&(gm||a.id===room.role),turn=()=>s.order[s.turn]?.id
const unit=p=>({x:w/2+(p.x+.5-cx)*cell,y:h/2+(p.y+.5-cy)*cell})
const screen=(x,y)=>({x:clamp(Math.floor(cx+(x-w/2)/cell),0,35),y:clamp(Math.floor(cy+(y-h/2)/cell),0,23)})
const describe=p=>p.type==='other'?'Grau '+p.rank:(p.type==='heal'?'Cura':p.type==='damage'?'Dano':'Aflição')+' '+p.rank+(p.type==='heal'?'':' · CD '+((p.type==='damage'?15:10)+p.rank))+(p.area?' · Área '+p.area+' m':p.type==='heal'?'':p.range==='close'?' · Perto':p.range==='ranged'?' · À distância':' · Percepção')
const movement=p=>p&&['teleport','leap','speed'].includes(p.fx)&&p.id!=='move'&&p.type==='other'
const tip=(msg,ms=3200)=>{clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,ms)}
const modal=(title,content)=>{dialog.innerHTML=`<div class="linehead"><h2>${esc(title)}</h2>${sq('close','close','Fechar')}</div>${content}`;if(!dialog.open)dialog.showModal()}
const close=()=>{if(dialog.open)dialog.close()}
document.querySelectorAll('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i))
function accept(r){
 const old=room
 if(!r.s||r.same||old&&old.version>=r.version)return
 room=r;s=r.s;gm=r.role==='gm'
 if(!old||!current())selected=gm?s.actors[0].id:r.role
 if(!current())selected=s.actors[0].id
 targets=targets.filter(id=>get(id))
 if(scene!==s.scene){scene=s.scene;paintMap(terrain,scene);zoom=1;cx=18;cy=12}
 if(!old&&!gm&&pane==='notes')pane='combat'
 if(!power&&old&&(turn()!==old.s.order[old.s.turn]?.id)&&gm&&get(turn()))selected=turn()
 render()
 const fx=old?s.log.findLast(e=>e.fx&&e.seq>old.s.seq):null
 if(fx)playEffect($('fx'),fx.fx,unit,cell)
}
async function sync(cmd=null){
 if(busy==='poll'&&cmd){await new Promise(done=>setTimeout(done,60));return sync(cmd)}
 if(busy){if(cmd)tip('Salvando a última ação. Tente de novo.');return false}
 busy=cmd?'save':'poll'
 try{
 const q=await fetch('./api/mesa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...access,version:room?.version,cmd}),signal:AbortSignal.timeout(12000)})
 const r=await q.json()
 if(r.s)accept(r)
 if(!q.ok)throw Error(r.error||'Falha na mesa')
 const host=q.headers.get('X-Realtime-Host'),key=q.headers.get('X-Realtime-Key')
 if(!realtime&&host&&key)realtime=subscribe(host,key,access.id,refresh)
 $('live').textContent=gm?(location.hostname==='127.0.0.1'?'Mestre · Local':'Mestre · Online'):get(room.role)?.name||'Jogador';$('live').className=''
 if(cmd?.action==='new')localStorage.setItem('nexoRoom',JSON.stringify(access))
 return true
 }catch(e){
 $('live').textContent='Verificar';$('live').className='bad'
 if(!room)modal('Conexão com a mesa',`<p>${esc(e.message)}</p><button class="btn" data-act="retry">Tentar de novo</button> <button class="btn" data-act="home">${shared?'Minha mesa':'Criar nova mesa'}</button>`)
 else if(cmd)tip(e.message,4600)
 return false
 }finally{busy=false}
}
function render(){
 $('scene').innerHTML=icon('scene')+'<span>'+scenes[scene]+'</span>'+icon('down',14)
 $('share').hidden=!gm
 $('side').hidden=!panels
 drawTabs();tools();layout();side();events();hotbar()
}
function layout(){
 if(!s)return
 w=stage.clientWidth;h=stage.clientHeight
 for(const c of [overlay,$('fx')])if(c.width!==w||c.height!==h){c.width=w;c.height=h}
 cell=Math.max(w/36,h/24)*zoom
 if(w<540)cell=Math.min(cell,Math.max(w/19,19)*zoom)
 draw()
}
function draw(){
 if(!s||!cell)return
 const dx=w/2-cell*cx,dy=h/2-cell*cy
 terrain.style.transform=`translate(${dx}px,${dy}px) scale(${36*cell/2400})`
 $('zoom').textContent=Math.round(zoom*100)+'%'
 const c=overlay.getContext('2d')
 c.clearRect(0,0,w,h);c.save();c.translate(dx,dy);c.beginPath();c.rect(0,0,36*cell,24*cell);c.clip()
 if(grid){
 c.beginPath();for(let j=0;j<=36;j++){c.moveTo(j*cell,0);c.lineTo(j*cell,24*cell)}
 for(let j=0;j<=24;j++){c.moveTo(0,j*cell);c.lineTo(36*cell,j*cell)}
 c.lineWidth=1;c.strokeStyle='rgba(199,222,244,.19)';c.stroke()}
 c.restore()
 function line(a,b,kind){
  if(!a||!b)return
  const p=unit(a),q=unit(b)
  if(kind==='fog'){c.fillStyle=gm?'#070a13be':'#0a0c13';c.fillRect(Math.min(p.x,q.x)-cell/2,Math.min(p.y,q.y)-cell/2,Math.abs(q.x-p.x)+cell,Math.abs(q.y-p.y)+cell);return}
  c.strokeStyle=kind==='measure'?'#96ffec':'#ffd075';c.lineWidth=3;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke()
  for(const v of [q,p]){c.beginPath();c.arc(v.x,v.y,4,0,7);c.fillStyle=c.strokeStyle;c.fill()}
  if(kind==='measure'){const x=(p.x+q.x)/2,y=(p.y+q.y)/2-36;c.fillStyle='#132029';c.fillRect(x-40,y-14,80,28);c.font='bold 14px Segoe UI';c.textAlign='center';c.fillStyle='#96ffec';c.fillText(distance(a,b).toFixed(1).replace('.',',')+' m',x,y+5)}
 }
 for(const m of s.marks.filter(v=>v.scene===scene))line(m.a,m.b,m.fog?'fog':'mark')
 if(preview)line(preview.a,preview.b,preview.tool)
 const pos=current()
 if(power&&pos){
  let p=unit(pos)
  if(power.area){
   p=unit(center||pos);c.beginPath();c.arc(p.x,p.y,power.area*cell/1.5,0,7);c.fillStyle='#ffbf4620';c.fill()
   c.setLineDash([9,6]);c.strokeStyle='#ffcc70';c.lineWidth=2;c.stroke();c.setLineDash([])
   if(power.range==='ranged'){c.beginPath();c.arc(p.x,p.y,6,0,7);c.fillStyle='#ffcf7e';c.fill()}
  }
  if(!power.area)for(const id of targets)line(pos,get(id),'mark')
  if(movement(power)&&center)line(pos,center,'measure')
 }
 const d=clamp(cell*1.57,36,93)
 $('pieces').innerHTML=s.actors.map(a=>{
  const point=moving?.id===a.id&&moving.to?moving.to:a,{x,y}=unit(point)
  const state=[a.bruises?'−'+a.bruises:'',...a.conditions].filter(Boolean).join(' · ')
  return `<button type="button" class="token ${a.team==='enemy'?'foe':''} ${selected===a.id?'picked':''} ${targets.includes(a.id)?'aim':''}" data-token="${a.id}" aria-label="${esc(a.name)}" title="${esc(a.name+' · '+(state||'Normal'))}" style="left:${x}px;top:${y}px;width:${d}px;height:${d}px"><img draggable="false" src="${esc(a.portrait)}" alt="">${showNames?'<span class="nametag">'+esc(a.name.split(' ')[0])+'</span>':''}${state?'<span class="badge">'+esc(state)+'</span>':''}</button>`
 }).join('')
}
function tools(){
 const choices=[['select','cursor','Selecionar e mover (V)'],['hand','hand','Arrastar mapa (H)'],['target','target','Marcar alvos (T)'],['measure','ruler','Régua (R)'],['ping','pin','Sinalizar (P)'],...(gm?[['mark','pen','Desenhar linha'],['fog','fog','Névoa de guerra']]:[])]
 $('tools').innerHTML=choices.map(([id,i,l])=>sq('tool',i,l,'data-tool="'+id+'"',tool===id?'chosen':'')).join('')+'<hr>'+sq('grid','grid','Alternar grade','',grid?'chosen':'')+(gm?sq('undo','undo','Desfazer (Ctrl+Z)',room.undo?'':'disabled'):'')
 stage.dataset.tool=power?'cast':tool
 const msg={measure:'Arraste para medir · 1 casa = 1,5 m',target:'Clique nos alvos e escolha um poder',fog:'Arraste para cobrir uma região · clique para apagar marcas',mark:'Arraste para traçar · clique para apagar marcas',ping:'Clique no mapa para sinalizar',hand:'Arraste para mover a câmera'}[tool]
 $('notice').hidden=!msg||!!power
 $('notice').textContent=msg||''
 $('notice').style.bottom='108px'
}
function hotbar(){
 const a=current()
 if(!a)return
 const usable=control(a)?a.powers.filter(p=>p.type!=='other'||movement(p)).slice(0,6):[]
 $('hot').innerHTML=`<button class="hWho" data-act="sheet" title="Abrir ficha de ${esc(a.name)} (F)">${portrait(a)}<div class="hname"><b>${esc(a.name)}</b><span class="mini">NP ${a.pl} ${icon('shield',13)}${a.toughness-(a.weakened||0)} ${icon('star',13)}${a.hero}</span></div></button>
 <div class="tray">${usable.map((p,i)=>{
 const c={time:'#ffd884',strike:'#ff9873',bolt:'#9bb8ff',ice:'#7ee7ff',heal:'#7bf4c5',teleport:'#c6a0f9',leap:'#99eb9b',speed:'#fff3a4'}[p.fx]
 const short=({time6:'Tempo',time7:'Tempo II',ora:'Ora!',star:'Star',tele:'Salto',break:'Quebra'})[p.id]||p.name.split(' ')[0].slice(0,7)
 return `<button class="spell ${p.id===power?.id?'ready':''}" data-act="power" data-id="${p.id}" style="--h:${c||'#ffc369'}" aria-label="${esc(p.name)}" title="${esc(p.name+' · '+describe(p))}"><em>${i+1}</em>${icon(p.id==='time7'?'time7':p.fx,23)}<small>${esc(short)}</small></button>`
 }).join('')}</div>${sq('powers','more','Todos os poderes') }`
 task()
}
function task(){
 $('task').hidden=!power
 if(!power)return
 const p=power
 let hint=movement(p)?(center?'Confirmar destino':'Clique no mapa para escolher o destino'):p.area?(p.range==='ranged'?'Clique no mapa para posicionar a área':p.selective?'Clique em um alvo para incluir ou excluir':'Área centrada no usuário'):p.type==='other'?'Efeito narrativo':'Clique no alvo no mapa'
 const enabled=movement(p)?center:p.type==='other'||targets.length
 $('task').innerHTML=`<div><strong>${esc(p.name)} · ${esc(describe(p))}</strong><small>${hint}</small></div><button class="act" data-act="cast" ${enabled?'':'disabled'}>${icon('play',16)}Usar${targets.length?' ('+targets.length+')':''}</button>${sq('cancel','close','Cancelar (Esc)')}`
}
function areaTargets(){
 const a=current()
 return s.actors.filter(t=>(t!==a||power.range==='ranged')&&!(t===a&&power.fx==='time'&&a.powers.some(k=>k.id==='imm'))&&distance(t,center||a)<=power.area+.001)
}
function begin(id){
 close();if(!control(current()))return
 if(power?.id===id)return cancel()
 const p=current().powers.find(p=>p.id===id);if(!p)return
 if(power)targets=[]
 power=p;tool='select';center=null;preview=null
 if(p.area){
  center=pointOf(current())
  const valid=areaTargets()
  targets=valid.filter(t=>!p.selective||(targets.length?targets.includes(t.id):t.team!==current().team)).map(t=>t.id)
 }else if(p.type==='other')targets=[]
 else targets=targets.slice(0,1)
 if(innerWidth<=880)panels=false
 render()
}
function pointOf(p){return {x:p.x,y:p.y}}
function cancel(next='select'){power=null;targets=[];center=null;preview=null;tool=next;tools();draw();hotbar()}
function choose(id){
 if(!get(id))return
 selected=id;cancel();if(innerWidth<=880){panels=false;$('side').hidden=true}side()
}
async function cast(override=false){
 if(!power)return
 const a=current(),t=get(targets[0])
 if(!override&&gm&&t&&power.range==='close'&&!power.area&&power.type!=='other'&&power.type!=='heal'&&distance(a,t)>2.13){
 modal('Alvo fora de alcance',`<p>${esc(t.name)} está a ${distance(a,t).toFixed(1)} m. Para um golpe corpo a corpo, arraste o personagem até uma casa adjacente.</p><div class="hor"><button class="btn" data-act="cancel">Mover personagem</button><button class="act" data-act="override">Autorizar como mestre</button></div>`);return}
 if(await sync({action:'power',id:selected,power:power.id,targets,center,override})){cancel();const last=s.log.at(-1);tip(last?.lines?.[0]||'Poder usado',3000)}
}
function drawTabs(){
 $('side').dataset.pane=pane
 $('tabs').innerHTML=[['combat','fight','Combate'],['chat','chat','Chat'],['actors','people','Fichas'],['notes',gm?'book':'sheet',gm?'Diário':'Minha ficha']].map(([id,i,l])=>`<button data-act="tab" data-id="${id}" class="tab ${pane===id?'active':''}">${icon(i,20)}${l}</button>`).join('')
}
function side(){
 if(pane==='notes'&&$('notes')&&$('notes').value!==$('notes').defaultValue)return
 const head=`<div class="linehead"><h3 class="round">Rodada <b>${String(s.round).padStart(2,'0')}</b></h3><div class="space"></div>${gm?sq('init','die','Rolar iniciativa de todos')+sq('round','more','Avançar até a próxima rodada'):''}</div>`
 const roster=(list,combat)=>`<div id="roster">${list.map(v=>{
 const a=get(v.id)
 if(!a)return '<div class="muted">Turno oculto</div>'
 const foe=a.team==='enemy',active=combat&&turn()===a.id,
 marks=[a.bruises?'−'+a.bruises+' contra Dano':'',...a.conditions,...a.afflictions.filter(e=>!e.condition).map(e=>e.degree+'º grau'),a.weakened?'−'+a.weakened+' RES':''].filter(Boolean).join(' · ')
 return `<div class="item ${active?'active':''}">${combat?'<button class="num" title="Iniciativa" data-act="position" data-id="'+a.id+'" '+(!gm?'disabled':'')+'>'+v.n+'</button>':''}<button class="name" data-act="select" data-id="${a.id}">${portrait(a)}<span class="who"><b>${esc(a.name)}</b><small class="${marks?'injured':''}" title="${esc(marks)}"><i class="dot ${foe?'foe':''}"></i>${esc(marks||(foe?'Oponente':'Herói')+' · NP '+a.pl)}</small></span></button>${sq('sheet','sheet','Ficha de '+a.name,'data-id="'+a.id+'"')}${!combat&&gm?sq('manage','more','Opções de '+a.name,'data-id="'+a.id+'"'):''}</div>`
 }).join('')}</div>`
 $('sidebody').innerHTML=pane==='combat'?head+roster(s.order,true)+`<button class="wide act" data-act="next" ${!gm&&turn()!==room.role?'disabled':''}>${icon('play',16)} Próximo turno</button>`:pane==='actors'?'<h3>Personagens</h3>'+roster(s.actors,false)+(gm?'<button class="wide btn" data-act="create">'+icon('plus')+'Novo personagem</button>':''):pane==='notes'?`<h3>Diário do mestre</h3><p class="muted">Visível apenas para você.</p><textarea id="notes" maxlength="18000" placeholder="Cenas, pistas, próximos encontros…">${esc(s.notes)}</textarea><button data-act="notes" class="wide act">Salvar notas</button>`:''
}
function events(){
 const el=$('log'),e=s.log.filter(e=>e.kind!=='ping')
 const opened=[...el.querySelectorAll('details[open]')].map(d=>+d.dataset.seq)
 el.innerHTML=e.map(l=>`<article class="event ${l.kind}"><div class="titlebar"><span>${l.secret?icon('lock',13)+' ':''}${esc(l.title)}</span><time>${l.time?new Date(l.time).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):''}</time></div>${l.total!=null?'<b class="tot">'+l.total+'</b>':''}${l.lines.slice(0,1).map(t=>'<p>'+esc(t)+'</p>').join('')}${l.lines.length>1?`<details data-seq="${l.seq}" ${opened.includes(l.seq)?'open':''}><summary>Ver cálculos</summary>${l.lines.slice(1).map(x=>'<p>'+esc(x)+'</p>').join('')}</details>`:''}</article>`).join('')
 el.scrollTop=el.scrollHeight
}

function changeZoom(f,x=w/2,y=h/2){
 const old=cell;zoom=clamp(zoom*f,.52,3.4);layout()
 cx=clamp(cx+(x-w/2)*(1/old-1/cell),0,36);cy=clamp(cy+(y-h/2)*(1/old-1/cell),0,24);draw()
}
const local=e=>{const rect=stage.getBoundingClientRect();return{x:e.clientX-rect.left,y:e.clientY-rect.top}}
let lastToken='',lastAt=0
stage.addEventListener('contextmenu',e=>e.preventDefault())
stage.addEventListener('wheel',e=>{e.preventDefault();const p=local(e);changeZoom(e.deltaY>0?.9:1/.9,p.x,p.y)},{passive:false})
stage.addEventListener('pointerdown',e=>{
 if(!room||moving)return
 const p=local(e),id=e.target.closest('[data-token]')?.dataset.token
 const mode=e.button===1||keySpace?'hand':e.button===2?'target':power?'cast':tool
 moving={id,mode,p,from:screen(p.x,p.y),cx,cy,pointer:e.pointerId}
 stage.setPointerCapture(e.pointerId)
})
stage.addEventListener('pointermove',e=>{
 const m=moving
 if(!m||m.pointer!==e.pointerId)return
 const p=local(e),dx=p.x-m.p.x,dy=p.y-m.p.y
 if(!m.drag&&Math.hypot(dx,dy)<5)return
 m.drag=true
 const to=screen(p.x,p.y)
 if(m.mode==='hand'||m.mode==='select'&&!m.id){cx=clamp(m.cx-dx/cell,0,36);cy=clamp(m.cy-dy/cell,0,24)}
 else if(m.mode==='select'&&control(get(m.id)))m.to=to
 else if(['measure','mark','fog'].includes(m.mode))preview={a:m.from,b:to,tool:m.mode}
 draw()
})
stage.addEventListener('pointercancel',()=>{moving=null;preview=null;draw()})
stage.addEventListener('pointerup',async e=>{
 const m=moving;if(!m||m.pointer!==e.pointerId)return
 moving=null
 const {mode,id,from}=m
 if(m.drag){
  if(m.to){if(await sync({action:'move',id,...m.to}))choose(id);else draw()}
  else if(['mark','fog'].includes(mode)&&preview){const line=preview;preview=null;await sync({action:'mark',a:line.a,b:line.b,fog:mode==='fog'});draw()}
  return
 }
 if(mode==='select'){
   if(!id){targets=[];draw();return}
   if(lastToken===id&&performance.now()-lastAt<415){sheet(id);lastToken='';return}
   lastAt=performance.now();lastToken=id;choose(id)
 }else if(mode==='cast'||mode==='target'){
  if(power&&movement(power)){center=from}
  else if(power?.area&&power.range==='ranged'&&(!id||!power.selective)){
    center=id?pointOf(get(id)):from;targets=areaTargets().map(t=>t.id)
  }else if(id){
    if(power?.area&&!power.selective)return
    if(power?.area&&!areaTargets().some(v=>v.id===id))return tip('Esse alvo está fora da área.')
    if(targets.includes(id))targets=targets.filter(t=>t!==id)
    else targets=power&&!power.area?[id]:[...targets,id]
  }else if(!power?.area)targets=[]
  task();draw()
 }else if(mode==='ping')sync({action:'ping',...from})
 else if(mode==='measure'){preview=null;draw()}
})
function sheet(id=selected,initialTab='overview'){
 close()
 const a=get(id);if(!a)return
 const original=JSON.stringify(a)
 openSheet(structuredClone(a),{initialTab,readonly:!control(a),
  save:async actor=>{
   if(JSON.stringify(get(id))!==original){tip('A ficha mudou na mesa. Reabra para carregar os dados novos.');return false}
   return sync({action:'save',id,actor})},
  roll:(label,bonus)=>sync({action:'dice',id,label,expr:'1d20'+(bonus>=0?'+':'')+bonus}),
  usePower:pid=>{choose(id);begin(pid)}
 })
}
function invite(){
 modal('Convidar jogadores',`<p>Copie o link do personagem para o jogador. Quem tiver o link poderá mover o token, editar a ficha e usar poderes. ${location.hostname==="127.0.0.1"?"No modo local, abra o link neste PC.":""}</p>${s.actors.map(a=>`<div class="hor">${portrait(a)}<span class="space">${esc(a.name)}</span><button class="btn" data-id="${a.id}" data-act="copy">${icon('copy',15)}Link</button>${room.keys[a.id]?sq('revoke','lock','Revogar link','data-id="'+a.id+'"'):''}</div>`).join('')}<div id="copyBox"></div>`)
}
function manage(a){
 modal(a.name,`<div class="hor">${portrait(a)} <span>${esc(a.conditions.join(' · ')||'Normal')}<br><small>−${a.bruises} contra Dano</small></span></div>
 ${item('sheet','Editar ficha','Habilidades, condições e poderes','data-id="'+a.id+'"')}
 ${item('recover','Recuperar um estágio de Dano','Um minuto de descanso','data-id="'+a.id+'"')}
 ${item('clear','Remover todas as condições','Limpar Dano, Aflições e penalidades','data-id="'+a.id+'"')}
 <button class="btn danger" data-act="remove" data-id="${a.id}">Remover da cena</button>`)
}
function options(){
 modal('Opções da mesa',`<p>Uma casa equivale a 1,5 m. Use a roda para aproximar e arraste o fundo para mover o mapa. Clique duas vezes em um token para abrir a ficha.</p>
 ${item('names',showNames?'Ocultar nomes dos tokens':'Mostrar nomes dos tokens')}
 ${item('grid',grid?'Ocultar grade':'Mostrar grade')}
 ${item('help','Atalhos e regras da mesa')}
 ${gm?item('erase','Limpar marcações e névoa desta cena')+item('export','Exportar mesa em JSON','Fichas, cena e histórico, sem links de acesso')+item('gmLink','Copiar link privado do mestre','Dá controle total da mesa. Guarde este link só para você.')+item('reset','Reiniciar o encontro','Restaura as fichas originais e invalida os convites.')+ '<div id="copyBox"></div>':item('home','Abrir minha própria mesa')}`)
}
function picker(){
 modal('Cenas',Object.entries(scenes).map(([id,name])=>`<button class="land ${scene===id?'chosen':''}" data-act="scene" data-id="${id}" ${gm?'':'disabled'}><canvas width="180" height="120"></canvas>${esc(name)}${id===scene?icon('check'):''}</button>`).join('')+'<p>As fichas e a iniciativa acompanham a troca de cenário.</p>')
 for(const el of dialog.querySelectorAll('.land')){
   const t=el.querySelector('canvas'),tmp=document.createElement('canvas');if(el.dataset.id!==scene)paintMap(tmp,el.dataset.id)
   t.getContext('2d').drawImage(el.dataset.id===scene?terrain:tmp,0,0,180,120)
 }
}
function allPowers(){
 const a=current()
 if(!control(a))return sheet(a.id)
 let effects=new Map()
 for(const target of s.actors)for(const af of target.afflictions)if(af.sourceId===a.id&&af.sustained)effects.set(af.powerId,af.name)
 modal(a.name,`<div class="hor"><button class="btn" data-act="editPowers">${icon('sheet')} Editar poderes</button>${gm?'<button class="btn" data-act="manage">Condições</button>':''}</div>${[...effects].map(([id,name])=>item('stop','Encerrar '+name,s.stops.some(e=>e.id===a.id&&e.power===id)?'Programado':'Recuperação no fim desta rodada','data-id="'+esc(id)+'"')).join('')}
 ${a.powers.map(p=>`<button class="invite" data-act="power" data-id="${esc(p.id)}">${icon(p.fx)}<span class="desc">${esc(p.name)}<small>${esc(describe(p))}</small></span>${icon('play',15)}</button>`).join('')}`)
}
async function copy(key){
 const url=pageURL+'#mesa='+access.id+'&acesso='+key
 try{await navigator.clipboard.writeText(url);$('copyBox').innerHTML='<p>Link copiado.</p>'}catch{$('copyBox').innerHTML='<label class="field">Copie o link<input readonly value="'+esc(url)+'"></label>';$('copyBox').querySelector('input').select()}
}
function confirmAction(title,text,act,id=''){
 modal(title,`<p>${esc(text)}</p><div class="hor"><button class="btn" data-act="close">Cancelar</button><button class="act" data-act="confirmed" data-id="${id}" data-confirm="${act}">Confirmar</button></div>`)
}
function toggleSide(next=!panels){panels=next;$('side').hidden=!panels;layout();events()}
function showTab(tab){
 if(tab==='notes'&&!gm){sheet(room.role);return}
 if(pane==='notes'&&$('notes')&&$('notes').value!==$('notes').defaultValue){tip('Salve as notas antes de trocar de aba.');return}
 pane=tab;drawTabs();side();events()
}
async function action(act,b){
 let id=b.dataset.id||selected
 switch(act){
 case 'home':if(!shared)localStorage.removeItem('nexoRoom');location.replace(pageURL);location.reload();break
 case 'retry':location.reload();break
 case 'close':close();break
 case 'select':choose(id);break
 case 'tool':cancel(b.dataset.tool);break
 case 'panel':toggleSide();break
 case 'tab':showTab(id);break
 case 'chat':showTab('chat');break
 case 'die':if(await sync({action:'dice',expr:'1d'+id,id:selected}))tip('d'+id+'  ·  '+s.log.at(-1).total);break
 case 'invite':invite();break
 case 'copy':if(!room.keys[id]&&!await sync({action:'invite',id}))break;invite();await copy(room.keys[id]);break
 case 'gmLink':await copy(access.key);break
 case 'revoke':if(await sync({action:'revoke',id}))invite();break
 case 'less':changeZoom(1/1.15);break
 case 'more':changeZoom(1.15);break
 case 'fit':cx=18;cy=12;zoom=1;layout();break
 case 'locate':cx=current().x+.5;cy=current().y+.5;draw();break
 case 'grid':grid=!grid;tools();draw();close();break
 case 'names':showNames=!showNames;draw();close();break
 case 'options':options();break
 case 'scenes':picker();break
 case 'scene':close();cancel();await sync({action:'scene',scene:id});break
 case 'manage':manage(get(id));break
 case 'editPowers':sheet(id,'powers');break
 case 'sheet':sheet(id);break
 case 'power':begin(id);break
 case 'powers':allPowers();break
 case 'cancel':close();cancel();break
 case 'cast':await cast();break
 case 'override':close();await cast(true);break
 case 'notes':if(await sync({action:'notes',text:$('notes').value})){$('notes').defaultValue=$('notes').value;tip('Diário salvo.')};break
 case 'create':modal('Novo personagem',`<label class="field">Nome<input id="newName" maxlength="55" placeholder="Nome do personagem"></label><label class="field"><input type="checkbox" id="enemy"> Oponente</label><button class="act" data-act="add">Criar e abrir ficha</button>`);$('newName').focus();break
 case 'add':if(await sync({action:'create',name:$('newName').value,enemy:$('enemy').checked,x:Math.floor(cx),y:Math.floor(cy)})){const a=s.actors.at(-1);choose(a.id);sheet(a.id)}break
 case 'position':modal('Iniciativa · '+get(id).name,`<label class="field">Valor<input type="number" id="ini" value="${s.order.find(v=>v.id===id).n}"></label><button class="act" data-id="${id}" data-act="posSave">Salvar</button>`);break
 case 'posSave':if(await sync({action:'setInit',id,n:+$('ini').value}))close();break
 case 'recover':case 'clear':case 'erase':close();await sync({action:act,id});break
 case 'remove':confirmAction('Remover personagem','Remover '+get(id).name+' da mesa e revogar o convite associado?','remove',id);break
 case 'reset':confirmAction('Reiniciar o encontro','Restaurar o encontro de exemplo, as fichas e as anotações iniciais? Os convites atuais serão revogados.','reset');break
 case 'round':confirmAction('Próxima rodada','Resolver o fim dos turnos restantes, incluindo progressão e recuperação?','round');break
 case 'confirmed':close();cancel();await sync({action:b.dataset.confirm,id});break
 case 'undo':case 'next':case 'init':cancel();await sync({action:act});break
 case 'stop':close();await sync({action:'stop',id:selected,power:id});tip('Término programado para o fim da rodada.');break
 case 'export':{const url=URL.createObjectURL(new Blob([JSON.stringify(s,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='nexo-mesa.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break}
 case 'help':modal('Guia da mesa',`<p><b>V</b> seleciona e move. <b>H</b> arrasta a câmera. <b>R</b> mede. <b>P</b> sinaliza. <b>T</b> ou o botão direito marca alvos. <b>F</b> abre a ficha.</p><p>Use <b>1 a 6</b> para preparar um poder, <b>Enter</b> para confirmar ou <b>Esc</b> para cancelar. O menu de reticências reúne os demais poderes e o encerramento dos sustentados. Ctrl+Z desfaz uma alteração.</p><p>Za Warudo usa Vontade CD 16, sem Esquiva e com escolha de alvos. Za Warudo 2.0 permite posicionar a explosão e usa Esquiva CD 17 antes de Vontade. O 1º e o 2º graus ficam latentes. A progressão é testada ao encerrar cada turno.</p><p>O mestre decide cobertura, ações permitidas, imunidades, alcance de efeitos especiais e usos narrativos. Críticos usam +5. Condições e defesas podem ser ajustadas na ficha.</p>`);break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(b&&(!b.closest('dialog')||b.closest('dialog')===dialog))action(b.dataset.act,b).catch(e=>tip(e.message))
 else if(e.target===$('notice')&&gm&&['fog','mark'].includes(tool))confirmAction('Limpar marcações','Limpar a névoa e os traços da cena?','erase')
})
$('send').onsubmit=async e=>{e.preventDefault();const t=$('message');if(t.value.trim()&&await sync({action:'message',value:t.value,id:selected}))t.value=''}
$('dice').innerHTML=[4,6,8,10,12,20,100].map(n=>`<button class="die d${n}" data-act="die" data-id="${n}">d${n}</button>`).join('')
document.addEventListener('keydown',e=>{
 if(!room||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]')||e.repeat)return
 const k=e.key.toLowerCase()
 if((e.metaKey||e.ctrlKey)&&k==='z'&&gm){e.preventDefault();if(room.undo)sync({action:'undo'});return}
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(k===' '){keySpace=true;return}
 if(k==='escape')cancel()
 if(k==='enter'&&power&&(!e.target.closest('button')||e.target.closest('.spell,.token'))){e.preventDefault();cast()}
 if(k==='f')sheet()
 const mapping={v:'select',t:'target',p:'ping',r:'measure',h:'hand'}
 if(Object.hasOwn(mapping,k))cancel(mapping[k])
 if(/^[1-6]$/.test(k))$('hot').querySelectorAll('.spell')[+k-1]?.click()
})
document.addEventListener('keyup',e=>{if(e.code==='Space')keySpace=false})
window.addEventListener('blur',()=>keySpace=false)
new ResizeObserver(layout).observe(stage)
async function load(){
 const cmd=access?null:{action:'new'}
 if(!access)access={id:uid(),key:uid()}
 if(!await sync(cmd))return
 document.addEventListener('visibilitychange',()=>refresh())
 function poll(){
  if(!document.hidden&&!busy)sync()
  setTimeout(poll,realtime?.()?12000:1450)
 }
 setTimeout(poll,1450)
}
load()
