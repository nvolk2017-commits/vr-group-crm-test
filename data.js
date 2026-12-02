export const services = {'':'Без направления',vr:'Выездной VR',development:'Разработка',interactive:'Интерактивы'};
export const stages = {lead:'Заявка', pending:'Под вопросом', offer:'Согласование', work:'В работе', done:'Завершён'};
export const categories = {meeting:'Встреча', setup:'Монтаж', show:'Мероприятие', other:'Другое'};
export const routes = {overview:'Дашборд', projects:'Канбан', tasks:'Задачи', calendar:'Календарь', finance:'Финансы'};
export const taskStatuses = {todo:'К выполнению', doing:'В работе', done:'Готово'};
export const priorities = {high:'Высокий',normal:'Обычный',low:'Низкий'};
export const demoMembers = [{id:'demo-a',name:'Анна'},{id:'demo-m',name:'Михаил'}];
export const dayKey = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
export const fromKey = s => new Date(s+'T12:00:00');
export function offset(date, n) { const result = new Date(date); result.setDate(result.getDate()+n); return result; }
export function monthAt(date, n) { return new Date(date.getFullYear(),date.getMonth()+n,1,12); }
export const formatDay = (s,options) => fromKey(s).toLocaleDateString('ru-RU', options);
export const shortDay = s => formatDay(s,{day:'numeric', month:'short'}).replace('.', '');
export const rub = cents => (cents/100).toLocaleString('ru-RU', {minimumFractionDigits:cents%100 ? 2 : 0, maximumFractionDigits:2})+' ₽';
export function seed() {
  const now=new Date(), relative=n=>dayKey(offset(now,n));
  const projects=[
    ['Новогодняя площадь','Зимний фестиваль','work',380000,2,'Анна'],
    ['VR-лаборатория','Технопарк','offer',245000,8,'Михаил'],
    ['Космодром','Музей космоса','work',185000,5,'Елена'],
    ['Спортивный VR-кубок','Спорткомитет','lead',310000,14,'Анна'],
    ['Почта погоды','Семейный клуб','done',84000,-3,'Елена'],
    ['Интерактивная экспозиция','Городской форум','offer',160000,12,'Михаил'],
    ['ASTRO Burger','Фестиваль еды','work',96000,7,'Елена'],
    ['Неоновая эстафета','Клуб Арена','lead',115000,19,'Анна']
  ].map(([title,client,stage,sum,n,owner],i)=>({id:'p'+i, title,client,stage,cents:sum*100,date:relative(n),owner,contact:'',note:'',revision:1}));
  const events=[
    ['Брифинг команды',0,'10:00','meeting'],['Монтаж VR-зоны',0,'14:30','setup'],
    ['Репетиция ASTRO Arena',1,'11:00','setup'],['Старт зимнего фестиваля',2,'12:00','show'],
    ['Презентация концепции',4,'16:00','meeting'],['Сдача площадки',7,'18:00','other']
  ].map(([title,n,time,category],i)=>({id:'e'+i,title,date:relative(n),time,category,note:'',revision:1}));
  const entries=[];
  const series=[[190000,82000],[260000,110000],[220000,93000],[350000,145000],[308000,120000],[426000,168000]];
  series.forEach(([income,cost],i)=>{
    const month=monthAt(now,i-5);
    [['Оплата VR-зоны','Мероприятия','in',income*.6],['Разработка квеста','Разработка','in',income*.4],['Аренда площадки','Аренда','out',cost*.6],['Техническая команда','Команда','out',cost*.4]].forEach(([title,category,direction,sum],j)=>{
      const day=new Date(month); day.setDate(i===5?Math.min(now.getDate(),3+j*5):3+j*5);
      entries.push({id:'f'+i+j,projectId:i===5&&j===0?'p0':'',title,category,direction,cents:Math.round(sum*100),date:dayKey(day),note:'',revision:1});
    });
  });
  const tasks=[
    ['Согласовать схему площадки','todo','high','demo-a','p0',0],
    ['Проверить комплект шлемов','doing','normal','demo-m','p0',1],
    ['Передать сценарий заказчику','todo','normal','demo-a','p1',3],
    ['Подтвердить состав команды','done','low','demo-m','p2',-1]
  ].map(([title,status,priority,assigneeId,projectId,n],i)=>({id:'t'+i,title,status,priority,assigneeId,projectId,date:relative(n),note:'',creatorId:'demo-a',revision:1}));
  return {projects,events,entries,tasks,members:demoMembers,notices:[],userId:'demo-a'};
}
