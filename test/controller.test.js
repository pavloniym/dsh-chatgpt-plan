import {test} from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync,sign} from 'node:crypto'
import {createController} from '../index.js'
import {RECORD,RELAY_REF,PROVIDER} from '../lib/policy.js'

const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const issuer='https://auth.openai.com',api='https://api.openai.com/v1'
const jwk={...publicKey.export({format:'jwk'}),kid:'fixture'}
function token(claims) {
  const part=value=>Buffer.from(JSON.stringify(value)).toString('base64url')
  const value=part({alg:'RS256',kid:'fixture'})+'.'+part(claims)
  return value+'.'+sign('RSA-SHA256',Buffer.from(value),privateKey).toString('base64url')
}

function fixture() {
  const records=new Map(), slots=new Map(), providers={}
  const credentials={
    async readRecord(k){return records.get(k)},
    async modifyRecord(k,fn){const next=await fn(records.get(k));if(next!==undefined) records.set(k,next);return records.get(k)},
    async set(k,v){slots.set(k,v)},async unset(k){slots.delete(k)},
  }
  const settings={get:()=>({providers}),async mutate(_ns,ops){for(const op of ops) {
    if(op.op==='set') providers[op.path[1]]=op.value
    if(op.op==='unset') delete providers[op.path[1]]
  }}}
  const flow={nonce:'',response:200,refresh:0,revoke:0,requests:0,granted:true}
  const officialFetch=async (url,options)=>{
    assert.equal(options.redirect,'error')
    if(url===issuer+'/.well-known/jwks.json') return Response.json({keys:[jwk]})
    if(url===issuer+'/.well-known/openid-configuration') return Response.json({revocation_endpoint:issuer+'/api/accounts/oauth/revoke'})
    if(url===issuer+'/api/accounts/oauth/revoke') {flow.revoke++;return new Response(null,{status:200})}
    if(url===issuer+'/api/accounts/oauth/token') {
      const body=new URLSearchParams(options.body)
      assert.equal(body.get('client_id'),'oaiapp_fixture')
      assert.equal(body.get('resource'),api)
      if(body.get('grant_type')==='refresh_token') {
        flow.refresh++
        return Response.json({token_type:'Bearer',access_token:'access-next',refresh_token:'refresh-next',expires_in:3600})
      }
      assert.equal(body.get('grant_type'),'authorization_code')
      assert.ok(body.get('code_verifier'))
      const id_token=token({iss:issuer,aud:'oaiapp_fixture',sub:'fixture-user',nonce:flow.nonce,exp:Math.floor(Date.now()/1000)+3600,chatgpt_plan_type:'plus'})
      return Response.json({token_type:'Bearer',access_token:'access-first',refresh_token:'refresh-first',id_token,expires_in:3600,scope:flow.granted?'openid chatgpt.tokens.use.direct':'openid'})
    }
    if(url===api+'/models') return Response.json({models:[{slug:'example-model',display_name:'Example model',input_modalities:['text']}]})
    if(url===api+'/responses') {
      flow.requests++
      assert.match(options.headers.authorization,/^Bearer access-(first|next)$/)
      const req=JSON.parse(options.body)
      assert.equal(req.store,false)
      assert.equal(req.stream,true)
      if(flow.response==='stream-limit') return new Response('event: response.failed\r\ndata: {"type":"response.failed","response":{"error":{"code":"subscription_sharing_usage_limit_exceeded"}}}\r\n\r\n',{headers:{'content-type':'text/event-stream'}})
      if(flow.response===429) return Response.json({error:{code:'subscription_sharing_usage_limit_exceeded',message:'Quota limit'}},{status:429})
      return new Response('data: {"type":"response.completed"}\n\n',{headers:{'content-type':'text/event-stream'}})
    }
    throw new Error('Unexpected upstream')
  }
  return {credentials,settings,providers,records,slots,flow,fetch:officialFetch}
}

async function authorize(controller,f) {
  const result=await controller.signIn()
  assert.equal(result.ok,true)
  const auth=new URL(result.url)
  assert.equal(auth.origin,issuer)
  assert.equal(auth.searchParams.get('code_challenge_method'),'S256')
  assert.equal(auth.searchParams.has('id_token_hint'),false)
  f.flow.nonce=auth.searchParams.get('nonce')
  const callback=new URL(auth.searchParams.get('redirect_uri'))
  assert.equal(callback.hostname,'127.0.0.1')
  callback.searchParams.set('state',auth.searchParams.get('state'))
  callback.searchParams.set('code','fixture-code')
  callback.searchParams.set('client_id','oaiapp_fixture')
  const response=await fetch(callback,{headers:{'sec-fetch-site':'cross-site'}})
  assert.equal(response.status,200)
  await response.text()
  await controller.retry()
}

test('official sign-in, primary-model route, renewal, streamed request, pause and revoke',async t=>{
  const f=fixture(), controller=createController(f)
  t.after(()=>controller.dispose())
  await authorize(controller,f)
  assert.equal(controller.status().state,'ready')
  assert.equal(controller.status().plan,'plus')
  assert.equal(JSON.stringify(controller.status()).includes('access-first'),false)
  const route=f.providers[PROVIDER]
  assert.equal(route.models[0].id,'example-model')
  const localKey=f.slots.get(RELAY_REF)
  assert.notEqual(localKey,'access-first')
  const request=key=>fetch(route.baseURL+'/responses',{method:'POST',headers:{authorization:'Bearer '+key},body:JSON.stringify({input:'hello',model:'example-model'})})
  assert.equal((await request('access-first')).status,401)
  const item=f.records.get(RECORD)
  f.records.set(RECORD,{...item,payload:{...item.payload,expiresAt:Date.now()+1000,earliestRefreshAt:0}})
  const ok=await request(localKey)
  assert.match(await ok.text(),/response\.completed/)
  assert.equal(f.flow.refresh,1)
  assert.equal(f.records.get(RECORD).payload.refreshToken,'refresh-next')
  f.flow.response=429
  assert.equal((await request(localKey)).status,429)
  assert.equal(controller.status().state,'exhausted')
  assert.equal((await request(localKey)).status,429)
  assert.equal(f.flow.requests,2)
  assert.equal(f.records.get(RECORD).payload.blocked,'exhausted')
  f.flow.response=200
  await controller.retry()
  assert.equal((await request(localKey)).status,200)
  f.flow.response='stream-limit'
  const lateLimit=await request(localKey)
  assert.equal(lateLimit.status,200)
  assert.match(await lateLimit.text(),/response.failed/)
  assert.equal(controller.status().state,'exhausted')
  assert.deepEqual(await controller.signOut(),{ok:true,revoked:true})
  assert.equal(f.flow.revoke,1)
  assert.equal(f.providers[PROVIDER],undefined)
  assert.equal(f.records.get(RECORD).payload.refreshToken,undefined)
  assert.equal(f.records.get(RECORD).payload.clientId,'oaiapp_fixture')
  assert.equal(f.slots.has(RELAY_REF),false)
})

test('identity without plan permission never configures DSH inference',async t=>{
  const f=fixture(), controller=createController(f)
  t.after(()=>controller.dispose())
  f.flow.granted=false
  await authorize(controller,f)
  assert.equal(controller.status().state,'plan-disabled')
  assert.equal(f.providers[PROVIDER],undefined)
  assert.equal(f.records.get(RECORD).payload.accessToken,undefined)
})

test('OpenAI host ID is a UUID URN, stays stable across retries before login, and converts legacy bare UUIDs',async t=>{
  const f=fixture()
  const legacy='ba741427-7798-4a05-8e54-111111111111'
  const first=createController(f)
  t.after(()=>first.dispose())
  const hostId=result=>new URL(result.url).searchParams.get('ext_agent_host_id')
  const id=hostId(await first.signIn())
  assert.match(id,/^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  first.dispose()
  const restarted=createController(f)
  t.after(()=>restarted.dispose())
  assert.equal(hostId(await restarted.signIn()),id)
  const upgraded=fixture()
  upgraded.records.set(RECORD,{kind:'grant',payload:{version:1,hostId:legacy,clientId:'oaiapp_fixture',subject:'fixture-user'}})
  const next=createController(upgraded)
  t.after(()=>next.dispose())
  const url=new URL((await next.signIn()).url)
  assert.equal(url.searchParams.get('ext_agent_host_id'),'urn:uuid:'+legacy)
  assert.equal(url.searchParams.get('client_id'),'oaiapp_fixture')
})
