# Tab Court

A Firefox desktop extension that puts your least-recently visited tab on trial. It reads Firefox’s existing tab timestamps, so it can hear a case on the day you install it.

## Try it in Firefox 140 or newer

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on…** and select this directory’s `manifest.json`.
3. Press **Ctrl+T** (**Cmd+T** on macOS) to open Tab Court in place of Firefox’s default New Tab page. You can still open the compact popup from **Extensions → Tab Court**.

This is an unsigned development build. Firefox removes temporary add-ons when you quit; repeat step 2 to reload it. A persistent install in standard Firefox requires a Mozilla-signed build.

If Tab Court is already loaded, click **Reload** next to it in `about:debugging#/runtime/this-firefox`. To restore Firefox’s default New Tab page, disable or remove Tab Court.

## How court works

- **View tab** switches to the existing tab, even in another Firefox window. It leaves the New Tab page open, doesn’t open a duplicate, and doesn’t count as a verdict.
- **Keep** leaves the page open and dismisses that URL for that tab. If you navigate that tab to a different URL, it can be considered again.
- **Close tab** closes it in Firefox. If you change your mind, use Firefox’s **History → Recently Closed Tabs**.
- **Snooze until Saturday** hides the existing tab without closing or reloading it. It returns to the tab bar without taking focus at local midnight on the next Saturday while the extension is running. **In recess** lets you return it early. The first time a tab is hidden, Firefox may explain how hidden tabs work.
- The court adjourns after one verdict per local day. Choose **Hear another case** if you want to keep going. Active, pinned, audible, already hidden, and non-web tabs are skipped.

Tab titles, URLs, and timestamps are used locally to show the docket. The daily hearing date and per-tab verdicts are stored in Firefox. Tab Court sends nothing off-device, doesn’t read page content or browsing history, and doesn’t run in private windows.
