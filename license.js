// Use the same stored theme as the popup, including older installs.
chrome.storage.local.get(['currentTheme', 'theme']).then(saved => {
    document.body.dataset.theme = saved.currentTheme || saved.theme || 'classic';
});
