import {createHash} from 'node:crypto'

// SIWC requires stateless HTTP. Keep the latest automatic write, and give
// reusable developer instructions and earlier tool rounds explicit boundaries.
// Do not opt in to a longer lifetime, prewarm, or issue a second request.
const modern=/^gpt-(?:5\.[6-9]|6(?:\.\d+)?)(?:-|$)/
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('base64url')
const count=value=>Number.isSafeInteger(value) && value>=0
const result=item=>item?.type==='function_call_output'

function mark(item,field) {
  const value=item[field]
  const parts=typeof value==='string' ? [{type:'input_text',text:value}] : value
  if (!Array.isArray(parts)) return item
  const last=parts.at(-1)
  if (last?.type!=='input_text' || !last.text) return item
  return {...item,[field]:[...parts.slice(0,-1),{...last,prompt_cache_breakpoint:{mode:'explicit'}}]}
}

function addBoundaries(input) {
  // Leave native markers alone. Never move a message or change tool output text.
  if (input.some(item=>[item.content,item.output].some(parts=>
    Array.isArray(parts) && parts.some(part=>part?.prompt_cache_breakpoint)))) return false
  // Keep the wire shape of text-only tool results stable when a result
  // becomes eligible for an explicit boundary or ages out of the window.
  for (const [i,item] of input.entries()) {
    if (result(item) && typeof item.output==='string' && item.output) {
      input[i]={...item,output:[{type:'input_text',text:item.output}]}
    }
  }
  let developer=-1
  while (input[developer+1]?.role==='developer') developer++
  const targets=[]
  if (developer>=0 && developer<input.length-1) targets.push([developer,'content'])
  // The latest eligible message already gets an implicit breakpoint. Select
  // only the ends of earlier batches, never split a parallel tool round.
  let seenLatest=false, rounds=0
  for (let i=input.length-1;i>developer && rounds<2;i--) {
    if (input[i].role==='user') seenLatest=true
    if (!result(input[i]) || result(input[i+1])) continue
    if (seenLatest) {targets.push([i,'output']);rounds++}
    seenLatest=true
  }
  let changed=false
  for (const [i,field] of targets) {
    const next=mark(input[i],field)
    if (next!==input[i]) {input[i]=next;changed=true}
  }
  return changed
}

// Compare the actual normalized items before adding cache annotations.
// Keep only fixed-size digests, never prompt text, tool results or session IDs.
function fingerprint(body,previous) {
  const hash=createHash('sha256')
  let shared=previous?.length===0
  for (const [index,item] of body.input.entries()) {
    hash.update(JSON.stringify(item)).update('\n')
    if (previous?.length===index+1) shared=hash.copy().digest('base64url')===previous.input
  }
  const tools=digest(body.tools??[])
  const settings=digest([body.model,body.instructions,body.reasoning,body.tool_choice,body.parallel_tool_calls])
  const change=!previous?'first':previous.settings!==settings?'settings':previous.tools!==tools?'tools':
    !shared?'history':previous.length===body.input.length?'same':'extended'
  return {length:body.input.length,input:hash.digest('base64url'),settings,tools,change}
}

function usageOf(usage) {
  const input=usage?.input_tokens, details=usage?.input_tokens_details
  const read=details?.cached_tokens, write=details?.cache_write_tokens
  if (!count(input) || !count(read) || read>input) return null
  return {input,read,write:count(write)&&write<=input-read?write:null}
}

const empty=()=>({requests:0,input:0,read:0,missing:0})
export function createPromptCache() {
  const chats=new Map(), unsupported=new Set()
  let generation=0, totals=empty(), last=null
  let guard=false, paused=false, connection=0
  // The guard follows the live registration, independently of statistics.
  // An answer already in flight can still pause the relay after a stats reset.
  function setGuard(enabled) {
    guard=enabled
    if (!guard) paused=false
  }
  function reset() {
    generation++
    chats.clear()
    totals=empty()
    last=null
  }
  function prepare(body,grant,optimize,contextWindow) {
    const current=generation, model=body.model
    const session=typeof body.prompt_cache_key==='string' && body.prompt_cache_key.trim() ? body.prompt_cache_key : null
    const chat=session && digest(session)
    const previous=chat && chats.get(chat)
    const enabled=optimize && modern.test(model)
    // pi-ai uses one key per session. A fork should be able to reuse its
    // parent's prefix on modern models. Never share keys across registrations.
    if (enabled || !session) {
      body.prompt_cache_key='dsh-'+digest([grant.hostId,grant.clientId,model])
    }
    const snapshot=chat && fingerprint(body,previous?.snapshot)
    const marked=enabled && !unsupported.has(model) && addBoundaries(body.input)
    const mode=!enabled?'standard':unsupported.has(model)?'fallback':'optimized'
    // Keep callbacks independent of the request body and the OAuth grant.
    return track({current,model,chat,snapshot,marked,mode,contextWindow,owner:connection})
  }

  function track({current,model,chat,snapshot,marked,mode,contextWindow,owner}) {
    let finished=false
    return {
      reject(error) {
        if (current!==generation || !marked) return
        const badField=typeof error?.param==='string' && error.param.includes('prompt_cache_breakpoint')
        const rejected=['unknown_parameter','unsupported_parameter','subscription_sharing_unsupported_capability'].includes(error?.code)
        if (badField || (rejected && typeof error.message==='string' && error.message.includes('prompt_cache_breakpoint'))) {
          unsupported.add(model)
        }
      },
      finish(response) {
        if (owner!==connection || finished) return
        finished=true
        const input=response?.usage?.input_tokens
        const overWindow=count(input) && input>contextWindow
        if (overWindow && guard) paused=true
        if (current!==generation) return
        const sample=usageOf(response?.usage)
        const mismatch=Array.isArray(response?.input_transformations) && response.input_transformations.some(
          item=>item?.type==='reasoning' && item.action==='removed' && item.reason==='prefix_mismatch')
        const group=chat && chats.get(chat)
        const series=group?.model===model ? group.series : empty()
        for (const bucket of [totals,series]) {
          if (!sample) {bucket.missing++;continue}
          bucket.requests++
          bucket.input+=sample.input
          bucket.read+=sample.read
        }
        if (chat) {
          chats.delete(chat)
          chats.set(chat,{model,snapshot:response?snapshot:group?.snapshot,series})
          if (chats.size>32) chats.delete(chats.keys().next().value)
        }
        last={model,mode,marked,mismatch,change:snapshot?.change??'unknown',sample,series:chat?{...series}:null,
          input:count(input)?input:null,overWindow,at:Date.now()}
      },
    }
  }
  return {
    prepare,reset,setGuard,
    paused:()=>paused,
    resume(){paused=false},
    changeMode(){reset();unsupported.clear()},
    clear(){connection++;paused=false;reset();unsupported.clear()},
    status:()=>({totals:{...totals},last,limited:unsupported.size>0,guard,paused}),
  }
}
