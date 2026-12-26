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
const portableSize = 34862208;
const partSize = 720896;
const partCount = Math.ceil(portableSize / partSize);
let download;
document.querySelector('#download-open').addEventListener('click', () => { dialog.showModal(); code.focus(); });
dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => { download?.abort(); form.reset(); statusLine.textContent = ''; });

async function loadPortable(signal) {
  const parts = [];
  let received = 0;
  for (let start = 0; start < partCount; start += 6) {
    const batch = Array.from({length:Math.min(6, partCount - start)}, (_, index) => start + index);
    const buffers = await Promise.all(batch.map(async index => {
      const name = String(index).padStart(2, '0');
      const response = await fetch('download/parts-1.0.1/part-' + name + '.bin', {signal});
      if (!response.ok) throw new Error('Portable file unavailable');
      const part = await response.arrayBuffer();
      if (part.byteLength !== Math.min(partSize, portableSize - index * partSize)) throw new Error('Incomplete Portable file');
      received += part.byteLength;
      statusLine.textContent = 'Загрузка архива… ' + Math.floor(received * 100 / portableSize) + '%';
      return part;
    }));
    parts.push(...buffers);
  }
  return new Blob(parts, {type:'application/zip'});
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  if (code.value !== '251270') { statusLine.textContent = 'Неверный пароль.'; code.select(); return; }
  submit.disabled = true;
  download = new AbortController();
  statusLine.textContent = 'Загрузка архива… 0%';
  try {
    const archive = await loadPortable(download.signal);
    const href = URL.createObjectURL(archive);
    const link = document.createElement('a');
    link.href = href;
    link.download = 'POINT-Portable-Windows.zip';
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
    dialog.close();
  } catch {
    if (!download.signal.aborted) statusLine.textContent = 'Не удалось скачать архив. Попробуй ещё раз.';
  } finally {
    download.abort();
    download = undefined;
    submit.disabled = false;
  }
});
