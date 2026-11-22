"use strict";

const recordKey = "tab-court-verdict";

function getTabRecord(tabId) {
  // A tab can disappear between the query and the session lookup.
  return browser.sessions.getTabValue(tabId, recordKey).catch(() => null);
}
