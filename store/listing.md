# Chrome Web Store listing · English

**Name:** TheTool - All-in-One Productivity Tools

**Summary:** Calculator, stopwatch, countdown, Pomodoro, calendar, notes, tab lists and date math in one offline popup.

**Support:** https://github.com/enderunal/TheTool/issues

## Detailed description

Check a deadline, run a focus session or jot something down without leaving your current tab. Open TheTool from the Chrome toolbar and pick up where you left off. No account required.

• Calculate with expressions, percentages, memory and recent results. Copy the answer with one click.

• Start a countdown from a preset or set your own duration. Record stopwatch laps and copy split times into a spreadsheet.

• Set your own Pomodoro focus and break lengths, mute alerts and see today's completed sessions. Timer alerts can still appear when the popup is closed.

• Check ISO week numbers, compare two dates or add and subtract time.

• Search and pin notes. Open a larger editor when a quick thought grows into a longer draft.

• Copy the current window's tabs or all open tabs, with optional titles and numbering. Paste the list to reopen links in this window, a new window or an allowed Incognito window.

Use Alt+1 through Alt+8 inside the popup to switch tools. Choose from 22 light and dark themes or switch modes from the sidebar.

The tools work offline. Notes are local by default. Existing synced notes use Chrome sync. TheTool has no analytics or developer-operated data service.

More apps opens a short list of optional extensions from the same developer. You can hide these recommendations and the sidebar shortcut in Settings → About. The links open the Chrome Web Store only when you select them.

## What's new in 1.4.2

The new sidebar labels all eight tools and shows which clocks are running. Switch between light and dark with one click, preview themes in Settings and edit notes in a separate window. This update also improves timer recovery, note autosave, calculator precision and month-end navigation. If Incognito access is unavailable, TheTool leaves the list in place instead of reopening it in a regular window.

## Dashboard reference — not part of the description

**Existing item:** https://chromewebstore.google.com/detail/mfecjgfjchddmdkcpmgpkadomoflbngh

**Language and category:** English. Keep the existing Tools category if it remains available.

**Support:** https://github.com/enderunal/TheTool/issues

**Privacy policy:** Keep the existing public HTTPS policy URL if it matches privacy.md. If using https://github.com/enderunal/TheTool/blob/main/privacy.md, check the live text without signing in first. Local edits do not change that page.

**Privacy disclosures:** Review Web history (tab titles and URLs), user-provided content (notes and calculations), and existing Chrome sync preferences against the dashboard definitions. The extension processes this data to provide the tools, not for analytics, targeting or resale. The recommendations are static, can be hidden, and open the store only on request.

**Single purpose:** Provide quick, user-initiated productivity tasks in a single toolbar workspace without navigating away from the current page.

**Permission justifications**

- `storage`: Persist tool preferences, the last tool, calculator history, stopwatch laps, timers and notes. Notes use local storage by default. Existing sync users retain Chrome sync support.
- `alarms`: Wake the extension service worker when a countdown or Pomodoro phase ends, even after the popup closes.
- `notifications`: Show completion alerts for unmuted clocks.
- `tabs`: Read titles and URLs only when the user explicitly asks to copy a tab list. The list is written to the clipboard, not sent to a server. Reopening links requires a separate user action.
- `contextMenus`: Provide the Settings shortcut on the extension's toolbar context menu.

**Remote code:** None. JavaScript, the font, icons and landscape artwork are included in the extension.

**Reviewer instructions:** No login or setup is required. Open the toolbar popup, select a tool, or use Alt+1 through Alt+8. To check a background alarm, select Timer, choose 45s, unmute alerts, start it and close the popup. For tab lists use a few non-sensitive test tabs. Incognito is optional and requires Chrome's “Allow in Incognito” switch.
