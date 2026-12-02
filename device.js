const ownerKey='vrgroup.crm.push-owner';
let registrationPromise;
let registration;
export function registerWorker(){
  if('serviceWorker' in navigator && !registrationPromise){
    registrationPromise=navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(reg=>{registration=reg;return reg;}).catch(()=>{registrationPromise=null;return null;});
  }
  return registrationPromise;
}
export function pushSupport(){
  const appleMobile=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(appleMobile&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches)return 'На iPhone с iOS 16.4 или новее откройте CRM в Safari, выберите «Поделиться» → «На экран Домой». Запустите CRM с иконки и откройте настройки снова.';
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))return 'Этот браузер поддерживает только уведомления внутри CRM.';
  if(Notification.permission==='denied')return 'Разрешите уведомления для VR GROUP в настройках устройства.';
  return '';
}
export function deviceEnabled(userId){
  try{return localStorage.getItem(ownerKey)===userId&&window.Notification?.permission==='granted';}catch{return false;}
}
export async function deviceEndpoint(){
  const reg=await navigator.serviceWorker?.getRegistration();
  return (await reg?.pushManager?.getSubscription())?.endpoint||'';
}
export async function syncDevice(userId,api){
  if(pushSupport())return;
  const reg=await registerWorker();
  if(!reg?.pushManager)throw new Error('Служба уведомлений недоступна. Откройте настройки ещё раз.');
  if(Notification.permission!=='granted'){localStorage.removeItem(ownerKey);return;}
  const sub=await reg.pushManager.getSubscription();
  const enabled=sub && (await api('push/status','POST',{endpoint:sub.endpoint})).enabled;
  if(enabled)localStorage.setItem(ownerKey,userId);
  else localStorage.removeItem(ownerKey);
}
export async function setDevicePush(on,state,api){
  if(on){
    const support=pushSupport();
    if(support)throw new Error(support);
    if(!registration)throw new Error('Служба уведомлений запускается. Попробуйте ещё раз.');
    const raw=atob(state.pushKey.replace(/-/g,'+').replace(/_/g,'/'));
    // Safari asks for permission from the subscribe() call in this button gesture.
    let sub;
    try{sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(raw,c=>c.charCodeAt(0))});}
    catch(error){if(error.name==='NotAllowedError')throw new Error(pushSupport()||'Для подключения разрешите уведомления в системном запросе.');throw error;}
    await api('push/device','POST',{endpoint:sub.endpoint});
    localStorage.setItem(ownerKey,state.userId);
    return;
  }
  const reg=await registerWorker();
  if(!reg?.pushManager)throw new Error('Не удалось подключить службу уведомлений. Откройте CRM заново.');
  const sub=await reg.pushManager.getSubscription();
  if(sub){await api('push/device','DELETE',{endpoint:sub.endpoint});await sub.unsubscribe();}
  localStorage.removeItem(ownerKey);
}
export function clearDeviceOwner(){localStorage.removeItem(ownerKey);}
