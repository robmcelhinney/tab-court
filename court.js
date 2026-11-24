"use strict";

const $ = (id) => document.getElementById(id);
const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });
const relativeTime = new Intl.RelativeTimeFormat(undefined, { numeric: "always" });
const isPopup = browser.extension.getViews({ type: "popup" }).includes(window);
let docket;
let busy = false;

function eligible(tab) {
  return !tab.active && !tab.pinned && !tab.audible && !tab.hidden && !tab.incognito &&
    Number.isFinite(tab.lastAccessed) && /^https?:\/\//i.test(tab.url);
}

function ageOf(lastAccessed, now) {
  const minutes = Math.max(0, Math.floor((now - lastAccessed) / 60_000));
  if (minutes >= 1440) return relativeTime.format(-Math.floor(minutes / 1440), "day");
  if (minutes >= 60) return relativeTime.format(-Math.floor(minutes / 60), "hour");
  if (minutes >= 1) return relativeTime.format(-minutes, "minute");
  return "less than a minute ago";
}

function nextSaturday(now) {
  const days = (6 - now.getDay() + 7) % 7 || 7;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).getTime();
}

async function oldestCase(tabs) {
  const candidates = tabs.filter(eligible).sort((a, b) => a.lastAccessed - b.lastAccessed);
  for (const tab of candidates) {
    const record = await getTabRecord(tab.id);
    // A failed lookup is not an invitation to try an already dismissed tab.
    if (record !== null && !(record?.keptUrl === tab.url)) return tab;
  }
  return null;
}

async function recessList(tabs) {
  const entries = await Promise.all(tabs.filter(tab => tab.hidden && !tab.incognito).map(async (tab) => {
    const record = await getTabRecord(tab.id);
    return record?.until ? { tab, until: record.until } : null;
  }));
  return entries.filter(Boolean).sort((a, b) => a.until - b.until);
}

async function refresh(extra = false) {
  const now = new Date();
  const day = now.toDateString();
  const [tabs, { lastHearing }] = await Promise.all([
    browser.tabs.query({}), browser.storage.local.get("lastHearing"),
  ]);
  const heardToday = lastHearing === day;
  const [tab, recess] = await Promise.all([oldestCase(tabs), recessList(tabs)]);
  docket = extra || !heardToday ? tab : null;

  $("case-label").textContent = extra && heardToday && tab ? "Extra hearing" : "Today’s docket";
  $("case-heading").textContent = docket ? (docket.title || new URL(docket.url).hostname) :
    heardToday ? "Court adjourned" : "No cases on the docket";
  $("site").hidden = !docket;
  $("site").textContent = docket ? new URL(docket.url).hostname : "";
  $("charge").textContent = docket ? `Charge: last visited ${ageOf(docket.lastAccessed, now)}.` :
    tab ? "That’s one tab dealt with today. The next case can wait." :
      "No unreviewed tabs are eligible. Active, pinned, playing, and hidden tabs are skipped.";
  $("case-actions").hidden = !docket;
  $("next").hidden = !!docket || !tab;
  $("recess").hidden = recess.length === 0;
  $("snoozed").replaceChildren(...recess.map(entry => recessRow(entry, now)));
}

function recessRow({ tab, until }, now) {
  const item = document.createElement("li");
  const label = document.createElement("span");
  label.textContent = tab.title || tab.url || "Snoozed tab";
  const date = document.createElement("small");
  date.textContent = until <= now ? "Ready to return" : `Until ${dateFormat.format(until)}`;
  label.append(date);

  const restore = document.createElement("button");
  restore.type = "button";
  restore.textContent = until <= now ? "Return tab" : "End snooze";
  restore.setAttribute("aria-label", `${restore.textContent}: ${tab.title || tab.url || "snoozed tab"}`);
  restore.addEventListener("click", () => update(async () => {
    await browser.tabs.show(tab.id);
    await refresh();
    return "Returned to the tab bar.";
  }));
  item.append(label, restore);
  return item;
}

async function viewTab() {
  const shown = docket;
  if (!shown) return;
  const tab = await browser.tabs.get(shown.id).catch(() => null);
  if (!tab || tab.hidden || tab.url !== shown.url) {
    await refresh(true);
    return "That tab changed. Review the docket again.";
  }

  const selected = await browser.tabs.update(tab.id, { active: true });
  await browser.windows.update(selected.windowId, { focused: true });
  if (isPopup) window.close();
}

async function rule(verdict) {
  const shown = docket;
  if (!shown) return "";
  const tab = await browser.tabs.get(shown.id).catch(() => null);
  if (!tab || !eligible(tab) || tab.url !== shown.url || tab.lastAccessed !== shown.lastAccessed) {
    await refresh(true);
    return "That tab changed. Review the docket again.";
  }

  const now = new Date();
  let notice;
  if (verdict === "keep") {
    await browser.sessions.setTabValue(tab.id, recordKey, { keptUrl: tab.url });
    notice = "Case dismissed. This page stays open.";
  } else if (verdict === "close") {
    await browser.tabs.remove(tab.id);
    notice = "Tab closed. You can undo it from Firefox’s History menu.";
  } else {
    const until = nextSaturday(now);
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
    notice = `In recess until ${dateFormat.format(until)}.`;
  }

  await browser.storage.local.set({ lastHearing: now.toDateString() });
  await refresh();
  return notice;
}

async function update(action, focus = true) {
  if (busy) return;
  busy = true;
  $("notice").textContent = "";
  for (const button of document.querySelectorAll("button")) button.disabled = true;
  try {
    $("notice").textContent = (await action()) || "";
  } catch (error) {
    console.error(error);
    $("notice").textContent = "The court couldn’t finish that request. Reopen Tab Court to refresh the docket.";
  } finally {
    busy = false;
    for (const button of document.querySelectorAll("button")) button.disabled = false;
    if (focus) $("case-heading").focus();
  }
}

$("view").addEventListener("click", () => update(viewTab, false));
for (const verdict of ["keep", "close", "snooze"]) {
  $(verdict).addEventListener("click", () => update(() => rule(verdict)));
}
$("next").addEventListener("click", () => update(() => refresh(true)));
document.body.classList.toggle("new-tab", !isPopup);
void update(() => refresh(), false);
