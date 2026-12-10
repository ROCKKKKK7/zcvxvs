import { getSettings, saveSettings } from '../utils/storage.js';

const form = document.querySelector('#settings');
const status = document.querySelector('#status');
const { badgeColor, maxItems, autoMarkRead } = form.elements;

async function restore() {
  const settings = await getSettings();

  badgeColor.value = settings.badgeColor;
  maxItems.value = settings.maxItems;
  autoMarkRead.checked = settings.autoMarkRead;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  await saveSettings({
    badgeColor: badgeColor.value,
    maxItems: Number(maxItems.value),
    autoMarkRead: autoMarkRead.checked
  });

  status.textContent = 'Настройки сохранены';
  setTimeout(() => {
    status.textContent = '';
  }, 1500);
});

restore();
