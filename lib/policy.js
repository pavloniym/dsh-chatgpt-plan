export const PROVIDER = 'pavloniym-chatgpt-plan'
export const RELAY_REF = 'DSH_CHATGPT_PLAN_LOOPBACK'
export const RECORD = 'pavloniym-chatgpt-plan/session'
export const PREFIX = '/_dsh/dsh-chatgpt-plan'

export function classifyResponse(status, body) {
  const code = body?.error?.code
  if (status === 429 && code === 'subscription_sharing_usage_limit_exceeded') return 'exhausted'
  if (status === 403 && code === 'subscription_sharing_user_not_eligible') return 'plan-disabled'
  if (status === 401 && code === 'subscription_sharing_invalid_user') return 'reauthorize'
  return null
}

export function toStatus(state, grant, models, updatedAt) {
  const plan = typeof grant?.plan === 'string' ? grant.plan.toLowerCase() : null
  return {state, plan: ['plus','pro','free','go','business','enterprise','edu','team'].includes(plan) ? plan : null, models: models.length, updatedAt}
}

export function isLocalRequest(req, {oauthCallback=false}={}) {
  const {headers={},socket={}} = req
  if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(socket.remoteAddress)) return false
  if (headers.forwarded || Object.keys(headers).some(h => h.startsWith('x-forwarded-'))) return false
  if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(headers.host || '')) return false
  if (!oauthCallback && headers['sec-fetch-site'] === 'cross-site') return false
  return !headers.origin || headers.origin === 'http://' + headers.host || headers.origin === 'https://' + headers.host
}

export function terminalRefresh(result) {
  const code = typeof result.error === 'string' ? result.error : result.error?.code
  return [400,401].includes(result.status) && [
    'invalid_grant','invalid_refresh_token','token_expired','refresh_token_expired',
    'refresh_token_invalidated','refresh_token_reused',
  ].includes(code)
}

export function routeValue(baseURL, models) {
  return {
    displayName: 'ChatGPT Plan',
    api: 'openai-responses', baseURL, apiKeyEnv: RELAY_REF, transport: 'sse',
    defaultContextWindow: 128000, defaultMaxTokens: 32768, defaultInput: ['text'],
    compat: {supportsStrictMode: true},
    models: models.map(({id,name,input,reasoningEfforts}) => ({
      id,name,...(input ? {input} : {}),...(reasoningEfforts !== undefined ? {reasoningEfforts} : {}),
    })),
  }
}
