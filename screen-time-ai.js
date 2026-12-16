import {firebaseConfig,firebaseAppCheckSiteKey} from './firebase-config.js';

const modelPromises=new Map();
let appCheckPromise=null;
async function screenTimeModel(modelName){
  if(modelPromises.has(modelName))return modelPromises.get(modelName);
  const promise=(async()=>{
    if(!firebaseConfig?.projectId||String(firebaseConfig.projectId).startsWith('YOUR_')||!firebaseAppCheckSiteKey)throw new Error('螢幕使用時間辨識尚未完成 Firebase AI 設定。');
    const sdk='https://www.gstatic.com/firebasejs/13.4.0';
    const [appSdk,checkSdk,aiSdk]=await Promise.all([import(sdk+'/firebase-app.js'),import(sdk+'/firebase-app-check.js'),import(sdk+'/firebase-ai.js')]);
    let app;try{app=appSdk.getApp('studyflow-screentime')}catch{app=appSdk.initializeApp(firebaseConfig,'studyflow-screentime')}
    if(!appCheckPromise){appCheckPromise=Promise.resolve().then(()=>checkSdk.initializeAppCheck(app,{provider:new checkSdk.ReCaptchaEnterpriseProvider(firebaseAppCheckSiteKey),isTokenAutoRefreshEnabled:true})).catch(error=>{appCheckPromise=null;throw error;});}
    const appCheck=await appCheckPromise;
    await checkSdk.getToken(appCheck,false);
    const ai=aiSdk.getAI(app,{backend:new aiSdk.GoogleAIBackend(),useLimitedUseAppCheckTokens:true});
    return aiSdk.getGenerativeModel(ai,{model:modelName,generationConfig:{responseMimeType:'application/json',maxOutputTokens:512,temperature:0}});
  })();
  modelPromises.set(modelName,promise);
  try{return await promise}catch(error){modelPromises.delete(modelName);throw error;}
}

function imageData(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('無法讀取這張圖片。'));reader.onload=()=>{const value=String(reader.result||''),match=value.match(/^data:[^;]+;base64,(.*)$/);if(!match)return reject(new Error('圖片格式無法辨識。'));resolve(match[1]);};reader.readAsDataURL(blob);});}
async function compactImage(file){
  const bitmap=await createImageBitmap(file);
  try{
    const maxDimension=1600,scale=Math.min(1,maxDimension/Math.max(bitmap.width,bitmap.height)),width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale)),canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d',{alpha:false});if(!context)throw new Error('無法處理這張圖片，請按「手動輸入」。');
    context.fillStyle='#fff';context.fillRect(0,0,width,height);context.drawImage(bitmap,0,0,width,height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.84));if(!blob)throw new Error('圖片壓縮失敗，請按「手動輸入」。');
    return{mimeType:'image/jpeg',data:await imageData(blob)};
  }finally{bitmap.close?.();}
}
function withTimeout(promise,timeoutMs){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('辨識超過時間限制。')),timeoutMs);})]).finally(()=>clearTimeout(timer));}
function isTransient(error){return /408|429|500|502|503|504|404|deadline|超過時間限制|逾時|timed? ?out|timeout|unavailable|overload|internal|not.?found/i.test([error?.message,error?.code,error?.status].filter(Boolean).join(' '));}

export function screenTimeErrorMessage(error){
  const detail=[error?.message,error?.code,error?.status].filter(Boolean).join(' ');
  if(/App.?Check|app-check/i.test(detail))return'Firebase 安全驗證暫時失敗，請稍後重試；也可以按「手動輸入」。';
  if(/429|quota|resource-exhausted|rate.?limit/i.test(detail))return'AI 辨識用量已達上限，請稍後再試，或按「手動輸入」。';
  if(/503|deadline|超過時間限制|逾時|timed? ?out|timeout|unavailable|overload|500|502|504|internal|404|not.?found/i.test(detail))return'AI 辨識服務目前忙碌，快速模型與備援模型都未完成。請稍後重試，或按「手動輸入」直接校正。';
  return error?.message||'辨識失敗，請確認網路與 Firebase AI 設定，或按「手動輸入」。';
}

export async function parseScreenTimeScreenshot(file,onProgress=()=>{}){
  if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('請上傳 PNG、JPG 或 WebP 截圖。');
  if(file.size>8*1024*1024)throw new Error('截圖需小於 8 MB，請裁切後再上傳。');
  onProgress('正在縮小圖片，保留畫面文字後加速傳送…');
  const image=await compactImage(file);
  const prompt=`你是 iPhone 螢幕使用時間截圖辨識器。目前年份是 ${new Date().getFullYear()}。請快速讀取此截圖的單日 App 總時數與每小時使用量，只回傳 JSON，不要 Markdown。格式：{"date":"YYYY-MM-DD 或空字串","apps":[{"name":"App 顯示名稱","durationMinutes":整數分鐘}],"hourlyUsage":[{"hour":0到23的整數,"durationMinutes":整數分鐘}]}。apps 只列明確可讀的 App 個別時數，忽略類別小計、總時間、拿起次數和通知數；把「1 小時 20 分鐘」換算為 80 分鐘。hourlyUsage 只在截圖含有「日」檢視的小時柱狀圖時填寫；依圖上時刻標示及縱軸數值估算各柱分鐘數，四捨五入到 5 分鐘，列出有使用量的時段。這是近似值，不是精確開啟／關閉時間。不要把 App 總時數複製成每小時數值。若圖表不可讀或沒有顯示，回傳空陣列。若截圖是週檢視，date、apps、hourlyUsage 都回傳空值。日期若無年份依目前年份補齊，不確定就留空。不要猜測或補造資料。`;
  const parts=[prompt,{inlineData:image}];
  onProgress('圖片已壓縮，正在用快速模型辨識…');
  let result;
  try{
    result=await withTimeout(screenTimeModel('gemini-4-hydrogen').then(model=>model.generateContent(parts)),20000);
  }catch(error){
    if(!isTransient(error))throw error;
    onProgress('快速模型暫時忙碌，正在切換備援模型…');
    result=await withTimeout(screenTimeModel('gemini-3.5-flash-lite').then(model=>model.generateContent(parts)),18000);
  }
  let parsed;try{parsed=JSON.parse(result.response.text())}catch{throw new Error('模型回覆格式不完整。請按「手動輸入」，或換一張清晰的單日截圖再試。')}
  const apps=Array.isArray(parsed.apps)?parsed.apps.map(app=>({name:String(app.name||'').trim().slice(0,80),durationMinutes:Math.round(Number(app.durationMinutes)||0)})).filter(app=>app.name&&app.durationMinutes>0&&app.durationMinutes<=1440).slice(0,100):[];
  const hourlyUsage=Array.isArray(parsed.hourlyUsage)?parsed.hourlyUsage.map(item=>({hour:Math.round(Number(item.hour)),durationMinutes:Math.round((Number(item.durationMinutes)||0)/5)*5})).filter(item=>Number.isInteger(item.hour)&&item.hour>=0&&item.hour<24&&item.durationMinutes>0&&item.durationMinutes<=180).slice(0,24):[];
  const date=/^\d{4}-\d{2}-\d{2}$/.test(parsed.date||'')?parsed.date:'';
  return{date,apps,hourlyUsage};
}
