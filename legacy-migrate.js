import { firebaseConfig as legacyConfig } from './legacy-firebase-config.js';
let importerPromise;
async function readLegacyPlanner() {
  if (!legacyConfig?.projectId || !legacyConfig?.apiKey) throw new Error('舊版 Firebase 設定不完整。');
  const sdk='https://www.gstatic.com/firebasejs/13.4.0';
  const [appSdk,authSdk,dbSdk]=await Promise.all([import(sdk+'/firebase-app.js'),import(sdk+'/firebase-auth.js'),import(sdk+'/firebase-firestore.js')]);
  let app;try{app=appSdk.getApp('studyflow-legacy-read')}catch{app=appSdk.initializeApp(legacyConfig,'studyflow-legacy-read')}
  const auth=authSdk.getAuth(app),db=dbSdk.getFirestore(app);
  let user=auth.currentUser;
  if(!user){const result=await authSdk.signInWithPopup(auth,new authSdk.GoogleAuthProvider());user=result.user;}
  try{
    const ref=dbSdk.doc(db,'users',user.uid,'planner','state');const snapshot=await dbSdk.getDoc(ref);
    if(!snapshot.exists())return null;
    const record=snapshot.data();if(record.uid!==user.uid||typeof record.payload!=='string')throw new Error('舊版雲端資料格式不符。');
    return JSON.parse(record.payload);
  }finally{await authSdk.signOut(auth).catch(()=>{});}
}
window.legacyCloudMigration={read(){importerPromise=readLegacyPlanner();return importerPromise;}};
