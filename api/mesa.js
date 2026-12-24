import {api} from '../engine.js'

function storage(base,secret){
 async function query(method,params,body){
  const response=await fetch(base+'/rest/v1/nexo_rooms?'+new URLSearchParams(params),{
   method,redirect:'error',signal:AbortSignal.timeout(5000),
   headers:{apikey:secret,'Content-Type':'application/json',
    Prefer:method==='PATCH'?'return=representation':'return=minimal'},
   body:JSON.stringify(body)
  })
  if(!response.ok)throw Error('SQL '+response.status)
  if(method!=='POST')return response.json()
 }
 return {
  create:(id,body)=>query('POST',{}, {id,body,version:1}),
  async read(id){
   const [room]=await query('GET',{select:'version,body',id:'eq.'+id})
   return room
  },
  async update(id,version,body){
   const rows=await query('PATCH',{select:'version',id:'eq.'+id,version:'eq.'+version},
    {body,version:version+1,updated_at:new Date().toISOString()})
   return rows.length===1
  }
 }
}

export default {
 async fetch(request){
  const base=process.env.SUPABASE_URL?.trim().replace(/\/$/,'')
  const secret=process.env.SUPABASE_SECRET_KEY?.trim()
  const publishable=process.env.SUPABASE_PUBLISHABLE_KEY?.trim()
  const fail=(error,status)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}})
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)||!secret?.startsWith('sb_secret_'))
   return fail('Configure SUPABASE_URL e SUPABASE_SECRET_KEY na Vercel e refaça o deploy.',503)
  if(request.headers.get('sec-fetch-site')==='cross-site')return fail('Origem inválida.',403)
  if(Number(request.headers.get('content-length'))>650000)return fail('Envio muito grande.',413)
  const response=await api(request,storage(base,secret))
  if(response.ok && publishable?.startsWith('sb_publishable_')){
   response.headers.set('X-Realtime-Host',new URL(base).host)
   response.headers.set('X-Realtime-Key',publishable)
  }
  return response
 }
}
