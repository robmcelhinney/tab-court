"use strict";

function eligible(tab) {
  return !tab.active && !tab.pinned && !tab.audible && !tab.hidden && !tab.incognito &&
    Number.isFinite(tab.lastAccessed) && /^https?:\/\//i.test(tab.url);
}

async function oldestCase(tabs) {
  const candidates = tabs.filter(eligible).sort((a, b) => a.lastAccessed - b.lastAccessed);
  for (const tab of candidates) {
    const record = await getTabRecord(tab.id);
    // A failed lookup is not an invitation to try an already dismissed tab.
    if (record !== null && record?.keptUrl !== tab.url) return tab;
  }
  return null;
}

async function pendingCase(tabs) {
  const { pendingCase: pending } = await browser.storage.session.get("pendingCase");
  if (!pending) return null;
  const tab = tabs.find(candidate => candidate.id === pending.id && candidate.url === pending.url);
  return tab && eligible({ ...tab, active: false }) ? { ...tab, pending: true } : null;
}
