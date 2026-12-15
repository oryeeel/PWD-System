const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {transformSync} = require('esbuild')
const {createElement:h} = require('react')
const {renderToStaticMarkup} = require('react-dom/server')
const {StaticRouter} = require('react-router-dom')

const records = ['Male','Female','Male'].map((gender,i) => ({
  pwdId:'TEST-'+i, firstName:'Example'+i, gender, status:i===2?'Inactive':'Active',
  disabilityType:'Physical Disability', age:30
}))

function render(page,path) {
  const source = readFileSync(require.resolve('../src/pages/'+page+'.jsx'),'utf8')
  const {code} = transformSync(source,{loader:'jsx',format:'cjs'})
  const mod = {}
  const mocks = {
    '../utils/disabilities':require('../src/utils/disabilities.js'),
    '../utils/recordsApi':{useRecords:()=>({records})},
    '../utils/storage':{getSession:()=>({role:'Admin'})},
    '../utils/apiFetch':{}, '../components/ArchivedRecords':{},
    '../utils/barangays':{barangays:[]},
    '../utils/pwdIdSort':{comparePwdIds:(a,b)=>a.localeCompare(b)}
  }
  new Function('module','require',code)(mod,id=>mocks[id] ?? require(id))
  return renderToStaticMarkup(h(StaticRouter,{location:path},h(mod.exports.default)))
}

test('dashboard cards open the matching PWD records',()=>{
  const dashboard = render('Dashboard','/')
  for (const [label,expected] of Object.entries({
    'TOTAL PWDS':[0,1,2], MALE:[0,2], FEMALE:[1], 'ACTIVE CASES':[0,1]
  })) {
    const card = dashboard.match(/<a\b[^>]*class="overview-stat"[^>]*>.*?<\/a>/gs)
      .find(link=>link.includes('<small>'+label+'</small>'))
    const path = card.match(/href="([^"]+)"/)[1]
    assert.ok(card.includes('<strong>'+expected.length+'</strong>'))
    const list = render('Records',path)
    assert.deepEqual(records.flatMap((r,i)=>list.includes(r.firstName)?[i]:[]),expected,label)
  }
})
