import {existsSync} from 'node:fs'
import {spawn} from 'node:child_process'
import Redis from 'ioredis'

const dir='.redis-local/native/Memurai'
const exe=process.cwd()+'/'+dir+'/memurai.exe'
async function ready(){
  const db=new Redis('redis://127.0.0.1:6379',{lazyConnect:true,connectTimeout:500,commandTimeout:700,retryStrategy:()=>null})
  db.on('error',()=>{})
  try{await db.connect();return await db.ping()==='PONG'}
  catch{return false}finally{db.disconnect()}
}
if(existsSync(exe)){
  if(!await ready()){
    try{const child=spawn(exe,['mindvault.conf'],{cwd:dir,windowsHide:true,detached:true,stdio:'ignore'})
    child.on('error',()=>console.warn('Cannot launch Redis')); child.unref()}catch{console.warn('Redis startup failed')}
    for(let i=0;i<15;i++){
      await new Promise(resolve=>setTimeout(resolve,200))
      if(await ready()) break
    }
  }
  console.log(await ready()?'Local Redis: PONG':'Local Redis unavailable. Using fallback.')
}
