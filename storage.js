export const DEFAULT_SETTINGS = {
  badgeColor: '#1f1f1f',
  maxItems: 50,
  autoMarkRead: true
};

const SAVABLE_PROTOCOLS = ['http:', 'https:', 'file:'];

const withLock = (task) => navigator.locks.request('clips', task);

const writeClips = (clips) => chrome.storage.local.set({ clips });

export function isSavableUrl(url) {
  try {
    return SAVABLE_PROTOCOLS.includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

export async function getClips() {
  const { clips } = await chrome.storage.local.get({ clips: [] });
  return clips;
}

export async function getSettings() {
  return chrome.storage.sync.get(DEFAULT_SETTINGS);
}

export async function saveSettings(settings) {
  await chrome.storage.sync.set(settings);
}

export function addClip({ type, text = '', title = '', url = '' }) {
  return withLock(async () => {
    const clips = await getClips();

    if (clips.some((clip) => clip.url === url && clip.text === text)) {
      return { added: false, reason: 'duplicate' };
    }

    const clip = {
      id: crypto.randomUUID(),
      type,
      text,
      title,
      url,
      createdAt: Date.now(),
      read: false
    };
    const { maxItems } = await getSettings();

    await writeClips([clip, ...clips].slice(0, maxItems));
    return { added: true, clip };
  });
}

export function removeClip(id) {
  return withLock(async () => {
    const clips = await getClips();
    await writeClips(clips.filter((clip) => clip.id !== id));
  });
}

export function toggleClipRead(id) {
  return withLock(async () => {
    const clips = await getClips();
    await writeClips(clips.map((clip) => (clip.id === id ? { ...clip, read: !clip.read } : clip)));
  });
}

export function markClipRead(id) {
  return withLock(async () => {
    const clips = await getClips();
    await writeClips(clips.map((clip) => (clip.id === id ? { ...clip, read: true } : clip)));
  });
}

export function clearReadClips() {
  return withLock(async () => {
    const clips = await getClips();
    await writeClips(clips.filter((clip) => !clip.read));
  });
}
