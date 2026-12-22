const test = require('node:test');
const assert = require('node:assert/strict');
const { decimalOperation, evaluateExpression, formatGrouped } = require('../calculator');
const { isoWeek, inMonth } = require('../calendar');
const { extractTabUrls } = require('../tab-copy');
const { formatDuration } = require('../datetime-calc');

test('decimal keypad math retains significant digits', () => {
    assert.equal(decimalOperation('0.1', '+', '0.2'), '0.3');
    assert.equal(decimalOperation('999999999999999999', '+', '1'), '1000000000000000000');
    assert.equal(decimalOperation('-1.2', '×', '0.04'), '-0.048');
    assert.equal(decimalOperation('0.010', '-', '0.01'), '0');
    assert.equal(decimalOperation('1.2', '÷', '0.3'), '4');
    assert.equal(formatGrouped('123456789012345.6', 'tr'), '123.456.789.012.345,6');
});

test('expressions respect precedence, rates, scientific notation and decimal separators', () => {
    assert.equal(evaluateExpression('0.1+0.2'), 0.3);
    assert.equal(evaluateExpression('1.234,5 - 2,5 × 2', 'tr'), 1229.5);
    assert.equal(evaluateExpression('(100 + 5%) × 2'), 210);
    assert.equal(evaluateExpression('1e-7 × 2'), 2e-7);
    assert.throws(() => evaluateExpression('5 / 0'));
    assert.throws(() => evaluateExpression('(1 + 2'));
    assert.throws(() => evaluateExpression('1..5'));
});

test('calendar clamps short months and handles year and ISO week boundaries', () => {
    assert.equal(inMonth(new Date(2024, 0, 31), 2024, 1).getDate(), 29);
    assert.equal(inMonth(new Date(2025, 0, 31), 2025, 1).getDate(), 28);
    assert.equal(inMonth(new Date(2025, 11, 31), 2025, 12).getFullYear(), 2026);
    assert.equal(isoWeek(new Date(2021, 0, 1)), 53);
    assert.equal(isoWeek(new Date(2024, 11, 30)), 1);
    assert.equal(isoWeek(new Date(2026, 6, 1)), 27);
});

test('tab list round trip ignores URLs in titles and invalid lines', () => {
    assert.deepEqual(extractTabUrls('1. https://title.test - https://site.test/page\n`https://two.test/`\nnot a link\nhttps://?'), [
        'https://site.test/page', 'https://two.test/'
    ]);
});

test('durations omit zero units without losing sub-minute precision', () => {
    assert.equal(formatDuration(0), '0 seconds');
    assert.equal(formatDuration(90002), '1 day, 1 hour, 2 seconds');
});
