import {initial,uid,scenes,distance,character} from './public/data.js'
import {resolvePower,endTurn,rollDice,stopPower,recover} from './public/rules.js'
const die=n=>Math.floor(Math.random()*n)+1
const safe=(v,max=150)=>String(v??'').trim().slice(0,max)
const num=(v,min=0,max=100)=>Math.max(min,Math.min(max,Math.trunc(+v||0)))
function check(ok,msg='Ação não permitida.'){if(!ok)throw Error(msg)}
function point(p){return {x:num(p?.x,0,35),y:num(p?.y,0,23)}}
const identity=s=>typeof s==='string'&&/^[\w-]{1,80}$/.test(s)
const details=['gear','notes','advantages','complications','bio']
const canSeeEffect=(e,role)=>role==='gm'||!e.subtle||e.sourceId===role
function sanitized(a,old,role){
 check(a&&Array.isArray(a.conditions)&&Array.isArray(a.powers)&&Array.isArray(a.skills)&&a.abilities,'Ficha incompleta.')
 let b={...old,name:safe(a.name,100),portrait:/^(?:\.\/img\/(jovan|tank|ice|spark)\.svg|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/.test(a.portrait)?a.portrait:old.portrait}
 check(b.name&&b.portrait.length<210000,'Informe um nome e um retrato pequeno.')
 for(const k of ['pp','pl','dodge','parry','will','fortitude','toughness','impervious','initiative','hero','bruises','weakened'])b[k]=num(a[k],['pp','pl','hero','bruises','impervious','weakened'].includes(k)?0:-50,k==='pp'?9999:100)
 for(const k of details)b[k]=safe(a[k]??old[k],30000)
 b.abilities=Object.fromEntries(Object.keys(old.abilities).map(k=>[k,num(a.abilities[k],-10,100)]))
 b.skills=a.skills.slice(0,80).map(v=>({name:safe(v.name,100),bonus:num(v.bonus,-50)}))
 b.minion=!!a.minion
 b.object=!!a.object
 b.conditions=[...new Set(a.conditions.map(c=>safe(c,60)).filter(Boolean))].slice(0,40)
 // Nunca aceitar graus, CDs ou origens criados no cliente. A ficha só pode
 // encerrar fontes que recebeu. Um grau sem condição também tem origem.
 b.afflictions=old.afflictions.filter(e=>{
  if(e.condition&&!b.conditions.includes(e.condition))return false
  if(!canSeeEffect(e,role)||!Array.isArray(a.afflictions))return true
  return a.afflictions.some(f=>f?.sourceId===e.sourceId&&f.powerId===e.powerId)
 })
 b.damageDazed=!!old.damageDazed&&b.conditions.includes('Tonto')
 if(!b.conditions.includes('Moribundo'))b.dyingFailures=0
 b.independentConditions=b.conditions.filter(c=>old.independentConditions?.includes(c)||
  (!(c==='Tonto'&&b.damageDazed)&&!b.afflictions.some(e=>e.condition===c)))
 b.powers=a.powers.slice(0,60).map(x=>{
  const p={id:identity(x.id)?x.id:uid(),name:safe(x.name,120)||'Poder',notes:safe(x.notes,30000),degrees:[0,1,2].map(i=>safe(x.degrees?.[i],48))}
  for(const k of ['rank','penetrating','weaken','cost','attack'])p[k]=num(x[k],k==='attack'?-50:0,k==='cost'?9999:100)
  p.area=Math.min(100000,Math.max(0,Number(x.area)||0))
  p.crit=num(x.crit||20,16,20);p.penetrating=Math.min(p.rank,p.penetrating)
  for(const k of ['selective','progressive','sustained','instantRecovery','subtle','affectsObjects','multiattack','cumulative'])p[k]=!!x[k]
  for(const [k,opts] of Object.entries({fx:['bolt','ice','time','strike','heal','teleport','speed','leap'],save:['toughness','will','fortitude'],type:['damage','affliction','heal','other'],range:['close','ranged','perception']}))p[k]=opts.includes(x[k])?x[k]:opts[0]
  return p
 })
 return b
}
function exec(s,cmd,actorId,room){
 const gm=actorId==='gm',all=s.actors,find=id=>all.find(a=>a.id===id),a=find(cmd.id),can=a&&(gm||actorId===a.id)
 const log=(title,lines=[],kind='info',who=a?.id,fx)=>{s.log.push({title,lines,kind,who,fx,time:Date.now(),seq:++s.seq});s.log=s.log.slice(-65)}
 const turn=()=>s.order[s.turn]?.id
 const stop=()=>{for(const e of s.stops)for(const b of all)Object.assign(b,stopPower(b,e.id,e.power).patch);s.stops=[]}
 const advance=()=>{
  check(s.order.length,'Role iniciativa primeiro.')
  const b=find(turn()),hidden=b.afflictions.some(e=>e.subtle&&e.degree<3),r=endTurn(b,die)
  Object.assign(b,r.patch)
  if(r.lines.length){
   log('Fim do turno · '+b.name,r.lines,'info',hidden?null:b.id)
   if(hidden)s.log.at(-1).secret=true
  }
  if(++s.turn>=s.order.length){s.turn=0;s.round++;stop()}
 }
 switch(cmd.action){
 case 'move':
  check(can);Object.assign(a,point(cmd));break
 case 'ping':log((gm?'Mestre':find(actorId)?.name)+' sinalizou o mapa',[],'ping',null,{fx:'ping',origin:point(cmd)});break
 case 'message':{
  let v=safe(cmd.value,800);check(v)
  const author=gm?'Mestre':find(actorId)?.name
  if(/^\/(r|rolar|roll)\s/i.test(v))cmd.expr=v.split(/\s+/).slice(1).join('')
  else{log(author,[v],'chat',gm?null:actorId);break}
 }
 case 'dice':{
  let r=rollDice(safe(cmd.expr,64),die);log((can?a.name:gm?'Mestre':find(actorId)?.name)+' · '+(safe(cmd.label,65)||safe(cmd.expr,64)),[r.detail],'dice',can?a.id:null);s.log.at(-1).total=r.total;break
 }
 case 'power':{
  check(can)
  const p=a.powers.find(x=>x.id===cmd.power);check(p,'Poder ausente.')
  const origin=point(a),area=p.area>0,center=area&&p.range==='ranged'?point(cmd.center||a):origin
  let targets=all.filter(t=>cmd.targets?.includes(t.id))
  if(area){targets=all.filter(t=>(t!==a||p.range==='ranged')&&distance(t,center)<=p.area+.001&&(!p.selective||targets.includes(t)))}
  else targets=targets.slice(0,1)
  if(area&&p.fx==='time'&&a.powers.some(k=>k.id==='imm'))targets=targets.filter(t=>t!==a)
  const fx={fx:p.fx,origin,center,area:p.area,targets:targets.map(point)}
  if(p.type==='other'){
   if(['teleport','speed','leap'].includes(p.fx)&&p.id!=='move'){
    check(cmd.center,'Marque o destino.')
    if(p.fx==='leap')check(distance(a,cmd.center)<=8,'Salto limitado a 8 m.')
    Object.assign(a,point(cmd.center));fx.targets=[point(a)]
   }
   log(a.name+' · '+p.name,[p.notes||'Efeito sob arbitragem do mestre.'],'power',a.id,fx)
   if(p.subtle)s.log.at(-1).secret=true
   break
  }
  check(targets.length,'Selecione pelo menos um alvo válido.')
  if(!area&&p.range==='close'&&p.type!=='heal')check(gm&&cmd.override||distance(a,targets[0])<=2.13,'Aproxime-se do alvo para atacar corpo a corpo.')
  const lines=[]
  if(!area&&p.range==='ranged'){
   const d=distance(a,targets[0]);check(d<=p.rank*30||gm&&cmd.override,'Fora do alcance máximo.')
   const mod=d>p.rank*15?-5:d>p.rank*7.5?-2:0
   if(mod)lines.push('Distância · '+mod+' no ataque')
   cmd.mod=num(cmd.mod,-10,10)+mod
  }
  const r=resolvePower({source:a,targets,power:{...p,attack:p.attack+num(cmd.mod,-15,10)},roll:die})
  r.results.forEach((v,i)=>{const t=find(v.id);Object.assign(t,v.patch);lines.push(t.name+' · '+v.summary,...v.lines);fx.targets[i].hit=v.hit})
  log(a.name+' · '+p.name,lines,'power',a.id,fx)
  if(p.subtle)s.log.at(-1).secret=true
  break}
 case 'stop':check(can);if(!s.stops.some(e=>e.id===a.id&&e.power===cmd.power))s.stops.push({id:a.id,power:cmd.power})
  if(!s.order.length)stop()
  log('Encerrar efeito',[s.stops.length?'Recuperação no fim desta rodada.':'Efeito encerrado.'])
  if(a.powers.some(p=>p.id===cmd.power&&p.subtle))s.log.at(-1).secret=true
  break
 case 'next':check(gm||actorId===turn());advance();log('Rodada '+s.round+' · '+find(turn()).name,[],'turn',turn());break
 case 'round':check(gm);do{advance()}while(s.turn!==0);log('Rodada '+s.round,[],'turn',turn());break
 case 'init':check(gm);s.order=all.map(b=>({id:b.id,n:die(20)+b.initiative})).sort((x,y)=>y.n-x.n||find(y.id).initiative-find(x.id).initiative);s.turn=0;s.round=1;log('Iniciativa',s.order.map(v=>find(v.id).name+' · '+v.n));break
 case 'setInit':{check(gm&&a);const old=turn();s.order.find(x=>x.id===a.id).n=num(cmd.n,-50,200);s.order.sort((x,y)=>y.n-x.n);s.turn=s.order.findIndex(x=>x.id===old);break}
 case 'recover':{check(gm&&a);const r=recover(a);Object.assign(a,r.patch);log(a.name+' · Recuperação',r.lines);break}
 case 'clear':check(gm&&a);Object.assign(a,{conditions:[],independentConditions:[],afflictions:[],bruises:0,dyingFailures:0,weakened:0,damageDazed:false});log('Condições removidas · '+a.name);break
 case 'save':check(can);Object.assign(a,sanitized(cmd.actor,a,actorId));log('Ficha atualizada · '+a.name);break
 case 'create':{
  check(gm&&all.length<24,'Máximo de 24 personagens.')
  const id=uid(),b=character(id,safe(cmd.name,55)||'Novo personagem',num(cmd.x,0,35),num(cmd.y,0,23),cmd.enemy?'spark':'ice',cmd.enemy?'enemy':'hero',{powers:[{...initial().actors[0].powers[7],attack:6}]})
  all.push(b);s.order.push({id,n:0});log('Entrou na cena · '+b.name);break}
 case 'remove':check(gm&&a&&all.length>1);{
  const old=turn();s.actors=all.filter(b=>b!==a);s.order=s.order.filter(v=>v.id!==a.id);s.turn=Math.max(0,s.order.findIndex(v=>v.id===old));delete room.keys[a.id];log(a.name+' saiu da cena');break}
 case 'invite':check(gm&&a);room.keys[a.id]=room.keys[a.id]||uid();break
 case 'revoke':check(gm&&a);delete room.keys[a.id];break
 case 'notes':check(gm);s.notes=safe(cmd.text,18000);break
 case 'scene':check(gm&&Object.hasOwn(scenes,cmd.scene));s.scene=cmd.scene;log('Cena · '+scenes[s.scene]);break
 case 'mark':check(gm&&s.marks.length<120,'Limite de marcas. Limpe a cena.');s.marks.push({scene:s.scene,fog:!!cmd.fog,a:point(cmd.a),b:point(cmd.b)});break
 case 'erase':check(gm);s.marks=s.marks.filter(m=>m.scene!==s.scene);break
 case 'reset':check(gm);Object.assign(s,initial());room.keys={};break
 default:throw Error('Comando inválido.')
 }
}
function view(room,role,version){
 let s=structuredClone(room.state)
 if(role!=='gm'){
   s.notes=''
   s.actors=s.actors.filter(t=>t.id===role||!s.marks.some(m=>m.scene===s.scene&&m.fog&&t.x>=Math.min(m.a.x,m.b.x)&&t.x<=Math.max(m.a.x,m.b.x)&&t.y>=Math.min(m.a.y,m.b.y)&&t.y<=Math.max(m.a.y,m.b.y)))
   const visible=id=>s.actors.some(t=>t.id===id)
   for(const a of s.actors){
    a.afflictions=a.afflictions.filter(e=>canSeeEffect(e,role))
    if(a.id!==role){for(const field of details)a[field]='';a.skills=[];a.powers=[]}
   }
   s.stops=s.stops.filter(item=>item.id===role)
   s.log=s.log.filter(e=>(!e.secret||e.who===role)&&(!e.who||visible(e.who)))
   s.order=s.order.map(e=>visible(e.id)?e:{id:'hidden',n:e.n})
 }
 return {s,version,role,keys:role==='gm'?room.keys:{},undo:role==='gm'&&!!room.previous}
}
export async function api(req,db){
 const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
 if(req.method!=='POST'||!req.headers.get('content-type')?.includes('application/json'))return json({error:'Requisição inválida'},400)
 try{
 const {id,key,cmd,version}=await req.json()
 check(identity(id)&&identity(key)&&key.length>=32&&id.length>=32,'Link inválido.')
 if(cmd?.action==='new'){
  const room={gm:key,keys:{},state:initial()}
  await db.create(id,JSON.stringify(room))
  return json(view(room,'gm',1))
 }
 const rec=await db.read(id)
 check(rec,'Mesa não encontrada.');const room=JSON.parse(rec.body)
 const role=room.gm===key?'gm':Object.keys(room.keys).find(k=>room.keys[k]===key)
 check(role&&(role==='gm'||room.state.actors.some(a=>a.id===role)),'Convite inválido ou revogado.')
 if(!cmd)return json(rec.version===version?{same:true}:view(room,role,rec.version))
 if(version!==rec.version)return json({...view(room,role,rec.version),error:'A mesa mudou. Confira e repita a ação.'},409)
 if(cmd.action==='undo'){
  check(role==='gm'&&room.previous);room.state=room.previous;delete room.previous
 }else{
  if(!['invite','revoke','ping','dice','message','notes'].includes(cmd.action))room.previous=structuredClone(room.state)
  exec(room.state,cmd,role,room)
 }
 let data=JSON.stringify(room)
 check(new TextEncoder().encode(data).length<1850000,'Mesa cheia. Reduza o tamanho dos retratos e notas.')
 const updated=await db.update(id,rec.version,data)
 if(!updated)return json({error:'Atualização simultânea. Repita a ação.'},409)
 return json(view(room,role,rec.version+1))
 }catch(e){
  if(e.message?.includes('SQL')||e.name==='TimeoutError'||e.message==='fetch failed')return json({error:'Banco indisponível. Confira a conexão, as chaves e o esquema da mesa.'},503)
  return json({error:e.message},400)
 }
}
