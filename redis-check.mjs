// Isolated test database on the local development server.
import assert from 'node:assert/strict'
import Redis from 'ioredis'
import {POST} from './app/api/ask/route.ts'
process.env.REDIS_URL='redis://127.0.0.1:6379/14'
process.env.GROQ_API_KEY='mock'
const db=new Redis(process.env.REDIS_URL)
const id=crypto.randomUUID()
let calls=0
globalThis.fetch=async()=>{
  calls++
  return new Response('data: {"choices":[{"delta":{"content":"demo"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}})
}
async function ask(i){
  const r=await POST(new Request('http://localhost/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({note:id,question:String(i)})}))
  await r.text()
  return r
}
const limit='mindvault:limit:local'
try{
  assert.equal(await db.exists(limit),0,'Wait for the test window in local database 14 to expire')
  const existing=new Set(await db.keys('mindvault:*'))
  assert.equal((await ask(0)).headers.get('X-Cache'),'Redis miss')
  const answer=(await db.keys('mindvault:*')).find(k=>k!==limit&&!existing.has(k))
  assert.ok(await db.ttl(answer)>590)
  const results=await Promise.all(Array.from({length:10},(_,i)=>ask(i+1)))
  const blocked=results.filter(r=>r.status===429)
  assert.equal(blocked.length,1)
  assert.ok(Number(blocked[0].headers.get('Retry-After'))>0)
  assert.equal((await ask(0)).headers.get('X-Cache'),'Redis hit')
  assert.equal(calls,10)
  await db.pexpire(limit,50)
  await new Promise(resolve=>setTimeout(resolve,100))
  assert.equal((await ask(12)).status,200)
  await db.pexpire(limit,1000)
  console.log('PASS: cache TTL, concurrent limit, Retry-After, free hit, reset')
  process.exit(0)
}catch(e){console.error(e);process.exit(1)}
