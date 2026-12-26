import test from 'node:test'
import assert from 'node:assert/strict'
import {POST} from './app/api/ask/route.ts'

test('validation, retrieval, streaming, cache and fallback',async()=>{
  const ask=(note,focus=false)=>POST(new Request('http://localhost/api/ask',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({note,question:'tokens',focus})
  }))
  delete process.env.GROQ_API_KEY
  delete process.env.REDIS_URL
  assert.equal((await ask('')).status,400)
  assert.equal((await ask('example')).status,503)
  process.env.GROQ_API_KEY='test-only'
  let calls=0
  globalThis.fetch=async()=>{
    calls++
    const events=['Hello',' world'].map((content,i)=>'data: '+JSON.stringify({
      choices:[{delta:{content},finish_reason:i?'stop':null}]
    })+'\n\n')
    return new Response(events.join('')+'data: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}})
  }
  const note='one\n\ntwo\n\nthree\n\ntokens'
  const first=await ask(note,true)
  assert.equal(first.headers.get('X-Passages'),'4, 1, 2')
  assert.equal(await first.text(),'Hello world')
  assert.equal((await ask(note,true)).headers.get('X-Cache'),'Memory hit')
  assert.equal(calls,1)
  process.env.REDIS_URL='redis://127.0.0.1:1'
  const edited=await ask(note+' edited',true)
  assert.equal(edited.headers.get('X-Cache'),'Memory miss')
  assert.equal(await edited.text(),'Hello world')
  assert.equal(calls,2)
})
