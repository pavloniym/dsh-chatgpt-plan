import {timingSafeEqual} from 'node:crypto'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {TransformStream} from 'node:stream/web'
import {API_ORIGIN,normalizeResponsesBody} from './siwc.js'
import {readRequestBody} from './http-body.js'
import {listen,send} from './listener.js'

function sameToken(header,key) {
  if (typeof header !== 'string' || typeof key !== 'string') return false
  const a=Buffer.from(header), b=Buffer.from('Bearer '+key)
  return a.length===b.length && timingSafeEqual(a,b)
}

// Keep the original SSE bytes for DSH while watching structured failures.
// Bound scratch memory and ignore oversized frames rather than buffering prompts.
function observeSse(onFailure) {
  const max=128*1024, decoder=new TextDecoder()
  let buffer='',discard=false
  async function inspect(text) {
    buffer+=text
    for (;;) {
      const match=/\r?\n\r?\n/.exec(buffer)
      if (!match) {
        if (buffer.length>max) {discard=true;buffer=buffer.slice(-3)}
        return
      }
      const frame=buffer.slice(0,match.index)
      buffer=buffer.slice(match.index+match[0].length)
      if (!discard&&frame.length<=max) {
        let event
        try {
          const data=frame.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n')
          event=JSON.parse(data)
        } catch { /* heartbeat or non-JSON event */ }
        if (event?.type==='response.failed'||event?.type==='error') {
          const error=event.response?.error??event.error??event
          if(error.code==='subscription_sharing_usage_limit_exceeded') await onFailure(429,{error})
          if(error.code==='subscription_sharing_invalid_user') await onFailure(401,{error})
          if(error.code==='subscription_sharing_user_not_eligible') await onFailure(403,{error})
        }
      }
      discard=false
    }
  }
  return new TransformStream({
    async transform(chunk,controller){await inspect(decoder.decode(chunk,{stream:true}));controller.enqueue(chunk)},
    async flush(){await inspect(decoder.decode()+'\n\n')},
  })
}

export async function startRelay({readGrant,getBlock,onResponse,fetch}) {
  const server=await listen(async (req,res) => {
    if (req.url!=='/v1/responses' || req.method!=='POST') {
      return send(res,404,{error:{code:'not_found',message:'Only POST /v1/responses is supported.'}})
    }
    const grant=await readGrant(false)
    if (!sameToken(req.headers.authorization,grant?.relayKey)) {
      return send(res,401,{error:{code:'unauthorized',message:'Invalid local DSH credential.'}})
    }
    const state=getBlock()
    if (state==='exhausted' || state==='plan-disabled' || state==='reauthorize') {
      const status={exhausted:429,'plan-disabled':403,reauthorize:401}[state]
      return send(res,status,{error:{code:state,message:'Review the ChatGPT Plan panel in DSH settings.'}})
    }
    let body
    try { body=JSON.stringify(normalizeResponsesBody(JSON.parse(await readRequestBody(req,48*1024*1024)))) }
    catch (error) {
      if (error?.status===413) res.setHeader('connection','close')
      return send(res,error?.status===413?413:400,{error:{code:'invalid_body',message:'Invalid Responses request body.'}})
    }
    const active=await readGrant(true)
    if (!sameToken(req.headers.authorization,active?.relayKey) || !active?.accessToken || active.expiresAt<=Date.now()) {
      return send(res,503,{error:{code:'session_unavailable',message:'Refresh the connection in DSH settings.'}})
    }
    const abort=new AbortController()
    res.on('close',()=>abort.abort())
    let upstream
    try {
      upstream=await fetch(API_ORIGIN+'/responses',{
        method:'POST',redirect:'error',signal:AbortSignal.any([abort.signal,AbortSignal.timeout(600000)]),
        headers:{authorization:'Bearer '+active.accessToken,accept:'text/event-stream','content-type':'application/json'},body,
      })
    } catch { if (!res.destroyed) send(res,502,{error:{code:'upstream_unavailable',message:'Could not reach OpenAI.'}}); return }
    if (!upstream.ok) {
      const parsed=await upstream.json().catch(()=>null)
      await onResponse(upstream.status,parsed,active)
      const error=parsed?.error
      return send(res,upstream.status,{
        error:{
          code:typeof error?.code==='string'?error.code:'upstream_error',
          message:typeof error?.message==='string'?error.message:'OpenAI rejected the request.',
          ...(typeof error?.param==='string'?{param:error.param}:{}),
        },
      })
    }
    await onResponse(upstream.status,null,active)
    res.writeHead(upstream.status,{'content-type':upstream.headers.get('content-type')||'text/event-stream','cache-control':'no-store','x-content-type-options':'nosniff'})
    if (!upstream.body) return res.end()
    const stream=upstream.body.pipeThrough(observeSse((status,body)=>onResponse(status,body,active)))
    await pipeline(Readable.fromWeb(stream),res).catch(()=>abort.abort())
  })
  return {baseURL:server.origin+'/v1',close:server.close}
}
