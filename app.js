import {nameKey,mergeDirectory,rememberDemo,initializeDemoDirectory} from './contacts.js?v=8';
import {leadSources,ruleFields,applicableRules,missingFields,defaultStages,openDeal,isAdvance,stagesFor,normalizeDemo,validateStages} from './sales.js?v=8';
import {updateDock,clearDock} from './dock.js';
import {fitGlassSurfaces} from './glass.js';
import {services,categories,routes,dayKey,fromKey,offset,monthAt,formatDay,shortDay,rub,seed,taskStatuses,priorities,demoMembers} from './data.js';
import {pushSupport,registerWorker,deviceEndpoint,setDevicePush,deviceEnabled,clearDeviceOwner,syncDevice} from './device.js';
import {icon} from './icons.js';
const $=q=>document.querySelector(q);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const today=dayKey(new Date());
const monthName=d=>cap(d.toLocaleDateString('ru-RU',{month:'long',year:'numeric'}).replace(' г.',''));
const dateLabel=s=>formatDay(s,{day:'numeric',month:'long'});
const demoKey='vrgroup.crm.demo.v1';
const publishedDemo=document.documentElement.dataset.mode==='public-demo';
const protectedWorkspace=document.documentElement.dataset.mode==='workspace';
let state, user='', screen='', query='', calendarDay=today, weekDay=today;
let financeMonth=today.slice(0,7), direction='all', graphMonths=6, toastTimer, dialogRecord, saving=false;
let serverUnavailable=false, mobileStage='lead', serviceFilter='all';
let taskScope=location.hash==='#tasks'&&new URLSearchParams(location.search).has('inbox')?'inbox':'all';
let taskLayout='list', taskProject='';
let demoBoard='main',boardChange=0,teamSnapshot=[];
const defaultSettings={title:'Рабочее пространство',reminderTime:'09:00',revision:1};
const demoSettingsKey='vrgroup.crm.demo.settings';
function demoSettings(){
  try{return JSON.parse(localStorage.getItem(demoSettingsKey))||defaultSettings;}catch{return defaultSettings;}
}
const demoBoardsKey='vrgroup.crm.demo.boards';
function demoBoards(){
  try{const boards=JSON.parse(localStorage.getItem(demoBoardsKey));if(Array.isArray(boards)&&boards[0]?.id==='main')return boards;}catch{}
  return [{id:'main',title:'Основной канбан'}];
}
const demoStore=()=>demoBoard==='main'?demoKey:demoKey+'.'+demoBoard;
const dialog=$('#dialog');
let pipelineDraft=null;
const randomKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const empty=(title,desc='')=>`<div class="empty"><strong>${title}</strong>${desc?`<p>${desc}</p>`:''}</div>`;
const navLink=(key)=>{
  const unread=key==='tasks'&&state.notices?.some(n=>!n.seen);
  return `<a href="#${key}" ${screen===key?'aria-current="page"':''} ${unread?'aria-label="Задачи, есть новые уведомления"':''}>${icon(key)}<span>${routes[key]}</span>${unread?'<i class="nav-unread" aria-hidden="true"></i>':''}</a>`;
};
const logo=()=>'<div class="brand"><img class="app-icon" src="./apple-touch-icon.png?v=3" alt="" width="38" height="38"><strong>VR<span>·</span>GROUP</strong></div>';
const btn=(action,body,cls='',attrs='')=>`<button type="button" class="${cls}" data-action="${action}" ${attrs}>${body}</button>`;
const tool=(action,symbol,label,attrs='')=>btn(action,icon(symbol),'tool',`aria-label="${esc(label)}" title="${esc(label)}" ${attrs}`);
const pipelineStages=()=>state.pipeline?.stages||defaultStages;
const stageName=id=>pipelineStages().find(s=>s.id===id)?.label||'Этап не найден';
const stageOptions=service=>Object.fromEntries(stagesFor(pipelineStages(),service).map(s=>[s.id,s.label]));
const creatorName=t=>state.members.find(m=>m.id===t.creatorId)?.name||t.creatorName||'Не указан';
const badge=stage=>`<span class="badge ${stage}"><i></i>${esc(stageName(stage))}</span>`;
const recordAttrs=(kind,r)=>`data-kind="${kind}" data-id="${esc(r.id)}"`;
const sortedEvents=date=>state.events.filter(r=>r.date===date).sort((a,b)=>a.time.localeCompare(b.time));
const projectSort=(a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.title.localeCompare(b.title,'ru');
const monthEntries=month=>state.entries.filter(r=>r.date.startsWith(month));
function totals(items){return items.reduce((a,r)=>{a[r.direction]+=r.cents;return a;},{in:0,out:0});}
function notify(text){const t=$('#toast');t.textContent=text;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),4200);}
async function api(path,method='GET',body){
  const res=await fetch('/api/'+path,{method,headers:body?{'Content-Type':'application/json','X-VR-CRM':'1'}:{},body:body?JSON.stringify(body):undefined,credentials:'same-origin',cache:'no-store'});
  const data=await res.json();
  if(!res.ok){const e=new Error(data.error||'Не удалось выполнить запрос');e.status=res.status;throw e;}return data;
}
function demo(){
  user='';
  if(protectedWorkspace)return {projects:[],events:[],entries:[]};
  const boards=demoBoards();if(!boards.some(b=>b.id===demoBoard))demoBoard='main';
  let saved;try{saved=JSON.parse(localStorage.getItem(demoStore()));}catch{}
  if(!saved||!['projects','events','entries'].every(k=>Array.isArray(saved[k])))saved=demoBoard==='main'?seed():{projects:[],events:[],entries:[],tasks:[]};
  return initializeDemoDirectory(normalizeDemo({...saved,tasks:saved.tasks||[],members:demoMembers,notices:[],userId:'demo-a',boards,boardId:demoBoard,settings:demoSettings(),isAdmin:true}));
}
function boardBar(){
  const boards=state.boards||[];
  if(screen!=='projects'&&boards.length<2)return '';
  const choices=Object.fromEntries(boards.map(b=>[b.id,b.title]));
  const admin=screen==='projects'&&state.isAdmin;
  return `<section class="board-bar" aria-label="Выбор канбана"><label>Канбан ${select('activeBoard',choices,state.boardId)}</label>
    ${screen==='projects'?btn('contacts','Контакты','subtle'):''}
    ${admin?btn('board-new','+ Канбан','subtle')+btn('pipeline','Настроить этапы','subtle')+(user?btn('team','Сотрудники','subtle'):''):''}</section>`;
}
async function switchBoard(id){
  if(!state.boards?.some(b=>b.id===id))return;
  const request=++boardChange,currentUser=user;
  if(user){
    const content=$('#content');content.inert=true;
    try{
      const latest=await api('state/'+encodeURIComponent(id));
      if(request!==boardChange||user!==currentUser)return;
      state=latest;localStorage.setItem('vrgroup.crm.board.'+state.userId,id);
    }catch(error){
      if(request===boardChange&&user===currentUser)render();
      throw error;
    }finally{content.inert=false;}
  }else{demoBoard=id;state=demo();}
  query='';serviceFilter='all';taskProject='';mobileStage=state.projects.find(openDeal)?.stage||state.pipeline.stages[0].id;
  render();
}
async function preferredBoard(latest){
  const id=localStorage.getItem('vrgroup.crm.board.'+latest.userId);
  return id&&id!==latest.boardId&&latest.boards?.some(b=>b.id===id)?await api('state/'+id):latest;
}
function render(){
  if(user)registerWorker();
  document.body.dataset.view=protectedWorkspace&&!user?'login':(Object.hasOwn(routes,location.hash.slice(1))?location.hash.slice(1):'overview');
  if(protectedWorkspace&&!user){
    clearDock();
    document.title='Вход · VR GROUP';
    $('#app').innerHTML=`<main id="content" class="workspace-gate">${logo()}<h1>Рабочая <em>CRM</em></h1><p>Проекты, календарь и финансы команды VR GROUP</p>${serverUnavailable?'<p role="alert">Сервер временно недоступен. Обновите страницу.</p>':btn('login','Войти','primary')}</main>`;
    fitGlassSurfaces();
    return;
  }
  const hash=location.hash.slice(1);screen=Object.hasOwn(routes,hash)?hash:'overview';
  const actions={overview:['projects','Новый проект'],projects:['projects','Новый проект'],tasks:['tasks','Новая задача'],calendar:['events','Событие'],finance:['entries','Операция']};
  const titles={...routes,overview:'Обзор студии',projects:'Канбан проектов'};
  const [kind,action]=actions[screen];
  const heading={overview:'Обзор <em>студии</em>',projects:'Канбан <em>проектов</em>',tasks:'Задачи <em>команды</em>',calendar:'Календарь',finance:'Финансы'}[screen];
  const hour=new Date().getHours();
  const greeting=hour<5?'Доброй ночи':hour<12?'Доброе утро':hour<18?'Добрый день':'Добрый вечер';
  const pageHeading=screen==='overview'?`${greeting}, <span>${esc(user||'VR GROUP')}</span>`:heading;
  const workspace=esc(state.settings.title);
  document.title=titles[screen]+' · '+(state.settings.title===defaultSettings.title?'VR GROUP':state.settings.title);
  $('#app').innerHTML=`<aside>${logo()}<div class="nav-title">${workspace}</div><nav aria-label="Основная навигация">${Object.keys(routes).map(navLink).join('')}</nav><div class="account"><span class="avatar">${user?esc(user.trim().slice(0,1).toUpperCase()):icon('user')}</span><div><b>${esc(user||'Гость')}</b><small>${user?'Сотрудник':'Демонстрация'}</small></div>${tool(user?'logout':'login',user?'logout':'login',user?'Выйти':'Войти')}</div></aside>
  <div class="shell"><header><div class="crumb"><span class="mobile-brand">VR<span>·</span>GROUP</span><span class="desktop-crumb">${workspace}</span><span class="slash">/</span><b>${routes[screen]}</b></div><div class="head-account">${tool('settings','settings','Настройки')}${user?`<span class="session-dot"></span><span class="header-user">${esc(user)}</span> ${tool('logout','logout','Выйти')}`:'<span class="demo-label">Демо</span>'+btn('login',(publishedDemo?'О стенде':icon('login',16)+' Войти'),'login-btn')}</div></header>
  <main id="content" tabindex="-1">${serverUnavailable?'<p role="alert" class="notice">Сервер недоступен. Открыта локальная демонстрация.</p>':''}<div class="page-title"><div><p class="dateline">${cap(formatDay(today,{weekday:'long',day:'numeric',month:'long',year:'numeric'}).replace(' г.',''))}</p><h1>${pageHeading}</h1></div><div class="page-actions">${screen==='overview'?'<a class="calendar-shortcut" href="#calendar">'+icon('calendar',15)+'Календарь</a>':''}${btn('new',icon('plus')+action,'primary',`data-kind="${kind}"`)}</div></div>
  ${boardBar()}<div id="view">${({overview:dashboard,projects:projects,tasks:taskTracker,calendar:calendar,finance:finance})[screen]()}</div></main></div>`;
  updateDock(Object.keys(routes).map(navLink).join(''),screen,state.notices?.some(n=>!n.seen));
  fitGlassSurfaces();
}
function spotlight(){
  const pool=state.projects.filter(openDeal).sort(projectSort);
  const p=pool.find(p=>['work','advance_paid'].includes(p.stage)&&p.date>=today)||pool.find(p=>['work','advance_paid'].includes(p.stage))||pool[0];
  const paid=p?paidFor(p.id):0;
  const percent=p?.cents?Math.round(paid/p.cents*100):null;
  const fill=Math.min(100,Math.max(0,percent||0));
  const parts=(p?.title||'Первая сделка').trim().split(/\s+/);
  const firstWord=parts.shift();
  const title=esc(firstWord)+(parts.length?' <em>'+esc(parts.join(' '))+'</em>':'');
  const facts=p?[['Стоимость',p.cents],['Оплачено',paid],['Остаток',p.cents-paid]]:[];
  const subtitle=p?[p.person||p.client||leadSources[p.leadSource],p.date?dateLabel(p.date):'',stageName(p.stage)].filter(Boolean).map(esc).join(' · '):'Добавьте первую сделку команды';
  return `<section class="pulse-card glass-pane"><div class="pulse-copy">
    <span class="pulse-label"><i></i>Сделка в фокусе</span><h2>${title}</h2><p>${subtitle}</p>
    <dl class="pulse-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${rub(value)}</dd></div>`).join('')}</dl>
    <div class="pulse-links">${p?btn('edit','Открыть сделку '+icon('diagonal',14),'pulse-open',recordAttrs('projects',p)):btn('new','Создать сделку '+icon('plus',14),'pulse-open','data-kind="projects"')}<a href="#projects">Канбан ${icon('arrow',14)}</a></div>
    </div><div class="orbit"><div class="orbit-meter" aria-label="Доля оплаты ${percent===null?'не рассчитана':percent+'%'}">
    <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="orbit-track" cx="60" cy="60" r="52"/><circle class="orbit-fill" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${fill} 100" opacity="${fill?1:0}"/></svg>
    <div><b>${percent===null?'—':percent+'%'}</b><small>оплачено</small></div></div>
    <span class="orbit-lens" aria-hidden="true"></span>
    ${p?.date?btn('project-day',icon('calendar',17),'orbit-pin orbit-date',`data-day="${p.date}" aria-label="В календарь на ${dateLabel(p.date)}" title="Открыть дату сделки"`):''}
    ${p?.owner?`<span class="orbit-pin orbit-person" title="${esc(p.owner)}">${esc(p.owner.slice(0,1))}</span>`:''}</div></section>`;
}
function eventRows(day,compact=false){
  const items=sortedEvents(day);
  return items.length?items.slice(0,compact?2:undefined).map(r=>btn('edit',`<i class="event-mark ${r.category}"></i><div><strong>${esc(r.title)}</strong>${!compact?`<small>${categories[r.category]}</small>`:''}</div><time>${r.time}</time>`,'event-row',recordAttrs('events',r))).join(''):empty('Событий нет',compact?'':'Можно запланировать встречу, монтаж или мероприятие.');
}
function week(){
  const date=fromKey(weekDay), monday=offset(date,-((date.getDay()+6)%7));
  const days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const events=sortedEvents(weekDay).map(r=>({kind:'events',r,time:r.time}));
  const deals=state.projects.filter(r=>r.date===weekDay&&openDeal(r)).map(r=>({kind:'projects',r,time:r.start||r.arrival||''}));
  const taskItems=tasksDue(weekDay).map(r=>({kind:'tasks',r,time:r.dueTime||''}));
  const schedule=[...events,...deals,...taskItems].sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
  const next=state.projects.filter(r=>openDeal(r)&&r.date>weekDay).sort(projectSort)[0];
  return `<section class="planner glass-pane"><div class="planner-head">
    <span class="planner-number">${String(date.getDate()).padStart(2,'0')}</span><div><h2>${cap(formatDay(weekDay,{weekday:'long'}))}</h2><small>${monthName(date)}</small></div>
    ${tool('project-day','calendar','Открыть выбранный день в календаре',`data-day="${weekDay}"`)}</div>
    <div class="planner-nav">${tool('week-prev','left','Предыдущая неделя')}<div class="planner-days">${days.map((label,i)=>{
      const d=offset(monday,i),key=dayKey(d),hasItems=state.events.some(r=>r.date===key)||state.projects.some(r=>r.date===key&&openDeal(r))||tasksDue(key).length;
      return btn('week-day',`<small>${label}</small><b>${d.getDate()}</b><i class="${hasItems?'has-items':''}"></i>`,'planner-day',`data-day="${key}" aria-label="${dateLabel(key)}" aria-pressed="${key===weekDay}"`);
    }).join('')}</div>${tool('week-next','right','Следующая неделя')}</div>
    <div class="planner-list">${schedule.length?schedule.slice(0,2).map(({kind,r,time})=>btn('edit',`<time>${time||'День'}</time><span><b>${esc(r.title)}</b><small>${kind==='events'?categories[r.category]:kind==='tasks'?'Задача':esc(stageName(r.stage))}</small></span>`,'planner-row',recordAttrs(kind,r))).join(''):'<p class="planner-empty">На этот день записей нет</p>'}
    ${!schedule.length&&next?btn('edit',`<time>${shortDay(next.date)}</time><span><small>Ближайшая сделка</small><b>${esc(next.title)}</b></span>`,'planner-row',recordAttrs('projects',next)):''}
    ${schedule.length>2?btn('project-day','Все записи ('+schedule.length+') '+icon('arrow',12),'planner-more',`data-day="${weekDay}"`):''}</div></section>`;
}
function stats(items,includeProjects=false){
  const t=totals(items),period=includeProjects?'За текущий месяц':monthName(fromKey(financeMonth+'-01'));
  const all=[['Доходы',rub(t.in),'down','income',period],['Расходы',rub(t.out),'up','expense',period],['Чистый поток',rub(t.in-t.out),'balance','net','Доходы минус расходы']];
  if(includeProjects)all.push(['Активные проекты',state.projects.filter(openDeal).length,'layers','active','Все незавершённые']);
  return `<div class="stats ${includeProjects?'four':''}">${all.map(([label,value,symbol,color,sub])=>`<article class="panel stat"><div class="stat-head"><span class="stat-icon ${color}">${icon(symbol,16)}</span><span>${label}</span></div><strong>${value}</strong><small>${sub}</small></article>`).join('')}</div>`;
}
function chart(){
  const months=Array.from({length:graphMonths},(_,i)=>monthAt(fromKey(today),i-graphMonths+1));
  const values=months.map(d=>totals(monthEntries(dayKey(d).slice(0,7))));
  const max=Math.max(100000,...values.flatMap(v=>[v.in,v.out]));
  const power=10**Math.floor(Math.log10(max/4)),step=Math.ceil(max/4/power*4)/4*power,top=step*4;
  const axis=n=>(n/100000).toLocaleString('ru-RU',{maximumFractionDigits:2});
  return `<section class="panel chart"><div class="section-head"><div><h2>Денежный поток</h2><small>тыс. ₽</small></div><label class="period"><select id="chart-months" aria-label="Период графика">${[3,6,12].map(n=>`<option value="${n}" ${graphMonths===n?'selected':''}>${n} мес.</option>`).join('')}</select></label></div>
  <div class="plot"><div class="axis">${[4,3,2,1,0].map(n=>`<span>${axis(n*step)}</span>`).join('')}</div><div class="plot-body"><div class="grid-lines"><i></i><i></i><i></i><i></i><i></i></div><div class="bar-groups">${months.map((d,i)=>`<button type="button" class="bar-group" data-action="chart-detail" data-month="${dayKey(d).slice(0,7)}" aria-label="${monthName(d)}, доходы ${rub(values[i].in)}, расходы ${rub(values[i].out)}" title="${monthName(d)} · ${rub(values[i].in)} / ${rub(values[i].out)}"><i style="height:${values[i].in/top*100}%" class="in"></i><i style="height:${values[i].out/top*100}%" class="out"></i></button>`).join('')}</div></div></div>
  <div class="xaxis">${months.map((d,i)=>`<span>${graphMonths===12&&i%2===0?'':d.toLocaleDateString('ru-RU',{month:'short'}).replace('.','').slice(0,3)}</span>`).join('')}</div>
  <div class="legend"><span><i class="in"></i>Доходы</span><span><i class="out"></i>Расходы</span></div></section>`;
}
function projectList(){
  const records=state.projects.filter(openDeal).sort(projectSort).slice(0,4);
  return `<section class="panel project-list"><div class="section-head"><h2>Проекты студии</h2><a class="tool" aria-label="Открыть канбан" href="#projects">${icon('diagonal')}</a></div>${records.map(r=>btn('edit',`<span class="project-glyph">${icon(r.stage==='work'?'grid':'bag',18)}</span><div><strong>${esc(r.title)}</strong>${r.person||r.client||r.leadSource?`<small>${esc(r.person||r.client||leadSources[r.leadSource])}</small>`:''}</div>${badge(r.stage)}`,'project-row',recordAttrs('projects',r))).join('')||empty('Пока нет активных проектов')}</section>`;
}
function sparkline(values){
  const lo=Math.min(...values),range=Math.max(...values)-lo;
  const points=values.map((v,i)=>[2+i*14,range?28-(v-lo)*24/range:16]);
  const path=points.map(([x,y],i)=>`${i?'L':'M'}${x} ${y.toFixed(2)}`).join(' ');
  return `<svg class="trend" viewBox="0 0 76 32" aria-hidden="true"><path d="${path}"/><circle cx="72" cy="${points.at(-1)[1]}" r="2.4"/></svg>`;
}
function overviewStats(){
  const months=Array.from({length:6},(_,i)=>totals(monthEntries(dayKey(monthAt(fromKey(today),i-5)).slice(0,7))));
  const cash=months.at(-1), active=state.projects.filter(openDeal);
  const pending=active.filter(p=>p.tentative).length;
  const metrics=[
    {label:'Активные сделки',value:active.length,detail:`Под вопросом · ${pending}`,symbol:'layers',link:'#projects'},
    {label:'Расходы',value:rub(cash.out),detail:'За текущий месяц',values:months.map(m=>m.out),symbol:'up',direction:'out'},
    {label:'Доходы',value:rub(cash.in),detail:'За текущий месяц',values:months.map(m=>m.in),symbol:'down',direction:'in',accent:true},
    {label:'Чистый поток',value:rub(cash.in-cash.out),detail:'Доходы минус расходы',values:months.map(m=>m.in-m.out),symbol:'balance',direction:'all'}
  ];
  return `<section class="dashboard-kpis" aria-label="Показатели студии">${metrics.map(m=>{
    const inner=`<span class="kpi-top"><i>${icon(m.symbol,18)}</i><span>${m.values?'6 мес.':'Канбан'} ${icon('diagonal',11)}</span></span><strong>${m.value}</strong><span class="kpi-label">${m.label}</span><small>${m.detail}</small>${m.values?sparkline(m.values):''}`;
    const cls='glass-kpi glass-pane'+(m.accent?' coral-kpi':'');
    return m.link?`<a href="${m.link}" class="${cls}">${inner}</a>`:btn('current-finance',inner,cls,`data-direction="${m.direction}" title="Открыть финансы. График за шесть месяцев"`);
  }).join('')}</section>`;
}
function dashboard(){return `<div class="glass-overview-grid">${spotlight()}${week()}</div>${overviewStats()}<div class="analysis-grid">${chart()}${projectList()}</div>`;}
function taskRow(task){
  const member=state.members.find(m=>m.id===task.assigneeId);
  const project=state.projects.find(p=>p.id===task.projectId);
  const done=task.status==='done';
  const overdue=!done&&task.date&&(task.dueTime?Date.parse(task.date+'T'+task.dueTime+':00+03:00')<=Date.now():task.date<dayKey(new Date()));
  const attrs=recordAttrs('tasks',task);
  return `<article class="task-row ${done?'is-done':''}">
    ${btn('task-toggle',icon('check',15),'task-check',attrs+` aria-label="${done?'Возобновить':'Завершить'}: ${esc(task.title)}" aria-pressed="${done}"`)}
    ${btn('edit',`<strong>${esc(task.title)}</strong>${project?`<small>${esc(project.title)}</small>`:''}<small class="task-creator">Поставил: ${esc(creatorName(task))}</small>`,'task-name',attrs)}
    <span class="task-member"><i aria-hidden="true">${member?esc(member.name[0]):'—'}</i>${esc(member?.name||'Без исполнителя')}</span>
    <span class="task-date ${overdue?'overdue':''}">${overdue?'Просрочено · ':''}${task.date?esc(dateLabel(task.date)+(task.dueTime?' · '+task.dueTime:'')):'Без срока'}</span>
    <span class="task-priority priority-${task.priority}">${priorities[task.priority]}</span></article>`;
}
function deviceControls(){
  if(!user)return '<p>Уведомления можно включить после входа в рабочую CRM.</p>';
  const enabled=deviceEnabled(state.userId),hint=pushSupport();
  const status=hint||(enabled?'Уведомления включены.':state.pushKey?'Уведомления выключены.':'Сервис уведомлений временно недоступен.');
  const control=enabled?btn('test-push','Проверить push','subtle')+btn('device-push','Отключить на устройстве','subtle','data-enable="false"'):
    (!hint&&state.pushKey?btn('device-push','Включить на устройстве','primary','data-enable="true"'):'');
  return `<p>${esc(status)}</p><div class="device-actions">${control}</div>`;
}
function inboxView(){
  if(!user)return empty('Входящие сотрудников доступны в рабочей CRM');
  const notices=state.notices, unread=notices.filter(n=>!n.seen).length;
  return `<div class="task-alert-settings"><div><strong>Уведомления на этом устройстве</strong>${deviceControls()}</div></div>
    <section class="task-inbox"><div class="section-head"><h2>Входящие</h2>${unread?btn('notices-read','Прочитать все','subtle'):''}</div>
    ${notices.map(n=>{
      const task=state.tasks.find(t=>t.id===n.taskId);
      const text=`<span><small>${esc(n.message)}</small><strong>${esc(n.title)}</strong></span><time>${esc(new Date(n.created*1000).toLocaleDateString('ru-RU',{day:'numeric',month:'short'}))}</time>`;
      return task||n.boardId!==state.boardId?btn('notice-open',text,'notice-row '+(n.seen?'':'unread'),recordAttrs('tasks',task||{id:n.taskId})+` data-notice="${n.id}"`):`<div class="notice-row">${text}</div>`;
    }).join('')||empty('Уведомлений пока нет')}</section>`;
}
function taskTracker(){
  const unread=(state.notices||[]).filter(n=>!n.seen).length;
  const tabs=[['all','Все задачи'],['mine','Мои задачи'],['inbox','Входящие'+(unread?' · '+unread:'')]];
  const nav=`<nav class="task-tabs" aria-label="Задачи и уведомления">${tabs.map(([k,label])=>btn('task-scope',label,'',`data-scope="${k}" aria-pressed="${taskScope===k}"`)).join('')}</nav>`;
  if(taskScope==='inbox')return `<div class="tasks-surface glass-pane">${nav}${inboxView()}</div>`;
  const tasks=state.tasks.filter(t=>(taskScope!=='mine'||t.assigneeId===state.userId)&&(!taskProject||t.projectId===taskProject)).sort(projectSort);
  const options=Object.fromEntries(state.projects.map(p=>[p.id,p.title]));
  const controls=`<div class="task-controls"><label>Сделка ${select('taskProject',{'':'Все сделки',...options},taskProject)}</label>
    <div class="task-layout" role="group" aria-label="Вид задач">${[['list','Список'],['board','Доска']].map(([k,label])=>btn('task-layout',label,'',`data-layout="${k}" aria-pressed="${taskLayout===k}"`)).join('')}</div></div>`;
  const groups=Object.entries(taskStatuses).map(([k,label])=>{
    const items=tasks.filter(t=>t.status===k);
    return `<section class="task-section"><h2><i class="status-${k}"></i>${label} <small>${items.length}</small></h2>
      ${items.map(taskRow).join('')||'<p class="task-empty">Нет задач</p>'}
      ${btn('new','+ Добавить задачу','task-add',`data-kind="tasks" data-stage="${k}"`)}</section>`;
  }).join('');
  const columns=taskLayout==='list'?'<div class="task-columns" aria-hidden="true"><span>Название задачи</span><span>Исполнитель</span><span>Срок</span><span>Приоритет</span></div>':'';
  return `<div class="tasks-surface glass-pane">${nav}${controls}${columns}<div class="task-groups view-${taskLayout}">${groups}</div></div>`;
}
function tasksDue(day){
  return state.tasks.filter(t=>t.date===day&&t.status!=='done').sort((a,b)=>(a.dueTime||'99').localeCompare(b.dueTime||'99'));
}
function paidFor(projectId){
  return state.entries.filter(r=>r.direction==='in'&&r.projectId===projectId).reduce((sum,r)=>sum+r.cents,0);
}
function scheduleLine(p){
  return [['Приезд',p.arrival],['Начало',p.start],['Конец',p.end]].filter(([,v])=>v).map(([k,v])=>k+' '+esc(v)).join(' · ');
}
function advanceFor(id){return state.entries.filter(e=>e.projectId===id&&isAdvance(e)).reduce((sum,e)=>sum+e.cents,0);}
function cardValue(value){
  const text=(value||'').trim();
  return /^(?:не указан[оаы]?|[-—])$/i.test(text)?'':text;
}
function dealCard(p){
  const phone=cardValue(p.phone),dial=phone.replace(/[^\d+]/g,'');
  const client=cardValue(p.client),customer=cardValue(p.person)||client;
  const meta=[client!==customer?client:'',p.service&&services[p.service],p.date&&shortDay(p.date)].filter(Boolean).join(' · ');
  const details=[['Заказчик',esc(customer)],['Источник',esc(leadSources[p.leadSource])],
    ['Агентство',p.leadSource==='agency'&&esc(cardValue(p.agencyName))],['Менеджер',p.leadSource==='agency'&&esc(cardValue(p.agencyManager))],['Связь с менеджером',p.leadSource==='agency'&&channelMarkup(cardValue(p.agencyChannel))],['Телефон',/\d/.test(dial)?`<a href="tel:${esc(dial)}">${esc(phone)}</a>`:esc(phone)],
    ['Адрес',esc(cardValue(p.venueAddress))],['Приезд',esc(cardValue(p.arrival))],['Начало',esc(cardValue(p.start))]].filter(([,value])=>value);
  return `<article class="deal sales-card" draggable="true" data-action="edit" ${recordAttrs('projects',p)}>
    ${meta?`<small>${esc(meta)}</small>`:''}
    ${btn('edit',`<strong>${esc(p.title)}</strong>`,'deal-open',recordAttrs('projects',p))}
    ${p.tentative?'<small>Под вопросом</small>':''}
    ${details.length?`<dl class="deal-contacts">${details.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`:''}
    <b>${rub(p.cents)}</b><small class="paid">Предоплата ${rub(advanceFor(p.id))}</small><small>Остаток ${rub(p.cents-paidFor(p.id))}</small>
    ${p.owner?`<small>Ответственный: ${esc(p.owner)}</small>`:''}
    ${p.stage==='lost'?`<small class="deal-loss">Причина: ${esc(p.lossReason)}</small>`:''}</article>`;
}
function filteredDeals(){return state.projects.filter(p=>serviceFilter==='all'||(p.service||'')===serviceFilter);}
function stageTotals(){
  const amounts=new Map();
  for(const p of state.projects)amounts.set(p.stage,(amounts.get(p.stage)||0)+(p.cents||0));
  return amounts;
}
const stageAmount=(amounts,id)=>`<small class="stage-amount" title="Стоимость всех сделок этапа">${rub(amounts.get(id)||0)}</small>`;
function board(amounts){
  const hits=filteredDeals().filter(p=>[p.title,p.client,p.owner,p.contact,p.person,p.phone,leadSources[p.leadSource],p.agencyName,p.agencyManager,p.agencyChannel].join(' ').toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru')));
  const stages=stagesFor(pipelineStages(),serviceFilter);
  if(!stages.some(s=>s.id===mobileStage))mobileStage=stages[0].id;
  return stages.map(({id:stage,label})=>{
    const cards=hits.filter(p=>p.stage===stage).sort(projectSort);
    return `<section class="lane ${stage===mobileStage||query?'mobile-visible':''}" data-stage="${stage}"><div class="lane-head"><div class="lane-caption"><h2><i class="stage-dot ${stage}"></i>${esc(label)}</h2>${stageAmount(amounts,stage)}</div><span>${cards.length}</span>${tool('new','plus','Добавить проект в этап '+label,`data-kind="projects" data-stage="${stage}"`)}</div>
    ${cards.map(dealCard).join('')||empty(query?'Нет совпадений':'Нет сделок')}</section>`;
  }).join('');
}
function stagePicker(amounts){
  if(query)return '';
  return stagesFor(pipelineStages(),serviceFilter).map(({id:k,label})=>btn('select-stage','<span>'+esc(label)+' <b>'+filteredDeals().filter(p=>p.stage===k).length+'</b></span>'+stageAmount(amounts,k),'',`data-stage="${k}" aria-pressed="${mobileStage===k}"`)).join('');
}
function projects(){const amounts=stageTotals(),lanes=board(amounts);return `<div class="board-tools"><label class="search">${icon('search')}<input id="project-search" type="search" value="${esc(query)}" placeholder="Поиск по проектам и клиентам" aria-label="Поиск по проектам и клиентам"></label><label class="service-filter">Направление ${select('serviceFilter',{all:'Все направления',...services},serviceFilter)}</label></div><div class="stage-picker" role="group" aria-label="Этап проекта">${stagePicker(amounts)}</div><div class="board sales-board">${lanes}</div>`;}
function calendar(){
  const date=fromKey(calendarDay), first=monthAt(date,0), start=offset(first,-((first.getDay()+6)%7));
  const days=Math.ceil((((first.getDay()+6)%7)+new Date(date.getFullYear(),date.getMonth()+1,0).getDate())/7)*7;
  const deadlines=state.projects.filter(r=>r.date===calendarDay&&openDeal(r));
  return `<div class="calendar-layout"><section class="panel month"><div class="section-head"><h2>${monthName(date)}</h2><div class="controls">${btn('today','Сегодня','subtle')}${tool('month-prev','left','Предыдущий месяц')}${tool('month-next','right','Следующий месяц')}</div></div><div class="month-grid">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>`<span class="weekday">${d}</span>`).join('')}${Array.from({length:days},(_,i)=>{
    const d=offset(start,i),s=dayKey(d),ev=sortedEvents(s), tasks=tasksDue(s), due=state.projects.filter(r=>r.date===s&&openDeal(r));
    return btn('calendar-day',`<b>${d.getDate()}</b><span class="day-markers">${ev.length?'<i></i>':''}${(due.length||tasks.length)?'<i class="due"></i>':''}</span><small>${esc(ev[0]?.title||due[0]?.title||tasks[0]?.title||'')}</small>`,'day '+(d.getMonth()!==date.getMonth()?'outside ':'')+(s===today?'is-today ':'')+(s===calendarDay?'selected':''),`data-day="${s}" aria-pressed="${s===calendarDay}" aria-label="${dateLabel(s)}, событий ${ev.length}, сделок ${due.length}, задач ${tasks.length}"`);
  }).join('')}</div><div class="legend"><span><i class="in"></i>Событие</span><span><i class="due"></i>Срок сделки или задачи</span></div></section><section class="panel agenda"><div class="section-head"><h2>${dateLabel(calendarDay)}</h2>${tool('new','plus','Добавить событие','data-kind="events"')}</div>${eventRows(calendarDay)}${tasksDue(calendarDay).length?'<h3>Задачи на эту дату</h3>'+tasksDue(calendarDay).map(t=>btn('edit',esc((t.dueTime?t.dueTime+' · ':'')+t.title),'agenda-task',recordAttrs('tasks',t))).join(''):''}${deadlines.length?'<h3>Сделки на эту дату</h3>'+deadlines.map(r=>btn('edit',`<div><strong>${esc(r.title)}</strong><small>${[esc(r.person||r.client||leadSources[r.leadSource]),scheduleLine(r)].filter(Boolean).join(' · ')}</small></div>${badge(r.stage)}`,'project-row',recordAttrs('projects',r))).join(''):''}</section></div>`;
}
function finance(){
  const items=monthEntries(financeMonth), rows=items.filter(r=>direction==='all'||r.direction===direction).sort((a,b)=>b.date.localeCompare(a.date));
  return `<div class="month-switch">${tool('cash-prev','left','Предыдущий месяц')}<b>${monthName(fromKey(financeMonth+'-01'))}</b>${tool('cash-next','right','Следующий месяц')}</div>${stats(items)}<section class="panel ledger"><div class="section-head"><h2>Операции</h2><select id="direction" aria-label="Тип операций">${Object.entries({all:'Все операции',in:'Доходы',out:'Расходы'}).map(([k,v])=>`<option value="${k}" ${direction===k?'selected':''}>${v}</option>`).join('')}</select></div>${rows.length?`<div class="ledger-label"><span>Операция</span><span>Дата</span><span>Сумма</span></div>`:''}${rows.map(r=>btn('edit',`<div><span class="stat-icon ${r.direction==='in'?'income':'expense'}">${icon(r.direction==='in'?'down':'up',16)}</span><div><strong>${esc(r.title)}</strong><small>${esc(r.category)}</small></div></div><time>${shortDay(r.date)}</time><b class="${r.direction==='in'?'positive':''}">${r.direction==='in'?'+':'−'}${rub(r.cents)}</b>`,'ledger-row',recordAttrs('entries',r))).join('')||empty('Операций нет','Здесь появятся записи за выбранный месяц.')}</section>`;
}
const field=(label,content,full=false)=>`<label class="field ${full?'full':''}"><span>${label}</span>${content.replace(/^<select /,'<select aria-label="'+esc(label)+'" ')}</label>`;
const input=(name,value='',extra='')=>`<input name="${name}" value="${esc(value)}" ${extra}>`;
const select=(name,choices,val)=>`<select name="${name}">${Object.entries(choices).map(([k,v])=>`<option value="${k}" ${k===val?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
const errorBox='<p id="form-error" role="alert" hidden></p>';
function showDialog(html){dialog.innerHTML=html;if(!dialog.open)dialog.showModal();document.body.classList.add('modal-open');}
function modalHead(title){return `<div class="modal-head"><h2 id="modal-title">${title}</h2>${tool('close','close','Закрыть')}</div>`;}
function collectStages(){
  return [...dialog.querySelectorAll('.pipeline-row')].map(row=>({
    id:row.dataset.key,label:row.querySelector('input[name=stageLabel]').value.trim(),service:row.querySelector('select')?.value||'',
    required:[...row.querySelectorAll('[name=stageRule]:checked')].map(input=>input.value)
  }));
}
function pipelineEditor(focusId){
  const stages=pipelineDraft.stages,targets={'':'Все направления',...Object.fromEntries(Object.entries(services).filter(([k])=>k))};
  const rows=stages.map((s,i)=>{
    const fixed=s.id==='done'||s.id==='lost';
    const used=state.projects.some(p=>p.stage===s.id);
    return `<li class="pipeline-row" data-key="${esc(s.id)}">
      <label>Название этапа<input name="stageLabel" value="${esc(s.label)}" maxlength="60" required></label>
      ${fixed?`<small class="stage-outcome">${s.id==='done'?'Успешное закрытие':'Закрытие с причиной'}</small>`:
        `<label>Направление ${select('scope',targets,s.service)}</label>`}
      <div class="pipeline-buttons">
      ${btn('pipeline-up','↑','subtle',`aria-label="Поднять этап" ${i===0?'disabled':''}`)}
      ${btn('pipeline-down','↓','subtle',`aria-label="Опустить этап" ${i===stages.length-1?'disabled':''}`)}
      ${!fixed?btn('pipeline-remove',icon('trash',15),'subtle',`aria-label="Удалить этап" ${used?'disabled title="Сначала перенесите сделки с этого этапа"':''}`):''}</div>
      <details class="stage-rules"><summary>Обязательные поля <span>${s.required?.length||0}</span></summary>
        <fieldset><legend>Для входа в этап «${esc(s.label)}»</legend>
        ${Object.entries(ruleFields).map(([k,label])=>`<label><input type="checkbox" name="stageRule" value="${k}" ${s.required?.includes(k)?'checked':''}>${esc(label)}${k.startsWith('agency')?' (для агентства)':''}</label>`).join('')}</fieldset>
      </details></li>`;
  }).join('');
  showDialog(`${modalHead('Этапы воронки')}<form id="pipeline-form"><ol class="pipeline-rows">${rows}</ol>
    ${btn('pipeline-add','+ Добавить этап','subtle')}${errorBox}<div class="modal-actions">${btn('close','Отмена','subtle')}<button class="primary">Сохранить этапы</button></div></form>`);
  if(focusId)dialog.querySelector(`[data-key="${focusId}"] input`)?.focus();
}
const ruleInput={cents:'amount',advance:'advanceAmount'};
function channelMarkup(value){
  if(/^\+?[\d\s().-]+$/.test(value)&&/\d/.test(value)){
    return `<a href="tel:${esc(value.replace(/[^\d+]/g,''))}">${esc(value)}</a>`;
  }
  return esc(value);
}
const byContactName=(a,b)=>(a.name||a.phone||a.channel).localeCompare(b.name||b.phone||b.channel,'ru');
const customerList=()=>state.directory.contacts.filter(c=>c.kind==='customer').sort(byContactName);
function representatives(name){
  const agency=state.directory.agencies.find(a=>nameKey(a.name)===nameKey(name));
  return agency?state.directory.contacts.filter(c=>c.kind==='agency'&&c.agencyId===agency.id).sort(byContactName):[];
}
const contactLabel=c=>[c.name,c.phone,c.channel].filter(Boolean).join(' · ');
function contactSelect(name,contacts,id,prompt){
  return select(name,{'':prompt,...Object.fromEntries(contacts.map(c=>[c.id,contactLabel(c)]))},id||'');
}
function agencyNameField(value){
  const names=[...state.directory.agencies].sort(byContactName);
  return field('Название агентства',input('agencyName',value,'maxlength="180" list="agency-names" autocomplete="off"')+
    `<datalist id="agency-names">${names.map(a=>`<option value="${esc(a.name)}"></option>`).join('')}</datalist>`);
}
const agencyChannelField=value=>field('Ник или телефон менеджера',input('agencyChannel',value,'maxlength="180" placeholder="@ник или +7…"'));
function updateRepPicker(form){
  const pick=form.elements.repPick,contacts=representatives(form.elements.agencyName.value),id=pick.value;
  if(id&&!contacts.some(c=>c.id===id)){
    form.elements.agencyManager.value='';form.elements.agencyChannel.value='';
  }
  pick.replaceChildren(new Option('Ввести нового представителя',''),...contacts.map(c=>new Option(contactLabel(c),c.id)));
  pick.value=contacts.some(c=>c.id===id)?id:'';
}
function directoryDialog(kind='customer'){
  const group=kind==='agency'?'agency':'customer',agency=group==='agency';
  function rows(contacts){
    return `<ul class="contact-list">${contacts.map(c=>{
      const fields=[c.name&&esc(c.name),c.phone&&channelMarkup(c.phone),c.channel&&channelMarkup(c.channel)].filter(Boolean);
      return `<li><strong>${fields[0]}</strong>${fields.slice(1).map(text=>`<span>${text}</span>`).join('')}</li>`;
    }).join('')}</ul>`;
  }
  const agencies=[...state.directory.agencies].sort(byContactName);
  const items=agency?agencies.map(a=>{
    const people=representatives(a.name);
    return `<section class="agency-group"><h3>${esc(a.name)}</h3>${people.length?rows(people):'<p>Представителей пока нет</p>'}</section>`;
  }).join(''):rows(customerList());
  const hasItems=agency?agencies.length:customerList().length;
  const tabs=[['customer','Заказчики'],['agency','Ивент-агентства']].map(([key,title])=>
    btn('contacts',title,'subtle',`data-group="${key}" aria-pressed="${group===key}"`)).join('');
  showDialog(`${modalHead('Контакты')}<div class="contact-tabs" role="group" aria-label="Тип контактов">${tabs}</div>
    ${hasItems?items:`<p>${agency?'Агентств':'Заказчиков'} пока нет.</p>`}
    <div class="modal-actions">${btn('contact-add',agency?'Добавить представителя':'Добавить заказчика','primary',`data-group="${group}"`)}</div>`);
}
function newContactDialog(kind){
  const agency=kind==='agency';
  const fields=agency?[agencyNameField(''),field('Менеджер агентства',input('agencyManager','','maxlength="180"')),agencyChannelField('')]:
    [field('Имя контакта',input('person','','maxlength="120"')),field('Телефон',input('phone','','type="tel" maxlength="60"')),
      field('Контакт',input('contact','','maxlength="180" placeholder="Например, Telegram или почта"'))];
  showDialog(`${modalHead(agency?'Новый представитель':'Новый заказчик')}<form id="contact-form" data-kind="${kind}">
    <div class="fields">${fields.join('')}</div>${errorBox}<div class="modal-actions">
    ${btn('contacts','Назад','subtle',`data-group="${kind}"`)}<button class="primary">Сохранить контакт</button></div></form>`);
  if(agency)dialog.querySelector('[name=agencyName]').required=true;
}
function syncProjectRules(form){
  const stage=pipelineStages().find(s=>s.id===form.elements.stage.value);
  const agency=form.elements.leadSource.value==='agency';
  form.querySelector('.agency-fields').hidden=!agency;
  for(const el of form.querySelectorAll('.agency-fields input,.agency-fields select'))el.disabled=!agency;
  const values=Object.fromEntries(new FormData(form));
  values.cents=Math.round(Number(values.amount)*100);
  values.advance={cents:Math.round(Number(values.advanceAmount)*100)};
  const previous=dialogRecord.record,paid=previous?advanceFor(previous.id):0;
  const rules=applicableRules(stage,values,previous?.stage);
  for(const k of Object.keys(ruleFields)){
    const input=form.elements[ruleInput[k]||k],required=rules.includes(k)&&!(k==='advance'&&paid>0);
    input.required=required;
    input.closest('.field').classList.toggle('stage-required',required);
    if(k==='advance'||k==='cents')input.min=required?'0.01':'0';
  }
  const missing=missingFields(rules,values,paid);
  const hint=form.querySelector('.stage-hint');
  hint.hidden=!missing.length;
  hint.textContent=missing.length?'Для этапа «'+stage.label+'» заполните: '+missing.map(k=>ruleFields[k]).join(', ')+'.':'';
  return missing;
}
function syncLossField(form){
  const isLost=form.elements.stage.value==='lost';
  form.querySelector('.loss-field').hidden=!isLost;
  form.elements.lossReason.required=isLost;
}
async function openSettings(){
  const config=state.settings;
  const checkDevice=user&&!pushSupport()&&(state.pushKey||deviceEnabled(state.userId));
  const general=state.isAdmin?`<form id="settings-form" data-revision="${config.revision}">
    <div class="fields">${field('Название рабочего пространства',input('title',config.title,'required maxlength="60"'),true)}
    ${field('Напоминание для задач без времени (МСК)',input('reminderTime',config.reminderTime,'type="time" required'),true)}</div>
    ${user?'':'<p class="modal-intro">В демоверсии настройки сохраняются в этом браузере.</p>'}
    <div class="modal-actions"><button class="primary">Сохранить настройки</button></div></form>`:
    `<dl class="workspace-values"><dt>Рабочее пространство</dt><dd>${esc(config.title)}</dd>
    <dt>Напоминание для задач без времени</dt><dd>${esc(config.reminderTime)} МСК</dd></dl>`;
  showDialog(`${modalHead('Настройки')}<section class="settings-section"><h3>Уведомления на этом устройстве</h3>
    <div id="settings-device" aria-live="polite">${checkDevice?'<p>Проверяем подключение…</p>':deviceControls()}</div>
    <p id="device-feedback" role="status"></p></section><section class="settings-section"><h3>Общие настройки</h3>${general}</section>${errorBox}`);
  const panel=$('#settings-device');
  if(checkDevice){
    try{await syncDevice(state.userId,api);if(panel.isConnected)panel.innerHTML=deviceControls();}
    catch(error){if(panel.isConnected){panel.innerHTML=deviceControls();$('#device-feedback').textContent=error.message;}}
  }
}
function updatePushFeedback(message){
  render();
  if(dialog.open&&$('#settings-device')){
    $('#settings-device').innerHTML=deviceControls();$('#device-feedback').textContent=message;
  }else notify(message);
}
async function teamDialog(){
  const {members}=await api('team');teamSnapshot=members;
  const rows=members.map(m=>{
    const boards=m.admin?'Все канбаны':state.boards.filter(b=>m.boards.includes(b.id)).map(b=>b.title).join(', ');
    return `<li><div><strong>${esc(m.name)}</strong><small>${esc(m.login)} · ${esc(boards)}</small></div>
      ${m.admin?'':btn('team-edit','Доступ','subtle',`data-id="${esc(m.id)}"`)}</li>`;
  }).join('');
  showDialog(`${modalHead('Сотрудники')}<ul class="team-list">${rows}</ul>${btn('team-add','Добавить сотрудника','primary')}`);
}
function employeeForm(member){
  const fields=member?'':field('Имя сотрудника',input('name','','required maxlength="80" autofocus'),true)+
    field('Логин',input('login','','required minlength="2" maxlength="100" autocapitalize="none" spellcheck="false" autocomplete="off"'),true)+
    field('Временный пароль',input('password',randomKey().slice(0,20),'required minlength="12" maxlength="256" autocomplete="off"'),true);
  const assigned=member?.boards||[state.boardId];
  const checks=state.boards.map(b=>`<label><input type="checkbox" name="board" value="${esc(b.id)}" ${assigned.includes(b.id)?'checked':''}>${esc(b.title)}</label>`).join('');
  showDialog(`${modalHead(member?'Доступ · '+esc(member.name):'Новый сотрудник')}<form id="employee-form" data-id="${member?.id||''}">
    <div class="fields">${fields}</div><fieldset class="board-checks"><legend>Доступные канбаны</legend>${checks}</fieldset>
    ${errorBox}<div class="modal-actions">${btn('team','Назад','subtle')}<button class="primary">${member?'Сохранить доступ':'Создать сотрудника'}</button></div></form>`);
}
function login(){
  dialogRecord=null;
  if(publishedDemo){
    showDialog(`${modalHead('Тестовый стенд')}<p class="modal-intro">На этом стенде можно создавать сделки, менять направление и расписание, привязывать оплаты. Примеры и ваши правки хранятся в этом браузере. Вход сотрудников доступен в рабочей версии CRM.</p><div class="modal-actions">${btn('close','К тестированию','primary')}</div>`);return;
  }
  showDialog(`${modalHead('Вход в VR GROUP')}<p class="modal-intro">Используйте учётную запись сотрудника для доступа к проектам студии.</p><form id="login-form"><div class="fields">${field('Логин',input('login','','required autocomplete="username" maxlength="100" autocapitalize="none" spellcheck="false" autofocus'),true)}${field('Пароль',input('password','','type="password" required autocomplete="current-password" maxlength="256"'),true)}</div>${errorBox}<div class="modal-actions"><button class="primary">Войти ${icon('arrow',16)}</button></div></form>`);
}
function firstLogin(login){
  dialogRecord=null;
  showDialog(`${modalHead('Первый вход')}<p class="modal-intro">Задайте личный пароль. Логин можно оставить или изменить.</p><form id="first-login-form"><div class="fields">
    ${field('Логин',input('login',login,'required minlength="2" maxlength="100" autocomplete="username" autocapitalize="none"'),true)}
    ${field('Новый пароль',input('password','','type="password" minlength="12" maxlength="256" required autocomplete="new-password" autofocus'),true)}
    ${field('Повторите пароль',input('confirm','','type="password" required autocomplete="new-password"'),true)}</div>${errorBox}
    <div class="modal-actions"><button class="primary">Сохранить и войти</button></div></form>`);
}
function editor(kind,r=null,stage='lead'){
  const current=r||{},p=kind==='projects',e=kind==='events';
  dialogRecord={kind,record:r?{...r}:null,live:Boolean(user),advanceToken:randomKey()};
  if(kind==='tasks'){
    const members=Object.fromEntries(state.members.map(m=>[m.id,m.name]));
    const deals=Object.fromEntries(state.projects.map(d=>[d.id,d.title]));
    const fields=[
      `<p class="full task-author">Постановщик <strong>${esc(r?creatorName(r):(user||creatorName({creatorId:state.userId})))}</strong></p>`,
      field('Название задачи',input('title',current.title,'required maxlength="120" autofocus'),true),
      field('Исполнитель',select('assigneeId',{'':'Без исполнителя',...members},current.assigneeId??state.userId)),
      field('Срок',input('date',current.date,'type="date" min="0001-01-01" max="9999-12-31"')),
      field('Время выполнения (МСК)',input('dueTime',current.dueTime,'type="time"')),
      '<p class="full task-time-hint">Если указать время, исполнитель получит напоминания за 3, 2 и 1 час до срока.</p>',
      field('Статус',select('status',taskStatuses,current.status||(Object.hasOwn(taskStatuses,stage)?stage:'todo'))),
      field('Приоритет',select('priority',priorities,current.priority||'normal')),
      field('Сделка',select('projectId',{'':'Без привязки',...deals},current.projectId??taskProject),true),
      field('Описание',`<textarea name="note" rows="3" maxlength="2000">${esc(current.note)}</textarea>`,true)
    ];
    showDialog(`${modalHead(r?'Карточка задачи':'Новая задача')}<form id="record-form"><div class="fields">${fields.join('')}</div>${errorBox}<div class="modal-actions">${r?btn('delete-confirm',icon('trash',16)+' Удалить','delete-btn'):''}${btn('close','Отмена','subtle')}<button class="primary">${r?'Сохранить':'Создать'}</button></div></form>`);
    return;
  }
  const title=p?(r?'Карточка проекта':'Новый проект'):e?(r?'Событие':'Новое событие'):(r?'Операция':'Новая операция');
  const fields=[field(p?'Название проекта':'Название',input('title',current.title,'required maxlength="120" autofocus'),true)];
  if(p){
    const service=current.service??(pipelineStages().find(s=>s.id===stage)?.service||(serviceFilter==='all'?'':serviceFilter));
    const options=stageOptions(service), chosen=Object.hasOwn(options,current.stage||stage)?(current.stage||stage):Object.keys(options)[0];
    fields.push(field('Откуда пришло',select('leadSource',{'':'Выбрать источник',...leadSources},current.leadSource||'')),
    field('Сохранённый заказчик',contactSelect('customerPick',customerList(),current.customerContactId||customerList().find(c=>c.name===(current.person||current.client||'')&&c.phone===(current.phone||'')&&c.channel===(current.contact||''))?.id,'Ввести нового заказчика'),true),
    field('Контакт',input('contact',current.contact,'maxlength="180" placeholder="Например, Telegram или почта"')),
    field('Имя контакта',input('person',current.person,'maxlength="120"')),field('Телефон',input('phone',current.phone,'type="tel" maxlength="60"')),
    field('Адрес проведения',input('venueAddress',current.venueAddress,'maxlength="500"'),true),
    field('Направление',select('service',services,service)),
    field('Этап',select('stage',options,chosen)),field('Ответственный',input('owner',current.owner,'maxlength="80"')));
    fields.splice(2,0,`<div class="full agency-fields" ${current.leadSource==='agency'?'':'hidden'}>
      ${agencyNameField(current.agencyName)}
      ${field('Сохранённый представитель',contactSelect('repPick',representatives(current.agencyName),current.agencyContactId||representatives(current.agencyName).find(c=>c.name===(current.agencyManager||'')&&c.channel===(current.agencyChannel||''))?.id,'Ввести нового представителя'))}
      ${field('Менеджер агентства',input('agencyManager',current.agencyManager,'maxlength="180"'))}
      ${agencyChannelField(current.agencyChannel)}</div>`);
    if(current.client)fields.push(`<p class="full legacy-customer">Заказчик из прежней карточки: ${esc(current.client)}</p>`);
    fields.push(`<div class="full loss-field" ${chosen==='lost'?'':'hidden'}>${field('Причина провала',input('lossReason',current.lossReason,'list="loss-reasons" maxlength="500" '+(chosen==='lost'?'required':'')),true)}
      <datalist id="loss-reasons">${['Не подошла цена','Выбрали другого подрядчика','Мероприятие отменили','Заказчик не выходит на связь','Не подошли дата или формат'].map(v=>`<option value="${v}"></option>`).join('')}</datalist></div>`);
  }
  if(!p)fields.push(e?field('Тип события',select('category',categories,current.category||'meeting')):field('Тип операции',select('direction',{in:'Доход',out:'Расход'},current.direction||'in')));
  fields.push(field(p?'Дата сделки':e?'Дата':'Дата учёта',input('date',current.date??(e?calendarDay:p?'':(financeMonth===today.slice(0,7)?today:financeMonth+'-01')),`type="date" min="0001-01-01" max="9999-12-31" ${p?'':'required'}`)));
  if(p){
    for(const [key,label] of [['arrival','Время приезда'],['start','Время начала'],['end','Время окончания']]){
      fields.push(field(label,input(key,current[key],'type="time"')));
    }
  }
  if(!p&&!e)fields.push(field('Сделка',select('projectId',{'':'Без привязки',...Object.fromEntries(state.projects.map(item=>[item.id,item.title]))},current.projectId||''),true));
  if(e)fields.push(field('Время',input('time',current.time||'10:00','type="time" required')));
  if(!p&&!e)fields.push(field('Категория',input('category',current.category,'required maxlength="80" list="cash-categories"')+'<datalist id="cash-categories">'+['Мероприятия','Разработка','Аренда','Оборудование','Команда','Транспорт','Прочее'].map(s=>`<option value="${s}">`).join('')+'</datalist>'));
  if(!e)fields.push(field(p?'Бюджет, ₽':'Сумма, ₽',input('amount',current.cents!=null?current.cents/100:'',`type="number" inputmode="decimal" step="0.01" min="${p?0:0.01}" max="9999999999.99" ${p?'':'required'}`)));
  if(p){
    if(r)fields.push(`<div class="payment-summary full"><b>Предоплата ${rub(advanceFor(r.id))}</b> · Всего оплачено ${rub(paidFor(r.id))} · Остаток ${rub(r.cents-paidFor(r.id))}</div>`);
    fields.push(field('Добавить предоплату, ₽',input('advanceAmount','','type="number" step="0.01" min="0" max="9999999999.99" inputmode="decimal" placeholder="0"')),
      field('Дата предоплаты',input('advanceDate',dayKey(new Date()),'type="date" min="0001-01-01" max="9999-12-31"')));
  }
  if(kind==='entries')fields.push(field('Вид платежа',select('paymentKind',{'':'Обычная операция',advance:'Предоплата по сделке'},current.paymentKind||'')));
  fields.push(field('Заметка',`<textarea name="note" rows="2" maxlength="2000">${esc(current.note)}</textarea>`,true));
  showDialog(`${modalHead(title)}${user?'':'<p class="modal-intro">Демо-пространство. Изменения сохраняются в этом браузере.</p>'}<form id="record-form"><div class="fields">${fields.join('')}</div>${p?'<p class="stage-hint" role="status" hidden></p>':''}${errorBox}<div class="modal-actions">${r?btn('delete-confirm',icon('trash',16)+' Удалить','delete-btn'):''}${btn('close','Отмена','subtle')}<button class="primary">${r?'Сохранить':'Создать'}</button></div></form>`);
  if(p)syncProjectRules($('#record-form'));
}
async function mutate(kind,record,body,remove=false){
  if(user){
    const path=kind+(record?'/'+record.id:''),board=state.boardId,actor=state.userId;
    const result=await api(path,remove?'DELETE':record?'PUT':'POST',record?{...body,boardId:state.boardId,revision:record.revision}:{...body,boardId:state.boardId});
    if(state.boardId!==board||state.userId!==actor)return;
    if(result.directoryChanges){
      mergeDirectory(state.directory,result.directoryChanges);delete result.directoryChanges;
    }
    if(result.advanceEntry){
      const entry=result.advanceEntry;delete result.advanceEntry;
      if(!state.entries.some(e=>e.id===entry.id))state.entries.push(entry);
    }
    const list=state[kind],idx=list.findIndex(x=>x.id===result.id);
    if(remove){if(idx>=0)list.splice(idx,1);}else if(idx>=0)list[idx]=result;else list.push(result);
  }else{
    const next=structuredClone(state), list=next[kind], idx=record?list.findIndex(x=>x.id===record.id):-1;
    body={...body};
    const advance=body.advance;delete body.advance;
    if(kind==='projects'&&!remove){
      body.client=record?.client||'';
      if(body.leadSource!=='agency'){body.agencyName='';body.agencyManager='';body.agencyChannel='';}
      const rules=applicableRules(pipelineStages().find(s=>s.id===body.stage),body,record?.stage);
      const missing=missingFields(rules,{...body,advance},record?advanceFor(record.id):0);
      if(missing.length)throw new Error('Для перехода заполните: '+missing.map(k=>ruleFields[k]).join(', ')+'.');
      if(!Object.hasOwn(stageOptions(body.service||''),body.stage))throw new Error('Выберите этап для направления сделки.');
      if(body.stage==='lost'&&!body.lossReason?.trim())throw new Error('Укажите причину провала сделки.');
      if(body.stage!=='lost')body.lossReason='';
      const orphan=record?.leadSource==='agency'&&['agencyName','agencyManager','agencyChannel'].every(k=>(record[k]||'')===(body[k]||''));
      rememberDemo(next.directory,body,orphan);
      body.tentative=Boolean(record?.tentative&&record.stage===body.stage);
    }
    if(kind==='tasks'&&!remove)body.creatorId=record?.creatorId||state.userId;
    if(kind==='entries'&&body.paymentKind==='advance'&&(body.direction!=='in'||!body.projectId))throw new Error('Для предоплаты выберите доход и связанную сделку.');
    if(remove&&kind==='projects'&&next.entries.some(e=>e.projectId===record.id))throw new Error('Перед удалением сделки отвяжите её финансовые операции.');
    if(remove&&kind==='projects'&&next.tasks.some(t=>t.projectId===record.id))throw new Error('Перед удалением сделки отвяжите её задачи.');
    if(remove)list.splice(idx,1);
    else if(record)list[idx]={...body,id:record.id,revision:record.revision+1};
    else list.push({...body,id:'d'+Date.now().toString(36)+Math.random().toString(36).slice(2,8),revision:1});
    if(advance)next.entries.push({id:'a'+advance.token,projectId:record?.id||list.at(-1).id,revision:1,direction:'in',paymentKind:'advance',category:'Предоплата',title:'Предоплата по сделке',note:'',cents:advance.cents,date:advance.date});
    localStorage.setItem(demoStore(),JSON.stringify(next));state=next;
  }
}
function formError(message){const el=$('#form-error');if(el){el.hidden=false;el.textContent=message;}else notify(message);}
async function errorResponse(err){
  if(err.status===401&&user){dialog.close();user='';state=demo();render();login();formError('Сессия истекла. Войдите снова.');}
  else if(err.status===409||err.status===404){dialog.close();await refreshLive(true);notify(err.message);}
  else formError(err.message==='Failed to fetch'?'Сервер недоступен. Изменения не сохранены.':err.message);
}
function busy(value){
  saving=value;
  if(value){for(const b of dialog.querySelectorAll('button:not(:disabled)')){b.disabled=true;b.dataset.saving='1';}}
  else {for(const b of dialog.querySelectorAll('button[data-saving]')){b.disabled=false;delete b.dataset.saving;}}
}
document.addEventListener('submit',async ev=>{
  ev.preventDefault();if(saving)return;
  const form=ev.target,data=Object.fromEntries(new FormData(form));busy(true);
  try{
    if(form.id==='contact-form'){
      const kind=form.dataset.kind,board=state.boardId,actor=state.userId;
      if(![data.person,data.phone,data.contact,data.agencyManager,data.agencyChannel].some(v=>v?.trim()))throw new Error('Укажите имя, ник или номер телефона.');
      if(user){
        const changes=await api('contacts','POST',{...data,kind,boardId:board});
        if(state.boardId!==board||state.userId!==actor)return;
        mergeDirectory(state.directory,changes);
      }else{
        const next=structuredClone(state);
        rememberDemo(next.directory,{...data,leadSource:kind==='agency'?'agency':''});
        localStorage.setItem(demoStore(),JSON.stringify(next));state=next;
      }
      directoryDialog(kind);notify('Контакт сохранён');return;
    }
    if(form.id==='settings-form'){
      const title=data.title.trim(),reminderTime=data.reminderTime,revision=Number(form.dataset.revision);
      if(!title)throw new Error('Введите название рабочего пространства.');
      if(user){state.settings=await api('settings','PUT',{title,reminderTime,revision});}
      else{
        const saved=demoSettings();if(saved.revision!==revision)throw new Error('Настройки изменились. Откройте их заново.');
        state.settings={title,reminderTime,revision:revision+1};localStorage.setItem(demoSettingsKey,JSON.stringify(state.settings));
      }
      dialog.close();render();notify('Настройки сохранены');return;
    }
    if(form.id==='board-form'){
      const title=data.title.trim();if(!title)throw new Error('Введите название канбана.');
      let board;
      if(user)board=await api('boards','POST',{title});
      else{
        if(demoBoards().some(b=>b.title.toLowerCase()===title.toLowerCase()))throw new Error('Канбан с таким названием уже есть.');
        board={id:randomKey(),title};localStorage.setItem(demoBoardsKey,JSON.stringify([...demoBoards(),board]));
      }
      state.boards=[...state.boards,board];dialog.close();await switchBoard(board.id);notify('Канбан создан');return;
    }
    if(form.id==='employee-form'){
      const boards=new FormData(form).getAll('board');
      if(!boards.length)throw new Error('Выберите хотя бы один канбан.');
      const member=teamSnapshot.find(m=>m.id===form.dataset.id);
      if(member){
        await api('team/'+member.id,'PUT',{boards,revision:member.revision});await teamDialog();notify('Доступ сохранён');
      }else{
        const login=data.login.trim().toLowerCase();
        await api('team','POST',{name:data.name.trim(),login,password:data.password,boards});
        showDialog(`${modalHead('Сотрудник добавлен')}<p>Передайте сотруднику данные для первого входа.</p>
        <dl class="new-account"><dt>Логин</dt><dd>${esc(login)}</dd><dt>Временный пароль</dt><dd>${esc(data.password)}</dd></dl>
        <p>При первом входе CRM предложит задать личный пароль.</p><div class="modal-actions">${btn('close','Готово','primary')}</div>`);
      }
      const updated=await api('state/'+state.boardId);state=updated;render();return;
    }
    if(form.id==='pipeline-form'){
      const stages=collectStages(),error=validateStages(stages,state.projects);
      if(error)throw new Error(error);
      const payload={revision:pipelineDraft.revision,stages,boardId:state.boardId};
      if(user)state.pipeline=await api('pipeline','PUT',payload);
      else {
        const latest=demo(), revision=latest.pipeline.revision;
        if(revision!==payload.revision)throw new Error('Воронка изменилась в другой вкладке. Откройте настройки заново.');
        const next={...latest,pipeline:{stages,revision:revision+1}};
        const linkedError=validateStages(stages,latest.projects);if(linkedError)throw new Error(linkedError);
        localStorage.setItem(demoStore(),JSON.stringify(next));state=next;
      }
      dialog.close();render();notify('Этапы воронки сохранены');return;
    }
    if(form.id==='login-form'||form.id==='first-login-form'){
      if(form.id==='first-login-form'){
        if(data.password!==data.confirm)throw new Error('Пароли не совпадают.');
        await api('first-login','POST',{login:data.login.trim().toLowerCase(),password:data.password});
      }else{
        const result=await api('login','POST',data);
        if(result.mustChange){firstLogin(result.login);return;}
      }
      const latest=await preferredBoard(await api('state'));mobileStage=latest.projects.find(openDeal)?.stage||'lead';user=latest.user;state=latest;serverUnavailable=false;
      dialog.close();render();notify('Вы вошли в рабочее пространство');return;
    }
    const {kind,record,live}=dialogRecord;
    if(live!==Boolean(user))throw new Error('Откройте карточку заново.');
    for(const k of Object.keys(data))data[k]=data[k].trim();
    if(!data.title||('category' in data&&!data.category))throw new Error('Заполните название и обязательные поля.');
    if('amount' in data){data.cents=Math.round(Number(data.amount||0)*100);delete data.amount;}
    if(kind==='tasks'&&data.dueTime&&!data.date)throw new Error('Для времени выполнения укажите дату.');
    if(kind==='projects'){
      data.customerContactId=data.customerPick||'';data.agencyContactId=data.repPick||'';
      delete data.customerPick;delete data.repPick;
      const missing=syncProjectRules(form);
      if(missing.length){form.elements[ruleInput[missing[0]]||missing[0]].focus();throw new Error(form.querySelector('.stage-hint').textContent);}
      const cents=Math.round(Number(data.advanceAmount||0)*100);
      if(cents){
        if(!data.advanceDate)throw new Error('Укажите дату получения предоплаты.');
        data.advance={token:dialogRecord.advanceToken,cents,date:data.advanceDate};
      }
      delete data.advanceDate;delete data.advanceAmount;
    }
    await mutate(kind,record,data);
    if(kind==='projects')mobileStage=data.stage;
    if(kind==='events'){calendarDay=data.date;weekDay=data.date;}
    if(kind==='entries')financeMonth=data.date.slice(0,7);
    dialog.close();render();notify(record?'Изменения сохранены':'Запись добавлена');
  }catch(err){await errorResponse(err);}finally{busy(false);}
});
dialog.addEventListener('close',()=>{if(!dialog.open)document.body.classList.remove('modal-open');});
dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();});
async function refreshLive(force=false){
  force=force===true;
  if(!user||(!force&&saving)||dialog.open)return;
  try{const board=state.boardId,epoch=boardChange;const latest=await api('state/'+board);if(!user||(!force&&saving)||dialog.open||epoch!==boardChange||state.boardId!==board)return;if(JSON.stringify(latest)!==JSON.stringify(state)){state=latest;render();}}
  catch(err){if(err.status===404&&user){state=await api('state');taskProject='';render();}else if(err.status===401){user='';state=demo();render();notify('Войдите в CRM заново.');}}
}
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('a[href], [data-action]');if(!b?.dataset.action||saving)return;
  const {action,kind,id,stage,day,month}=b.dataset;
  try{
    if(action==='close'){dialog.close();return;}
    if(action==='settings'){await openSettings();return;}
    if(action==='board-new'){
      showDialog(`${modalHead('Новый канбан')}<form id="board-form">${field('Название канбана',input('title','','required maxlength="60" autofocus'),true)}${errorBox}<div class="modal-actions">${btn('close','Отмена','subtle')}<button class="primary">Создать канбан</button></div></form>`);return;
    }
    if(action==='contacts'){directoryDialog(b.dataset.group);return;}
    if(action==='contact-add'){newContactDialog(b.dataset.group);return;}
    if(action==='team'){await teamDialog();return;}
    if(action==='team-add'||action==='team-edit'){employeeForm(teamSnapshot.find(m=>m.id===id));return;}
    if(action==='pipeline'){
      pipelineDraft=structuredClone(state.pipeline);pipelineEditor();return;
    }
    if(action.startsWith('pipeline-')){
      const stages=collectStages(),row=b.closest('.pipeline-row'),pos=stages.findIndex(s=>s.id===row?.dataset.key);
      let focus;
      if(action==='pipeline-add'){focus='s_'+randomKey();stages.push({id:focus,label:'',required:[],service:serviceFilter==='all'?'':serviceFilter});}
      else if(action==='pipeline-remove'){if(pos>=0)stages.splice(pos,1);}
      else if(pos>=0){const target=pos+(action==='pipeline-up'?-1:1);if(target>=0&&target<stages.length){focus=stages[pos].id;[stages[pos],stages[target]]=[stages[target],stages[pos]];}}
      pipelineDraft.stages=stages;pipelineEditor(focus);return;
    }
    if(action==='login'){login();return;}
    if(action==='logout'){
      const endpoint=await deviceEndpoint().catch(()=>'');
      await api('logout','POST',{endpoint});clearDeviceOwner();taskProject='';taskScope='all';
      state=demo();render();notify('Вы вышли');return;
    }
    if(action==='task-scope'){taskScope=b.dataset.scope;render();$('#view [data-scope="'+taskScope+'"]')?.focus({preventScroll:true});return;}
    if(action==='task-layout'){taskLayout=b.dataset.layout;render();$('#view [data-layout="'+taskLayout+'"]')?.focus({preventScroll:true});return;}
    if(action==='task-toggle'){
      const task=state.tasks.find(t=>t.id===id);if(!task)return;
      busy(true);
      try{await mutate('tasks',task,{...task,status:task.status==='done'?'todo':'done'});render();notify(task.status==='done'?'Задача возобновлена':'Задача выполнена');}
      finally{busy(false);}return;
    }
    if(action==='device-push'){
      busy(true);b.disabled=true;try{const enable=b.dataset.enable==='true';await setDevicePush(enable,state,api);updatePushFeedback(enable?'Уведомления включены':'Уведомления отключены');}
      finally{busy(false);b.disabled=false;}return;
    }
    if(action==='test-push'){
      const endpoint=await deviceEndpoint();
      if(!endpoint){clearDeviceOwner();render();throw new Error('Включите уведомления на устройстве заново.');}
      await api('push/test','POST',{endpoint});await refreshLive();updatePushFeedback('Проверочное уведомление отправлено в очередь доставки');return;
    }
    if(action==='notice-open'||action==='notices-read'){
      const single=action==='notice-open';
      const noticeId=single?Number(b.dataset.notice):state.notices[0]?.id;
      if(noticeId){
        await api('notices/read','POST',single?{id:noticeId}:{through:noticeId});
        state.notices.forEach(n=>{if(single?n.id===noticeId:n.id<=noticeId)n.seen=1;});
      }
      render();
      if(single){const board=state.notices.find(n=>n.id===noticeId)?.boardId;if(board&&board!==state.boardId)await switchBoard(board);const task=state.tasks.find(t=>t.id===id);if(task)editor('tasks',task);}
      return;
    }
    if(action==='new'){editor(kind,null,stage);return;}
    if(action==='edit'){const r=state[kind].find(x=>x.id===id);if(r)editor(kind,r);return;}
    if(action==='delete-confirm'){showDialog(`${modalHead('Удалить запись?')}<p class="modal-intro">«${esc(dialogRecord.record.title)}» будет удалена из ${user?'рабочего':'демонстрационного'} пространства.</p>${errorBox}<div class="modal-actions">${btn('back-edit','Отмена','subtle','autofocus')}${btn('delete','Удалить','danger')}</div>`);return;}
    if(action==='back-edit'){editor(dialogRecord.kind,dialogRecord.record);return;}
    if(action==='delete'){busy(true);try{await mutate(dialogRecord.kind,dialogRecord.record,{},true);dialog.close();render();notify('Запись удалена');}finally{busy(false);}return;}
    if(action==='select-stage')mobileStage=stage;
    if(action==='project-day'){calendarDay=day;location.hash='calendar';return;}
    if(action==='current-finance'){financeMonth=today.slice(0,7);direction=b.dataset.direction;location.hash='finance';return;}
    if(action==='week-day')weekDay=day;
    if(action==='week-prev'||action==='week-next')weekDay=dayKey(offset(fromKey(weekDay),action==='week-prev'?-7:7));
    if(action==='calendar-day')calendarDay=day;
    if(action==='today')calendarDay=today;
    if(action==='month-prev'||action==='month-next')calendarDay=dayKey(monthAt(fromKey(calendarDay),action==='month-prev'?-1:1));
    if(action==='cash-prev'||action==='cash-next')financeMonth=dayKey(monthAt(fromKey(financeMonth+'-01'),action==='cash-prev'?-1:1)).slice(0,7);
    if(action==='chart-detail'){financeMonth=month;direction='all';location.hash='finance';return;}
    render();
    const focusTarget=[...document.querySelectorAll('[data-action]')].find(x=>x.dataset.action===action&&(!day||x.dataset.day===day)&&(!stage||x.dataset.stage===stage));
    focusTarget?.focus({preventScroll:true});
  }catch(err){await errorResponse(err);}
});
document.addEventListener('input',ev=>{if(ev.target.id==='project-search'){query=ev.target.value;const amounts=stageTotals();$('.board').innerHTML=board(amounts);$('.stage-picker').innerHTML=stagePicker(amounts);}});
document.addEventListener('input',ev=>{
  const el=ev.target,form=el.form;
  if(form?.querySelector('.stage-hint')&&el.tagName!=='SELECT'){
    if(el.name==='agencyName')updateRepPicker(form);
    syncProjectRules(form);
  }
});
document.addEventListener('change',ev=>{
  const el=ev.target,form=el.form;
  if(el.name==='agencyName'&&form?.elements.repPick)updateRepPicker(form);
  if(['customerPick','repPick'].includes(el.name)){
    const c=state.directory.contacts.find(r=>r.id===el.value);
    const fields=el.name==='customerPick'?{person:'name',phone:'phone',contact:'channel'}:{agencyManager:'name',agencyChannel:'channel'};
    for(const [field,key] of Object.entries(fields))form.elements[field].value=c?.[key]||'';
  }
  if(ev.target.name==='stageRule'){
    const details=ev.target.closest('details');details.querySelector('summary span').textContent=details.querySelectorAll(':checked').length;
  }
  if(ev.target.name==='service'&&ev.target.form?.elements.stage){
    const selector=ev.target.form.elements.stage,options=stageOptions(ev.target.value);
    const stage=Object.hasOwn(options,selector.value)?selector.value:Object.keys(options)[0];
    selector.innerHTML=Object.entries(options).map(([id,label])=>`<option value="${esc(id)}">${esc(label)}</option>`).join('');
    selector.value=stage;syncLossField(ev.target.form);
  }
  if(ev.target.name==='stage'&&ev.target.form?.elements.lossReason)syncLossField(ev.target.form);
  if(ev.target.form?.querySelector('.stage-hint'))syncProjectRules(ev.target.form);
  if(ev.target.name==='activeBoard'){switchBoard(ev.target.value).catch(err=>{render();errorResponse(err);});return;}
  if(ev.target.name==='taskProject'){taskProject=ev.target.value;render();$('[name=taskProject]').focus();}
  if(ev.target.name==='serviceFilter'){serviceFilter=ev.target.value;render();document.querySelector('[name=serviceFilter]').focus();}
  if(ev.target.id==='chart-months'){graphMonths=Number(ev.target.value);render();$('#chart-months').focus();}
  if(ev.target.id==='direction'){direction=ev.target.value;render();$('#direction').focus();}
});
let draggedBoard=null, scrollSpeed=0, scrollFrame=0;
function scrollDuringDrag(){
  scrollFrame=0;
  if(!draggedBoard||!scrollSpeed)return;
  const left=draggedBoard.scrollLeft;
  draggedBoard.scrollLeft+=scrollSpeed;
  if(draggedBoard.scrollLeft!==left)scrollFrame=requestAnimationFrame(scrollDuringDrag);
}
function endBoardDrag(){draggedBoard=null;scrollSpeed=0;cancelAnimationFrame(scrollFrame);scrollFrame=0;}
document.addEventListener('dragstart',ev=>{const card=ev.target.closest('.deal');if(card){ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain',card.dataset.id);draggedBoard=card.closest('.sales-board');}});
document.addEventListener('dragover',ev=>{
  if(!draggedBoard)return;
  const rect=draggedBoard.getBoundingClientRect();
  const within=ev.clientY>=rect.top&&ev.clientY<=rect.bottom&&ev.clientX>=rect.left&&ev.clientX<=rect.right;
  scrollSpeed=within&&ev.clientX>rect.right-48?12:within&&ev.clientX<rect.left+48?-12:0;
  if(scrollSpeed&&!scrollFrame)scrollFrame=requestAnimationFrame(scrollDuringDrag);
});
function acceptDealDrag(ev){
  const lane=ev.target.closest('.lane');
  if(!draggedBoard||!lane||!draggedBoard.contains(lane))return;
  ev.preventDefault();ev.dataTransfer.dropEffect='move';lane.classList.add('over');
}
document.addEventListener('dragenter',acceptDealDrag);
document.addEventListener('dragover',acceptDealDrag);
document.addEventListener('dragleave',ev=>{const lane=ev.target.closest('.lane');if(lane&&!lane.contains(ev.relatedTarget))lane.classList.remove('over');});
document.addEventListener('dragend',()=>{endBoardDrag();document.querySelectorAll('.over').forEach(l=>l.classList.remove('over'));});
document.addEventListener('drop',async ev=>{
  endBoardDrag();
  const lane=ev.target.closest('.lane');if(!lane)return;ev.preventDefault();lane.classList.remove('over');
  const project=state.projects.find(p=>p.id===ev.dataTransfer.getData('text/plain'));if(!project||project.stage===lane.dataset.stage)return;
  if(!Object.hasOwn(stageOptions(project.service||''),lane.dataset.stage)){notify('Этот этап относится к другому направлению');return;}
  const destination=pipelineStages().find(s=>s.id===lane.dataset.stage);
  const missing=missingFields(applicableRules(destination,project,project.stage),project,advanceFor(project.id));
  if(missing.length||destination.id==='lost'){
    editor('projects',project);const form=$('#record-form');form.elements.stage.value=destination.id;
    syncLossField(form);syncProjectRules(form);
    form.elements[ruleInput[missing[0]]||missing[0]||'lossReason'].focus();return;
  }
  try{await mutate('projects',project,{...project,stage:lane.dataset.stage});render();notify('Этап проекта изменён');}catch(err){await errorResponse(err);}
});
window.addEventListener('hashchange',()=>{if(state){render();window.scrollTo(0,0);$('#content').focus({preventScroll:true});}});
window.addEventListener('focus',refreshLive);
setInterval(()=>{if(!document.hidden&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName))refreshLive();},20000);
window.addEventListener('storage',ev=>{if(!user&&!dialog.open&&(ev.key===demoStore()||ev.key===demoBoardsKey||ev.key===demoSettingsKey)){state=demo();render();}});
async function start(){
  if(publishedDemo){state=demo();render();return;}
  try{
    const latest=await api('state');
    if(latest.mustChange){state=demo();render();firstLogin(latest.login);return;}
    state=await preferredBoard(latest);user=state.user;mobileStage=state.projects.find(openDeal)?.stage||'lead';
  }
  catch(err){serverUnavailable=err.status!==401;state=demo();}
  render();if((protectedWorkspace||location.hash==='#login')&&!user&&!serverUnavailable)login();
}
start();
