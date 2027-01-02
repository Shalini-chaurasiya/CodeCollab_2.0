import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import express from 'express'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
const root='../frontend/dist'
const smoke=process.argv.includes('--smoke')
const manifest=JSON.parse(readFileSync(root+'/.vite/manifest.json'))
const panels=Object.entries(manifest).filter(([key])=>/\/(Workspace|CodeEditor|Board|ChatPanel|VideoCallPanel|VersionHistory|CodeSnippetMessage)\.jsx$/.test(key))
const html=readFileSync(root+'/index.html','utf8').replace('<head>',`<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'self' data: 'unsafe-inline'; connect-src 'none'">
<script>
window.addEventListener('load',()=>setTimeout(()=>{
document.body.dataset.bench=[performance.getEntriesByType('navigation')[0].loadEventEnd,performance.getEntriesByName('first-contentful-paint')[0]?.startTime,performance.memory.usedJSHeapSize,document.getElementById('root').innerText.length].join(',')
},500))
</script>${smoke ? '<script type="module">try { for (const file of '+JSON.stringify(panels.map(([,m])=>'/'+m.file)) +') { const mod=await import(file); if(!mod.default) throw Error(file) } document.body.dataset.panels="loaded" } catch(e) { document.body.dataset.panels=e.message }</script>' : ''}`)
const server=express().get('/',(_,res)=>res.send(html)).use(express.static(root)).listen(0,'127.0.0.1')
await once(server,'listening')
const dir=mkdtempSync(join(tmpdir(),'collab-bench-'))
console.log('Temporary profile',dir)
try {
for(let i=0;i<(smoke?1:3);i++){
const {stdout}=await promisify(execFile)(process.env['ProgramFiles(x86)']+'/Microsoft/Edge/Application/msedge.exe',[
'--headless','--disable-background-networking','--no-first-run','--disable-sync','--user-data-dir='+dir,'--disable-gpu','--disk-cache-size=1','--enable-precise-memory-info','--virtual-time-budget=1500','--dump-dom','http://127.0.0.1:'+server.address().port],{timeout:25000,maxBuffer:5000000})
if (smoke) {
    const result=stdout.match(/data-panels="([^"]+)"/)?.[1]
    console.log('Lazy panel imports',panels.length,result)
    if(result!=='loaded'||panels.length!==7) process.exitCode=1
} else console.log(stdout.match(/data-bench="([^"]+)"/)?.[1]??'No measurement')
}
} finally {server.close()}
