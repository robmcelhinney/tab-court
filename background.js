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
      const tabs = lastHearing === new Date().toDateString() ? [] : await browser.tabs.query({});
      const tab = await pendingCase(tabs) || await oldestCase(tabs);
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
browser.tabs.onRemoved.addListener((tabId) => void clearPending(tabId));
browser.tabs.onUpdated.addListener((tabId, change) => {
  if (change.url !== undefined) void clearPending(tabId, change.url);
}, { properties: ["url"] });
browser.storage.onChanged.addListener((changes, area) => {
  if ((area === "local" && changes.lastHearing) || (area === "session" && changes.pendingCase)) void updateBadge();
});

browser.alarms.onAlarm.addListener(({ name }) => {
  if (name.startsWith(alarmPrefix)) {
    void handleRecess(Number(name.slice(alarmPrefix.length))).catch(console.error);
  } else if (name === nextDayAlarm) {
    scheduleNextDay();
    void updateBadge();
  }
});

browser.runtime.onMessage.addListener((message) => {
  if (message.type !== "verdict") return;
  return ruleCase(message.tab, message.verdict);
});

async function clearPending(tabId, url) {
  const { pendingCase: pending } = await browser.storage.session.get("pendingCase");
  if (pending?.id === tabId && (url === undefined || pending.url !== url)) {
    await browser.storage.session.remove("pendingCase");
  }
}

async function ruleCase(shown, verdict) {
  const tab = await browser.tabs.get(shown.id).catch(() => null);
  const pending = shown.pending && tab && await pendingCase([tab]);
  if (!tab || !(pending || eligible(tab)) || tab.url !== shown.url ||
      (!pending && tab.lastAccessed !== shown.lastAccessed)) {
    return "That tab changed. Review the docket again.";
  }

  const now = new Date();
  let notice;
  if (verdict === "keep") {
    await browser.sessions.setTabValue(tab.id, recordKey, { keptUrl: tab.url });
    notice = "Case dismissed. This page stays open.";
  } else if (verdict === "close") {
    await browser.tabs.remove(tab.id);
    notice = "Tab closed. Restore it from History → Recently Closed Tabs.";
  } else if (verdict === "snooze") {
    const days = (6 - now.getDay() + 7) % 7 || 7;
    const until = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).getTime();
    if (tab.active) {
      const other = (await browser.tabs.query({ windowId: tab.windowId })).find(t => t.id !== tab.id && !t.hidden);
      if (other) await browser.tabs.update(other.id, { active: true });
      else await browser.tabs.create({ windowId: tab.windowId });
    }
    await browser.sessions.setTabValue(tab.id, recordKey, { until });
    try {
      const hidden = await browser.tabs.hide(tab.id);
      if (!hidden.includes(tab.id)) {
        await browser.sessions.removeTabValue(tab.id, recordKey);
        return "Firefox can’t hide this tab right now. No verdict was recorded.";
      }
    } catch (error) {
      await browser.sessions.removeTabValue(tab.id, recordKey).catch(() => {});
      throw error;
    }
    const date = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });
    notice = `In recess until ${date.format(until)}.`;
  } else {
    return "Unknown verdict.";
  }

  await browser.storage.local.set({ lastHearing: now.toDateString() });
  await browser.storage.session.remove("pendingCase");
  return notice;
}

function initialize() {
  scheduleNextDay();
  void updateBadge();
  void rebuildAlarms().catch(console.error);
}

browser.runtime.onStartup.addListener(initialize);
browser.runtime.onInstalled.addListener(initialize);
