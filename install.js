// Installation events are optional and can arrive after the first interaction.
(()=>{
 if(!window.isSecureContext||!/^https?:$/.test(location.protocol))return;

 const button=document.getElementById('installApp');
 const help=document.getElementById('installHelp');
 const standalone=matchMedia('(display-mode: standalone)');
 const apple=/iPhone|iPad|iPod/i.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const android=/Android/i.test(navigator.userAgent);
 let deferred,installed=false;

 function update(){
  const inApp=standalone.matches||navigator.standalone===true;
  button.hidden=installed||inApp||!(apple||android||deferred);
  if((installed||inApp)&&help.open)help.close()
 }
 function instructions(){
  document.getElementById('iosHelp').hidden=!apple;
  document.getElementById('androidHelp').hidden=!android;
  document.getElementById('browserHelp').hidden=apple||android;
  help.showModal()
 }
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  deferred=event;
  update()
 });
 window.addEventListener('appinstalled',()=>{
  installed=true;
  deferred=null;
  update()
 });
 standalone.addEventListener?.('change',update);
 window.addEventListener('pageshow',update);
 button.onclick=async()=>{
  if(!deferred)return instructions();
  const invitation=deferred;
  deferred=null;
  button.disabled=true;
  try{
   const choice=await invitation.prompt()||await invitation.userChoice;
   if(choice?.outcome==='accepted')installed=true
  }catch{
   if(!installed)instructions()
  }finally{
   button.disabled=false;
   update()
  }
 };
 update();

 const offline=document.getElementById('offlineNote');
 const connection=()=>{offline.hidden=navigator.onLine};
 window.addEventListener('online',connection);
 window.addEventListener('offline',connection);
 connection();
 if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Offline support unavailable',error))
 }
})();
