const test = require('node:test');
const assert = require('node:assert/strict');
const { latestNotes, sortNotes, filterNotesByQuery, previewText } = require('../notes');
const older = { id: 'old', title: 'Shop', content: 'Milk', modified: '2025-01-02', pinned: true };
const newer = { id: 'new', title: 'Study', content: 'English', modified: '2025-03-04', pinned: false };

test('restore the latest saved collection without enabling sync implicitly', () => {
    const local = { notes: [older], notesUseSync: false };
    const sync = { notes: [newer], notesUseSync: true };
    assert.equal(latestNotes(local, sync), sync);
    assert.equal(latestNotes(local, {}), local);
    assert.equal(latestNotes({}, sync), sync);
    assert.equal(latestNotes(sync, local), sync);
    assert.equal(latestNotes(local, { ...local }), local);
});

test('pinning, preview and search preserve source content and order', () => {
    const notes = [newer, older];
    assert.deepEqual(sortNotes(notes), [older, newer]);
    assert.deepEqual(filterNotesByQuery(notes, ' MILK '), [older]);
    assert.deepEqual(filterNotesByQuery(notes, 'study'), [newer]);
    assert.deepEqual(filterNotesByQuery(notes, ' '), [newer, older]);
    assert.deepEqual(notes, [newer, older]);
    assert.equal(previewText('x'.repeat(51)), 'x'.repeat(50) + '…');
});
