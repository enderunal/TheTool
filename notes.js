function generateId() {
    return crypto.randomUUID();
}

function previewText(content) {
    return content.length > 50 ? content.slice(0, 50) + '…' : content;
}

function sortNotes(notes) {
    return [...notes].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) ||
        Date.parse(b.modified) - Date.parse(a.modified));
}

function filterNotesByQuery(notes, query) {
    const q = query.trim().toLowerCase();
    return q ? notes.filter(n => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)) : notes;
}

/** Preserve the legacy preference for the most recently edited collection. */
function latestNotes(local, sync) {
    const modified = data => (data.notes || []).reduce((max, note) =>
        Math.max(max, Date.parse(note.modified) || 0), 0);
    return sync.notes?.length && (!local.notes?.length || modified(sync) > modified(local)) ? sync : local;
}

async function initializeNotes() {
    const byId = id => document.getElementById(id);
    const root = byId('notes');
    const title = byId('note-title');
    const content = byId('note-content');
    const status = byId('note-status');
    const search = byId('search-notes');
    const sidebar = byId('notes-sidebar');
    const list = byId('notes-list-section');
    const dialog = byId('notes-delete-dialog');
    const requestedId = new URLSearchParams(location.search).get('note');
    const keys = ['notes', 'activeNoteId', 'notesUseSync'];
    root.inert = true;
    let data;
    try {
        const [local, sync] = await Promise.all([chrome.storage.local.get(keys), chrome.storage.sync.get(keys)]);
        data = latestNotes(local, sync);
    } catch {
        status.textContent = 'Could not load notes';
        return;
    }
    root.inert = false;
    let notes = data.notes || [];
    let area = data.notesUseSync ? 'sync' : 'local';
    let active;
    let dirty = false;
    let autosave;
    let revision = 0;
    let pendingDelete;
    const edited = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    function updateTimestamp() {
        const time = Date.parse(active.modified || active.created);
        byId('note-edited').textContent = Number.isFinite(time) ? edited.format(time) : '';
    }
    function updateLength() {
        const count = content.textLength;
        byId('note-length').textContent = `${count.toLocaleString()} ${count === 1 ? 'character' : 'characters'}`;
    }

    function makeNote(name = 'Untitled Note', text = '') {
        const now = new Date().toISOString();
        return { id: generateId(), title: name, content: text, created: now, modified: now, pinned: false };
    }

    /** Issue the write before yielding: Chrome can destroy a closing popup immediately. */
    async function persist() {
        const write = ++revision;
        const record = { notes, activeNoteId: active.id, notesUseSync: area === 'sync' };
        status.textContent = 'Saving…';
        try {
            await chrome.storage[area].set(record);
            if (write === revision && !dirty) status.textContent = 'Saved';
        } catch {
            if (write !== revision) return;
            if (area === 'sync') {
                area = 'local';
                await persist();
                if (status.textContent === 'Saved') status.textContent = 'Saved locally';
            } else {
                dirty = true;
                status.textContent = 'Save failed';
            }
        }
    }

    function flush(manual = false) {
        clearTimeout(autosave);
        if (!dirty && !manual) return;
        if (dirty) {
            active.title = title.value.trim() || 'Untitled Note';
            active.content = content.value;
            active.modified = new Date().toISOString();
            updateTimestamp();
            dirty = false;
        }
        return persist();
    }

    function showList(open) {
        if (open) flush();
        list.classList.toggle('hidden', !open);
        search.classList.toggle('visible', open);
        byId('show-list').setAttribute('aria-expanded', open);
        search.value = '';
        if (open) {
            renderList();
            search.focus();
        }
    }

    function select(note) {
        active = note;
        updateTimestamp();
        title.value = note.title;
        content.value = note.content;
        updateLength();
        byId('delete-note').disabled = notes.length < 2;
        showList(false);
    }

    function create() {
        flush();
        notes.unshift(makeNote());
        select(notes[0]);
        persist();
        title.focus();
        title.select();
    }

    function confirmDelete(note) {
        pendingDelete = note.id;
        dialog.returnValue = '';
        dialog.showModal();
    }
    dialog.onclose = () => {
        if (dialog.returnValue !== 'delete' || notes.length < 2) return;
        const index = notes.findIndex(n => n.id === pendingDelete);
        if (index < 0) return;
        notes.splice(index, 1);
        if (active.id === pendingDelete) {
            dirty = false;
            clearTimeout(autosave);
            select(notes[Math.min(index, notes.length - 1)]);
        }
        byId('delete-note').disabled = notes.length < 2;
        persist();
        renderList();
    };

    function renderList() {
        if (list.classList.contains('hidden') || !root.classList.contains('active')) return;
        const fragment = document.createDocumentFragment();
        for (const note of sortNotes(filterNotesByQuery(notes, search.value))) {
            const item = document.createElement('div');
            item.className = 'note-item';
            item.classList.toggle('active', note.id === active.id);
            const open = document.createElement('button');
            open.className = 'note-item-content';
            const heading = document.createElement('span');
            heading.className = 'note-item-title';
            heading.textContent = note.title;
            const preview = document.createElement('span');
            preview.className = 'note-item-preview';
            preview.textContent = previewText(note.content);
            open.append(heading, preview);
            open.onclick = () => {
                select(note);
                chrome.storage[area].set({ activeNoteId: active.id });
                content.focus();
            };
            const pin = document.createElement('button');
            pin.className = 'note-pin-btn';
            pin.classList.toggle('pinned', !!note.pinned);
            pin.textContent = note.pinned ? 'Unpin' : 'Pin';
            pin.setAttribute('aria-pressed', !!note.pinned);
            pin.onclick = () => {
                note.pinned = !note.pinned;
                note.modified = new Date().toISOString();
                persist();
                renderList();
            };
            item.append(open, pin);
            if (notes.length > 1) {
                const remove = document.createElement('button');
                remove.className = 'note-item-delete';
                remove.textContent = '×';
                remove.setAttribute('aria-label', `Delete ${note.title}`);
                remove.onclick = () => confirmDelete(note);
                item.append(remove);
            }
            fragment.append(item);
        }
        const count = fragment.childElementCount;
        byId('note-list-count').textContent = `${count} ${count === 1 ? 'note' : 'notes'}`;
        if (!count) fragment.append('No matching notes');
        sidebar.replaceChildren(fragment);
    }

    title.oninput = content.oninput = () => {
        dirty = true;
        updateLength();
        status.textContent = 'Editing';
        clearTimeout(autosave);
        autosave = setTimeout(flush, 500);
    };
    search.oninput = renderList;
    byId('new-note').onclick = create;
    byId('show-list').onclick = () => showList(list.classList.contains('hidden'));
    byId('hide-list').onclick = () => showList(false);
    byId('delete-note').onclick = () => confirmDelete(active);
    byId('save-note').onclick = () => flush(true);
    byId('expand-notes').onclick = async () => {
        await flush();
        if (dirty) return;
        const url = chrome.runtime.getURL(`popup.html?note=${encodeURIComponent(active.id)}`);
        await chrome.windows.create({ url, type: 'popup', width: 800, height: 600 });
    };
    document.addEventListener('keydown', event => {
        if (!root.classList.contains('active') || dialog.open || !(event.metaKey || event.ctrlKey)) return;
        const key = event.key.toLowerCase();
        if (key !== 's' && key !== 'n') return;
        event.preventDefault();
        if (key === 's') flush(true);
        else create();
    });
    document.addEventListener('toolchange', event => {
        if (event.detail === 'notes') renderList();
        else flush();
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    window.addEventListener('pagehide', () => flush());
    chrome.storage.onChanged.addListener((changes, namespace) => {
        const incoming = changes.notes?.newValue;
        if (namespace !== area || !incoming?.length) return;
        const updated = incoming.find(n => n.id === active.id);
        notes = incoming;
        if (dirty) {
            // Keep the draft while accepting edits to other notes from a detached window.
            if (updated) notes[notes.indexOf(updated)] = active;
            else notes.unshift(active);
        } else {
            active = updated || notes[0];
            updateTimestamp();
            if (title.value !== active.title) title.value = active.title;
            if (content.value !== active.content) content.value = active.content;
            updateLength();
        }
        byId('delete-note').disabled = notes.length < 2;
        renderList();
    });

    if (!notes.length) {
        notes.push(makeNote('Welcome to Notes', 'Notes save automatically. Use All notes to search or pin a note.'));
        select(notes[0]);
        persist();
    } else {
        select(notes.find(n => n.id === (requestedId || data.activeNoteId)) || notes[0]);
    }
}

if (typeof module !== 'undefined') {
    module.exports = { generateId, previewText, sortNotes, filterNotesByQuery, latestNotes };
}
