import {createServer} from 'node:http'

export async function listen(handler) {
  const server = createServer({requestTimeout:30000,headersTimeout:10000}, (req,res) => {
    res.on('error', () => {})
    Promise.resolve().then(() => handler(req,res)).catch(() => {
      if (!res.headersSent) send(res,500,{error:{code:'internal_error',message:'Local request failed.'}})
      else res.destroy()
    })
  })
  server.on('clientError', (_error,socket) => socket.destroy())
  await new Promise((resolve,reject) => {
    server.once('error',reject)
    server.listen(0,'127.0.0.1',() => {
      server.removeListener('error',reject)
      server.on('error',() => {})
      resolve()
    })
  })
  return {origin:'http://127.0.0.1:'+server.address().port,close(){server.close();server.closeAllConnections()}}
}

export function send(res,status,value) {
  const body=JSON.stringify(value)
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'})
  res.end(body)
}

export function callbackPage(res,status,message) {
  res.writeHead(status,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'})
  res.end(message)
}
