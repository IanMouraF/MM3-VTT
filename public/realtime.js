// Protocolo Phoenix v1. O canal só dispara uma leitura autenticada da mesa.
export function subscribe(host,key,id,refresh){
 let ready=false
 function connect(){
  let ws
  try{ws=new WebSocket('wss://'+host+'/realtime/v1/websocket?vsn=1.0.0&apikey='+encodeURIComponent(key))}
  catch{return}
  const topic='realtime:nexo-'+id
  let ref=0,lastReply=Date.now()
  const send=(topic,event,payload)=>ws.send(JSON.stringify({topic,event,payload,ref:String(++ref)}))
  ws.onopen=()=>send(topic,'phx_join',{config:{
   broadcast:{ack:false,self:false},presence:{enabled:false,key:''},postgres_changes:[],private:false
  }})
  ws.onmessage=({data})=>{
   let msg
   try{msg=JSON.parse(data)}catch{return}
   if(msg.event==='phx_reply'){
    if(msg.payload?.status!=='ok')return ws.close()
    lastReply=Date.now()
    if(msg.topic===topic&&msg.ref==='1'){ready=true;refresh()}
   }
   if(msg.event==='phx_error'||msg.event==='phx_close')ws.close()
   if(msg.topic===topic&&msg.event==='broadcast'&&msg.payload?.event==='change')
    refresh(msg.payload.payload?.version)
  }
  const timer=setInterval(()=>{
   if(!ready||Date.now()-lastReply>45000)return ws.close()
   if(ws.readyState===1)send('phoenix','heartbeat',{})
  },20000)
  ws.onclose=()=>{ready=false;clearInterval(timer);setTimeout(connect,10000)}
 }
 connect()
 return ()=>ready
}
