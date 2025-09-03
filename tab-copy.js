/**
 * Tab List Copy functionality
 * Handles copying all open tabs and pasting them to reopen in normal or incognito mode
 */

class TabCopyManager {
    constructor() {
        this.initializeElements();
        this.bindEvents();
        this.loadSettings();
    }

    /**
     * Initialize DOM elements
     */
    initializeElements() {
        this.copyTabsBtn = document.getElementById('copy-tabs');
        this.copyCurrentWindowBtn = document.getElementById('copy-current-window');
        this.pasteInput = document.getElementById('paste-input');
        this.openNormalBtn = document.getElementById('open-normal');
        this.openIncognitoBtn = document.getElementById('open-incognito');
        this.openCurrentWindowBtn = document.getElementById('open-current-window');
        this.includeTitlesCheckbox = document.getElementById('include-titles');
        this.includeUrlsCheckbox = document.getElementById('include-urls');
        this.numberedListCheckbox = document.getElementById('numbered-list');
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        this.copyTabsBtn?.addEventListener('click', () => this.copyAllTabs());
        this.copyCurrentWindowBtn?.addEventListener('click', () => this.copyCurrentWindow());
        this.openNormalBtn?.addEventListener('click', () => this.openTabsFromList(false, false));
        this.openIncognitoBtn?.addEventListener('click', () => this.openTabsFromList(true, false));
        this.openCurrentWindowBtn?.addEventListener('click', () => this.openTabsFromList(false, true));
        
        // Save settings when checkboxes change
        [this.includeTitlesCheckbox, this.includeUrlsCheckbox, this.numberedListCheckbox].forEach(checkbox => {
            checkbox?.addEventListener('change', () => this.saveSettings());
        });
    }

    /**
     * Load user settings from storage
     */
    async loadSettings() {
        try {
            // Check if chrome.storage is available (extension environment)
            if (typeof chrome !== 'undefined' && chrome.storage) {
                const result = await chrome.storage.local.get({
                    'tabCopy_includeTitles': true,
                    'tabCopy_includeUrls': true,
                    'tabCopy_numberedList': true
                });

                if (this.includeTitlesCheckbox) this.includeTitlesCheckbox.checked = result.tabCopy_includeTitles;
                if (this.includeUrlsCheckbox) this.includeUrlsCheckbox.checked = result.tabCopy_includeUrls;
                if (this.numberedListCheckbox) this.numberedListCheckbox.checked = result.tabCopy_numberedList;
            } else {
                // Default settings for testing environment
                if (this.includeTitlesCheckbox) this.includeTitlesCheckbox.checked = true;
                if (this.includeUrlsCheckbox) this.includeUrlsCheckbox.checked = true;
                if (this.numberedListCheckbox) this.numberedListCheckbox.checked = true;
            }
        } catch (error) {
            console.error('Error loading tab copy settings:', error);
        }
    }

    /**
     * Save user settings to storage
     */
    async saveSettings() {
        try {
            if (typeof chrome !== 'undefined' && chrome.storage) {
                await chrome.storage.local.set({
                    'tabCopy_includeTitles': this.includeTitlesCheckbox?.checked ?? true,
                    'tabCopy_includeUrls': this.includeUrlsCheckbox?.checked ?? true,
                    'tabCopy_numberedList': this.numberedListCheckbox?.checked ?? true
                });
            }
        } catch (error) {
            console.error('Error saving tab copy settings:', error);
        }
    }

    /**
     * Copy tabs from all windows or current window
     * @param {boolean} allWindows - Whether to copy from all windows
     */
    async copyTabs(allWindows = false) {
        try {
            let tabs;
            
            if (typeof chrome !== 'undefined' && chrome.tabs) {
                if (allWindows) {
                    // Get tabs from all windows
                    tabs = await chrome.tabs.query({});
                } else {
                    // Get tabs from current window only
                    tabs = await chrome.tabs.query({ currentWindow: true });
                }
            } else {
                // Demo data for testing environment
                tabs = [
                    { title: 'Google', url: 'https://www.google.com' },
                    { title: 'GitHub', url: 'https://github.com' },
                    { title: 'Stack Overflow', url: 'https://stackoverflow.com' },
                    { title: 'MDN Web Docs', url: 'https://developer.mozilla.org' }
                ];
            }
            
            const formattedList = this.formatTabList(tabs);
            this.displayTabList(formattedList);
            await this.copyToClipboard(formattedList);
            
            const windowType = allWindows ? 'all windows' : 'current window';
            this.showNotification(`Copied ${tabs.length} tabs from ${windowType}`);
            
        } catch (error) {
            console.error('Error copying tabs:', error);
            this.showNotification('Failed to copy tabs', 'error');
        }
    }

    /**
     * Copy all tabs from all windows
     */
    async copyAllTabs() {
        await this.copyTabs(true);
    }

    /**
     * Copy tabs from current window only
     */
    async copyCurrentWindow() {
        await this.copyTabs(false);
    }

    /**
     * Format tab list according to user preferences
     * @param {Array} tabs - Array of tab objects
     * @returns {string} Formatted tab list
     */
    formatTabList(tabs) {
        const includeTitles = this.includeTitlesCheckbox?.checked ?? true;
        const includeUrls = this.includeUrlsCheckbox?.checked ?? true;
        const numberedList = this.numberedListCheckbox?.checked ?? true;

        if (!includeTitles && !includeUrls) {
            return 'Please select at least one format option (titles or URLs)';
        }

        return tabs.map((tab, index) => {
            let line = '';
            
            // Add number if numbered list is enabled
            if (numberedList) {
                line += `${index + 1}. `;
            }

            // Add title if enabled
            if (includeTitles && tab.title) {
                line += tab.title;
            }

            // Add separator if both title and URL are included
            if (includeTitles && includeUrls && tab.title && tab.url) {
                line += ' - ';
            }

            // Add URL if enabled
            if (includeUrls && tab.url) {
                line += tab.url;
            }

            return line;
        }).join('\n');
    }

    /**
     * Display formatted tab list by copying to clipboard
     * @param {string} formattedList - Formatted tab list string
     */
    displayTabList(formattedList) {
        this.copyToClipboard(formattedList);
        this.showNotification('Tab list copied to clipboard!', 'success');
    }

    /**
     * Copy text to clipboard
     * @param {string} text - Text to copy
     */
    async copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
        } catch (error) {
            console.error('Error copying to clipboard:', error);
            // Fallback for older browsers
            this.fallbackCopyToClipboard(text);
        }
    }

    /**
     * Fallback method to copy text to clipboard
     * @param {string} text - Text to copy
     */
    fallbackCopyToClipboard(text) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
            document.execCommand('copy');
        } catch (error) {
            console.error('Fallback copy failed:', error);
        }
        document.body.removeChild(textArea);
    }

    /**
     * Open tabs from pasted list
     * @param {boolean} incognito - Whether to open in incognito mode
     * @param {boolean} currentWindow - Whether to open in current window
     */
    async openTabsFromList(incognito = false, currentWindow = false) {
        const pastedText = this.pasteInput?.value?.trim();
        if (!pastedText) {
            this.showNotification('Please paste a tab list first', 'error');
            return;
        }

        try {
            let urls = this.extractUrlsFromText(pastedText);
            if (urls.length === 0) {
                this.showNotification('No valid URLs found in the pasted text', 'error');
                return;
            }

            // If running inside the extension environment, delegate the actual tab opening
            // to the background service worker so the popup closing doesn't interrupt the flow.
            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
                let targetWindowId = null;
                try {
                    if (currentWindow && chrome.windows && chrome.windows.getCurrent) {
                        const win = await chrome.windows.getCurrent({ populate: false });
                        targetWindowId = win?.id ?? null;
                    }
                } catch (e) {
                    // Non-fatal: we'll let background resolve a target window if needed
                    console.warn('Could not get current window id:', e);
                }

                // Send the request to background and return early
                chrome.runtime.sendMessage({
                    type: 'openTabsFromList',
                    urls,
                    incognito,
                    currentWindow,
                    targetWindowId
                }, (response) => {
                    if (chrome.runtime.lastError) {
                        console.warn('Background message error:', chrome.runtime.lastError.message);
                    }
                    if (response?.success) {
                        this.showNotification(response.message || 'Tabs opening started');
                    } else if (response?.message) {
                        // Show message even if some URLs required fallback handling
                        this.showNotification(response.message, response.error ? 'error' : 'success');
                    }
                });

                // Clear the paste input and finish
                if (this.pasteInput) {
                    this.pasteInput.value = '';
                }
                return; // Avoid executing the popup-side opening logic
            }

            // The following is a fallback for environments where the background script is not available.
            // It is not intended to be used in the production extension.
            console.warn('Bypassing background script. This should not happen in the extension.');
        } catch (error) {
            console.error('Error opening tabs:', error);
            const message = (error.message === 'incognito_not_allowed')
                ? 'Incognito mode is not allowed. Please enable it in chrome://extensions.'
                : 'An unexpected error occurred.';
            this.showNotification(message, 'error');
        } finally {
            // Clear the paste input
            if (this.pasteInput) {
                this.pasteInput.value = '';
            }
        }
    }

    /**
     * Extract URLs from pasted text
     * @param {string} text - Pasted text containing URLs
     * @returns {Array} Array of valid URLs
     */
    extractUrlsFromText(text) {
        const lines = text.split('\n').filter(line => line.trim());
        const urls = [];

        lines.forEach(line => {
            // Remove numbering (e.g., "1. ", "2. ", etc.)
            let cleanLine = line.replace(/^\d+\.\s*/, '').trim();
            
            // Try to extract URL from the line - support multiple URL schemes
            const urlMatch = cleanLine.match(/((?:https?|chrome|chrome-extension):\/\/[^\s]+)/i);
            if (urlMatch) {
                urls.push(urlMatch[1]);
            } else if (this.isValidUrl(cleanLine)) {
                // If the entire cleaned line is a URL
                urls.push(cleanLine);
            } else {
                // Try to find URL after a separator like " - "
                const parts = cleanLine.split(' - ');
                if (parts.length > 1) {
                    const lastPart = parts[parts.length - 1].trim();
                    if (this.isValidUrl(lastPart)) {
                        urls.push(lastPart);
                    }
                }
                
                // Handle chrome-extension URLs with embedded actual URLs
                // Example: chrome-extension://...#url=https://example.com
                const chromeExtMatch = cleanLine.match(/chrome-extension:\/\/[^\s]*[#&]url=([^\s&]+)/i);
                if (chromeExtMatch) {
                    try {
                        const decodedUrl = decodeURIComponent(chromeExtMatch[1]);
                        if (this.isValidUrl(decodedUrl)) {
                            urls.push(decodedUrl);
                        }
                    } catch (error) {
                        // If decoding fails, use the original chrome-extension URL
                        const fullChromeUrl = cleanLine.match(/(chrome-extension:\/\/[^\s]+)/i);
                        if (fullChromeUrl && this.isValidUrl(fullChromeUrl[1])) {
                            urls.push(fullChromeUrl[1]);
                        }
                    }
                }
                
                // Handle URLs in backticks (like in the user's examples)
                const backtickMatch = cleanLine.match(/`([^`]+)`/);
                if (backtickMatch && this.isValidUrl(backtickMatch[1])) {
                    urls.push(backtickMatch[1]);
                }
            }
        });

        return urls;
    }

    /**
     * Check if a string is a valid URL
     * @param {string} string - String to validate
     * @returns {boolean} True if valid URL
     */
    isValidUrl(string) {
        try {
            // Handle chrome:// and chrome-extension:// URLs specially
            if (string.startsWith('chrome://') || string.startsWith('chrome-extension://')) {
                // Basic validation for chrome URLs
                return string.length > 9 && !string.includes(' ');
            }
            
            new URL(string);
            return true;
        } catch (_) {
            return false;
        }
    }

    /**
     * Show notification to user
     * @param {string} message - Notification message
     * @param {string} type - Notification type ('success' or 'error')
     */
    showNotification(message, type = 'success') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `tab-copy-notification ${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'error' ? '#f44336' : '#4caf50'};
            color: white;
            padding: 12px 20px;
            border-radius: 4px;
            z-index: 10000;
            font-size: 14px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.2);
            transition: opacity 0.3s ease;
        `;

        document.body.appendChild(notification);

        // Remove notification after 3 seconds
        setTimeout(() => {
            notification.style.opacity = '0';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }
}

// Initialize Tab Copy Manager when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('tab-copy')) {
        new TabCopyManager();
    }
});