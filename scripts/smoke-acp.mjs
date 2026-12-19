/* Integration smoke, with a preinstalled @deepseek-ai/dsh 0.3.0-rc.4.
 * Run in an isolated network namespace with only loopback up:
 * node scripts/smoke-acp.mjs /absolute/path/to/dsh
 */
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {createInterface} from 'node:readline'
import {pathToFileURL} from 'node:url'

const bin=resolve(process.argv[2]??'')
assert.ok(process.argv[2],'Pass the absolute path to the DSH CLI')
assert.deepEqual((await readFile('/proc/net/route','utf8')).trim().split('\n').slice(1),[],'Run with no network route except loopback')
const home=await mkdtemp(join(tmpdir(),'dsh-chatgpt-acp-'))
const profile=join(home,'profiles','acp','cordis.patch.yml')
const patch=join(home,'test.patch.yml')
const preload=join(home,'stub.mjs')
const provider='pavloniym-chatgpt-plan', model='gpt-6.3-astra'
const moduleUrl=new URL('../index.js',import.meta.url).href
const env={...process.env,HOME:home,DSH_HOME:home,DSH_TELEMETRY_DISABLED:'1',NODE_OPTIONS:''}
for(const key of Object.keys(env)) if (/proxy/i.test(key) || key.endsWith('_API_KEY')) delete env[key]
const args=['--profile','acp','--patch',patch]
try {
  assert.match(execFileSync(bin,['--version'],{env,encoding:'utf8'}),/^0\.3\.0-rc\.4\s*$/)
  await writeFile(patch,
    "- id: session-log-deepseek\n  disabled: true\n- insert:\n    - id: dsh-chatgpt-plan\n      name: "+JSON.stringify(moduleUrl)+"\n")
  await writeFile(preload,`
    import assert from 'node:assert/strict';
    import {appendFileSync} from 'node:fs';
    const raw=globalThis.fetch;
    globalThis.fetch=async (input,options={})=>{
      const url=new URL(typeof input==='string'||input instanceof URL?input:input.url);
      if (url.hostname==='127.0.0.1') {
        if (url.pathname==='/v1/responses') appendFileSync(process.env.EVIDENCE,'local '+url.origin+'\\n');
        return raw(input,options);
      }
      assert.equal(url.origin,'https://api.openai.com');
      assert.equal(options.headers.authorization,'Bearer stub-fixture-access');
      assert.equal(options.redirect,'error');
      if (url.pathname==='/v1/models') {
        appendFileSync(process.env.EVIDENCE,'catalogue\\n');
        if (process.env.CATALOGUE_OFFLINE==='1') throw new TypeError('Synthetic catalogue offline');
        return Response.json({models:[{slug:'${model}',display_name:'ACP fixture'}]});
      }
      assert.equal(url.pathname,'/v1/responses');
      const body=JSON.parse(options.body);
      assert.equal(body.model,'${model}');
      assert.equal(body.store,false);
      assert.equal(body.stream,true);
      assert.ok(JSON.stringify(body.input).includes('synthetic ACP prompt'));
      appendFileSync(process.env.EVIDENCE,'responses\\n');
      const item={type:'message',id:'msg_fixture',role:'assistant',content:[{type:'output_text',text:'synthetic ACP reply',annotations:[]}]};
      const events=[
        {type:'response.created',response:{id:'resp_fixture'}},
        {type:'response.output_item.added',output_index:0,item},
        {type:'response.output_item.done',output_index:0,item},
        {type:'response.completed',response:{id:'resp_fixture',status:'completed',output:[item],
          usage:{input_tokens:3,output_tokens:1,total_tokens:4}}},
      ];
      return new Response(events.map(event=>'data: '+JSON.stringify(event)+'\\n\\n').join(''),{headers:{'content-type':'text/event-stream'}});
    };
  `)
  execFileSync(bin,['--profile','acp','--dump-config'],{env,stdio:'ignore',timeout:20000})
  // Only for the reproduction: supply the stored runtime URL carried by v0.1.2.
  await writeFile(profile,'\n- id: llm-pi-ai\n  config:\n    providers:\n      '+provider+':\n        api: openai-responses\n        apiKeyEnv: DSH_CHATGPT_PLAN_LOOPBACK\n        baseURL: http://127.0.0.1:61019/v1\n        models:\n          - id: '+model+'\n')
  await writeFile(join(home,'.credentials.yaml'),
    'version: 1\nrefs:\n  DSH_CHATGPT_PLAN_LOOPBACK: stub-fixture-loopback\nrecords:\n  '+provider+'/session:\n    kind: grant\n    payload:\n      version: 1\n      clientId: oaiapp_fixture\n      subject: fixture-subject\n      plan: plus\n      accessToken: stub-fixture-access\n      refreshToken: stub-fixture-refresh\n      relayKey: stub-fixture-loopback\n      expiresAt: '+(Date.now()+3600000)+'\n  '+provider+'/preferences:\n    kind: grant\n    payload:\n      version: 1\n      tokens: 256000\n',{mode:0o600})
  const evidence=join(home,'evidence')
  const workspace=home
  const wanted=JSON.stringify([provider,model])

  async function run(offline) {
    await writeFile(evidence,'')
    const child=spawn(bin,args,{cwd:workspace,env:{...env,EVIDENCE:evidence,CATALOGUE_OFFLINE:offline?'1':'0',
      NODE_OPTIONS:'--import='+pathToFileURL(preload).href},stdio:['pipe','pipe','pipe']})
    const ended=new Promise((done,no)=>{child.once('exit',done);child.once('error',no)})
    child.stdin.on('error',()=>{})
    let logs='',seq=0
    const requests=new Map(),updates=[]
    child.stderr.on('data',data=>{logs=(logs+data).slice(-6000)})
    createInterface({input:child.stdout}).on('line',line=>{
      let msg
      try {msg=JSON.parse(line)} catch {return}
      if (msg.id!==undefined&&msg.method===undefined) {
        const finish=requests.get(msg.id)
        if(finish){requests.delete(msg.id);finish(msg)}
      } else if(msg.method==='session/update') updates.push(msg.params?.update)
    })
    async function rpc(method,params) {
      const id=++seq
      const result=new Promise(done=>requests.set(id,done))
      child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')
      const msg=await Promise.race([result,ended.then(code=>{throw Error(method+' DSH exited '+code+': '+logs)}),new Promise((_,no)=>setTimeout(()=>no(Error(method+' timed out: '+logs)),15000).unref())])
      assert.ok(!msg.error,method+': '+JSON.stringify(msg.error)+' '+logs)
      return msg.result
    }
    try {
      await rpc('initialize',{protocolVersion:1,clientCapabilities:{}})
      for(let i=0;i<200 && !(await readFile(evidence,'utf8')).includes('catalogue');i++) await new Promise(r=>setTimeout(r,25))
      assert.match(await readFile(evidence,'utf8'),/catalogue/)
      const settings=await readFile(profile,'utf8')
      assert.doesNotMatch(settings,/127\.0\.0\.1/,settings)
      const session=await rpc('session/new',{cwd:workspace,mcpServers:[]})
      if(offline) {
        assert.doesNotMatch(JSON.stringify(session.configOptions),/pavloniym-chatgpt-plan/)
      } else {
        const selected=await rpc('session/set_config_option',{sessionId:session.sessionId,configId:'model',value:wanted})
        assert.ok(JSON.stringify(selected).includes(provider))
        const peer=await rpc('session/prompt',{sessionId:session.sessionId,prompt:[{type:'text',text:'synthetic ACP prompt'}]})
        assert.equal(peer.stopReason,'end_turn',JSON.stringify({peer,updates,logs}))
        assert.match(JSON.stringify(updates),/synthetic ACP reply/)
        assert.ok(updates.some(update=>update?.sessionUpdate==='usage_update' && update.size===256000),JSON.stringify(updates))
        const seen=await readFile(evidence,'utf8')
        assert.match(seen,/responses/)
        assert.match(seen,/local http:\/\/127\.0\.0\.1:\d+/)
        await rpc('session/close',{sessionId:session.sessionId})
        return seen.match(/local (\S+)/)[1]
      }
    } finally {
      child.stdin.end()
      const timer=setTimeout(()=>child.kill('SIGKILL'),3000).unref()
      try {await ended} finally {clearTimeout(timer)}
    }
  }

  await run(true)
  const first=await run(false)
  const second=await run(false)
  assert.ok(first&&second)
  console.log('ACP rc.4: migrated closed legacy port during offline startup, two real model-selector/prompt runs via live loopback, two stub Responses replies')
} finally {await rm(home,{recursive:true,force:true})}
