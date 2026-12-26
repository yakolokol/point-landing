const tabs = [...document.querySelectorAll('[data-shot]')];
const captions = {
  solid: ['Дубовая балясина в объёмном предпросмотре POINT', 'Поверни деталь и оцени форму в выбранном материале.'],
  profile: ['Чистовой профиль балясины', 'Чистовой контур и его зеркальное отражение.'],
  layers: ['Выделенная кривая Безье и список слоёв', 'Управляющие точки Безье и настройки выбранного слоя.'],
  offsets: ['Два черновых оффсета над чистовым профилем', 'Два отступа от одной основы. У каждого свой цвет.']
};
function selectShot(tab, focus = false) {
  for (const item of tabs) {
    item.setAttribute('aria-selected', item === tab);
    item.tabIndex = item === tab ? 0 : -1;
  }
  const name = tab.dataset.shot;
  const shot = document.querySelector('#shot');
  shot.src = 'assets/' + name + '.webp';
  shot.alt = captions[name][0];
  shot.classList.remove('shot-change');
  void shot.offsetWidth;
  shot.classList.add('shot-change');
  document.querySelector('#shot-description').textContent = captions[name][1];
  document.querySelector('#shot-panel').setAttribute('aria-labelledby', tab.id);
  if (focus) tab.focus();
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectShot(tab));
  tab.addEventListener('keydown', event => {
    const target = {ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1}[event.key];
    if (target === undefined) return;
    event.preventDefault();
    selectShot(tabs[target], true);
  });
});

document.querySelectorAll('[data-motion]').forEach(button => {
  const image = button.parentElement.querySelector('img');
  const poster = image.src;
  button.addEventListener('click', () => {
    const playing = button.getAttribute('aria-pressed') === 'true';
    image.src = playing ? poster : 'assets/' + button.dataset.motion;
    button.setAttribute('aria-pressed', String(!playing));
    button.textContent = playing ? 'Показать в работе' : 'Остановить';
  });
});

const dialog = document.querySelector('#download-dialog');
const form = document.querySelector('#download-form');
const code = document.querySelector('#download-code');
const statusLine = document.querySelector('#download-message');
const submit = form.querySelector('[type="submit"]');
document.querySelector('#download-open').addEventListener('click', () => { dialog.showModal(); code.focus(); });
dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => { form.reset(); statusLine.textContent = ''; });
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  statusLine.textContent = 'Проверяем пароль…';
  try {
    const response = await fetch(form.action, {method:'POST', body:new URLSearchParams({code:code.value})});
    if (response.status === 401) { statusLine.textContent = 'Неверный пароль.'; code.select(); return; }
    if (response.status === 429) { statusLine.textContent = 'Слишком много попыток. Попробуй через 15 минут.'; return; }
    if (!response.ok) throw new Error('Download unavailable');
    const {url} = await response.json();
    const downloadOrigin = new URL(form.action).origin;
    const href = new URL(url, downloadOrigin);
    if (href.origin !== downloadOrigin || href.pathname !== '/api/portable') throw new Error('Invalid download location');
    const link = document.createElement('a');
    link.href = href.href;
    link.download = 'POINT-Portable-Windows.zip';
    link.click();
    dialog.close();
  } catch {
    statusLine.textContent = 'Скачивание сейчас недоступно. Попробуй позже.';
  } finally { submit.disabled = false; }
});
