import { studyFlowAuthReady } from './auth-context.js?v=playlist-20261127-3';

const connectButton=document.getElementById('youtubeConnect');
const statusNode=document.getElementById('youtubeMusicStatus');
const controls=document.getElementById('youtubePlaylistControls');
const playlistSelect=document.getElementById('youtubePlaylistSelect');
const playerWrap=document.getElementById('youtubePlayerWrap');
const player=document.getElementById('youtubePlayer');
const openPlaylistLink=document.getElementById('youtubeOpenPlaylist');

let authContext=null;
let currentUser=null;
let playlists=[];

function selectedPlaylist(){return window.studyFlow?.getSnapshot?.().settings?.youtubePlaylist||null;}
function setStatus(message){statusNode.textContent=message;}
function showSavedPlaylist(){
  const selection=selectedPlaylist();
  if(!currentUser||!selection?.id){player.src='';playerWrap.hidden=true;openPlaylistLink.hidden=true;return;}
  const url=new URL('https://www.youtube.com/embed');
  url.searchParams.set('listType','playlist');
  url.searchParams.set('list',selection.id);
  url.searchParams.set('playsinline','1');
  player.src=url.toString();
  const playlistUrl=new URL('https://www.youtube.com/playlist');
  playlistUrl.searchParams.set('list',selection.id);
  openPlaylistLink.href=playlistUrl.toString();
  openPlaylistLink.hidden=false;
  player.title=`YouTube 播放清單：${selection.title||'已選播放清單'}`;
  playerWrap.hidden=false;
  connectButton.textContent='更換播放清單';
}
function updateAccount(user){
  currentUser=user||null;
  connectButton.disabled=!currentUser;
  if(!currentUser){
    connectButton.textContent='先登入 Google';
    controls.hidden=true;
    player.src='';playerWrap.hidden=true;
    openPlaylistLink.hidden=true;
    setStatus('請先登入 StudyFlow，再連結 YouTube。');
    return;
  }
  const selection=selectedPlaylist();
  if(selection?.id){
    showSavedPlaylist();
    setStatus(`目前播放清單：${selection.title||'已選播放清單'}`);
  }else{
    connectButton.textContent='選擇 YouTube 播放清單';
    setStatus('連結帳戶後，從你的 YouTube 播放清單中選一份。');
  }
}
function apiErrorMessage(response,payload){
  const reasons=payload?.error?.errors?.map(error=>error.reason)||[];
  if(reasons.includes('accessNotConfigured'))return'YouTube Data API v3 尚未啟用，請先在 Google Cloud 專案啟用。';
  if(reasons.includes('insufficientPermissions'))return'尚未取得 YouTube 唯讀授權，請再按一次「連結 YouTube」。';
  if(response.status===401)return'YouTube 授權已失效，請重新連結帳戶。';
  if(response.status===403)return'YouTube API 拒絕這次讀取，請確認 Google 帳戶授權或 API 設定。';
  return'目前無法載入 YouTube 播放清單，請稍後再試。';
}
function authErrorMessage(error){
  if(error?.code==='auth/user-mismatch')return'此 YouTube 帳戶與目前登入 StudyFlow 的 Google 帳戶不同；請改用同一個帳戶登入。';
  if(error?.code==='auth/requires-recent-login')return'登入狀態已過期，請重新登入 StudyFlow 後再試。';
  if(error?.code==='auth/popup-blocked')return'瀏覽器封鎖了 Google 授權視窗，請允許此網站開啟彈出視窗後再試。';
  if(error?.code==='auth/popup-closed-by-user')return'你已關閉 Google 授權視窗，尚未讀取播放清單。';
  return error?.message||'YouTube 連線失敗，請再試一次。';
}
async function fetchPlaylists(accessToken){
  const all=[];let pageToken='';
  do{
    const params=new URLSearchParams({part:'snippet,contentDetails,status',mine:'true',maxResults:'50'});
    if(pageToken)params.set('pageToken',pageToken);
    const response=await fetch(`https://www.googleapis.com/youtube/v3/playlists?${params}`,{headers:{Authorization:`Bearer ${accessToken}`}});
    const payload=await response.json();
    if(!response.ok)throw new Error(apiErrorMessage(response,payload));
    all.push(...(payload.items||[]));pageToken=payload.nextPageToken||'';
  }while(pageToken&&all.length<500);
  return all.map(item=>({id:item.id,title:item.snippet?.title||'未命名播放清單',privacy:item.status?.privacyStatus||'',count:Number(item.contentDetails?.itemCount)||0}));
}
function renderPlaylistOptions(items){
  playlists=items;
  playlistSelect.replaceChildren(new Option('選擇播放清單',''));
  for(const item of items){
    const privacy=item.privacy==='private'?' · 私人':item.privacy==='unlisted'?' · 不公開':'';
    playlistSelect.add(new Option(`${item.title}${privacy} · ${item.count} 首`,item.id));
  }
  controls.hidden=false;
  const chosen=selectedPlaylist();
  playlistSelect.value=chosen?.id&&items.some(item=>item.id===chosen.id)?chosen.id:'';
  if(!items.length)setStatus('這個 YouTube 帳戶目前沒有可選的播放清單。');
  else setStatus(`找到 ${items.length} 個播放清單，請選一份開始播放。`);
}
connectButton.addEventListener('click',async()=>{
  if(!authContext?.auth?.currentUser){setStatus('請先登入 StudyFlow，再連結 YouTube。');return;}
  connectButton.disabled=true;setStatus('正在開啟 Google 授權視窗…');
  try{
    const provider=new authContext.sdk.GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/youtube.readonly');
    const result=await authContext.sdk.reauthenticateWithPopup(authContext.auth.currentUser,provider);
    const credential=authContext.sdk.GoogleAuthProvider.credentialFromResult(result);
    if(!credential?.accessToken)throw new Error('Google 未提供 YouTube 唯讀權杖，請再試一次。');
    setStatus('正在讀取你的播放清單…');
    const items=await fetchPlaylists(credential.accessToken);
    renderPlaylistOptions(items);
  }catch(error){
    console.warn('Could not load YouTube playlists',error);
    setStatus(authErrorMessage(error));
  }finally{connectButton.disabled=!currentUser;}
});
playlistSelect.addEventListener('change',()=>{
  const item=playlists.find(playlist=>playlist.id===playlistSelect.value);
  if(!item){window.studyFlow?.setSetting?.('youtubePlaylist',null);player.src='';playerWrap.hidden=true;openPlaylistLink.hidden=true;setStatus('請選一份播放清單。');return;}
  window.studyFlow?.setSetting?.('youtubePlaylist',{id:item.id,title:item.title});
  showSavedPlaylist();setStatus(`目前播放清單：${item.title}`);
});

authContext=await studyFlowAuthReady;
if(!authContext){connectButton.disabled=true;connectButton.textContent='YouTube 暫不可用';setStatus('Google 登入服務尚未就緒。');}
else authContext.sdk.onAuthStateChanged(authContext.auth,updateAccount);
