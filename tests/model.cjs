const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const path = require('node:path')
const dir = path.resolve(__dirname,'../extension')
const read = name => fs.readFileSync(path.join(dir,name),'utf8')
const model = vm.runInNewContext(read('model.js')+';Model',{URL})
const manifest = JSON.parse(read('manifest.json'))
assert.equal(manifest.manifest_version,3)
assert.deepEqual(manifest.permissions,['storage'])
assert.deepEqual(manifest.content_scripts.map(s=>s.matches),[['https://chatgpt.com/*']])
assert.equal(manifest.host_permissions,undefined)
for (const name of fs.readdirSync(dir).filter(n=>n.endsWith('.js'))) {
  const source = read(name)
  new vm.Script(source)
  assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|eval|innerHTML|cookie|webRequest|dispatchEvent|localStorage|iframe|readText)\b/)
}
const url='https://chatgpt.com/c/abc-123'
const task={name:' task ',group:'g',star:true,url}
const check = (...tasks) => model.check({...model.initial(),tasks})
const normalized=check({...task,url:url+'/?key=secret#fragment',extra:1}).tasks[0]
assert.equal(normalized.url,url)
assert.equal(normalized.name,'task')
assert.equal(normalized.extra,undefined)
assert.throws(()=>check(task,{...task,url:'https://chatgpt.com/g/g-abc/c/abc-123'}))
for (const bad of ['javascript:alert(1)','https://chatgpt.com.evil.example/c/id',
  'https://u:p@chatgpt.com/c/id','https://chatgpt.com/share/id','https://chatgpt.com/dots',
  'http://chatgpt.com/c/id','https://chatgpt.com/c/a%2fb','https://chatgpt.com:8888/c/id',
  'https://chatgpt.com/c/a/b',[url],null]) assert.throws(()=>model.link(bad))
for (const bad of [{name:' '},{name:'a'.repeat(81)},{group:'\u202e'},{star:1}])
  assert.throws(()=>check({...task,...bad}))
assert.throws(()=>check(...Array(1001).fill(task)),/1000/)
assert.throws(()=>model.check({...model.initial(),version:2}))
console.log('PASS: schema, restrictions, URL, permissions and static checks')
