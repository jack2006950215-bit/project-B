import {firebaseConfig,firebaseAppCheckSiteKey} from './firebase-config.js';

let modelPromise=null,appCheckInstance=null;
async function screenTimeModel(){
  if(modelPromise)return modelPromise;
  if(!firebaseConfig?.projectId||String(firebaseConfig.projectId).startsWith('YOUR_')||!firebaseAppCheckSiteKey)throw new Error('螢幕使用時間辨識尚未完成 Firebase AI 設定。');
  const sdk='https://www.gstatic.com/firebasejs/13.4.0';
  const [appSdk,checkSdk,aiSdk]=await Promise.all([import(sdk+'/firebase-app.js'),import(sdk+'/firebase-app-check.js'),import(sdk+'/firebase-ai.js')]);
  let app;try{app=appSdk.getApp('studyflow-screentime')}catch{app=appSdk.initializeApp(firebaseConfig,'studyflow-screentime')}
  const appCheck=appCheckInstance||(appCheckInstance=checkSdk.initializeAppCheck(app,{provider:new checkSdk.ReCaptchaEnterpriseProvider(firebaseAppCheckSiteKey),isTokenAutoRefreshEnabled:true}));
  await checkSdk.getToken(appCheck,false);
  const ai=aiSdk.getAI(app,{backend:new aiSdk.GoogleAIBackend(),useLimitedUseAppCheckTokens:true});
  const model=aiSdk.getGenerativeModel(ai,{model:'gemini-3.8-flash',generationConfig:{responseMimeType:'application/json'}});
  modelPromise=Promise.resolve(model);return modelPromise;
}

function imageData(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('無法讀取這張圖片。'));reader.onload=()=>{const value=String(reader.result||''),match=value.match(/^data:[^;]+;base64,(.*)$/);if(!match)return reject(new Error('圖片格式無法辨識。'));resolve(match[1]);};reader.readAsDataURL(file);});}

export async function parseScreenTimeScreenshot(file){
  if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('請上傳 PNG、JPG 或 WebP 截圖。');
  if(file.size>8*1024*1024)throw new Error('截圖需小於 8 MB，請裁切後再上傳。');
  const model=await screenTimeModel(),data=await imageData(file);
  const prompt=`你是 iPhone 螢幕使用時間截圖辨識器。目前年份是 ${new Date().getFullYear()}。讀取此截圖的單日 App 總時數與每小時使用量，只回傳 JSON，不要 Markdown。格式：{"date":"YYYY-MM-DD 或空字串","apps":[{"name":"App 顯示名稱","durationMinutes":整數分鐘}],"hourlyUsage":[{"hour":0到23的整數,"durationMinutes":整數分鐘}]}。apps 只列明確可讀的 App 個別時數，忽略類別小計、總時間、拿起次數和通知數；把「1 小時 20 分鐘」換算為 80 分鐘。hourlyUsage 只在截圖含有「日」檢視的小時柱狀圖時填寫；依圖上時刻標示及縱軸數值估算各柱分鐘數，四捨五入到 5 分鐘，列出有使用量的時段。這是近似值，不是精確開啟／關閉時間。不要把 App 總時數複製成每小時數值。若圖表不可讀或沒有顯示，回傳空陣列。若截圖是週檢視，date、apps、hourlyUsage 都回傳空值。日期若無年份依目前年份補齊，不確定就留空。不要猜測或補造資料。`;
  const result=await model.generateContent([prompt,{inlineData:{mimeType:file.type,data}}]);
  let parsed;try{parsed=JSON.parse(result.response.text())}catch{throw new Error('辨識結果格式不完整，請換一張清晰的單日截圖再試。')}
  const apps=Array.isArray(parsed.apps)?parsed.apps.map(app=>({name:String(app.name||'').trim().slice(0,80),durationMinutes:Math.round(Number(app.durationMinutes)||0)})).filter(app=>app.name&&app.durationMinutes>0&&app.durationMinutes<=1440).slice(0,100):[];
  const hourlyUsage=Array.isArray(parsed.hourlyUsage)?parsed.hourlyUsage.map(item=>({hour:Math.round(Number(item.hour)),durationMinutes:Math.round((Number(item.durationMinutes)||0)/5)*5})).filter(item=>Number.isInteger(item.hour)&&item.hour>=0&&item.hour<24&&item.durationMinutes>0&&item.durationMinutes<=180).slice(0,24):[];
  const date=/^\d{4}-\d{2}-\d{2}$/.test(parsed.date||'')?parsed.date:'';
  return{date,apps,hourlyUsage};
}
