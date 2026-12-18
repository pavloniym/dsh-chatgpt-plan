import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyResponse, toStatus, isLocalRequest, terminalRefresh, routeValue } from '../lib/policy.js'

test('only documented plan usage error pauses plan; generic 429 means temporary rate limit', () => {
  assert.equal(classifyResponse(429, {error:{code:'subscription_sharing_usage_limit_exceeded'}}), 'exhausted')
  assert.equal(classifyResponse(429, {error:{code:'rate_limit_exceeded'}}), null)
  assert.equal(classifyResponse(401, {error:{code:'subscription_sharing_invalid_user'}}), 'reauthorize')
  assert.equal(classifyResponse(503, null), null)
  assert.equal(classifyResponse(403, {error:{code:'subscription_sharing_not_authorized'}}), null)
})

test('anonymous status metadata never leaks credentials or identity', () => {
  assert.deepEqual(toStatus('ready', {plan:'pro',email:'private',accessToken:'secret',refreshToken:'secret2'}, [1], 42),
    {state:'ready',plan:'pro',models:1,updatedAt:42})
  assert.equal(toStatus('ready', {plan:'unexpected value'}, [], 0).plan, null)
})

test('sensitive endpoints require loopback and POST same-origin when a browser supplies Origin', () => {
  const request = (remoteAddress, headers, method='POST') => ({socket:{remoteAddress},headers,method})
  assert.equal(isLocalRequest(request('127.0.0.1',{host:'localhost:3000',origin:'http://localhost:3000'})), true)
  assert.equal(isLocalRequest(request('::ffff:127.0.0.1',{host:'127.0.0.1:3000'},'GET')), true)
  assert.equal(isLocalRequest(request('127.0.0.1',{host:'example.org'})), false)
  assert.equal(isLocalRequest(request('127.0.0.1',{host:'localhost:3000',origin:'https://example.org'})), false)
  assert.equal(isLocalRequest(request('127.0.0.1',{host:'localhost:3000','x-forwarded-for':'203.0.113.1'})), false)
  assert.equal(isLocalRequest(request('10.0.0.1',{host:'localhost:3000'})), false)
})

test('terminal refresh failures are distinct from transport errors', () => {
  assert.equal(terminalRefresh({status:400,error:{code:'invalid_grant'}}), true)
  assert.equal(terminalRefresh({status:503,error:'invalid_grant'}), false)
  assert.equal(terminalRefresh({status:null}), false)
})

test('provider uses a dedicated DSH credential reference and advertised model modalities', () => {
  const route=routeValue('http://127.0.0.1:1234/v1',[{id:'m',name:'Model',input:['text','image']}])
  assert.equal(route.baseURL,'http://127.0.0.1:1234/v1')
  assert.equal(route.apiKeyEnv,'DSH_CHATGPT_PLAN_LOOPBACK')
  assert.deepEqual(route.models[0].input,['text','image'])
  assert.ok(!JSON.stringify(route).includes('accessToken'))
})
