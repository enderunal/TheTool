# TheTool

A Chrome extension for quick calculations, focus sessions, planning and notes. All eight tools work offline from the popup.

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/mfecjgfjchddmdkcpmgpkadomoflbngh)** · [GitHub Releases](https://github.com/enderunal/TheTool/releases) · [Keyboard shortcuts](#keyboard-shortcuts)

**More extensions** · [UnaSession](https://chromewebstore.google.com/detail/unasession-session-tab-ma/ddkljpcfkfjfemcjjjjmanobgfeekoef) · [UnaSuspender](https://chromewebstore.google.com/detail/unasuspender-theonesuspen/kbnejigpbcogccaakoafohhkpjpdnipo)

![TheTool calculator and sidebar showing all eight tools](store/01-overview.png)

## Screenshots

| Stopwatch and Pomodoro | Calendar and date math |
| --- | --- |
| [![Light stopwatch with lap splits and dark Pomodoro with focus statistics](store/02-focus.png)](store/02-focus.png) | [![Calendar with ISO week numbers and a date difference calculation](store/03-planning.png)](store/03-planning.png) |

| Notes and tab lists | Countdown timer and themes |
| --- | --- |
| [![A travel note and a list of tabs ready to reopen](store/04-workspace.png)](store/04-workspace.png) | [![Countdown timer in Amethyst dark and the theme picker showing all 22 choices](store/05-themes.png)](store/05-themes.png) |

## Features

- **Calculator** supports expressions, percentages, memory and history.
- **Stopwatch** records split times and exports laps as tab-separated values.
- **Countdown and Pomodoro** have mute controls and background alerts. Chrome may delay alarms while asleep or for short timers. Disable auto-advance in **Pomodoro → Durations** to stop at each phase.
- **Calendar and date math** show ISO week numbers, calculate elapsed time and add or subtract durations.
- **Notes** are searchable, pinnable and autosaved, with a detachable editor.
- **Tab lists** can be copied and reopened in the current window, a new window or Incognito.

Pick a tool from the sidebar or use <kbd>Alt</kbd> + <kbd>1</kbd> through <kbd>8</kbd>. A green dot marks a running clock. The sidebar moon or sun switches between light and dark, and **Settings → Appearance** previews all 22 themes. Settings opens separately and keeps your last tool selected.

**More apps** opens **Settings → About** with optional links to UnaSuspender and UnaSession. Choose **Hide** to remove both the cards and the sidebar shortcut. **Show developer recommendations** on the About page restores them. This preference stays in your local Chrome profile.

## Installation

Install from the [Chrome Web Store](https://chromewebstore.google.com/detail/mfecjgfjchddmdkcpmgpkadomoflbngh), or load a copy from [GitHub Releases](https://github.com/enderunal/TheTool/releases).

### Load an unpacked copy

1. Extract the release ZIP or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" (top-right toggle)
4. Click "Load unpacked" and select the TheTool folder
5. Pin the extension to your toolbar for quick access

## Privacy

Inter, icons and illustrations are bundled with the extension. TheTool has no analytics. See the [privacy policy](privacy.md) for details on permissions and local storage.

## Keyboard shortcuts

| Tool | Action | Shortcut |
|------|--------|----------|
| **Global** | Switch tools | Alt+1–8 or arrow keys on the sidebar |
| **Calculator** | Numbers/operators | 0-9, +, -, *, / |
| **Calculator** | Equals | Enter or = |
| **Calculator** | Clear | Escape |
| **Calculator** | Delete | Backspace |
| **Stopwatch** | Start/Stop | Space/Enter |
| **Stopwatch** | Lap | L |
| **Stopwatch** | Reset | R |
| **Timer** | Start/Pause | Space/Enter |
| **Timer** | Reset | R |
| **Pomodoro** | Start/Pause | Space/Enter |
| **Pomodoro** | Skip phase | S |
| **Calendar** | Navigate | Arrow keys |
| **Calendar** | Go to today | Home |
| **Notes** | New note | Ctrl/Cmd+N |
| **Notes** | Save | Ctrl/Cmd+S |

## Testing

Run `node --test tests/*.test.js` from the project directory. For the unpacked extension smoke test, run `npm ci` and `npx playwright install chromium` inside `screenshots`, then `node --test extension.test.js`. The test uses a disposable Chromium profile and checks all eight tools in each theme. Set `PREVIEWS=1` to save fresh popup and Settings previews in `tmp/`.

## Chrome Web Store

See the [Chrome Web Store guide](store/README.md) for build instructions and the upload checklist. `node packaging/release.js` tests the ZIP and generates five screenshots and two promotional images. The upload ZIP and listing materials are collected under `dist/TheTool-v<version>/`. Only the extension ZIP goes in the dashboard's Package field.

## Contributing

Feel free to submit issues, fork the repository, and create pull requests for improvements.
