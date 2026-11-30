import {pageHeader,escapeHTML,sourceNote,sourceList,sourceReferenceHref} from './ui-components.js'
/* Addressable product topics, rendered by the shared component contract. */
export const ProductTabs={
 jobs(jobs=[]){
  const groups=[['core','Core customer jobs'],['big','Higher-level jobs'],['small','Adjacent jobs handled by other solutions'],['micro','Steps within a job'],['unknown','Level not yet defined']];
  return groups.map(([level,label])=>{const rows=jobs.filter(j=>(['core','big','small','micro'].includes(j.level)?j.level:'unknown')===level);return rows.length?`<section><h3>${label}</h3><ul>${rows.map(j=>`<li>${j.climbReason?sourceNote({text:j.label,title:'Job boundary',content:`<p>${escapeHTML(j.climbReason)}</p>`}):escapeHTML(j.label)}</li>`).join('')}</ul></section>`:''}).join('');
 },
 header(product,active='overview',{title,workspaceName='',back='',backTight=false}={}){
  const name=product.displayLabel||product.displayName||product.label||'';
  const topicTitle=active==='overview'||active==='terms'?'Product':this.topics.find(([id])=>id===active)?.[1]||'Product';
  return pageHeader({title:title||topicTitle,className:'product-head',back,backTight,context:workspaceName&&name&&name!==workspaceName?`Product: ${escapeHTML(name)}`:''})
 },
 /* The product description is section content: the owning reading section keeps the heading. */
 description(product){
  const text=product.description?.what||product.summary||'',entries=(product.description?.evidence||[]).map(raw=>{const row=typeof raw==='string'?{source:raw}:raw,ref=row.url||row.source||'';return {title:row.title||row.label||'Product description',quote:row.quote||'',author:row.author||'',href:sourceReferenceHref(ref),meta:ref}})
  return text?`<p>${entries.length?sourceNote({text,content:sourceList({entries})}):escapeHTML(text)}</p>`:'';
 },
 topics:[['overview','Overview'],['goals','Goals and constraints'],['positioning','Positioning'],['brief','Research brief'],['development','Development']],
 render(){return ''}
};

if(typeof window!=='undefined')window.ProductTabs=ProductTabs;
