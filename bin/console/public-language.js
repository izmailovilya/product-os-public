const fs=require('node:fs')
const path=require('node:path')

function publicStaticLanguage(staticRoot,language=process.env.PRODUCT_OS_LANG) {
  const selected=String(language||'en').trim().toLowerCase().split(/[-_]/)[0]
  const translatedRoot=selected==='ru'?path.join(path.dirname(staticRoot),'locales','ru'):null
  return file=>{
    if(!translatedRoot)return file
    const relative=path.relative(staticRoot,file)
    if(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))return file
    const candidate=path.join(translatedRoot,relative)
    return fs.statSync(candidate,{throwIfNoEntry:false})?.isFile()?candidate:file
  }
}
module.exports={publicStaticLanguage}
