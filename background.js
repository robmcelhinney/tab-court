"use strict";

const alarmPrefix = "tab-court-recess:";
const nextDayAlarm = "tab-court-next-day";
let badgeQueued = false;
let updatingBadge = false;

function scheduleNextDay() {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  browser.alarms.create(nextDayAlarm, { when: midnight.getTime() });
}

async function updateBadge() {
  badgeQueued = true;
  if (updatingBadge) return;
  updatingBadge = true;

  while (badgeQueued) {
    badgeQueued = false;
    try {
      const { lastHearing } = await browser.storage.local.get("lastHearing");
      const tab = lastHearing === new Date().toDateString() ? null : await oldestCase(await browser.tabs.query({}));
      await browser.action.setBadgeText({ text: tab ? "1" : "" });
    } catch (error) {
      console.error(error);
    }
  }
  updatingBadge = false;
}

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

browser.tabs.onCreated.addListener(updateBadge);
browser.tabs.onRemoved.addListener(updateBadge);
browser.tabs.onActivated.addListener(updateBadge);
browser.tabs.onUpdated.addListener(updateBadge, { properties: ["url", "audible", "hidden", "pinned"] });
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.lastHearing) void updateBadge();
});

browser.alarms.onAlarm.addListener(({ name }) => {
  if (name.startsWith(alarmPrefix)) {
    void handleRecess(Number(name.slice(alarmPrefix.length))).catch(console.error);
  } else if (name === nextDayAlarm) {
    scheduleNextDay();
    void updateBadge();
  }
});

function initialize() {
  scheduleNextDay();
  void updateBadge();
  void rebuildAlarms().catch(console.error);
}

browser.runtime.onStartup.addListener(initialize);
browser.runtime.onInstalled.addListener(initialize);
