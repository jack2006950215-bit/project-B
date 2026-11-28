const button = document.querySelector('#buddyButton');
const bubble = document.querySelector('#buddyBubble');
const buddy = document.querySelector('#studyBuddy');
const character = document.querySelector('#buddyCharacter');
const nameBadge = buddy.querySelector('.buddy-name');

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

let currentPet = '';
let greetingIndex = 0;
let bubbleTimer;
let cheerTimer;

function applyPet(pet) {
  const nextPet = petDetails[pet] ? pet : 'xiaoshi';
  if (nextPet === currentPet && character.childElementCount) return;
  currentPet = nextPet;
  character.replaceChildren(document.querySelector(`#buddyArt${currentPet === 'feibi' ? 'Feibi' : 'Xiaoshi'}`).content.cloneNode(true));
  character.dataset.pet = currentPet;
  nameBadge.textContent = petDetails[currentPet].name;
  button.setAttribute('aria-label', `和${petDetails[currentPet].name}說話`);
  greetingIndex = 0;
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

button.addEventListener('click', () => {
  const greetings = petDetails[currentPet].greetings;
  speak(greetings[greetingIndex]);
  greetingIndex = (greetingIndex + 1) % greetings.length;
});

window.addEventListener('studyflow:pet-change', event => applyPet(event.detail?.pet));

window.addEventListener('studyflow:task-completed', event => {
  const title = String(event.detail?.title || '任務').trim();
  const shortTitle = title.length > 26 ? `${title.slice(0, 25)}…` : title;
  speak(`「${shortTitle}」完成了！做得好，再休息一下吧。`, { celebrate: true, duration: 5200 });
});

applyPet(window.studyFlow?.getSnapshot?.().settings?.companionPet || 'xiaoshi');

// A single quiet hello introduces the companion without interrupting page load.
setTimeout(() => {
  if (!bubble.hidden) return;
  speak(`嗨，我是${petDetails[currentPet].name}！點我聊聊天吧。`, { duration: 4000 });
}, 1100);
