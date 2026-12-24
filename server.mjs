import {sqlite} from './sqlite.js'
import {createServer} from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {api} from './engine.js'
import {extname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'

const host='127.0.0.1'
const port=Number(process.env.PORT)||4784
const origin='http://'+host+':'+port
const autoOpen=process.argv.includes('--abrir')&&process.platform==='win32'

function openBoard(){
 console.log('Mesa local · '+origin+'/')
 if(!autoOpen)return
 const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',origin+'/'],{stdio:'ignore',windowsHide:true})
 browser.on('error',()=>console.warn('Abra o endereço acima no navegador.'))
 browser.unref()
}

// Use sempre a base ao lado deste script, inclusive ao abrir por um atalho.
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
mkdirSync('data',{recursive:true})
const base=new DatabaseSync('data/nexo.sqlite')
if(!base.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='rooms'").get())base.exec(readFileSync('drizzle/0000_mesas.sql','utf8'))
const db=sqlite(base)
const server=createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,origin)
 if(req.headers.host!==host+':'+port||url.origin!==origin||(req.headers.origin&&req.headers.origin!==origin)){
   res.writeHead(403);res.end('Acesso local somente.');return
 }
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
 if(url.pathname==='/api/mesa'){
   let data='',n=0;req.setEncoding('utf8');for await(const chunk of req){n+=chunk.length;if(n>650000)throw Error();data+=chunk}
   const r=await api(new Request(url,{method:req.method,headers:req.headers,body:data||undefined}),db)
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return
 }
 const path=url.pathname==='/'?'/index.html':url.pathname
 if(!/^\/(img\/)?[\w-]+\.(html|js|css|svg)$/.test(path))throw Error()
 const body=readFileSync('public'+path)
 res.writeHead(200,{'Content-Type':({'.js':'text/javascript','.html':'text/html','.svg':'image/svg+xml','.css':'text/css'})[extname(path)]+'; charset=utf-8','Cache-Control':'no-cache','Referrer-Policy':'no-referrer'});res.end(body)
 }catch{res.writeHead(404);res.end('Não encontrado')}
})
server.on('error',async error=>{
 base.close()
 if(error.code==='EADDRINUSE'){
  try{
   const response=await fetch(origin+'/',{redirect:'error',signal:AbortSignal.timeout(2500)})
   if(response.ok&&(await response.text()).includes('<title>Nexo • Mesa de M&M 3e</title>')){
    console.log('O Nexo já está em execução.')
    openBoard()
    return
   }
  }catch{}
  console.error('A porta '+port+' está em uso. Feche o programa que está usando essa porta e tente novamente.')
 }else console.error(error.message)
 process.exitCode=1
})
server.listen(port,host,()=>{
 console.log('Mantenha esta janela aberta durante a sessão. Use Ctrl+C para encerrar.')
 openBoard()
})
