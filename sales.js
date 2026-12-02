export const leadSources={site:'Заявка с сайта',call:'Звонок',referral:'Совет',messenger:'Мессенджер',agency:'Ивент-агентство'};
export const ruleFields={leadSource:'Откуда пришло',agencyName:'Название агентства',agencyManager:'Менеджер агентства',agencyChannel:'Ник или телефон менеджера',
  person:'Имя контакта',phone:'Телефон',contact:'Контакт',service:'Направление',venueAddress:'Адрес проведения',
  date:'Дата сделки',arrival:'Время приезда',start:'Время начала',end:'Время окончания',cents:'Бюджет',advance:'Предоплата',owner:'Ответственный',note:'Заметка'};
const defaultRules=id=>id==='advance_paid'?['venueAddress','advance']:[];
export function applicableRules(stage,project,previousStage){
  if(!stage||stage.id===previousStage)return [];
  return stage.required.filter(k=>project.leadSource==='agency'||!['agencyName','agencyManager','agencyChannel'].includes(k));
}
export function missingFields(required,project,paidAdvance){
  return required.filter(k=>{
    if(k==='advance')return !(paidAdvance>0||project.advance?.cents>0);
    if(k==='cents')return !(project.cents>0);
    const text=String(project[k]??'').trim();
    return !text||/^(?:не указан[оаы]?|[-—])$/i.test(text);
  });
}
export const defaultStages=[
  ['lead','Новая заявка'],['offer','Первое касание'],['advance_sent','Предоплата отправлена'],
  ['advance_paid','Предоплата внесена'],['work','Сделка подтверждена'],['done','Успех'],['lost','Провал']
].map(([id,label])=>({id,label,service:'',required:defaultRules(id)}));
export const openDeal=p=>p.stage!=='done'&&p.stage!=='lost';
export const isAdvance=e=>e.direction==='in'&&e.paymentKind==='advance'&&Boolean(e.projectId);
export function stagesFor(stages,service){
  return stages.filter(s=>service==='all'||!s.service||s.service===service);
}
export function normalizeDemo(state){
  if(!state.pipeline){
    state.pipeline={revision:1,stages:structuredClone(defaultStages)};
    for(const entry of state.entries){
      if(entry.direction==='in'&&entry.projectId&&['аванс','предоплата'].includes((entry.category||'').trim().toLowerCase()))entry.paymentKind='advance';
    }
    for(const p of state.projects){
      if(p.stage==='pending'){p.stage='lead';p.tentative=true;}
      else if(p.stage==='work'&&state.entries.some(e=>e.projectId===p.id&&isAdvance(e)))p.stage='advance_paid';
    }
  }
  for(const s of state.pipeline.stages)s.required??=defaultRules(s.id);
  for(const p of state.projects){
    const legacy=(p.client||'').trim().toLowerCase().replace(/\s+/g,' ');
    const code=Object.keys(leadSources).find(k=>leadSources[k].toLowerCase()===legacy)||
      (/^[ие]вент[- ]агентс?т?во$/.test(legacy)?'agency':'');
    p.leadSource??=code;
    if(code)p.client='';
  }
  return state;
}
export function validateStages(stages,projects){
  if(stages.length<3||stages.length>40)return 'Оставьте от 3 до 40 этапов.';
  const names=stages.map(s=>s.label.trim().toLocaleLowerCase('ru'));
  if(names.some(n=>!n||n.length>60)||new Set(names).size!==names.length)return 'Введите разные названия этапов длиной до 60 символов.';
  if(!stages.some(s=>!s.service&&openDeal({stage:s.id})))return 'Оставьте хотя бы один общий открытый этап.';
  if(projects.some(p=>!stagesFor(stages,p.service||'').some(s=>s.id===p.stage)))return 'На изменяемом этапе есть сделки. Перенесите их на другой этап.';
  return '';
}
