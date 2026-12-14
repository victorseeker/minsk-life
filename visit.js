const minskClock = new Intl.DateTimeFormat('en-GB',{
  timeZone:'Europe/Minsk',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
function localMinutes(now){
  const parts=Object.fromEntries(minskClock.formatToParts(now).map(p=>[p.type,Number(p.value)]));
  return [new Date(Date.UTC(parts.year,parts.month-1,parts.day)).getUTCDay(),parts.hour*60+parts.minute];
}
function clockText(minutes){
  return [Math.floor(minutes/60)%24,minutes%60].map(v=>String(v).padStart(2,'0')).join(':');
}
function businessState(week,[day,time]){
  if(!week)return ['unknown','时间待核实'];
  const windows=[];
  for(let offset=-1;offset<=1;offset++){
    for(const [a,b] of week[(day+offset+7)%7]){
      const start=a+offset*1440, end=b+offset*1440+(b<=a?1440:0);
      const prior=windows.at(-1);
      if(prior && prior[1]>=start)prior[1]=Math.max(prior[1],end);
      else windows.push([start,end]);
    }
  }
  for(const [a,b] of windows){
    if(a<=time && time<b){
      if(b-time<=60)return ['soon','即将关门 · '+clockText(b)];
      return ['open','营业中'];
    }
    if(a>time && a<1440)return ['closed','未营业 · '+clockText(a)+' 开门'];
  }
  return ['closed',week[day].length?'已打烊':'今日休息'];
}
function weeklyText(week){
  const groups=[];
  for(let i=1;i<=7;i++){
    const slots=week[i%7].map(([a,b])=>a===b?'全天':clockText(a)+'–'+(b<a?'次日':'')+clockText(b)).join('、')||'休息';
    if(groups.at(-1)?.slots===slots)groups.at(-1).end=i;
    else groups.push({start:i,end:i,slots});
  }
  const day=i=>'周'+' 一二三四五六日'[i];
  return groups.map(({start,end,slots})=>(groups.length===1?'每天':day(start)+(end===start?'':'至'+day(end)))+' '+slots).join('，');
}
function drawStatus(el,id,now){
  const [state,text]=businessState(window.minskHours[id],now);
  el.dataset.hours=id;
  el.dataset.state=state;
  el.textContent=text;
}
function updateStatuses(){
  document.dispatchEvent(new Event('clock-refresh'));
  const now=localMinutes(new Date());
  document.querySelectorAll('[data-hours]').forEach(el=>drawStatus(el,el.dataset.hours,now));
}
setInterval(()=>{if(!document.hidden)updateStatuses()},30000);
document.addEventListener('visibilitychange',updateStatuses);
const returnButton=document.querySelector('#return-top');
function updateTop(){returnButton.hidden=scrollY<innerHeight}
window.addEventListener('scroll',updateTop,{passive:true});
updateTop();
returnButton.onclick=()=>{
  document.querySelector('#hero-title').focus({preventScroll:true});
  scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
};

const baseHours={...window.minskHours};
const updatedHours=new Map();
function showSchedule(id,note){
  const section=document.querySelector('#note-hours-block');
  const week=window.minskHours[id];
  section.hidden=!week && !note.openingHours && document.querySelector('#hours-editor').hidden;
  document.querySelector('#note-hours').textContent=week ? weeklyText(week) : note.openingHours || '时间待核实';
  const source=document.querySelector('#hours-source');
  source.replaceChildren();
  if(week){
    const change=updatedHours.get(id);
    const date=change ? new Date(change).toLocaleDateString('sv-SE',{timeZone:'Europe/Minsk'}) : '2026-12-14';
    source.append('明斯克当地时间 · ',change?'站内更新':note.hoursSource?externalLink(...note.hoursSource):externalLink('Yandex Maps',note.yandex),' · '+date+'，节假日可能调整。');
  }
}
function applySchedule(id,week,updated){
  if(week===null){
    if(baseHours[id])window.minskHours[id]=baseHours[id];
    else delete window.minskHours[id];
    updatedHours.delete(id);
  }else{
    window.minskHours[id]=week;
    updatedHours.set(id,updated);
  }
}
