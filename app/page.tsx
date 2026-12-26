'use client'
import {useEffect,useState} from 'react'
import {createClient,type Session} from '@supabase/supabase-js'
import {Layers, Plus, Search, Sparkles, ArrowUp, FileText, Trash2} from 'lucide-react'

const initial = [
  {id:1,title:'How an LLM reads a note',body:'A language model can only use information included in its current context or learned during training. It cannot open my notebook on its own.\n\nIn MindVault, the browser sends a question and one selected note to our server. The server adds instructions and calls the model. The API key stays on the server.\n\nEach question starts fresh. If I want the model to remember an earlier answer, I need to include that answer in the next request.'},
  {id:2,title:'What is a token?',body:'A token is a unit of text that a model processes. It might be a word, part of a word or punctuation. The context window limits how many tokens fit in one interaction.'},
  {id:3,title:'Retrieval experiments',body:'Goal — answer questions across many notes.\n\n1. Split long notes into smaller passages.\n2. Create an embedding for each passage.\n3. Retrieve passages similar to the question.\n4. Send the best matches with the question and ask for sources.'}
]
const url=process.env.NEXT_PUBLIC_SUPABASE_URL
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const cloud=url&&key?createClient(url,key):null

export default function Home(){
  const [session,setSession]=useState<Session|null|undefined>(undefined)
  useEffect(()=>{
    if(!cloud)return
    const {data}=cloud.auth.onAuthStateChange((_,session)=>setSession(session))
    return ()=>data.subscription.unsubscribe()
  },[])
  if(!cloud)return url||key?<p>Incomplete Supabase configuration.</p>:<Local/>
  if(session===undefined)return <p>Opening MindVault…</p>
  return session?<Notebook key={session.user.id} session={session}/>:<Login/>
}

function Login(){
  const [signup,mode]=useState(false),[message,report]=useState(''),[busy,wait]=useState(false)
  return <aside style={{maxWidth:420,margin:'12vh auto',borderRadius:18,padding:32}}>
    <header><Layers color="#ba9aff"/>MindVault</header>
    <h2>{signup?'Create your account':'Sign in to your notebook'}</h2>
    <form style={{display:'grid',gap:18,padding:18}} onSubmit={async e=>{
      e.preventDefault()
      const fields=new FormData(e.currentTarget)
      const credentials={email:String(fields.get('email')).trim(),password:String(fields.get('password'))}
      wait(true);report('')
      try{
        const {error}=signup?await cloud!.auth.signUp({...credentials,options:{emailRedirectTo:location.origin}}):
          await cloud!.auth.signInWithPassword(credentials)
        if(error)report(error.message)
        else if(signup)report('Check your email to confirm your account.')
      }catch{report('Unable to reach Supabase.')}finally{wait(false)}
    }}>
      <input required type="email" name="email" autoComplete="email" placeholder="Email" aria-label="Email"/>
      <input required type="password" name="password" minLength={signup?8:1} autoComplete={signup?'new-password':'current-password'} placeholder="Password" aria-label="Password"/>
      <button className="primary" disabled={busy}>{signup?'Create account':'Sign in'}</button>
    </form>
    <output>{message}</output>
    <button disabled={busy} onClick={()=>{mode(!signup);report('')}}>{signup?'Already registered? Sign in':'Create an account'}</button>
  </aside>
}

type Note={id:string,title:string,body:string}
const blank:Note={id:'',title:'',body:''}
function Notebook({session}:{session:Session}){
  const [list,setList]=useState<Note[]>([]),[draft,edit]=useState(blank)
  const [query,search]=useState(''),[dirty,change]=useState(false)
  const [busy,wait]=useState(true),[message,report]=useState('Loading…')
  useEffect(()=>{
    let active=true
    cloud!.from('notes').select('id,title,body').order('created_at',{ascending:false}).then(({data,error})=>{
      if(!active)return
      if(data){setList(data);edit(data[0]??blank)}
      report(error?.message??'Private notebook');wait(false)
    })
    return ()=>{active=false}
  },[])
  useEffect(()=>{
    if(!dirty)return
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty])
  const discard=()=>!dirty||confirm('Discard unsaved edits?')
  function open(n:Note){
    if(discard()){edit(n);change(false);report('Private notebook')}
  }
  async function persist(remove=false){
    if(remove&&!confirm('Delete this note and its edits?'))return
    wait(true)
    try{
      const table=cloud!.from('notes')
      const values={title:draft.title,body:draft.body}
      const action=remove?table.delete().eq('id',draft.id):draft.id?
        table.update(values).eq('id',draft.id):table.insert(values)
      const {data,error}=await action.select('id,title,body').single()
      if(error){report(error.message);return}
      const rest=list.filter(n=>n.id!==draft.id)
      setList(remove?rest:[data,...rest]);edit(remove?rest[0]??blank:data)
      change(false);report(remove?'Deleted':'Saved to Supabase')
    }catch{report('Connection failed. Retry your changes.')}finally{wait(false)}
  }
  return <main>
    <aside>
      <header><Layers color="#ba9aff"/>MindVault</header>
      <span>{session.user.email}</span>
      <button disabled={busy} onClick={async()=>{if(discard()){
        const {error}=await cloud!.auth.signOut({scope:'local'})
        if(error)report(error.message)
      }}}>Sign out</button>
      <button className="primary" disabled={busy} onClick={()=>open(blank)}><Plus size={18}/>New note</button>
      <label><Search size={17}/><input placeholder="Search notes" value={query} onChange={e=>search(e.target.value)}/></label>
      <nav>{list.filter(n=>(n.title+' '+n.body).toLowerCase().includes(query.toLowerCase())).map(n=>
        <button disabled={busy} key={n.id} className={draft.id===n.id?'active':''} onClick={()=>open(n)}><FileText size={16}/><span>{n.title||'Untitled'}</span></button>)}</nav>
    </aside>
    <section>
      <div className="bar"><span role="status">{message}</span>
        <button className="primary" disabled={busy||!dirty} onClick={()=>persist()}>Save</button>
        <button aria-label="Delete note" disabled={busy||!draft.id} onClick={()=>persist(true)}><Trash2 size={17}/></button>
      </div>
      <article>
        <input disabled={busy} aria-label="Note title" placeholder="Untitled" value={draft.title} onChange={e=>{edit({...draft,title:e.target.value});change(true);report('Unsaved edits')}}/>
        <textarea disabled={busy} aria-label="Note content" placeholder="Start writing…" value={draft.body} onChange={e=>{edit({...draft,body:e.target.value});change(true);report('Unsaved edits')}}/>
      </article>
    </section>
    <Ask key={draft.id} note={draft.title+'\n'+draft.body}/>
  </main>
}

function Local(){
  const [notes,set]=useState(initial), [id,select]=useState(1), [query,search]=useState('')
  const [status,save]=useState('Loading…')
  useEffect(()=>{
    try{
      const raw=localStorage.getItem('mindvault.v1')
      if(raw){const list=JSON.parse(raw);set(list);select(list[0].id)}
      save('Local notebook')
    }catch{save('Storage unavailable')}
  },[])
  function commit(list:typeof initial){
    set(list)
    try{localStorage.setItem('mindvault.v1',JSON.stringify(list));save('Saved in this browser')}
    catch{save('Changes unsaved')}
  }
  const note=notes.find(n=>n.id===id)!
  function create(){
    const item={id:Date.now(),title:'',body:''}
    commit([item,...notes]); select(item.id); search('')
  }
  const results=notes.filter(n=>(n.title+' '+n.body).toLowerCase().includes(query.toLowerCase()))
  return <main>
    <aside>
      <header><Layers color="#ba9aff"/>MindVault</header>
      <button className="primary" onClick={create}><Plus size={18}/>New note</button>
      <label><Search size={17}/><input placeholder="Search notes" value={query} onChange={e=>search(e.target.value)}/></label>
      <small>ALL NOTES · {notes.length}</small>
      <nav>{results.map(n=><button key={n.id} className={n.id===id?'active':''} onClick={()=>select(n.id)}><FileText size={16}/><span>{n.title||'Untitled'}</span></button>)}
      {!results.length && 'No matches'}</nav>
    </aside>
    <section key={id}>
      <div className="bar">{status}<button aria-label="Delete note" onClick={()=>{
        if(!confirm('Delete this note?'))return
        const rest=notes.filter(n=>n.id!==id)
        if(rest.length){commit(rest);select(rest[0].id)}
        else{commit([{id:1,title:'',body:''}]);select(1)}
        search('')
      }}><Trash2 size={17}/></button></div>
      <article>
        <small>NOTEBOOK　 /　 {note.body.trim().split(/\s+/).filter(Boolean).length} WORDS</small>
        <input aria-label="Note title" placeholder="Untitled" value={note.title} onChange={e=>commit(notes.map(n=>n===note?{...n,title:e.target.value}:n))}/>
        <textarea aria-label="Note content" placeholder="Start writing…" value={note.body} onChange={e=>commit(notes.map(n=>n===note?{...n,body:e.target.value}:n))}/>
      </article>
    </section>
    <Ask key={id} note={note.title+'\n'+note.body}/>
  </main>
}
function Ask({note}:{note:string}){
  const [q,type]=useState(''), [result,show]=useState(''), [busy,wait]=useState(false)
  const [focus,toggle]=useState(false), [info,report]=useState('')
  async function ask(question:string){
    wait(true);show('');report('')
    try{
      const token=(await cloud?.auth.getSession())?.data.session?.access_token
      const headers=new Headers({'Content-Type':'application/json'})
      if(token)headers.set('Authorization','Bearer '+token)
      const response=await fetch('/api/ask',{method:'POST',headers,body:JSON.stringify({note,question,focus})})
      if(!response.ok){show((await response.json()).error);return}
      const ids=response.headers.get('X-Passages')
      const remaining=response.headers.get('X-RateLimit-Remaining')
      report(response.headers.get('X-Cache')+(remaining===null?' · Free hit':' · '+remaining+' calls left')+' · '+(focus?'Passages '+ids:'Whole note'))
      const reader=response.body!.pipeThrough(new TextDecoderStream()).getReader()
      while(true){
        const {done,value}=await reader.read()
        if(done) break
        show(previous=>previous+value)
      }
    }catch{show('Connection interrupted. Please retry.')}
    finally{wait(false)}
  }
  return <aside className="ai">
    <header><Sparkles color="#be9aff"/>Ask MindVault</header>
    <p>On a cache miss, Groq receives your question and {focus?'up to three passages':'the selected note'}. Answers are cached for 10 minutes.</p>
    <label><input style={{width:'auto'}} type="checkbox" checked={focus} disabled={busy} onChange={e=>toggle(e.target.checked)}/>Focus on keyword matches</label>
    {['Summarize this note','Quiz me on the key ideas','Explain it in simpler terms'].map(s=><button disabled={busy} key={s} onClick={()=>type(s)}>{s}</button>)}
    {info && <small>{info}</small>}
    <output>{result||(busy?'Thinking…':'')}</output>
    <form onSubmit={e=>{e.preventDefault();ask(q)}}><input placeholder="Ask about this note" value={q} disabled={busy} onChange={e=>type(e.target.value)}/><button className="primary" aria-label="Send question" disabled={busy||!q.trim()}><ArrowUp size={18}/></button></form>
  </aside>
}
