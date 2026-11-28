const button = document.querySelector('#buddyButton');
const bubble = document.querySelector('#buddyBubble');
const buddy = document.querySelector('#studyBuddy');
const character = document.querySelector('#buddyCharacter');
const pebble = document.querySelector('#petPebble');

const petDetails = {
  xiaoshi: {
    name: '小拾',
    greetings: [
      '嗨，我是小拾！今天也一起慢慢前進吧。',
      '記得休息一下，喝口水也很好。',
      '先完成一小步，就很棒了。',
      '需要幫忙安排任務時，隨時點點我！'
    ]
  },
  feibi: {
    name: '菲比啾比',
    greetings: [
      '你好呀！要不要和我一起讀一小段？',
      '今天也有星星在替你加油喔！',
      '累了就休息一下，等會再繼續也可以。',
      '把任務完成一項，我們就離目標更近了！'
    ]
  }
};

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let currentPet = '';
let greetingIndex = 0;
let bubbleTimer;
let cheerTimer;
let walkTimer;
let eventTimer;
let companionPosition = null;
let dragState = null;
let suppressNextClick = false;
let lastInteractionAt = Date.now();
let companionVisible = true;
let companionMotion = true;
let clickTimer;

function clearPlayTimers() {
  clearTimeout(walkTimer);
  clearTimeout(eventTimer);
}

function scheduleWalk(delay = 4000 + Math.random() * 4500) {
  clearTimeout(walkTimer);
  if (currentPet !== 'feibi' || !companionVisible || !companionMotion || reduceMotion || document.hidden) return;
  walkTimer = setTimeout(() => {
    if (Date.now() - lastInteractionAt < 2500 || buddy.matches('.is-falling,.is-kicking,.is-celebrating')) {
      scheduleWalk(2500 + Math.random() * 2500);
      return;
    }
    walkToRandomSpot();
  }, delay);
}

function scheduleRandomEvent(delay = 22000 + Math.random() * 26000) {
  clearTimeout(eventTimer);
  if (currentPet !== 'feibi' || !companionVisible || !companionMotion || reduceMotion || document.hidden) return;
  eventTimer = setTimeout(() => {
    if (Date.now() - lastInteractionAt < 2500 || buddy.matches('.is-falling,.is-kicking,.is-celebrating')) {
      scheduleRandomEvent(5000 + Math.random() * 5000);
      return;
    }
    triggerRandomEvent(Math.random() < 0.48 ? 'fall' : 'kick');
  }, delay);
}

function freezeWalk() {
  if (!buddy.classList.contains('is-walking')) return;
  const left = buddy.getBoundingClientRect().left;
  buddy.style.transition = 'none';
  buddy.style.left = `${left}px`;
  void buddy.offsetWidth;
  buddy.style.removeProperty('transition');
  buddy.classList.remove('is-walking');
}

function applyPet(pet) {
  const nextPet = petDetails[pet] ? pet : 'xiaoshi';
  if (nextPet === currentPet && character.childElementCount) return;
  clearPlayTimers();
  freezeWalk();
  buddy.classList.remove('is-falling','is-kicking','is-celebrating','is-tapped');
  pebble.hidden = true;
  currentPet = nextPet;
  if (currentPet === 'feibi') {
    character.innerHTML = `<svg class="pet-feibi-rig" viewBox="0 0 500 630" role="presentation" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs><mask id="feibiBodyMask"><rect width="500" height="630" fill="white"/><path d="M208 344 128 316Q111 310 100 327L86 354Q82 370 98 382L198 414 220 390Z M307 343 385 284Q419 258 434 251 451 251 463 269L454 290 368 360 326 386Z M211 474 291 474 293 583Q291 612 266 624L241 622Q220 617 218 591Z M303 446 342 431 389 480Q408 501 394 522 381 543 354 527L318 496Z" fill="black"/></mask><clipPath id="feibiLeftArm"><path d="M208 344 128 316Q111 310 100 327L86 354Q82 370 98 382L198 414 220 390Z"/></clipPath><clipPath id="feibiRightArm"><path d="M307 343 385 284Q419 258 434 251 451 251 463 269L454 290 368 360 326 386Z"/></clipPath><clipPath id="feibiLeftLeg"><path d="M211 474 291 474 293 583Q291 612 266 624L241 622Q220 617 218 591Z"/></clipPath><clipPath id="feibiRightLeg"><path d="M303 446 342 431 389 480Q408 501 394 522 381 543 354 527L318 496Z"/></clipPath></defs><image class="feibi-body-art" href="./assets/pets/feibi.png?v=feibi-rig-20261128-1" width="500" height="630" preserveAspectRatio="none" mask="url(#feibiBodyMask)"/><g class="feibi-limb feibi-left-arm" clip-path="url(#feibiLeftArm)"><image href="./assets/pets/feibi.png?v=feibi-rig-20261128-1" width="500" height="630" preserveAspectRatio="none"/></g><g class="feibi-limb feibi-right-arm" clip-path="url(#feibiRightArm)"><image href="./assets/pets/feibi.png?v=feibi-rig-20261128-1" width="500" height="630" preserveAspectRatio="none"/></g><g class="feibi-limb feibi-left-leg" clip-path="url(#feibiLeftLeg)"><image href="./assets/pets/feibi.png?v=feibi-rig-20261128-1" width="500" height="630" preserveAspectRatio="none"/></g><g class="feibi-limb feibi-right-leg" clip-path="url(#feibiRightLeg)"><image href="./assets/pets/feibi.png?v=feibi-rig-20261128-1" width="500" height="630" preserveAspectRatio="none"/></g></svg>`;
  } else {
    character.replaceChildren(document.querySelector('#buddyArtXiaoshi').content.cloneNode(true));
  }
  character.dataset.pet = currentPet;
  button.setAttribute('aria-label', `和${petDetails[currentPet].name}互動`);
  greetingIndex = 0;
  if (currentPet === 'feibi' && companionVisible && companionMotion) {
    scheduleWalk(4500);
    scheduleRandomEvent(18000 + Math.random() * 10000);
  }
}

function applyPosition(value) {
  companionPosition = typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : null;
  if (companionPosition === null) {
    buddy.style.removeProperty('left');
    buddy.style.removeProperty('right');
    buddy.classList.remove('is-left');
    return;
  }
  const maxLeft = Math.max(0, window.innerWidth - buddy.offsetWidth);
  buddy.style.right = 'auto';
  const left = companionPosition * maxLeft;
  buddy.style.left = `${left}px`;
  buddy.classList.toggle('is-left',left<maxLeft/2);
}

function speak(message, { celebrate = false, duration = 3600 } = {}) {
  bubble.textContent = message;
  bubble.hidden = false;
  buddy.classList.toggle('is-celebrating', celebrate);
  clearTimeout(bubbleTimer);
  clearTimeout(cheerTimer);
  bubbleTimer = setTimeout(() => { bubble.hidden = true; }, duration);
  if (celebrate) cheerTimer = setTimeout(() => buddy.classList.remove('is-celebrating'), 1200);
}

function setLeft(left) {
  const maxLeft = Math.max(0, window.innerWidth - buddy.offsetWidth);
  const position = Math.max(0, Math.min(maxLeft, left));
  buddy.style.right = 'auto';
  buddy.style.left = `${position}px`;
  buddy.classList.toggle('is-left',position<maxLeft/2);
  companionPosition = maxLeft ? position/maxLeft : 0;
}

function walkToRandomSpot() {
  const maxLeft = Math.max(0, window.innerWidth - buddy.offsetWidth);
  if (maxLeft < 24) return scheduleWalk(5000);
  const startLeft = buddy.getBoundingClientRect().left;
  const nextLeft = Math.random() * maxLeft;
  const travel = Math.abs(nextLeft - startLeft);
  if (travel < Math.min(90,maxLeft*.18)) return scheduleWalk(2500 + Math.random()*2500);
  const duration = Math.min(4800,Math.max(1600,travel*7));
  buddy.style.setProperty('--pet-walk-duration',`${duration}ms`);
  setLeft(startLeft);
  buddy.classList.toggle('is-facing-left',nextLeft<startLeft);
  void buddy.offsetWidth;
  buddy.classList.add('is-walking');
  requestAnimationFrame(() => { buddy.style.left = `${nextLeft}px`; });
  walkTimer = setTimeout(() => {
    buddy.classList.remove('is-walking');
    setLeft(nextLeft);
    scheduleWalk(4000 + Math.random()*5000);
  },duration+100);
}

function stopWalkForEvent() {
  freezeWalk();
  clearTimeout(walkTimer);
}

function triggerRandomEvent(kind) {
  if (!companionVisible || !companionMotion) return;
  stopWalkForEvent();
  buddy.classList.remove('is-kicking','is-falling','is-celebrating');
  if (kind === 'fall') {
    buddy.classList.add('is-falling');
    speak(['哎呀，跌了一跤！','唔！帽子差點飛走了。','踩空了……我馬上站起來！'][Math.floor(Math.random()*3)],{duration:2800});
    setTimeout(() => buddy.classList.remove('is-falling'),1300);
  } else {
    pebble.style.setProperty('--pebble-shift',Math.random()<.5?'-48px':'48px');
    pebble.hidden = false;
    buddy.classList.add('is-kicking');
    speak(['踢到小石頭了！','小石頭，陪我玩一下吧。','咻！把石頭踢遠一點。'][Math.floor(Math.random()*3)],{duration:2800});
    setTimeout(() => {buddy.classList.remove('is-kicking');pebble.hidden=true;},1150);
  }
  scheduleWalk(4500 + Math.random()*3500);
  scheduleRandomEvent(26000 + Math.random()*30000);
}

function noteInteraction() {
  lastInteractionAt = Date.now();
  clearPlayTimers();
}

function resumeAfterPageActivity() {
  if (!companionVisible || !companionMotion) return;
  lastInteractionAt = Date.now();
  clearPlayTimers();
  scheduleWalk(7000);
  scheduleRandomEvent(24000 + Math.random()*14000);
}

function greet() {
  if (suppressNextClick) {
    suppressNextClick = false;
    return;
  }
  noteInteraction();
  const greetings = petDetails[currentPet].greetings;
  speak(greetings[greetingIndex]);
  greetingIndex = (greetingIndex + 1) % greetings.length;
  buddy.classList.add('is-tapped');
  setTimeout(() => buddy.classList.remove('is-tapped'),650);
  scheduleWalk(5000 + Math.random()*3000);
  scheduleRandomEvent(20000 + Math.random()*20000);
}

button.addEventListener('click', event => {
  if (suppressNextClick) { suppressNextClick = false; return; }
  clearTimeout(clickTimer);
  if(event.detail>1){noteInteraction();window.studyFlowOpenAssistant?.();return;}
  clickTimer = setTimeout(greet, 400);
});

button.addEventListener('dblclick', event => {
  event.preventDefault();
  clearTimeout(clickTimer);
  noteInteraction();
  window.studyFlowOpenAssistant?.();
});

button.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  noteInteraction();
  freezeWalk();
  const rect = buddy.getBoundingClientRect();
  dragState = {pointerId:event.pointerId,startX:event.clientX,offsetX:event.clientX-rect.left,left:rect.left,moved:false};
  button.setPointerCapture(event.pointerId);
});

button.addEventListener('pointermove', event => {
  if (!dragState || dragState.pointerId !== event.pointerId || Math.abs(event.clientX-dragState.startX) < 6) return;
  dragState.moved = true;
  buddy.classList.add('is-dragging');
  const maxLeft = Math.max(0, window.innerWidth - buddy.offsetWidth);
  dragState.left = Math.max(0, Math.min(maxLeft, event.clientX-dragState.offsetX));
  setLeft(dragState.left);
  event.preventDefault();
});

function finishDrag(event) {
  if (!dragState || dragState.pointerId !== event.pointerId) return;
  if (dragState.moved) {
    const maxLeft = Math.max(1,window.innerWidth-buddy.offsetWidth);
    companionPosition = Math.max(0,Math.min(1,dragState.left/maxLeft));
    suppressNextClick = true;
    window.studyFlow?.setSetting?.('companionPosition',companionPosition);
    setTimeout(() => { suppressNextClick = false; },250);
  }
  dragState = null;
  buddy.classList.remove('is-dragging');
  scheduleWalk(5000 + Math.random()*3000);
  scheduleRandomEvent(20000 + Math.random()*20000);
}

button.addEventListener('pointerup',finishDrag);
button.addEventListener('pointercancel',finishDrag);
window.addEventListener('studyflow:pet-change',event => applyPet(event.detail?.pet));
window.addEventListener('studyflow:pet-position-change',event => applyPosition(event.detail?.position));
window.addEventListener('studyflow:pet-visibility-change',event => {
  companionVisible = event.detail?.visible !== false;
  buddy.hidden = !companionVisible;
  if (!companionVisible) { clearPlayTimers(); clearTimeout(bubbleTimer); clearTimeout(clickTimer); bubble.hidden = true; freezeWalk(); pebble.hidden = true; buddy.classList.remove('is-falling','is-kicking','is-celebrating','is-tapped'); }
  else if (companionMotion) { scheduleWalk(1500); scheduleRandomEvent(18000 + Math.random()*10000); }
});
window.addEventListener('studyflow:pet-motion-change',event => {
  companionMotion = event.detail?.enabled !== false;
  buddy.classList.toggle('is-motion-disabled',!companionMotion);
  if (!companionMotion) { clearPlayTimers(); freezeWalk(); pebble.hidden = true; buddy.classList.remove('is-falling','is-kicking','is-celebrating','is-tapped'); }
  else if (companionVisible) { scheduleWalk(1500); scheduleRandomEvent(18000 + Math.random()*10000); }
});
window.addEventListener('resize',() => applyPosition(companionPosition));
window.addEventListener('studyflow:task-completed',event => {
  if (!companionVisible) return;
  const title = String(event.detail?.title || '任務').trim();
  if (currentPet === 'feibi') {freezeWalk();clearTimeout(walkTimer);}
  speak(`「${title.slice(0,24)}${title.length>24?'…':''}」完成了！做得好。`,{celebrate:true,duration:4200});
  if (currentPet === 'feibi') scheduleWalk(5000);
});

document.addEventListener('visibilitychange',() => {
  if (document.hidden) {clearPlayTimers();freezeWalk();return;}
  if(companionVisible&&companionMotion){scheduleWalk(3000);scheduleRandomEvent(18000 + Math.random()*12000);}
});
document.addEventListener('pointerdown',event => {if(!buddy.contains(event.target))resumeAfterPageActivity();},{passive:true});
document.addEventListener('keydown',resumeAfterPageActivity);
window.addEventListener('wheel',resumeAfterPageActivity,{passive:true});

applyPet(window.studyFlow?.getSnapshot?.().settings?.companionPet || 'xiaoshi');
applyPosition(window.studyFlow?.getSnapshot?.().settings?.companionPosition ?? null);
const savedCompanionSettings=window.studyFlow?.getSnapshot?.().settings||{};
companionVisible=savedCompanionSettings.companionVisible!==false;
companionMotion=savedCompanionSettings.companionMotion!==false;
buddy.hidden=!companionVisible;
buddy.classList.toggle('is-motion-disabled',!companionMotion);
if(!companionVisible||!companionMotion)clearPlayTimers();

setTimeout(() => {
  if (!companionVisible || !bubble.hidden) return;
  speak(`嗨，我是${petDetails[currentPet].name}！點我聊聊天吧。`,{duration:4000});
},1100);
