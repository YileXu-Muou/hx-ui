// Inspect the published declarations, including generic SFCs. Run after build.
import ts from 'typescript'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const pkg=JSON.parse(readFileSync('package.json'))
const entries=Object.entries(pkg.exports).filter(([,entry])=>entry.types)
const program=ts.createProgram(entries.map(([,entry])=>entry.types),{
  strict:true,skipLibCheck:true,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,
  target:ts.ScriptTarget.ES2022,
})
const checker=program.getTypeChecker()
const result={'./style.css':pkg.exports['./style.css']}
for (const [path,entry] of entries) result[path]=entry.import
for (const file of readdirSync('site/examples')) result['site/examples/'+file]='example'

for(const [entry,config] of entries) {
  const file=program.getSourceFile(config.types)
  if(entry==='./icons') {
    assert.match(file.text,/export \* from ['"]@lucide\/vue['"]/)
    result[entry+'.dependency']=pkg.dependencies['@lucide/vue']
    continue
  }
  const runtime=await import('../'+config.import)
  const type=s=>checker.getTypeOfSymbolAtLocation(s,file)
  const print=t=>checker.typeToString(t,file,ts.TypeFormatFlags.NoTruncation).replaceAll(process.cwd()+'/','').replace(/__VLS_\d+/g,'__VLS')
  const prop=(t,key)=>t?.getProperty(key) && type(t.getProperty(key))
  const members=(path,t,skip=()=>false)=>{
    for(const item of t?.getProperties()??[]) {
      const k=item.name
      if(skip(k) || k.startsWith('__@')) continue
      result[path+'.'+k]=[(item.flags & ts.SymbolFlags.Optional)?'?':'!',print(type(item))].join(' ')
    }
  }
  for(const symbol of checker.getExportsOfModule(checker.getSymbolAtLocation(file))) {
    const path=entry+'/'+symbol.name
    const target=symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
    if(!(target.flags & ts.SymbolFlags.Value)) {
      const declared=checker.getDeclaredTypeOfSymbol(target)
      const decl=target.declarations?.find(ts.isTypeAliasDeclaration)
      result[path]=decl ? decl.type.getText().replace(/\s+/g,' ') : 'type'
      if(target.flags & ts.SymbolFlags.Interface) members(path,declared)
      continue
    }
    assert(Object.hasOwn(runtime,symbol.name),'Missing runtime export '+path)
    const value=type(symbol)
    const instance=value.getConstructSignatures()[0]?.getReturnType()
    const call=value.getCallSignatures()[0]
    const context=prop(call?.getReturnType(),'__ctx')?.getNonNullableType()
    if(instance || context) {
      result[path]='component'
      members(path+'.props',prop(instance,'$props') ?? type(call.parameters[0]),k=>k.startsWith('onVnode') || ['class','style','key','ref','ref_for','ref_key'].includes(k))
      members(path+'.slots',prop(instance,'$slots') ?? prop(context,'slots'))
      const exposed=prop(context,'expose')?.getCallSignatures()[0]?.parameters[0]
      members(path+'.expose',exposed ? type(exposed) : instance,k=>k.startsWith('$') || k.startsWith('_') || !!prop(instance,'$props')?.getProperty(k))
    } else if (symbol.name==='createPreferences') {
      members(path+'.return',call.getReturnType())
      result[path]=print(type(call.parameters[0]))
    } else if (call && !value.getProperties().length) {
      // Additional overloads are compatible if all existing signatures remain.
      result[path]=value.getCallSignatures().map(sig=>checker.signatureToString(sig,file,ts.TypeFormatFlags.NoTruncation).replaceAll(process.cwd()+'/',''))
    } else result[path]=call ? print(value) : 'value'
  }
}
const baseline='tests/api-0.4.0.json'
if(process.argv.includes('--baseline')) {
  assert.equal(pkg.version,'0.4.0')
  writeFileSync(baseline,JSON.stringify(result,null,2)+'\n')
} else {
  const old=JSON.parse(readFileSync(baseline))
  // TypeScript orders literal unions by discovery order, which can change with imports.
  const canonical=value=>typeof value==='string' && /^[!?] "[^"]+"( \| "[^"]+")+$/.test(value)
    ? value.slice(0,2)+value.slice(2).split(' | ').sort().join(' | ') : value
  const differences=Object.keys(old).filter(k=>Array.isArray(old[k]) ? old[k].some(sig=>!result[k]?.includes(sig)) : canonical(old[k])!==canonical(result[k]))
  for(const key in result) {
    if(!old[key] && key.includes('.props.') && old[key.split('.props.')[0]] && result[key].startsWith('!')) differences.push(key)
  }
  assert.deepEqual(differences,[], 'Incompatible API changes: '+differences.join(', '))
  console.log('0.4.0 API preserved:',Object.keys(old).length,'entries')
}
