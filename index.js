import {createHash,randomBytes,randomUUID} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {accountFromIdToken,API_ORIGIN,AUTH_ORIGIN,buildAuthorizeUrl,CALLBACK_PATH,createPkcePair,DYNAMIC_CLIENT_ID,exchangeAuthorizationCode,hasPlanUsage,newState,parseModelList,refreshTokens,revokeRefreshToken,verifyIdToken} from './lib/siwc.js'
import {classifyResponse,contextWindowFor,isLocalRequest,MAX_CONTEXT_BUDGET,MIN_CONTEXT_BUDGET,PREFIX,PROVIDER,RECORD,RELAY_REF,routeValue,terminalRefresh,toStatus,validContextBudget} from './lib/policy.js'
import {listen,send,callbackPage} from './lib/listener.js'
import {createPromptCache} from './lib/cache.js'
import {startRelay} from './lib/relay.js'
import {readRequestBody} from './lib/http-body.js'

const period=10*60*1000
const networkTimeout=20000
const authTimeout=5*60*1000
const issued=id=>typeof id==='string' && /^oaiapp_[A-Za-z0-9_-]+$/.test(id)
const registered=session=>({version:1,hostId:session.hostId,clientId:session.clientId,subject:session.subject})
const payload=record=>record?.kind==='grant' && record.payload?.version===1 ? record.payload : null
const record=payload=>({kind:'grant',payload})
const modelKey=Object.freeze(['providers',PROVIDER])
const HOST_RECORD='pavloniym-chatgpt-plan/installation'
const PREFS_RECORD='pavloniym-chatgpt-plan/preferences'
const contextStatus=contextBudget=>({contextBudget,minContextBudget:MIN_CONTEXT_BUDGET,maxContextBudget:MAX_CONTEXT_BUDGET})

function normalizedHostId(id) {
  if (typeof id!=='string') return null
  const bare=id.toLowerCase().replace(/^urn:uuid:/,'')
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(bare)) return null
  return 'urn:uuid:'+bare
}

function readyCredentials(credentials) {
  return ['readRecord','modifyRecord','set','unset'].every(key=>typeof credentials?.[key]==='function')
}

function currentRoute(settings) {
  const section=settings.describe?.().find?.(item=>item.ns==='llm-pi-ai')?.value ?? settings.get?.('llm-pi-ai')
  return section?.providers?.[PROVIDER]
}

function isLegacyRoute(value) {
  return value?.apiKeyEnv===RELAY_REF && value.api==='openai-responses' &&
    /^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/v1$/.test(value.baseURL)
}

export function createController({credentials,settings,registerRoute,fetch=globalThis.fetch}) {
  let phase='signed-out', updatedAt=null, models=[], session=null, relay=null, pending=null
  let registration=null, profile=null, publishedKey=null, contextBudget=null
  const cache=createPromptCache()
  let optimize=true, unavailableUntil=0, refreshAfter=0
  let closed=false, tail=Promise.resolve()
  const abortOnClose=new AbortController()
  const network=(url,options={})=>{
    if (![AUTH_ORIGIN,'https://api.openai.com'].includes(new URL(url).origin)) throw new Error('Unsupported OpenAI endpoint')
    return fetch(url,{...options,redirect:'error',signal:AbortSignal.any([abortOnClose.signal,options.signal??AbortSignal.timeout(networkTimeout)])})
  }
  function queue(task) {
    const next=tail.then(()=>closed ? undefined : task())
    tail=next.catch(()=>{})
    return next
  }

  function cancelPending() {
    if (!pending) return
    const target=pending
    pending=null
    clearTimeout(target.timer)
    target.listener.close()
  }

  async function removeLegacyRoute() {
    // v0.1.2 persisted a random port. Withdraw only that old plugin-owned
    // entry, even if OAuth or the model catalogue is currently unavailable.
    if (isLegacyRoute(currentRoute(settings))) {
      await settings.mutate('llm-pi-ai',[{op:'unset',path:[...modelKey]}])
    }
  }

  function closeRoute() {
    cache.clear()
    unavailableUntil=0
    registration?.()
    registration=null
    profile=null
    publishedKey=null
    relay?.close()
    relay=null
  }

  async function updateProvider(active) {
    if (currentRoute(settings)) throw new Error('provider_collision')
    if (!relay) {
      const listener=await startRelay({
        readGrant:refresh=>queue(()=>readSession(refresh)),
        getBlock:()=>session?.blocked ?? (cache.paused()?'context-paused':unavailableUntil>Date.now()?'temporary':null),
        prepare:(body,grant)=>cache.prepare(body,grant,optimize,contextWindowFor(body.model,contextBudget)),
        onResponse:(status,body,grant)=>queue(async ()=>{
          if (closed || session?.clientId!==grant.clientId || session?.relayKey!==grant.relayKey || session.accessToken!==grant.accessToken) return
          if (status===503 && ['subscription_sharing_usage_unavailable','subscription_sharing_user_unavailable'].includes(body?.error?.code)) {
            unavailableUntil=Date.now()+30000
            return
          }
          const block=classifyResponse(status,body)
          if (!block) return
          await credentials.modifyRecord(RECORD,async current=>{
            const active=payload(current)
            if (active?.relayKey!==grant.relayKey || active.accessToken!==grant.accessToken || active.blocked) return undefined
            return record({...active,blocked:block})
          })
          await readSession(false)
          if (session?.blocked && !pending) {
            phase=session.blocked
            updatedAt=Date.now()
          }
        }),
        fetch:network,
      })
      if (closed) {listener.close();return}
      relay=listener
    }
    if (publishedKey!==active.relayKey) {
      await credentials.set(RELAY_REF,active.relayKey)
      if (closed) return
      publishedKey=active.relayKey
    }
    const value=routeValue(relay.baseURL,models,contextBudget)
    if (!registration) registration=registerRoute(value)
    else if (!isDeepStrictEqual(profile,value)) registration.replace(value)
    profile=value
  }

  async function readSession(renew) {
    const previous=session
    session=payload(await credentials.readRecord(RECORD))
    if (previous?.relayKey!==session?.relayKey) {
      cache.clear()
      unavailableUntil=0
      refreshAfter=0
    }
    if (session?.blocked && !pending) phase=session.blocked
    if (!renew || refreshAfter>Date.now() || !session?.accessToken || session.blocked || session.expiresAt>Date.now()+5*60000 || Date.now()<(session.earliestRefreshAt||0)) return session
    // DSH holds its exclusive record lock across the refresh and replacement.
    const committed=await credentials.modifyRecord(RECORD,async current=>{
      const before=payload(current)
      if (!before?.refreshToken || before.blocked || before.expiresAt>Date.now()+5*60000 || Date.now()<(before.earliestRefreshAt||0)) return undefined
      const result=await refreshTokens(before,undefined,network)
      if (!result.ok) {
        if (terminalRefresh(result)) return record({...registered(before),blocked:'reauthorize'})
        // Do not hammer the token endpoint from parallel DSH steps on a
        // transient failure. The old token is usable only up to expiry.
        refreshAfter=Date.now()+30000
        return undefined
      }
      refreshAfter=0
      const next=result.tokens
      if (next.tokenType.toLowerCase()!=='bearer' || !next.refreshToken) return record({...registered(before),blocked:'reauthorize'})
      // Consume the replacement even when it reports plan usage was withdrawn.
      return record({...before,accessToken:next.accessToken,refreshToken:next.refreshToken,
        expiresAt:Date.now()+next.expiresIn*1000,earliestRefreshAt:next.earliestRefreshAt,
        blocked:next.scopes.length&&!hasPlanUsage(next.scopes)?'plan-disabled':null})
    })
    session=payload(committed) ?? payload(await credentials.readRecord(RECORD))
    if (session?.blocked && !pending) phase=session.blocked
    return session
  }

  async function sync() {
    if (pending) return
    updatedAt=Date.now()
    await removeLegacyRoute()
    await readPreferences()
    if (closed) return
    const active=await readSession(true)
    if (closed) return
    if (!active?.accessToken || active.blocked || active.expiresAt<=Date.now()) {
      phase=active?.blocked ?? (active?.accessToken?'unavailable':'signed-out')
      if (!active?.accessToken) closeRoute()
      return
    }
    const response=await network(API_ORIGIN+'/models',{
      headers:{authorization:'Bearer '+active.accessToken,accept:'application/json'},
    })
    const data=await response.json().catch(()=>null)
    if (!response.ok) {
      phase=classifyResponse(response.status,data) ?? 'unavailable'
      if (['plan-disabled','reauthorize','exhausted'].includes(phase)) {
        const blocked=phase
        await credentials.modifyRecord(RECORD,async current=>payload(current)?.accessToken===active.accessToken?record({...active,blocked}):undefined)
        await readSession(false)
      }
      return
    }
    const unique=new Map(parseModelList(data).map(model=>[model.id,model]))
    models=[...unique.values()]
    if (!models.length) { phase='unavailable'; return }
    if (closed) return
    await updateProvider(active)
    if (!closed) phase='ready'
  }
  const resync=async()=>{try {await sync()} catch {phase='unavailable'}}

  async function installationHostId(previous) {
    // OpenAI expects a stable UUID URN, not a bare UUID. Commit it before
    // opening the browser, even for attempts that are canceled or rejected.
    const committed=await credentials.modifyRecord(HOST_RECORD,async current=>{
      const stored=payload(current)
      const id=normalizedHostId(stored?.hostId)??normalizedHostId(previous?.hostId)??'urn:uuid:'+randomUUID()
      return stored?.hostId===id ? undefined : record({version:1,hostId:id})
    })
    const id=normalizedHostId(payload(committed)?.hostId)
    if (!id) throw new Error('Installation identifier was not saved')
    return id
  }

  async function signIn() {
    if (pending) return {ok:false,error:'authorization-in-progress'}
    if (!readyCredentials(credentials)) return {ok:false,error:'credential-store-required'}
    if (currentRoute(settings) && !isLegacyRoute(currentRoute(settings))) return {ok:false,error:'provider-collision'}
    const previous=await readSession(false)
    const hostId=await installationHostId(previous)
    const clientId=issued(previous?.clientId) ? previous.clientId : DYNAMIC_CLIENT_ID
    const state=newState(randomBytes), nonce=newState(randomBytes)
    const pkce=createPkcePair(randomBytes,createHash)
    const lastPhase=phase
    let received=false, redirectUri
    const listener=await listen(async (req,res)=>{
      if (!isLocalRequest(req,{oauthCallback:true}) || req.method!=='GET') return callbackPage(res,403,'Forbidden')
      const url=new URL(req.url,'http://127.0.0.1')
      if (url.pathname!==CALLBACK_PATH) return callbackPage(res,404,'Not found')
      if (received || url.searchParams.get('state')!==state) return callbackPage(res,400,'Invalid or expired request.')
      received=true
      const result=await queue(async ()=>{
        if (pending?.listener!==listener) return false
        clearTimeout(pending.timer)
        try {
          const code=url.searchParams.get('code'), id=url.searchParams.get('client_id')
          if (url.searchParams.has('error') || !code) return false
          const effective=clientId===DYNAMIC_CLIENT_ID?id:clientId
          if (!issued(effective) || (id && id!==effective)) return false
          const exchange=await exchangeAuthorizationCode({clientId:effective,code,verifier:pkce.verifier,redirectUri},undefined,network)
          if (!exchange.ok || exchange.tokens.tokenType.toLowerCase()!=='bearer') return false
          const t=exchange.tokens
          const claims=await verifyIdToken(t.idToken,{clientId:effective,nonce,subject:previous?.subject},{fetch:network})
          const plan=accountFromIdToken(t.idToken).plan
          const scopeOK=hasPlanUsage(t.scopes) && !!t.refreshToken
          if (closed || pending?.listener!==listener) return false
          const next={version:1,hostId,clientId:effective,subject:claims.sub,plan,
            ...(scopeOK?{accessToken:t.accessToken,refreshToken:t.refreshToken,
              relayKey:previous?.relayKey??randomBytes(32).toString('base64url'),expiresAt:Date.now()+t.expiresIn*1000,earliestRefreshAt:t.earliestRefreshAt}
              :{blocked:'plan-disabled'}),
          }
          await credentials.modifyRecord(RECORD,async current=>{
            const stored=payload(current)
            if (stored?.clientId!==previous?.clientId || stored?.subject!==previous?.subject || stored?.refreshToken!==previous?.refreshToken) throw new Error('Registration changed')
            return record(next)
          })
          cache.clear()
          unavailableUntil=0
          refreshAfter=0
          session=next
          phase=scopeOK?'unavailable':'plan-disabled'
          return true
        } catch {return false}
      })
      if (!result && phase==='authorizing') phase=session?.blocked??lastPhase
      const wasCurrent=pending?.listener===listener
      if (wasCurrent) pending=null
      updatedAt=Date.now()
      res.once('finish',()=>listener.close())
      callbackPage(res,result?200:400,result
        ? 'Return to DeepSeek Harness to check the connection. / Вернитесь в DeepSeek Harness для проверки.'
        : 'Sign-in did not finish. Return to DSH and try again. / Вход не завершён. Повторите в DSH.')
      if (result && wasCurrent) void queue(resync)
    })
    if (closed) {listener.close();return {ok:false,error:'disposed'}}
    redirectUri=listener.origin+CALLBACK_PATH
    const timer=setTimeout(()=>void queue(()=>{
      if (pending?.listener!==listener) return
      cancelPending()
      phase=session?.blocked??lastPhase
    }),authTimeout)
    timer.unref()
    pending={listener,timer}
    phase='authorizing'
    const authorization=new URL(buildAuthorizeUrl({clientId,hostId,agentNameHint:'DSH ChatGPT Plan',redirectUri,state,nonce,codeChallenge:pkce.challenge}))
    if (previous?.blocked==='plan-disabled' && !previous.accessToken) authorization.searchParams.set('prompt','consent')
    return {ok:true,url:authorization.href}
  }

  async function signOut() {
    cancelPending()
    closeRoute()
    let revoked=false
    await credentials.modifyRecord(RECORD,async current=>{
      const active=payload(current)
      if (!active) {revoked=true;return undefined}
      if (active.refreshToken) {
        const result=await revokeRefreshToken(active,AbortSignal.timeout(10000),network)
        revoked=result.ok
      } else revoked=true
      return record(registered(active))
    })
    session=null;models=[];phase='signed-out';updatedAt=Date.now()
    await credentials.unset(RELAY_REF)
    await removeLegacyRoute()
    return {ok:true,revoked}
  }

  async function readPreferences() {
    const saved=payload(await credentials.readRecord(PREFS_RECORD))
    contextBudget=validContextBudget(saved?.tokens)?saved.tokens:null
    const enabled=saved?.optimize!==false
    cache.setGuard(saved?.guard===true)
    if (optimize!==enabled) cache.changeMode()
    optimize=enabled
  }

  async function savePreference(patch) {
    await credentials.modifyRecord(PREFS_RECORD,async current=>record({...payload(current),version:1,...patch}))
  }

  async function setGuard(enabled) {
    await savePreference({guard:enabled})
    cache.setGuard(enabled)
    return {ok:true}
  }

  async function setOptimization(enabled) {
    await savePreference({optimize:enabled})
    optimize=enabled
    cache.changeMode()
    return {ok:true}
  }

  async function setContextBudget(tokens) {
    if (!validContextBudget(tokens)) return {ok:false,error:'invalid-context-budget'}
    await savePreference({tokens})
    if (closed) return
    contextBudget=tokens
    if (registration && session?.relayKey) await updateProvider(session)
    return {ok:true}
  }

  async function retry() {
    const active=await readSession(false)
    if (active?.blocked==='exhausted') {
      await credentials.modifyRecord(RECORD,async current=>{
        const stored=payload(current)
        return stored?.blocked==='exhausted' ? record({...stored,blocked:null}) : undefined
      })
    }
    await resync()
    return {ok:true}
  }

  const timer=setInterval(()=>void queue(resync),period)
  timer.unref()
  void queue(resync)
  return {
    status:()=>({...toStatus(phase,session,models,updatedAt),...contextStatus(contextBudget),
      cache:{...cache.status(),optimize,unavailableUntil:unavailableUntil>Date.now()?unavailableUntil:null}}),
    signIn:()=>queue(signIn),
    signOut:()=>queue(signOut),
    retry:()=>queue(retry),
    reconnect:()=>queue(async ()=>{await resync();return {ok:true}}),
    setOptimization:enabled=>queue(()=>setOptimization(enabled)),
    setGuard:enabled=>queue(()=>setGuard(enabled)),
    resume:()=>{cache.resume();return {ok:true}},
    resetStats:()=>{cache.reset();return {ok:true}},
    setContextBudget:tokens=>queue(()=>setContextBudget(tokens)),
    dispose(){closed=true;clearInterval(timer);abortOnClose.abort();cancelPending();closeRoute()},
  }
}

export const name='dsh-chatgpt-plan'
export const inject=['credentials','settings']
export function apply(ctx) {
  let controller=null
  ctx.inject(['piAiProviders'],runtimeCtx=>{
    if (!readyCredentials(runtimeCtx.credentials)) return
    runtimeCtx.effect(()=>{
      const active=createController({
        credentials:runtimeCtx.credentials,settings:runtimeCtx.settings,
        registerRoute:profile=>runtimeCtx.piAiProviders.register(PROVIDER,profile),
      })
      controller=active
      return ()=>{
        if (controller===active) controller=null
        active.dispose()
      }
    })
  })
  ctx.inject(['connection','webServer'],(webCtx)=>{
    webCtx.effect(()=>webCtx.webServer.register({
      kind:'prefix',path:PREFIX,auth:'required',
      async handler(req,res) {
        try {
          if (!isLocalRequest(req)) return send(res,403,{error:'local-only'})
          const rejected=webCtx.connection.requestRejection?.(req)
          if (rejected!==undefined) return send(res,rejected,{error:'authentication-required'})
          const path=req.url
          if (req.method==='GET' && path===PREFIX+'/status') {
            return send(res,200,controller?.status()??{...toStatus('unavailable',null,[],null),...contextStatus(null)})
          }
          if (req.method!=='POST') return send(res,405,{error:'method-not-allowed'})
          if (!controller) return send(res,503,{error:'credential-store-required'})
          if (path===PREFIX+'/sign-in') return send(res,200,await controller.signIn())
          if (path===PREFIX+'/sign-out') return send(res,200,await controller.signOut())
          if (path===PREFIX+'/retry') return send(res,200,await controller.retry())
          if (path===PREFIX+'/reconnect') return send(res,200,await controller.reconnect())
          if (path===PREFIX+'/cache-optimized') return send(res,200,await controller.setOptimization(true))
          if (path===PREFIX+'/cache-standard') return send(res,200,await controller.setOptimization(false))
          if (path===PREFIX+'/guard-enable') return send(res,200,await controller.setGuard(true))
          if (path===PREFIX+'/guard-disable') return send(res,200,await controller.setGuard(false))
          if (path===PREFIX+'/guard-resume') return send(res,200,controller.resume())
          if (path===PREFIX+'/cache-reset') return send(res,200,controller.resetStats())
          if (path===PREFIX+'/context-budget') {
            if (req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json') {
              return send(res,415,{error:'invalid-context-budget'})
            }
            let body
            try {body=JSON.parse(await readRequestBody(req,1024))}
            catch (error) {
              if (error?.status===413) res.setHeader('connection','close')
              return send(res,error?.status===413?413:400,{error:'invalid-context-budget'})
            }
            if (!validContextBudget(body?.tokens)) return send(res,400,{error:'invalid-context-budget'})
            return send(res,200,await controller.setContextBudget(body.tokens))
          }
          return send(res,404,{error:'not-found'})
        } catch { return send(res,500,{error:'local-request-failed'}) }
      },
    }))
  })
}

export default {name,inject,apply}
