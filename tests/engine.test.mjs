import {sqlite} from '../sqlite.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { api } from '../engine.js'

// Mesmo esquema do servidor local com banco isolado para cada teste.
async function session(t) {
  const sql = new DatabaseSync(':memory:')
  sql.exec(readFileSync(new URL('../drizzle/0000_mesas.sql', import.meta.url), 'utf8'))
  t.after(() => sql.close())
  const db=sqlite(sql)
  const id = crypto.randomUUID(), gm = crypto.randomUUID()
  let version
  async function request(cmd, key=gm, status=200, base=version) {
    const req = new Request('http://localhost/api', {
      method:'POST', headers:{'content-type':'application/json'},
      body:JSON.stringify({id,key,cmd,version:base})
    })
    const response = await api(req, db)
    const data = await response.json()
    assert.equal(response.status,status,data.error || 'Resposta inesperada')
    if (data.version) version = data.version
    return data
  }
  const start = await request({action:'new'})
  return {
    gm,start,request,
    read:key=>request(undefined,key,200,null),
    invite:async id=>(await request({action:'invite',id})).keys[id]
  }
}
const actor = (data,id) => data.s.actors.find(a=>a.id===id)
const save = a => ({action:'save',id:a.id,actor:a})

test('sala privada, visibilidade de ficha, revogação e acesso ao token correto', async t=>{
  const {gm,request,read,invite,start}=await session(t)
  assert.equal(start.role,'gm')
  assert.equal(start.version,1)
  const key=await invite('jovan')
  const a=actor(start,'titan')
  a.complications='Segredo da campanha'
  a.bio='Biografia privada'
  await request(save(a))
  await request({action:'notes',text:'Plano secreto'})
  const player=await read(key)
  assert.deepEqual(player.keys,{})
  assert.equal(player.s.notes,'')
  assert.equal(player.role,'jovan')
  assert.ok(actor(player,'jovan').powers.length)
  assert.equal(actor(player,'titan').powers.length,0)
  assert.doesNotMatch(JSON.stringify(player),/Segredo da campanha|Plano secreto|Biografia privada/)
  await request({action:'move',id:'titan',x:6,y:4},key,400)
  await request({action:'reset'},key,400)
  await request({action:'invite',id:'titan'},key,400)
  await request({action:'move',id:'jovan',x:6,y:4},key)
  assert.equal(actor(await read(gm),'jovan').x,6)
  await request({action:'revoke',id:'jovan'})
  assert.match((await request(undefined,key,400)).error,/revogado/)
  assert.notEqual(await invite('jovan'),key)
})

test('ficha persiste detalhes, objeto, poder cumulativo, retrato e áreas fracionárias', async t=>{
  const {start,request,read}=await session(t)
  const a=actor(start,'neve')
  Object.assign(a,{object:true,complications:'Acidente',bio:'Origem',notes:'Descrição',gear:'Blusa',
    advantages:'Ritual',portrait:'data:image/jpeg;base64,AAAA',weakened:3})
  Object.assign(a.powers[0],{area:7.5,cumulative:true,penetrating:88})
  a.afflictions=[{sourceId:'forjado',powerId:'forjado',dc:999,degree:3}]
  await request(save(a))
  const b=actor(await read(),'neve')
  for(const k of ['object','complications','bio','notes','gear','advantages','portrait','weakened'])assert.equal(b[k],a[k])
  assert.deepEqual(b.afflictions,[])
  assert.equal(b.powers[0].cumulative,true)
  assert.equal(b.powers[0].area,7.5)
  assert.equal(b.powers[0].penetrating,b.powers[0].rank)
})

test('rolagem, chat, versão otimista e desfazer movimento', async t=>{
  const {gm,request,read}=await session(t)
  const a=await request({action:'message',value:'/r 2d6 + 3'})
  const entry=a.s.log.at(-1)
  assert.equal(entry.kind,'dice')
  assert.ok(entry.total>=5&&entry.total<=15)
  const b=await request({action:'dice',expr:'1d20+5',label:'Ataque'})
  assert.match(b.s.log.at(-1).title,/Ataque/)
  assert.ok((await request(undefined)).same)
  await request({action:'dice',expr:'d0'},gm,400)
  await request({action:'message',value:'Teste de chat'},gm,409,a.version)
  const c=await request({action:'message',value:'Teste de chat'})
  assert.equal(c.s.log.at(-1).kind,'chat')
  const before=actor(c,'jovan')
  const d=await request({action:'move',id:'jovan',x:99,y:-20})
  assert.equal(actor(d,'jovan').x,35)
  assert.equal(actor(d,'jovan').y,0)
  assert.ok(d.undo)
  await request({action:'undo'})
  assert.deepEqual(actor(await read(),'jovan'),before)
})

test('ordem de iniciativa, turno do jogador e passagem de rodada', async t=>{
  const {request,invite}=await session(t)
  const key=await invite('jovan')
  await request({action:'init'},key,400)
  const first=await request({action:'next'},key)
  assert.equal(first.s.turn,1)
  await request({action:'next'},key,400)
  const rerolled=await request({action:'init'})
  assert.equal(rerolled.s.order.length,4)
  assert.ok(rerolled.s.order.every((v,i,list)=>i===0||v.n<=list[i-1].n))
  const leader=rerolled.s.order[0].id
  const edited=await request({action:'setInit',id:leader,n:-10})
  assert.equal(edited.s.order[edited.s.turn].id,leader)
  const next=await request({action:'round'})
  assert.equal(next.s.round,2)
  assert.equal(next.s.turn,0)
})

test('Sutil 2 mantém fonte e graus ocultos, sem removê-los em edição do alvo', async t=>{
  // Vontade 3 + 8 = 11 contra CD 16, um grau invisível e depois dois.
  t.mock.method(Math,'random',()=>.375)
  const {request,invite,read}=await session(t)
  const key=await invite('titan')
  const power={action:'power',id:'jovan',power:'time6',targets:['titan']}
  const initial=await request(power)
  const af=actor(initial,'titan').afflictions[0]
  assert.equal(af.degree,1)
  assert.equal(af.condition,'')
  assert.equal(actor(initial,'spark').afflictions.length,0)
  const visible=actor(await read(key),'titan')
  assert.deepEqual(visible.afflictions,[])
  visible.name='Bastião II'
  await request(save(visible),key)
  assert.equal(actor(await read(),'titan').afflictions.length,1)
  const round=await request({action:'round'})
  assert.equal(actor(round,'titan').afflictions[0].degree,2)
  assert.ok(round.s.log.some(e=>e.lines?.some(l=>l.includes('Progressivo'))))
  const player=await read(key)
  assert.doesNotMatch(JSON.stringify(player),/Za Warudo|Progressivo|time6/)
  const edit=actor(round,'titan')
  edit.afflictions=[]
  await request(save(edit))
  assert.deepEqual(actor(await read(),'titan').afflictions,[])
})

test('Sustentado e Recuperação Instantânea encerram no limite da rodada',async t=>{
  t.mock.method(Math,'random',()=>.001)
  const {request,invite,read}=await session(t)
  const key=await invite('titan')
  const power=await request({action:'power',id:'jovan',power:'time6',targets:['titan']})
  assert.deepEqual(actor(power,'titan').conditions,['Paralisado'])
  const queued=await request({action:'stop',id:'jovan',power:'time6'})
  assert.equal(queued.s.stops.length,1)
  assert.deepEqual((await read(key)).s.stops,[])
  assert.deepEqual(actor(queued,'titan').conditions,['Paralisado'])
  const round=await request({action:'round'})
  assert.deepEqual(actor(round,'titan').conditions,[])
  assert.deepEqual(actor(round,'titan').afflictions,[])
})

test('salvar a ficha durante Tonto por Dano não torna a condição permanente',async t=>{
  // Ataque +10 acerta Esquiva 6, Resistência 10 + 3 contra CD 19 falha por 6.
  const sequence=[.5,.11]
  t.mock.method(Math,'random',()=>sequence.shift()??.5)
  const {start,request}=await session(t)
  const a=actor(start,'titan')
  a.impervious=0
  await request(save(a))
  const applied=await request({action:'power',id:'neve',power:'ice',targets:['titan']})
  const stunned=actor(applied,'titan')
  assert.equal(stunned.damageDazed,true)
  assert.equal(stunned.bruises,1)
  await request(save(stunned))
  const end=actor(await request({action:'round'}),'titan')
  assert.deepEqual(end.conditions,[])
  assert.equal(end.bruises,1)
  assert.equal(actor(await request({action:'recover',id:'titan'}),'titan').bruises,0)
})

test('neblina do mestre oculta o token na cena correta',async t=>{
  const {request,invite,read}=await session(t)
  const key=await invite('jovan')
  const marked=await request({action:'mark',fog:true,a:{x:22,y:11},b:{x:20,y:9}})
  assert.ok(actor(marked,'titan'))
  const player=await read(key)
  assert.equal(actor(player,'titan'),undefined)
  assert.ok(player.s.order.some(e=>e.id==='hidden'))
  await request({action:'scene',scene:'lab'})
  assert.ok(actor(await read(key),'titan'))
})
