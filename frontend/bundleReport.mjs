import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const graph = JSON.parse(readFileSync('dist/.vite/manifest.json'))
const visited = new Set()
function visit(key) {
    if (visited.has(key)) return
    visited.add(key)
    for (const dep of graph[key].imports ?? []) visit(dep)
}
for (const key of ['index.html','src/pages/Workspace.jsx','src/components/workspace/CodeEditor.jsx']) {
    if (graph[key]) visit(key)
    const assets = [...visited].map(id => readFileSync('dist/' + graph[id].file))
    console.log(key, assets.reduce((n,b) => n+b.length,0), assets.reduce((n,b) => n+gzipSync(b).length,0))
}
