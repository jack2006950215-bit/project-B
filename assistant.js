import { firebaseConfig, firebaseAppCheckSiteKey } from './firebase-config.js';
if (!firebaseConfig?.projectId || String(firebaseConfig.projectId).startsWith('YOUR_') || !firebaseAppCheckSiteKey) { console.info('AI 小幫手需先設定 Firebase AI Logic 與 App Check。'); }

if (!firebaseConfig?.projectId || String(firebaseConfig.projectId).startsWith('YOUR_') || !firebaseAppCheckSiteKey) { /* optional legacy AI is disabled until its new-project security setup is supplied */ } else {
const style = document.createElement('style');
style.textContent = `.ai-launch{height:38px;padding:0 11px;border:1px solid #e1e5db;border-radius:13px;background:#edf1e9;color:#53664f;font-size:11px;font-weight:700;white-space:nowrap}.assistant-backdrop{display:none;position:fixed;inset:0;background:#292c2680;z-index:12;align-items:center;justify-content:center;padding:18px}.assistant-backdrop.open{display:flex}.assistant{width:min(520px,100%);height:min(720px,88vh);background:#fffdf9;border-radius:24px;box-shadow:0 24px 80px #292c2633;display:flex;flex-direction:column;overflow:hidden;color:#393c35;font-family:inherit}.assistant-head{display:flex;align-items:center;justify-content:space-between;padding:18px 20px;border-bottom:1px solid #eeece5}.assistant-head strong{display:block;color:#53664f;font-size:15px}.assistant-head small{color:#92958c;font-size:11px}.assistant-head .close{flex:none}.assistant-privacy{margin:12px 14px 0;padding:11px 12px;background:#f5f5ef;border-radius:13px;color:#85877f;font-size:10px;line-height:1.6}.assistant-messages{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px}.assistant-msg{max-width:88%;padding:11px 13px;border-radius:16px;font-size:12px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere}.assistant-msg.bot{align-self:flex-start;background:#edf1e9}.assistant-msg.user{align-self:flex-end;background:#6d806a;color:white}.assistant-suggestions{display:flex;gap:6px;overflow:auto;padding:8px 14px}.assistant-suggestions button{white-space:nowrap;border:1px solid #e1e5db;background:#fffdf9;color:#687464;border-radius:20px;padding:7px 10px;font-size:10px}.assistant-form{display:flex;gap:8px;padding:10px 14px 8px;border-top:1px solid #eeece5}.assistant-form textarea{flex:1;resize:vertical;min-height:42px;max-height:100px;border:1px solid #dfe4da;border-radius:13px;padding:11px;outline:none;font:inherit;font-size:12px}.assistant-form textarea:focus{border-color:#a8b9a2}.assistant-send{width:42px;border:0;border-radius:13px;background:#6d806a;color:white;font-size:20px}.assistant-status{min-height:24px;padding:0 16px 10px;color:#9b725d;font-size:10px}`;
document.head.append(style);
const launcher=document.createElement('button');launcher.className='ai-launch';launcher.type='button';launcher.textContent='✦ AI 小幫手';launcher.setAttribute('aria-label','開啟 AI 行程小幫手');document.querySelector('.auth-controls')?.append(launcher);
const backdrop=document.createElement('div');backdrop.className='assistant-backdrop';backdrop.innerHTML='<section class="assistant" role="dialog" aria-modal="true" aria-labelledby="assistantTitle"><header class="assistant-head"><div><strong id="assistantTitle">✦ 行程小幫手</strong><small>依照你的行程回答問題</small></div><button class="close" type="button" aria-label="關閉">×</button></header><div class="assistant-privacy">對話只保存在這個瀏覽器分頁，關閉或重新整理後會清除。送出問題時，問題與回答所需的行程／待辦摘要會傳送給 Gemini；不會寫入 Firebase。</div><div class="assistant-messages" aria-live="polite"><div class="assistant-msg bot">嗨！我可以幫你查看行程、待辦和空檔。你想知道什麼？</div></div><div class="assistant-suggestions"><button type="button">今天有哪些行程？</button><button type="button">還有哪些待辦未完成？</button><button type="button">幫我找一段空檔</button></div><form class="assistant-form"><textarea aria-label="詢問你的行程" placeholder="詢問你的行程…" maxlength="1000" required></textarea><button class="assistant-send" aria-label="送出" type="submit">↑</button></form><div class="assistant-status" role="status"></div></section>';
document.body.append(backdrop);
const closeBtn=backdrop.querySelector('.close'),form=backdrop.querySelector('form'),input=backdrop.querySelector('textarea'),messages=backdrop.querySelector('.assistant-messages'),status=backdrop.querySelector('.assistant-status'),send=backdrop.querySelector('.assistant-send');
window.studyFlowOpenAssistant=()=>{backdrop.classList.add('open');input.focus()};launcher.onclick=window.studyFlowOpenAssistant;closeBtn.onclick=()=>backdrop.classList.remove('open');backdrop.onclick=e=>{if(e.target===backdrop)backdrop.classList.remove('open')};document.addEventListener('keydown',e=>{if(e.key==='Escape')backdrop.classList.remove('open')});
function addMessage(text,who){const el=document.createElement('div');el.className='assistant-msg '+who;el.textContent=text;messages.append(el);messages.scrollTop=messages.scrollHeight;return el}
for(const b of backdrop.querySelectorAll('.assistant-suggestions button'))b.onclick=()=>{input.value=b.textContent;form.requestSubmit()};
function selectedDay(){const label=document.getElementById('selectedDateLabel')?.textContent||'';const match=label.match(/(\d{1,2})\s*\/\s*(\d{1,2})/);if(!match)return new Date().toISOString().slice(0,10);const now=new Date(),m=Number(match[1]),d=Number(match[2]);let y=now.getFullYear(),candidate=new Date(y,m-1,d);if(candidate-now>183*864e5)y--;else if(now-candidate>183*864e5)y++;return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')}
let firebaseModulesPromise=null,appCheckInitialization=null;
async function makeChat(modelName='gemini-3.8-flash'){if(location.protocol==='file:')throw new Error('請從 GitHub Pages（https://）開啟本功能，不支援直接開啟本機 HTML。');if(!firebaseConfig?.projectId||!firebaseAppCheckSiteKey)throw new Error('Firebase AI 設定尚未完成。');if(!firebaseModulesPromise){const sdk='https://www.gstatic.com/firebasejs/13.4.0';firebaseModulesPromise=Promise.all([import(sdk+'/firebase-app.js'),import(sdk+'/firebase-app-check.js'),import(sdk+'/firebase-ai.js')])}const [appSdk,checkSdk,aiSdk]=await firebaseModulesPromise;let app;try{app=appSdk.getApp('planner-assistant')}catch{app=appSdk.initializeApp(firebaseConfig,'planner-assistant')}if(!appCheckInitialization){appCheckInitialization=Promise.resolve().then(()=>checkSdk.initializeAppCheck(app,{provider:new checkSdk.ReCaptchaEnterpriseProvider(firebaseAppCheckSiteKey),isTokenAutoRefreshEnabled:true})).catch(error=>{appCheckInitialization=null;throw error})}await appCheckInitialization;const ai=aiSdk.getAI(app,{backend:new aiSdk.GoogleAIBackend(),useLimitedUseAppCheckTokens:true});return aiSdk.getGenerativeModel(ai,{model:modelName,systemInstruction:'你是繁體中文行程與待辦小幫手。只根據使用者提供的行程摘要回答；不要自行捏造。回答簡潔、友善，時間以使用者當地時間為準。若資料不足，直接說明。'})}
let modelPromise=null,chat=null,chatModelName='gemini-3.8-flash';
async function sendQuestionToGemini(context){
 if(!modelPromise){chatModelName='gemini-3.8-flash';modelPromise=makeChat(chatModelName)}
 let model=await modelPromise;
 if(!chat)chat=model.startChat();
 try{return await chat.sendMessage(context)}catch(error){
  const detail=[error?.message,error?.code,error?.status].filter(Boolean).join(' ');
  if(chatModelName!=='gemini-3.8-flash'||!/internal|500|overload|high demand|unavailable|429|quota|resource-exhausted|rate.?limit/i.test(detail))throw error;
  status.textContent='主要模型暫不可用，正在嘗試備援…';
  chatModelName='gemini-4-hydrogen';modelPromise=makeChat(chatModelName);model=await modelPromise;chat=model.startChat();
  try{return await chat.sendMessage(context)}catch(fallbackError){
   const fallbackDetail=[fallbackError?.message,fallbackError?.code,fallbackError?.status].filter(Boolean).join(' ');
   if(!/429|quota|resource-exhausted|rate.?limit|per day/i.test(fallbackDetail))throw fallbackError;
   status.textContent='正在嘗試免費的 Flash-Lite 備援…';
   chatModelName='gemini-3.5-flash-lite';modelPromise=makeChat(chatModelName);model=await modelPromise;chat=model.startChat();
   return await chat.sendMessage(context);
  }
 }
}
form.onsubmit=async e=>{
 e.preventDefault();const question=input.value.trim();if(!question||send.disabled)return;input.value='';addMessage(question,'user');send.disabled=true;status.textContent='正在查看行程…';
 try{
  const data=window.dailyPlanner?.getSnapshot?.()||{events:[],tasks:[]},day=selectedDay(),eventLimit=100,taskLimit=100;
  const allEvents=[...data.events].sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)),allTasks=[...data.tasks].sort((a,b)=>a.due.localeCompare(b.due));
  const agenda=allEvents.slice(0,eventLimit).map(x=>({date:x.date,title:x.title,start:x.start,end:x.end,place:x.place||'',repeat:x.repeat}));
  const tasksForAi=allTasks.slice(0,taskLimit).map(x=>({title:x.title,due:x.due,time:x.time||'',done:!!x.done}));
  const context='目前選取日期：'+day+'（使用者當地日期）\n完整行程（最多100筆，依日期與開始時間排序）：'+JSON.stringify(agenda)+(allEvents.length>eventLimit?'\n行程資料已截取，尚有 '+(allEvents.length-eventLimit)+' 筆未附上。':'')+'\n全部待辦（最多100筆，包含已完成狀態）：'+JSON.stringify(tasksForAi)+(allTasks.length>taskLimit?'\n待辦資料已截取，尚有 '+(allTasks.length-taskLimit)+' 筆未附上。':'')+'\n使用者問題：'+question;
  const result=await sendQuestionToGemini(context);addMessage(result.response.text()||'我暫時沒有可用的回答。','bot');status.textContent=chatModelName==='gemini-3.5-flash-lite'?'已改用免費 Flash-Lite 備援模型回答。':chatModelName==='gemini-4-hydrogen'?'已改用備援模型回答。':'';
 }catch(error){
  console.error('Firebase AI Logic request failed',error);modelPromise=null;chat=null;chatModelName='gemini-3.8-flash';const detail=[error?.message,error?.code,error?.status].filter(Boolean).join(' ');
  if(/app.?check/i.test(detail))status.textContent='AI 安全驗證尚未完成，請稍後重試。';
  else if(/429|quota|resource-exhausted|rate.?limit|per day/i.test(detail))status.textContent='Gemini 免費用量已達今日上限，請等用量重置後再試；未啟用付費。';
  else if(/internal|500|overload|high demand|unavailable/i.test(detail))status.textContent='Gemini 目前忙碌，請稍後再試。';
  else status.textContent='AI 連線失敗，請確認 Firebase AI Logic 設定後再試。';
 }finally{send.disabled=false;input.focus()}
};
}
