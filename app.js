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
const widgetKeys=['focus','stats','tasks','agenda','analysis','reflection','timeTimeline','music','clock','clockAnalog','photo'];
const companionPetIds=['xiaoshi','feibi'];
const defaultDashboardOrder=['focus','tasks','stats','agenda','timeTimeline','analysis','reflection','music'];
const legacyDefaultDashboardOrder=['focus','stats','tasks','agenda','timeTimeline','analysis','reflection','music'];
const defaultWidgetSizes=()=>({focus:{w:8,h:300},stats:{w:4,h:210},tasks:{w:8,h:520},agenda:{w:6,h:320},analysis:{w:6,h:240},reflection:{w:6,h:210},timeTimeline:{w:6,h:520},music:{w:12,h:400},clock:{w:4,h:180},clockAnalog:{w:4,h:300},photo:{w:6,h:320}});
const legacyDefaultWidgetSizes=()=>({...defaultWidgetSizes(),tasks:{w:6,h:320}});
const defaultTimeActivities=()=>[
  {id:'study',name:'讀書',color:'#70a98f'},
  {id:'phone',name:'滑手機',color:'#8b91c5'},
  {id:'gaming',name:'打電動',color:'#d98b7e'},
  {id:'meal',name:'吃飯',color:'#d8a95f'},
  {id:'shower',name:'洗澡',color:'#6ea8c1'}
];
const widgetStylePresets={
  minimalWarm:{name:'簡約暖沙',backgroundColor:'#faf7f1',borderColor:'#e9e0d2',textColor:'#4b504d'},
  minimalSage:{name:'簡約鼠尾草',backgroundColor:'#f2f7f3',borderColor:'#dce9df',textColor:'#3d594b'},
  minimalMist:{name:'簡約霧灰',backgroundColor:'#f4f6f8',borderColor:'#dfe5ea',textColor:'#465564'},
  tech:{name:'科技藍光',backgroundColor:'#0b1728',borderColor:'#27617c',textColor:'#dff7ff'}
};
const widgetPresetStyle=(theme,key='')=>({...((widgetStylePresets[theme])||widgetStylePresets.minimalSage),...(key==='photo'&&theme!=='tech'?{textColor:'#ffffff'}:{})});
const defaultWidgetStyle=(key='')=>({theme:'minimalSage',...widgetPresetStyle('minimalSage',key),backgroundOpacity:35,backgroundPhoto:false});
const taskCategories=['讀書','作業','複習','家務','個人','其他'];
const defaultTaskTemplates=()=>[
  {id:'routine-laundry',title:'洗衣服',category:'家務',repeat:'weekly',estimatedMinutes:0},
  {id:'routine-cleaning',title:'打掃',category:'家務',repeat:'weekly',estimatedMinutes:0},
  {id:'routine-daily-review',title:'每日複習',category:'複習',repeat:'daily',estimatedMinutes:0},
  {id:'routine-review-once',title:'複習（單次）',category:'複習',repeat:'none',estimatedMinutes:0}
];
const defaultStudyTaskTemplates=()=>[
  {id:'study-slides',title:'讀過簡報',estimatedMinutes:30},
  {id:'study-notes',title:'整理單元筆記',estimatedMinutes:40},
  {id:'study-exercises',title:'寫習題',estimatedMinutes:35},
  {id:'study-past-papers',title:'寫考古題',estimatedMinutes:45},
  {id:'study-gpt-quiz',title:'請 GPT 出題並作答',estimatedMinutes:30},
  {id:'study-keypoints',title:'請 GPT 整理考點',estimatedMinutes:25}
];
function packWidgetPositions(order,sizes) {
  const positions={};let x=0,y=0,rowHeight=0;
  for(const key of order){const w=sizes[key]?.w||6,h=sizes[key]?.h||200;if(x+w>12){x=0;y=Math.ceil((y+rowHeight+16)/20)*20;rowHeight=0;}positions[key]={x,y};x+=w;rowHeight=Math.max(rowHeight,h);}
  return positions;
}
const defaultState = () => ({schemaVersion:11, events:[],deletedEvents:[],tasks:[],deletedTasks:[],sessions:[],timeEntries:[],screenTimeRecords:[],screenTimeReflections:[],studyPlans:[],studyBlocks:[],ledgerEntries:[],courses:[],settings:{dashboardOrder:[...defaultDashboardOrder],hiddenWidgets:[],lockedWidgets:[],widgetStyles:Object.fromEntries(widgetKeys.map(key=>[key,defaultWidgetStyle(key)])),widgetSizes:defaultWidgetSizes(),widgetPositions:packWidgetPositions([...defaultDashboardOrder,'clock','clockAnalog','photo'],defaultWidgetSizes()),widgetContentScale:{clock:100,focus:100,tasks:110},taskWidgetFontSize:14,widgetElementBoxes:{},dashboardSpacers:[],taskTemplates:defaultTaskTemplates(),studyTaskTemplates:defaultStudyTaskTemplates(),timeActivities:defaultTimeActivities(),ledgerPresets:defaultLedgerPresetSeeds(),ledgerPresetSeedsInstalled:true,calendarView:'week',timerAlarmMode:'single',companionPet:'xiaoshi',companionPosition:null,companionVisible:true,companionMotion:true,onboardingCompleted:false}});
let state = defaultState();
let currentUser = null;
let renderedCompanionPet='';
let renderedCompanionPosition;
let renderedCompanionVisible;
let renderedCompanionMotion;
let selectedDate = new Date(); selectedDate.setHours(12,0,0,0);
let timelineDate = dayKey();
let calendarCursor = new Date(selectedDate);
let timer = {mode:'countdown',remaining:25*60,countUpSeconds:0,startedAt:null,originalMinutes:25,taskId:'',studyBlockId:'',segmentStartedAt:null,segmentElapsedSeconds:0,lastTickAt:null};
let toastTimer;
let currentView = 'week';
let widgetPointerAction = null;
let timePointerAction = null;
let suppressTimeActivityClickUntil = 0;
let dashboardEditing = false;
let textBoxEditing = false;
let activeTextBox = null;
let textBoxPointerAction = null;
let dashboardDraft = null;
let photoObjectUrl=null,photoLoadVersion=0;
let mediaDatabasePromise=null;
let widgetBackgroundUrls=new Map(),widgetBackgroundDraftUrls=new Map(),widgetBackgroundDraftBlobs=new Map(),widgetBackgroundPending=new Map(),widgetBackgroundVersion=new Map(),widgetBackgroundOwner='';
let appInitialized=false,authStateReady=Boolean(window.studyFlowAuthReadyState),tutorialIndex=0,tutorialReturnFocus=null,tutorialStartedDashboardEdit=false,selectedAppearanceWidgetKey='tasks';
let modalInitialSnapshot='';
let screenTimePreviewUrl='';
let plannerSelectedCourseIds=null,plannerSelectedTaskIds=new Set();
const tutorialSteps=[
  {eyebrow:'先從讀書開始',title:'把課業變成看得見的下一步',body:'每按一次「下一步」，畫面都會切換到對應功能，並標出要看的區域。先從首頁的今日任務開始認識 StudyFlow。',tip:'左下角可隨時略過；也能用「上一步」回看。',page:'home',targets:['#dashboardGrid .tasks-widget','#page-home .page-heading']},
  {eyebrow:'第一步｜讀書任務',title:'先建立科目，再拆出讀書步驟',body:'現在在「讀書任務」頁。先在上方新增科目，再到下方選科目、章節和常用小任務，建立後每個步驟都能分開追蹤。',tip:'報告或考試的長期準備也能在頁面下方建立。',page:'studyplans',targets:['#page-studyplans .study-subjects-card','#page-studyplans .study-builder-card']},
  {eyebrow:'第二步｜今日總覽',title:'在首頁查看今天要完成的任務',body:'這張卡片把一般待辦和讀書任務分開顯示。點任務前的勾選可完成它，也可以展開清單或按「管理讀書任務」。',tip:'讀書任務區預設較大，方便快速找到今天要讀的內容。',page:'home',targets:['#dashboardGrid .tasks-widget','#page-home .page-heading']},
  {eyebrow:'第三步｜安排時間',title:'把讀書任務排進今天的空檔',body:'在「今日讀書安排」勾選要做的任務，調整每段讀書和休息時間，再按「排入今日空檔」。系統會避開行事曆已有的行程。',tip:'到點提醒需要允許瀏覽器通知，並保持網頁開啟。',page:'studyplans',targets:['#page-studyplans .study-scheduler-card']},
  {eyebrow:'第四步｜開始專注',title:'選擇任務，開始一段專注時間',body:'在這裡選擇要專注的任務，設定倒數或正向計時，再按「開始專注」。完成後會留下紀錄，也會累積到連結的讀書任務。',tip:'忘了開計時器時，可以按頁面上方的「手動補記」。',page:'focus',targets:['#page-focus .focus-large']},
  {eyebrow:'第五步｜回顧進度',title:'看看時間花在哪裡，調整讀書節奏',body:'學習分析會整理選定期間的投入時間、完成任務和專注次數，並顯示每日趨勢與類別分布。',tip:'可以在右上角切換最近 7 天或 30 天。',page:'analysis',targets:['#page-analysis .analysis-grid','#page-analysis .metric-grid']},
  {eyebrow:'最後一步｜個人化首頁',title:'在調整版面裡修改卡片外觀',body:'已開啟首頁版面編輯。點選這個卡片選單，挑一張首頁卡片，下方就能調整樣式、顏色和背景照片。',tip:'教學完成後會留在編輯器；設定完成記得按上方「儲存版面」。',page:'home',dashboardEditor:true,targets:['#editorAppearanceWidgetSelect','#dashboardAppearancePanel']}
];
const storageKey = who => `studyFlow:v2:${who || 'guest'}`;

function normalize(input) {
  const s = input && typeof input === 'object' ? input : {};
  const sourceSchemaVersion=Number(s.schemaVersion)||0,oldSettings=s.settings&&typeof s.settings==='object'?s.settings:{};
  const migrateTimeTimeline=Number(s.schemaVersion||0)<3;
  const oldDashboardSizes=legacyDefaultWidgetSizes(),oldDashboardPositions=packWidgetPositions([...legacyDefaultDashboardOrder,'clock','clockAnalog','photo'],oldDashboardSizes);
  const defaultOrderBeforeUpdate=!Array.isArray(oldSettings.dashboardOrder)||JSON.stringify(oldSettings.dashboardOrder)===JSON.stringify(legacyDefaultDashboardOrder);
  const defaultSizesBeforeUpdate=!oldSettings.widgetSizes||widgetKeys.every(key=>{const saved=oldSettings.widgetSizes[key],defaults=oldDashboardSizes[key];return !saved||(Number(saved.w)===defaults.w&&Number(saved.h)===defaults.h);});
  const defaultPositionsBeforeUpdate=!oldSettings.widgetPositions||widgetKeys.every(key=>{const saved=oldSettings.widgetPositions[key],defaults=oldDashboardPositions[key];return !saved||(Number(saved.x)===defaults.x&&Number(saved.y)===defaults.y);});
  const noDashboardVisibilityChanges=!(oldSettings.hiddenWidgets||[]).length&&!(oldSettings.lockedWidgets||[]).length;
  const noCustomDashboardItems=!(oldSettings.dashboardSpacers||[]).length&&!Object.keys(oldSettings.widgetElementBoxes?.tasks||{}).length;
  const migrateReadingDashboard=sourceSchemaVersion<9&&defaultOrderBeforeUpdate&&defaultSizesBeforeUpdate&&defaultPositionsBeforeUpdate&&noDashboardVisibilityChanges&&noCustomDashboardItems;
  const result = defaultState();
  for (const key of ['events','deletedEvents','tasks','deletedTasks','sessions','timeEntries','screenTimeRecords','screenTimeReflections','studyPlans','studyBlocks','ledgerEntries','courses']) result[key] = Array.isArray(s[key]) ? s[key] : [];
  const cleanEvent=e=>({id:e.id||uid(),title:String(e.title||'未命名行程'),date:e.date||dayKey(),start:e.start||'09:00',end:e.end||'10:00',repeat:({none:'none',weekly:'weekly',monthly:'monthly','單次':'none','每週':'weekly','每月':'monthly'})[e.repeat]||'none',courseId:e.courseId||'',place:e.place||'',color:e.color||palette[0]});result.events=result.events.map(cleanEvent);
  const taskList = list => list.map(t => ({id:t.id||uid(),seriesId:t.seriesId||'',studyPlanId:String(t.studyPlanId||''),taskType:t.taskType==='study'||t.studyPlanId||['讀書','複習','考試準備'].includes(t.category)?'study':'todo',studyGroupId:String(t.studyGroupId||''),chapter:String(t.chapter||''),title:String(t.title||'未命名任務'),due:t.due||'',time:t.time||'',allDay:!!t.allDay,done:!!t.done,completedAt:t.completedAt||'',courseId:t.courseId||'',category:t.category||'',estimatedMinutes:Number(t.estimatedMinutes)||0,repeat:['none','daily','weekly','monthly'].includes(t.repeat)?t.repeat:'none',steps:Array.isArray(t.steps)?t.steps.map(x=>typeof x==='string'?{text:x,done:false}:{text:String(x.text||''),done:!!x.done}):[]}));
  result.tasks=taskList(result.tasks); result.deletedTasks=taskList(result.deletedTasks);
  result.deletedEvents=result.deletedEvents.map(cleanEvent);
  result.sessions=result.sessions.map(x=>({id:x.id||uid(),date:x.date||dayKey(),startedAt:x.startedAt||'',durationMinutes:Math.max(1,Math.round(Number(x.durationMinutes)||1)),taskId:x.taskId||'',courseId:x.courseId||'',category:x.category||'自主學習',note:String(x.note||'')}));
  result.timeEntries=result.timeEntries.map(x=>({id:String(x.id||uid()),date:/^\d{4}-\d{2}-\d{2}$/.test(x.date||'')?x.date:dayKey(),activityId:String(x.activityId||''),title:String(x.title||'活動').slice(0,100),startMinute:Math.max(0,Math.min(1439,Math.round(Number(x.startMinute)||0))),durationMinutes:Math.max(1,Math.min(1440,Math.round(Number(x.durationMinutes)||30))),color:/^#[0-9a-f]{6}$/i.test(x.color||'')?x.color:'#70a98f',source:String(x.source||'')}));
  result.screenTimeRecords=result.screenTimeRecords.map(record=>({id:String(record.id||uid()),date:/^\d{4}-\d{2}-\d{2}$/.test(record.date||'')?record.date:dayKey(),apps:(Array.isArray(record.apps)?record.apps:[]).map(app=>({name:String(app.name||'').trim().slice(0,80),durationMinutes:Math.max(0,Math.min(1440,Math.round(Number(app.durationMinutes)||0)))})).filter(app=>app.name&&app.durationMinutes>0).slice(0,100),hourlyUsage:(Array.isArray(record.hourlyUsage)?record.hourlyUsage:[]).map(item=>({hour:Math.max(0,Math.min(23,Math.round(Number(item.hour)||0))),durationMinutes:Math.max(0,Math.min(180,Math.round(Number(item.durationMinutes)||0)))})).filter(item=>item.durationMinutes>0),createdAt:String(record.createdAt||new Date().toISOString())})).filter(record=>record.apps.length||record.hourlyUsage.length);
  result.screenTimeReflections=result.screenTimeReflections.map(item=>({weekStart:/^\d{4}-\d{2}-\d{2}$/.test(item.weekStart||'')?item.weekStart:dayKey(mondayOf(new Date())),observations:Array.isArray(item.observations)?[...new Set(item.observations.map(String))].slice(0,10):[],actions:Array.isArray(item.actions)?[...new Set(item.actions.map(String))].slice(0,10):[],note:String(item.note||'').slice(0,1200),updatedAt:String(item.updatedAt||new Date().toISOString())})).filter(item=>item.observations.length||item.actions.length||item.note.trim());
  result.studyPlans=result.studyPlans.map(plan=>({id:String(plan.id||uid()),title:String(plan.title||'未命名課業計畫').slice(0,100),kind:plan.kind==='exam'?'exam':'report',courseId:String(plan.courseId||''),dueDate:/^\d{4}-\d{2}-\d{2}$/.test(plan.dueDate||'')?plan.dueDate:dayKey(),createdAt:String(plan.createdAt||new Date().toISOString()),taskIds:Array.isArray(plan.taskIds)?plan.taskIds.map(String):[]}));
  result.studyBlocks=result.studyBlocks.map(block=>({id:String(block.id||uid()),date:/^\d{4}-\d{2}-\d{2}$/.test(block.date||'')?block.date:dayKey(),start:String(block.start||'09:00'),end:String(block.end||'09:25'),taskId:String(block.taskId||''),title:String(block.title||'讀書時段').slice(0,100),status:['planned','in-progress','done','skipped'].includes(block.status)?block.status:'planned',breakMinutes:Math.max(0,Math.min(60,Number(block.breakMinutes)||0)),remindedAt:String(block.remindedAt||'')}));
  result.ledgerEntries=result.ledgerEntries.map(item=>({id:String(item.id||uid()),date:/^\d{4}-\d{2}-\d{2}$/.test(item.date||'')?item.date:dayKey(),type:item.type==='income'?'income':'expense',amount:Math.max(0,Math.round((Number(item.amount)||0)*100)/100),category:String(item.category||'其他').slice(0,30),note:String(item.note||'').slice(0,120)})).filter(item=>item.amount>0);
  result.courses=result.courses.filter(c=>c&&typeof c.name==='string').map((c,i)=>({id:c.id||uid(),name:c.name.slice(0,40),color:c.color||palette[i%palette.length]}));
  result.settings={...result.settings,...oldSettings};
  result.settings.onboardingCompleted=oldSettings.onboardingCompleted===true;
  result.settings.companionPet=companionPetIds.includes(result.settings.companionPet)?result.settings.companionPet:'xiaoshi';
  const companionPosition=result.settings.companionPosition;
  result.settings.companionPosition=typeof companionPosition==='number'&&Number.isFinite(companionPosition)?Math.max(0,Math.min(1,companionPosition)):null;
  result.settings.companionVisible=result.settings.companionVisible!==false;
  result.settings.companionMotion=result.settings.companionMotion!==false;
  const contentScaleDefaults={clock:100,focus:100,tasks:110},savedContentScale=result.settings.widgetContentScale&&typeof result.settings.widgetContentScale==='object'?result.settings.widgetContentScale:{};
  result.settings.widgetContentScale=Object.fromEntries(Object.entries(contentScaleDefaults).map(([key,fallback])=>{const value=Number(savedContentScale[key]);return[key,Math.max(75,Math.min(150,Math.round((Number.isFinite(value)&&value>0?value:fallback)/5)*5))]}));
  if(migrateReadingDashboard&&Number(savedContentScale.tasks)===100)result.settings.widgetContentScale.tasks=110;
  const savedTaskWidgetFontSize=Number(result.settings.taskWidgetFontSize);
  result.settings.taskWidgetFontSize=Math.max(10,Math.min(24,Math.round(savedTaskWidgetFontSize||14)));
  if(migrateReadingDashboard&&savedTaskWidgetFontSize===13)result.settings.taskWidgetFontSize=14;
  const savedElementBoxes=result.settings.widgetElementBoxes&&typeof result.settings.widgetElementBoxes==='object'?result.settings.widgetElementBoxes:{};
  result.settings.widgetElementBoxes=Object.fromEntries(widgetKeys.map(key=>{const boxes=savedElementBoxes[key]&&typeof savedElementBoxes[key]==='object'?savedElementBoxes[key]:{};return[key,Object.fromEntries(Object.entries(boxes).slice(0,400).map(([id,box])=>[String(id).slice(0,180),{dx:Math.max(-2000,Math.min(2000,Number(box?.dx)||0)),dy:Math.max(-2000,Math.min(2000,Number(box?.dy)||0)),width:Math.max(0,Math.min(2000,Number(box?.width)||0)),height:Math.max(0,Math.min(2000,Number(box?.height)||0)),fontSize:Math.max(0,Math.min(64,Math.round(Number(box?.fontSize)||0)))}]))]}));
  const templateDefaults=defaultTaskTemplates(),savedTemplates=Array.isArray(s.settings?.taskTemplates)?s.settings.taskTemplates:templateDefaults;
  result.settings.taskTemplates=savedTemplates.map(t=>({id:String(t.id||uid()),title:String(t.title||'').trim().slice(0,100),category:String(t.category||'個人').slice(0,30),repeat:['none','daily','weekly','monthly'].includes(t.repeat)?t.repeat:'none',estimatedMinutes:Math.max(0,Math.min(1440,Math.round(Number(t.estimatedMinutes)||0)))})).filter(t=>t.title);
  const savedStudyTemplates=Array.isArray(s.settings?.studyTaskTemplates)?s.settings.studyTaskTemplates:defaultStudyTaskTemplates();
  result.settings.studyTaskTemplates=savedStudyTemplates.map(t=>({id:String(t.id||uid()),title:String(t.title||'').trim().slice(0,100),estimatedMinutes:Math.max(0,Math.min(600,Math.round(Number(t.estimatedMinutes)||30)))})).filter(t=>t.title);
  const savedLedgerPresets=Array.isArray(s.settings?.ledgerPresets)?s.settings.ledgerPresets:[];
  result.settings.ledgerPresets=savedLedgerPresets.map(item=>({id:String(item.id||uid()),title:String(item.title||'').trim().slice(0,40),category:String(item.category||'餐飲').slice(0,30),items:(Array.isArray(item.items)?item.items:(Number(item.amount)>0?[{title:item.note||'常用品項',amount:item.amount}]:[])).map(product=>({id:String(product.id||uid()),title:String(product.title||'').trim().slice(0,50),amount:Math.max(0,Math.round((Number(product.amount)||0)*100)/100)})).filter(product=>product.title&&product.amount>0)})).filter(item=>item.title);
  if(oldSettings.ledgerPresetSeedsInstalled!==true){
    const hasPreset=(seed)=>result.settings.ledgerPresets.some(item=>item.category===seed.category&&item.title.toLocaleLowerCase()===seed.title.toLocaleLowerCase());
    for(const seed of defaultLedgerPresetSeeds())if(!hasPreset(seed))result.settings.ledgerPresets.push({...seed,items:[]});
  }
  result.settings.ledgerPresetSeedsInstalled=true;
  const savedActivities=Array.isArray(s.settings?.timeActivities)?s.settings.timeActivities:defaultTimeActivities();
  result.settings.timeActivities=savedActivities.map((a,i)=>({id:String(a.id||uid()),name:String(a.name||'').trim().slice(0,30),color:/^#[0-9a-f]{6}$/i.test(a.color||'')?a.color:palette[i%palette.length]})).filter(a=>a.name);
  if(!Array.isArray(result.settings.dashboardOrder))result.settings.dashboardOrder=[...defaultDashboardOrder];
  result.settings.dashboardOrder=result.settings.dashboardOrder.filter((key,i,list)=>widgetKeys.includes(key)&&list.indexOf(key)===i);
  if(!Array.isArray(s.settings?.dashboardOrder))for(const key of defaultDashboardOrder)if(!result.settings.dashboardOrder.includes(key))result.settings.dashboardOrder.push(key);
  if(migrateTimeTimeline&&!result.settings.dashboardOrder.includes('timeTimeline'))result.settings.dashboardOrder.push('timeTimeline');
  if(!Array.isArray(result.settings.hiddenWidgets))result.settings.hiddenWidgets=[];
  result.settings.hiddenWidgets=result.settings.hiddenWidgets.filter(key=>widgetKeys.includes(key));
  const sizeDefaults=defaultWidgetSizes(),savedSizes=result.settings.widgetSizes&&typeof result.settings.widgetSizes==='object'?result.settings.widgetSizes:{};
  result.settings.widgetSizes=Object.fromEntries(widgetKeys.map(key=>{const size=savedSizes[key]||{};return[key,{w:Math.max(3,Math.min(12,Math.round(Number(size.w)||sizeDefaults[key].w))),h:Math.max(140,Math.min(1200,Math.round((Number(size.h)||sizeDefaults[key].h)/20)*20))}]}));
  const positionDefaults=packWidgetPositions([...defaultDashboardOrder,'clock','clockAnalog','photo'],result.settings.widgetSizes),savedPositions=result.settings.widgetPositions&&typeof result.settings.widgetPositions==='object'?result.settings.widgetPositions:{};
  result.settings.widgetPositions=Object.fromEntries(widgetKeys.map(key=>{const p=savedPositions[key]||positionDefaults[key];return[key,{x:Math.max(0,Math.min(12-result.settings.widgetSizes[key].w,Math.round(Number(p?.x)||0))),y:Math.max(0,Math.min(20000,Math.round((Number(p?.y)||0)/20)*20))}]}));
  if(migrateReadingDashboard){
    result.settings.dashboardOrder=[...defaultDashboardOrder];
    result.settings.widgetSizes.tasks={...defaultWidgetSizes().tasks};
    result.settings.widgetPositions=packWidgetPositions([...defaultDashboardOrder,'clock','clockAnalog','photo'],result.settings.widgetSizes);
  }
  result.settings.dashboardSpacers=Array.isArray(result.settings.dashboardSpacers)?result.settings.dashboardSpacers.map(item=>({id:item.id||uid(),x:Math.max(0,Math.min(9,Math.round((Number(item.x)||0)/3)*3)),y:Math.max(0,Math.min(20000,Math.round((Number(item.y)||0)/20)*20)),w:3,h:Math.max(80,Math.min(1200,Math.round((Number(item.h)||160)/20)*20))})):[];
  if(migrateTimeTimeline&&!savedPositions.timeTimeline)result.settings.widgetPositions.timeTimeline=firstFreePosition(result.settings,'timeTimeline');
  result.settings.lockedWidgets=Array.isArray(result.settings.lockedWidgets)?[...new Set(result.settings.lockedWidgets.filter(key=>widgetKeys.includes(key)))]:[];
  const savedStyles=result.settings.widgetStyles&&typeof result.settings.widgetStyles==='object'?result.settings.widgetStyles:{};
  result.settings.widgetStyles=Object.fromEntries(widgetKeys.map(key=>{const value=savedStyles[key]||{},theme=widgetStylePresets[value.theme]?value.theme:'minimalSage',preset=widgetPresetStyle(theme,key),color=(input,fallback)=>/^#[0-9a-f]{6}$/i.test(input||'')?input:fallback,opacity=value.backgroundOpacity===undefined?35:Number(value.backgroundOpacity)||0;return[key,{theme,backgroundColor:color(value.backgroundColor,preset.backgroundColor),borderColor:color(value.borderColor,preset.borderColor),textColor:color(value.textColor,preset.textColor),backgroundOpacity:Math.max(0,Math.min(100,Math.round(opacity))),backgroundPhoto:!!value.backgroundPhoto}]}));
  result.schemaVersion=11;
  return result;
}
function loadLocal(who=currentUser) { try { const raw=localStorage.getItem(storageKey(who)); return raw?normalize(JSON.parse(raw)):null; } catch { return null; } }
function persist({cloud=true}={}) { let saved=false;try { localStorage.setItem(storageKey(currentUser),JSON.stringify(state));saved=true; } catch { toast('本機空間不足，請先匯出資料備份。'); } window.dispatchEvent(new CustomEvent('studyflow:changed',{detail:{cloud}}));return saved; }
function replaceState(data,{save=true}={}) { state=normalize(data); if(save)persist(); renderAll(); }
function toast(message) { const el=$('#toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2300); }
function courseName(id) { return state.courses.find(c=>c.id===id)?.name||''; }
function taskById(id) { return state.tasks.find(t=>t.id===id); }
function occurrences(event,date) { if(event.date===date)return true; if(event.repeat==='weekly')return fromKey(event.date).getDay()===fromKey(date).getDay() && date>=event.date; if(event.repeat==='monthly')return fromKey(event.date).getDate()===fromKey(date).getDate() && date>=event.date; return false; }
function eventForDate(event,date) { return {...event,date}; }
function eventsOn(date) { return state.events.filter(e=>occurrences(e,date)).map(e=>eventForDate(e,date)).sort((a,b)=>a.start.localeCompare(b.start)); }
function tasksOn(date) { return state.tasks.filter(t=>((t.due===date||(!t.due&&t.repeat!=='none')||(t.repeat==='daily'&&t.due&&t.due<date))&&!t.done)).sort((a,b)=>(a.time||'').localeCompare(b.time||'')); }
function allAgenda(date) { const es=eventsOn(date).map(e=>({type:'event',time:e.start,title:e.title,meta:[courseName(e.courseId),e.place,e.end?`至 ${e.end}`:''].filter(Boolean).join(' · '),color:'event',record:e})); const ts=tasksOn(date).map(t=>({type:'task',time:t.time||'全天',title:t.title,meta:[courseName(t.courseId),t.category,t.estimatedMinutes?`約 ${t.estimatedMinutes} 分鐘`:'' ].filter(Boolean).join(' · '),color:'task',record:t})); return [...es,...ts].sort((a,b)=>a.time.localeCompare(b.time)); }
function weekSessions(reference=new Date()) { const start=dayKey(mondayOf(reference)),end=dayKey(shiftDay(mondayOf(reference),7)); return state.sessions.filter(s=>s.date>=start&&s.date<end); }
function weekCompleted(reference=new Date()) { const start=dayKey(mondayOf(reference)),end=dayKey(shiftDay(mondayOf(reference),7)); return state.tasks.filter(t=>t.done&&t.completedAt&&t.completedAt.slice(0,10)>=start&&t.completedAt.slice(0,10)<end).length; }
function totalMinutes(rows) { return rows.reduce((sum,x)=>sum+(Number(x.durationMinutes)||0),0); }
function renderAll() { renderHeader(); renderDashboard(); renderTaskList(); renderCalendar(); renderFocus(); renderAnalytics(); renderStudyPlans(); renderLedger(); renderSettings(); renderRecoveryPanels(); }
function cloneDashboardLayout(source=state.settings) { return {dashboardOrder:[...source.dashboardOrder],hiddenWidgets:[...source.hiddenWidgets],lockedWidgets:[...(source.lockedWidgets||[])],widgetStyles:JSON.parse(JSON.stringify(source.widgetStyles||{})),widgetSizes:JSON.parse(JSON.stringify(source.widgetSizes)),widgetPositions:JSON.parse(JSON.stringify(source.widgetPositions)),widgetElementBoxes:JSON.parse(JSON.stringify(source.widgetElementBoxes||{})),dashboardSpacers:JSON.parse(JSON.stringify(source.dashboardSpacers||[]))}; }
function activeDashboardLayout() { return dashboardEditing&&dashboardDraft?dashboardDraft:state.settings; }
function syncDashboardEditControls() { $('#dashboardEditor').hidden=!dashboardEditing;$('#editDashboard').hidden=dashboardEditing;$('#dashboardGrid').classList.toggle('dashboard-editing',dashboardEditing);$('#dashboardGrid').classList.toggle('text-box-editing',dashboardEditing&&textBoxEditing);const button=$('#editTextBoxes');button.textContent=textBoxEditing?'完成文字方塊編輯':'編輯文字方塊';button.setAttribute('aria-pressed',String(textBoxEditing));syncTextBoxFontControl(); }
function beginDashboardEdit() { if(dashboardEditing)return;dashboardDraft=cloneDashboardLayout();dashboardEditing=true;textBoxEditing=false;activeTextBox=null;syncDashboardEditControls(); }
async function saveDashboardEdit() {
  if(!dashboardEditing)return;
  const button=$('#saveDashboardEdit'),styles=dashboardDraft.widgetStyles||{},removed=widgetKeys.filter(key=>state.settings.widgetStyles?.[key]?.backgroundPhoto&&!styles[key]?.backgroundPhoto);
  button.disabled=true;
  try{
    for(const [key,item] of widgetBackgroundDraftBlobs)if(styles[key]?.backgroundPhoto)await storeWidgetBackground(key,item.blob,item.name);
    await Promise.all(removed.map(key=>deleteWidgetBackground(key)));
  }catch(error){button.disabled=false;toast(error.message||'背景照片無法儲存，請再試一次。');return;}
  for(const [key,url] of widgetBackgroundDraftUrls){if(styles[key]?.backgroundPhoto){const old=widgetBackgroundUrls.get(key);if(old&&old!==url)URL.revokeObjectURL(old);widgetBackgroundUrls.set(key,url);}else URL.revokeObjectURL(url);}
  widgetBackgroundDraftUrls.clear();widgetBackgroundDraftBlobs.clear();
  for(const key of ['dashboardOrder','hiddenWidgets','lockedWidgets','widgetStyles','widgetSizes','widgetPositions','widgetElementBoxes','dashboardSpacers'])state.settings[key]=JSON.parse(JSON.stringify(dashboardDraft[key]));
  const savedLocally=persist();dashboardDraft=null;dashboardEditing=false;textBoxEditing=false;activeTextBox=null;button.disabled=false;renderAll();let cloudResult=null;try{cloudResult=await window.studyFlow?.flushCloudSave?.();}catch(error){console.warn('Dashboard cloud save failed',error);cloudResult={attempted:true,ok:false};}
  if(cloudResult?.attempted&&!cloudResult.ok)toast(savedLocally?'版面已保存在此裝置，但 Firebase 同步失敗。':'本機和 Firebase 儲存都失敗，請匯出備份後再試。');else if(!savedLocally)toast(cloudResult?.ok?'版面已同步到 Firebase；本機空間不足，請匯出備份。':'儲存失敗：本機空間不足，請先匯出或清理資料。');else toast('首頁版面已儲存。');
}
function cancelDashboardEdit() { if(!dashboardEditing)return;widgetBackgroundDraftUrls.forEach(url=>URL.revokeObjectURL(url));widgetBackgroundDraftUrls.clear();widgetBackgroundDraftBlobs.clear();dashboardDraft=null;dashboardEditing=false;textBoxEditing=false;activeTextBox=null;renderAll(); }
function renderHeader() {
  const now=new Date(); $('#todayLabel').textContent=`${now.toLocaleDateString('zh-TW',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}`;
  $('#weekDoneCount').innerHTML=`${weekCompleted()} <small>項</small>`;
  const mins=totalMinutes(state.sessions.filter(s=>s.date===dayKey())); const week=totalMinutes(weekSessions());
  $('#todayFocusTotal').textContent=fmtMinutes(mins); $('#weekFocusTotal').textContent=fmtMinutes(week); $('#focusPageWeekTotal').textContent=`本週 ${fmtMinutes(week)}`;
  const doneToday=state.tasks.filter(t=>t.done&&t.completedAt.slice(0,10)===dayKey()).length;
  $('#reflectionTitle').textContent=doneToday?`今天完成 ${doneToday} 項任務`:'每一步都算數';
  $('#reflectionText').textContent=doneToday?'你已經為重要的事留下一些時間，依自己的步調繼續。':'新增任務或完成一段專注時間，這裡會呈現你的進度。';
  renderDashboardClock();
  renderAnalogClock();
}
function renderDashboardClock(){const now=new Date(),time=$('#dashboardClockTime'),date=$('#dashboardClockDate');if(time)time.textContent=now.toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false});if(date)date.textContent=now.toLocaleDateString('zh-TW',{weekday:'long',year:'numeric',month:'long',day:'numeric'});}
function renderAnalogClock(){const face=$('.analog-clock-face');if(face&&!face.dataset.ticksReady){const ticks=document.createElement('div');ticks.className='analog-ticks';ticks.setAttribute('aria-hidden','true');ticks.innerHTML=Array.from({length:60},(_,i)=>`<i class="analog-tick ${i%5===0?'major':''}" style="--tick-angle:${i*6}deg"></i>`).join('');face.prepend(ticks);face.dataset.ticksReady='true';}const now=new Date(),hours=now.getHours()%12,minutes=now.getMinutes(),seconds=now.getSeconds();const hour=$('#analogHourHand'),minute=$('#analogMinuteHand'),second=$('#analogSecondHand'),label=$('#analogClockDigital');if(hour)hour.style.setProperty('--angle',`${(hours+minutes/60)*30}deg`);if(minute)minute.style.setProperty('--angle',`${(minutes+seconds/60)*6}deg`);if(second)second.style.setProperty('--angle',`${seconds*6}deg`);if(label)label.textContent=now.toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});}
function openMediaDatabase(){if(mediaDatabasePromise)return mediaDatabasePromise;if(!('indexedDB'in window))return Promise.reject(new Error('此瀏覽器不支援本機照片保存。'));mediaDatabasePromise=new Promise((resolve,reject)=>{const request=indexedDB.open('studyflow-media',2);request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('photos'))db.createObjectStore('photos',{keyPath:'id'});if(!db.objectStoreNames.contains('widgetBackgrounds'))db.createObjectStore('widgetBackgrounds',{keyPath:'id'});};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('無法開啟本機照片資料庫。'));});return mediaDatabasePromise;}
async function savePhotoRecord(blob,name){const db=await openMediaDatabase(),tx=db.transaction('photos','readwrite');tx.objectStore('photos').put({id:currentUser||'guest',blob,name:String(name||'photo').slice(0,180),savedAt:Date.now()});return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||new Error('照片儲存失敗。'));tx.onabort=()=>reject(tx.error||new Error('照片儲存失敗。'));});}
async function getPhotoRecord(){const db=await openMediaDatabase();return new Promise((resolve,reject)=>{const request=db.transaction('photos','readonly').objectStore('photos').get(currentUser||'guest');request.onsuccess=()=>resolve(request.result||null);request.onerror=()=>reject(request.error||new Error('無法讀取照片。'));});}
async function deletePhotoRecord(){const db=await openMediaDatabase(),tx=db.transaction('photos','readwrite');tx.objectStore('photos').delete(currentUser||'guest');return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||new Error('照片移除失敗。'));tx.onabort=()=>reject(tx.error||new Error('照片移除失敗。'));});}
function widgetBackgroundId(key,owner=currentUser||'guest'){return `${owner}:${key}`;}
async function storeWidgetBackground(key,blob,name){const db=await openMediaDatabase(),tx=db.transaction('widgetBackgrounds','readwrite');tx.objectStore('widgetBackgrounds').put({id:widgetBackgroundId(key),blob,name:String(name||'背景照片').slice(0,180),savedAt:Date.now()});return new Promise((resolve,reject)=>{tx.oncomplete=()=>{widgetBackgroundVersion.set(key,(widgetBackgroundVersion.get(key)||0)+1);const old=widgetBackgroundUrls.get(key);if(old)URL.revokeObjectURL(old);widgetBackgroundUrls.delete(key);resolve();};tx.onerror=()=>reject(tx.error||new Error('背景照片儲存失敗。'));tx.onabort=()=>reject(tx.error||new Error('背景照片儲存失敗。'));});}
async function readWidgetBackground(key,owner=currentUser||'guest'){const db=await openMediaDatabase();return new Promise((resolve,reject)=>{const request=db.transaction('widgetBackgrounds','readonly').objectStore('widgetBackgrounds').get(widgetBackgroundId(key,owner));request.onsuccess=()=>resolve(request.result||null);request.onerror=()=>reject(request.error||new Error('背景照片讀取失敗。'));});}
async function deleteWidgetBackground(key,owner=currentUser||'guest'){const db=await openMediaDatabase(),tx=db.transaction('widgetBackgrounds','readwrite');tx.objectStore('widgetBackgrounds').delete(widgetBackgroundId(key,owner));return new Promise((resolve,reject)=>{tx.oncomplete=()=>{widgetBackgroundVersion.set(key,(widgetBackgroundVersion.get(key)||0)+1);const old=widgetBackgroundUrls.get(key);if(old)URL.revokeObjectURL(old);widgetBackgroundUrls.delete(key);resolve();};tx.onerror=()=>reject(tx.error||new Error('背景照片移除失敗。'));tx.onabort=()=>reject(tx.error||new Error('背景照片移除失敗。'));});}
async function deleteAllWidgetBackgrounds(owner=currentUser||'guest'){await Promise.all(widgetKeys.map(key=>deleteWidgetBackground(key,owner)));widgetBackgroundUrls.forEach(url=>URL.revokeObjectURL(url));widgetBackgroundUrls.clear();}
async function loadWidgetBackground(key){const owner=currentUser||'guest';if(widgetBackgroundOwner!==owner){widgetBackgroundUrls.forEach(url=>URL.revokeObjectURL(url));widgetBackgroundUrls.clear();widgetBackgroundPending.clear();widgetBackgroundVersion.clear();widgetBackgroundOwner=owner;for(const item of widgetKeys){const el=$(`.widget[data-widget="${item}"]`);if(el)applyWidgetStyle(el,item,activeDashboardLayout().widgetStyles?.[item]);}}if(widgetBackgroundUrls.has(key)||widgetBackgroundPending.has(key))return widgetBackgroundPending.get(key);const version=widgetBackgroundVersion.get(key)||0;let pending;pending=readWidgetBackground(key,owner).then(record=>{if((currentUser||'guest')!==owner||(widgetBackgroundVersion.get(key)||0)!==version||!record?.blob)return;const old=widgetBackgroundUrls.get(key);if(old)URL.revokeObjectURL(old);const url=URL.createObjectURL(record.blob);widgetBackgroundUrls.set(key,url);const el=$(`.widget[data-widget="${key}"]`);if(el)applyWidgetStyle(el,key,activeDashboardLayout().widgetStyles?.[key]);}).catch(error=>console.warn('Could not load widget background',error)).finally(()=>{if(widgetBackgroundPending.get(key)===pending)widgetBackgroundPending.delete(key);});widgetBackgroundPending.set(key,pending);return pending;}
function applyWidgetStyle(element,key,value){if(!element)return;const fallback=defaultWidgetStyle(key),style={...fallback,...(value||{})};element.dataset.styleTheme=style.theme||fallback.theme;element.style.setProperty('--widget-background',style.backgroundColor||fallback.backgroundColor);element.style.setProperty('--widget-border-color',style.borderColor||fallback.borderColor);element.style.setProperty('--widget-text-color',style.textColor||fallback.textColor);element.style.setProperty('--widget-photo-opacity',`${Math.max(0,Math.min(100,Number(style.backgroundOpacity)||0))/100}`);const url=style.backgroundPhoto?(widgetBackgroundDraftUrls.get(key)||widgetBackgroundUrls.get(key)):'';element.style.setProperty('--widget-photo-image',url?`url("${url}")`:'none');}
async function renderDashboardPhoto(){const image=$('#dashboardPhotoImage'),placeholder=$('#dashboardPhotoPlaceholder'),remove=$('#photoRemoveButton');if(!image||!placeholder)return;const version=++photoLoadVersion;if(photoObjectUrl)URL.revokeObjectURL(photoObjectUrl);photoObjectUrl=null;image.removeAttribute('src');image.hidden=true;placeholder.hidden=false;if(remove)remove.hidden=true;try{const record=await getPhotoRecord();if(version!==photoLoadVersion)return;if(!record?.blob)return;photoObjectUrl=URL.createObjectURL(record.blob);image.src=photoObjectUrl;image.alt=record.name?`我收藏的照片：${record.name}`:'我收藏的照片';image.hidden=false;placeholder.hidden=true;if(remove)remove.hidden=false;}catch(error){console.warn('Could not load local dashboard photo',error);if(version===photoLoadVersion)placeholder.querySelector('small').textContent='無法讀取這台裝置的照片';}}
async function preparePhoto(file){if(!file?.type?.startsWith('image/'))throw new Error('請選擇圖片檔案。');if(file.size>15*1024*1024)throw new Error('照片需小於 15 MB。');if(!window.createImageBitmap)return file;const bitmap=await createImageBitmap(file),scale=Math.min(1,1600/bitmap.width,1600/bitmap.height),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();const compressed=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));return compressed||file;}
function taskMarkup(task,{compact=false,title=task.title,hierarchical=false}={}) {
  const completed=task.done;
  const due=task.due?`${task.due}${task.time?` ${task.time}`:task.allDay?' 全天':''}`:'未設定期限';
  const course=courseName(task.courseId),plan=state.studyPlans.find(item=>item.id===task.studyPlanId);
  const tags=[hierarchical?'':task.taskType==='study'?'讀書任務':'一般待辦',hierarchical?'':course,hierarchical?'':task.chapter,plan?`${plan.kind==='exam'?'考試':'報告'}計畫`:'',hierarchical&&task.category==='讀書'?'':task.category,task.repeat!=='none'?taskRepeatLabel(task.repeat):''].filter(Boolean).map(x=>`<span class="tag">${esc(x)}</span>`).join('');
  const steps=task.steps.length&&!completed?`<div class="task-steps">${task.steps.map((s,i)=>`<label class="step-label"><input type="checkbox" data-step="${i}" data-task="${esc(task.id)}" ${s.done?'checked':''}><span>${esc(s.text)}</span></label>`).join('')}</div>`:'';
  return `<article class="task-row ${completed?'done':''}" data-task-row="${esc(task.id)}"><button class="check-button ${completed?'checked':''}" data-toggle-task="${esc(task.id)}" aria-label="${completed?'取消完成':'完成任務'}">${completed?'✓':''}</button><div class="task-copy"><div class="task-name">${esc(title)}</div><div class="task-meta">${tags}${esc(due)}${task.estimatedMinutes?` · 約 ${task.estimatedMinutes} 分鐘`:''}${task.steps.length?` · ${task.steps.filter(x=>x.done).length}/${task.steps.length} 步`:''}</div>${steps}</div><div class="task-actions"><button class="mini-action" data-edit-task="${esc(task.id)}">編輯</button><button class="mini-action" data-delete-task="${esc(task.id)}">移至垃圾桶</button></div></article>`;
}
function studyTaskParts(task){
  const course=courseName(task.courseId),parts=String(task.title||'').split('｜');
  if(task.chapter){const prefix=`${course}｜${task.chapter}｜`;return{chapter:task.chapter,title:task.title.startsWith(prefix)?task.title.slice(prefix.length):parts.slice(2).join('｜')||task.title};}
  if(course&&parts[0]===course&&parts.length>=3)return{chapter:parts[1]||'其他讀書任務',title:parts.slice(2).join('｜')||task.title};
  if(course&&parts[0]===course&&parts.length>=2)return{chapter:'其他讀書任務',title:parts.slice(1).join('｜')||task.title};
  return{chapter:'其他讀書任務',title:task.title};
}
function studyTaskTreeMarkup(tasks,{courseOpen=true,chapterOpen=false}={}){
  const courses=new Map();
  for(const task of tasks){const courseId=task.courseId||'',course=courseName(courseId)||'未指定科目';if(!courses.has(courseId))courses.set(courseId,{courseId,name:course,chapters:new Map()});const group=courses.get(courseId),parts=studyTaskParts(task);if(!group.chapters.has(parts.chapter))group.chapters.set(parts.chapter,[]);group.chapters.get(parts.chapter).push({task,title:parts.title});}
  const courseGroups=[...courses.values()].sort((a,b)=>{const ai=state.courses.findIndex(c=>c.id===a.courseId),bi=state.courses.findIndex(c=>c.id===b.courseId);return(ai<0?Number.MAX_SAFE_INTEGER:ai)-(bi<0?Number.MAX_SAFE_INTEGER:bi)||a.name.localeCompare(b.name,'zh-Hant');});
  return `<div class="study-task-tree">${courseGroups.map(group=>{const courseTasks=[...group.chapters.values()].flatMap(items=>items.map(item=>item.task)),done=courseTasks.filter(task=>task.done).length,chapters=[...group.chapters.entries()].sort(([a],[b])=>a==='其他讀書任務'?1:b==='其他讀書任務'?-1:a.localeCompare(b,'zh-Hant',{numeric:true}));if(!group.courseId){const leaves=chapters.flatMap(([,items])=>items);return `<section class="task-tree-course task-tree-unassigned"><div class="task-tree-unassigned-head"><strong>未指定科目</strong><span>${done}/${courseTasks.length} 項完成</span></div><div class="task-tree-unassigned-items">${leaves.map(({task,title})=>taskMarkup(task,{title,hierarchical:true})).join('')}</div></section>`;}return `<details class="task-tree-course" ${courseOpen?'open':''}><summary><strong>${esc(group.name)}</strong><span>${done}/${courseTasks.length} 項完成 · ${chapters.length} 個單元</span></summary><div class="task-tree-children">${chapters.map(([chapter,items])=>{const chapterDone=items.filter(item=>item.task.done).length;return `<details class="task-tree-chapter" ${chapterOpen?'open':''}><summary><strong>${esc(chapter)}</strong><span>${chapterDone}/${items.length} 項完成</span></summary><div class="task-tree-leaves">${items.map(({task,title})=>taskMarkup(task,{title,hierarchical:true})).join('')}</div></details>`}).join('')}</div></details>`}).join('')}</div>`;
}
function agendaMarkup(item) { const r=item.record; return `<div class="agenda-item ${item.color==='task'?'task-violet':r.color?'':'event-gold'}" data-agenda-text-id="${esc(`${item.type}-${r.id}`)}"><div class="agenda-time">${esc(item.time)}${r.end?` - ${esc(r.end)}`:''}</div><span class="agenda-marker"></span><div class="agenda-copy"><b>${esc(item.title)}</b><small>${esc(item.meta||'')}</small>${item.type==='event'?`<div class="task-actions"><button class="mini-action" data-edit-event="${esc(r.id)}">編輯</button><button class="mini-action" data-delete-event="${esc(r.id)}">移至垃圾桶</button></div>`:''}</div></div>`; }
function renderDashboard() {
  const pageScrollY=window.scrollY,widgetScrollTops=new Map($$('.widget',$('#dashboardGrid')).map(el=>[el.dataset.widget,el.scrollTop]));
  const layout=activeDashboardLayout();
  const today=dayKey(),openTodoTasks=state.tasks.filter(t=>!t.done&&t.taskType!=='study').sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.time||'').localeCompare(b.time||'')),openStudyTasks=state.tasks.filter(t=>!t.done&&t.taskType==='study').sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.time||'').localeCompare(b.time||''));
  const size=key=>layout.widgetSizes[key]||defaultWidgetSizes()[key];
  const previewLimit=key=>Math.max(2,Math.min(20,Math.floor((size(key).w/6)*(size(key).h/320)*2)));
  const taskLimit=previewLimit('tasks'),todoToday=tasksOn(today).filter(t=>t.taskType!=='study'),futureTodoTasks=openTodoTasks.filter(t=>t.due>today),todoChoices=todoToday.length?todoToday:futureTodoTasks,visibleTodo=todoChoices.slice(0,taskLimit),visibleTodoIds=new Set(visibleTodo.map(t=>t.id)),extraTodo=openTodoTasks.filter(t=>!visibleTodoIds.has(t.id));
  const studyTodayById=new Map(tasksOn(today).filter(t=>t.taskType==='study').map(t=>[t.id,t]));
  for(const block of state.studyBlocks.filter(item=>item.date===today&&item.status!=='skipped')){const task=taskById(block.taskId);if(task&&!task.done&&task.taskType==='study')studyTodayById.set(task.id,task);}
  const studyToday=[...studyTodayById.values()].sort((a,b)=>(a.time||'').localeCompare(b.time||'')||(a.title||'').localeCompare(b.title||'')),studyTodayIds=new Set(studyToday.map(t=>t.id)),otherStudy=openStudyTasks.filter(t=>!studyTodayIds.has(t.id)),unassignedOtherStudy=otherStudy.filter(task=>!task.courseId),assignedOtherStudy=otherStudy.filter(task=>task.courseId);
  $('#openTodoTaskCount').textContent=todoChoices.length;
  $('#todayTodoTasks').innerHTML=todoToday.length?visibleTodo.map(t=>taskMarkup(t)).join(''):`<div class="empty-state">${futureTodoTasks.length?'今天沒有普通任務；先看看接下來的項目：':'今天沒有普通任務。'}</div>${visibleTodo.map(t=>taskMarkup(t)).join('')}`;
  $('#allTodoTasksDisclosure').innerHTML=`<summary>顯示其他普通任務（${extraTodo.length}）</summary><div class="disclosure-list">${extraTodo.map(t=>taskMarkup(t)).join('')||'<p class="hint">目前沒有其他未完成普通任務。</p>'}<button class="link-button" data-page="tasks">前往完整任務清單　›</button></div>`;
  $('#openStudyTaskCount').textContent=studyToday.length;
  $('#todayStudyTasks').innerHTML=studyToday.length?studyTaskTreeMarkup(studyToday,{courseOpen:true,chapterOpen:studyToday.length<=3}):'<div class="empty-state">今天還沒有排定讀書任務。</div>';
  $('#unassignedStudyTasks').innerHTML=unassignedOtherStudy.length?`<section class="unassigned-study-preview"><h4>未指定科目 <span class="count-pill">${unassignedOtherStudy.length}</span></h4><div class="task-list">${unassignedOtherStudy.map(task=>taskMarkup(task,{title:studyTaskParts(task).title,hierarchical:true})).join('')}</div></section>`:'';
  $('#otherStudyTasksDisclosure').hidden=!assignedOtherStudy.length;
  $('#otherStudyTasksDisclosure').innerHTML=`<summary>其他待安排讀書任務（${assignedOtherStudy.length}）</summary><div class="disclosure-list">${studyTaskTreeMarkup(assignedOtherStudy,{courseOpen:false,chapterOpen:false})}<button class="link-button" data-page="studyplans">前往安排讀書任務　›</button></div>`;
  const todayAgenda=allAgenda(today),agendaLimit=previewLimit('agenda');
  const upcoming=upcomingAgenda(today),visibleAgenda=(todayAgenda.length?todayAgenda:upcoming).slice(0,agendaLimit);
  const visibleAgendaIds=new Set(visibleAgenda.map(x=>`${x.type}:${x.record.id}:${x.record.date||today}`));
  const extraAgenda=(todayAgenda.length?todayAgenda:upcoming).filter(x=>!visibleAgendaIds.has(`${x.type}:${x.record.id}:${x.record.date||today}`)).concat(todayAgenda.length?upcoming:[]);
  $('#todayAgenda').innerHTML=todayAgenda.length?visibleAgenda.map(agendaMarkup).join(''):`<div class="empty-state">今天還沒有安排，留白也很好。${upcoming.length?'接下來的行程：':''}</div>${visibleAgenda.map(agendaMarkup).join('')}`;
  $('#allAgendaDisclosure').innerHTML=`<summary>顯示全部行程（${todayAgenda.length+upcoming.length}）</summary><div class="disclosure-list">${extraAgenda.map(agendaMarkup).join('')||'<p class="hint">目前沒有其他行程。</p>'}<button class="link-button" data-page="calendar">前往完整行事曆　›</button></div>`;
  const week=weekSessions(); renderCategoryChart($('#homeCategoryChart'),week);
  renderTimeTimeline();
  const grid=$('#dashboardGrid'); const widgets=new Map($$('.widget',grid).map(el=>[el.dataset.widget,el]));
  const currentOrder=[...widgets.keys()],desiredOrder=[...layout.dashboardOrder,...currentOrder.filter(key=>!layout.dashboardOrder.includes(key))];
  if(currentOrder.some((key,index)=>key!==desiredOrder[index]))desiredOrder.forEach(key=>{const el=widgets.get(key);if(el)grid.append(el)});
  widgets.forEach((el,key)=>{const visible=layout.dashboardOrder.includes(key)&&!layout.hiddenWidgets.includes(key),locked=(layout.lockedWidgets||[]).includes(key);el.hidden=!visible;const dimensions=size(key);el.style.setProperty('--widget-columns',dimensions.w);el.style.setProperty('--widget-height',`${dimensions.h}px`);if(key==='tasks')el.style.setProperty('--task-widget-font-size',`${state.settings.taskWidgetFontSize||13}px`);el.classList.toggle('widget-locked',locked);ensureWidgetControls(el,key,locked);el.querySelector('.widget-lock-badge').hidden=!locked;decorateWidgetTextBoxes(el,key);const content=el.querySelector('[data-widget-content]');if(content)content.style.zoom=String((state.settings.widgetContentScale?.[key]||100)/100);applyWidgetStyle(el,key,layout.widgetStyles?.[key]);if(layout.widgetStyles?.[key]?.backgroundPhoto)void loadWidgetBackground(key);});
  renderDashboardCanvas();
  syncDashboardEditControls();
  renderWidgetLibrary();
  renderWidgetSettings();
  renderDashboardAppearanceEditor();
  renderTextBoxEditorOverlay();
  void renderDashboardPhoto();
  widgets.forEach((el,key)=>{el.scrollTop=widgetScrollTops.get(key)||0;});
  if(window.scrollY!==pageScrollY)window.scrollTo(0,pageScrollY);
}
const timeLabel=minute=>`${pad(Math.floor(minute/60))}:${pad(minute%60)}`;
const snapQuarter=value=>Math.max(0,Math.min(1440,Math.round(value/15)*15));
function timelineEntries(date=timelineDate){return state.timeEntries.filter(item=>item.date===date).sort((a,b)=>a.startMinute-b.startMinute);}
function timeRangeAvailable(start,duration,exceptId=''){
  const end=start+duration;if(start<0||duration<15||end>1440)return false;
  return !timelineEntries().some(item=>item.id!==exceptId&&start<item.startMinute+item.durationMinutes&&end>item.startMinute);
}
function nearestFreeTime(start,duration,exceptId=''){
  const target=Math.max(0,Math.min(1440-duration,snapQuarter(start)));
  if(timeRangeAvailable(target,duration,exceptId))return target;
  for(let delta=15;delta<=1440;delta+=15){for(const candidate of [target+delta,target-delta])if(candidate>=0&&candidate+duration<=1440&&timeRangeAvailable(candidate,duration,exceptId))return candidate;}
  return null;
}
function nextFreeTime(duration=30){
  const start=timelineDate===dayKey()?Math.ceil((new Date().getHours()*60+new Date().getMinutes())/15)*15:8*60;
  return nearestFreeTime(start,duration);
}
function renderTimeTimeline(){
  const widget=$('.widget[data-widget="timeTimeline"]');if(!widget)return;
  const track=$('#timeTimelineTrack'),trackScrollTop=track?.scrollTop||0;
  const dateInput=$('#timeTimelineDate');if(dateInput&&dateInput.value!==timelineDate)dateInput.value=timelineDate;
  const entries=timelineEntries(),screenEntries=entries.filter(item=>item.source==='screen-time'),total=entries.filter(item=>item.source!=='screen-time').reduce((sum,item)=>sum+item.durationMinutes,0),screenTotal=screenEntries.reduce((sum,item)=>sum+item.durationMinutes,0),summary=$('#timeTimelineSummary');
  if(summary)summary.textContent=`已記錄 ${fmtMinutes(total)}${screenTotal?` · 螢幕使用估算 ${fmtMinutes(screenTotal)}`:''} · 尚有 ${fmtMinutes(Math.max(0,1440-total))} 未記錄`;
  const screenRecord=state.screenTimeRecords.find(record=>record.date===timelineDate),syncButton=$('#timeTimelineSyncScreenTime'),syncStatus=$('#timeTimelineScreenTimeStatus');if(syncButton){syncButton.disabled=!screenRecord?.hourlyUsage?.length;syncButton.textContent=screenRecord?.hourlyUsage?.length?'載入／更新這天的螢幕使用時間':'尚無每小時螢幕使用資料';}if(syncStatus)syncStatus.textContent=screenRecord?.hourlyUsage?.length?`找到 ${screenRecord.hourlyUsage.length} 個估算時段 · 載入後可在時間軸刪除或調整`:'請先在「學習分析」匯入含每小時圖表的螢幕使用截圖';
  const shelf=$('#timeActivityShelf');if(shelf)shelf.innerHTML=state.settings.timeActivities.map(activity=>{const used=entries.filter(item=>item.activityId===activity.id).reduce((sum,item)=>sum+item.durationMinutes,0);return `<button type="button" class="time-activity-chip" data-time-activity="${esc(activity.id)}" style="--activity-color:${esc(activity.color)}" title="點一下快速加入 30 分鐘；也可拖到指定時間"><span>＋ ${esc(activity.name)}</span><small>${used?fmtMinutes(used):'未記錄'}</small></button>`}).join('');
  if(!track)return;
  const hours=Array.from({length:24},(_,hour)=>`<span class="time-hour-label" style="top:${hour*60}px">${pad(hour)}:00</span>`).join('');
  const blocks=entries.map(item=>`<article class="time-entry ${item.durationMinutes<=30?'is-short':''} ${item.source==='screen-time'?'is-screen-time':''}" data-time-entry="${esc(item.id)}" style="--entry-color:${esc(item.color)};top:${item.startMinute}px;height:${item.durationMinutes}px" title="${esc(item.title)} ${timeLabel(item.startMinute)}–${timeLabel(item.startMinute+item.durationMinutes)}"><b>${esc(item.title)}</b><small>${timeLabel(item.startMinute)}–${timeLabel(item.startMinute+item.durationMinutes)} · ${fmtMinutes(item.durationMinutes)}</small><button class="time-entry-delete" type="button" data-time-delete="${esc(item.id)}" aria-label="刪除${esc(item.title)}時段">×</button><span class="time-entry-resize" data-time-resize="${esc(item.id)}" aria-label="拖曳調整時長" title="拖曳調整時長"></span></article>`).join('');
  track.innerHTML=`<div class="time-hour-labels">${hours}</div><div class="time-track-line" role="group" aria-label="24 小時線性時間軸">${blocks}</div>`;
  track.scrollTop=trackScrollTop;
}
function addTimelineEntry(activityId,startMinute=null,durationMinutes=30){
  const activity=state.settings.timeActivities.find(item=>item.id===activityId);if(!activity)return false;
  const start=startMinute===null?nextFreeTime(durationMinutes):nearestFreeTime(startMinute,durationMinutes);
  if(start===null){toast('這一天沒有足夠的空檔可放入這段活動。');return false;}
  state.timeEntries.push({id:uid(),date:timelineDate,activityId:activity.id,title:activity.name,startMinute:start,durationMinutes,color:activity.color});persist();renderAll();return true;
}
function syncScreenTimeToTimeline(){
  const record=state.screenTimeRecords.find(item=>item.date===timelineDate);if(!record?.hourlyUsage?.length){toast('這天沒有每小時螢幕使用資料；請先匯入含時段圖表的截圖。');return;}
  state.timeEntries=state.timeEntries.filter(item=>!(item.date===timelineDate&&item.source==='screen-time'));
  const usageByHour=new Map();record.hourlyUsage.forEach(item=>usageByHour.set(item.hour,(usageByHour.get(item.hour)||0)+item.durationMinutes));
  usageByHour.forEach((minutes,hour)=>{const duration=Math.max(1,Math.min(60,minutes));state.timeEntries.push({id:uid(),date:timelineDate,activityId:'screen-time-import',title:'螢幕使用（估算）',startMinute:hour*60,durationMinutes:duration,color:'#9aa7d1',source:'screen-time'});});
  persist();renderAll();toast('已將螢幕使用估算更新到每日時間軸。');
}
function pointerTimelineMinute(clientY){const track=$('#timeTimelineTrack');if(!track)return 0;const rect=track.getBoundingClientRect();return snapQuarter(clientY-rect.top-track.clientTop+track.scrollTop);}
function timelinePointerInBounds(clientX,clientY){const track=$('#timeTimelineTrack'),line=$('.time-track-line',track);if(!line)return false;const rect=line.getBoundingClientRect();return clientX>=rect.left&&clientX<=rect.right&&clientY>=track.getBoundingClientRect().top&&clientY<=track.getBoundingClientRect().bottom;}
function upcomingAgenda(after=dayKey()) {
  const rows=[];
  for(let offset=1;offset<=365;offset++){
    const date=dayKey(shiftDay(fromKey(after),offset));
    rows.push(...eventsOn(date).map(event=>({type:'event',time:`${date.slice(5)} ${event.start}`,title:event.title,meta:[courseName(event.courseId),event.place,event.end?`至 ${event.end}`:''].filter(Boolean).join(' · '),color:'event',record:event})));
  }
  rows.push(...state.tasks.filter(task=>!task.done&&task.due>after).map(task=>({type:'task',time:`${task.due.slice(5)} ${task.time||'全天'}`,title:task.title,meta:[courseName(task.courseId),task.category,task.estimatedMinutes?`約 ${task.estimatedMinutes} 分鐘`:'' ].filter(Boolean).join(' · '),color:'task',record:task})));
  return rows.sort((a,b)=>{const dateA=a.record.date||a.record.due,dateB=b.record.date||b.record.due;return dateA.localeCompare(dateB)||a.time.slice(6).localeCompare(b.time.slice(6))});
}
function ensureWidgetControls(widget,key,locked=false) {
  const controlContainer=key==='clockAnalog'?widget:(widget.querySelector('.card-head')||widget);
  if(!widget.querySelector('.widget-drag-handle')){
    const handle=document.createElement('button');handle.type='button';handle.className='widget-drag-handle';handle.dataset.widgetDrag=key;handle.setAttribute('aria-label','拖曳調整模組位置');handle.title='按住拖曳調整位置';handle.textContent='⠿';
    controlContainer.append(handle);
  }
  if(!widget.querySelector('.widget-resize-handle')){
    const handle=document.createElement('button');handle.type='button';handle.className='widget-resize-handle';handle.dataset.widgetResize=key;handle.setAttribute('aria-label','拖曳調整模組大小');handle.title='拖曳調整大小';handle.textContent='◢';widget.append(handle);
  }
  if(!widget.querySelector('.widget-remove-handle')){const remove=document.createElement('button');remove.type='button';remove.className='widget-remove-handle';remove.dataset.widgetRemove=key;remove.setAttribute('aria-label','從首頁移除模組');remove.title='移除模組';remove.textContent='×';controlContainer.append(remove);}
  let pin=widget.querySelector('.widget-pin-handle');if(!pin){pin=document.createElement('button');pin.type='button';pin.className='widget-pin-handle';pin.dataset.widgetPin=key;controlContainer.append(pin);}pin.textContent=locked?'📌':'⌖';pin.classList.toggle('is-locked',locked);pin.setAttribute('aria-label',locked?'取消固定模組位置':'固定模組位置');pin.setAttribute('aria-pressed',String(locked));pin.title=locked?'取消固定位置':'固定位置';
  if(!widget.querySelector('.widget-lock-badge')){const badge=document.createElement('span');badge.className='widget-lock-badge';badge.textContent='⌑ 位置已固定';badge.hidden=true;widget.append(badge);}
}
function dashboardColumnMetrics(){const grid=$('#dashboardGrid'),width=grid.clientWidth,gap=parseFloat(getComputedStyle(grid).columnGap)||12;return{grid,gap,column:(width-gap*11)/12};}
function layoutRect(layout,key){const size=layout.widgetSizes[key]||defaultWidgetSizes()[key],pos=layout.widgetPositions[key]||{x:0,y:0};return{x:Math.max(0,Math.min(12-size.w,pos.x)),y:Math.max(0,pos.y),w:size.w,h:size.h};}
function rectsOverlap(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;}
function findFreeWidgetPosition(layout,key,start){const size=layout.widgetSizes[key],others=layout.dashboardOrder.filter(k=>k!==key&&!layout.hiddenWidgets.includes(k)).map(k=>layoutRect(layout,k)).concat(layout.dashboardSpacers||[]),xs=Array.from({length:13-size.w},(_,x)=>x).sort((a,b)=>Math.abs(a-start.x)-Math.abs(b-start.x)||a-b);for(let y=Math.max(0,Math.round(start.y/20)*20);y<20000;y+=20)for(const x of xs){const candidate={x,y,w:size.w,h:size.h};if(!others.some(other=>rectsOverlap(candidate,other)))return{x,y};}return{x:0,y:20000};}
function resolveDashboardCollisions(layout,activeKey=null){
  const ordered=layout.dashboardOrder.filter(key=>!layout.hiddenWidgets.includes(key)),spacers=layout.dashboardSpacers||[];
  if(activeKey&&ordered.includes(activeKey)){
    const activeLocked=(layout.lockedWidgets||[]).includes(activeKey);
    let anchor=layoutRect(layout,activeKey);
    if(!activeLocked&&ordered.some(key=>key!==activeKey&&(layout.lockedWidgets||[]).includes(key)&&rectsOverlap(anchor,layoutRect(layout,key)))){layout.widgetPositions[activeKey]=findFreeWidgetPosition(layout,activeKey,anchor);anchor=layoutRect(layout,activeKey);}
    for(const key of ordered){if(key===activeKey||(layout.lockedWidgets||[]).includes(key))continue;const other=layoutRect(layout,key);if(rectsOverlap(anchor,other))layout.widgetPositions[key]=findFreeWidgetPosition(layout,key,{x:other.x,y:other.y});}
    return;
  }
  for(const key of ordered){if((layout.lockedWidgets||[]).includes(key))continue;const rect=layoutRect(layout,key),others=ordered.filter(item=>item!==key).map(item=>layoutRect(layout,item)).concat(spacers);if(others.some(other=>rectsOverlap(rect,other)))layout.widgetPositions[key]=findFreeWidgetPosition(layout,key,rect);}
}
function renderDashboardCanvas(){
  const layout=activeDashboardLayout(),{grid,gap,column}=dashboardColumnMetrics();
  let maxY=0;
  for(const key of layout.dashboardOrder){const el=$(`.widget[data-widget="${key}"]`,grid);if(!el||el.hidden)continue;const rect=layoutRect(layout,key);el.style.left=`${rect.x*(column+gap)}px`;el.style.top=`${rect.y}px`;el.style.width=`${rect.w*column+(rect.w-1)*gap}px`;el.style.height=`${rect.h}px`;maxY=Math.max(maxY,rect.y+rect.h);}
  const spacers=grid.querySelector('.dashboard-spacers');if(spacers)spacers.remove();
  if(dashboardEditing){const layer=document.createElement('div');layer.className='dashboard-spacers';layer.setAttribute('aria-label','透明留白欄位');const visible=layout.dashboardOrder.filter(key=>!layout.hiddenWidgets.includes(key)).map(key=>layoutRect(layout,key));const spacerRects=(layout.dashboardSpacers||[]).map(s=>({x:s.x,y:s.y,w:s.w,h:s.h}));
    for(let y=0;y<Math.max(400,maxY+160);y+=160)for(let x=0;x<12;x+=3){const rect={x,y:y,w:3,h:160};if(visible.some(r=>rectsOverlap(rect,r))||spacerRects.some(r=>rectsOverlap(rect,r)))continue;const slot=document.createElement('button');slot.type='button';slot.className='dashboard-slot';slot.dataset.spacerAdd=`${x}:${y}`;slot.textContent='＋ 留白';slot.style.left=`${x*(column+gap)}px`;slot.style.top=`${y}px`;slot.style.width=`${3*column+2*gap}px`;slot.style.height='160px';layer.append(slot);}
    for(const spacer of layout.dashboardSpacers||[]){const el=document.createElement('div');el.className='dashboard-spacer';el.dataset.spacerId=spacer.id;el.style.left=`${spacer.x*(column+gap)}px`;el.style.top=`${spacer.y}px`;el.style.width=`${spacer.w*column+(spacer.w-1)*gap}px`;el.style.height=`${spacer.h}px`;el.innerHTML='<span>透明留白</span><button type="button" class="spacer-remove" data-spacer-remove="'+esc(spacer.id)+'" aria-label="移除留白">×</button><button type="button" class="spacer-drag" data-spacer-drag="'+esc(spacer.id)+'" aria-label="拖曳留白">⠿</button><button type="button" class="spacer-resize" data-spacer-resize="'+esc(spacer.id)+'" aria-label="調整留白大小">◢</button>';layer.append(el);}
    grid.prepend(layer);maxY=Math.max(maxY,...(layout.dashboardSpacers||[]).map(s=>s.y+s.h));
  }
  grid.style.height=`${Math.max(220,maxY+12)}px`;
}
function firstFreePosition(layout,key){const w=layout.widgetSizes[key]?.w||6,h=layout.widgetSizes[key]?.h||200,used=layout.dashboardOrder.filter(k=>k!==key&&!layout.hiddenWidgets.includes(k)).map(k=>layoutRect(layout,k)).concat(layout.dashboardSpacers||[]);for(let y=0;y<12000;y+=20)for(let x=0;x<=12-w;x++){const r={x,y,w,h};if(!used.some(other=>rectsOverlap(r,other)))return{x,y};}return{x:0,y:12000};}
const widgetCatalog=[{key:'focus',name:'專注計時',icon:'◷',color:'mint'},{key:'stats',name:'今日投入',icon:'▥',color:'blue'},{key:'tasks',name:'待辦清單',icon:'☑',color:'violet'},{key:'agenda',name:'行事曆',icon:'▦',color:'orange'},{key:'analysis',name:'學習分析',icon:'▤',color:'blue'},{key:'reflection',name:'今日回顧',icon:'✦',color:'pink'},{key:'timeTimeline',name:'每日時間軸',icon:'↕',color:'blue'},{key:'music',name:'YouTube 音樂',icon:'♫',color:'red'},{key:'clock',name:'數位時鐘',icon:'◷',color:'dark'},{key:'clockAnalog',name:'指針時鐘',icon:'◴',color:'analog'},{key:'photo',name:'相片',icon:'▧',color:'photo'}];
function renderWidgetLibrary(){const box=$('#widgetLibrary');if(!box)return;const q=($('#widgetLibrarySearch')?.value||'').trim().toLowerCase(),layout=activeDashboardLayout();const items=widgetCatalog.filter(item=>!q||item.name.toLowerCase().includes(q));box.innerHTML=items.map(item=>{const active=layout.dashboardOrder.includes(item.key)&&!layout.hiddenWidgets.includes(item.key);return `<article class="library-tile ${active?'is-added':''}" data-library-drag="${item.key}"><span class="library-icon ${item.color}">${item.icon}</span><span class="library-name">${item.name}</span><button type="button" class="library-add" data-library-add="${item.key}" ${active?'disabled':''} aria-label="${active?'已加入':'加入'}${item.name}">${active?'✓':'＋'}</button></article>`}).join('')+`<article class="library-tile spacer-tile" data-library-drag="spacer"><span class="library-icon blank">▱</span><span class="library-name">透明留白</span><button type="button" class="library-add" data-library-add="spacer" aria-label="加入透明留白">＋</button></article>`;}
function addDashboardItem(key,at=null){const layout=activeDashboardLayout();if(key==='spacer'){let p=at;if(!p){outer:for(let y=0;y<12000;y+=160)for(let x=0;x<12;x+=3){const r={x,y,w:3,h:160},widgets=layout.dashboardOrder.filter(k=>!layout.hiddenWidgets.includes(k)).map(k=>layoutRect(layout,k));if(!widgets.some(other=>rectsOverlap(r,other))&&!(layout.dashboardSpacers||[]).some(s=>rectsOverlap(r,s))){p={x,y};break outer;}}}const item={id:uid(),x:Math.max(0,Math.min(9,Math.round((p?.x||0)/3)*3)),y:Math.max(0,Math.round((p?.y||0)/20)*20),w:3,h:160};layout.dashboardSpacers.push(item);renderDashboard();return;}if(layout.dashboardOrder.includes(key)&&!layout.hiddenWidgets.includes(key)){toast('這個模組已在首頁。');return;}if(!layout.dashboardOrder.includes(key))layout.dashboardOrder.push(key);layout.hiddenWidgets=layout.hiddenWidgets.filter(item=>item!==key);layout.widgetPositions[key]=at?{x:Math.max(0,Math.min(12-layout.widgetSizes[key].w,at.x)),y:Math.max(0,Math.round(at.y/20)*20)}:firstFreePosition(layout,key);resolveDashboardCollisions(layout);renderAll();}
function updateWidgetSize(key,size) {
  const safe={w:Math.max(3,Math.min(12,Math.round(size.w))),h:Math.max(140,Math.min(1200,Math.round(size.h/20)*20))};
  activeDashboardLayout().widgetSizes[key]=safe;
  const layout=activeDashboardLayout(),pos=layout.widgetPositions[key]||{x:0,y:0};layout.widgetPositions[key]={x:Math.min(pos.x,12-safe.w),y:pos.y};renderDashboardCanvas();
  return safe;
}
const widgetTextBoxSelector='h2,.eyebrow,.muted,.hint,.task-name,.task-meta,.agenda-time,.agenda-copy b,.agenda-copy small,.dashboard-clock-time,.dashboard-clock-date,.timer-display,.category-row,.empty-state,.widget-disclosure>summary,.time-timeline-summary,.time-timeline-hint,.reflection-widget .link-button';
function widgetTextBoxKey(element,key,index){const task=element.closest('[data-task-row]'),agenda=element.closest('[data-agenda-text-id]');if(element.id)return element.id;if(task)return `task-${task.dataset.taskRow}-${element.classList.contains('task-name')?'title':'meta'}`;if(agenda)return `agenda-${agenda.dataset.agendaTextId}-${element.matches('.agenda-time')?'time':element.matches('.agenda-copy b')?'title':'meta'}`;const cls=[...element.classList].find(name=>name!=='text-box-selected')||element.tagName.toLowerCase();return `text-${cls}-${index}`;}
function applyWidgetTextBoxStyle(element,key,boxKey,layout=activeDashboardLayout()){const box=layout.widgetElementBoxes?.[key]?.[boxKey];element.style.translate=box?`${box.dx||0}px ${box.dy||0}px`:'';element.style.width=box?.width?`${box.width}px`:'';element.style.height=box?.height?`${box.height}px`:'';element.style.fontSize=box?.fontSize?`${box.fontSize}px`:'';}
function decorateWidgetTextBoxes(widget,key){let index=0;for(const element of widget.querySelectorAll(widgetTextBoxSelector)){if(element.closest('.widget-drag-handle,.widget-remove-handle,.widget-pin-handle,.widget-lock-badge'))continue;const boxKey=widgetTextBoxKey(element,key,index++);element.dataset.widgetTextBox=boxKey;element.dataset.widgetTextBoxWidget=key;applyWidgetTextBoxStyle(element,key,boxKey);}}
function findWidgetTextBox(widgetKey,boxKey){const widget=$(`.widget[data-widget="${widgetKey}"]`);return widget?[...widget.querySelectorAll('[data-widget-text-box]')].find(element=>element.dataset.widgetTextBox===boxKey)||null:null;}
function syncTextBoxFontControl(){const control=$('#textBoxFontSizeControl'),input=$('#textBoxFontSize');if(!control||!input)return;const visible=dashboardEditing&&textBoxEditing&&!!activeTextBox;control.hidden=!visible;if(!visible)return;const target=findWidgetTextBox(activeTextBox.widgetKey,activeTextBox.boxKey);if(!target)return;const saved=activeDashboardLayout().widgetElementBoxes?.[activeTextBox.widgetKey]?.[activeTextBox.boxKey]?.fontSize,current=Math.round(Number(saved)||parseFloat(getComputedStyle(target).fontSize)||14),size=Math.max(8,Math.min(64,current));input.value=String(size);const output=control.querySelector('output');if(output)output.textContent=`${size}px`;}
function renderTextBoxEditorOverlay(){const grid=$('#dashboardGrid');grid?.querySelector('.text-box-selection')?.remove();if(!dashboardEditing||!textBoxEditing||!activeTextBox)return;const target=findWidgetTextBox(activeTextBox.widgetKey,activeTextBox.boxKey);if(!target)return;const targetRect=target.getBoundingClientRect(),gridRect=grid.getBoundingClientRect(),frame=document.createElement('div');frame.className='text-box-selection';frame.style.left=`${targetRect.left-gridRect.left+grid.scrollLeft}px`;frame.style.top=`${targetRect.top-gridRect.top+grid.scrollTop}px`;frame.style.width=`${Math.max(targetRect.width,24)}px`;frame.style.height=`${Math.max(targetRect.height,20)}px`;const handle=document.createElement('button');handle.type='button';handle.className='text-box-resize-handle';handle.dataset.textBoxResize='true';handle.setAttribute('aria-label','調整文字方塊大小');handle.title='拖曳調整文字方塊大小';handle.textContent='◢';frame.append(handle);grid.append(frame);}
function toggleTextBoxEditing(){if(!dashboardEditing)beginDashboardEdit();textBoxEditing=!textBoxEditing;activeTextBox=null;syncDashboardEditControls();renderTextBoxEditorOverlay();}
function updateActiveTextBoxFontSize(value){if(!activeTextBox)return;const size=Math.max(8,Math.min(64,Math.round(Number(value)||14))),layout=activeDashboardLayout();layout.widgetElementBoxes||={};layout.widgetElementBoxes[activeTextBox.widgetKey]||={};const previous=layout.widgetElementBoxes[activeTextBox.widgetKey][activeTextBox.boxKey]||{dx:0,dy:0,width:0,height:0};layout.widgetElementBoxes[activeTextBox.widgetKey][activeTextBox.boxKey]={...previous,fontSize:size};const target=findWidgetTextBox(activeTextBox.widgetKey,activeTextBox.boxKey);if(target)applyWidgetTextBoxStyle(target,activeTextBox.widgetKey,activeTextBox.boxKey,layout);const output=$('#textBoxFontSizeControl output');if(output)output.textContent=`${size}px`;renderTextBoxEditorOverlay();}
function beginTextBoxPointer(event){if(!dashboardEditing||!textBoxEditing||event.button!==0)return;const resize=event.target.closest('[data-text-box-resize]'),target=resize?findWidgetTextBox(activeTextBox?.widgetKey,activeTextBox?.boxKey):event.target.closest('[data-widget-text-box]');if(!target||!$('#dashboardGrid').contains(target))return;if(!resize&&event.target.closest('button,input,select,textarea,a'))return;event.preventDefault();event.stopPropagation();const widget=target.closest('.widget[data-widget]'),key=widget?.dataset.widget,boxKey=target.dataset.widgetTextBox;if(!key||!boxKey)return;activeTextBox={widgetKey:key,boxKey};const saved=activeDashboardLayout().widgetElementBoxes?.[key]?.[boxKey]||{dx:0,dy:0,width:0,height:0},rect=target.getBoundingClientRect(),zoom=Number(target.closest('.widget-content-scale')?.style.zoom)||1;textBoxPointerAction={type:resize?'resize':'move',pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,startDx:saved.dx||0,startDy:saved.dy||0,startWidth:saved.width||rect.width/zoom,startHeight:saved.height||rect.height/zoom,startFontSize:saved.fontSize||parseFloat(getComputedStyle(target).fontSize)||14,zoom,key,boxKey};syncTextBoxFontControl();renderTextBoxEditorOverlay();}
function moveWidgetTextBox(event){const action=textBoxPointerAction;if(!action||action.pointerId!==event.pointerId)return;const layout=activeDashboardLayout();layout.widgetElementBoxes||={};layout.widgetElementBoxes[action.key]||={};const dx=(event.clientX-action.startX)/action.zoom,dy=(event.clientY-action.startY)/action.zoom,previous=layout.widgetElementBoxes[action.key][action.boxKey]||{},box=action.type==='move'?{dx:Math.max(-2000,Math.min(2000,action.startDx+dx)),dy:Math.max(-2000,Math.min(2000,action.startDy+dy)),width:previous.width||0,height:previous.height||0,fontSize:previous.fontSize||0}:{dx:action.startDx,dy:action.startDy,width:Math.max(40,Math.min(2000,action.startWidth+dx)),height:Math.max(20,Math.min(2000,action.startHeight+dy)),fontSize:Math.max(8,Math.min(64,Math.round(action.startFontSize*Math.sqrt((Math.max(40,Math.min(2000,action.startWidth+dx))/action.startWidth)*(Math.max(20,Math.min(2000,action.startHeight+dy))/action.startHeight)))))};layout.widgetElementBoxes[action.key][action.boxKey]=box;const target=findWidgetTextBox(action.key,action.boxKey);if(target)applyWidgetTextBoxStyle(target,action.key,action.boxKey,layout);syncTextBoxFontControl();renderTextBoxEditorOverlay();}
function finishWidgetTextBoxPointer(event){if(textBoxPointerAction?.pointerId!==event.pointerId)return;textBoxPointerAction=null;}
function updateWidgetStyle(key,patch,{refreshControls=true}={}){beginDashboardEdit();const layout=activeDashboardLayout(),current={...defaultWidgetStyle(key),...(layout.widgetStyles?.[key]||{})};layout.widgetStyles[key]={...current,...patch};const widget=$(`.widget[data-widget="${key}"]`);applyWidgetStyle(widget,key,layout.widgetStyles[key]);syncDashboardEditControls();if(refreshControls){renderWidgetSettings();renderDashboardAppearanceEditor();}}
const widgetDisplayNames={focus:'專注時段',stats:'今日投入時間',tasks:'今天的任務',agenda:'接下來的行程',analysis:'本週時間分布',reflection:'今日小回顧',timeTimeline:'每日時間軸',music:'YouTube 播放清單',clock:'數位時鐘',clockAnalog:'指針時鐘',photo:'相片'};
function renderWidgetSettings() {
  const layout=activeDashboardLayout(),contentScaleNames={clock:'時鐘數字與內容大小',focus:'專注時段字體大小',tasks:'今日任務字體大小'};
  $('#widgetSettings').innerHTML=layout.dashboardOrder.map((key,i)=>{
    const s=layout.widgetSizes[key],locked=(layout.lockedWidgets||[]).includes(key),scale=state.settings.widgetContentScale?.[key]||100;
    const contentScaleControl=contentScaleNames[key]?`<label class="widget-content-scale-control">${contentScaleNames[key]} <input type="range" min="75" max="150" step="5" value="${scale}" data-widget-content-scale="${key}" aria-label="${contentScaleNames[key]}"><output>${scale}%</output></label>`:'';
    const taskFontControl=key==='tasks'?`<label class="widget-content-scale-control">任務與子任務字體 <input type="range" min="10" max="24" step="1" value="${state.settings.taskWidgetFontSize||14}" data-task-widget-font-size aria-label="今日任務和子任務的統一字體大小"><output>${state.settings.taskWidgetFontSize||14}px</output></label>`:'';
    return `<div class="widget-setting"><div class="widget-setting-main"><label class="widget-setting-name"><input type="checkbox" data-widget-visible="${key}" ${layout.hiddenWidgets.includes(key)?'':'checked'}>${widgetDisplayNames[key]}</label><label class="widget-lock-control"><input type="checkbox" data-widget-lock="${key}" ${locked?'checked':''}>固定位置</label><label class="widget-size-control">欄寬 <input type="range" min="3" max="12" step="1" value="${s.w}" data-widget-width="${key}" aria-label="${widgetDisplayNames[key]}欄寬"><output>${s.w}/12</output></label><label class="widget-size-control">高度 <input type="range" min="140" max="1200" step="20" value="${s.h}" data-widget-height="${key}" aria-label="${widgetDisplayNames[key]}高度"><output>${s.h}px</output></label><button data-widget-move="up" data-widget-key="${key}" ${i===0?'disabled':''} aria-label="上移">↑</button><button data-widget-move="down" data-widget-key="${key}" ${i===layout.dashboardOrder.length-1?'disabled':''} aria-label="下移">↓</button></div>${contentScaleControl||taskFontControl?`<div class="widget-content-settings">${contentScaleControl}${taskFontControl}</div>`:''}</div>`;
  }).join('');
}
function renderDashboardAppearanceEditor(){
  const layout=activeDashboardLayout(),select=$('#editorAppearanceWidgetSelect'),controls=$('#dashboardAppearanceControls');
  if(!select||!controls)return;
  const keys=layout.dashboardOrder.filter(key=>widgetKeys.includes(key));
  if(!keys.includes(selectedAppearanceWidgetKey))selectedAppearanceWidgetKey=keys.find(key=>!layout.hiddenWidgets.includes(key))||keys[0]||'';
  select.innerHTML=keys.map(key=>`<option value="${key}">${widgetDisplayNames[key]}${layout.hiddenWidgets.includes(key)?'（已隱藏）':''}</option>`).join('');
  select.disabled=!keys.length;select.value=selectedAppearanceWidgetKey;
  if(!selectedAppearanceWidgetKey){controls.innerHTML='<p class="empty-state appearance-empty">先從上方小工具庫加入首頁卡片，再修改它的外觀。</p>';return;}
  const key=selectedAppearanceWidgetKey,style={...defaultWidgetStyle(key),...(layout.widgetStyles?.[key]||{})},themeOptions=Object.entries(widgetStylePresets).map(([id,preset])=>`<option value="${id}">${preset.name}</option>`).join('');
  controls.innerHTML=`<div class="widget-appearance-controls editor-appearance-controls"><label>樣式<select class="soft-select" data-widget-theme="${key}">${themeOptions}</select></label><label>文字顏色<input type="color" value="${style.textColor}" data-widget-color="textColor" data-widget-key="${key}" aria-label="${widgetDisplayNames[key]}文字顏色"></label><label>邊框顏色<input type="color" value="${style.borderColor}" data-widget-color="borderColor" data-widget-key="${key}" aria-label="${widgetDisplayNames[key]}邊框顏色"></label><label>卡片背景顏色<input type="color" value="${style.backgroundColor}" data-widget-color="backgroundColor" data-widget-key="${key}" aria-label="${widgetDisplayNames[key]}背景顏色"></label><label class="widget-background-upload">背景照片<input type="file" accept="image/*" data-widget-background-upload="${key}" aria-label="上傳${widgetDisplayNames[key]}背景照片"></label><label class="widget-opacity-control">照片透明度 <input type="range" min="0" max="100" step="1" value="${style.backgroundOpacity}" data-widget-opacity="${key}" aria-label="背景照片透明度"><output>${style.backgroundOpacity}%</output></label><button type="button" class="mini-action" data-widget-background-clear="${key}" ${style.backgroundPhoto?'':'hidden'}>移除背景照片</button><p class="appearance-save-hint">修改會先預覽；按上方「儲存版面」後才會套用。</p></div>`;
  const themeSelect=controls.querySelector(`[data-widget-theme="${key}"]`);if(themeSelect)themeSelect.value=style.theme||'minimalSage';
}
function fillCourseSelect(select,includeAll=false) { if(!select)return; const current=select.value; const first=includeAll?'<option value="all">所有課程</option>':'<option value="">不指定課程</option>'; select.innerHTML=first+state.courses.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join(''); if([...select.options].some(o=>o.value===current))select.value=current; }
function renderTaskList() {
  fillCourseSelect($('#taskCourseFilter'),true); const course=$('#taskCourseFilter').value||'all',status=$('#taskStatusFilter').value||'open',kind=$('#taskTypeFilter')?.value||'all',q=($('#taskSearch').value||'').trim().toLowerCase();
  const list=state.tasks.filter(t=>(kind==='all'||t.taskType===kind)&&(course==='all'||t.courseId===course)&&(status==='all'||(status==='done'?t.done:!t.done))&&(!q||`${t.title} ${courseName(t.courseId)} ${t.category}`.toLowerCase().includes(q))).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.time||'').localeCompare(b.time||''));
  const todoTasks=list.filter(task=>task.taskType!=='study'),studyTasks=list.filter(task=>task.taskType==='study'),sections=[];
  if(todoTasks.length)sections.push(`<section class="task-list-section"><h3>普通任務 <span class="count-pill">${todoTasks.length}</span></h3><div class="task-list">${todoTasks.map(task=>taskMarkup(task)).join('')}</div></section>`);
  if(studyTasks.length)sections.push(`<section class="task-list-section"><h3>讀書任務 <span class="count-pill">${studyTasks.length}</span></h3>${studyTaskTreeMarkup(studyTasks,{courseOpen:true,chapterOpen:studyTasks.length<=3})}</section>`);
  $('#taskListCount').textContent=`${list.length} 項`; $('#allTasksList').innerHTML=sections.length?sections.join(''):'<div class="empty-state">目前沒有符合條件的任務。可以先快速新增一項。</div>';
  const selects=[$('#focusTaskSelect'),$('#focusTaskSelectPage')]; for(const sel of selects){const prev=sel.value;sel.innerHTML='<option value="">選擇一項任務（選填）</option>'+state.tasks.filter(t=>!t.done).map(t=>`<option value="${esc(t.id)}">${t.taskType==='study'?'讀書 · ':'待辦 · '}${esc(t.title)}</option>`).join('');sel.value=prev&&taskById(prev)?prev:'';}
}
function hourlyTaskMarkup(task,{open=false}={}) {
  const time=task.time&&/^([01]\d|2[0-3]):[0-5]\d$/.test(task.time)?task.time:'';
  const start=time?clockMinutes(time):0,duration=Math.max(15,Math.min(1440-start,Number(task.estimatedMinutes)||60)),top=start*.8,height=Math.max(24,duration*.8);
  const title=`<button class="hourly-entry-title" type="button" data-edit-task="${esc(task.id)}">${esc(task.title)}</button>`;
  if(open)return `<article class="hourly-open-task"><button class="check-button ${task.done?'checked':''}" type="button" data-toggle-task="${esc(task.id)}" aria-label="完成${esc(task.title)}">${task.done?'✓':''}</button><span>${title}<small>${esc(task.due||'無期限')}${task.estimatedMinutes?` · 約 ${task.estimatedMinutes} 分鐘`:''}</small></span></article>`;
  return `<article class="hourly-entry task" style="top:${top}px;height:${height}px" title="${esc(task.title)}"><span class="hourly-entry-time">${esc(time)}</span>${title}<button class="hourly-entry-done" type="button" data-toggle-task="${esc(task.id)}" aria-label="完成${esc(task.title)}">✓</button></article>`;
}
function hourlyEventMarkup(event) {
  const start=clockMinutes(event.start),end=clockMinutes(event.end),duration=Math.max(15,Math.min(1440-start,end-start)),top=start*.8,height=Math.max(24,duration*.8),color=/^#[0-9a-f]{6}$/i.test(event.color||'')?event.color:'#d9a65c';
  return `<article class="hourly-entry event ${event.courseId?'course':''}" style="top:${top}px;height:${height}px;--entry-color:${color}" title="${esc(event.title)}"><span class="hourly-entry-time">${esc(event.start)}–${esc(event.end)}</span><button class="hourly-entry-title" type="button" data-edit-event="${esc(event.id)}">${esc(event.title)}</button>${event.place?`<small class="hourly-entry-place">${esc(event.place)}</small>`:''}</article>`;
}
function renderHourlyWeek(dates) {
  const dayNames=['一','二','三','四','五','六','日'],keys=dates.map(dayKey);
  const heads=dates.map((date,index)=>{const key=keys[index];return `<button class="hourly-day-head ${key===dayKey(selectedDate)?'selected':''} ${key===dayKey()?'today':''}" type="button" data-select-date="${key}"><span>${dayNames[index]}</span><strong>${date.getDate()}</strong></button>`}).join('');
  const unscheduled=keys.map(key=>`<div class="hourly-open-task-column">${tasksOn(key).filter(task=>!task.time||!/^([01]\d|2[0-3]):[0-5]\d$/.test(task.time)).map(task=>hourlyTaskMarkup(task,{open:true})).join('')||'<span class="hourly-no-open-tasks">—</span>'}</div>`).join('');
  const axis=Array.from({length:24},(_,hour)=>`<span>${String(hour).padStart(2,'0')}:00</span>`).join('');
  const lanes=keys.map(key=>`<div class="hourly-day-lane" aria-label="${key} 時段">${eventsOn(key).map(hourlyEventMarkup).join('')}${tasksOn(key).filter(task=>task.time&&/^([01]\d|2[0-3]):[0-5]\d$/.test(task.time)).map(task=>hourlyTaskMarkup(task)).join('')}</div>`).join('');
  return `<div class="hourly-week-scroll"><div class="hourly-week-grid"><div class="hourly-week-corner">星期</div><div class="hourly-week-heads">${heads}</div><div class="hourly-week-open-label">待安排</div><div class="hourly-week-open-columns">${unscheduled}</div><div class="hourly-week-axis">${axis}</div><div class="hourly-week-lanes">${lanes}</div></div></div>`;
}
function renderCalendar() {
  const grid=$('#calendarGrid'); grid.className=`calendar-grid ${currentView}`; $('#calendarRange').textContent=currentView==='week'?`${mondayOf(calendarCursor).toLocaleDateString('zh-TW',{month:'long',day:'numeric'})} - ${shiftDay(mondayOf(calendarCursor),6).toLocaleDateString('zh-TW',{month:'long',day:'numeric'})}`:calendarCursor.toLocaleDateString('zh-TW',{year:'numeric',month:'long'});
  const dates=[];
  if(currentView==='week'){const first=mondayOf(calendarCursor);for(let i=0;i<7;i++)dates.push(shiftDay(first,i));}
  else {const first=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth(),1,12);const start=mondayOf(first);for(let i=0;i<42;i++)dates.push(shiftDay(start,i));}
  if(currentView==='week'){grid.classList.add('hourly-calendar');grid.innerHTML=renderHourlyWeek(dates);}
  else {const dayNames=['一','二','三','四','五','六','日'];grid.innerHTML=dates.map((d,i)=>{const key=dayKey(d),entries=allAgenda(key),inMonth=d.getMonth()===calendarCursor.getMonth();const snippets=entries.slice(0,2).map(x=>`<span class="day-event-dot ${x.type==='task'?'task':''}">${esc(x.time==='全天'?'':x.time+' ')}${esc(x.title)}</span>`).join('');const more=entries.length>2?`<span class="day-event-dot more">+${entries.length-2} 項</span>`:'';return `<button class="calendar-day ${key===dayKey(selectedDate)?'selected':''} ${key===dayKey()?'today':''}" data-select-date="${key}" ${!inMonth?'aria-label="其他月份 '+key+'"':''}><span class="day-label"><span>${dayNames[i%7]}</span><span class="day-number">${d.getDate()}</span></span><span class="day-dots">${snippets}${more}</span></button>`}).join('');}
  $('#selectedDateTitle').textContent=fromKey(dayKey(selectedDate)).toLocaleDateString('zh-TW',{year:'numeric',month:'long',day:'numeric',weekday:'long'});
  const items=allAgenda(dayKey(selectedDate)); $('#selectedDayCount').textContent=`${items.length} 項`; $('#selectedDayItems').innerHTML=items.length?items.map(agendaMarkup).join(''):'<div class="empty-state">這天還沒有安排。</div>';
}
function renderFocus() {
  const wholeSeconds=timer.mode==='stopwatch'?Math.max(0,Math.floor(timer.countUpSeconds||0)):Math.max(0,Math.ceil(timer.remaining)),mm=Math.floor(wholeSeconds/60),ss=wholeSeconds%60; const value=`${pad(mm)}:${pad(ss)}`; $('#timerDisplay').textContent=value; $('#timerDisplayPage').textContent=value;
  $$('[data-timer-mode]').forEach(button=>{const selected=button.dataset.timerMode===(timer.mode||'countdown');button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));});
  const label=timer.startedAt?'暫停':'開始專注'; $('#timerStart').textContent=label; $('#timerStartPage').textContent=label;
  $('#focusTaskSelect').value=timer.taskId; $('#focusTaskSelectPage').value=timer.taskId;
  const isPreset=[10,15,20,25,30,45].includes(timer.originalMinutes);$$('.timer-presets button[data-minutes]').forEach(button=>{const selected=Number(button.dataset.minutes)===timer.originalMinutes;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));});$$('[data-custom-toggle]').forEach(button=>{button.classList.toggle('selected',!isPreset);button.setAttribute('aria-pressed',String(!isPreset));});
  const sessions=[...state.sessions].sort((a,b)=>(b.startedAt||b.date).localeCompare(a.startedAt||a.date)).slice(0,20);
  $('#focusHistory').innerHTML=sessions.length?sessions.map(s=>`<div class="history-item"><b>${esc(taskById(s.taskId)?.title||courseName(s.courseId)||s.category||'自主學習')}</b><small>${esc(s.startedAt?new Date(s.startedAt).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):s.date)}${s.note?` · ${esc(s.note)}`:''}</small><strong>${s.durationMinutes} 分</strong><div class="session-actions"><button class="mini-action" data-edit-session="${esc(s.id)}">編輯</button><button class="mini-action" data-delete-session="${esc(s.id)}">刪除</button></div></div>`).join(''):'<div class="empty-state">完成一段專注或手動補記後，紀錄會顯示在這裡。</div>';
  $$('[data-timer-alarm-mode]').forEach(select=>select.value=state.settings.timerAlarmMode==='repeat'?'repeat':'single');$$('[data-stop-focus-alarm]').forEach(button=>button.hidden=!focusAlarmActive);
  $('#focusLockTimer').textContent=value;$('#focusLockOverlay').hidden=!focusLockActive;$$('[data-focus-lock-start]').forEach(button=>{button.hidden=focusLockActive;});
  const breakStatus=$('#focusBreakStatus');if(breakStatus)breakStatus.textContent=focusRestRemaining?`休息倒數 ${pad(Math.floor(focusRestRemaining/60))}:${pad(focusRestRemaining%60)} · 專注計時已暫停` : '';
}
function sessionsForDays(days) { const from=dayKey(shiftDay(new Date(),-(days-1))),to=dayKey(shiftDay(new Date(),1)); return state.sessions.filter(s=>s.date>=from&&s.date<to); }
function renderCategoryChart(container,rows) { if(!container)return; const sums=new Map(); for(const s of rows){const c=courseName(s.courseId)||s.category||'自主學習';sums.set(c,(sums.get(c)||0)+s.durationMinutes)} const entries=[...sums.entries()].sort((a,b)=>b[1]-a[1]); const max=entries[0]?.[1]||1; container.innerHTML=entries.length?entries.slice(0,8).map(([name,mins])=>`<div class="category-row"><span>${esc(name)}</span><span class="category-track"><span style="width:${Math.max(4,mins/max*100)}%"></span></span><span class="category-total">${fmtMinutes(mins)}</span></div>`).join(''):'<div class="empty-state">還沒有時間紀錄。開始一段專注後，這裡會顯示分布。</div>'; }
function renderTaskTemplates(){const select=$('#taskTemplateCategory'),list=$('#taskTemplateList');if(!select||!list)return;const prior=select.value;select.innerHTML=taskCategoryOptions();select.value=prior||'個人';const templates=state.settings.taskTemplates||[];list.innerHTML=templates.length?templates.map(item=>`<div class="task-template-row"><div><strong>${esc(item.title)}</strong><small>${esc(item.category)} · ${taskRepeatLabel(item.repeat)}${item.estimatedMinutes?` · 約 ${item.estimatedMinutes} 分鐘`:''}</small></div><div class="task-template-actions"><button class="mini-action" type="button" data-edit-task-template="${esc(item.id)}">編輯</button><button class="mini-action" type="button" data-delete-task-template="${esc(item.id)}">刪除</button></div></div>`).join(''):'<p class="hint">尚未建立常用任務範本。</p>';}
function resetTaskTemplateForm(){const form=$('#taskTemplateForm');form.reset();$('#taskTemplateId').value='';$('#taskTemplateCategory').value='個人';$('#taskTemplateRepeat').value='none';$('#taskTemplateSave').textContent='新增範本';$('#taskTemplateCancel').hidden=true;}
function openTaskTemplateEditor(id=''){const template=(state.settings.taskTemplates||[]).find(item=>item.id===id);resetTaskTemplateForm();if(!template)return;$('#taskTemplateId').value=template.id;$('#taskTemplateTitle').value=template.title;$('#taskTemplateCategory').value=template.category;$('#taskTemplateRepeat').value=template.repeat;$('#taskTemplateEstimate').value=template.estimatedMinutes||'';$('#taskTemplateSave').textContent='儲存範本';$('#taskTemplateCancel').hidden=false;$('#taskTemplateTitle').focus();}
function saveTaskTemplate(event){event.preventDefault();const id=$('#taskTemplateId').value,title=$('#taskTemplateTitle').value.trim(),category=$('#taskTemplateCategory').value||'個人',repeat=$('#taskTemplateRepeat').value,estimatedMinutes=Number($('#taskTemplateEstimate').value)||0;if(!title){toast('請輸入常用任務名稱。');return;}if((state.settings.taskTemplates||[]).some(item=>item.id!==id&&item.title.toLocaleLowerCase()===title.toLocaleLowerCase())){toast('已有相同名稱的常用任務。');return;}const template={id:id||uid(),title,category,repeat,estimatedMinutes};if(id){const index=state.settings.taskTemplates.findIndex(item=>item.id===id);if(index>=0)state.settings.taskTemplates[index]=template;else state.settings.taskTemplates.push(template);}else state.settings.taskTemplates.push(template);persist();renderSettings();resetTaskTemplateForm();toast(id?'常用任務已更新。':'常用任務已新增。');}
function renderAnalytics() {
  const days=Number($('#analysisRange').value||7),rows=sessionsForDays(days),done=state.tasks.filter(t=>t.done&&t.completedAt&&t.completedAt.slice(0,10)>=dayKey(shiftDay(new Date(),-(days-1)))).length;
  $('#analysisMinutes').textContent=fmtMinutes(totalMinutes(rows));$('#analysisDone').textContent=`${done} 項`;$('#analysisSessions').textContent=`${rows.length} 次`;renderCategoryChart($('#analysisCategoryChart'),rows);
  const max=Math.max(1,...Array.from({length:days},(_,i)=>totalMinutes(state.sessions.filter(s=>s.date===dayKey(shiftDay(new Date(),-(days-1)+i))))));
  const step=days===30?3:1;const bars=[];for(let i=days-1;i>=0;i-=step){const d=shiftDay(new Date(),-i),key=dayKey(d),mins=totalMinutes(state.sessions.filter(s=>s.date===key));bars.push(`<div class="daily-column"><span class="daily-value">${mins?mins+'m':''}</span><span class="daily-bar-wrap"><span class="daily-bar" style="height:${Math.max(mins?3:0,mins/max*100)}%"></span></span><span class="daily-label">${d.getMonth()+1}/${d.getDate()}</span></div>`)} $('#dailyChart').innerHTML=bars.join('');renderScreenTimeRecords(days);
}
let screenTimeDraft=[],screenTimeDraftHourly=[];
function renderScreenTimeRecords(days=Number($('#analysisRange')?.value||7)){
  const box=$('#screenTimeRecords');if(!box)return;
  const from=dayKey(shiftDay(new Date(),-(days-1))),records=state.screenTimeRecords.filter(record=>record.date>=from&&record.date<=dayKey()).sort((a,b)=>b.date.localeCompare(a.date));
  box.innerHTML=records.length?records.map(record=>{const appsTotal=record.apps.reduce((sum,app)=>sum+app.durationMinutes,0),hourTotal=record.hourlyUsage.reduce((sum,item)=>sum+item.durationMinutes,0),total=appsTotal||hourTotal;return `<article class="screen-time-day"><div class="screen-time-day-head"><span>${esc(record.date)}</span><strong>${appsTotal?'App 合計':'小時估計'} ${fmtMinutes(total)}</strong></div>${record.apps.length?`<div class="screen-time-app-list">${record.apps.map(app=>`<span class="screen-time-app-chip">${esc(app.name)} · ${fmtMinutes(app.durationMinutes)}</span>`).join('')}</div>`:''}<div class="screen-time-record-actions"><button class="mini-action" type="button" data-screen-time-edit="${esc(record.id)}">編輯</button><button class="mini-action" type="button" data-screen-time-delete="${esc(record.id)}">刪除</button></div></article>`}).join(''):'<p class="hint">選定期間還沒有螢幕使用時間紀錄。</p>';
  renderScreenTimeHeatmap(days);renderScreenTimeWeeklyReview();
}
function renderScreenTimeReview({date=dayKey(),apps=[],hourlyUsage=[]}={}){
  const byHour=new Map(hourlyUsage.map(item=>[Number(item.hour),Number(item.durationMinutes)||0])),box=$('#screenTimeReview');box.hidden=false;box.innerHTML=`<div class="screen-time-review-head"><strong>核對辨識結果</strong><label class="form-field">使用日期<input class="soft-input" type="date" data-screen-time-date value="${esc(date)}"></label></div><h4>App 每日總時數</h4><div class="screen-time-app-rows">${apps.map((app,index)=>`<div class="screen-time-app-row"><label class="sr-only" for="screenTimeAppName${index}">App 名稱</label><input id="screenTimeAppName${index}" data-screen-time-name value="${esc(app.name)}" maxlength="80" placeholder="App 名稱"><label class="sr-only" for="screenTimeAppMinutes${index}">使用分鐘數</label><input id="screenTimeAppMinutes${index}" data-screen-time-minutes type="number" min="1" max="1440" step="1" value="${esc(app.durationMinutes)}" placeholder="分鐘"><button type="button" data-screen-time-remove aria-label="移除 App">×</button></div>`).join('')}</div><button class="mini-action" type="button" data-screen-time-add>＋ 新增 App</button><details class="screen-time-hour-editor" open><summary>每小時使用量（約略分鐘）</summary><p class="hint">辨識值是依圖表估算，請按截圖校正；0 表示該小時沒有或尚未輸入資料。</p><div class="screen-time-hour-fields">${Array.from({length:24},(_,hour)=>`<label><span>${String(hour).padStart(2,'0')}:00</span><input data-screen-time-hour="${hour}" type="number" min="0" max="180" step="5" value="${esc(byHour.get(hour)||0)}" aria-label="${hour}:00 到 ${hour+1}:00 使用分鐘"></label>`).join('')}</div></details><div class="screen-time-review-actions"><span class="hint">可只儲存 App 總時數，或只儲存小時圖表。</span><div class="button-row"><button class="outline-button" type="button" data-screen-time-cancel>取消</button><button class="primary-button" type="button" data-screen-time-save>儲存紀錄</button></div></div>`;
}
function readScreenTimeReview(){const date=$('[data-screen-time-date]',$('#screenTimeReview'))?.value||dayKey(),apps=$$('.screen-time-app-row',$('#screenTimeReview')).map(row=>({name:$('[data-screen-time-name]',row).value.trim(),durationMinutes:Number($('[data-screen-time-minutes]',row).value)})).filter(app=>app.name&&Number.isInteger(app.durationMinutes)&&app.durationMinutes>0&&app.durationMinutes<=1440),hourlyUsage=$$('[data-screen-time-hour]',$('#screenTimeReview')).map(input=>({hour:Number(input.dataset.screenTimeHour),durationMinutes:Math.max(0,Math.min(180,Math.round(Number(input.value)||0)))})).filter(item=>item.durationMinutes>0);return{date,apps,hourlyUsage};}
function saveScreenTimeRecord(){const review=readScreenTimeReview();if(!review.apps.length&&!review.hourlyUsage.length){toast('請輸入至少一個 App 時數或小時使用量。');return;}if(!/^\d{4}-\d{2}-\d{2}$/.test(review.date)){toast('請選擇有效日期。');return;}const old=state.screenTimeRecords.find(record=>record.date===review.date);if(old&&!confirm(`${review.date} 已有螢幕使用紀錄，要用這次內容取代嗎？`))return;const record={id:old?.id||uid(),date:review.date,apps:review.apps,hourlyUsage:review.hourlyUsage,createdAt:new Date().toISOString()};if(old)state.screenTimeRecords[state.screenTimeRecords.indexOf(old)]=record;else state.screenTimeRecords.push(record);screenTimeDraft=[];screenTimeDraftHourly=[];$('#screenTimeReview').hidden=true;$('#screenTimeReview').innerHTML='';$('#screenTimeImage').value='';if(screenTimePreviewUrl)URL.revokeObjectURL(screenTimePreviewUrl);screenTimePreviewUrl='';$('#screenTimePreview').removeAttribute('src');$('#screenTimePreview').hidden=true;$('#screenTimeImportStatus').textContent='';persist();renderAll();toast(old?'這天的螢幕使用紀錄已更新。':'螢幕使用紀錄已儲存。');}
function renderScreenTimeHeatmap(days=Number($('#analysisRange')?.value||7)){
  const box=$('#screenTimeHeatmap');if(!box)return;
  const dates=Array.from({length:days},(_,index)=>dayKey(shiftDay(new Date(),-(days-1-index)))),byDate=new Map(state.screenTimeRecords.map(record=>[record.date,record])),max=Math.max(1,...dates.flatMap(date=>(byDate.get(date)?.hourlyUsage||[]).map(item=>item.durationMinutes)));
  const hasHourly=dates.some(date=>(byDate.get(date)?.hourlyUsage||[]).length);
  if(!hasHourly){box.innerHTML='<p class="empty-state">尚無小時資料。上傳單日截圖時，保留上方小時圖表，或在「每小時使用量」手動輸入。</p>';return;}
  const labels=Array.from({length:24},(_,hour)=>`<span class="screen-time-heat-hour">${hour%3===0?String(hour).padStart(2,'0'):''}</span>`).join('');
  const rows=dates.slice().reverse().map(date=>{const record=byDate.get(date),hours=new Map((record?.hourlyUsage||[]).map(item=>[item.hour,item.durationMinutes])),d=fromKey(date),label=`${d.getMonth()+1}/${d.getDate()} ${['日','一','二','三','四','五','六'][d.getDay()]}`;return `<span class="screen-time-heat-date">${esc(label)}</span>${Array.from({length:24},(_,hour)=>{const minutes=hours.get(hour)||0,alpha=minutes?(.18+Math.min(1,minutes/max)*.72):0;return `<span class="screen-time-heat-cell ${minutes?'has-usage':''}" title="${esc(date)} ${String(hour).padStart(2,'0')}:00–${String((hour+1)%24).padStart(2,'0')}:00 · 約 ${minutes} 分鐘" style="--heat-alpha:${alpha}"></span>`}).join('')}`}).join('');
  box.innerHTML=`<div class="screen-time-heatmap-scroll"><div class="screen-time-heatmap-grid"><span class="screen-time-heat-corner">日期</span>${labels}${rows}</div></div><div class="screen-time-heat-legend"><span>少</span><i></i><i></i><i></i><i></i><span>多</span><small>每格約一小時；空白日期代表沒有匯入時段資料</small></div>`;
}
const screenTimeReflectionOptions={
  observations:[['study-check','讀書時常中斷去看手機'],['bed-scroll','睡前滑手機比預期久'],['break-long','休息時容易一路滑下去'],['planned-use','大多是有目的的課業或聯絡'],['balanced','目前使用量符合我的安排'],['unclear','有些時候是習慣打開，沒有特別目的']],
  actions:[['phone-away','讀書時把手機放遠一點'],['focus-mode','讀書時開啟專注模式／勿擾'],['social-window','社群或影音集中在一段指定時間'],['bedtime','睡前 30 分鐘把手機放下'],['break-timer','休息設鬧鐘，響了就回到任務'],['study-first','先完成一段讀書，再使用娛樂 App'],['keep-going','這週節奏不錯，先照原計畫維持']]
};
function renderScreenTimeWeeklyReview(){
  const box=$('#screenTimeWeeklyReview');if(!box)return;
  box.className='screen-time-weekly-review';
  const weekStart=dayKey(mondayOf(new Date())),today=dayKey(),records=state.screenTimeRecords.filter(record=>record.date>=weekStart&&record.date<=today),recordedDates=new Set(records.map(record=>record.date)),loggedDays=recordedDates.size,elapsedDays=fromKey(today).getDay()===0?7:fromKey(today).getDay(),screenMinutes=records.reduce((sum,record)=>sum+(record.apps.reduce((n,app)=>n+app.durationMinutes,0)||record.hourlyUsage.reduce((n,item)=>n+item.durationMinutes,0)),0),focusMinutes=totalMinutes(state.sessions.filter(session=>recordedDates.has(session.date)));
  const apps=new Map();for(const record of records)for(const app of record.apps)apps.set(app.name,(apps.get(app.name)||0)+app.durationMinutes);const topApp=[...apps.entries()].sort((a,b)=>b[1]-a[1])[0];
  const hourTotals=Array(24).fill(0);for(const record of records)for(const item of record.hourlyUsage)hourTotals[item.hour]+=item.durationMinutes;
  let peakStart=-1,peakMinutes=0;for(let hour=0;hour<23;hour++){const total=hourTotals[hour]+hourTotals[hour+1];if(total>peakMinutes){peakStart=hour;peakMinutes=total;}}
  if(peakStart<0){const maxHour=Math.max(...hourTotals);if(maxHour>0){peakStart=hourTotals.indexOf(maxHour);peakMinutes=maxHour;}}
  const peakLabel=peakStart<0?'尚無小時圖表資料':`${String(peakStart).padStart(2,'0')}:00–${String((peakStart+(peakMinutes===hourTotals[peakStart]?1:2))%24).padStart(2,'0')}:00`,saved=state.screenTimeReflections.find(item=>item.weekStart===weekStart)||{observations:[],actions:[]};
  const prompts=[];if(peakStart>=0)prompts.push(`手機使用較集中的時段約在 ${peakLabel}（合計約 ${peakMinutes} 分鐘）。`);if(topApp)prompts.push(`本週記錄最多的 App 是「${topApp[0]}」（${fmtMinutes(topApp[1])}）。`);prompts.push(`目前匯入本週 ${loggedDays}/${elapsedDays} 天；這些日期的 StudyFlow 專注時間為 ${fmtMinutes(focusMinutes)}。`);
  const choices=(kind,options,selected)=>options.map(([id,label])=>`<button type="button" class="reflection-choice ${selected.includes(id)?'selected':''}" data-reflection-kind="${kind}" data-reflection-id="${esc(id)}" aria-pressed="${selected.includes(id)}">${esc(label)}</button>`).join('');
  const suggestedAction=peakStart>=21||peakStart<5?'bedtime':topApp&&/instagram|tiktok|youtube|netflix|threads|抖音|小紅書|短影音|影片/i.test(topApp[0])?'social-window':'phone-away';
  box.innerHTML=`<div class="screen-time-weekly-head"><div><span class="eyebrow">本週回顧</span><h3>${esc(weekStart)} 起</h3></div><span class="hint">匯入 ${loggedDays}/${elapsedDays} 天</span></div><div class="screen-time-weekly-metrics"><article><small>手機使用量</small><strong>${fmtMinutes(screenMinutes)}</strong><span>依已匯入日期估算</span></article><article><small>每日平均</small><strong>${loggedDays?fmtMinutes(Math.round(screenMinutes/loggedDays)):'—'}</strong><span>每個已匯入日</span></article><article><small>較常使用時段</small><strong>${esc(peakLabel)}</strong><span>${peakStart<0?'上傳小時圖表後整理':`約 ${fmtMinutes(peakMinutes)}`}</span></article></div>${topApp?`<p class="screen-time-weekly-top-app">本週記錄最多：<strong>${esc(topApp[0])}</strong> · ${fmtMinutes(topApp[1])}</p>`:''}<ul class="screen-time-reflection-prompts">${prompts.map(prompt=>`<li>${esc(prompt)}</li>`).join('')}</ul><section class="reflection-choice-group"><h4>這週比較像哪幾種情況？<small>可多選</small></h4><div>${choices('observation',screenTimeReflectionOptions.observations,saved.observations||[])}</div></section><section class="reflection-choice-group"><h4>下週想試哪個小改變？<small>可多選${!saved.actions?.length?' · 已依資料推薦一項':''}</small></h4><div>${choices('action',screenTimeReflectionOptions.actions,saved.actions?.length?saved.actions:[suggestedAction])}</div></section><div class="screen-time-reflection-plan-hint">儲存後可以把改進方案帶到明天的讀書規劃；選好科目、任務和可用時段後，AI 會一起安排。</div><div class="screen-time-reflection-actions"><button type="button" class="outline-button" data-screen-time-plan-reflection="${esc(weekStart)}">用這些改變規劃明天</button><button type="button" class="primary-button" data-screen-time-save-reflection="${esc(weekStart)}">儲存選擇</button></div>`;
}
function saveScreenTimeReflection(weekStart){const box=$('#screenTimeWeeklyReview'),observations=$$('[data-reflection-kind="observation"].selected',box).map(button=>button.dataset.reflectionId),actions=$$('[data-reflection-kind="action"].selected',box).map(button=>button.dataset.reflectionId),index=state.screenTimeReflections.findIndex(item=>item.weekStart===weekStart),previous=state.screenTimeReflections[index];if(!observations.length&&!actions.length){toast('至少選一個檢討或改進方案。');return;}const item={weekStart,observations,actions,note:previous?.note||'',updatedAt:new Date().toISOString()};if(index>=0)state.screenTimeReflections[index]=item;else state.screenTimeReflections.push(item);persist();renderAnalytics();toast('本週檢討與改進選擇已儲存。');}
async function recognizeScreenTimeScreenshot(){const file=$('#screenTimeImage').files?.[0];if(!file)return;const button=$('#screenTimeRecognize'),status=$('#screenTimeImportStatus');button.disabled=true;status.textContent='正在辨識截圖…';try{const{parseScreenTimeScreenshot}=await import('./screen-time-ai.js?v=screen-time-insights-20261212-1'),result=await parseScreenTimeScreenshot(file);screenTimeDraft=result.apps;screenTimeDraftHourly=result.hourlyUsage;if(!result.apps.length&&!result.hourlyUsage.length){status.textContent='沒有辨識到 App 時數或小時圖表。請使用單日檢視截圖，或手動輸入。';}else{status.textContent=`辨識到 ${result.apps.length} 個 App、${result.hourlyUsage.length} 個使用時段；請核對校正後儲存。`; }renderScreenTimeReview({date:result.date||dayKey(),apps:result.apps,hourlyUsage:result.hourlyUsage});}catch(error){console.error('Screen Time screenshot recognition failed',error);status.textContent=error.message||'辨識失敗，請確認網路與 Firebase AI 設定，或直接手動新增紀錄。';screenTimeDraft=[];screenTimeDraftHourly=[];renderScreenTimeReview({date:dayKey(),apps:[],hourlyUsage:[]});}finally{button.disabled=false;}}
const ledgerExpenseCategories=['餐飲','交通','學用品','娛樂','生活','其他'];
const ledgerIncomeCategories=['生活費','打工','獎學金','其他'];
function defaultLedgerPresetSeeds(){return[{id:'starter-bafang-yunji',title:'八方雲集',category:'餐飲',items:[]},{id:'starter-utilities',title:'水電費',category:'生活',items:[]}];}
let selectedLedgerPresetId='';
let selectedLedgerItemQuantities=new Map();
const formatMoney=value=>new Intl.NumberFormat('zh-TW',{style:'currency',currency:'TWD',maximumFractionDigits:0}).format(Number(value)||0);
function renderStudyScheduleOptions(){
  const openTasks=state.tasks.filter(task=>task.taskType==='study'&&!task.done),courses=state.courses.filter(course=>openTasks.some(task=>task.courseId===course.id)).map(course=>({id:course.id,name:course.name,count:openTasks.filter(task=>task.courseId===course.id).length}));
  if(openTasks.some(task=>!task.courseId))courses.push({id:'',name:'未指定科目',count:openTasks.filter(task=>!task.courseId).length});
  const availableIds=new Set(courses.map(course=>course.id));if(plannerSelectedCourseIds===null)plannerSelectedCourseIds=new Set(availableIds);else plannerSelectedCourseIds=new Set([...plannerSelectedCourseIds].filter(id=>availableIds.has(id)));
  $('#studyScheduleCourseOptions').innerHTML=courses.length?courses.map(course=>`<label class="study-course-choice"><input type="checkbox" data-plan-course="${esc(course.id)}" ${plannerSelectedCourseIds.has(course.id)?'checked':''}><span>${esc(course.name)}</span><small>${course.count} 項</small></label>`).join(''):'<p class="hint">目前沒有未完成的讀書任務。</p>';
  const visible=openTasks.filter(task=>plannerSelectedCourseIds.has(task.courseId));plannerSelectedTaskIds=new Set([...plannerSelectedTaskIds].filter(id=>visible.some(task=>task.id===id)));
  $('#studyScheduleTaskOptions').innerHTML=visible.length?visible.map(task=>`<label class="study-schedule-option"><input type="checkbox" value="${esc(task.id)}" data-schedule-task ${plannerSelectedTaskIds.has(task.id)?'checked':''}><span>${esc(task.title)}</span><small>${esc(courseName(task.courseId)||'未指定科目')}${task.due?` · 期限 ${esc(task.due)}`:''}${task.estimatedMinutes?` · 約 ${task.estimatedMinutes} 分`:''}</small></label>`).join(''):'<p class="hint">先勾選想讀的科目，再選擇要完成的任務。</p>';
}
function selectNearTermStudyTasks(){
  const date=$('#studyScheduleDate')?.value||dayKey(),open=state.tasks.filter(task=>task.taskType==='study'&&!task.done&&plannerSelectedCourseIds.has(task.courseId)).sort((a,b)=>(a.due||'9999-12-31').localeCompare(b.due||'9999-12-31')||a.title.localeCompare(b.title));
  if(!open.length){toast('目前沒有可安排的讀書任務。');return;}
  const due=open.filter(task=>task.due&&task.due<=date),picked=(due.length?due:open).slice(0,3);
  plannerSelectedTaskIds=new Set(picked.map(task=>task.id));renderStudyScheduleOptions();
  toast(due.length?`已選取排程日以前期限最近的 ${picked.length} 項任務。`:`沒有近期到期任務，已選取期限最近的 ${picked.length} 項。`);
}
function readStudyAvailabilityWindows(){
  if($('#studyAvailabilityAllDay')?.checked)return[{label:'全天彈性',start:'08:00',end:'22:00'}];
  return $$('[data-plan-window]:checked').map(check=>{const key=check.dataset.planWindow;return{label:check.closest('.study-window-option').querySelector('strong').textContent,start:$(`[data-plan-start="${key}"]`).value,end:$(`[data-plan-end="${key}"]`).value};}).filter(window=>/^([01]\d|2[0-3]):[0-5]\d$/.test(window.start)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(window.end)&&window.start<window.end);
}
function getStudyPlanPreferences(){return{date:$('#studyScheduleDate')?.value||dayKey(),taskIds:[...plannerSelectedTaskIds],courseIds:[...(plannerSelectedCourseIds||[])],windows:readStudyAvailabilityWindows(),focusMinutes:Number($('#studyFocusMinutes').value)||25,breakMinutes:Number($('#studyBreakMinutes').value)||5};}
function renderStudyPlans(){
  const list=$('#studyPlanList');if(!list)return;
  fillCourseSelect($('#studyPlanCourse'));
  const prior=$('#studyTaskCourse').value;
  $('#studyTaskCourse').innerHTML='<option value="">選擇科目</option>'+state.courses.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  if(state.courses.some(c=>c.id===prior))$('#studyTaskCourse').value=prior;
  $('#courseList').innerHTML=state.courses.length?state.courses.map(c=>{const count=state.tasks.filter(t=>t.courseId===c.id&&t.taskType==='study').length;return `<article class="study-course-card"><span class="study-course-dot" style="--course-color:${esc(c.color)}"></span><div><strong>${esc(c.name)}</strong><small>${count} 個讀書任務</small></div><button class="mini-action" type="button" data-delete-course="${esc(c.id)}">移除</button></article>`}).join(''):'<div class="empty-state">先新增本學期科目，例如「熱力學」。</div>';
  $('#studyTaskTemplateOptions').innerHTML=(state.settings.studyTaskTemplates||[]).map(t=>`<label class="study-template-option"><input type="checkbox" value="${esc(t.id)}" data-study-template><span>${esc(t.title)}</span><small>約 ${t.estimatedMinutes} 分</small></label>`).join('')||'<p class="hint">到設定新增常用讀書小任務。</p>';
  if('Notification'in window&&Notification.permission==='granted')['#studyNotificationButton','#timerNotificationButton','#timerNotificationButtonPage'].forEach(selector=>{const button=$(selector);if(button)button.textContent='已開啟桌面提醒';});
  renderStudyScheduleOptions();
  renderStudySchedule();
  const plans=[...state.studyPlans].sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
  list.innerHTML=plans.length?plans.map(plan=>{
    const tasks=state.tasks.filter(task=>task.studyPlanId===plan.id).sort((a,b)=>(a.due||'').localeCompare(b.due||'')),done=tasks.filter(task=>task.done).length,next=tasks.find(task=>!task.done),ids=new Set(tasks.map(task=>task.id)),actual=totalMinutes(state.sessions.filter(session=>ids.has(session.taskId))),estimated=tasks.reduce((sum,task)=>sum+(task.estimatedMinutes||0),0),progress=tasks.length?Math.round(done/tasks.length*100):0;
    return `<article class="study-plan-card"><div class="study-plan-head"><div><span class="tag">${plan.kind==='exam'?'考試準備':'報告準備'}</span>${plan.courseId?`<span class="tag">${esc(courseName(plan.courseId))}</span>`:''}<h3>${esc(plan.title)}</h3></div><button type="button" class="mini-action" data-study-plan-delete="${esc(plan.id)}">移除計畫</button></div><p class="study-plan-meta">期限 ${esc(plan.dueDate)} · 已完成 ${done}/${tasks.length} 項</p><div class="progress-track"><span style="width:${progress}%"></span></div><div class="study-plan-totals"><span>預估 ${fmtMinutes(estimated)}</span><span>實際專注 ${fmtMinutes(actual)}</span></div><div class="study-plan-next">${next?`<span><b>下一步</b>　${esc(next.title)} <small>· ${esc(next.due||'未排期限')}</small></span><button type="button" class="primary-button" data-study-plan-focus="${esc(next.id)}">開始 25 分鐘</button>`:'<span class="study-plan-complete">這份計畫的步驟都完成了。</span>'}</div><details class="study-plan-steps"><summary>查看計畫步驟</summary><div>${tasks.map(task=>`<div class="study-plan-step ${task.done?'done':''}"><button type="button" class="check-button ${task.done?'checked':''}" data-toggle-task="${esc(task.id)}" aria-label="${task.done?'取消完成':'完成'}${esc(task.title)}">${task.done?'✓':''}</button><span>${esc(task.title)}<small>${esc(task.due||'未排期限')} · 預估 ${fmtMinutes(task.estimatedMinutes)}</small></span></div>`).join('')}</div></details></article>`;
  }).join(''):'<div class="empty-state">建立一份報告或考試計畫，系統會拆成四個步驟，並排進任務清單與行事曆。</div>';
}
function createStudyTasks(event){
  event.preventDefault();
  const courseId=$('#studyTaskCourse').value,course=state.courses.find(c=>c.id===courseId),chapters=$('#studyChapters').value.split(/[，,\n;；]+/).map(x=>x.trim()).filter(Boolean),due=$('#studyTaskDue').value,selected=[...$$('[data-study-template]:checked')],templates=selected.map(box=>state.settings.studyTaskTemplates.find(t=>t.id===box.value)).filter(Boolean),custom=$('#studyCustomTasks').value.split(/[\n]+/).map(x=>x.trim()).filter(Boolean);
  if(!course){toast('請先建立並選擇科目。');return;}
  if(!chapters.length||(!templates.length&&!custom.length)){toast('請填寫章節，並至少勾選一種任務或輸入自訂任務。');return;}
  const groupId=uid(),created=[];
  for(const chapter of chapters)for(const template of templates)created.push({id:uid(),taskType:'study',studyGroupId:groupId,chapter,title:`${course.name}｜${chapter}｜${template.title}`,due,time:'',allDay:true,done:false,completedAt:'',courseId,category:'讀書',estimatedMinutes:template.estimatedMinutes,repeat:'none',steps:[]});
  for(const title of custom)created.push({id:uid(),taskType:'study',studyGroupId:groupId,chapter:'',title:`${course.name}｜${title}`,due,time:'',allDay:true,done:false,completedAt:'',courseId,category:'讀書',estimatedMinutes:30,repeat:'none',steps:[]});
  state.tasks.push(...created);persist();$('#studyTaskForm').reset();$('#studyTaskCourse').value=courseId;renderAll();toast(`已建立 ${created.length} 項${course.name}讀書任務。`);
}
function clockMinutes(value){const [h,m]=String(value||'00:00').split(':').map(Number);return h*60+m;}
function timeString(minute){return `${pad(Math.floor(minute/60))}:${pad(minute%60)}`;}
function renderStudySchedule(){
  const list=$('#studyScheduleList');if(!list)return;
  const date=$('#studyScheduleDate')?.value||dayKey(),today=date===dayKey(),blocks=state.studyBlocks.filter(b=>b.date===date).sort((a,b)=>a.start.localeCompare(b.start));
  list.innerHTML=blocks.length?blocks.map(b=>`<article class="study-schedule-row ${b.status}"><span class="study-schedule-time">${esc(b.start)}–${esc(b.end)}</span><span class="study-schedule-copy"><strong>${esc(b.title)}</strong><small>${b.status==='done'?'已完成':b.status==='in-progress'?'進行中':b.status==='skipped'?'已略過':`休息 ${b.breakMinutes} 分鐘`}</small></span>${b.status==='planned'&&today?`<button class="primary-button" type="button" data-start-study-block="${esc(b.id)}">開始計時</button>`:''}${b.status==='planned'?`<button class="mini-action" type="button" data-delete-study-block="${esc(b.id)}">移除</button>`:''}</article>`).join(''):`<div class="empty-state">${date===dayKey()?'今天':'這天'}還沒有讀書排程。</div>`;
}
function buildStudySchedule(){
  const selected=[...plannerSelectedTaskIds].map(taskById).filter(task=>task&&task.taskType==='study'&&!task.done),focus=Number($('#studyFocusMinutes').value),rest=Number($('#studyBreakMinutes').value),date=$('#studyScheduleDate').value||dayKey(),windows=readStudyAvailabilityWindows();
  if(!selected.length){toast('先勾選要完成的讀書任務。');return;}
  if(!windows.length){toast('選全天彈性，或至少勾一個可讀書時段。');return;}
  if(!Number.isInteger(focus)||focus<5||focus>180||!Number.isInteger(rest)||rest<0||rest>60){toast('請確認讀書與休息分鐘數。');return;}
  const occupied=[...eventsOn(date).map(event=>({start:clockMinutes(event.start),end:clockMinutes(event.end)})),...state.studyBlocks.filter(block=>block.date===date&&!['planned','skipped'].includes(block.status)).map(block=>({start:clockMinutes(block.start),end:clockMinutes(block.end)+block.breakMinutes}))].sort((a,b)=>a.start-b.start),cursors=windows.map(window=>Math.max(clockMinutes(window.start),date===dayKey()?Math.ceil((new Date().getHours()*60+new Date().getMinutes())/5)*5:clockMinutes(window.start))),created=[];
  for(const task of selected){let placed=false;for(let index=0;index<windows.length;index++){const limit=clockMinutes(windows[index].end);let start=cursors[index];while(start+focus<=limit){const collision=occupied.find(slot=>start<slot.end&&start+focus>slot.start);if(!collision){const end=start+focus,block={id:uid(),date,start:timeString(start),end:timeString(end),taskId:task.id,title:task.title,status:'planned',breakMinutes:rest};created.push(block);occupied.push({start,end});occupied.sort((a,b)=>a.start-b.start);cursors[index]=end+rest;placed=true;break;}start=Math.ceil(collision.end/5)*5;}if(placed)break;}if(!placed)continue;}
  if(!created.length){toast('所選時段不足以安排任務，請增加空檔或縮短每段讀書時間。');return;}
  state.studyBlocks=state.studyBlocks.filter(block=>!(block.date===date&&block.status==='planned'));state.studyBlocks.push(...created);persist();renderAll();toast(`已排入 ${created.length} 段${created.length<selected.length?`，另有 ${selected.length-created.length} 項未排入`:''}。`);
}
function applyAiStudySchedule(blocks,date=dayKey()){
  if(!Array.isArray(blocks)||!blocks.length)throw new Error('AI 沒有提供可套用的排程。');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<dayKey())throw new Error('排程日期無效或已經過去。');
  const preferences=getStudyPlanPreferences(),enforcePlannerChoices=date===preferences.date&&preferences.taskIds.length>0,selectedIds=new Set(preferences.taskIds),allowedWindows=date===preferences.date?preferences.windows:[];
  const occupied=[...eventsOn(date).map(e=>({start:clockMinutes(e.start),end:clockMinutes(e.end)})),...state.studyBlocks.filter(b=>b.date===date&&b.status!=='skipped').map(b=>({start:clockMinutes(b.start),end:clockMinutes(b.end)+b.breakMinutes}))],created=[],errors=[];
  for(const item of blocks){
    const task=taskById(String(item.taskId||'')),start=String(item.start||''),end=String(item.end||'');
    if(!task||task.taskType!=='study'||task.done||(enforcePlannerChoices&&!selectedIds.has(task.id))||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)){errors.push('有一項排程資料不完整，或未勾選該任務');continue;}
    const from=clockMinutes(start),to=clockMinutes(end),now=new Date().getHours()*60+new Date().getMinutes();
    const withinAvailability=!allowedWindows.length||allowedWindows.some(window=>from>=clockMinutes(window.start)&&to<=clockMinutes(window.end));
    if(to<=from||to-from>180||(date===dayKey()&&from<now)||!withinAvailability||occupied.some(x=>from<x.end&&to>x.start)){errors.push(`${task.title} 時段已過、不在可用時段、太長或與行程重疊`);continue;}
    const breakMinutes=Math.max(0,Math.min(60,Number(item.breakMinutes)||0)),block={id:uid(),date,start,end,taskId:task.id,title:task.title,status:'planned',breakMinutes};
    created.push(block);occupied.push({start:from,end:to+breakMinutes});occupied.sort((a,b)=>a.start-b.start);
  }
  if(!created.length)throw new Error(errors[0]||'沒有可套用的排程。');
  state.studyBlocks.push(...created);$('#studyScheduleDate').value=date;persist();renderAll();showPage('studyplans');toast(`已套用 AI 建議，新增 ${created.length} 段讀書排程。`);
  return {created:created.length,skipped:errors.length,errors};
}
function startStudyBlock(id){
  const block=state.studyBlocks.find(b=>b.id===id),task=taskById(block?.taskId);if(!block||!task)return;
  if(timer.startedAt){showPage('focus');toast('先暫停目前的計時，再開始這段讀書。');return;}
  const minutes=Math.max(1,clockMinutes(block.end)-clockMinutes(block.start));timer={mode:'countdown',remaining:minutes*60,countUpSeconds:0,startedAt:null,originalMinutes:minutes,taskId:task.id,studyBlockId:block.id,segmentStartedAt:null,segmentElapsedSeconds:0,lastTickAt:null};block.status='in-progress';saveTimerLocal();persist();renderAll();showPage('focus');toggleTimer();
}
function checkStudyReminders(){
  const now=new Date(),key=dayKey(now),current=now.getHours()*60+now.getMinutes();
  for(const block of state.studyBlocks){if(block.date!==key||block.status!=='planned'||clockMinutes(block.start)>current||block.remindedAt)continue;if(taskById(block.taskId)?.done){block.status='skipped';persist();continue;}block.remindedAt=new Date().toISOString();persist();const message=`讀書時間到了：${block.title}`;toast(message);if('Notification'in window&&Notification.permission==='granted')new Notification('拾光 StudyFlow',{body:message});}
}
function renderStudyTaskTemplates(){
  const list=$('#studyTemplateList');if(!list)return;
  list.innerHTML=state.settings.studyTaskTemplates.length?state.settings.studyTaskTemplates.map(t=>`<div class="course-row"><span>${esc(t.title)} <small class="muted">約 ${t.estimatedMinutes} 分鐘</small></span><span class="study-template-actions"><button class="mini-action" type="button" data-edit-study-template="${esc(t.id)}">編輯</button><button class="mini-action" type="button" data-delete-study-template="${esc(t.id)}">移除</button></span></div>`).join(''):'<div class="empty-state">尚未新增常用讀書小任務。</div>';
}
function renderLedgerCategories(rows){
  const sums=new Map();for(const row of rows)if(row.type==='expense')sums.set(row.category,(sums.get(row.category)||0)+row.amount);
  const entries=[...sums.entries()].sort((a,b)=>b[1]-a[1]),max=Math.max(1,...entries.map(([,amount])=>amount));
  $('#ledgerCategoryBreakdown').innerHTML=entries.length?entries.map(([name,amount])=>`<div class="category-row"><span>${esc(name)}</span><span class="category-track"><span style="width:${Math.max(4,amount/max*100)}%"></span></span><span class="category-total">${formatMoney(amount)}</span></div>`).join(''):'<p class="hint">這個月還沒有支出紀錄。</p>';
}
function renderLedger(){
  const monthInput=$('#ledgerMonth'),list=$('#ledgerEntriesList');if(!monthInput||!list)return;
  if(!monthInput.value)monthInput.value=dayKey().slice(0,7);
  const month=monthInput.value,rows=state.ledgerEntries.filter(item=>item.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)),income=rows.filter(row=>row.type==='income').reduce((sum,row)=>sum+row.amount,0),expense=rows.filter(row=>row.type==='expense').reduce((sum,row)=>sum+row.amount,0);
  $('#ledgerIncomeTotal').textContent=formatMoney(income);$('#ledgerExpenseTotal').textContent=formatMoney(expense);$('#ledgerBalance').textContent=formatMoney(income-expense);$('#ledgerMonthLabel').textContent=month;
  renderLedgerCategories(rows);
  renderLedgerPresets();
  list.innerHTML=rows.length?rows.map(row=>`<article class="ledger-row"><span class="ledger-type ${row.type}">${row.type==='income'?'收入':'支出'}</span><div class="ledger-copy"><b>${esc(row.category)}${row.note?` · ${esc(row.note)}`:''}</b><small>${esc(row.date)}</small></div><strong class="${row.type}">${row.type==='income'?'+':'−'}${formatMoney(row.amount)}</strong><div class="ledger-actions"><button class="mini-action" type="button" data-ledger-edit="${esc(row.id)}">編輯</button><button class="mini-action" type="button" data-ledger-delete="${esc(row.id)}">刪除</button></div></article>`).join(''):'<div class="empty-state">這個月還沒有記帳資料，新增第一筆收入或支出吧。</div>';
}
function updateLedgerCategoryOptions(type,selected=''){
  const select=$('#ledgerCategory'),categories=type==='income'?ledgerIncomeCategories:ledgerExpenseCategories;
  select.innerHTML=categories.map(category=>`<option value="${esc(category)}">${esc(category)}</option>`).join('');
  if(selected&&categories.includes(selected))select.value=selected;
}
function resetLedgerForm(){const form=$('#ledgerForm');form.reset();$('#ledgerEntryId').value='';$('#ledgerDate').value=dayKey();$('#ledgerType').value='expense';updateLedgerCategoryOptions('expense');$('#ledgerSaveButton').textContent='新增紀錄';$('#ledgerCancelEdit').hidden=true;clearLedgerSelection();}
function saveLedgerEntry(event){
  event.preventDefault();const form=event.currentTarget,id=$('#ledgerEntryId').value,type=$('#ledgerType').value,amount=Number($('#ledgerAmount').value),date=$('#ledgerDate').value;
  if(!Number.isFinite(amount)||amount<=0){toast('請輸入大於 0 的金額。');return;}
  const item={id:id||uid(),date,type:type==='income'?'income':'expense',amount:Math.round(amount*100)/100,category:$('#ledgerCategory').value||'其他',note:$('#ledgerNote').value.trim()};
  const index=state.ledgerEntries.findIndex(row=>row.id===id);if(index>=0)state.ledgerEntries[index]=item;else state.ledgerEntries.push(item);
  $('#ledgerMonth').value=date.slice(0,7);persist();resetLedgerForm();renderAll();toast(index>=0?'記帳紀錄已更新。':'記帳紀錄已新增。');
}
function editLedgerEntry(id){const row=state.ledgerEntries.find(item=>item.id===id);if(!row)return;clearLedgerSelection();$('#ledgerEntryId').value=row.id;$('#ledgerType').value=row.type;updateLedgerCategoryOptions(row.type,row.category);$('#ledgerAmount').value=row.amount;$('#ledgerDate').value=row.date;$('#ledgerNote').value=row.note;$('#ledgerSaveButton').textContent='儲存修改';$('#ledgerCancelEdit').hidden=false;$('#ledgerAmount').focus();}
function renderLedgerPresets(){
  const presets=state.settings.ledgerPresets||[],type=$('#ledgerType')?.value||'expense',category=$('#ledgerCategory')?.value||'';
  const selected=presets.find(item=>item.id===selectedLedgerPresetId);
  if(selected&&(type!=='expense'||selected.category!==category))clearLedgerSelection({clearAutofill:true});
  const quickPresets=type==='expense'?presets.filter(item=>item.category===category):[];
  $('#ledgerQuickPresets').innerHTML=quickPresets.length?quickPresets.map(item=>`<button class="ledger-preset-chip ${selectedLedgerPresetId===item.id?'selected':''}" type="button" data-ledger-preset="${esc(item.id)}"><strong>${esc(item.title)}</strong><small>${item.items.length?`${item.items.length} 個品項`:'直接輸入金額'}</small></button>`).join(''):type==='income'?'<p class="hint">收入不需要選店家，直接輸入金額與備註即可。</p>':`<p class="hint">「${esc(category)}」還沒有常用店家，按「管理」新增。</p>`;
  const restaurantSelect=$('#ledgerMenuRestaurant'),prior=restaurantSelect.value;
  restaurantSelect.innerHTML=presets.map(item=>`<option value="${esc(item.id)}">${esc(item.title)}</option>`).join('');
  restaurantSelect.value=presets.some(item=>item.id===prior)?prior:(presets[0]?.id||'');
  if(selectedLedgerPresetId&&!presets.some(item=>item.id===selectedLedgerPresetId))clearLedgerSelection();
  $('#ledgerPresetList').innerHTML=presets.length?presets.map(item=>`<article class="ledger-restaurant-settings"><div class="ledger-preset-row"><span><strong>${esc(item.title)}</strong><small>${esc(item.category)} · ${item.items.length} 個品項</small></span><div><button class="mini-action" type="button" data-ledger-item-add="${esc(item.id)}">＋ 品項</button><button class="mini-action" type="button" data-ledger-preset-edit="${esc(item.id)}">編輯店家</button><button class="mini-action" type="button" data-ledger-preset-delete="${esc(item.id)}">刪除</button></div></div><div class="ledger-menu-item-list">${item.items.length?item.items.map(product=>`<div class="ledger-menu-item-row"><span>${esc(product.title)}<strong>${formatMoney(product.amount)}</strong></span><div><button class="mini-action" type="button" data-ledger-item-edit="${esc(item.id)}" data-item-id="${esc(product.id)}">編輯</button><button class="mini-action" type="button" data-ledger-item-delete="${esc(item.id)}" data-item-id="${esc(product.id)}">刪除</button></div></div>`).join(''):'<p class="hint">還沒有品項。</p>'}</div></article>`).join(''):'<p class="hint">還沒有常用店家。</p>';
  renderLedgerMenuPicker();
}
function renderLedgerMenuPicker(){
  const picker=$('#ledgerMenuPicker'),restaurant=state.settings.ledgerPresets.find(item=>item.id===selectedLedgerPresetId);
  if(!restaurant){picker.hidden=true;return;}
  picker.hidden=false;$('#ledgerSelectedRestaurantTitle').textContent=restaurant.title;
  selectedLedgerItemQuantities=new Map([...selectedLedgerItemQuantities].filter(([id,quantity])=>quantity>0&&restaurant.items.some(item=>item.id===id)));
  const selected=restaurant.items.filter(item=>(selectedLedgerItemQuantities.get(item.id)||0)>0),total=selected.reduce((sum,item)=>sum+item.amount*selectedLedgerItemQuantities.get(item.id),0);
  $('#ledgerMenuSearchWrap').hidden=!restaurant.items.length;renderLedgerMenuItems(restaurant);
  $('#ledgerMenuSummary').textContent=selected.length?`已選 ${selected.map(item=>`${item.title}${selectedLedgerItemQuantities.get(item.id)>1?` ×${selectedLedgerItemQuantities.get(item.id)}`:''}`).join('、')}；合計 ${formatMoney(total)}`:restaurant.items.length?'點品項卡即可加入；再按一次可增加數量。金額會自動加總。':'這筆支出可直接在上方輸入總金額；要記水費、電費等明細時，按「管理」新增品項。';
  $('#ledgerType').value='expense';updateLedgerCategoryOptions('expense',restaurant.category);$('#ledgerAmount').value=total||'';$('#ledgerNote').value=selected.length?`${restaurant.title}：${selected.map(item=>`${item.title}${selectedLedgerItemQuantities.get(item.id)>1?` ×${selectedLedgerItemQuantities.get(item.id)}`:''}`).join('、')}`:restaurant.title;
}
function renderLedgerMenuItems(restaurant){
  const query=($('#ledgerMenuSearch')?.value||'').trim().toLocaleLowerCase(),items=restaurant.items.filter(item=>!query||item.title.toLocaleLowerCase().includes(query));
  $('#ledgerMenuItems').innerHTML=items.length?items.map(item=>{const quantity=selectedLedgerItemQuantities.get(item.id)||0;return `<div class="ledger-menu-choice ${quantity?'selected':''}"><button type="button" class="ledger-menu-add" data-ledger-qty="${esc(item.id)}" data-delta="1" aria-label="${quantity?'再加入':'加入'}${esc(item.title)}，${formatMoney(item.amount)}"><span><strong>${esc(item.title)}</strong><small>${formatMoney(item.amount)}</small></span><b>${quantity?`已選 ${quantity} 份`:'＋ 加入'}</b></button>${quantity?`<button type="button" class="ledger-menu-remove" data-ledger-qty="${esc(item.id)}" data-delta="-1" aria-label="減少${esc(item.title)}數量">−</button>`:''}</div>`}).join(''):restaurant.items.length?'<p class="hint">沒有符合的品項。可清除搜尋，或到「管理」新增品項。</p>':'<p class="hint">可直接在上方輸入總金額；如果想分開記水費、電費等項目，按上方「管理」新增品項和金額。</p>';
}
function clearLedgerSelection({clearAutofill=false}={}){
  const restaurant=state.settings.ledgerPresets.find(item=>item.id===selectedLedgerPresetId);
  if(clearAutofill&&restaurant){
    const selected=restaurant.items.filter(item=>(selectedLedgerItemQuantities.get(item.id)||0)>0),total=selected.reduce((sum,item)=>sum+item.amount*selectedLedgerItemQuantities.get(item.id),0),note=$('#ledgerNote').value;
    if(note===restaurant.title||note.startsWith(`${restaurant.title}：`))$('#ledgerNote').value='';
    if(selected.length&&Number($('#ledgerAmount').value)===total)$('#ledgerAmount').value='';
  }
  selectedLedgerPresetId='';selectedLedgerItemQuantities.clear();$('#ledgerMenuSearch').value='';$('#ledgerMenuPicker').hidden=true;$$('.ledger-preset-chip').forEach(button=>button.classList.remove('selected'));
}
function selectLedgerPreset(id){const item=state.settings.ledgerPresets.find(preset=>preset.id===id);if(!item)return;if($('#ledgerEntryId').value){resetLedgerForm();updateLedgerCategoryOptions('expense',item.category);}selectedLedgerPresetId=item.id;selectedLedgerItemQuantities.clear();$('#ledgerMenuSearch').value='';$('#ledgerType').value='expense';renderLedgerPresets();if(!item.items.length)$('#ledgerAmount').focus();}
function resetLedgerPresetForm(){const form=$('#ledgerPresetForm');form.reset();$('#ledgerPresetId').value='';const category=$('#ledgerCategory').value;$('#ledgerPresetCategory').value=$('#ledgerType').value==='expense'&&ledgerExpenseCategories.includes(category)?category:'餐飲';$('#ledgerPresetSave').textContent='新增店家';$('#ledgerPresetCancel').hidden=true;}
function saveLedgerPreset(event){
  event.preventDefault();const id=$('#ledgerPresetId').value,title=$('#ledgerPresetTitle').value.trim(),category=$('#ledgerPresetCategory').value||'餐飲';
  if(!title){toast('請輸入店家名稱。');return;}
  if((state.settings.ledgerPresets||[]).some(item=>item.id!==id&&item.title.toLocaleLowerCase()===title.toLocaleLowerCase())){toast('已有相同名稱的店家。');return;}
  const old=state.settings.ledgerPresets.find(item=>item.id===id),preset={id:id||uid(),title,category,items:old?.items||[]};
  const index=state.settings.ledgerPresets.findIndex(item=>item.id===id);if(index>=0)state.settings.ledgerPresets[index]=preset;else state.settings.ledgerPresets.push(preset);
  persist();renderAll();resetLedgerPresetForm();toast(index>=0?'店家資料已更新。':'店家已新增。');
}
function editLedgerPreset(id){const item=state.settings.ledgerPresets.find(preset=>preset.id===id);if(!item)return;$('#ledgerPresetId').value=item.id;$('#ledgerPresetTitle').value=item.title;$('#ledgerPresetCategory').value=item.category;$('#ledgerPresetSave').textContent='儲存店家';$('#ledgerPresetCancel').hidden=false;$('#ledgerPresetTitle').focus();}
function resetLedgerMenuItemForm(){const form=$('#ledgerMenuItemForm');form.reset();$('#ledgerMenuItemId').value='';$('#ledgerMenuItemSave').textContent='新增品項';}
function editLedgerMenuItem(restaurantId,itemId=''){
  resetLedgerMenuItemForm();const restaurant=state.settings.ledgerPresets.find(item=>item.id===restaurantId),product=restaurant?.items.find(item=>item.id===itemId);if(!restaurant)return;
  $('#ledgerMenuRestaurant').value=restaurant.id;$('#ledgerMenuItemId').value=product?.id||'';$('#ledgerMenuItemTitle').value=product?.title||'';$('#ledgerMenuItemAmount').value=product?.amount||'';$('#ledgerMenuItemSave').textContent=product?'儲存品項':'新增品項';$('#ledgerMenuItemForm').hidden=false;$('#ledgerMenuItemTitle').focus();
}
function saveLedgerMenuItem(event){
  event.preventDefault();const restaurant=state.settings.ledgerPresets.find(item=>item.id===$('#ledgerMenuRestaurant').value),id=$('#ledgerMenuItemId').value,title=$('#ledgerMenuItemTitle').value.trim(),amount=Number($('#ledgerMenuItemAmount').value);
  if(!restaurant){toast('請先新增並選擇店家。');return;}if(!title||!Number.isFinite(amount)||amount<=0){toast('請輸入品項名稱和大於 0 的價格。');return;}
  if(restaurant.items.some(item=>item.id!==id&&item.title.toLocaleLowerCase()===title.toLocaleLowerCase())){toast('這家店已有同名品項。');return;}
  const product={id:id||uid(),title,amount:Math.round(amount*100)/100};
  for(const store of state.settings.ledgerPresets)store.items=store.items.filter(item=>item.id!==id);
  restaurant.items.push(product);persist();renderAll();resetLedgerMenuItemForm();$('#ledgerMenuItemForm').hidden=true;toast(id?'品項已更新。':'品項已新增。');
}
function createStudyPlan(event){
  event.preventDefault();const title=$('#studyPlanTitle').value.trim(),kind=$('#studyPlanKind').value,courseId=$('#studyPlanCourse').value,dueDate=$('#studyPlanDue').value;
  if(!title||!dueDate){toast('請填寫課業名稱與期限。');return;}
  if(dueDate<dayKey()){toast('期限請選今天或未來日期。');return;}
  const plan={id:uid(),title,kind,courseId,dueDate,createdAt:new Date().toISOString(),taskIds:[]};
  const stages=kind==='exam'?[['整理考試範圍',['列出考試章節','標出不熟的單元']],['複習重點章節',['完成一輪重點複習','記下仍有疑問的內容']],['練習題目並訂正',['完成一組練習題','整理錯題原因']],['考前總複習',['回顧重點與錯題','準備考試所需資料']]]:[['整理題目與資料',['確認報告要求','蒐集可信資料']],['建立報告大綱',['列出主要段落','安排論點順序']],['完成報告初稿',['先寫完主要內容','補上引用與例子']],['檢查並完成定稿',['檢查內容與格式','確認繳交檔案']]];
  const daysAhead=Math.max(0,Math.round((fromKey(dueDate)-fromKey(dayKey()))/86400000));
  stages.forEach((stage,index)=>{const task={id:uid(),taskType:'study',title:`${title}｜${stage[0]}`,studyPlanId:plan.id,due:dayKey(shiftDay(fromKey(dayKey()),Math.round(daysAhead*(index+1)/stages.length))),time:'',allDay:true,done:false,completedAt:'',courseId,category:kind==='exam'?'考試準備':'報告準備',estimatedMinutes:45,repeat:'none',steps:stage[1].map(text=>({text,done:false}))};state.tasks.push(task);plan.taskIds.push(task.id);});
  state.studyPlans.push(plan);$('#studyPlanForm').reset();$('#studyPlanDue').value='';persist();renderAll();toast('計畫已建立；四個步驟已排入任務清單與行事曆。');
}
function startStudyPlanTask(id){const task=taskById(id);if(!task)return;if(timer.startedAt){showPage('focus');toast('目前已有專注時段進行中，結束後再開始下一步。');return;}$('#focusTaskSelect').value=id;$('#focusTaskSelectPage').value=id;timer={mode:'countdown',remaining:25*60,countUpSeconds:0,startedAt:null,originalMinutes:25,taskId:id,segmentStartedAt:null,segmentElapsedSeconds:0,lastTickAt:null};saveTimerLocal();showPage('focus');toggleTimer();}
function renderSettings() {
  renderWidgetSettings();
  renderPetSettings();
  renderTaskTemplates();
  renderStudyTaskTemplates();
  const deleted=[...state.deletedTasks.map(t=>({type:'task',id:t.id,title:t.title,meta:t.due||'無期限'})),...state.deletedEvents.map(e=>({type:'event',id:e.id,title:e.title,meta:e.date}))];$('#recoveryBin').innerHTML=deleted.length?deleted.map(x=>`<div class="course-row"><span>${esc(x.title)}<small class="muted">${x.type==='task'?'任務':'行程'} · ${esc(x.meta)}</small></span><button class="mini-action" data-restore-${x.type}="${esc(x.id)}">還原</button></div>`).join(''):'<div class="empty-state">垃圾桶目前是空的。</div>';
}
function renderPetSettings() {
  const selected=state.settings.companionPet||'xiaoshi';
  const pets=[{id:'xiaoshi',name:'小拾',description:'陪你慢慢讀書、完成每一小步。',symbol:'拾',className:'xiaoshi'},{id:'feibi',name:'菲比啾比',description:'星光帽子與紫色眼眸的桌面夥伴。',symbol:'✦',className:'feibi'}];
  $('#petSelector').innerHTML=pets.map(pet=>`<label class="pet-choice ${selected===pet.id?'selected':''}"><input type="radio" name="companionPet" value="${pet.id}" ${selected===pet.id?'checked':''}><span class="pet-choice-avatar pet-avatar-${pet.className}" aria-hidden="true">${pet.symbol}</span><span class="pet-choice-copy"><strong>${pet.name}</strong><small>${pet.description}</small></span><span class="pet-choice-check" aria-hidden="true">✓</span></label>`).join('');
  $('#companionControls').innerHTML=`<label class="companion-toggle"><input type="checkbox" data-companion-visible ${state.settings.companionVisible?'checked':''}><span><strong>顯示桌面小助手</strong><small>關閉後不會顯示角色與對話泡泡。</small></span></label><label class="companion-toggle"><input type="checkbox" data-companion-motion ${state.settings.companionMotion?'checked':''}><span><strong>允許小助手活動</strong><small>關閉後角色會停在目前位置，不走動或觸發動作。</small></span></label>`;
  if(renderedCompanionPet!==selected){window.dispatchEvent(new CustomEvent('studyflow:pet-change',{detail:{pet:selected}}));renderedCompanionPet=selected;}
  if(renderedCompanionPosition!==state.settings.companionPosition){window.dispatchEvent(new CustomEvent('studyflow:pet-position-change',{detail:{position:state.settings.companionPosition}}));renderedCompanionPosition=state.settings.companionPosition;}
  if(renderedCompanionVisible!==state.settings.companionVisible){window.dispatchEvent(new CustomEvent('studyflow:pet-visibility-change',{detail:{visible:state.settings.companionVisible}}));renderedCompanionVisible=state.settings.companionVisible;}
  if(renderedCompanionMotion!==state.settings.companionMotion){window.dispatchEvent(new CustomEvent('studyflow:pet-motion-change',{detail:{enabled:state.settings.companionMotion}}));renderedCompanionMotion=state.settings.companionMotion;}
}
function renderRecoveryPanels() {
  $('#eventTrashCount').textContent=state.deletedEvents.length;
  $('#taskTrashCount').textContent=state.deletedTasks.length;
  $('#deletedEvents').innerHTML=state.deletedEvents.length?state.deletedEvents.slice().reverse().map(e=>`<article class="trash-row"><div class="trash-copy"><div class="trash-title">${esc(e.title)}</div><div class="trash-meta">${esc(e.date)} · ${esc(e.start)}–${esc(e.end)}${e.place?` · ${esc(e.place)}`:''}</div></div><button class="trash-restore" type="button" data-restore-event="${esc(e.id)}" aria-label="還原行程：${esc(e.title)}">還原</button></article>`).join(''):'<div class="trash-empty">行程垃圾桶目前是空的。</div>';
  $('#deletedTasks').innerHTML=state.deletedTasks.length?state.deletedTasks.slice().reverse().map(t=>`<article class="trash-row"><div class="trash-copy"><div class="trash-title">${esc(t.title)}</div><div class="trash-meta">${esc(t.due||'無期限')}${t.time?` · ${esc(t.time)}`:t.allDay?' · 全天':''}${t.done?' · 已完成':''}</div></div><button class="trash-restore" type="button" data-restore-task="${esc(t.id)}" aria-label="還原待辦：${esc(t.title)}">還原</button></article>`).join(''):'<div class="trash-empty">待辦垃圾桶目前是空的。</div>';
}
function showPage(name) { const section=$(`#page-${name}`); if(!section)return; $$('.page').forEach(p=>p.classList.toggle('active',p===section)); $$('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===name)); window.scrollTo({top:0,behavior:'smooth'}); if(name==='calendar')renderCalendar();if(name==='home')renderDashboard(); }
function renderTutorialStep(){
  const step=tutorialSteps[tutorialIndex],last=tutorialIndex===tutorialSteps.length-1;
  $('#tutorialStepCount').textContent=`第 ${tutorialIndex+1} 步，共 ${tutorialSteps.length} 步`;
  $('#tutorialStepEyebrow').textContent=step.eyebrow;
  $('#tutorialStepTitle').textContent=step.title;
  $('#tutorialStepBody').textContent=step.body;
  $('#tutorialStepTip').textContent=step.tip;
  $('#tutorialProgress').style.width=`${(tutorialIndex+1)/tutorialSteps.length*100}%`;
  $('#tutorialPrevious').disabled=tutorialIndex===0;
  $('#tutorialNext').textContent=last?'完成並開始調整':'下一步';
  $('#tutorialStepDots').innerHTML=tutorialSteps.map((item,index)=>`<button type="button" class="tutorial-dot ${index===tutorialIndex?'active':''}" data-tutorial-step="${index}" aria-label="第 ${index+1} 步：${item.title}" aria-current="${index===tutorialIndex?'step':'false'}"></button>`).join('');
  showTutorialTarget(step);
}
function clearTutorialHighlights(){ $$('.tutorial-highlight').forEach(element=>element.classList.remove('tutorial-highlight')); }
function showTutorialTarget(step){
  clearTutorialHighlights();
  if(tutorialStartedDashboardEdit&&!step.dashboardEditor){tutorialStartedDashboardEdit=false;cancelDashboardEdit();}
  if(step.dashboardEditor&&!dashboardEditing){beginDashboardEdit();tutorialStartedDashboardEdit=true;}
  showPage(step.page||'home');
  if(step.dashboardEditor){renderDashboard();renderSettings();}
  const targets=(step.targets||[]).map(selector=>$(selector)).filter(element=>element&&!element.hidden&&element.getClientRects().length&&element.closest('.page.active, #dashboardEditor, #page-home'));
  const first=targets[0];
  if(first)first.scrollIntoView({behavior:'smooth',block:'center',inline:'nearest'});
  requestAnimationFrame(()=>targets.forEach(element=>element.classList.add('tutorial-highlight')));
}
function openTutorial(){
  tutorialIndex=0;tutorialReturnFocus=document.activeElement;
  renderTutorialStep();$('#tutorialBackdrop').hidden=false;$('#tutorialNext').focus();
}
function closeTutorial({completed=true}={}){
  clearTutorialHighlights();tutorialStartedDashboardEdit=false;
  $('#tutorialBackdrop').hidden=true;
  if(completed&&!state.settings.onboardingCompleted){state.settings.onboardingCompleted=true;persist();}
  const target=tutorialReturnFocus instanceof HTMLElement&&tutorialReturnFocus.isConnected?tutorialReturnFocus:$('#openTutorial');
  target?.focus();
}
function finishTutorial(){closeTutorial();}
function maybeShowFirstRunTutorial(){
  if(!appInitialized||!authStateReady||!currentUser||state.settings.onboardingCompleted||!$('#tutorialBackdrop')?.hidden)return;
  window.setTimeout(()=>{if(appInitialized&&authStateReady&&currentUser&&!state.settings.onboardingCompleted&&$('#tutorialBackdrop').hidden)openTutorial();},350);
}
function signalAuthStateReady(){authStateReady=true;maybeShowFirstRunTutorial();}
window.addEventListener('studyflow:auth-ready',signalAuthStateReady);
function openModal(type,record=null) {
  const isTask=type==='task',isSession=type==='session',edit=!!record,form=$('#itemForm');
  $('#modalEyebrow').textContent=isTask?'任務與讀書計畫':isSession?'補上已投入的時間':'行程安排';
  $('#modalTitle').textContent=edit?(isTask?'編輯任務':isSession?'編輯時間紀錄':'編輯行程'):(isTask?'快速新增任務':isSession?'手動補記':'新增行程');
  const courseOptions='<option value="">不指定課程</option>'+state.courses.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  if(isTask){
    const t=record||{title:'',due:'',time:'',courseId:'',category:'',estimatedMinutes:'',repeat:'none',taskType:'todo',steps:[]};
    const templateOptions=(state.settings.taskTemplates||[]).map(item=>`<option value="${esc(item.id)}">${esc(item.title)}${item.repeat!=='none'?` · ${taskRepeatLabel(item.repeat)}`:' · 單次'}</option>`).join('');
    form.innerHTML=`<div class="form-field"><label for="itemTitle">任務名稱 *</label><input id="itemTitle" name="title" maxlength="100" required value="${esc(t.title)}" placeholder="例如：完成實驗報告"></div><div class="form-row"><div class="form-field"><label for="itemTaskType">任務類型</label><select id="itemTaskType" name="taskType"><option value="todo">一般待辦</option><option value="study">讀書任務</option></select></div><div class="form-field"><label for="itemDue">截止期限（選填）</label><input id="itemDue" name="due" type="date" value="${esc(t.due||'')}"></div></div><details class="task-advanced-options" ${edit?'open':''}><summary>更多設定（選填）</summary><div class="task-advanced-fields"><div class="form-field"><label for="taskTemplateSelect">一般待辦範本</label><select id="taskTemplateSelect"><option value="">選擇常用待辦</option>${templateOptions}</select></div><div class="form-field"><label for="itemTime">時間</label><input id="itemTime" name="time" type="time" value="${esc(t.time||'')}"></div><div class="form-row"><div class="form-field"><label for="itemCourse">科目</label><select id="itemCourse" name="courseId">${courseOptions}</select></div><div class="form-field"><label for="itemCategory">類別</label><select id="itemCategory" name="category">${taskCategoryOptions(t.category)}</select></div></div><div class="form-row"><div class="form-field"><label for="itemEstimate">預估分鐘</label><input id="itemEstimate" name="estimatedMinutes" type="number" min="0" max="1440" value="${esc(t.estimatedMinutes||'')}"></div><div class="form-field"><label for="itemRepeat">重複規則</label><select id="itemRepeat" name="repeat">${taskRepeatOptions(t.repeat||'none')}</select></div></div><div class="form-field"><label>拆解小步驟</label><div class="step-editor" id="stepEditor"></div><button type="button" class="add-inline" id="addStep">＋ 加一個小步驟</button></div></div></details><div class="form-actions"><button class="outline-button" type="button" data-cancel>取消</button><button class="primary-button" type="submit">${edit?'儲存':'建立任務'}</button></div>`;
    $('#itemTaskType').value=t.taskType||'todo';$('#itemCourse').value=t.courseId||'';$('#itemCategory').value=t.category||'';$('#itemRepeat').value=t.repeat||'none';$('#taskTemplateSelect').onchange=()=>{const template=state.settings.taskTemplates.find(item=>item.id===$('#taskTemplateSelect').value);if(!template)return;$('#itemTitle').value=template.title;$('#itemCategory').value=template.category;$('#itemRepeat').value=template.repeat;$('#itemEstimate').value=template.estimatedMinutes||'';};renderStepEditor(record?.steps||[]);$('#addStep').onclick=()=>addStepField('');$('#itemTitle').addEventListener('blur',()=>{if($('.task-advanced-options').open&&!$('#stepEditor').children.length&&$('#itemTitle').value.trim())suggestSteps($('#itemTitle').value.trim()).forEach(addStepField)});
  }else if(isSession){
    const x=record||{durationMinutes:25,date:dayKey(),taskId:'',note:'手動補記'};const choices=state.tasks.map(t=>`<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('');
    form.innerHTML=`<div class="form-row"><div class="form-field"><label for="sessionMinutes">投入分鐘 *</label><input id="sessionMinutes" name="minutes" type="number" min="1" max="600" required value="${esc(x.durationMinutes)}"></div><div class="form-field"><label for="sessionDate">日期</label><input id="sessionDate" name="date" type="date" required value="${esc(x.date||dayKey())}"></div></div><div class="form-field"><label for="sessionTask">關聯任務（選填）</label><select id="sessionTask" name="taskId"><option value="">自主學習</option>${choices}</select></div><div class="form-field"><label for="sessionNote">備註（選填）</label><input id="sessionNote" name="note" maxlength="100" value="${esc(x.note||'')}"></div><div class="form-actions"><button class="outline-button" type="button" data-cancel>取消</button><button class="primary-button" type="submit">${edit?'儲存紀錄':'儲存紀錄'}</button></div>`;
    $('#sessionTask').value=x.taskId||'';
  }else{
    const e=record||{title:'',date:dayKey(selectedDate),start:'09:00',end:'10:00',courseId:'',place:'',repeat:'none'};
    form.innerHTML=`<div class="form-field"><label for="itemTitle">行程名稱 *</label><input id="itemTitle" name="title" maxlength="100" required value="${esc(e.title)}" placeholder="例如：微積分課程"></div><div class="form-row"><div class="form-field"><label for="itemDue">日期 *</label><input id="itemDue" name="date" type="date" required value="${esc(e.date||dayKey(selectedDate))}"></div><div class="form-field"><label for="itemCourse">課程</label><select id="itemCourse" name="courseId">${courseOptions}</select></div></div><div class="form-row"><div class="form-field"><label for="itemStart">開始時間</label><input id="itemStart" name="start" type="time" required value="${esc(e.start)}"></div><div class="form-field"><label for="itemEnd">結束時間</label><input id="itemEnd" name="end" type="time" required value="${esc(e.end)}"></div></div><div class="form-row"><div class="form-field"><label for="itemPlace">地點或備註</label><input id="itemPlace" name="place" maxlength="80" value="${esc(e.place||'')}"></div><div class="form-field"><label for="itemRepeat">重複規則</label><select id="itemRepeat" name="repeat"><option value="none">單次</option><option value="weekly">每週</option><option value="monthly">每月</option></select></div></div><div class="form-actions"><button class="outline-button" type="button" data-cancel>取消</button><button class="primary-button" type="submit">${edit?'儲存':'建立行程'}</button></div>`;
    $('#itemCourse').value=e.courseId||'';$('#itemRepeat').value=e.repeat||'none';
  }
  form.dataset.type=type;form.dataset.recordId=record?.id||'';modalInitialSnapshot=modalFormSnapshot(form);$('#modalBackdrop').hidden=false;const focusTarget=$('#itemTitle')||$('#sessionMinutes');focusTarget?.focus();
}
function modalFormSnapshot(form=$('#itemForm')){return JSON.stringify([...form.querySelectorAll('input,select,textarea')].map((element,index)=>[element.name||element.id||`field-${index}`,element.type||element.tagName,element.type==='checkbox'||element.type==='radio'?element.checked:element.multiple?[...element.selectedOptions].map(option=>option.value):element.value]));}
function renderStepEditor(steps) { const box=$('#stepEditor');box.innerHTML='';steps.forEach(s=>addStepField(s.text,s.done)); }
function taskCategoryOptions(selected=''){const values=[...new Set([...taskCategories,...state.tasks.map(t=>t.category),...(state.settings.taskTemplates||[]).map(t=>t.category),selected].filter(Boolean))];return '<option value="">選擇類別</option>'+values.map(value=>`<option value="${esc(value)}">${esc(value)}</option>`).join('');}
function taskRepeatOptions(selected='none'){return `<option value="none" ${selected==='none'?'selected':''}>不重複（單次任務）</option><option value="daily" ${selected==='daily'?'selected':''}>每日</option><option value="weekly" ${selected==='weekly'?'selected':''}>每週</option><option value="monthly" ${selected==='monthly'?'selected':''}>每月</option>`;}
function taskRepeatLabel(repeat){return({daily:'每日重複',weekly:'每週重複',monthly:'每月重複'})[repeat]||'不重複';}
function addStepField(text='',done=false) { const row=document.createElement('div');row.className='step-edit-row';row.innerHTML=`<input value="${esc(text)}" maxlength="140" placeholder="一個容易開始的小步驟"><button type="button" aria-label="移除小步驟">×</button>`;row.querySelector('button').onclick=()=>row.remove();$('#stepEditor').append(row); }
function suggestSteps(title) { if(/章|節|讀/.test(title))return [`找到「${title}」的範圍`,`讀一小段並標記重點`,`寫下 3 個記得的概念`]; if(/報告|作業|專題/.test(title))return ['整理需求與資料','完成一個初稿段落','檢查並列出下一步'];return []; }
function closeModal({force=false}={}) { const form=$('#itemForm'),changed=modalFormSnapshot(form)!==modalInitialSnapshot;if(!force&&changed){const message='表單有尚未儲存的變更，確定要離開嗎？';if(!confirm(message))return false;}$('#modalBackdrop').hidden=true;form.reset();modalInitialSnapshot='';return true; }
function saveItem(event) {
  event.preventDefault();const form=event.currentTarget,data=new FormData(form),type=form.dataset.type,id=form.dataset.recordId;
  if(type==='session'){const minutes=Number(data.get('minutes'));if(!Number.isInteger(minutes)||minutes<1||minutes>600){toast('請輸入 1 到 600 分鐘。');return;}const old=state.sessions.find(x=>x.id===id),task=taskById(String(data.get('taskId')||''));const item={...(old||{}),id:old?.id||uid(),durationMinutes:minutes,date:String(data.get('date')||dayKey()),taskId:task?.id||'',courseId:task?.courseId||'',category:task?.category||'自主學習',note:String(data.get('note')||'手動補記'),startedAt:old?.startedAt||''};if(old)state.sessions[state.sessions.indexOf(old)]=item;else state.sessions.push(item);persist();renderAll();closeModal({force:true});toast(old?'時間紀錄已更新。':'時間紀錄已儲存。');return;}
  if(type==='task'){const title=String(data.get('title')||'').trim();if(!title)return;const steps=$$('.step-edit-row input',$('#stepEditor')).map(i=>i.value.trim()).filter(Boolean).map(text=>({text,done:false}));const old=state.tasks.find(t=>t.id===id);const item={...(old||{}),id:old?.id||uid(),taskType:String(data.get('taskType')||'todo'),seriesId:old?.seriesId||(data.get('repeat')!=='none'?uid():''),title,due:String(data.get('due')||''),time:String(data.get('time')||''),courseId:String(data.get('courseId')||''),category:String(data.get('category')||''),estimatedMinutes:Number(data.get('estimatedMinutes'))||0,repeat:String(data.get('repeat')||'none'),steps,done:old?.done||false,completedAt:old?.completedAt||''};if(old)state.tasks[state.tasks.indexOf(old)]=item;else state.tasks.push(item);
  }else{const title=String(data.get('title')||'').trim();if(!title)return;if(data.get('end')<=data.get('start')){toast('結束時間要晚於開始時間。');return;}const old=state.events.find(e=>e.id===id);const item={id:old?.id||uid(),title,date:String(data.get('date')),start:String(data.get('start')),end:String(data.get('end')),courseId:String(data.get('courseId')||''),place:String(data.get('place')||''),repeat:String(data.get('repeat')||'none'),color:old?.color||palette[state.events.length%palette.length]};if(old)state.events[state.events.indexOf(old)]=item;else state.events.push(item);selectedDate=fromKey(item.date);calendarCursor=new Date(selectedDate);}
  persist();renderAll();closeModal({force:true});toast(type==='task'?'任務已記下。':'行程已加入。');
}
function advanceRepeat(t) { if(!t.done||t.repeat==='none')return;const baseKey=t.due&&t.due>dayKey()?t.due:dayKey(),next=new Date(`${baseKey}T12:00:00`);if(t.repeat==='daily')next.setDate(next.getDate()+1);else if(t.repeat==='weekly')next.setDate(next.getDate()+7);else next.setMonth(next.getMonth()+1);if(t.seriesId&&state.tasks.some(x=>x.seriesId===t.seriesId&&x.due===dayKey(next)))return;state.tasks.push({...t,id:uid(),seriesId:t.seriesId||uid(),due:dayKey(next),done:false,completedAt:'',steps:t.steps.map(s=>({text:s.text,done:false}))});}
function announceTaskCompletion(task) { window.dispatchEvent(new CustomEvent('studyflow:task-completed',{detail:{title:task.title}})); }
function toggleTask(id) { const t=taskById(id);if(!t)return;t.done=!t.done;t.completedAt=t.done?new Date().toISOString():'';if(t.steps.length)t.steps.forEach(s=>s.done=t.done);if(t.done)announceTaskCompletion(t);advanceRepeat(t);persist();renderAll();toast(t.done?'完成一項任務，做得很好。':'已更新任務狀態。');}
function toggleStep(id,index,checked) { const t=taskById(id);if(!t||!t.steps[index])return;const wasDone=t.done;t.steps[index].done=checked;if(t.steps.length&&t.steps.every(s=>s.done)){t.done=true;t.completedAt=new Date().toISOString();if(!wasDone)announceTaskCompletion(t);advanceRepeat(t);}else if(!t.steps.every(s=>s.done)){t.done=false;t.completedAt='';}persist();renderAll();if(t.done)toast('小步驟完成，做得很好。');}
function deleteTask(id) { const i=state.tasks.findIndex(t=>t.id===id);if(i<0)return;state.deletedTasks.push(state.tasks.splice(i,1)[0]);persist();renderAll();toast('任務已移至垃圾桶，可於設定中還原或匯出資料。'); }
function deleteEvent(id) { const i=state.events.findIndex(e=>e.id===id);if(i<0)return;state.deletedEvents.push(state.events.splice(i,1)[0]);persist();renderAll();toast('行程已移至垃圾桶。'); }
function moveCalendar(delta) { if(currentView==='week')calendarCursor=shiftDay(calendarCursor,delta*7);else calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()+delta,1,12);renderCalendar(); }
function createSession({durationMinutes,taskId='',date=dayKey(),note='',startedAt=new Date().toISOString()}) {
  if(!durationMinutes)return;
  const t=taskById(taskId),startDate=new Date(startedAt),validStart=Number.isNaN(startDate.getTime())?new Date():startDate,minutes=Math.max(1,Math.round(durationMinutes)),sessionId=uid();
  state.sessions.push({id:sessionId,date:date||dayKey(validStart),startedAt:validStart.toISOString(),durationMinutes:minutes,taskId:taskId||'',courseId:t?.courseId||'',category:t?.category||'自主學習',note});
  const startMinute=validStart.getHours()*60+validStart.getMinutes();
  state.timeEntries.push({id:uid(),date:dayKey(validStart),activityId:'focus-session',title:t?.title||'專注時段',startMinute,durationMinutes:Math.min(minutes,1440-startMinute),color:state.courses.find(c=>c.id===t?.courseId)?.color||'#70a98f'});
  persist();renderAll();toast(`已記錄 ${minutes} 分鐘專注時間，並更新時間軸。`);
}
let timerInterval=null;
let focusAudioContext=null;
let focusAlarmInterval=null,focusAlarmActive=false,focusLockActive=false,focusWakeLock=null,focusAlarmNotification=null,focusRestInterval=null,focusRestRemaining=0;
function playFocusChime(){
  try{focusAudioContext=focusAudioContext||new (window.AudioContext||window.webkitAudioContext)();if(focusAudioContext.state==='suspended')focusAudioContext.resume();const now=focusAudioContext.currentTime;[660,880,990,880,660,880,990,880,660,880,990,880].forEach((hz,i)=>{const oscillator=focusAudioContext.createOscillator(),gain=focusAudioContext.createGain(),start=now+i*.24;oscillator.frequency.value=hz;oscillator.type='sine';gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.2,start+.025);gain.gain.exponentialRampToValueAtTime(.0001,start+.2);oscillator.connect(gain);gain.connect(focusAudioContext.destination);oscillator.start(start);oscillator.stop(start+.21);});if(navigator.vibrate)navigator.vibrate([180,100,180,100,360]);}catch(error){console.warn('Focus chime unavailable',error);}
}
function startFocusAlarm(title='專注時間完成',body='休息一下，再繼續下一步。'){
  stopFocusAlarm();focusAlarmActive=true;playFocusChime();if(state.settings.timerAlarmMode==='repeat')focusAlarmInterval=setInterval(playFocusChime,3400);
  if('Notification'in window&&Notification.permission==='granted'){try{focusAlarmNotification=new Notification(title,{body,tag:'studyflow-focus-alarm'});}catch(error){console.warn('Focus notification unavailable',error);}}renderFocus();
}
function stopFocusAlarm(){if(focusAlarmInterval){clearInterval(focusAlarmInterval);focusAlarmInterval=null;}if(focusAlarmActive&&navigator.vibrate)navigator.vibrate(0);focusAlarmNotification?.close();focusAlarmNotification=null;focusAlarmActive=false;renderFocus();}
async function requestFocusWakeLock(){if(!('wakeLock'in navigator)){toast('此瀏覽器不支援螢幕常亮；專注遮罩仍可使用。');return false;}try{const lock=await navigator.wakeLock.request('screen');focusWakeLock=lock;lock.addEventListener('release',()=>{if(focusWakeLock===lock)focusWakeLock=null;});if(!focusLockActive){await releaseFocusWakeLock();return false;}return true;}catch(error){console.warn('Screen wake lock unavailable',error);toast('瀏覽器未允許螢幕常亮；專注遮罩仍可使用。');return false;}}
async function releaseFocusWakeLock(){const lock=focusWakeLock;focusWakeLock=null;try{await lock?.release();}catch{}}
async function activateFocusLock(){if(!timer.startedAt){toast('請先開始專注計時，再啟動專注鎖定。');return;}focusLockActive=true;$('#focusLockOverlay').hidden=false;await requestFocusWakeLock();renderFocus();}
function showFocusUnlockDialog(){if($('#focusUnlockDialog').showModal)$('#focusUnlockDialog').showModal();else if(confirm('解鎖並暫停專注？目前投入會先記錄。'))confirmFocusUnlock();}
function confirmFocusUnlock(){
  const breakMinutes=Math.max(1,Number($('#focusBreakMinutes').value)||5);$('#focusUnlockDialog').close?.();
  if(timer.startedAt)toggleTimer();focusLockActive=false;$('#focusLockOverlay').hidden=true;void releaseFocusWakeLock();
  focusRestRemaining=breakMinutes*60;clearInterval(focusRestInterval);focusRestInterval=setInterval(()=>{focusRestRemaining=Math.max(0,focusRestRemaining-1);renderFocus();if(focusRestRemaining<=0){clearInterval(focusRestInterval);focusRestInterval=null;startFocusAlarm('休息時間結束','準備好時可重新鎖定並繼續計時。');if($('#focusRestDialog').showModal)$('#focusRestDialog').showModal();}},1000);renderFocus();toast(`已暫停並記錄專注，開始休息 ${breakMinutes} 分鐘。`);
}
function timerTick() {
  if(!timer.startedAt)return;
  const now=Date.now(),elapsed=Math.max(0,(now-(timer.lastTickAt||now))/1000);if(timer.mode==='stopwatch')timer.countUpSeconds=(timer.countUpSeconds||0)+elapsed;else timer.remaining=Math.max(0,timer.remaining-elapsed);timer.segmentElapsedSeconds=(timer.segmentElapsedSeconds||0)+elapsed;timer.lastTickAt=now;renderFocus();
  if(timer.mode!=='stopwatch'&&timer.remaining<=0){
    clearInterval(timerInterval);timerInterval=null;const taskId=timer.taskId,startedAt=timer.segmentStartedAt||new Date(now-(timer.segmentElapsedSeconds||0)*1000).toISOString(),duration=Math.max(1,Math.round((timer.segmentElapsedSeconds||timer.originalMinutes*60)/60));
    const studyBlockId=timer.studyBlockId;state.studyBlocks.forEach(block=>{if((studyBlockId?block.id===studyBlockId:block.taskId===taskId&&block.status==='in-progress')&&block.status==='in-progress')block.status='done';});
    timer={mode:'countdown',remaining:25*60,countUpSeconds:0,startedAt:null,originalMinutes:25,taskId:'',studyBlockId:'',segmentStartedAt:null,segmentElapsedSeconds:0,lastTickAt:null};localStorage.removeItem('studyFlow:activeTimer');if(focusLockActive){focusLockActive=false;$('#focusLockOverlay').hidden=true;void releaseFocusWakeLock();}startFocusAlarm('專注時間完成',taskById(taskId)?.title||'休息一下，再繼續下一步。');
    createSession({durationMinutes:duration,taskId,startedAt,note:'計時完成'});$('#focusStatus').textContent='這一段完成了，可以休息一下。';$('#focusPageStatus').textContent='這一段完成了，可以休息一下。';
  }else saveTimerLocal();
}
function saveTimerLocal() { localStorage.setItem('studyFlow:activeTimer',JSON.stringify(timer)); }
function toggleTimer() {
  if(timer.startedAt){
    const now=Date.now(),elapsed=Math.max(0,(now-(timer.lastTickAt||now))/1000);if(timer.mode==='stopwatch')timer.countUpSeconds=(timer.countUpSeconds||0)+elapsed;else timer.remaining=Math.max(0,timer.remaining-elapsed);timer.segmentElapsedSeconds=(timer.segmentElapsedSeconds||0)+elapsed;timer.startedAt=null;timer.lastTickAt=null;clearInterval(timerInterval);timerInterval=null;
    const studyBlockId=timer.studyBlockId;if(studyBlockId){const block=state.studyBlocks.find(item=>item.id===studyBlockId);if(block?.status==='in-progress')block.status='planned';}
    if(timer.segmentElapsedSeconds>=1){const minutes=Math.max(1,Math.round(timer.segmentElapsedSeconds/60));createSession({durationMinutes:minutes,taskId:timer.taskId,startedAt:timer.segmentStartedAt||new Date(now-timer.segmentElapsedSeconds*1000).toISOString(),note:'已暫停／中斷'});}
    timer.studyBlockId='';timer.segmentStartedAt=null;timer.segmentElapsedSeconds=0;saveTimerLocal();persist();$('#focusStatus').textContent='已記錄這段投入時間；準備好時可以繼續。';$('#focusPageStatus').textContent='這段已記錄，可繼續或重設。';renderFocus();return;
  }
  if(timer.remaining<=0)timer.remaining=timer.originalMinutes*60;
  timer.taskId=$('#focusTaskSelect').value||$('#focusTaskSelectPage').value||timer.taskId;const now=Date.now();timer.startedAt=new Date(now).toISOString();timer.segmentStartedAt=timer.startedAt;timer.segmentElapsedSeconds=0;timer.lastTickAt=now;
  try{focusAudioContext=focusAudioContext||new (window.AudioContext||window.webkitAudioContext)();focusAudioContext.resume?.();}catch{}
  timerInterval=setInterval(timerTick,1000);saveTimerLocal();$('#focusStatus').textContent=timer.mode==='stopwatch'?'正向計時中，按暫停可保存目前投入。':'現在只做眼前的一小步。';$('#focusPageStatus').textContent=timer.mode==='stopwatch'?'正向計時中；暫停或重設時會保存投入時間。':'專注中，完成或暫停時會保存這段專注紀錄。';renderFocus();
}
function resetTimer() { if(timer.startedAt)toggleTimer();clearInterval(timerInterval);timerInterval=null;stopFocusAlarm();timer={mode:'countdown',remaining:25*60,countUpSeconds:0,startedAt:null,originalMinutes:25,taskId:'',studyBlockId:'',segmentStartedAt:null,segmentElapsedSeconds:0,lastTickAt:null};localStorage.removeItem('studyFlow:activeTimer');renderFocus(); }
function setTimerMode(mode){
  if(timer.startedAt||!['countdown','stopwatch'].includes(mode))return false;
  if(timer.mode===mode)return true;
  timer.mode=mode;timer.countUpSeconds=0;timer.segmentElapsedSeconds=0;timer.segmentStartedAt=null;timer.studyBlockId='';timer.remaining=(timer.originalMinutes||25)*60;timer.lastTickAt=null;saveTimerLocal();renderFocus();return true;
}
function setTimerPreset(minutes) { if(timer.startedAt||!Number.isInteger(minutes)||minutes<1||minutes>180)return false;timer={mode:'countdown',remaining:minutes*60,countUpSeconds:0,startedAt:null,originalMinutes:minutes,taskId:$('#focusTaskSelect').value||$('#focusTaskSelectPage').value||'',studyBlockId:'',segmentStartedAt:null,segmentElapsedSeconds:0,lastTickAt:null};renderFocus();return true; }
function manualLog() { openModal('session'); }
function importOldSnapshot(scope) { const suffix=scope==='unscoped'?'':`:${scope}`;const read=(base)=>{try{return JSON.parse(localStorage.getItem(base+suffix)||'[]')}catch{return[]}};const old={events:read('dailyPlannerEventsV2'),deletedEvents:read('dailyPlannerDeletedEventsV1'),tasks:read('dailyPlannerTasksV2'),deletedTasks:read('dailyPlannerDeletedTasksV1')};const count=old.events.length+old.deletedEvents.length+old.tasks.length+old.deletedTasks.length;if(!count){toast('找不到可匯入的舊版資料。');return;}if(!confirm(`找到 ${old.events.length+old.deletedEvents.length} 筆行程、${old.tasks.length+old.deletedTasks.length} 筆任務。要複製到新版嗎？舊資料不會刪除。`))return;const converted=normalize({events:[...state.events,...old.events],deletedEvents:[...state.deletedEvents,...old.deletedEvents],tasks:[...state.tasks,...old.tasks],deletedTasks:[...state.deletedTasks,...old.deletedTasks],sessions:state.sessions,timeEntries:state.timeEntries,screenTimeRecords:state.screenTimeRecords,screenTimeReflections:state.screenTimeReflections,studyPlans:state.studyPlans,studyBlocks:state.studyBlocks,ledgerEntries:state.ledgerEntries,courses:state.courses,settings:state.settings});state=converted;persist();renderAll();toast('舊版資料已複製。');$('#legacyImportList').innerHTML='';}
function scanLegacy() { const groups=new Map();for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key)continue;const m=key.match(/^(dailyPlanner(?:Deleted)?(?:Events|Tasks)V[12]?)(?::(.*))?$/);if(!m)continue;const scope=m[2]||'unscoped';if(!groups.has(scope))groups.set(scope,{events:[],deletedEvents:[],tasks:[],deletedTasks:[]});let g=groups.get(scope);try{const values=JSON.parse(localStorage.getItem(key)||'[]');if(key.startsWith('dailyPlannerEvents'))g.events=values;if(key.startsWith('dailyPlannerDeletedEvents'))g.deletedEvents=values;if(key.startsWith('dailyPlannerTasks'))g.tasks=values;if(key.startsWith('dailyPlannerDeletedTasks'))g.deletedTasks=values;}catch{}}
  const box=$('#legacyImportList');if(!groups.size){box.innerHTML='<div class="empty-state">沒有找到此瀏覽器中的舊版資料。若舊版使用不同網域，瀏覽器不會共用本機資料。</div>';return;}box.innerHTML='';let i=0;for(const [scope,g] of groups){const n=g.events.length+g.deletedEvents.length+g.tasks.length+g.deletedTasks.length;if(!n)continue;const row=document.createElement('div');row.className='legacy-source';row.innerHTML=`<span>舊版資料組 ${++i}<small>${g.events.length+g.deletedEvents.length} 筆行程 · ${g.tasks.length+g.deletedTasks.length} 筆任務</small></span><button class="outline-button">複製資料</button>`;row.querySelector('button').onclick=()=>importOldSnapshot(scope);box.append(row);}if(!box.children.length)box.innerHTML='<div class="empty-state">找到的舊版資料是空的。</div>';
}
function initEvents() {
  document.addEventListener('click',e=>{const page=e.target.closest('[data-page]');if(page)showPage(page.dataset.page);});
  $('#openTutorial').onclick=()=>openTutorial();
  $('#tutorialNext').onclick=()=>{if(tutorialIndex===tutorialSteps.length-1)finishTutorial();else{tutorialIndex++;renderTutorialStep();$('#tutorialNext').focus();}};
  $('#tutorialPrevious').onclick=()=>{if(tutorialIndex>0){tutorialIndex--;renderTutorialStep();$('#tutorialPrevious').focus();}};
  $('#tutorialSkip').onclick=$('#tutorialClose').onclick=()=>closeTutorial();
  $('#tutorialBackdrop').addEventListener('click',e=>{if(e.target===e.currentTarget){closeTutorial();return;}const step=e.target.closest('[data-tutorial-step]');if(step){tutorialIndex=Number(step.dataset.tutorialStep)||0;renderTutorialStep();$('#tutorialNext').focus();}});
  document.addEventListener('keydown',e=>{if($('#tutorialBackdrop').hidden)return;if(e.key==='Escape'){closeTutorial();return;}if(e.key==='ArrowRight'&&tutorialIndex<tutorialSteps.length-1){tutorialIndex++;renderTutorialStep();}if(e.key==='ArrowLeft'&&tutorialIndex>0){tutorialIndex--;renderTutorialStep();}});
  $('#studyPlanForm').addEventListener('submit',createStudyPlan);$('#studyPlanDue').min=dayKey();
  $('#studyTaskForm').addEventListener('submit',createStudyTasks);
  const tomorrow=dayKey(shiftDay(fromKey(dayKey()),1));$('#studyScheduleDate').value=tomorrow;$('#studyScheduleDate').onchange=renderStudySchedule;$('#buildStudySchedule').onclick=buildStudySchedule;$('#selectNearTermStudyTasks').onclick=selectNearTermStudyTasks;
  $('#studyScheduleCourseOptions').addEventListener('change',e=>{const box=e.target.closest('[data-plan-course]');if(!box)return;if(!plannerSelectedCourseIds)plannerSelectedCourseIds=new Set();if(box.checked)plannerSelectedCourseIds.add(box.dataset.planCourse);else plannerSelectedCourseIds.delete(box.dataset.planCourse);renderStudyScheduleOptions();});
  $('#studyScheduleTaskOptions').addEventListener('change',e=>{const box=e.target.closest('[data-schedule-task]');if(!box)return;if(box.checked)plannerSelectedTaskIds.add(box.value);else plannerSelectedTaskIds.delete(box.value);});
  $('#studyAvailabilityAllDay').addEventListener('change',e=>{if(e.target.checked)$$('[data-plan-window]').forEach(box=>box.checked=false);});
  $$('[data-plan-window]').forEach(box=>box.addEventListener('change',()=>{if(box.checked)$('#studyAvailabilityAllDay').checked=false;}));
  $('#discussStudySchedule').onclick=()=>{const preferences=getStudyPlanPreferences();if(!preferences.taskIds.length){toast('先勾選要完成的讀書任務。');return;}if(!preferences.windows.length){toast('選全天彈性，或至少勾一個可讀書時段。');return;}if(!window.studyFlowOpenAssistantWithPrompt){toast('AI 小幫手尚未載入，請稍後再試。');return;}window.studyFlowOpenAssistantWithPrompt(`請和我討論並規劃 ${preferences.date} 的讀書行程。只安排我勾選的讀書任務，請依我選的可用時段安排，並把我本週選擇的改進方案轉成實際可做的小步驟，先說明建議理由再提供可套用的排程。`);};
  const enableNotifications=async()=>{if(!('Notification'in window)){toast('這個瀏覽器不支援桌面通知；頁面開啟時仍會播放提醒聲。');return;}const permission=await Notification.requestPermission();const label=permission==='granted'?'已開啟桌面提醒':'啟用結束通知';['#studyNotificationButton','#timerNotificationButton','#timerNotificationButtonPage'].forEach(selector=>{const button=$(selector);if(button)button.textContent=label;});toast(permission==='granted'?'計時結束與排程到點時會顯示桌面通知。':'尚未允許瀏覽器通知；計時結束仍會在頁面播放提醒聲。');};
  ['#studyNotificationButton','#timerNotificationButton','#timerNotificationButtonPage'].forEach(selector=>{const button=$(selector);if(button)button.onclick=enableNotifications;});
  $('#studyScheduleList').addEventListener('click',e=>{const start=e.target.closest('[data-start-study-block]'),remove=e.target.closest('[data-delete-study-block]');if(start){startStudyBlock(start.dataset.startStudyBlock);return;}if(remove){state.studyBlocks=state.studyBlocks.filter(b=>b.id!==remove.dataset.deleteStudyBlock);persist();renderAll();}});
  $('#studyTemplateForm').addEventListener('submit',e=>{e.preventDefault();const id=$('#studyTemplateId').value,title=$('#studyTemplateName').value.trim(),estimatedMinutes=Number($('#studyTemplateMinutes').value)||30;if(!title)return;if(state.settings.studyTaskTemplates.some(t=>t.id!==id&&t.title.toLocaleLowerCase()===title.toLocaleLowerCase())){toast('這個讀書小任務已經存在。');return;}const item={id:id||uid(),title,estimatedMinutes};if(id){const index=state.settings.studyTaskTemplates.findIndex(t=>t.id===id);if(index>=0)state.settings.studyTaskTemplates[index]=item;else state.settings.studyTaskTemplates.push(item);}else state.settings.studyTaskTemplates.push(item);$('#studyTemplateForm').reset();$('#studyTemplateId').value='';$('#studyTemplateMinutes').value=30;$('#studyTemplateSave').textContent='新增';$('#studyTemplateCancel').hidden=true;persist();renderAll();toast(id?'常用讀書小任務已更新。':'常用讀書小任務已新增。');});
  $('#studyTemplateCancel').onclick=()=>{ $('#studyTemplateForm').reset();$('#studyTemplateId').value='';$('#studyTemplateMinutes').value=30;$('#studyTemplateSave').textContent='新增';$('#studyTemplateCancel').hidden=true;};
  $('#studyTemplateList').addEventListener('click',e=>{const edit=e.target.closest('[data-edit-study-template]'),remove=e.target.closest('[data-delete-study-template]');if(edit){const item=state.settings.studyTaskTemplates.find(t=>t.id===edit.dataset.editStudyTemplate);if(!item)return;$('#studyTemplateId').value=item.id;$('#studyTemplateName').value=item.title;$('#studyTemplateMinutes').value=item.estimatedMinutes;$('#studyTemplateSave').textContent='儲存修改';$('#studyTemplateCancel').hidden=false;$('#studyTemplateName').focus();return;}if(remove){state.settings.studyTaskTemplates=state.settings.studyTaskTemplates.filter(t=>t.id!==remove.dataset.deleteStudyTemplate);persist();renderAll();}});
  $('#studyPlanList').addEventListener('click',e=>{const focus=e.target.closest('[data-study-plan-focus]'),remove=e.target.closest('[data-study-plan-delete]');if(focus){startStudyPlanTask(focus.dataset.studyPlanFocus);return;}if(remove){const plan=state.studyPlans.find(item=>item.id===remove.dataset.studyPlanDelete);if(!plan||!confirm(`移除計畫「${plan.title}」？已建立的任務會保留在任務清單。`))return;state.studyPlans=state.studyPlans.filter(item=>item.id!==plan.id);state.tasks.forEach(task=>{if(task.studyPlanId===plan.id)task.studyPlanId='';});persist();renderAll();toast('課業計畫已移除，任務仍保留。');}});
  $('#ledgerPresetCategory').innerHTML=ledgerExpenseCategories.map(category=>`<option value="${esc(category)}">${esc(category)}</option>`).join('');
  $('#ledgerForm').addEventListener('submit',saveLedgerEntry);$('#ledgerMonth').addEventListener('change',renderLedger);$('#ledgerType').addEventListener('change',e=>{updateLedgerCategoryOptions(e.target.value);renderLedgerPresets();});$('#ledgerCategory').addEventListener('change',renderLedgerPresets);$('#ledgerCancelEdit').onclick=resetLedgerForm;resetLedgerForm();
  $('#ledgerPresetForm').addEventListener('submit',saveLedgerPreset);$('#ledgerPresetCancel').onclick=resetLedgerPresetForm;
  $('#ledgerMenuItemForm').addEventListener('submit',saveLedgerMenuItem);$('#ledgerMenuItemCancel').onclick=()=>{$('#ledgerMenuItemForm').hidden=true;resetLedgerMenuItemForm();};
  $('#ledgerPresetToggle').onclick=()=>{const manager=$('#ledgerPresetManager');manager.hidden=!manager.hidden;$('#ledgerPresetToggle').setAttribute('aria-expanded',String(!manager.hidden));$('#ledgerPresetToggle').textContent=manager.hidden?'管理':'完成';if(!manager.hidden)$('#ledgerPresetTitle').focus();};
  $('#ledgerQuickPresets').addEventListener('click',e=>{const button=e.target.closest('[data-ledger-preset]');if(button)selectLedgerPreset(button.dataset.ledgerPreset);});
  $('#ledgerClearRestaurant').onclick=()=>{clearLedgerSelection();$('#ledgerAmount').value='';$('#ledgerNote').value='';};
  $('#ledgerMenuItems').addEventListener('click',e=>{const button=e.target.closest('[data-ledger-qty]');if(!button)return;const id=button.dataset.ledgerQty,current=selectedLedgerItemQuantities.get(id)||0,next=Math.max(0,Math.min(99,current+Number(button.dataset.delta)));if(next)selectedLedgerItemQuantities.set(id,next);else selectedLedgerItemQuantities.delete(id);renderLedgerMenuPicker();});
  $('#ledgerMenuSearch').addEventListener('input',()=>{const restaurant=state.settings.ledgerPresets.find(item=>item.id===selectedLedgerPresetId);if(restaurant)renderLedgerMenuItems(restaurant);});
  $('#ledgerPresetList').addEventListener('click',e=>{
    const edit=e.target.closest('[data-ledger-preset-edit]'),remove=e.target.closest('[data-ledger-preset-delete]'),addItem=e.target.closest('[data-ledger-item-add]'),editItem=e.target.closest('[data-ledger-item-edit]'),deleteItem=e.target.closest('[data-ledger-item-delete]');
    if(addItem){editLedgerMenuItem(addItem.dataset.ledgerItemAdd);return;}
    if(editItem){editLedgerMenuItem(editItem.dataset.ledgerItemEdit,editItem.dataset.itemId);return;}
    if(deleteItem){const store=state.settings.ledgerPresets.find(item=>item.id===deleteItem.dataset.ledgerItemDelete),id=deleteItem.dataset.itemId;if(!store||!confirm('刪除這個菜單品項？'))return;store.items=store.items.filter(item=>item.id!==id);selectedLedgerItemQuantities.delete(id);persist();renderAll();toast('品項已刪除。');return;}
    if(edit){editLedgerPreset(edit.dataset.ledgerPresetEdit);return;}
    if(remove){const item=state.settings.ledgerPresets.find(preset=>preset.id===remove.dataset.ledgerPresetDelete);if(!item||!confirm(`刪除店家「${item.title}」與其菜單品項？`))return;state.settings.ledgerPresets=state.settings.ledgerPresets.filter(preset=>preset.id!==item.id);if(selectedLedgerPresetId===item.id)clearLedgerSelection();persist();renderAll();toast('店家已刪除。');}
  });
  $('#ledgerEntriesList').addEventListener('click',e=>{const edit=e.target.closest('[data-ledger-edit]'),remove=e.target.closest('[data-ledger-delete]');if(edit){editLedgerEntry(edit.dataset.ledgerEdit);return;}if(remove){const item=state.ledgerEntries.find(row=>row.id===remove.dataset.ledgerDelete);if(!item||!confirm('刪除此筆記帳紀錄？'))return;state.ledgerEntries=state.ledgerEntries.filter(row=>row.id!==item.id);persist();renderAll();toast('記帳紀錄已刪除。');}});
  $('#timeTimelinePrev').onclick=()=>{timelineDate=dayKey(shiftDay(fromKey(timelineDate),-1));renderTimeTimeline();};
  $('#timeTimelineNext').onclick=()=>{timelineDate=dayKey(shiftDay(fromKey(timelineDate),1));renderTimeTimeline();};
  $('#timeTimelineToday').onclick=()=>{timelineDate=dayKey();renderTimeTimeline();};
  $('#timeTimelineDate').onchange=e=>{if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value))timelineDate=e.target.value;renderTimeTimeline();};
  $('#timeTimelineSyncScreenTime').onclick=syncScreenTimeToTimeline;
  $('#timeActivityForm').onsubmit=e=>{e.preventDefault();const input=$('#timeActivityName'),name=input.value.trim();if(!name)return;if(state.settings.timeActivities.some(item=>item.name.toLowerCase()===name.toLowerCase())){toast('這個活動已經在清單裡。');return;}const activity={id:uid(),name,color:palette[state.settings.timeActivities.length%palette.length]};state.settings.timeActivities.push(activity);input.value='';persist();renderAll();};
  $('#timeActivityShelf').addEventListener('click',e=>{if(Date.now()<suppressTimeActivityClickUntil)return;const chip=e.target.closest('[data-time-activity]');if(chip)addTimelineEntry(chip.dataset.timeActivity);});
  $('#timeTimelineTrack').addEventListener('click',e=>{const remove=e.target.closest('[data-time-delete]');if(!remove)return;state.timeEntries=state.timeEntries.filter(item=>item.id!==remove.dataset.timeDelete);persist();renderAll();});
  $('#timeActivityShelf').addEventListener('pointerdown',e=>{const chip=e.target.closest('[data-time-activity]');if(!chip||e.button!==0)return;e.preventDefault();timePointerAction={type:'create',activityId:chip.dataset.timeActivity,pointerId:e.pointerId,x:e.clientX,y:e.clientY,moved:false};});
  $('#timeTimelineTrack').addEventListener('pointerdown',e=>{const resize=e.target.closest('[data-time-resize]'),entryEl=e.target.closest('[data-time-entry]');if(!entryEl||e.button!==0||e.target.closest('[data-time-delete]'))return;const entry=state.timeEntries.find(item=>item.id===entryEl.dataset.timeEntry);if(!entry)return;e.preventDefault();timePointerAction={type:resize?'resize':'move',id:entry.id,pointerId:e.pointerId,y:e.clientY,startY:e.clientY,startMinute:entry.startMinute,startDuration:entry.durationMinutes};});
  document.addEventListener('pointermove',e=>{const action=timePointerAction;if(!action||action.pointerId!==e.pointerId)return;if(action.type==='create'){if(Math.hypot(e.clientX-action.x,e.clientY-action.y)>8)action.moved=true;return;}const entry=state.timeEntries.find(item=>item.id===action.id);if(!entry)return;const delta=Math.round((e.clientY-action.startY)/15)*15;if(action.type==='move'){entry.startMinute=Math.max(0,Math.min(1440-entry.durationMinutes,action.startMinute+delta));}else{const next=timelineEntries().filter(item=>item.id!==entry.id&&item.startMinute>=action.startMinute).sort((a,b)=>a.startMinute-b.startMinute)[0],max=next?next.startMinute-action.startMinute:1440-action.startMinute;entry.durationMinutes=Math.max(15,Math.min(max,action.startDuration+delta));}renderTimeTimeline();});
  const finishTimePointer=e=>{const action=timePointerAction;if(!action||action.pointerId!==e.pointerId)return;timePointerAction=null;suppressTimeActivityClickUntil=Date.now()+500;if(action.type==='create'){if(action.moved&&timelinePointerInBounds(e.clientX,e.clientY))addTimelineEntry(action.activityId,pointerTimelineMinute(e.clientY));else if(!action.moved)addTimelineEntry(action.activityId);return;}const entry=state.timeEntries.find(item=>item.id===action.id);if(!entry)return;if(action.type==='move'){const free=nearestFreeTime(entry.startMinute,entry.durationMinutes,entry.id);if(free===null)entry.startMinute=action.startMinute;else entry.startMinute=free;}persist();renderAll();};
  document.addEventListener('pointerup',finishTimePointer);document.addEventListener('pointercancel',finishTimePointer);
  $('#quickTask').onclick=$('#homeAddTask').onclick=$('#addTodoTaskInline').onclick=$('#tasksAddButton').onclick=$('#calendarAddTask').onclick=()=>openModal('task');
  $('#addStudyTaskInline').onclick=()=>showPage('studyplans');
  $('#quickFocus').onclick=()=>{showPage('focus');if(!timer.startedAt)toggleTimer();};$('#addWeeklyClassButton').onclick=()=>{openModal('event');$('#itemRepeat').value='weekly';$('#itemTitle').placeholder='例如：微積分課程';};$('#addEventButton').onclick=$('#addEventInline').onclick=()=>openModal('event');
  $('#modalClose').onclick=closeModal;$('#modalBackdrop').addEventListener('click',e=>{if(e.target.id==='modalBackdrop')closeModal()});$('#itemForm').addEventListener('submit',saveItem);$('#itemForm').addEventListener('click',e=>{if(e.target.matches('[data-cancel]'))closeModal();});
  $('#calendarPrev').onclick=()=>moveCalendar(-1);$('#calendarNext').onclick=()=>moveCalendar(1);$('#calendarToday').onclick=()=>{calendarCursor=new Date();selectedDate=new Date();renderCalendar();};
  $$('.calendar-switch button').forEach(b=>b.onclick=()=>{currentView=b.dataset.view;state.settings.calendarView=currentView;$$('.calendar-switch button').forEach(x=>x.classList.toggle('selected',x===b));persist();renderCalendar();});
  $('#calendarGrid').addEventListener('click',e=>{const b=e.target.closest('[data-select-date]');if(!b)return;selectedDate=fromKey(b.dataset.selectDate);renderCalendar();});
  $('#timerStart').onclick=$('#timerStartPage').onclick=toggleTimer;$('#timerReset').onclick=$('#timerResetPage').onclick=resetTimer;
  $$('[data-timer-alarm-mode]').forEach(select=>select.addEventListener('change',()=>{state.settings.timerAlarmMode=select.value==='repeat'?'repeat':'single';$$('[data-timer-alarm-mode]').forEach(other=>other.value=state.settings.timerAlarmMode);persist();if(focusAlarmActive){if(focusAlarmInterval)clearInterval(focusAlarmInterval);focusAlarmInterval=state.settings.timerAlarmMode==='repeat'?setInterval(playFocusChime,3400):null;}toast(state.settings.timerAlarmMode==='repeat'?'計時結束會持續響到你按「停止提示音」。':'計時結束會播放一次提示音。');}));
  $$('[data-stop-focus-alarm]').forEach(button=>button.onclick=stopFocusAlarm);
  $$('[data-focus-lock-start]').forEach(button=>button.onclick=activateFocusLock);
  $('#focusLockUnlock').onclick=showFocusUnlockDialog;$('#focusUnlockCancel').onclick=()=>$('#focusUnlockDialog').close();$('#focusUnlockConfirm').onclick=confirmFocusUnlock;
  $('#focusRestDismiss').onclick=()=>{$('#focusRestDialog').close();stopFocusAlarm();};
  $('#focusRelockResume').onclick=()=>{$('#focusRestDialog').close();stopFocusAlarm();clearInterval(focusRestInterval);focusRestInterval=null;focusRestRemaining=0;if(!timer.startedAt)toggleTimer();void activateFocusLock();renderFocus();};
  document.addEventListener('visibilitychange',()=>{if(focusLockActive&&!document.hidden&&!focusWakeLock)void requestFocusWakeLock();});
  $$('[data-timer-mode]').forEach(button=>button.addEventListener('click',()=>{if(!setTimerMode(button.dataset.timerMode))toast(timer.startedAt?'請先暫停目前的專注時段，再切換計時模式。':'無法切換計時模式。');}));
  $$('.timer-presets button[data-minutes]').forEach(button=>button.addEventListener('click',()=>{if(!setTimerPreset(Number(button.dataset.minutes)))toast(timer.startedAt?'請先暫停目前的專注時段，再更改時間。':'專注時間請介於 1 到 180 分鐘。');else $$('.timer-custom-form').forEach(form=>form.hidden=true);}));
  $$('[data-custom-toggle]').forEach(button=>button.addEventListener('click',()=>{if(timer.startedAt){toast('請先暫停目前的專注時段，再更改時間。');return;}const form=button.closest('.timer-presets').querySelector('[data-timer-custom-form]');form.hidden=!form.hidden;if(!form.hidden)form.querySelector('[data-custom-minutes]').focus();}));
  $$('[data-timer-custom-form]').forEach(form=>form.addEventListener('submit',event=>{event.preventDefault();const minutes=Number(form.querySelector('[data-custom-minutes]').value);if(!Number.isInteger(minutes)||minutes<1||minutes>180){toast('請輸入 1 到 180 之間的整數分鐘。');return;}if(!setTimerPreset(minutes)){toast('請先暫停目前的專注時段，再更改時間。');return;}form.hidden=true;}));
  $('#focusTaskSelect').onchange=$('#focusTaskSelectPage').onchange=e=>{timer.taskId=e.target.value;$('#focusTaskSelect').value=timer.taskId;$('#focusTaskSelectPage').value=timer.taskId;saveTimerLocal();};
  $('#manualLogButton').onclick=manualLog;
  $('#analysisRange').onchange=renderAnalytics;
  $('#screenTimeImage').addEventListener('change',e=>{const file=e.target.files?.[0],preview=$('#screenTimePreview');if(screenTimePreviewUrl)URL.revokeObjectURL(screenTimePreviewUrl);screenTimePreviewUrl='';preview.removeAttribute('src');preview.hidden=true;$('#screenTimeRecognize').disabled=!file;$('#screenTimeImportStatus').textContent='';if($('#screenTimeReview')){$('#screenTimeReview').hidden=true;$('#screenTimeReview').innerHTML='';}if(file){screenTimePreviewUrl=URL.createObjectURL(file);preview.src=screenTimePreviewUrl;preview.hidden=false;}});
  $('#screenTimeRecognize').onclick=recognizeScreenTimeScreenshot;
  $('#screenTimeManualEntry').onclick=()=>{screenTimeDraft=[];screenTimeDraftHourly=[];$('#screenTimeImportStatus').textContent='可逐項輸入 App 名稱與每小時使用分鐘數。';renderScreenTimeReview({date:dayKey(),apps:[],hourlyUsage:[]});};
  $('#screenTimeRecords').addEventListener('click',e=>{const edit=e.target.closest('[data-screen-time-edit]'),remove=e.target.closest('[data-screen-time-delete]');if(edit){const record=state.screenTimeRecords.find(item=>item.id===edit.dataset.screenTimeEdit);if(record){screenTimeDraft=record.apps.map(app=>({...app}));screenTimeDraftHourly=record.hourlyUsage.map(item=>({...item}));renderScreenTimeReview(record);$('#screenTimeReview').scrollIntoView({behavior:'smooth',block:'nearest'});}return;}if(remove){const record=state.screenTimeRecords.find(item=>item.id===remove.dataset.screenTimeDelete);if(!record||!confirm(`刪除 ${record.date} 的螢幕使用時間紀錄？`))return;state.screenTimeRecords=state.screenTimeRecords.filter(item=>item.id!==record.id);persist();renderAll();}});
  $('#screenTimeReview').addEventListener('click',e=>{if(e.target.closest('[data-screen-time-add]')){const current=readScreenTimeReview();current.apps.push({name:'',durationMinutes:30});renderScreenTimeReview(current);const fields=$$('.screen-time-app-row',$('#screenTimeReview'));fields.at(-1)?.querySelector('[data-screen-time-name]')?.focus();return;}const remove=e.target.closest('[data-screen-time-remove]');if(remove){remove.closest('.screen-time-app-row').remove();return;}if(e.target.closest('[data-screen-time-save]')){saveScreenTimeRecord();return;}if(e.target.closest('[data-screen-time-cancel]')){$('#screenTimeReview').hidden=true;$('#screenTimeReview').innerHTML='';screenTimeDraft=[];return;}});
  $('#screenTimeWeeklyReview').addEventListener('click',e=>{const choice=e.target.closest('[data-reflection-kind]');if(choice){const selected=!choice.classList.contains('selected');choice.classList.toggle('selected',selected);choice.setAttribute('aria-pressed',String(selected));return;}const save=e.target.closest('[data-screen-time-save-reflection]');if(save){saveScreenTimeReflection(save.dataset.screenTimeSaveReflection);return;}const plan=e.target.closest('[data-screen-time-plan-reflection]');if(plan){const actions=$$('[data-reflection-kind="action"].selected',$('#screenTimeWeeklyReview'));if(!actions.length){toast('先選一個想嘗試的小改變。');return;}saveScreenTimeReflection(plan.dataset.screenTimePlanReflection);const tomorrow=dayKey(shiftDay(fromKey(dayKey()),1));$('#studyScheduleDate').value=tomorrow;renderStudySchedule();showPage('studyplans');requestAnimationFrame(()=>$('#page-studyplans .study-scheduler-card')?.scrollIntoView({behavior:'smooth',block:'start'}));toast('已儲存改進選擇並開啟明日讀書安排；選任務與時段後按「和 AI 討論」，再由你確認是否套用。網站不會自動監督完成情況。');}});
  $('#taskTypeFilter').onchange=renderTaskList;$('#taskCourseFilter').onchange=renderTaskList;$('#taskStatusFilter').onchange=renderTaskList;$('#taskSearch').oninput=renderTaskList;
  $('#courseForm').onsubmit=e=>{e.preventDefault();const name=$('#courseName').value.trim();if(!name)return;if(state.courses.some(c=>c.name.toLowerCase()===name.toLowerCase())){toast('這個課程已經新增過了。');return;}state.courses.push({id:uid(),name,color:palette[state.courses.length%palette.length]});$('#courseName').value='';persist();renderAll();};
  $('#taskTemplateForm').addEventListener('submit',saveTaskTemplate);$('#newTaskTemplate').onclick=()=>openTaskTemplateEditor();$('#taskTemplateCancel').onclick=resetTaskTemplateForm;
  $('#petSelector').addEventListener('change',e=>{const pet=e.target.closest('input[name="companionPet"]')?.value;if(!companionPetIds.includes(pet)||state.settings.companionPet===pet)return;state.settings.companionPet=pet;persist();renderPetSettings();toast(`桌面小助手已切換為${pet==='feibi'?'菲比啾比':'小拾'}。`);});
  $('#companionControls').addEventListener('change',e=>{const visible=e.target.closest('[data-companion-visible]'),motion=e.target.closest('[data-companion-motion]');if(!visible&&!motion)return;if(visible)state.settings.companionVisible=visible.checked;if(motion)state.settings.companionMotion=motion.checked;persist();renderPetSettings();});
  $('#taskTemplateList').addEventListener('click',e=>{const edit=e.target.closest('[data-edit-task-template]'),remove=e.target.closest('[data-delete-task-template]');if(edit){openTaskTemplateEditor(edit.dataset.editTaskTemplate);return;}if(remove){const id=remove.dataset.deleteTaskTemplate,template=state.settings.taskTemplates.find(item=>item.id===id);if(!template)return;state.settings.taskTemplates=state.settings.taskTemplates.filter(item=>item.id!==id);persist();renderSettings();resetTaskTemplateForm();toast('常用任務已刪除。');}});
  $('#editDashboard').onclick=()=>{beginDashboardEdit();renderDashboard();renderSettings();};
  $('#editTextBoxes').onclick=toggleTextBoxEditing;
  $('#saveDashboardEdit').onclick=saveDashboardEdit;$('#cancelDashboardEdit').onclick=cancelDashboardEdit;
  $('#widgetLibrarySearch').addEventListener('input',renderWidgetLibrary);
  $('#widgetLibrary').addEventListener('click',e=>{const button=e.target.closest('[data-library-add]');if(button){addDashboardItem(button.dataset.libraryAdd);renderDashboard();renderSettings();}});
  $('#widgetSettings').addEventListener('input',e=>{if(e.target.matches('[data-task-widget-font-size]')){const size=Math.max(10,Math.min(24,Math.round(Number(e.target.value)||13)));state.settings.taskWidgetFontSize=size;const widget=$('.widget[data-widget="tasks"]');if(widget)widget.style.setProperty('--task-widget-font-size',`${size}px`);const boxes=state.settings.widgetElementBoxes?.tasks||{};for(const [boxKey,box] of Object.entries(boxes)){if(!boxKey.endsWith('-title')||!box.fontSize)continue;delete box.fontSize;const target=findWidgetTextBox('tasks',boxKey);if(target)applyWidgetTextBoxStyle(target,'tasks',boxKey,state.settings);}const output=e.target.parentElement.querySelector('output');if(output)output.textContent=`${size}px`;persist();return;}const key=e.target.dataset.widgetContentScale;if(!key)return;const scale=Math.max(75,Math.min(150,Math.round(Number(e.target.value)/5)*5));state.settings.widgetContentScale[key]=scale;const content=$(`[data-widget-content="${key}"]`);if(content)content.style.zoom=String(scale/100);const output=e.target.parentElement.querySelector('output');if(output)output.textContent=`${scale}%`;persist();});
  $('#textBoxFontSize').addEventListener('input',e=>updateActiveTextBoxFontSize(e.target.value));
  $('#widgetSettings').addEventListener('input',e=>{const width=e.target.dataset.widgetWidth,height=e.target.dataset.widgetHeight,key=width||height;if(!key)return;beginDashboardEdit();const size={...activeDashboardLayout().widgetSizes[key]};if(width)size.w=Number(e.target.value);if(height)size.h=Number(e.target.value);const updated=updateWidgetSize(key,size);const output=e.target.parentElement.querySelector('output');if(output)output.textContent=width?`${updated.w}/12`:`${updated.h}px`;syncDashboardEditControls();});
  $('#widgetSettings').addEventListener('change',e=>{const key=e.target.dataset.widgetVisible;if(key){beginDashboardEdit();const layout=activeDashboardLayout();layout.hiddenWidgets=e.target.checked?layout.hiddenWidgets.filter(x=>x!==key):[...layout.hiddenWidgets,key];renderAll();return;}const lock=e.target.dataset.widgetLock;if(lock){beginDashboardEdit();const layout=activeDashboardLayout();layout.lockedWidgets=e.target.checked?[...new Set([...layout.lockedWidgets,lock])]:layout.lockedWidgets.filter(x=>x!==lock);renderDashboard();renderSettings();return;}if(e.target.matches('[data-widget-width],[data-widget-height]')){resolveDashboardCollisions(activeDashboardLayout());renderDashboard();renderSettings();}});
  $('#editorAppearanceWidgetSelect').addEventListener('change',e=>{selectedAppearanceWidgetKey=e.target.value;renderDashboardAppearanceEditor();});
  $('#dashboardAppearanceControls').addEventListener('input',e=>{const color=e.target.dataset.widgetColor,opacity=e.target.dataset.widgetOpacity,key=e.target.dataset.widgetKey;if(color&&key){updateWidgetStyle(key,{[color]:e.target.value},{refreshControls:false});return;}if(opacity&&selectedAppearanceWidgetKey){updateWidgetStyle(selectedAppearanceWidgetKey,{backgroundOpacity:Number(e.target.value)},{refreshControls:false});const output=e.target.parentElement.querySelector('output');if(output)output.textContent=`${e.target.value}%`;}});
  $('#dashboardAppearanceControls').addEventListener('change',async e=>{const key=e.target.dataset.widgetTheme,theme=key&&e.target.value;if(key){const preset=widgetPresetStyle(theme,key);updateWidgetStyle(key,{theme,...preset});renderDashboard();renderSettings();return;}const uploadKey=e.target.dataset.widgetBackgroundUpload,file=e.target.files?.[0];if(!uploadKey||!file)return;e.target.value='';try{const blob=await preparePhoto(file),oldDraft=widgetBackgroundDraftUrls.get(uploadKey);if(oldDraft)URL.revokeObjectURL(oldDraft);const previewUrl=URL.createObjectURL(blob);widgetBackgroundDraftBlobs.set(uploadKey,{blob,name:file.name});widgetBackgroundDraftUrls.set(uploadKey,previewUrl);updateWidgetStyle(uploadKey,{backgroundPhoto:true});renderDashboard();renderSettings();toast('背景照片已預覽；儲存版面後套用。');}catch(error){console.warn('Widget background upload failed',error);toast(error.message||'背景照片無法讀取，請再試一次。');}});
  $('#dashboardAppearanceControls').addEventListener('click',e=>{const clear=e.target.closest('[data-widget-background-clear]');if(clear){updateWidgetStyle(clear.dataset.widgetBackgroundClear,{backgroundPhoto:false});renderDashboard();renderSettings();toast('已移除欄位背景照片。');}});
  $('#widgetSettings').addEventListener('click',e=>{const b=e.target.closest('[data-widget-move]');if(!b)return;beginDashboardEdit();const layout=activeDashboardLayout(),i=layout.dashboardOrder.indexOf(b.dataset.widgetKey),j=b.dataset.widgetMove==='up'?i-1:i+1;if(j<0||j>=layout.dashboardOrder.length)return;[layout.dashboardOrder[i],layout.dashboardOrder[j]]=[layout.dashboardOrder[j],layout.dashboardOrder[i]];renderAll();});
  const dashboard=$('#dashboardGrid');
  dashboard.addEventListener('pointerdown',beginTextBoxPointer);
  document.addEventListener('pointermove',moveWidgetTextBox);document.addEventListener('pointerup',finishWidgetTextBoxPointer);document.addEventListener('pointercancel',finishWidgetTextBoxPointer);
  dashboard.addEventListener('pointerdown',e=>{
    if(!dashboardEditing)return;
    const drag=e.target.closest('[data-widget-drag]'),resize=e.target.closest('[data-widget-resize]'),spacerDrag=e.target.closest('[data-spacer-drag]'),spacerResize=e.target.closest('[data-spacer-resize]');if((!drag&&!resize&&!spacerDrag&&!spacerResize)||e.button!==0)return;
    if(spacerDrag||spacerResize){const id=(spacerDrag||spacerResize).dataset.spacerDrag||(spacerDrag||spacerResize).dataset.spacerResize,item=activeDashboardLayout().dashboardSpacers.find(s=>s.id===id);if(!item)return;e.preventDefault();widgetPointerAction={type:spacerDrag?'spacer-move':'spacer-resize',id,pointerId:e.pointerId,x:e.clientX,y:e.clientY,startX:item.x,startY:item.y,startW:item.w,startH:item.h};return;}
    const key=(drag||resize).dataset.widgetDrag||(drag||resize).dataset.widgetResize,widget=$(`.widget[data-widget="${key}"]`);if(!widget)return;
    e.preventDefault();
    const layout=activeDashboardLayout();if(drag&&(layout.lockedWidgets||[]).includes(key))return;const pos=layoutRect(layout,key),size=layout.widgetSizes[key],{column,gap}=dashboardColumnMetrics();
    const startPositions=JSON.parse(JSON.stringify(layout.widgetPositions));
    if(drag){const widgetRect=widget.getBoundingClientRect();widgetPointerAction={type:'move',widget,key,pointerId:e.pointerId,x:e.clientX,y:e.clientY,grabOffsetX:e.clientX-widgetRect.left,grabOffsetY:e.clientY-widgetRect.top,startX:pos.x,startY:pos.y,startPositions,column,gap};widget.classList.add('widget-dragging');}
    else {widgetPointerAction={type:'resize',widget,key,pointerId:e.pointerId,x:e.clientX,y:e.clientY,startW:size.w,startH:size.h,startPositions,column,gap};widget.classList.add('widget-resizing');}
  });
  $('#widgetLibrary').addEventListener('pointerdown',e=>{const tile=e.target.closest('[data-library-drag]');if(!dashboardEditing||!tile||e.button!==0)return;widgetPointerAction={type:'library',key:tile.dataset.libraryDrag,pointerId:e.pointerId,x:e.clientX,y:e.clientY,moved:false};});
  document.addEventListener('pointermove',e=>{
    const action=widgetPointerAction;if(!action||action.pointerId!==e.pointerId)return;
    if(action.type==='resize'){
      const layout=activeDashboardLayout();layout.widgetPositions=JSON.parse(JSON.stringify(action.startPositions));updateWidgetSize(action.key,{w:action.startW+Math.round((e.clientX-action.x)/(action.column+action.gap)),h:action.startH+Math.round((e.clientY-action.y)/20)*20});resolveDashboardCollisions(layout,action.key);renderDashboardCanvas();
      return;
    }
    if(action.type==='library'){if(Math.hypot(e.clientX-action.x,e.clientY-action.y)>8)action.moved=true;return;}
    if(action.type==='move'){const layout=activeDashboardLayout(),rect=dashboard.getBoundingClientRect(),left=e.clientX-rect.left+dashboard.scrollLeft-action.grabOffsetX,top=e.clientY-rect.top+dashboard.scrollTop-action.grabOffsetY;layout.widgetPositions=JSON.parse(JSON.stringify(action.startPositions));const x=Math.max(0,Math.min(12-layout.widgetSizes[action.key].w,Math.round(left/(action.column+action.gap)))),y=Math.max(0,Math.round(top/20)*20);layout.widgetPositions[action.key]={x,y};resolveDashboardCollisions(layout,action.key);renderDashboardCanvas();return;}
    const item=activeDashboardLayout().dashboardSpacers.find(s=>s.id===action.id);if(!item)return;
    if(action.type==='spacer-move'){const rect=dashboard.getBoundingClientRect(),{column,gap}=dashboardColumnMetrics();item.x=Math.max(0,Math.min(9,Math.round(Math.round((e.clientX-rect.left+dashboard.scrollLeft)/(column+gap)-item.w/2)/3)*3));item.y=Math.max(0,Math.round((action.startY+e.clientY-action.y)/20)*20);}
    else {const {column,gap}=dashboardColumnMetrics();item.w=Math.max(3,Math.min(12-action.startX,action.startW+Math.round((e.clientX-action.x)/(column+gap))));item.h=Math.max(80,Math.min(1200,Math.round((action.startH+e.clientY-action.y)/20)*20));}
    renderDashboardCanvas();
  });
  const finishWidgetPointer=e=>{
    const action=widgetPointerAction;if(!action||action.pointerId!==e.pointerId)return;widgetPointerAction=null;
    if(action.type==='library'){if(action.moved){const rect=dashboard.getBoundingClientRect();if(e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom){const {column,gap}=dashboardColumnMetrics(),x=Math.max(0,Math.min(12-(activeDashboardLayout().widgetSizes[action.key]?.w||3),Math.floor((e.clientX-rect.left+dashboard.scrollLeft)/(column+gap)))),y=Math.max(0,Math.round((e.clientY-rect.top+dashboard.scrollTop)/20)*20);addDashboardItem(action.key,{x,y});renderSettings();}else renderWidgetLibrary();}return;}
    if(action.widget)action.widget.classList.remove('widget-dragging','widget-resizing');if(['move','resize'].includes(action.type))resolveDashboardCollisions(activeDashboardLayout(),action.key);else if(['spacer-move','spacer-resize'].includes(action.type))resolveDashboardCollisions(activeDashboardLayout());renderDashboard();renderSettings();
  };
  document.addEventListener('pointerup',finishWidgetPointer);document.addEventListener('pointercancel',finishWidgetPointer);
  dashboard.addEventListener('click',e=>{const pinWidget=e.target.closest('[data-widget-pin]');if(pinWidget){const layout=activeDashboardLayout(),key=pinWidget.dataset.widgetPin,locked=layout.lockedWidgets||[];layout.lockedWidgets=locked.includes(key)?locked.filter(x=>x!==key):[...new Set([...locked,key])];renderDashboard();renderSettings();return;}const slot=e.target.closest('[data-spacer-add]'),removeWidget=e.target.closest('[data-widget-remove]'),removeSpacer=e.target.closest('[data-spacer-remove]');if(slot){const[x,y]=slot.dataset.spacerAdd.split(':').map(Number);addDashboardItem('spacer',{x,y});}if(removeWidget){const layout=activeDashboardLayout(),key=removeWidget.dataset.widgetRemove;layout.dashboardOrder=layout.dashboardOrder.filter(x=>x!==key);layout.hiddenWidgets=layout.hiddenWidgets.filter(x=>x!==key);renderAll();}if(removeSpacer){const layout=activeDashboardLayout();layout.dashboardSpacers=layout.dashboardSpacers.filter(x=>x.id!==removeSpacer.dataset.spacerRemove);renderDashboard();}});
  $('#resetDashboard').onclick=()=>{beginDashboardEdit();dashboardDraft.dashboardOrder=[...defaultDashboardOrder];dashboardDraft.hiddenWidgets=[];dashboardDraft.lockedWidgets=[];dashboardDraft.widgetStyles=Object.fromEntries(widgetKeys.map(key=>[key,defaultWidgetStyle(key)]));dashboardDraft.widgetSizes=defaultWidgetSizes();dashboardDraft.widgetPositions=packWidgetPositions([...defaultDashboardOrder,'clock','clockAnalog','photo'],dashboardDraft.widgetSizes);dashboardDraft.widgetElementBoxes=Object.fromEntries(widgetKeys.map(key=>[key,{}]));dashboardDraft.dashboardSpacers=[];renderAll();};
  window.addEventListener('resize',()=>{renderDashboardCanvas();renderTextBoxEditorOverlay();});
  $('#legacyImportButton').onclick=scanLegacy;$('#legacyCloudImportButton').onclick=async()=>{if(!confirm('將以 Google 登入讀取舊 Firebase 專案中的個人資料，只讀取、不刪除舊資料。請使用舊版相同帳戶。要繼續嗎？'))return;try{const data=await window.legacyCloudMigration?.read();if(!data){toast('舊版雲端沒有可匯入的資料。');return;}const count=(data.events||[]).length+(data.deletedEvents||[]).length+(data.tasks||[]).length+(data.deletedTasks||[]).length;if(!count){toast('舊版雲端資料是空的。');return;}if(!confirm(`將從舊 Firebase 專案複製 ${count} 筆行程與任務到目前新版帳戶；舊資料不會變更。`))return;window.studyFlow.mergeSnapshot(data);toast('舊版雲端資料已複製至新版。');}catch(error){console.warn('Legacy cloud import failed',error);toast(error.message||'無法讀取舊版雲端資料。');}};
  $('#exportData').onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`studyflow-backup-${dayKey()}.json`;a.click();URL.revokeObjectURL(a.href);};
  $('#photoChooseButton').onclick=()=>$('#photoInput').click();
  $('#photoInput').addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{const photo=await preparePhoto(file);await savePhotoRecord(photo,file.name);await renderDashboardPhoto();toast('照片已加入相片模組。');}catch(error){console.warn('Photo upload failed',error);toast(error.message||'照片無法保存，請再試一次。');}});
  $('#photoRemoveButton').onclick=async()=>{try{await deletePhotoRecord();await renderDashboardPhoto();toast('照片已移除。');}catch(error){toast(error.message||'照片無法移除。');}};
  $('#clearData').onclick=async()=>{if(!confirm('確定清除目前新版帳戶的所有行程、任務、課業計畫、時間紀錄、螢幕使用時間與每週反思、記帳資料、照片與專注紀錄？此操作無法復原。'))return;state=defaultState();try{await Promise.all([deletePhotoRecord(),deleteAllWidgetBackgrounds()]);}catch{}persist();renderAll();};
  document.addEventListener('click',e=>{const trashToggle=e.target.closest('[data-trash-toggle]');if(trashToggle){const panel=document.getElementById(trashToggle.getAttribute('aria-controls'));if(panel){panel.hidden=!panel.hidden;trashToggle.setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)panel.scrollIntoView({behavior:'smooth',block:'nearest'});}return;}const t=e.target.closest('[data-toggle-task]');if(t)toggleTask(t.dataset.toggleTask);const del=e.target.closest('[data-delete-task]');if(del)deleteTask(del.dataset.deleteTask);const edit=e.target.closest('[data-edit-task]');if(edit){const task=taskById(edit.dataset.editTask);if(task)openModal('task',task);}const eventDel=e.target.closest('[data-delete-event]');if(eventDel)deleteEvent(eventDel.dataset.deleteEvent);const eventEdit=e.target.closest('[data-edit-event]');if(eventEdit){const event=state.events.find(x=>x.id===eventEdit.dataset.editEvent);if(event)openModal('event',event);}const editSession=e.target.closest('[data-edit-session]');if(editSession){const item=state.sessions.find(x=>x.id===editSession.dataset.editSession);if(item)openModal('session',item);}const deleteSession=e.target.closest('[data-delete-session]');if(deleteSession&&confirm('刪除這筆專注紀錄？')){state.sessions=state.sessions.filter(x=>x.id!==deleteSession.dataset.deleteSession);persist();renderAll();}const restoreTask=e.target.closest('[data-restore-task]');if(restoreTask){const i=state.deletedTasks.findIndex(x=>x.id===restoreTask.dataset.restoreTask);if(i>=0)state.tasks.push(state.deletedTasks.splice(i,1)[0]);persist();renderAll();}const restoreEvent=e.target.closest('[data-restore-event]');if(restoreEvent){const i=state.deletedEvents.findIndex(x=>x.id===restoreEvent.dataset.restoreEvent);if(i>=0)state.events.push(state.deletedEvents.splice(i,1)[0]);persist();renderAll();}const courseDel=e.target.closest('[data-delete-course]');if(courseDel){const name=courseName(courseDel.dataset.deleteCourse);if(confirm(`移除課程「${name}」？既有任務和紀錄不會刪除。`)){state.courses=state.courses.filter(c=>c.id!==courseDel.dataset.deleteCourse);persist();renderAll();}}});
  document.addEventListener('change',e=>{const box=e.target.closest('[data-step]');if(box)toggleStep(box.dataset.task,Number(box.dataset.step),box.checked);});
  $('#selectedDayItems').addEventListener('click',e=>{const row=e.target.closest('.agenda-item');if(!row)return;});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modalBackdrop').hidden)closeModal();});
  $$('.calendar-switch button').forEach(b=>b.classList.toggle('selected',b.dataset.view===currentView));
}
const saved=loadLocal(null); if(saved)state=saved;
try{const active=JSON.parse(localStorage.getItem('studyFlow:activeTimer')||'null');if(active&&(active.remaining>0||active.mode==='stopwatch')){timer={...timer,...active};if(timer.startedAt){const now=Date.now(),last=Number(timer.lastTickAt)||Number(timer.startedAt)||now,elapsed=Math.max(0,(now-last)/1000);if(timer.mode==='stopwatch')timer.countUpSeconds=(timer.countUpSeconds||0)+elapsed;else timer.remaining=Math.max(0,timer.remaining-elapsed);timer.segmentElapsedSeconds=(timer.segmentElapsedSeconds||0)+elapsed;timer.lastTickAt=now;}}}catch{}
window.studyFlow={getSnapshot:()=>JSON.parse(JSON.stringify(state)),getTodayEvents:()=>eventsOn(dayKey()),getEventsForDate:date=>eventsOn(date),getStudyPlanPreferences,getGuestSnapshot:()=>loadLocal(null),applySnapshot:data=>replaceState(data),applyAiStudySchedule,setSetting:(key,value)=>{state.settings[key]=value;persist();renderAll();},mergeSnapshot:data=>{const incoming=normalize(data);state=normalize({events:[...state.events,...incoming.events],deletedEvents:[...state.deletedEvents,...incoming.deletedEvents],tasks:[...state.tasks,...incoming.tasks],deletedTasks:[...state.deletedTasks,...incoming.deletedTasks],sessions:state.sessions,timeEntries:state.timeEntries,screenTimeRecords:state.screenTimeRecords,screenTimeReflections:state.screenTimeReflections,studyPlans:state.studyPlans,studyBlocks:state.studyBlocks,ledgerEntries:state.ledgerEntries,courses:state.courses,settings:state.settings});persist();renderAll();},switchUser:who=>{if((who||null)!==(currentUser||null)){if(dashboardEditing)cancelDashboardEdit();stopFocusAlarm();focusLockActive=false;$('#focusLockOverlay').hidden=true;void releaseFocusWakeLock();clearInterval(focusRestInterval);focusRestRemaining=0;timer={mode:'countdown',remaining:25*60,countUpSeconds:0,startedAt:null,originalMinutes:25,taskId:'',studyBlockId:'',segmentStartedAt:null,segmentElapsedSeconds:0,lastTickAt:null};clearInterval(timerInterval);timerInterval=null;localStorage.removeItem('studyFlow:activeTimer');}currentUser=who||null;const incoming=loadLocal(currentUser);state=incoming||defaultState();renderAll();},setSyncStatus:(text)=>{$('#syncStatus').textContent=text||'';},clearData:()=>{state=defaultState();Promise.all([deletePhotoRecord(),deleteAllWidgetBackgrounds()]).catch(()=>{});persist();renderAll();}};
window.dailyPlanner={getSnapshot:()=>({events:state.events,tasks:state.tasks,deletedEvents:state.deletedEvents,deletedTasks:state.deletedTasks}),switchUser:who=>window.studyFlow.switchUser(who),applySnapshot:data=>window.studyFlow.applySnapshot(data),markGuestMigrated:()=>{}};
initEvents(); renderAll();appInitialized=true;if(window.studyFlowAuthReadyState)signalAuthStateReady();else maybeShowFirstRunTutorial();setInterval(()=>{renderDashboardClock();renderAnalogClock();},1000);checkStudyReminders();setInterval(checkStudyReminders,15000);
if(timer.startedAt)timerInterval=setInterval(timerTick,1000);
