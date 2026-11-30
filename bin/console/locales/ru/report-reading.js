document.querySelector('[data-reader-back]')?.addEventListener('click',event=>{
  const returnRoute=new URLSearchParams(location.search).get('return')||''
  try { if(new URL(document.referrer).origin===location.origin && history.length>1){event.preventDefault();history.back();return} }catch{}
  if(/^reports(?:\?|$)/.test(returnRoute)){event.preventDefault();location.href='/#'+returnRoute}
})
for(const table of document.querySelectorAll('table')){table.tabIndex=0;table.setAttribute('role','region');table.setAttribute('aria-label','Таблица отчёта — прокрутка по горизонтали')}
