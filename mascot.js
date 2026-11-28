const button = document.querySelector('#buddyButton');
const bubble = document.querySelector('#buddyBubble');
const buddy = document.querySelector('#studyBuddy');

const greetings = [
  '嗨，我是小拾！今天也一起慢慢前進吧。',
  '記得休息一下，喝口水也很好。',
  '先完成一小步，就很棒了。',
  '需要幫忙安排任務時，隨時點點我！'
];

let greetingIndex = 0;
let bubbleTimer;
let cheerTimer;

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
  speak(greetings[greetingIndex]);
  greetingIndex = (greetingIndex + 1) % greetings.length;
});

window.addEventListener('studyflow:task-completed', event => {
  const title = String(event.detail?.title || '任務').trim();
  const shortTitle = title.length > 26 ? `${title.slice(0, 25)}…` : title;
  speak(`「${shortTitle}」完成了！做得好，再休息一下吧。`, { celebrate: true, duration: 5200 });
});

// A single quiet hello introduces the companion without interrupting page load.
setTimeout(() => {
  if (!bubble.hidden) return;
  speak('嗨，我是小拾！點我聊聊天吧。', { duration: 4000 });
}, 1100);
