# Tab Court

Tab Court is a Firefox desktop extension that puts your least-recently visited tab on trial. View it, then decide whether to keep it, close it, or snooze it until Saturday. The court hears one case a day by default, with an option to keep going.

It uses Firefox’s existing tab timestamps, so it can hear a case on the day you install it. Your tab data stays on your device.

## Screenshots

The popup in light and dark mode, shown with example tab data:

<img src="screenshots/light.png" alt="Tab Court showing a tab on trial in light mode" width="360"> <img src="screenshots/dark.png" alt="Tab Court adjourned with a snoozed tab in dark mode" width="360">

## Try it in Firefox 140 or newer

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on…** and select this directory’s `manifest.json`.
3. Open **Extensions → Tab Court**. Use its gear menu and choose **Pin to Toolbar** to see the daily badge. Firefox’s New Tab page is unchanged.

This is an unsigned development build. Firefox removes temporary add-ons when you quit; repeat step 2 to reload it. A persistent install in standard Firefox requires a Mozilla-signed build.

If Tab Court is already loaded, click **Reload** next to it in `about:debugging#/runtime/this-firefox` to pick up updates.

## How court works

- The toolbar shows **1** when there’s a case and you haven’t ruled today. It clears after a verdict and returns the next day if there’s another eligible tab.
- **View tab** switches to the existing tab, even in another Firefox window. It doesn’t open a duplicate or count as a verdict. During the current browser session, reopen Tab Court to keep, close, or snooze that same tab; it remains the pending case while active. If snoozing it leaves its window with no visible tab, Firefox opens a new tab.
- **Keep** leaves the page open and dismisses that URL for that tab. If you navigate that tab to a different URL, it can be considered again.
- **Close tab** closes it in Firefox. If you change your mind, use Firefox’s **History → Recently Closed Tabs**.
- **Snooze until Saturday** hides the existing tab without closing or reloading it. It returns to the tab bar without taking focus at local midnight on the next Saturday while the extension is running. **In recess** lets you return it early. The first time a tab is hidden, Firefox may explain how hidden tabs work.
- The court adjourns after one verdict per local day. Choose **Hear another case** if you want to keep going. Active, pinned, audible, already hidden, and non-web tabs are skipped.

Tab titles, URLs, and timestamps are used locally to show the docket. The daily hearing date and per-tab verdicts are stored in Firefox. Tab Court sends nothing off-device, doesn’t read page content or browsing history, and doesn’t run in private windows.

## Licence

Tab Court is available under the [MIT License](LICENCE).
