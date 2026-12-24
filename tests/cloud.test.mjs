import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/mesa.js'

const id=crypto.randomUUID(), key=crypto.randomUUID()
const url='https://example.supabase.co'
const secret='sb_secret_'+crypto.randomUUID()
const pub='sb_publishable_'+crypto.randomUUID()
async function call(cmd,version,token=key,status=200){
 const res=await handler.fetch(new Request('https://example.vercel.app/api/mesa',{
  method:'POST',headers:{'content-type':'application/json'},
  body:JSON.stringify({cmd,version,id,key:token})
 }))
 const text=await res.text()
 assert.equal(res.status,status,text.slice(0,100))
 assert.ok(!(text+JSON.stringify([...res.headers])).includes(secret))
 if(res.ok)assert.equal(res.headers.get('X-Realtime-Key'),pub)
 return JSON.parse(text)
}
test('Vercel rejeita configuração ausente',async()=>{
 delete process.env.SUPABASE_URL
 await call(null,1,key,503)
})
test('Supabase simulado: convites, concorrência, sigilo e revogação',async t=>{
 Object.assign(process.env,{SUPABASE_URL:url+'/',SUPABASE_SECRET_KEY:secret,SUPABASE_PUBLISHABLE_KEY:pub})
 let row
 t.mock.method(globalThis,'fetch',async (target,options)=>{
  const {origin,pathname,searchParams:p}=new URL(target)
  assert.equal(origin+pathname,url+'/rest/v1/nexo_rooms')
  assert.equal(options.headers.apikey,secret)
  if(options.method==='POST'){
   row=JSON.parse(options.body)
   assert.equal(row.id,id)
   return new Response(null,{status:201})
  }
  assert.equal(p.get('id'),'eq.'+id)
  if(options.method==='GET')return Response.json([row])
  assert.equal(options.method,'PATCH')
  assert.equal(options.headers.Prefer,'return=representation')
  if(p.get('version')!=='eq.'+row.version)return Response.json([])
  Object.assign(row,JSON.parse(options.body))
  return Response.json([{version:row.version}])
 })
 await call({action:'new'})
 const invite=await call({action:'invite',id:'jovan'},1)
 const player=invite.keys.jovan
 assert.ok(player)
 const results=await Promise.all([1,2].map(async n=>{
  const response=await handler.fetch(new Request('https://example.vercel.app/api/mesa',{
   method:'POST',headers:{'content-type':'application/json'},
   body:JSON.stringify({id,key,version:2,cmd:{action:'notes',text:'segredo'+n}})
  }))
  return response.status
 }))
 assert.deepEqual(results.sort(),[200,409])
 const view=await call(null,2,player)
 assert.equal(view.role,'jovan')
 assert.equal(view.s.notes,'')
 assert.deepEqual(view.keys,{})
 assert.equal((await call(null,3,player)).same,true)
 await call({action:'revoke',id:'jovan'},3)
 await call(null,3,player,400)
 globalThis.fetch.mock.mockImplementation(()=>new Response(secret,{status:503}))
 await call(null,4,key,503)
})

test('Realtime assina apenas a mesa aberta e solicita atualização de versão',async t=>{
 const {subscribe}=await import('../public/realtime.js')
 const sent=[],updates=[]
 let socket
 t.mock.timers.enable({apis:['setInterval','setTimeout']})
 const original=globalThis.WebSocket
 t.after(()=>{globalThis.WebSocket=original})
 globalThis.WebSocket=class {
  constructor(url){socket=this;assert.ok(url.includes(pub))}
  send(frame){sent.push(JSON.parse(frame))}
 }
 const active=subscribe('example.supabase.co',pub,id,v=>updates.push(v))
 socket.onopen()
 const topic='realtime:nexo-'+id
 assert.equal(sent[0].topic,topic)
 assert.equal(sent[0].event,'phx_join')
 const emit=msg=>socket.onmessage({data:JSON.stringify(msg)})
 emit({topic,event:'phx_reply',ref:'1',payload:{status:'ok'}})
 assert.ok(active())
 emit({topic,event:'broadcast',payload:{event:'change',payload:{version:5}}})
 assert.deepEqual(updates,[undefined,5])
 socket.onclose()
 assert.equal(active(),false)
})
