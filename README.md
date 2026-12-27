# TheTool - All-in-One Productivity Chrome Extension

Eight tools in one offline Chrome popup. Pick a tool from the sidebar or use Alt+1 through Alt+8. Settings opens separately and keeps your last tool selected.

Use the moon or sun in the sidebar to switch the current palette between light and dark. Settings → Appearance previews all 22 choices. A green dot in the sidebar marks a running clock.

**More apps** opens Settings → About with optional links to UnaSuspender and UnaSession. Choose **Hide** to remove both the cards and the sidebar shortcut. **Show developer recommendations** on the About page restores them. This preference stays in your local Chrome profile.

## Features

- Calculator with expressions, percentages, memory and history.
- Stopwatch with split times and tab-separated lap export.
- Countdown and Pomodoro with mute controls and background alerts. Chrome may delay alarms while asleep or for short timers. Disable auto-advance in Pomodoro → Durations to stop at each phase.
- Calendar with ISO weeks and a separate Date math tool for elapsed time and offsets.
- Searchable, pinned notes with autosave and a detachable editor.
- Copy tab lists and reopen them in the current window, a new window or Incognito.

## ⚡ Performance Features

- **Zero animations** - Instant tool switching for maximum speed
- **Offline-first** - All tools work without internet connection
- **Memory efficient** - Lightweight code with minimal resource usage

## Installation

Install TheTool from the [Chrome Web Store](https://chromewebstore.google.com/detail/mfecjgfjchddmdkcpmgpkadomoflbngh). Versioned source code and ZIP packages are available under [GitHub Releases](https://github.com/enderunal/TheTool/releases).

### Load from source

1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" (top-right toggle)
4. Click "Load unpacked" and select the TheTool folder
5. Pin the extension to your toolbar for quick access



## 🛡️ Privacy & Security

- **Offline assets** - Inter, icons and illustrations are bundled with the extension.
- **No tracking** - Zero analytics or user monitoring  
- **Minimal permissions** - Only requests necessary access
- **Open source** - Full code transparency


## 📖 Keyboard Shortcuts Reference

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

## 🤝 Contributing

Feel free to submit issues, fork the repository, and create pull requests for improvements.


