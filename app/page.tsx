'use client'
import {useEffect,useState} from 'react'
import {Layers, Plus, Search, Sparkles, ArrowUp, FileText, Trash2} from 'lucide-react'

const initial = [
  {id:1,title:'How an LLM reads a note',body:'A language model can only use information included in its current context or learned during training. It cannot open my notebook on its own.\n\nIn MindVault, the browser sends a question and one selected note to our server. The server adds instructions and calls the model. The API key stays on the server.\n\nEach question starts fresh. If I want the model to remember an earlier answer, I need to include that answer in the next request.'},
  {id:2,title:'What is a token?',body:'A token is a unit of text that a model processes. It might be a word, part of a word or punctuation. The context window limits how many tokens fit in one interaction.'},
  {id:3,title:'Retrieval experiments',body:'Goal — answer questions across many notes.\n\n1. Split long notes into smaller passages.\n2. Create an embedding for each passage.\n3. Retrieve passages similar to the question.\n4. Send the best matches with the question and ask for sources.'}
]
export default function Home(){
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
      const response=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({note,question,focus})})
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
