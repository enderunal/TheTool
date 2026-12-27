# TheTool 1.4.2 · Chrome Web Store handoff

Update the existing TheTool item in the [developer dashboard](https://chrome.google.com/webstore/devconsole). Do not create a second listing: existing users need the same extension ID for updates and stored data.

## Upload files

- **Package:** `TheTool-v1.4.2.zip` at the project root. Chrome signs the ZIP. Do not upload a CRX, a signing key or this directory as the extension.
- **Screenshots:** select `01-overview.png`, `02-focus.png`, `03-planning.png`, `04-workspace.png`, `05-themes.png` in that order. All five are 1280×800 RGB PNGs.
- **Small promotional tile:** `promo-small.png` (440×280).
- **Marquee promotional tile:** `promo-marquee.png` (1400×560).
- **Store icon:** `icons/icon128.png` at the project root, also included in the ZIP. The two smaller icons are for the browser.
- **Listing, release notes and permission explanations:** [Listing copy](listing.md).

## Before submitting

1. Check that the published version is lower than 1.4.2. The dashboard is authoritative.
2. Keep the current public privacy policy URL if it reflects [the current privacy policy](../privacy.md). Otherwise publish the updated policy first. Verify that reviewers can open the policy and support links without signing in. A local commit does not update the public policy.
3. Confirm the privacy disclosures against the actual handling of tab URLs, titles, notes and any existing Chrome sync settings. The `alarms` permission is new relative to 1.2.1.
4. In a disposable Chrome profile, update an existing installation with sample notes and settings. Check notes, preferences and a running timer. Test a desktop notification with the popup closed and OS notifications allowed. Chrome may delay alarms, particularly on sleeping devices or very short countdowns.
5. Review the uploaded screenshots, select the intended visibility and rollout, and submit the update for review when ready.

## Rebuild

Use Node.js 22 or newer. Run `npm ci --ignore-scripts` in `packaging/`, then `npm ci --ignore-scripts` and `npx playwright install chromium` in `screenshots/`. From the project root:

```sh
node packaging/release.js
```

This builds a runtime-only archive, checks every entry, runs the unit and Chromium tests against an extracted copy, then captures real screens using fictional data in a temporary profile. A different existing ZIP with the same version stops the build. Move the old artifact or bump the version first. No store upload, signing, Git push or user profile access is involved.
