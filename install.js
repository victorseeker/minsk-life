(()=>{
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
 const bar=document.querySelector('#install-bar');
 if(!bar||matchMedia('(display-mode:standalone)').matches||navigator.standalone)return;
 const [install,close]=bar.querySelectorAll('button');
 let prompt;
 let dismissed=false;
 try{dismissed=!!localStorage.getItem('mlInstallDismissed')}catch{}
 const visible=()=>bar.hidden=dismissed||document.querySelector('#note-detail')?.open||false;
 window.addEventListener('beforeinstallprompt',event=>{if(dismissed)return;event.preventDefault();prompt=event;visible()});
 function hide(){dismissed=true;bar.hidden=true;try{localStorage.setItem('mlInstallDismissed','1')}catch{}}
 close.onclick=hide;
 window.addEventListener('appinstalled',hide);
 document.querySelector('#note-detail')?.addEventListener('close',visible);
 visible();
 install.onclick=async()=>{
  if(prompt){
   try{const p=prompt;prompt=null;await p.prompt();if((await p.userChoice).outcome==='accepted')hide();return}catch{}
  }
  const dialog=document.createElement('dialog');
  dialog.className='ml-modal';
  dialog.innerHTML='<form method="dialog"><button aria-label="关闭">×</button></form><h2>把 Minsk Life 放到桌面</h2><p><b>iPhone / iPad</b><br>用 Safari 打开，依次点「共享」→「查看更多」→「添加到主屏幕」→「添加」。如果已看到「添加到主屏幕」，可直接点选。</p><p><b>Android</b><br>用 Chrome 打开，点右上角 ⋮，选择「添加到主屏幕」或「安装应用」。</p><p><b>电脑</b><br>在 Chrome 或 Edge 地址栏右侧点击安装图标，也可以在浏览器菜单中查找「安装」。</p><small>微信或小红书里看不到选项？请先用系统浏览器打开。地图和社区需要联网。</small>';
  document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
 };
})();
