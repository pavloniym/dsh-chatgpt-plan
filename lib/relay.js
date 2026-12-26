import {timingSafeEqual} from 'node:crypto'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {TransformStream} from 'node:stream/web'
import {API_ORIGIN,normalizeResponsesBody} from './siwc.js'
import {readRequestBody} from './http-body.js'
import {listen,send} from './listener.js'
import {isLocalRequest} from './policy.js'

function sameToken(header,key) {
  if (typeof header !== 'string' || typeof key !== 'string' || !key) return false
  const a=Buffer.from(header), b=Buffer.from('Bearer '+key)
  return a.length===b.length && timingSafeEqual(a,b)
}

const blockedStatus=new Map([['exhausted',429],['plan-disabled',403],['reauthorize',401]])
const failureStatus=new Map([
  ['subscription_sharing_usage_limit_exceeded',429],
  ['subscription_sharing_invalid_user',401],
  ['subscription_sharing_user_not_eligible',403],
  ['subscription_sharing_usage_unavailable',503],
  ['subscription_sharing_user_unavailable',503],
])
function blocked(res,state) {
  if (state==='context-paused') {
    // This is a manual local stop. A retryable 429/503 would prompt the
    // Harness to resend the same request without user intervention.
    send(res,400,{error:{code:'local_input_guard',message:'ChatGPT Plan paused after an oversized input. Resume in DSH settings → ChatGPT Plan.'}})
    return true
  }
  if (state==='temporary') {
    res.setHeader('retry-after','30')
    send(res,503,{error:{code:'plan_temporarily_unavailable',message:'OpenAI could not verify plan availability. Try again shortly.'}})
    return true
  }
  const status=blockedStatus.get(state)
  if (!status) return false
  send(res,status,{error:{code:state,message:'Review the ChatGPT Plan panel in DSH settings.'}})
  return true
}

// Observe the original stream, never re-encode it or invent usage for DSH.
// Terminal events include a full copy of the output. Bound scratch memory and
// resume at the next event boundary after an oversized frame.
function observeSse(sample,onFailure) {
  const max=4*1024*1024, decoder=new TextDecoder()
  let buffer='',discard=false,terminal=false
  async function inspect(text) {
    if (terminal) return
    let start=Math.max(0,buffer.length-3)
    buffer+=text
    const separator=/\r?\n\r?\n/g
    for (;;) {
      separator.lastIndex=start
      const match=separator.exec(buffer)
      if (!match) {
        if (buffer.length>max || discard) {discard=true;buffer=buffer.slice(-3)}
        return
      }
      const frame=buffer.slice(0,match.index)
      buffer=buffer.slice(separator.lastIndex)
      start=0
      if (discard || frame.length>max) {discard=false;continue}
      let event,type
      try {
        const lines=frame.split(/\r?\n/)
        const data=lines.filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n')
        if (!data || data==='[DONE]') continue
        event=JSON.parse(data)
        type=event?.type??lines.find(line=>line.startsWith('event:'))?.slice(6).trim()
      } catch {continue}
      if (type==='response.completed' || type==='response.incomplete' || type==='response.failed' || type==='error') {
        terminal=true
        buffer=''
        sample.finish(event?.response)
        if (type==='response.failed'||type==='error') {
          const error=event?.response?.error??event?.error??event
          sample.reject(error)
          const status=failureStatus.get(error?.code)
          if (status) await onFailure(status,{error})
        }
        return
      }
    }
  }
  return new TransformStream({
    async transform(chunk,controller){await inspect(decoder.decode(chunk,{stream:true}));controller.enqueue(chunk)},
    async flush(){await inspect(decoder.decode()+'\n\n')},
  })
}

export async function startRelay({readGrant,getBlock,prepare,onResponse,fetch}) {
  const server=await listen(async (req,res) => {
    if (!isLocalRequest(req)) return send(res,403,{error:{code:'local_only',message:'Loopback requests only.'}})
    if (req.url!=='/v1/responses' || req.method!=='POST') {
      return send(res,404,{error:{code:'not_found',message:'Only POST /v1/responses is supported.'}})
    }
    const abort=new AbortController()
    res.once('close',()=>abort.abort())
    const grant=await readGrant(false)
    if (!sameToken(req.headers.authorization,grant?.relayKey)) {
      return send(res,401,{error:{code:'unauthorized',message:'Invalid local DSH credential.'}})
    }
    if (abort.signal.aborted || blocked(res,getBlock())) return
    let payload
    try {payload=normalizeResponsesBody(JSON.parse(await readRequestBody(req,48*1024*1024)))}
    catch (error) {
      if (error?.status===413) res.setHeader('connection','close')
      return send(res,error?.status===413?413:400,{error:{code:'invalid_body',message:'Invalid Responses request body.'}})
    }
    if (abort.signal.aborted) return
    const active=await readGrant(true)
    // An earlier stream or the refresh itself may have blocked the grant
    // while this request was uploading. Never start inference after cancel.
    if (abort.signal.aborted || blocked(res,active?.blocked??getBlock())) return
    if (!sameToken(req.headers.authorization,active?.relayKey) || !active?.accessToken || !(active.expiresAt>Date.now())) {
      return send(res,503,{error:{code:'session_unavailable',message:'Refresh the connection in DSH settings.'}})
    }
    const sample=prepare(payload,active)
    let upstream
    try {
      const body=JSON.stringify(payload)
      payload=null
      upstream=await fetch(API_ORIGIN+'/responses',{
        method:'POST',redirect:'error',signal:AbortSignal.any([abort.signal,AbortSignal.timeout(600000)]),
        headers:{authorization:'Bearer '+active.accessToken,accept:'text/event-stream','content-type':'application/json'},body,
      })
    } catch { if (!res.destroyed) send(res,502,{error:{code:'upstream_unavailable',message:'Could not reach OpenAI.'}}); return }
    if (res.destroyed) {abort.abort();return}
    for (const key of ['x-request-id','retry-after','retry-after-ms']) {
      const value=upstream.headers.get(key)
      if (value) res.setHeader(key,value)
    }
    if (!upstream.ok) {
      const parsed=await upstream.json().catch(()=>null)
      const error=parsed?.error
      sample.reject(error)
      await onResponse(upstream.status,parsed,active)
      return send(res,upstream.status,{
        error:{
          code:typeof error?.code==='string'?error.code:'upstream_error',
          message:typeof error?.message==='string'?error.message:'OpenAI rejected the request.',
          ...(typeof error?.param==='string'?{param:error.param}:{}),
          ...(typeof error?.type==='string'?{type:error.type}:{}),
        },
      })
    }
    if (!upstream.body || !/^text\/event-stream(?:\s*;|$)/i.test(upstream.headers.get('content-type')??'')) {
      if (upstream.body) await upstream.body.cancel().catch(()=>{})
      return send(res,502,{error:{code:'unexpected_response',message:'Expected a Responses event stream.'}})
    }
    res.writeHead(upstream.status,{'content-type':'text/event-stream','cache-control':'no-store','x-content-type-options':'nosniff'})
    const stream=upstream.body.pipeThrough(observeSse(sample,(status,body)=>onResponse(status,body,active)))
    try {await pipeline(Readable.fromWeb(stream),res)}
    catch {abort.abort()}
    finally {sample.finish(null)}
  })
  return {baseURL:server.origin+'/v1',close:server.close}
}
