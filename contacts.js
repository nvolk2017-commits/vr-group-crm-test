export const blankDirectory=()=>({agencies:[],contacts:[]});
const tidy=value=>(value||'').trim();
const actual=value=>/^(не указан[оаы]?|[-—])$/i.test(tidy(value))?'':tidy(value);
export const nameKey=value=>tidy(value).toLocaleLowerCase('ru').replace(/\s+/g,' ');
function channelKey(value){
  if(/^\+?[\d\s().-]+$/.test(value)&&/\d/.test(value))return value.replace(/\D/g,'').replace(/^8(\d{10})$/,'7$1');
  return nameKey(value);
}
const identity=r=>JSON.stringify([nameKey(r.name),channelKey(r.phone),channelKey(r.channel)]);
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');

export function mergeDirectory(directory,changes){
  for(const key of ['agencies','contacts']){
    for(const entry of changes[key]){
      const current=directory[key].find(r=>r.id===entry.id);
      if(current){
        for(const [field,value] of Object.entries(entry))if(!current[field])current[field]=value;
      }else directory[key].push(entry);
    }
  }
}

export function rememberDemo(directory,deal,allowUnlinked=false){
  function store(kind,agencyId,name,phone,channel,selected){
    if(!(name||phone||channel))return '';
    const data={kind,agencyId,name,phone,channel};
    const previous=directory.contacts.find(c=>c.id===selected&&c.kind===kind&&c.agencyId===agencyId);
    const compatible=previous&&['name','phone','channel'].every(k=>{
      const key=k==='name'?nameKey:channelKey;
      return !previous[k]||!data[k]||key(previous[k])===key(data[k]);
    });
    if(compatible)for(const k of ['name','phone','channel'])data[k]=previous[k]||data[k];
    const found=directory.contacts.find(c=>c.kind===kind&&c.agencyId===agencyId&&identity(c)===identity(data));
    if(found)return found.id;
    if(compatible){Object.assign(previous,data);return previous.id;}
    data.id=uid();directory.contacts.push(data);return data.id;
  }
  const repId=deal.agencyContactId;
  deal.customerContactId=store('customer','',actual(deal.person)||actual(deal.client),actual(deal.phone),actual(deal.contact),deal.customerContactId);
  deal.agencyId='';deal.agencyContactId='';
  if(deal.leadSource!=='agency')return;
  const name=actual(deal.agencyName),manager=actual(deal.agencyManager),channel=actual(deal.agencyChannel);
  if(!name){
    if((manager||channel)&&!allowUnlinked)throw new Error('Укажите агентство для контакта менеджера.');
    return;
  }
  let agency=directory.agencies.find(a=>nameKey(a.name)===nameKey(name));
  if(!agency){agency={id:uid(),name};directory.agencies.push(agency);}
  deal.agencyId=agency.id;
  deal.agencyContactId=store('agency',agency.id,manager,'',channel,repId);
}

export function initializeDemoDirectory(state){
  if(!state.directory){
    state.directory=blankDirectory();
    for(const project of state.projects)rememberDemo(state.directory,project,true);
  }
  return state;
}
