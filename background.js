import { addClip, getClips, getSettings, isSavableUrl } from './utils/storage.js';

const FLASH_DURATION = 800;
const FLASH_STYLES = {
  OK: '#1e8e3e',
  DUP: '#e37400',
  ERR: '#d93025'
};

let flashTimer = null;

async function updateBadge() {
  const [clips, { badgeColor }] = await Promise.all([getClips(), getSettings()]);

  if (flashTimer !== null) {
    return;
  }

  const unread = clips.filter((clip) => !clip.read).length;
  let text = '';

  if (unread > 99) {
    text = '99+';
  } else if (unread > 0) {
    text = String(unread);
  }

  await chrome.action.setBadgeBackgroundColor({ color: badgeColor });
  await chrome.action.setBadgeText({ text });
}

async function flashBadge(text) {
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    flashTimer = null;
    updateBadge();
  }, FLASH_DURATION);

  await chrome.action.setBadgeBackgroundColor({ color: FLASH_STYLES[text] });
  await chrome.action.setBadgeText({ text });
}

async function saveAndNotify(data) {
  if (!isSavableUrl(data.url)) {
    await flashBadge('ERR');
    return;
  }

  const { added } = await addClip(data);
  await flashBadge(added ? 'OK' : 'DUP');
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'save-selection',
      title: 'Сохранить цитату в Web Clipper',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'save-page',
      title: 'Сохранить страницу в Web Clipper',
      contexts: ['page']
    });
  });
  updateBadge();
});

chrome.runtime.onStartup.addListener(() => {
  updateBadge();
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const url = tab?.url || info.pageUrl || '';
  const title = tab?.title || url;

  if (info.menuItemId === 'save-selection' && info.selectionText) {
    await saveAndNotify({ type: 'quote', text: info.selectionText.trim(), title, url });
  } else if (info.menuItemId === 'save-page') {
    await saveAndNotify({ type: 'page', title, url });
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'save-current-tab') {
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (tab) {
    await saveAndNotify({ type: 'page', title: tab.title || tab.url, url: tab.url || '' });
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  const clipsChanged = areaName === 'local' && changes.clips;
  const settingsChanged = areaName === 'sync';

  if (clipsChanged || settingsChanged) {
    updateBadge();
  }
});
