import { publishStudyFlowAuth } from './auth-context.js?v=playlist-20261127-4';
const authButton=document.getElementById('googleSignIn');
const signOutButton=document.getElementById('googleSignOut');
const profile=document.getElementById('signedInProfile');
const nameNode=document.getElementById('authName');
const statusNode=document.getElementById('authStatus');
const configModule=await import('./firebase-config.js');
const firebaseConfig=configModule.firebaseConfig;
const required=['apiKey','authDomain','projectId','appId'];
const configured=firebaseConfig&&required.every(key=>typeof firebaseConfig[key]==='string'&&firebaseConfig[key].trim()&&!firebaseConfig[key].startsWith('YOUR_'));
let auth=null,db=null,authSdk=null,firestoreSdk=null,activeUserId=null,cloudReady=false,saveTimer=null,statusTimer=null;
function splitPayload(value,size){const chars=Array.from(value),parts=[];for(let i=0;i<chars.length;i+=size)parts.push(chars.slice(i,i+size).join(''));return parts;}
function setStatus(message=''){statusNode.textContent=message;statusNode.hidden=!message;}
function setSync(message=''){window.studyFlow?.setSyncStatus(message);}
function announceAuthReady(){window.studyFlowAuthReadyState=true;window.dispatchEvent(new Event('studyflow:auth-ready'));}
function showUser(user){authButton.hidden=Boolean(user);profile.hidden=!user;if(user)nameNode.textContent=user.displayName||user.email||'已登入';}
function errorText(error){if(error?.code==='permission-denied')return'Firestore 規則尚未允許此帳戶存取自己的資料。';if(error?.code==='auth/unauthorized-domain')return'此網域尚未加入 Firebase 授權網域。';if(error?.code==='auth/operation-not-allowed')return'新 Firebase 專案尚未啟用 Google 登入。';if(error?.code==='unavailable')return'Firestore 暫時無法連線，資料仍保存在本機。';return'雲端同步暫時失敗，資料仍保存在本機。';}
async function saveCloud(userId=activeUserId){if(!userId||!cloudReady||!db)return false;const payload=JSON.stringify(window.studyFlow.getSnapshot());const bytes=new TextEncoder().encode(payload).length;try{const ref=firestoreSdk.doc(db,'users',userId,'planner','state');if(bytes>20000000){setSync('資料量超過雲端同步上限，請匯出備份並整理大型資料。');return false;}const parts=splitPayload(payload,200000);if(!parts.length||parts.length>100){setSync('資料量超過雲端同步上限，請匯出備份並整理大型資料。');return false;}const chunksRef=firestoreSdk.collection(ref,'chunks');const existing=await firestoreSdk.getDocs(firestoreSdk.query(chunksRef,firestoreSdk.where('uid','==',userId)));const batch=firestoreSdk.writeBatch(db),generation=crypto.randomUUID();parts.forEach((payloadPart,index)=>batch.set(firestoreSdk.doc(chunksRef,`part-${String(index).padStart(4,'0')}`),{uid:userId,generation,index,payloadPart,updatedAt:firestoreSdk.serverTimestamp()}));existing.docs.forEach(doc=>{const index=Number(doc.data().index);if(Number.isInteger(index)&&index>=parts.length)batch.delete(doc.ref);});batch.set(ref,{uid:userId,formatVersion:2,generation,chunkCount:parts.length,payloadBytes:bytes,updatedAt:firestoreSdk.serverTimestamp()});await batch.commit();if(activeUserId===userId){setSync('已同步');clearTimeout(statusTimer);statusTimer=setTimeout(()=>setSync(''),2500);}return true;}catch(error){console.warn('Firestore sync failed',error);if(activeUserId===userId)setSync(errorText(error));return false;}}
window.studyFlow.flushCloudSave=async()=>{if(!activeUserId||!cloudReady||!db)return{attempted:false,ok:true};clearTimeout(saveTimer);return{attempted:true,ok:await saveCloud(activeUserId)};};
function queueSave(){if(!activeUserId||!cloudReady)return;clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveCloud(activeUserId),500);}
window.addEventListener('studyflow:changed',queueSave);
if(!configured){authButton.disabled=true;authButton.title='新 Firebase 專案設定完成後即可啟用';setStatus('此網站目前以本機模式運作；新 Firebase 專案設定完成後可啟用 Google 登入與跨裝置同步。');publishStudyFlowAuth(null);announceAuthReady();}
else{
  try{
    const sdk='https://www.gstatic.com/firebasejs/13.4.0';
    const [appSdk,aSdk,fSdk]=await Promise.all([import(sdk+'/firebase-app.js'),import(sdk+'/firebase-auth.js'),import(sdk+'/firebase-firestore.js')]);
    authSdk=aSdk;firestoreSdk=fSdk;
    let app;try{app=appSdk.getApp('studyflow')}catch{app=appSdk.initializeApp(firebaseConfig,'studyflow')}
    auth=aSdk.getAuth(app);db=fSdk.getFirestore(app);publishStudyFlowAuth({auth,sdk:aSdk});
    authButton.onclick=async()=>{authButton.disabled=true;setStatus('正在開啟 Google 登入…');try{await aSdk.signInWithPopup(auth,new aSdk.GoogleAuthProvider());setStatus('');}catch(error){setStatus(errorText(error));}finally{authButton.disabled=false;}};
    signOutButton.onclick=()=>aSdk.signOut(auth).catch(error=>setStatus(errorText(error)));
    aSdk.onAuthStateChanged(auth,async user=>{
      showUser(user);clearTimeout(saveTimer);cloudReady=false;activeUserId=user?.uid||null;window.studyFlow.switchUser(activeUserId);
      if(!user){setStatus('');setSync('');announceAuthReady();return;}
      setStatus('正在載入雲端資料…');const userId=user.uid;
      try{
        const ref=fSdk.doc(db,'users',userId,'planner','state');const snapshot=await fSdk.getDoc(ref);if(activeUserId!==userId)return;
        let shouldMigrate=false;
        if(snapshot.exists()){
          const record=snapshot.data();if(record.uid!==userId)throw new Error('invalid cloud snapshot');let payload='';
          if(record.formatVersion===2){if(typeof record.generation!=='string'||!Number.isInteger(record.chunkCount)||record.chunkCount<1||record.chunkCount>100||!Number.isInteger(record.payloadBytes)||record.payloadBytes>20000000)throw new Error('invalid cloud manifest');const chunks=await fSdk.getDocs(fSdk.query(fSdk.collection(ref,'chunks'),fSdk.where('uid','==',userId)));if(activeUserId!==userId)return;const ordered=chunks.docs.map(doc=>doc.data()).filter(chunk=>chunk.generation===record.generation&&Number.isInteger(chunk.index)&&typeof chunk.payloadPart==='string').sort((a,b)=>a.index-b.index);if(ordered.length!==record.chunkCount||ordered.some((chunk,index)=>chunk.index!==index))throw new Error('incomplete cloud snapshot');payload=ordered.map(chunk=>chunk.payloadPart).join('');if(new TextEncoder().encode(payload).length!==record.payloadBytes)throw new Error('invalid cloud snapshot size');}
          else if(typeof record.payload==='string'&&new TextEncoder().encode(record.payload).length<=800000){payload=record.payload;shouldMigrate=true;}
          else throw new Error('invalid cloud snapshot');
          const data=JSON.parse(payload);if(!data||!Array.isArray(data.events)||!Array.isArray(data.tasks))throw new Error('invalid planner state');window.studyFlow.applySnapshot(data);
        }else{
          const guest=window.studyFlow.getGuestSnapshot();if(guest)window.studyFlow.applySnapshot(guest);
          shouldMigrate=true;
        }
        let migrationSaved=true;if(shouldMigrate){cloudReady=true;migrationSaved=await saveCloud(userId);}
        if(activeUserId!==userId)return;cloudReady=true;setStatus('');if(migrationSaved){setSync('已同步');clearTimeout(statusTimer);statusTimer=setTimeout(()=>setSync(''),2500);}
      }catch(error){console.warn('Could not load cloud planner',error);if(activeUserId===userId){setStatus(errorText(error));setSync('本機資料保留');}}
      if(activeUserId===userId)announceAuthReady();
    });
  }catch(error){console.warn('Firebase initialization failed',error);authButton.disabled=true;setStatus('Firebase 初始化失敗；此版本仍可在本機使用。');publishStudyFlowAuth(null);announceAuthReady();}
}
