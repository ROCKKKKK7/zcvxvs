import {
  addClip,
  clearReadClips,
  getClips,
  getSettings,
  isSavableUrl,
  markClipRead,
  removeClip,
  toggleClipRead
} from '../utils/storage.js';

const list = document.querySelector('#list');
const empty = document.querySelector('#empty');
const message = document.querySelector('#message');
const search = document.querySelector('#search');
const filter = document.querySelector('#filter');
const template = document.querySelector('#clip-template');

const TYPE_LABELS = { quote: 'Цитата', page: 'Страница' };

let clips = [];

function showMessage(text, isWarning = false) {
  message.textContent = text;
  message.classList.toggle('warning', isWarning);
  message.hidden = false;
}

function getHost(url) {
  try {
    return new URL(url).hostname || 'локальный файл';
  } catch {
    return '';
  }
}

function matches(clip, query) {
  if (filter.value === 'unread' && clip.read) {
    return false;
  }

  if (filter.value === 'quote' && clip.type !== 'quote') {
    return false;
  }

  return [clip.text, clip.title, clip.url].some((value) => value.toLowerCase().includes(query));
}

function createItem(clip) {
  const item = template.content.firstElementChild.cloneNode(true);
  const quote = item.querySelector('.quote');
  const link = item.querySelector('.link');
  const date = item.querySelector('time');

  item.dataset.id = clip.id;
  item.classList.toggle('read', clip.read);
  item.querySelector('.type').textContent = TYPE_LABELS[clip.type];
  item.querySelector('.host').textContent = getHost(clip.url);
  date.textContent = new Date(clip.createdAt).toLocaleString('ru-RU', {
    dateStyle: 'short',
    timeStyle: 'short'
  });
  date.dateTime = new Date(clip.createdAt).toISOString();
  quote.textContent = clip.text;
  quote.hidden = clip.type !== 'quote';
  link.textContent = clip.title || clip.url;
  link.title = clip.url;
  item.querySelector('[data-action="toggle"]').textContent = clip.read ? 'Не прочитано' : 'Прочитано';

  return item;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const visible = clips.filter((clip) => matches(clip, query));

  list.replaceChildren(...visible.map(createItem));
  empty.textContent = clips.length ? 'Ничего не найдено' : 'Сохранённых записей пока нет';
  empty.hidden = visible.length > 0;
}

async function refresh() {
  clips = await getClips();
  render();
}

async function openClip(clip) {
  const { autoMarkRead } = await getSettings();

  if (autoMarkRead) {
    await markClipRead(clip.id);
  }

  await chrome.tabs.create({ url: clip.url });
}

document.querySelector('#save-tab').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab || !isSavableUrl(tab.url)) {
    showMessage('Системные страницы браузера (chrome://, edge://) сохранить нельзя.', true);
    return;
  }

  const { added } = await addClip({ type: 'page', title: tab.title || tab.url, url: tab.url });
  showMessage(added ? 'Страница сохранена.' : 'Эта страница уже сохранена.', !added);
});

list.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action]');

  if (!target) {
    return;
  }

  event.preventDefault();

  const id = target.closest('.clip').dataset.id;
  const clip = clips.find((item) => item.id === id);

  if (!clip) {
    return;
  }

  switch (target.dataset.action) {
    case 'open':
      await openClip(clip);
      break;
    case 'toggle':
      await toggleClipRead(id);
      break;
    case 'copy':
      await navigator.clipboard.writeText(clip.type === 'quote' ? clip.text : clip.url);
      showMessage('Скопировано в буфер обмена.');
      break;
    case 'remove':
      await removeClip(id);
      break;
  }
});

search.addEventListener('input', render);
filter.addEventListener('change', render);

document.querySelector('#clear-read').addEventListener('click', clearReadClips);

document.querySelector('#export').addEventListener('click', async () => {
  const data = JSON.stringify(await getClips(), null, 2);
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = 'web-clipper-export.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.querySelector('#options').addEventListener('click', (event) => {
  event.preventDefault();
  chrome.runtime.openOptionsPage();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.clips) {
    refresh();
  }
});

refresh();
