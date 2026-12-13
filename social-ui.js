(()=>{
 const paths={
  reply:'M9 5 3 11l6 6v-4c6 0 9 1 12 6 0-8-4-11-12-11Z',
  remove:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  more:'M5 12h.1m6.9 0h.1m6.9 0h.1',
  copy:'M9 9h12v12H9ZM15 6V3H3v12h3',
  send:'M3 3 21 12 3 21l3-9Zm3 9h15',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01',
  events:'M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16m-11 5 2 2 4-4',
  market:'M3 7h18v14H3ZM8 10V6a4 4 0 0 1 8 0v4',
  rent:'M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9',
  rides:'M3 17v-6l3-6h12l3 6v6ZM3 11h18M6 14h1m10 0h1M5 17v3m14-3v3'
 };
 function icon(el,key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.classList.add('glyph');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[key]);if(key==='more')path.setAttribute('stroke-width','3.5');
  svg.append(path);el.prepend(svg);
 }
 function button(parent,key,label,compact=false){
  const b=document.createElement('button');
  b.type='button';b.setAttribute('aria-label',label);
  if(compact)b.title=label;else b.textContent=label;
  icon(b,key);parent.append(b);return b;
 }
 function confirmRemoval(title,author,text,verb='删除'){
  return new Promise(resolve=>{
   const dialog=document.createElement('dialog');
   dialog.className='remove-box';dialog.setAttribute('aria-labelledby','remove-title');
   dialog.innerHTML='<h2 id="remove-title"></h2><blockquote><strong></strong><p></p></blockquote><p>确认后所有人都将看不到这条内容。</p><div><button autofocus>取消</button><button></button></div>';
   dialog.querySelector('h2').textContent=title;
   dialog.querySelector('strong').textContent=author;
   dialog.querySelector('blockquote p').textContent=text;
   const [no,yes]=dialog.querySelectorAll('button');
   yes.textContent='确认'+verb;no.onclick=()=>dialog.close();yes.onclick=()=>dialog.close('yes');
   dialog.onclose=()=>{resolve(dialog.returnValue==='yes');dialog.remove()};
   document.body.append(dialog);dialog.showModal();
  });
 }
 window.socialUI={icon,button,confirmRemoval};
 document.querySelectorAll('#sections button').forEach((b,i)=>icon(b,['market','rent','rides','help','events'][i]));
 const send=document.querySelector('.chat-page .compose button');
 if(send)icon(send,'send');
 const forms=document.querySelectorAll('details[name="feedback"]');
 for(const f of forms)f.addEventListener('toggle',()=>{if(f.open)for(const other of forms)if(other!==f)other.open=false});
})();
