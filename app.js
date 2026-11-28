const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const uid = () => crypto.randomUUID ? crypto.randomUUID() : `sf-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const pad = n => String(n).padStart(2, '0');
const dayKey = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
const fromKey = key => { const [y,m,d] = (key || dayKey()).split('-').map(Number); return new Date(y,m-1,d,12); };
const shiftDay = (date, n) => { const d = new Date(date); d.setDate(d.getDate()+n); return d; };
const mondayOf = date => shiftDay(date, -((date.getDay()+6)%7));
const fmtMinutes = value => { const mins = Math.max(0, Math.round(value || 0)); return mins >= 60 ? `${Math.floor(mins/60)} 小時${mins%60 ? ` ${mins%60} 分` : ''}` : `${mins} 分鐘`; };
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const palette = ['#65a68e','#e4b56f','#8c96c1','#df8c7e','#73a8c2','#a18bc0'];
const widgetKeys=['focus','stats','tasks','agenda','analysis','reflection','music'];
const defaultWidgetSizes=()=>({focus:{w:8,h:300},stats:{w:4,h:210},tasks:{w:6,h:320},agenda:{w:6,h:320},analysis:{w:6,h:240},reflection:{w:6,h:210},music:{w:12,h:400}});
const defaultState = () => ({schemaVersion:2, events:[],deletedEvents:[],tasks:[],deletedTasks:[],sessions:[],courses:[],settings:{dashboardOrder:[...widgetKeys],hiddenWidgets:[],widgetSizes:defaultWidgetSizes(),calendarView:'week'}});
let state = defaultState();
let currentUser = null;
let selectedDate = new Date(); selectedDate.setHours(12,0,0,0);
let calendarCursor = new Date(selectedDate);
let timer = {remaining:25*60, startedAt:null, originalMinutes:25, taskId:''};
let toastTimer;
let currentView = 'week';
let widgetPointerAction = null;
let dashboardEditing = false;
let dashboardDraft = null;
const storageKey = who => `studyFlow:v2:${who || 'guest'}`;

function normalize(input) {
  const s = input && typeof input === 'object' ? input : {};
  const result = defaultState();
  for (const key of ['events','deletedEvents','tasks','deletedTasks','sessions','courses']) result[key] = Array.isArray(s[key]) ? s[key] : [];
  const cleanEvent=e=>({id:e.id||uid(),title:String(e.title||'未命名行程'),date:e.date||dayKey(),start:e.start||'09:00',end:e.end||'10:00',repeat:({none:'none',weekly:'weekly',monthly:'monthly','單次':'none','每週':'weekly','每月':'monthly'})[e.repeat]||'none',courseId:e.courseId||'',place:e.place||'',color:e.color||palette[0]});result.events=result.events.map(cleanEvent);
  const taskList = list => list.map(t => ({id:t.id||uid(),seriesId:t.seriesId||'',title:String(t.title||'未命名任務'),due:t.due||'',time:t.time||'',allDay:!!t.allDay,done:!!t.done,completedAt:t.completedAt||'',courseId:t.courseId||'',category:t.category||'',estimatedMinutes:Number(t.estimatedMinutes)||0,repeat:['none','weekly','monthly'].includes(t.repeat)?t.repeat:'none',steps:Array.isArray(t.steps)?t.steps.map(x=>typeof x==='string'?{text:x,done:false}:{text:String(x.text||''),done:!!x.done}):[]}));
  result.tasks=taskList(result.tasks); result.deletedTasks=taskList(result.deletedTasks);
  result.deletedEvents=result.deletedEvents.map(cleanEvent);
  result.sessions=result.sessions.map(x=>({id:x.id||uid(),date:x.date||dayKey(),startedAt:x.startedAt||'',durationMinutes:Math.max(1,Math.round(Number(x.durationMinutes)||1)),taskId:x.taskId||'',courseId:x.courseId||'',category:x.category||'自主學習',note:String(x.note||'')}));
  result.courses=result.courses.filter(c=>c&&typeof c.name==='string').map((c,i)=>({id:c.id||uid(),name:c.name.slice(0,40),color:c.color||palette[i%palette.length]}));
  result.settings={...result.settings,...(s.settings||{})};
  if(!Array.isArray(result.settings.dashboardOrder))result.settings.dashboardOrder=[...widgetKeys];
  result.settings.dashboardOrder=result.settings.dashboardOrder.filter((key,i,list)=>widgetKeys.includes(key)&&list.indexOf(key)===i);
  for(const key of widgetKeys)if(!result.settings.dashboardOrder.includes(key))result.settings.dashboardOrder.push(key);
  if(!Array.isArray(result.settings.hiddenWidgets))result.settings.hiddenWidgets=[];
  const sizeDefaults=defaultWidgetSizes(),savedSizes=result.settings.widgetSizes&&typeof result.settings.widgetSizes==='object'?result.settings.widgetSizes:{};
  result.settings.widgetSizes=Object.fromEntries(widgetKeys.map(key=>{const size=savedSizes[key]||{};return[key,{w:Math.max(3,Math.min(12,Math.round(Number(size.w)||sizeDefaults[key].w))),h:Math.max(140,Math.min(640,Math.round((Number(size.h)||sizeDefaults[key].h)/20)*20))}]}));
  result.schemaVersion=2;
  return result;
}
function loadLocal(who=currentUser) { try { const raw=localStorage.getItem(storageKey(who)); return raw?normalize(JSON.parse(raw)):null; } catch { return null; } }
function persist({cloud=true}={}) { try { localStorage.setItem(storageKey(currentUser),JSON.stringify(state)); } catch { toast('本機空間不足，請先匯出資料備份。'); } window.dispatchEvent(new CustomEvent('studyflow:changed',{detail:{cloud}})); }
function replaceState(data,{save=true}={}) { state=normalize(data); if(save)persist(); renderAll(); }
function toast(message) { const el=$('#toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2300); }
function courseName(id) { return state.courses.find(c=>c.id===id)?.name||''; }
function taskById(id) { return state.tasks.find(t=>t.id===id); }
function occurrences(event,date) { if(event.date===date)return true; if(event.repeat==='weekly')return fromKey(event.date).getDay()===fromKey(date).getDay() && date>=event.date; if(event.repeat==='monthly')return fromKey(event.date).getDate()===fromKey(date).getDate() && date>=event.date; return false; }
function eventForDate(event,date) { return {...event,date}; }
function eventsOn(date) { return state.events.filter(e=>occurrences(e,date)).map(e=>eventForDate(e,date)).sort((a,b)=>a.start.localeCompare(b.start)); }
function tasksOn(date) { return state.tasks.filter(t=>t.due===date&&!t.done).sort((a,b)=>(a.time||'').localeCompare(b.time||'')); }
function allAgenda(date) { const es=eventsOn(date).map(e=>({type:'event',time:e.start,title:e.title,meta:[courseName(e.courseId),e.place,e.end?`至 ${e.end}`:''].filter(Boolean).join(' · '),color:'event',record:e})); const ts=tasksOn(date).map(t=>({type:'task',time:t.time||'全天',title:t.title,meta:[courseName(t.courseId),t.category,t.estimatedMinutes?`約 ${t.estimatedMinutes} 分鐘`:'' ].filter(Boolean).join(' · '),color:'task',record:t})); return [...es,...ts].sort((a,b)=>a.time.localeCompare(b.time)); }
function weekSessions(reference=new Date()) { const start=dayKey(mondayOf(reference)),end=dayKey(shiftDay(mondayOf(reference),7)); return state.sessions.filter(s=>s.date>=start&&s.date<end); }
function weekCompleted(reference=new Date()) { const start=dayKey(mondayOf(reference)),end=dayKey(shiftDay(mondayOf(reference),7)); return state.tasks.filter(t=>t.done&&t.completedAt&&t.completedAt.slice(0,10)>=start&&t.completedAt.slice(0,10)<end).length; }
function totalMinutes(rows) { return rows.reduce((sum,x)=>sum+(Number(x.durationMinutes)||0),0); }
function renderAll() { renderHeader(); renderDashboard(); renderTaskList(); renderCalendar(); renderFocus(); renderAnalytics(); renderSettings(); renderRecoveryPanels(); }
function cloneDashboardLayout(source=state.settings) { return {dashboardOrder:[...source.dashboardOrder],hiddenWidgets:[...source.hiddenWidgets],widgetSizes:JSON.parse(JSON.stringify(source.widgetSizes))}; }
function activeDashboardLayout() { return dashboardEditing&&dashboardDraft?dashboardDraft:state.settings; }
function syncDashboardEditControls() { $('#dashboardEditor').hidden=!dashboardEditing;$('#editDashboard').hidden=dashboardEditing;$('#dashboardGrid').classList.toggle('dashboard-editing',dashboardEditing); }
function beginDashboardEdit() { if(dashboardEditing)return;dashboardDraft=cloneDashboardLayout();dashboardEditing=true;syncDashboardEditControls(); }
function saveDashboardEdit() { if(!dashboardEditing)return;state.settings.dashboardOrder=[...dashboardDraft.dashboardOrder];state.settings.hiddenWidgets=[...dashboardDraft.hiddenWidgets];state.settings.widgetSizes=JSON.parse(JSON.stringify(dashboardDraft.widgetSizes));dashboardDraft=null;dashboardEditing=false;persist();renderAll();toast('首頁版面已儲存。'); }
function cancelDashboardEdit() { if(!dashboardEditing)return;dashboardDraft=null;dashboardEditing=false;renderAll(); }
function renderHeader() {
  const now=new Date(); $('#todayLabel').textContent=`${now.toLocaleDateString('zh-TW',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}`;
  $('#weekDoneCount').innerHTML=`${weekCompleted()} <small>項</small>`;
  const mins=totalMinutes(state.sessions.filter(s=>s.date===dayKey())); const week=totalMinutes(weekSessions());
  $('#todayFocusTotal').textContent=fmtMinutes(mins); $('#weekFocusTotal').textContent=fmtMinutes(week); $('#focusPageWeekTotal').textContent=`本週 ${fmtMinutes(week)}`;
  $('#weekProgress').style.width=`${Math.min(100,Math.round(week/600*100))}%`;
  const doneToday=state.tasks.filter(t=>t.done&&t.completedAt.slice(0,10)===dayKey()).length;
  $('#reflectionTitle').textContent=doneToday?`今天完成 ${doneToday} 項任務`:'每一步都算數';
  $('#reflectionText').textContent=doneToday?'你已經為重要的事留下一些時間，依自己的步調繼續。':'新增任務或完成一段專注時間，這裡會呈現你的進度。';
}
function taskMarkup(task,{compact=false}={}) {
  const completed=task.done;
  const due=task.due?`${task.due}${task.time?` ${task.time}`:task.allDay?' 全天':''}`:'未設定期限';
  const course=courseName(task.courseId);
  const tags=[course,task.category,task.repeat!=='none'?(task.repeat==='weekly'?'每週重複':'每月重複'):''].filter(Boolean).map(x=>`<span class="tag">${esc(x)}</span>`).join('');
  const steps=task.steps.length&&!completed?`<div class="task-steps">${task.steps.map((s,i)=>`<label class="step-label"><input type="checkbox" data-step="${i}" data-task="${esc(task.id)}" ${s.done?'checked':''}><span>${esc(s.text)}</span></label>`).join('')}</div>`:'';
  return `<article class="task-row ${completed?'done':''}" data-task-row="${esc(task.id)}"><button class="check-button ${completed?'checked':''}" data-toggle-task="${esc(task.id)}" aria-label="${completed?'取消完成':'完成任務'}">${completed?'✓':''}</button><div class="task-copy"><div class="task-name">${esc(task.title)}</div><div class="task-meta">${tags}${esc(due)}${task.estimatedMinutes?` · 約 ${task.estimatedMinutes} 分鐘`:''}${task.steps.length?` · ${task.steps.filter(x=>x.done).length}/${task.steps.length} 步`:''}</div>${steps}</div><div class="task-actions"><button class="mini-action" data-edit-task="${esc(task.id)}">編輯</button><button class="mini-action" data-delete-task="${esc(task.id)}">移至垃圾桶</button></div></article>`;
}
function agendaMarkup(item) { const r=item.record; return `<div class="agenda-item ${item.color==='task'?'task-violet':r.color?'':'event-gold'}"><div class="agenda-time">${esc(item.time)}${r.end?` - ${esc(r.end)}`:''}</div><span class="agenda-marker"></span><div class="agenda-copy"><b>${esc(item.title)}</b><small>${esc(item.meta||'')}</small>${item.type==='event'?`<div class="task-actions"><button class="mini-action" data-edit-event="${esc(r.id)}">編輯</button><button class="mini-action" data-delete-event="${esc(r.id)}">移至垃圾桶</button></div>`:''}</div></div>`; }
function renderDashboard() {
  const layout=activeDashboardLayout();
  const today=dayKey(),openTasks=state.tasks.filter(t=>!t.done).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.time||'').localeCompare(b.time||''));
  const size=key=>layout.widgetSizes[key]||defaultWidgetSizes()[key];
  const previewLimit=key=>Math.max(2,Math.min(20,Math.floor((size(key).w/6)*(size(key).h/320)*2)));
  const taskLimit=previewLimit('tasks'),todayOpenTasks=tasksOn(today),futureTasks=openTasks.filter(t=>t.due>today);
  const visibleTasks=(todayOpenTasks.length?todayOpenTasks:futureTasks).slice(0,taskLimit);
  const visibleTaskIds=new Set(visibleTasks.map(t=>t.id));
  const taskPreview=todayOpenTasks.length?visibleTasks.map(t=>taskMarkup(t)).join(''):`<div class="empty-state">今天沒有待辦。${futureTasks.length?'先看看接下來的任務：':'先記下一件想做的事吧。'}</div>${visibleTasks.map(t=>taskMarkup(t)).join('')}`;
  const extraTasks=openTasks.filter(t=>!visibleTaskIds.has(t.id));
  $('#openTaskCount').textContent=openTasks.length;
  $('#todayTasks').innerHTML=taskPreview;
  $('#allTasksDisclosure').innerHTML=`<summary>顯示全部待辦（${openTasks.length}）</summary><div class="disclosure-list">${extraTasks.map(t=>taskMarkup(t)).join('')||'<p class="hint">目前沒有其他未完成待辦。</p>'}<button class="link-button" data-page="tasks">前往完整任務清單　›</button></div>`;
  const todayAgenda=allAgenda(today),agendaLimit=previewLimit('agenda');
  const upcoming=upcomingAgenda(today),visibleAgenda=(todayAgenda.length?todayAgenda:upcoming).slice(0,agendaLimit);
  const visibleAgendaIds=new Set(visibleAgenda.map(x=>`${x.type}:${x.record.id}:${x.record.date||today}`));
  const extraAgenda=(todayAgenda.length?todayAgenda:upcoming).filter(x=>!visibleAgendaIds.has(`${x.type}:${x.record.id}:${x.record.date||today}`)).concat(todayAgenda.length?upcoming:[]);
  $('#todayAgenda').innerHTML=todayAgenda.length?visibleAgenda.map(agendaMarkup).join(''):`<div class="empty-state">今天還沒有安排，留白也很好。${upcoming.length?'接下來的行程：':''}</div>${visibleAgenda.map(agendaMarkup).join('')}`;
  $('#allAgendaDisclosure').innerHTML=`<summary>顯示全部行程（${todayAgenda.length+upcoming.length}）</summary><div class="disclosure-list">${extraAgenda.map(agendaMarkup).join('')||'<p class="hint">目前沒有其他行程。</p>'}<button class="link-button" data-page="calendar">前往完整行事曆　›</button></div>`;
  const week=weekSessions(); renderCategoryChart($('#homeCategoryChart'),week);
  const grid=$('#dashboardGrid'); const widgets=new Map($$('.widget',grid).map(el=>[el.dataset.widget,el]));
  layout.dashboardOrder.forEach(key=>{const el=widgets.get(key);if(el)grid.append(el)});
  widgets.forEach((el,key)=>{el.hidden=layout.hiddenWidgets.includes(key);const dimensions=size(key);el.style.setProperty('--widget-columns',dimensions.w);el.style.setProperty('--widget-height',`${dimensions.h}px`);ensureWidgetControls(el,key)});
  syncDashboardEditControls();
  renderWidgetSettings();
}
function upcomingAgenda(after=dayKey()) {
  const rows=[];
  for(let offset=1;offset<=365;offset++){
    const date=dayKey(shiftDay(fromKey(after),offset));
    rows.push(...eventsOn(date).map(event=>({type:'event',time:`${date.slice(5)} ${event.start}`,title:event.title,meta:[courseName(event.courseId),event.place,event.end?`至 ${event.end}`:''].filter(Boolean).join(' · '),color:'event',record:event})));
  }
  rows.push(...state.tasks.filter(task=>!task.done&&task.due>after).map(task=>({type:'task',time:`${task.due.slice(5)} ${task.time||'全天'}`,title:task.title,meta:[courseName(task.courseId),task.category,task.estimatedMinutes?`約 ${task.estimatedMinutes} 分鐘`:'' ].filter(Boolean).join(' · '),color:'task',record:task})));
  return rows.sort((a,b)=>{const dateA=a.record.date||a.record.due,dateB=b.record.date||b.record.due;return dateA.localeCompare(dateB)||a.time.slice(6).localeCompare(b.time.slice(6))});
}
function ensureWidgetControls(widget,key) {
  if(!widget.querySelector('.widget-drag-handle')){
    const handle=document.createElement('button');handle.type='button';handle.className='widget-drag-handle';handle.dataset.widgetDrag=key;handle.setAttribute('aria-label','拖曳調整模組位置');handle.title='按住拖曳調整位置';handle.textContent='⠿';
    (widget.querySelector('.card-head')||widget).append(handle);
  }
  if(!widget.querySelector('.widget-resize-handle')){
    const handle=document.createElement('button');handle.type='button';handle.className='widget-resize-handle';handle.dataset.widgetResize=key;handle.setAttribute('aria-label','拖曳調整模組大小');handle.title='拖曳調整大小';handle.textContent='◢';widget.append(handle);
  }
}
function updateWidgetSize(key,size) {
  const safe={w:Math.max(3,Math.min(12,Math.round(size.w))),h:Math.max(140,Math.min(640,Math.round(size.h/20)*20))};
  activeDashboardLayout().widgetSizes[key]=safe;
  const widget=$(`.widget[data-widget="${key}"]`);if(widget){widget.style.setProperty('--widget-columns',safe.w);widget.style.setProperty('--widget-height',`${safe.h}px`)}
  return safe;
}
function renderWidgetSettings() {
  const names={focus:'專注時段',stats:'今日投入時間',tasks:'今天的任務',agenda:'接下來的行程',analysis:'本週時間分布',reflection:'今日小回顧',music:'YouTube 播放清單'};
  const layout=activeDashboardLayout();
  $('#widgetSettings').innerHTML=layout.dashboardOrder.map((key,i)=>{const s=layout.widgetSizes[key];return `<div class="widget-setting" draggable="false"><label class="widget-setting-name"><input type="checkbox" data-widget-visible="${key}" ${layout.hiddenWidgets.includes(key)?'':'checked'}>${names[key]}</label><label class="widget-size-control">欄寬 <input type="range" min="3" max="12" step="1" value="${s.w}" data-widget-width="${key}" aria-label="${names[key]}欄寬"><output>${s.w}/12</output></label><label class="widget-size-control">高度 <input type="range" min="140" max="640" step="20" value="${s.h}" data-widget-height="${key}" aria-label="${names[key]}高度"><output>${s.h}px</output></label><button data-widget-move="up" data-widget-key="${key}" ${i===0?'disabled':''} aria-label="上移">↑</button><button data-widget-move="down" data-widget-key="${key}" ${i===layout.dashboardOrder.length-1?'disabled':''} aria-label="下移">↓</button></div>`}).join('');
}
function fillCourseSelect(select,includeAll=false) { if(!select)return; const current=select.value; const first=includeAll?'<option value="all">所有課程</option>':'<option value="">不指定課程</option>'; select.innerHTML=first+state.courses.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join(''); if([...select.options].some(o=>o.value===current))select.value=current; }
function renderTaskList() {
  fillCourseSelect($('#taskCourseFilter'),true); const course=$('#taskCourseFilter').value||'all',status=$('#taskStatusFilter').value||'open',q=($('#taskSearch').value||'').trim().toLowerCase();
  const list=state.tasks.filter(t=>(course==='all'||t.courseId===course)&&(status==='all'||(status==='done'?t.done:!t.done))&&(!q||`${t.title} ${courseName(t.courseId)} ${t.category}`.toLowerCase().includes(q))).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.time||'').localeCompare(b.time||''));
  $('#taskListCount').textContent=`${list.length} 項`; $('#allTasksList').innerHTML=list.length?list.map(t=>taskMarkup(t)).join(''):'<div class="empty-state">目前沒有符合條件的任務。可以先快速新增一項。</div>';
  const selects=[$('#focusTaskSelect'),$('#focusTaskSelectPage')]; for(const sel of selects){const prev=sel.value;sel.innerHTML='<option value="">選擇一項任務（選填）</option>'+state.tasks.filter(t=>!t.done).map(t=>`<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('');sel.value=prev&&taskById(prev)?prev:'';}
}
function renderCalendar() {
  const grid=$('#calendarGrid'); grid.className=`calendar-grid ${currentView}`; $('#calendarRange').textContent=currentView==='week'?`${mondayOf(calendarCursor).toLocaleDateString('zh-TW',{month:'long',day:'numeric'})} - ${shiftDay(mondayOf(calendarCursor),6).toLocaleDateString('zh-TW',{month:'long',day:'numeric'})}`:calendarCursor.toLocaleDateString('zh-TW',{year:'numeric',month:'long'});
  const dates=[];
  if(currentView==='week'){const first=mondayOf(calendarCursor);for(let i=0;i<7;i++)dates.push(shiftDay(first,i));}
  else {const first=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth(),1,12);const start=mondayOf(first);for(let i=0;i<42;i++)dates.push(shiftDay(start,i));}
  const dayNames=['一','二','三','四','五','六','日'];
  grid.innerHTML=dates.map((d,i)=>{const key=dayKey(d),entries=allAgenda(key),inMonth=d.getMonth()===calendarCursor.getMonth();const snippets=entries.slice(0,currentView==='week'?3:2).map(x=>`<span class="day-event-dot ${x.type==='task'?'task':''}">${esc(x.time==='全天'?'':x.time+' ')}${esc(x.title)}</span>`).join('');const more=entries.length>(currentView==='week'?3:2)?`<span class="day-event-dot more">+${entries.length-(currentView==='week'?3:2)} 項</span>`:'';return `<button class="calendar-day ${key===dayKey(selectedDate)?'selected':''} ${key===dayKey()?'today':''}" data-select-date="${key}" ${currentView==='month'&&!inMonth?'aria-label="其他月份 '+key+'"':''}><span class="day-label"><span>${dayNames[i%7]}</span><span class="day-number">${d.getDate()}</span></span><span class="day-dots">${snippets}${more}</span></button>`}).join('');
  $('#selectedDateTitle').textContent=fromKey(dayKey(selectedDate)).toLocaleDateString('zh-TW',{year:'numeric',month:'long',day:'numeric',weekday:'long'});
  const items=allAgenda(dayKey(selectedDate)); $('#selectedDayCount').textContent=`${items.length} 項`; $('#selectedDayItems').innerHTML=items.length?items.map(agendaMarkup).join(''):'<div class="empty-state">這天還沒有安排。</div>';
}
function renderFocus() {
  const wholeSeconds=Math.max(0,Math.ceil(timer.remaining)),mm=Math.floor(wholeSeconds/60),ss=wholeSeconds%60; const value=`${pad(mm)}:${pad(ss)}`; $('#timerDisplay').textContent=value; $('#timerDisplayPage').textContent=value;
  const label=timer.startedAt?'暫停':'開始專注'; $('#timerStart').textContent=label; $('#timerStartPage').textContent=label;
  $('#focusTaskSelect').value=timer.taskId; $('#focusTaskSelectPage').value=timer.taskId;
  const sessions=[...state.sessions].sort((a,b)=>(b.startedAt||b.date).localeCompare(a.startedAt||a.date)).slice(0,20);
  $('#focusHistory').innerHTML=sessions.length?sessions.map(s=>`<div class="history-item"><b>${esc(taskById(s.taskId)?.title||courseName(s.courseId)||s.category||'自主學習')}</b><small>${esc(s.startedAt?new Date(s.startedAt).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):s.date)}${s.note?` · ${esc(s.note)}`:''}</small><strong>${s.durationMinutes} 分</strong><div class="session-actions"><button class="mini-action" data-edit-session="${esc(s.id)}">編輯</button><button class="mini-action" data-delete-session="${esc(s.id)}">刪除</button></div></div>`).join(''):'<div class="empty-state">完成一段專注或手動補記後，紀錄會顯示在這裡。</div>';
}
function sessionsForDays(days) { const from=dayKey(shiftDay(new Date(),-(days-1))),to=dayKey(shiftDay(new Date(),1)); return state.sessions.filter(s=>s.date>=from&&s.date<to); }
function renderCategoryChart(container,rows) { if(!container)return; const sums=new Map(); for(const s of rows){const c=courseName(s.courseId)||s.category||'自主學習';sums.set(c,(sums.get(c)||0)+s.durationMinutes)} const entries=[...sums.entries()].sort((a,b)=>b[1]-a[1]); const max=entries[0]?.[1]||1; container.innerHTML=entries.length?entries.slice(0,8).map(([name,mins])=>`<div class="category-row"><span>${esc(name)}</span><span class="category-track"><span style="width:${Math.max(4,mins/max*100)}%"></span></span><span class="category-total">${fmtMinutes(mins)}</span></div>`).join(''):'<div class="empty-state">還沒有時間紀錄。開始一段專注後，這裡會顯示分布。</div>'; }
function renderAnalytics() {
  const days=Number($('#analysisRange').value||7),rows=sessionsForDays(days),done=state.tasks.filter(t=>t.done&&t.completedAt&&t.completedAt.slice(0,10)>=dayKey(shiftDay(new Date(),-(days-1)))).length;
  $('#analysisMinutes').textContent=fmtMinutes(totalMinutes(rows));$('#analysisDone').textContent=`${done} 項`;$('#analysisSessions').textContent=`${rows.length} 次`;renderCategoryChart($('#analysisCategoryChart'),rows);
  const max=Math.max(1,...Array.from({length:days},(_,i)=>totalMinutes(state.sessions.filter(s=>s.date===dayKey(shiftDay(new Date(),-(days-1)+i))))));
  const step=days===30?3:1;const bars=[];for(let i=days-1;i>=0;i-=step){const d=shiftDay(new Date(),-i),key=dayKey(d),mins=totalMinutes(state.sessions.filter(s=>s.date===key));bars.push(`<div class="daily-column"><span class="daily-value">${mins?mins+'m':''}</span><span class="daily-bar-wrap"><span class="daily-bar" style="height:${Math.max(mins?3:0,mins/max*100)}%"></span></span><span class="daily-label">${d.getMonth()+1}/${d.getDate()}</span></div>`)} $('#dailyChart').innerHTML=bars.join('');
}
function renderSettings() {
  renderWidgetSettings();
  $('#courseList').innerHTML=state.courses.length?state.courses.map(c=>`<div class="course-row"><span><span class="tag" style="background:${esc(c.color)}22;color:${esc(c.color)}">●</span>${esc(c.name)}</span><button class="mini-action" data-delete-course="${esc(c.id)}">移除</button></div>`).join(''):'<div class="empty-state">新增課程後，可用來分類任務和專注時間。</div>';const deleted=[...state.deletedTasks.map(t=>({type:'task',id:t.id,title:t.title,meta:t.due||'無期限'})),...state.deletedEvents.map(e=>({type:'event',id:e.id,title:e.title,meta:e.date}))];$('#recoveryBin').innerHTML=deleted.length?deleted.map(x=>`<div class="course-row"><span>${esc(x.title)}<small class="muted">${x.type==='task'?'任務':'行程'} · ${esc(x.meta)}</small></span><button class="mini-action" data-restore-${x.type}="${esc(x.id)}">還原</button></div>`).join(''):'<div class="empty-state">垃圾桶目前是空的。</div>';
}
function renderRecoveryPanels() {
  $('#eventTrashCount').textContent=state.deletedEvents.length;
  $('#taskTrashCount').textContent=state.deletedTasks.length;
  $('#deletedEvents').innerHTML=state.deletedEvents.length?state.deletedEvents.slice().reverse().map(e=>`<article class="trash-row"><div class="trash-copy"><div class="trash-title">${esc(e.title)}</div><div class="trash-meta">${esc(e.date)} · ${esc(e.start)}–${esc(e.end)}${e.place?` · ${esc(e.place)}`:''}</div></div><button class="trash-restore" type="button" data-restore-event="${esc(e.id)}" aria-label="還原行程：${esc(e.title)}">還原</button></article>`).join(''):'<div class="trash-empty">行程垃圾桶目前是空的。</div>';
  $('#deletedTasks').innerHTML=state.deletedTasks.length?state.deletedTasks.slice().reverse().map(t=>`<article class="trash-row"><div class="trash-copy"><div class="trash-title">${esc(t.title)}</div><div class="trash-meta">${esc(t.due||'無期限')}${t.time?` · ${esc(t.time)}`:t.allDay?' · 全天':''}${t.done?' · 已完成':''}</div></div><button class="trash-restore" type="button" data-restore-task="${esc(t.id)}" aria-label="還原待辦：${esc(t.title)}">還原</button></article>`).join(''):'<div class="trash-empty">待辦垃圾桶目前是空的。</div>';
}
function showPage(name) { const section=$(`#page-${name}`); if(!section)return; $$('.page').forEach(p=>p.classList.toggle('active',p===section)); $$('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===name)); window.scrollTo({top:0,behavior:'smooth'}); if(name==='calendar')renderCalendar(); }
function openModal(type,record=null) {
  const isTask=type==='task',isSession=type==='session',edit=!!record,form=$('#itemForm');
  $('#modalEyebrow').textContent=isTask?'任務與讀書計畫':isSession?'補上已投入的時間':'行程安排';
  $('#modalTitle').textContent=edit?(isTask?'編輯任務':isSession?'編輯時間紀錄':'編輯行程'):(isTask?'快速新增任務':isSession?'手動補記':'新增行程');
  const courseOptions='<option value="">不指定課程</option>'+state.courses.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  if(isTask){
    const t=record||{title:'',due:dayKey(selectedDate),time:'',courseId:'',category:'',estimatedMinutes:25,repeat:'none',steps:[]};
    form.innerHTML=`<div class="form-field"><label for="itemTitle">任務名稱 *</label><input id="itemTitle" name="title" maxlength="100" required value="${esc(t.title)}" placeholder="例如：讀完統計學第 6 章"></div><div class="form-row"><div class="form-field"><label for="itemDue">期限（選填）</label><input id="itemDue" name="due" type="date" value="${esc(t.due||'')}"></div><div class="form-field"><label for="itemTime">時間（選填）</label><input id="itemTime" name="time" type="time" value="${esc(t.time||'')}"></div></div><div class="form-row"><div class="form-field"><label for="itemCourse">課程</label><select id="itemCourse" name="courseId">${courseOptions}</select></div><div class="form-field"><label for="itemCategory">類別</label><input id="itemCategory" name="category" maxlength="30" value="${esc(t.category||'')}" placeholder="讀書、作業、個人"></div></div><div class="form-row"><div class="form-field"><label for="itemEstimate">預估分鐘（選填）</label><input id="itemEstimate" name="estimatedMinutes" type="number" min="0" max="1440" value="${esc(t.estimatedMinutes||'')}"></div><div class="form-field"><label for="itemRepeat">重複規則</label><select id="itemRepeat" name="repeat"><option value="none">不重複</option><option value="weekly">每週</option><option value="monthly">每月</option></select></div></div><div class="form-field"><label>拆解小步驟</label><div class="step-editor" id="stepEditor"></div><button type="button" class="add-inline" id="addStep">＋ 加一個小步驟</button></div><div class="form-actions"><button class="outline-button" type="button" data-cancel>取消</button><button class="primary-button" type="submit">${edit?'儲存':'建立任務'}</button></div>`;
    $('#itemCourse').value=t.courseId||'';$('#itemRepeat').value=t.repeat||'none';renderStepEditor(record?.steps||[]);$('#addStep').onclick=()=>addStepField('');$('#itemTitle').addEventListener('blur',()=>{if(!$('#stepEditor').children.length&&$('#itemTitle').value.trim())suggestSteps($('#itemTitle').value.trim()).forEach(addStepField)});
  }else if(isSession){
    const x=record||{durationMinutes:25,date:dayKey(),taskId:'',note:'手動補記'};const choices=state.tasks.map(t=>`<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('');
    form.innerHTML=`<div class="form-row"><div class="form-field"><label for="sessionMinutes">投入分鐘 *</label><input id="sessionMinutes" name="minutes" type="number" min="1" max="600" required value="${esc(x.durationMinutes)}"></div><div class="form-field"><label for="sessionDate">日期</label><input id="sessionDate" name="date" type="date" required value="${esc(x.date||dayKey())}"></div></div><div class="form-field"><label for="sessionTask">關聯任務（選填）</label><select id="sessionTask" name="taskId"><option value="">自主學習</option>${choices}</select></div><div class="form-field"><label for="sessionNote">備註（選填）</label><input id="sessionNote" name="note" maxlength="100" value="${esc(x.note||'')}"></div><div class="form-actions"><button class="outline-button" type="button" data-cancel>取消</button><button class="primary-button" type="submit">${edit?'儲存紀錄':'儲存紀錄'}</button></div>`;
    $('#sessionTask').value=x.taskId||'';
  }else{
    const e=record||{title:'',date:dayKey(selectedDate),start:'09:00',end:'10:00',courseId:'',place:'',repeat:'none'};
    form.innerHTML=`<div class="form-field"><label for="itemTitle">行程名稱 *</label><input id="itemTitle" name="title" maxlength="100" required value="${esc(e.title)}" placeholder="例如：微積分課程"></div><div class="form-row"><div class="form-field"><label for="itemDue">日期 *</label><input id="itemDue" name="date" type="date" required value="${esc(e.date||dayKey(selectedDate))}"></div><div class="form-field"><label for="itemCourse">課程</label><select id="itemCourse" name="courseId">${courseOptions}</select></div></div><div class="form-row"><div class="form-field"><label for="itemStart">開始時間</label><input id="itemStart" name="start" type="time" required value="${esc(e.start)}"></div><div class="form-field"><label for="itemEnd">結束時間</label><input id="itemEnd" name="end" type="time" required value="${esc(e.end)}"></div></div><div class="form-row"><div class="form-field"><label for="itemPlace">地點或備註</label><input id="itemPlace" name="place" maxlength="80" value="${esc(e.place||'')}"></div><div class="form-field"><label for="itemRepeat">重複規則</label><select id="itemRepeat" name="repeat"><option value="none">單次</option><option value="weekly">每週</option><option value="monthly">每月</option></select></div></div><div class="form-actions"><button class="outline-button" type="button" data-cancel>取消</button><button class="primary-button" type="submit">${edit?'儲存':'建立行程'}</button></div>`;
    $('#itemCourse').value=e.courseId||'';$('#itemRepeat').value=e.repeat||'none';
  }
  form.dataset.type=type;form.dataset.recordId=record?.id||'';$('#modalBackdrop').hidden=false;const focusTarget=$('#itemTitle')||$('#sessionMinutes');focusTarget?.focus();
}
function renderStepEditor(steps) { const box=$('#stepEditor');box.innerHTML='';steps.forEach(s=>addStepField(s.text,s.done)); }
function addStepField(text='',done=false) { const row=document.createElement('div');row.className='step-edit-row';row.innerHTML=`<input value="${esc(text)}" maxlength="140" placeholder="一個容易開始的小步驟"><button type="button" aria-label="移除小步驟">×</button>`;row.querySelector('button').onclick=()=>row.remove();$('#stepEditor').append(row); }
function suggestSteps(title) { if(/章|節|讀/.test(title))return [`找到「${title}」的範圍`,`讀一小段並標記重點`,`寫下 3 個記得的概念`]; if(/報告|作業|專題/.test(title))return ['整理需求與資料','完成一個初稿段落','檢查並列出下一步'];return []; }
function closeModal() { $('#modalBackdrop').hidden=true;$('#itemForm').reset(); }
function saveItem(event) {
  event.preventDefault();const form=event.currentTarget,data=new FormData(form),type=form.dataset.type,id=form.dataset.recordId;
  if(type==='session'){const minutes=Number(data.get('minutes'));if(!Number.isInteger(minutes)||minutes<1||minutes>600){toast('請輸入 1 到 600 分鐘。');return;}const old=state.sessions.find(x=>x.id===id),task=taskById(String(data.get('taskId')||''));const item={...(old||{}),id:old?.id||uid(),durationMinutes:minutes,date:String(data.get('date')||dayKey()),taskId:task?.id||'',courseId:task?.courseId||'',category:task?.category||'自主學習',note:String(data.get('note')||'手動補記'),startedAt:old?.startedAt||''};if(old)state.sessions[state.sessions.indexOf(old)]=item;else state.sessions.push(item);persist();renderAll();closeModal();toast(old?'時間紀錄已更新。':'時間紀錄已儲存。');return;}
  if(type==='task'){const title=String(data.get('title')||'').trim();if(!title)return;const steps=$$('.step-edit-row input',$('#stepEditor')).map(i=>i.value.trim()).filter(Boolean).map(text=>({text,done:false}));const old=state.tasks.find(t=>t.id===id);const item={...(old||{}),id:old?.id||uid(),seriesId:old?.seriesId||(data.get('repeat')!=='none'?uid():''),title,due:String(data.get('due')||''),time:String(data.get('time')||''),courseId:String(data.get('courseId')||''),category:String(data.get('category')||''),estimatedMinutes:Number(data.get('estimatedMinutes'))||0,repeat:String(data.get('repeat')||'none'),steps,done:old?.done||false,completedAt:old?.completedAt||''};if(old)state.tasks[state.tasks.indexOf(old)]=item;else state.tasks.push(item);
  }else{const title=String(data.get('title')||'').trim();if(!title)return;if(data.get('end')<=data.get('start')){toast('結束時間要晚於開始時間。');return;}const old=state.events.find(e=>e.id===id);const item={id:old?.id||uid(),title,date:String(data.get('date')),start:String(data.get('start')),end:String(data.get('end')),courseId:String(data.get('courseId')||''),place:String(data.get('place')||''),repeat:String(data.get('repeat')||'none'),color:old?.color||palette[state.events.length%palette.length]};if(old)state.events[state.events.indexOf(old)]=item;else state.events.push(item);selectedDate=fromKey(item.date);calendarCursor=new Date(selectedDate);}
  persist();renderAll();closeModal();toast(type==='task'?'任務已記下。':'行程已加入。');
}
function advanceRepeat(t) { if(!t.done||t.repeat==='none'||!t.due)return;const next=new Date(`${t.due}T12:00:00`);if(t.repeat==='weekly')next.setDate(next.getDate()+7);else next.setMonth(next.getMonth()+1);if(t.seriesId&&state.tasks.some(x=>x.seriesId===t.seriesId&&x.due===dayKey(next)))return;state.tasks.push({...t,id:uid(),seriesId:t.seriesId||uid(),due:dayKey(next),done:false,completedAt:'',steps:t.steps.map(s=>({text:s.text,done:false}))});}
function toggleTask(id) { const t=taskById(id);if(!t)return;t.done=!t.done;t.completedAt=t.done?new Date().toISOString():'';if(t.steps.length)t.steps.forEach(s=>s.done=t.done);advanceRepeat(t);persist();renderAll();toast(t.done?'完成一項任務，做得很好。':'已更新任務狀態。');}
function toggleStep(id,index,checked) { const t=taskById(id);if(!t||!t.steps[index])return;t.steps[index].done=checked;if(t.steps.length&&t.steps.every(s=>s.done)){t.done=true;t.completedAt=new Date().toISOString();advanceRepeat(t);}else if(!t.steps.every(s=>s.done)){t.done=false;t.completedAt='';}persist();renderAll();if(t.done)toast('小步驟完成，做得很好。');}
function deleteTask(id) { const i=state.tasks.findIndex(t=>t.id===id);if(i<0)return;state.deletedTasks.push(state.tasks.splice(i,1)[0]);persist();renderAll();toast('任務已移至垃圾桶，可於設定中還原或匯出資料。'); }
function deleteEvent(id) { const i=state.events.findIndex(e=>e.id===id);if(i<0)return;state.deletedEvents.push(state.events.splice(i,1)[0]);persist();renderAll();toast('行程已移至垃圾桶。'); }
function moveCalendar(delta) { if(currentView==='week')calendarCursor=shiftDay(calendarCursor,delta*7);else calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()+delta,1,12);renderCalendar(); }
function createSession({durationMinutes,taskId='',date=dayKey(),note='',startedAt=new Date().toISOString()}) { if(!durationMinutes)return;const t=taskById(taskId);state.sessions.push({id:uid(),date,startedAt,durationMinutes:Math.max(1,Math.round(durationMinutes)),taskId:taskId||'',courseId:t?.courseId||'',category:t?.category||'自主學習',note});persist();renderAll();toast(`已記錄 ${Math.round(durationMinutes)} 分鐘專注時間。`); }
let timerInterval=null;
function timerTick() { if(!timer.startedAt)return;const elapsed=(Date.now()-timer.startedAt)/1000;timer.remaining=Math.max(0,timer.remaining-elapsed);timer.startedAt=Date.now();renderFocus();if(timer.remaining<=0){clearInterval(timerInterval);timerInterval=null;const duration=timer.originalMinutes;const task=timer.taskId;timer={remaining:25*60,startedAt:null,originalMinutes:25,taskId:''};localStorage.removeItem('studyFlow:activeTimer');createSession({durationMinutes:duration,taskId:task});$('#focusStatus').textContent='這一段完成了，可以休息一下。';$('#focusPageStatus').textContent='這一段完成了，可以休息一下。';}else saveTimerLocal(); }
function saveTimerLocal() { localStorage.setItem('studyFlow:activeTimer',JSON.stringify(timer)); }
function toggleTimer() { if(timer.startedAt){timer.remaining=Math.max(0,timer.remaining-(Date.now()-timer.startedAt)/1000);timer.startedAt=null;clearInterval(timerInterval);timerInterval=null;saveTimerLocal();$('#focusStatus').textContent='已暫停，準備好時再繼續。';$('#focusPageStatus').textContent='已暫停。';renderFocus();return;}if(timer.remaining<=0)timer.remaining=timer.originalMinutes*60;timer.taskId=$('#focusTaskSelect').value||$('#focusTaskSelectPage').value||timer.taskId;timer.startedAt=Date.now();timerInterval=setInterval(timerTick,1000);saveTimerLocal();$('#focusStatus').textContent='現在只做眼前的一小步。';$('#focusPageStatus').textContent='專注中，完成後會保存這段紀錄。';renderFocus();}
function resetTimer() { if(timer.startedAt){clearInterval(timerInterval);timerInterval=null;}timer={remaining:25*60,startedAt:null,originalMinutes:25,taskId:''};localStorage.removeItem('studyFlow:activeTimer');renderFocus(); }
function setTimerPreset(minutes) { if(timer.startedAt)return;timer={remaining:minutes*60,startedAt:null,originalMinutes:minutes,taskId:$('#focusTaskSelect').value||$('#focusTaskSelectPage').value||''};renderFocus(); }
function manualLog() { openModal('session'); }
function importOldSnapshot(scope) { const suffix=scope==='unscoped'?'':`:${scope}`;const read=(base)=>{try{return JSON.parse(localStorage.getItem(base+suffix)||'[]')}catch{return[]}};const old={events:read('dailyPlannerEventsV2'),deletedEvents:read('dailyPlannerDeletedEventsV1'),tasks:read('dailyPlannerTasksV2'),deletedTasks:read('dailyPlannerDeletedTasksV1')};const count=old.events.length+old.deletedEvents.length+old.tasks.length+old.deletedTasks.length;if(!count){toast('找不到可匯入的舊版資料。');return;}if(!confirm(`找到 ${old.events.length+old.deletedEvents.length} 筆行程、${old.tasks.length+old.deletedTasks.length} 筆任務。要複製到新版嗎？舊資料不會刪除。`))return;const converted=normalize({events:[...state.events,...old.events],deletedEvents:[...state.deletedEvents,...old.deletedEvents],tasks:[...state.tasks,...old.tasks],deletedTasks:[...state.deletedTasks,...old.deletedTasks],sessions:state.sessions,courses:state.courses,settings:state.settings});state=converted;persist();renderAll();toast('舊版資料已複製。');$('#legacyImportList').innerHTML='';}
function scanLegacy() { const groups=new Map();for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key)continue;const m=key.match(/^(dailyPlanner(?:Deleted)?(?:Events|Tasks)V[12]?)(?::(.*))?$/);if(!m)continue;const scope=m[2]||'unscoped';if(!groups.has(scope))groups.set(scope,{events:[],deletedEvents:[],tasks:[],deletedTasks:[]});let g=groups.get(scope);try{const values=JSON.parse(localStorage.getItem(key)||'[]');if(key.startsWith('dailyPlannerEvents'))g.events=values;if(key.startsWith('dailyPlannerDeletedEvents'))g.deletedEvents=values;if(key.startsWith('dailyPlannerTasks'))g.tasks=values;if(key.startsWith('dailyPlannerDeletedTasks'))g.deletedTasks=values;}catch{}}
  const box=$('#legacyImportList');if(!groups.size){box.innerHTML='<div class="empty-state">沒有找到此瀏覽器中的舊版資料。若舊版使用不同網域，瀏覽器不會共用本機資料。</div>';return;}box.innerHTML='';let i=0;for(const [scope,g] of groups){const n=g.events.length+g.deletedEvents.length+g.tasks.length+g.deletedTasks.length;if(!n)continue;const row=document.createElement('div');row.className='legacy-source';row.innerHTML=`<span>舊版資料組 ${++i}<small>${g.events.length+g.deletedEvents.length} 筆行程 · ${g.tasks.length+g.deletedTasks.length} 筆任務</small></span><button class="outline-button">複製資料</button>`;row.querySelector('button').onclick=()=>importOldSnapshot(scope);box.append(row);}if(!box.children.length)box.innerHTML='<div class="empty-state">找到的舊版資料是空的。</div>';
}
function initEvents() {
  document.addEventListener('click',e=>{const page=e.target.closest('[data-page]');if(page)showPage(page.dataset.page);});
  $('#quickTask').onclick=$('#homeAddTask').onclick=$('#addTaskInline').onclick=$('#tasksAddButton').onclick=$('#calendarAddTask').onclick=()=>openModal('task');
  $('#quickFocus').onclick=()=>{showPage('focus');if(!timer.startedAt)toggleTimer();};$('#addEventButton').onclick=$('#addEventInline').onclick=()=>openModal('event');
  $('#modalClose').onclick=closeModal;$('#modalBackdrop').addEventListener('click',e=>{if(e.target.id==='modalBackdrop')closeModal()});$('#itemForm').addEventListener('submit',saveItem);$('#itemForm').addEventListener('click',e=>{if(e.target.matches('[data-cancel]'))closeModal();});
  $('#calendarPrev').onclick=()=>moveCalendar(-1);$('#calendarNext').onclick=()=>moveCalendar(1);$('#calendarToday').onclick=()=>{calendarCursor=new Date();selectedDate=new Date();renderCalendar();};
  $$('.calendar-switch button').forEach(b=>b.onclick=()=>{currentView=b.dataset.view;state.settings.calendarView=currentView;$$('.calendar-switch button').forEach(x=>x.classList.toggle('selected',x===b));persist();renderCalendar();});
  $('#calendarGrid').addEventListener('click',e=>{const b=e.target.closest('[data-select-date]');if(!b)return;selectedDate=fromKey(b.dataset.selectDate);renderCalendar();});
  $('#timerStart').onclick=$('#timerStartPage').onclick=toggleTimer;$('#timerReset').onclick=$('#timerResetPage').onclick=resetTimer;
  $$('.timer-presets button').forEach(b=>b.onclick=()=>{$$('.timer-presets button').forEach(x=>x.classList.toggle('selected',x.dataset.minutes===b.dataset.minutes));setTimerPreset(Number(b.dataset.minutes));});
  $('#focusTaskSelect').onchange=$('#focusTaskSelectPage').onchange=e=>{timer.taskId=e.target.value;$('#focusTaskSelect').value=timer.taskId;$('#focusTaskSelectPage').value=timer.taskId;saveTimerLocal();};
  $('#manualLogButton').onclick=manualLog;
  $('#analysisRange').onchange=renderAnalytics;$('#taskCourseFilter').onchange=renderTaskList;$('#taskStatusFilter').onchange=renderTaskList;$('#taskSearch').oninput=renderTaskList;
  $('#courseForm').onsubmit=e=>{e.preventDefault();const name=$('#courseName').value.trim();if(!name)return;if(state.courses.some(c=>c.name.toLowerCase()===name.toLowerCase())){toast('這個課程已經新增過了。');return;}state.courses.push({id:uid(),name,color:palette[state.courses.length%palette.length]});$('#courseName').value='';persist();renderAll();};
  $('#editDashboard').onclick=()=>{beginDashboardEdit();renderDashboard();renderSettings();};
  $('#saveDashboardEdit').onclick=saveDashboardEdit;$('#cancelDashboardEdit').onclick=cancelDashboardEdit;
  $('#widgetSettings').addEventListener('input',e=>{const width=e.target.dataset.widgetWidth,height=e.target.dataset.widgetHeight,key=width||height;if(!key)return;beginDashboardEdit();const s={...activeDashboardLayout().widgetSizes[key]};if(width)s.w=Number(e.target.value);if(height)s.h=Number(e.target.value);updateWidgetSize(key,s);const output=e.target.parentElement.querySelector('output');if(output)output.textContent=width?`${s.w}/12`:`${s.h}px`;syncDashboardEditControls();});
  $('#widgetSettings').addEventListener('change',e=>{const key=e.target.dataset.widgetVisible;if(key){beginDashboardEdit();const layout=activeDashboardLayout();layout.hiddenWidgets=e.target.checked?layout.hiddenWidgets.filter(x=>x!==key):[...layout.hiddenWidgets,key];renderAll();return;}if(e.target.matches('[data-widget-width],[data-widget-height]')){renderDashboard();renderSettings();}});
  $('#widgetSettings').addEventListener('click',e=>{const b=e.target.closest('[data-widget-move]');if(!b)return;beginDashboardEdit();const layout=activeDashboardLayout(),i=layout.dashboardOrder.indexOf(b.dataset.widgetKey),j=b.dataset.widgetMove==='up'?i-1:i+1;if(j<0||j>=layout.dashboardOrder.length)return;[layout.dashboardOrder[i],layout.dashboardOrder[j]]=[layout.dashboardOrder[j],layout.dashboardOrder[i]];renderAll();});
  const dashboard=$('#dashboardGrid');
  dashboard.addEventListener('pointerdown',e=>{
    if(!dashboardEditing)return;
    const drag=e.target.closest('[data-widget-drag]'),resize=e.target.closest('[data-widget-resize]');if((!drag&&!resize)||e.button!==0)return;
    const key=(drag||resize).dataset.widgetDrag||(drag||resize).dataset.widgetResize,widget=$(`.widget[data-widget="${key}"]`);if(!widget)return;
    e.preventDefault();
    if(drag){widgetPointerAction={type:'move',widget,pointerId:e.pointerId,moved:false};widget.classList.add('widget-dragging');}
    else {const size=activeDashboardLayout().widgetSizes[key],rect=dashboard.getBoundingClientRect(),gap=parseFloat(getComputedStyle(dashboard).columnGap)||12,column=(rect.width-gap*11)/12;widgetPointerAction={type:'resize',widget,key,pointerId:e.pointerId,x:e.clientX,y:e.clientY,startW:size.w,startH:size.h,column};widget.classList.add('widget-resizing');}
  });
  document.addEventListener('pointermove',e=>{
    const action=widgetPointerAction;if(!action||action.pointerId!==e.pointerId)return;
    if(action.type==='resize'){
      updateWidgetSize(action.key,{w:action.startW+Math.round((e.clientX-action.x)/(action.column+12)),h:action.startH+Math.round((e.clientY-action.y)/20)*20});
      return;
    }
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.widget');if(!target||target===action.widget||target.parentElement!==$('#dashboardGrid'))return;
    const r=target.getBoundingClientRect(),horizontal=Math.abs(e.clientX-(r.left+r.width/2))>Math.abs(e.clientY-(r.top+r.height/2));
    const before=horizontal?e.clientX<r.left+r.width/2:e.clientY<r.top+r.height/2;
    if(before)target.before(action.widget);else target.after(action.widget);action.moved=true;
  });
  const finishWidgetPointer=e=>{
    const action=widgetPointerAction;if(!action||action.pointerId!==e.pointerId)return;widgetPointerAction=null;action.widget.classList.remove('widget-dragging','widget-resizing');
    if(action.type==='move'&&action.moved)dashboardDraft.dashboardOrder=[...$('#dashboardGrid').querySelectorAll('.widget')].map(x=>x.dataset.widget);
    if(action.type==='move'&&!action.moved)return;
    renderDashboard();renderSettings();
  };
  document.addEventListener('pointerup',finishWidgetPointer);document.addEventListener('pointercancel',finishWidgetPointer);
  $('#resetDashboard').onclick=()=>{beginDashboardEdit();dashboardDraft.dashboardOrder=[...widgetKeys];dashboardDraft.hiddenWidgets=[];dashboardDraft.widgetSizes=defaultWidgetSizes();renderAll();};
  $('#legacyImportButton').onclick=scanLegacy;$('#legacyCloudImportButton').onclick=async()=>{if(!confirm('將以 Google 登入讀取舊 Firebase 專案中的個人資料，只讀取、不刪除舊資料。請使用舊版相同帳戶。要繼續嗎？'))return;try{const data=await window.legacyCloudMigration?.read();if(!data){toast('舊版雲端沒有可匯入的資料。');return;}const count=(data.events||[]).length+(data.deletedEvents||[]).length+(data.tasks||[]).length+(data.deletedTasks||[]).length;if(!count){toast('舊版雲端資料是空的。');return;}if(!confirm(`將從舊 Firebase 專案複製 ${count} 筆行程與任務到目前新版帳戶；舊資料不會變更。`))return;window.studyFlow.mergeSnapshot(data);toast('舊版雲端資料已複製至新版。');}catch(error){console.warn('Legacy cloud import failed',error);toast(error.message||'無法讀取舊版雲端資料。');}};
  $('#exportData').onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`studyflow-backup-${dayKey()}.json`;a.click();URL.revokeObjectURL(a.href);};
  $('#clearData').onclick=()=>{if(!confirm('確定清除目前新版帳戶的所有行程、任務與專注紀錄？此操作無法復原。'))return;state=defaultState();persist();renderAll();};
  document.addEventListener('click',e=>{const trashToggle=e.target.closest('[data-trash-toggle]');if(trashToggle){const panel=document.getElementById(trashToggle.getAttribute('aria-controls'));if(panel){panel.hidden=!panel.hidden;trashToggle.setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)panel.scrollIntoView({behavior:'smooth',block:'nearest'});}return;}const t=e.target.closest('[data-toggle-task]');if(t)toggleTask(t.dataset.toggleTask);const del=e.target.closest('[data-delete-task]');if(del)deleteTask(del.dataset.deleteTask);const edit=e.target.closest('[data-edit-task]');if(edit){const task=taskById(edit.dataset.editTask);if(task)openModal('task',task);}const eventDel=e.target.closest('[data-delete-event]');if(eventDel)deleteEvent(eventDel.dataset.deleteEvent);const eventEdit=e.target.closest('[data-edit-event]');if(eventEdit){const event=state.events.find(x=>x.id===eventEdit.dataset.editEvent);if(event)openModal('event',event);}const editSession=e.target.closest('[data-edit-session]');if(editSession){const item=state.sessions.find(x=>x.id===editSession.dataset.editSession);if(item)openModal('session',item);}const deleteSession=e.target.closest('[data-delete-session]');if(deleteSession&&confirm('刪除這筆專注紀錄？')){state.sessions=state.sessions.filter(x=>x.id!==deleteSession.dataset.deleteSession);persist();renderAll();}const restoreTask=e.target.closest('[data-restore-task]');if(restoreTask){const i=state.deletedTasks.findIndex(x=>x.id===restoreTask.dataset.restoreTask);if(i>=0)state.tasks.push(state.deletedTasks.splice(i,1)[0]);persist();renderAll();}const restoreEvent=e.target.closest('[data-restore-event]');if(restoreEvent){const i=state.deletedEvents.findIndex(x=>x.id===restoreEvent.dataset.restoreEvent);if(i>=0)state.events.push(state.deletedEvents.splice(i,1)[0]);persist();renderAll();}const courseDel=e.target.closest('[data-delete-course]');if(courseDel){const name=courseName(courseDel.dataset.deleteCourse);if(confirm(`移除課程「${name}」？既有任務和紀錄不會刪除。`)){state.courses=state.courses.filter(c=>c.id!==courseDel.dataset.deleteCourse);persist();renderAll();}}});
  document.addEventListener('change',e=>{const box=e.target.closest('[data-step]');if(box)toggleStep(box.dataset.task,Number(box.dataset.step),box.checked);});
  $('#selectedDayItems').addEventListener('click',e=>{const row=e.target.closest('.agenda-item');if(!row)return;});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modalBackdrop').hidden)closeModal();});
  $$('.calendar-switch button').forEach(b=>b.classList.toggle('selected',b.dataset.view===currentView));
}
const saved=loadLocal(null); if(saved)state=saved;
try{const active=JSON.parse(localStorage.getItem('studyFlow:activeTimer')||'null');if(active&&active.remaining>0){timer={...timer,...active};if(timer.startedAt){const elapsed=(Date.now()-timer.startedAt)/1000;timer.remaining=Math.max(0,timer.remaining-elapsed);if(timer.remaining>0)timer.startedAt=Date.now();else{timer.startedAt=null;timer.remaining=0;}}}}catch{}
window.studyFlow={getSnapshot:()=>JSON.parse(JSON.stringify(state)),getGuestSnapshot:()=>loadLocal(null),applySnapshot:data=>replaceState(data),setSetting:(key,value)=>{state.settings[key]=value;persist();renderAll();},mergeSnapshot:data=>{const incoming=normalize(data);state=normalize({events:[...state.events,...incoming.events],deletedEvents:[...state.deletedEvents,...incoming.deletedEvents],tasks:[...state.tasks,...incoming.tasks],deletedTasks:[...state.deletedTasks,...incoming.deletedTasks],sessions:state.sessions,courses:state.courses,settings:state.settings});persist();renderAll();},switchUser:who=>{if((who||null)!==(currentUser||null)){timer={remaining:25*60,startedAt:null,originalMinutes:25,taskId:''};clearInterval(timerInterval);timerInterval=null;localStorage.removeItem('studyFlow:activeTimer');}currentUser=who||null;const incoming=loadLocal(currentUser);state=incoming||defaultState();renderAll();},setSyncStatus:(text)=>{$('#syncStatus').textContent=text||'';},clearData:()=>{state=defaultState();persist();renderAll();}};
window.dailyPlanner={getSnapshot:()=>({events:state.events,tasks:state.tasks,deletedEvents:state.deletedEvents,deletedTasks:state.deletedTasks}),switchUser:who=>window.studyFlow.switchUser(who),applySnapshot:data=>window.studyFlow.applySnapshot(data),markGuestMigrated:()=>{}};
initEvents(); renderAll();
if(timer.startedAt)timerInterval=setInterval(timerTick,1000);if(timer.remaining<=0){const completedMinutes=timer.originalMinutes||25,completedTask=timer.taskId,task=state.tasks.find(x=>x.id===completedTask);timer={remaining:25*60,startedAt:null,originalMinutes:25,taskId:''};state.sessions.push({id:uid(),date:dayKey(),startedAt:'',durationMinutes:completedMinutes,taskId:completedTask,courseId:task?.courseId||'',category:task?.category||'自主學習',note:'計時結束後補存'});persist();}
