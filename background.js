"use strict";

const alarmPrefix = "tab-court-recess:";

async function handleRecess(tabId) {
  const [tab, record] = await Promise.all([
    browser.tabs.get(tabId).catch(() => null), getTabRecord(tabId),
  ]);
  if (!tab?.hidden || tab.incognito || !record?.until) return;

  if (record.until <= Date.now()) {
    await browser.tabs.show(tabId);
  } else {
    browser.alarms.create(alarmPrefix + tabId, { when: record.until });
  }
}

async function rebuildAlarms() {
  const tabs = await browser.tabs.query({ hidden: true });
  await Promise.all(tabs.map(tab => handleRecess(tab.id)));
}

async function endRecess(tabId) {
  const record = await getTabRecord(tabId);
  if (!record?.until) return;
  await browser.alarms.clear(alarmPrefix + tabId);
  if ((await browser.tabs.get(tabId).catch(() => null))?.hidden === false) {
    await browser.sessions.removeTabValue(tabId, recordKey);
  }
}

browser.tabs.onUpdated.addListener((tabId, { hidden }) => {
  if (hidden === true) void handleRecess(tabId).catch(console.error);
  if (hidden === false) void endRecess(tabId).catch(console.error);
}, { properties: ["hidden"] });

browser.alarms.onAlarm.addListener(({ name }) => {
  if (name.startsWith(alarmPrefix)) {
    void handleRecess(Number(name.slice(alarmPrefix.length))).catch(console.error);
  }
});

browser.runtime.onStartup.addListener(() => { void rebuildAlarms().catch(console.error); });
browser.runtime.onInstalled.addListener(() => { void rebuildAlarms().catch(console.error); });
