/**
 * Calculator functionality
 *
 * Keyboard shortcuts (calculator tab active):
 *   0-9 . ,  digits (numpad decimal key works on every layout)
 *   + - * / x  operators          Enter / =  equals (repeat to redo last operation)
 *   Backspace  delete digit        Esc / Del / C  clear
 *   %  percent                     N / F9  negate (±)
 *   M  M+     Shift+M  M−          R  MR     Shift+R  MC
 *   H  history                     P  percentage tools
 *   ( or E  expression input       ^  power (opens expression input)
 *   Ctrl/Cmd+C copy result         Ctrl/Cmd+V paste number or expression
 */

const CALC_HISTORY_LIMIT = 20;
const CALC_FORMATS = {
    tr: { decimal: ',', group: '.', label: '1.234,5' },
    en: { decimal: '.', group: ',', label: '1,234.5' }
};

/** Remove floating point noise (0.1 + 0.2 -> 0.3) */
function cleanFloat(n) {
    if (!isFinite(n) || Number.isInteger(n)) return n;
    return parseFloat(n.toPrecision(15));
}

/** Avoid rounding digits away when operating on long decimal strings. */
function decimalOperation(left, op, right) {
    const [a, b] = [left, right].map(String);
    if (![a, b].every(s => /^-?\d+(\.\d*)?$/.test(s) && s.length <= 100)) return null;
    const places = s => s.split('.')[1]?.length || 0;
    const scale = Math.max(places(a), places(b));
    const integer = s => BigInt(s.replace('.', '')) * 10n ** BigInt(scale - places(s));
    const x = integer(a);
    const y = integer(b);
    let value;
    let digits = scale;
    if (op === '+') value = x + y;
    else if (op === '-') value = x - y;
    else if (op === '×') {
        value = x * y;
        digits *= 2;
    } else if (op === '÷' && y !== 0n && x % y === 0n) {
        return String(x / y);
    } else return null;
    const str = String(value < 0n ? -value : value).padStart(digits + 1, '0');
    const raw = digits ? `${str.slice(0, -digits)}.${str.slice(-digits)}`.replace(/\.?0+$/, '') : str;
    return (value < 0n ? '-' : '') + raw;
}

/**
 * Parse a number written in either format ("1.234,56", "1,234.56", "₺ 1.234,50", "-12,5").
 * Ambiguous single separators followed by exactly 3 digits ("1.234") follow the selected format.
 * Returns a canonical string such as "1234.56", or null.
 */
function parseLocaleNumber(text, format = 'en') {
    if (text == null) return null;
    let s = String(text).trim().replace(/[−‒–]/g, '-');
    const negative = /^\(.*\)$/.test(s) || /^[^\d]*-/.test(s);
    s = s.replace(/[^\d.,]/g, '');
    if (!/\d/.test(s)) return null;

    const dots = (s.match(/\./g) || []).length;
    const commas = (s.match(/,/g) || []).length;
    let decimalSep = null;

    if (dots && commas) {
        decimalSep = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    } else if (dots + commas === 1) {
        const sep = dots ? '.' : ',';
        const before = s.indexOf(sep);
        const after = s.length - before - 1;
        const looksGrouped = after === 3 && before >= 1 && before <= 3 && s[0] !== '0';
        if (looksGrouped) {
            const fmt = CALC_FORMATS[format] || CALC_FORMATS.en;
            decimalSep = sep === fmt.decimal ? sep : null;
        } else {
            decimalSep = sep;
        }
    } // several identical separators -> they are all grouping separators

    let intPart = s;
    let fracPart = '';
    if (decimalSep) {
        const idx = s.lastIndexOf(decimalSep);
        intPart = s.slice(0, idx);
        fracPart = s.slice(idx + 1);
    }
    intPart = intPart.replace(/[.,]/g, '').replace(/^0+(?=\d)/, '') || '0';
    fracPart = fracPart.replace(/[.,]/g, '').replace(/0+$/, '');

    let result = fracPart ? `${intPart}.${fracPart}` : intPart;
    if (negative && result !== '0') result = '-' + result;
    return result;
}

/** Format a canonical number string ("-1234.5") with grouping for display */
function formatGrouped(raw, format = 'en') {
    const fmt = CALC_FORMATS[format] || CALC_FORMATS.en;
    const str = String(raw);
    if (!/^-?\d+(\.\d*)?$/.test(str)) {
        // Error, Infinity, exponential notation
        return /\d/.test(str) ? str.replace('.', fmt.decimal) : str;
    }
    const negative = str.startsWith('-');
    const [intPart, fracPart] = (negative ? str.slice(1) : str).split('.');
    const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, fmt.group);
    return (negative ? '-' : '') + grouped + (fracPart !== undefined ? fmt.decimal + fracPart : '');
}

function tokenizeExpression(text, format) {
    const opMap = {
        '+': '+', '-': '-', '*': '*', '×': '*', 'x': '*', 'X': '*',
        '/': '/', '÷': '/', ':': '/', '^': '^', '%': '%', '(': '(', ')': ')'
    };
    const src = String(text).replace(/[−–]/g, '-');
    if (src.length > 512) throw new Error('Expression too long');
    const tokens = [];
    let i = 0;
    while (i < src.length) {
        const ch = src[i];
        if (/\s/.test(ch)) { i++; continue; }
        if (/[\d.,]/.test(ch)) {
            let j = i;
            while (j < src.length && /[\d.,]/.test(src[j])) j++;
            const literal = src.slice(i, j);
            if (/[.,]{2}/.test(literal)) throw new Error('Invalid number');
            const num = parseLocaleNumber(literal, format);
            if (num === null) throw new Error('Invalid number');
            const exponent = /^[eE][+-]?\d+/.exec(src.slice(j))?.[0] || '';
            j += exponent.length;
            tokens.push({ type: 'num', value: Number(num + exponent) });
            i = j;
            continue;
        }
        if (opMap[ch]) {
            tokens.push({ type: 'op', value: opMap[ch] });
            i++;
            continue;
        }
        throw new Error(`Unexpected "${ch}"`);
    }
    return tokens;
}

/**
 * Evaluate an arithmetic expression without eval().
 * Supports + - * / ^ ( ) and calculator-style percent: 200+18% = 236, 200*18% = 36, 50% = 0.5
 */
function evaluateExpression(text, format = 'en') {
    const tokens = tokenizeExpression(text, format);
    if (!tokens.length) throw new Error('Empty expression');
    let pos = 0;
    const isOp = (v) => tokens[pos] && tokens[pos].type === 'op' && tokens[pos].value === v;
    const toPlain = (t) => (t.pct ? t.v / 100 : t.v);

    function parseExpr() {
        let left = toPlain(parseTerm());
        while (isOp('+') || isOp('-')) {
            const op = tokens[pos++].value;
            const right = parseTerm();
            const r = right.pct ? (left * right.v) / 100 : right.v;
            left = op === '+' ? left + r : left - r;
        }
        return { v: left, pct: false };
    }

    function parseTerm() {
        const first = parseUnary();
        if (!(isOp('*') || isOp('/'))) return first;
        let left = toPlain(first);
        while (isOp('*') || isOp('/')) {
            const op = tokens[pos++].value;
            const right = toPlain(parseUnary());
            if (op === '/') {
                if (right === 0) throw new Error('Division by zero');
                left /= right;
            } else {
                left *= right;
            }
        }
        return { v: left, pct: false };
    }

    function parseUnary() {
        if (isOp('-')) { pos++; const t = parseUnary(); return { v: -t.v, pct: t.pct }; }
        if (isOp('+')) { pos++; return parseUnary(); }
        return parsePower();
    }

    function parsePower() {
        const base = parsePostfix();
        if (isOp('^')) {
            pos++;
            const exponent = toPlain(parseUnary());
            return { v: Math.pow(toPlain(base), exponent), pct: false };
        }
        return base;
    }

    function parsePostfix() {
        const t = parsePrimary();
        if (isOp('%')) { pos++; return { v: t.v, pct: true }; }
        return t;
    }

    function parsePrimary() {
        const t = tokens[pos];
        if (!t) throw new Error('Incomplete expression');
        if (t.type === 'num') { pos++; return { v: t.value, pct: false }; }
        if (isOp('(')) {
            pos++;
            const inner = parseExpr();
            if (isOp(')')) pos++;
            else throw new Error('Missing )');
            return inner;
        }
        throw new Error('Unexpected operator');
    }

    const result = parseExpr();
    if (pos < tokens.length) throw new Error('Unexpected token');
    const value = toPlain(result);
    if (!isFinite(value)) throw new Error('Result is not finite');
    return cleanFloat(value);
}

function safeEvaluate(text, format) {
    try {
        return String(text).trim() ? evaluateExpression(text, format) : NaN;
    } catch (_) {
        return NaN;
    }
}

class Calculator {
    constructor() {
        this.previousOperand = '';
        this.currentOperand = '0';
        this.operation = undefined;
        this.shouldResetScreen = false;
        this.waitingForOperand = false;
        this.lastOperation = null;   // repeated "="
        this.lastOperand = null;
        this.lastExpression = null;  // shown on the upper line after "="
        this.memory = 0;
        this.history = [];
        this.percentRate = '20';
        this.format = (navigator.language || '').toLowerCase().startsWith('tr') ? 'tr' : 'en';
        this.pctRows = [];

        this.initializeElements();
        this.initializeEventListeners();
        this.updateDisplay();
        this.restoreState();
    }

    /**
     * Initialize DOM elements
     */
    initializeElements() {
        this.root = document.getElementById('calculator');
        this.previousOperandElement = this.root.querySelector('.previous-operand');
        this.currentOperandElement = this.root.querySelector('.current-operand');
        this.displayElement = document.getElementById('calcDisplay');
        this.memoryIndicator = document.getElementById('calcMemoryIndicator');
        this.toastElement = document.getElementById('calcToast');
        this.formatToggle = document.getElementById('calcFormatToggle');
        this.decimalButton = this.root.querySelector('[data-number="."]');
        this.exprInput = document.getElementById('calcExpression');
        this.exprPreview = document.getElementById('calcExprPreview');
        this.historyPanel = document.getElementById('calcHistoryPanel');
        this.historyList = document.getElementById('calcHistoryList');
        this.percentPanel = document.getElementById('calcPercentPanel');
        this.pctA = document.getElementById('calcPctA');
        this.pctB = document.getElementById('calcPctB');
        this.pctResults = document.getElementById('calcPctResults');
    }

    /**
     * Initialize event listeners
     */
    initializeEventListeners() {
        // All calculator buttons (grid, toolbar, panels) via delegation
        this.root.addEventListener('click', (e) => {
            const button = e.target.closest('button');
            if (!button || !this.root.contains(button)) return;
            if (button.dataset.number !== undefined) {
                this.closePanels();
                this.appendNumber(button.dataset.number);
            } else if (button.dataset.operation) {
                this.closePanels();
                this.chooseOperation(button.dataset.operation);
            } else if (button.dataset.action) {
                this.handleAction(button.dataset.action, button);
            }
        });

        this.displayElement.addEventListener('click', () => this.copyResult());

        // Keyboard support
        document.addEventListener('keydown', (e) => {
            if (this.isActive()) this.handleKeyboard(e);
        });

        // Paste a number or an expression
        document.addEventListener('paste', (e) => {
            if (!this.isActive() || this.isEditable(e.target)) return;
            const text = e.clipboardData ? e.clipboardData.getData('text') : '';
            if (text) {
                e.preventDefault();
                this.pasteText(text);
            }
        });

        // Expression input
        this.exprInput.addEventListener('input', () => this.updateExpressionPreview());
        this.exprInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.evaluateExpressionInput();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                this.exprInput.value = '';
                this.updateExpressionPreview();
                this.exprInput.blur();
            }
        });

        // Percentage tools
        [this.pctA, this.pctB].forEach((input) => {
            input.addEventListener('input', () => {
                this.renderPercentResults();
                if (input === this.pctB) {
                    const rate = safeEvaluate(this.pctB.value, this.format);
                    if (!isNaN(rate)) {
                        this.percentRate = String(rate);
                        this.saveState();
                    }
                }
            });
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const first = this.pctResults.querySelector('button:not(:disabled)');
                    if (first) first.focus();
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    this.closePanels();
                }
            });
        });
    }

    isActive() {
        return this.root.classList.contains('active');
    }

    isEditable(el) {
        return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
    }

    hasTextSelection() {
        const selection = window.getSelection();
        return !!selection && selection.toString().length > 0;
    }

    /**
     * Handle keyboard input
     */
    handleKeyboard(e) {
        if (e.defaultPrevented || e.isComposing || this.isEditable(e.target)) return;
        if (e.key === 'Enter' && e.target.matches('button:focus-visible')) return;
        const inPanel = e.target.closest && e.target.closest('.calc-panel');
        if (inPanel && (e.key === 'Enter' || e.key === ' ')) return; // let focused panel buttons activate

        if (e.ctrlKey || e.metaKey) {
            if ((e.key === 'c' || e.key === 'C') && !this.hasTextSelection()) {
                e.preventDefault();
                this.copyResult();
            }
            return; // Ctrl/Cmd+V is handled by the paste event
        }
        if (e.altKey) return;

        const key = e.key;
        const operatorMap = { '+': '+', '-': '-', '*': '×', '/': '÷', 'x': '×', 'X': '×' };
        // Typing into the keypad switches Enter back to equals after a mouse click.
        if ((/^[0-9.,]$/.test(key) || operatorMap[key]) && e.target.matches('button')) e.target.blur();

        if (key >= '0' && key <= '9') {
            this.closePanels();
            this.appendNumber(key);
        } else if (key === '.' || key === ',' || e.code === 'NumpadDecimal') {
            // Numpad decimal key sends ',' on Turkish/European layouts; treat both as decimal point
            e.preventDefault();
            this.closePanels();
            this.appendNumber('.');
        } else if (operatorMap[key]) {
            e.preventDefault();
            this.closePanels();
            this.chooseOperation(operatorMap[key]);
        } else if (key === 'Enter' || key === '=') {
            e.preventDefault();
            this.closePanels();
            this.compute();
        } else if (key === 'Backspace') {
            e.preventDefault();
            this.delete();
        } else if (key === 'Escape') {
            // Chrome may close the popup on Escape; Delete / C always work
            e.preventDefault();
            if (!this.closePanels()) this.clear();
        } else if (key === 'Delete' || key === 'Clear' || key === 'c' || key === 'C') {
            e.preventDefault();
            this.closePanels();
            this.clear();
        } else if (key === '%') {
            e.preventDefault();
            this.percent();
        } else if (key === 'n' || key === 'N' || key === 'F9') {
            e.preventDefault();
            this.negate();
        } else if (key === 'h' || key === 'H') {
            e.preventDefault();
            this.togglePanel('history');
        } else if (key === 'p' || key === 'P') {
            e.preventDefault();
            this.togglePanel('percent');
        } else if (key === 'm') {
            this.memoryAdd(1);
        } else if (key === 'M') {
            this.memoryAdd(-1);
        } else if (key === 'r') {
            this.memoryRecall();
        } else if (key === 'R') {
            this.memoryClear();
        } else if (key === '(' || key === 'e' || key === 'E') {
            e.preventDefault();
            this.focusExpression(key === '(' ? '(' : '');
        } else if (key === '^') {
            e.preventDefault();
            this.focusExpression(this.toPlainText(this.currentOperand) + '^');
        }
    }

    handleAction(action, button) {
        switch (action) {
            case 'clear': this.closePanels(); this.clear(); break;
            case 'delete': this.delete(); break;
            case 'equals':
                this.closePanels();
                if (this.exprInput.value.trim()) this.evaluateExpressionInput();
                else this.compute();
                break;
            case 'percent': this.percent(); break;
            case 'negate': this.negate(); break;
            case 'mc': this.memoryClear(); break;
            case 'mr': this.memoryRecall(); break;
            case 'mplus': this.memoryAdd(1); break;
            case 'mminus': this.memoryAdd(-1); break;
            case 'history': this.togglePanel('history'); break;
            case 'percent-tools': this.togglePanel('percent'); break;
            case 'format': this.toggleFormat(); break;
            case 'history-clear':
                this.history = [];
                this.renderHistory();
                this.saveHistory();
                break;
            case 'history-load': {
                const item = this.history[Number(button.dataset.index)];
                this.closePanels();
                if (item) this.enterValue(item.result);
                break;
            }
            case 'pct-apply': {
                const row = this.pctRows[Number(button.dataset.index)];
                if (row && !isNaN(row.value)) {
                    this.closePanels();
                    this.setResult(row.value, { text: row.text });
                }
                break;
            }
        }
    }

    /**
     * Clear calculator
     */
    clear() {
        this.exprInput.value = '';
        this.updateExpressionPreview();
        this.currentOperand = '0';
        this.previousOperand = '';
        this.operation = undefined;
        this.shouldResetScreen = false;
        this.waitingForOperand = false;
        this.lastOperation = null;
        this.lastOperand = null;
        this.lastExpression = null;
        this.updateDisplay();
        this.saveState();
    }

    /**
     * Delete last digit
     */
    delete() {
        // Error / Infinity / exponential results can't be edited digit by digit
        if (!/^-?[\d.]+$/.test(this.currentOperand)) {
            this.clear();
            return;
        }
        if (this.currentOperand === '0') return;

        this.currentOperand = this.currentOperand.toString().slice(0, -1);
        if (this.currentOperand === '' || this.currentOperand === '-') {
            this.currentOperand = '0';
        }
        this.shouldResetScreen = false;
        this.lastOperation = null;
        this.lastExpression = null;
        this.updateDisplay();
        this.saveState();
    }

    /**
     * Append number to display
     */
    appendNumber(number) {
        if (!this.operation) this.lastOperation = null;
        if (this.shouldResetScreen || !/\d/.test(this.currentOperand)) {
            this.currentOperand = '0';
            this.shouldResetScreen = false;
            if (!this.operation) this.lastExpression = null;
        }
        this.waitingForOperand = false;

        if (number === '.' && this.currentOperand.includes('.')) return;

        if (this.currentOperand === '0' && number !== '.') {
            this.currentOperand = number;
        } else if (this.currentOperand.length < 50) {
            this.currentOperand = this.currentOperand.toString() + number;
        }

        this.updateDisplay();
        this.saveState();
    }

    /**
     * Choose operation
     */
    chooseOperation(operation) {
        if (!/\d/.test(this.currentOperand)) return;

        // Operator pressed twice in a row: just switch it
        if (this.operation && this.waitingForOperand) {
            this.operation = operation;
            this.updateDisplay();
            this.saveState();
            return;
        }

        if (this.previousOperand !== '' && this.operation) {
            this.compute({ chained: true });
            if (!/\d/.test(this.currentOperand)) return;
        }

        this.operation = operation;
        this.previousOperand = this.currentOperand;
        this.currentOperand = '0';
        this.shouldResetScreen = false;
        this.waitingForOperand = true;
        this.lastExpression = null;
        this.updateDisplay();
        this.saveState();
    }

    /**
     * Percent key: 200 + 18% -> 200 + 36, 200 × 18% -> 200 × 0.18, 18% -> 0.18
     */
    percent() {
        const current = parseFloat(this.currentOperand);
        if (isNaN(current)) return;

        let value;
        if (this.previousOperand !== '' && this.operation) {
            const previous = parseFloat(this.previousOperand);
            value = (this.operation === '+' || this.operation === '-')
                ? (previous * current) / 100
                : current / 100;
        } else {
            value = current / 100;
            this.lastExpression = null;
        }

        this.currentOperand = this.formatNumber(cleanFloat(value));
        this.shouldResetScreen = true;
        this.waitingForOperand = false;
        this.updateDisplay();
        this.saveState();
    }

    /**
     * Toggle sign
     */
    negate() {
        if (!/\d/.test(this.currentOperand) || this.waitingForOperand) return;
        if (parseFloat(this.currentOperand) === 0) return;
        this.currentOperand = this.currentOperand.startsWith('-')
            ? this.currentOperand.slice(1)
            : '-' + this.currentOperand;
        if (!this.operation) this.lastExpression = null;
        this.updateDisplay();
        this.saveState();
    }

    /**
     * Perform calculation
     */
    compute({ chained = false } = {}) {
        let aRaw;
        let bRaw;
        let op;

        if (this.operation && this.previousOperand !== '') {
            aRaw = this.previousOperand;
            bRaw = this.currentOperand;
            op = this.operation;
        } else if (!chained && this.lastOperation && this.lastOperand !== null) {
            // Repeat last operation: 5 + 3 = = = -> 8, 11, 14
            aRaw = this.currentOperand;
            bRaw = this.lastOperand;
            op = this.lastOperation;
        } else {
            return;
        }

        const a = parseFloat(aRaw);
        const b = parseFloat(bRaw);
        if (isNaN(a) || isNaN(b)) return;

        let result;
        switch (op) {
            case '+': result = a + b; break;
            case '-': result = a - b; break;
            case '×': result = a * b; break;
            case '÷':
                if (b === 0) {
                    this.currentOperand = 'Error';
                    this.previousOperand = '';
                    this.operation = undefined;
                    this.lastOperation = null;
                    this.lastOperand = null;
                    this.lastExpression = null;
                    this.shouldResetScreen = true;
                    this.waitingForOperand = false;
                    this.updateDisplay();
                    this.saveState();
                    return;
                }
                result = a / b;
                break;
            default:
                return;
        }

        const expr = {
            a: aRaw,
            op,
            b: bRaw
        };
        this.currentOperand = decimalOperation(aRaw, op, bRaw) ?? this.formatNumber(cleanFloat(result));
        this.lastOperation = op;
        this.lastOperand = expr.b;
        this.lastExpression = chained ? null : expr;
        this.operation = undefined;
        this.previousOperand = '';
        this.shouldResetScreen = true;
        this.waitingForOperand = false;
        this.addHistory(expr, this.currentOperand);
        this.updateDisplay();
        this.saveState();
    }

    /**
     * Show a computed value (expression / percentage tool) and record it in history
     */
    setResult(value, expr) {
        const raw = this.formatNumber(value);
        this.addHistory(expr, raw);
        if (this.operation) {
            // An operation is pending: use the value as its second operand
            this.enterValue(raw);
            return;
        }
        this.currentOperand = raw;
        this.previousOperand = '';
        this.lastExpression = expr;
        this.lastOperation = null;
        this.lastOperand = null;
        this.shouldResetScreen = true;
        this.waitingForOperand = false;
        this.updateDisplay();
        this.saveState();
    }

    /**
     * Put a value on the display as the current operand (memory recall, history, paste)
     */
    enterValue(raw) {
        if (raw == null || raw === '' || !/\d/.test(String(raw))) return;
        this.lastOperation = null;
        this.currentOperand = String(raw);
        this.shouldResetScreen = true;
        this.waitingForOperand = false;
        if (!this.operation) this.lastExpression = null;
        this.updateDisplay();
        this.saveState();
    }

    /* ---------- Memory ---------- */

    memoryAdd(sign) {
        const value = parseFloat(this.currentOperand);
        if (isNaN(value)) return;
        this.memory = cleanFloat(this.memory + sign * value);
        this.shouldResetScreen = true;
        this.updateDisplay();
        this.saveState();
        this.showToast(sign > 0 ? 'M+' : 'M−');
    }

    memoryRecall() {
        this.enterValue(this.formatNumber(this.memory));
    }

    memoryClear() {
        this.memory = 0;
        this.updateDisplay();
        this.saveState();
        this.showToast('Memory cleared');
    }

    /* ---------- Clipboard ---------- */

    /** Number without grouping, with the selected decimal separator */
    toPlainText(raw) {
        const str = String(raw);
        return /\d/.test(str) ? str.replace('.', CALC_FORMATS[this.format].decimal) : str;
    }

    async copyResult() {
        const text = this.toPlainText(this.currentOperand);
        try {
            await navigator.clipboard.writeText(text);
        } catch (_) {
            this.showToast('Copy failed');
            return;
        }
        this.showToast('Copied');
    }

    looksLikeExpression(text) {
        return /[%*/×÷^:xX]|[\d)]\s*[+\-−]|\d[eE][+-]?\d/.test(text);
    }

    pasteText(text) {
        const trimmed = text.trim();
        if (!trimmed) return;
        this.closePanels();

        if (this.looksLikeExpression(trimmed)) {
            try {
                this.setResult(evaluateExpression(trimmed, this.format), { text: trimmed });
                this.showToast('Pasted');
                return;
            } catch (error) {
                this.showToast(error.message);
                return;
            }
        }

        const num = parseLocaleNumber(trimmed, this.format);
        if (num !== null && num.length <= 50) {
            this.enterValue(num);
            this.showToast('Pasted');
        } else {
            this.showToast('Not a number');
        }
    }

    showToast(text) {
        this.toastElement.textContent = text;
        this.toastElement.classList.add('visible');
        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => this.toastElement.classList.remove('visible'), 900);
    }

    /* ---------- Expression input ---------- */

    focusExpression(prefill) {
        this.closePanels();
        this.exprInput.value = prefill;
        this.exprInput.focus();
        this.exprInput.setSelectionRange(prefill.length, prefill.length);
        this.updateExpressionPreview();
    }

    updateExpressionPreview() {
        const text = this.exprInput.value.trim();
        this.exprInput.classList.remove('invalid');
        const value = safeEvaluate(text, this.format);
        this.exprPreview.textContent = isNaN(value) ? '' : '= ' + this.formatForDisplay(this.formatNumber(value));
    }

    evaluateExpressionInput() {
        const text = this.exprInput.value.trim();
        if (!text) return;
        try {
            const value = evaluateExpression(text, this.format);
            this.setResult(value, { text });
            this.exprInput.value = '';
            this.updateExpressionPreview();
            this.exprInput.blur();
        } catch (err) {
            this.exprInput.classList.add('invalid');
            this.exprPreview.textContent = err.message;
        }
    }

    /* ---------- Panels (history, percentage tools) ---------- */

    togglePanel(name) {
        const panel = name === 'history' ? this.historyPanel : this.percentPanel;
        const opening = panel.hidden;
        this.closePanels();
        if (!opening) return;

        panel.hidden = false;
        const toggle = this.root.querySelector(`[data-action="${name === 'history' ? 'history' : 'percent-tools'}"]`);
        toggle.classList.add('active');
        toggle.setAttribute('aria-expanded', 'true');

        if (name === 'history') {
            this.renderHistory();
            panel.querySelector('button[aria-label]').focus();
        } else {
            this.openPercentPanel();
        }
    }

    /** Close open panels; returns true if something was closed */
    closePanels() {
        let closed = false;
        [this.historyPanel, this.percentPanel].forEach((panel) => {
            if (!panel.hidden) {
                const hadFocus = panel.contains(document.activeElement);
                panel.hidden = true;
                closed = true;
                if (hadFocus) document.activeElement.blur();
            }
        });
        this.root.querySelectorAll('.calc-toolbar .active').forEach(b => {
            b.classList.remove('active');
            b.setAttribute('aria-expanded', 'false');
        });
        return closed;
    }

    addHistory(expr, result) {
        this.history.unshift({ expr, result, time: Date.now() });
        if (this.history.length > CALC_HISTORY_LIMIT) this.history.length = CALC_HISTORY_LIMIT;
        this.saveHistory();
        if (!this.historyPanel.hidden) this.renderHistory();
    }

    exprToString(expr) {
        if (!expr) return '';
        if (expr.text) return expr.text;
        return `${this.formatForDisplay(expr.a)} ${expr.op} ${this.formatForDisplay(expr.b)}`;
    }

    renderHistory() {
        this.historyList.textContent = '';
        if (!this.history.length) {
            const empty = document.createElement('li');
            empty.className = 'calc-history-empty';
            empty.textContent = 'No calculations yet';
            this.historyList.appendChild(empty);
            return;
        }
        this.history.forEach((item, index) => {
            const li = document.createElement('li');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'calc-history-item';
            button.dataset.action = 'history-load';
            button.dataset.index = String(index);
            button.title = 'Use this result';

            const exprSpan = document.createElement('span');
            exprSpan.className = 'calc-history-expr';
            exprSpan.textContent = `${this.exprToString(item.expr)} =`;

            const resultSpan = document.createElement('span');
            resultSpan.className = 'calc-history-result';
            resultSpan.textContent = this.formatForDisplay(item.result);

            button.append(exprSpan, resultSpan);
            li.appendChild(button);
            this.historyList.appendChild(li);
        });
    }

    openPercentPanel() {
        const current = parseFloat(this.currentOperand);
        this.pctA.value = isNaN(current) ? '' : this.toPlainText(this.formatNumber(current));
        this.pctB.value = this.toPlainText(this.percentRate);
        this.renderPercentResults();
        this.pctB.focus();
        this.pctB.select();
    }

    renderPercentResults() {
        const a = safeEvaluate(this.pctA.value, this.format);
        const b = safeEvaluate(this.pctB.value, this.format);
        const A = isNaN(a) ? 'A' : this.formatForDisplay(this.formatNumber(a));
        const B = isNaN(b) ? 'B' : this.formatForDisplay(this.formatNumber(b));

        const rows = [
            { label: 'B% of A', hint: '18% of 200 = 36', value: (a * b) / 100, text: `${B}% of ${A}` },
            { label: 'A + B%', hint: 'Add tax / markup: 200 + 18% = 236', value: a * (1 + b / 100), text: `${A} + ${B}%` },
            { label: 'A − B%', hint: 'Discount: 200 − 18% = 164', value: a * (1 - b / 100), text: `${A} − ${B}%` },
            { label: 'A excl. B% (net)', hint: 'Net amount of a gross price that includes B% tax: 236 → 200', value: a / (1 + b / 100), text: `${A} excl. ${B}%` },
            { label: 'B% inside A (tax)', hint: 'Tax amount inside a gross price: 236 incl. 18% → 36', value: a - a / (1 + b / 100), text: `${B}% inside ${A}` },
            { label: 'A is ?% of B', hint: '36 is 18% of 200', value: b === 0 ? NaN : (a / b) * 100, text: `${A} as % of ${B}`, pct: true },
            { label: 'Change A → B', hint: 'Percentage change: 200 → 236 = +18%', value: a === 0 ? NaN : ((b - a) / a) * 100, text: `% change ${A} → ${B}`, pct: true, signed: true }
        ];

        this.pctRows = rows.map((row) => ({ ...row, value: isFinite(row.value) ? cleanFloat(row.value) : NaN }));
        this.pctResults.textContent = '';
        this.pctRows.forEach((row, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'calc-pct-row';
            button.dataset.action = 'pct-apply';
            button.dataset.index = String(index);
            button.title = `${row.hint} — click to use`;
            button.disabled = isNaN(row.value);

            const label = document.createElement('span');
            label.className = 'calc-pct-label';
            label.textContent = row.label;

            const value = document.createElement('span');
            value.className = 'calc-pct-value';
            if (isNaN(row.value)) {
                value.textContent = '—';
            } else {
                // Display rounded to 4 decimals; clicking uses the full value
                const formatted = this.formatForDisplay(this.formatNumber(cleanFloat(Math.round(row.value * 1e4) / 1e4)));
                value.textContent = row.pct ? `${row.signed && row.value > 0 ? '+' : ''}${formatted}%` : formatted;
            }

            button.append(label, value);
            this.pctResults.appendChild(button);
        });
    }

    /* ---------- Format ---------- */

    toggleFormat() {
        const oldFormat = this.format;
        const a = safeEvaluate(this.pctA.value, oldFormat);
        const b = safeEvaluate(this.pctB.value, oldFormat);
        this.format = oldFormat === 'tr' ? 'en' : 'tr';

        if (!this.percentPanel.hidden) {
            if (!isNaN(a)) this.pctA.value = this.toPlainText(this.formatNumber(a));
            if (!isNaN(b)) this.pctB.value = this.toPlainText(this.formatNumber(b));
            this.renderPercentResults();
        }
        if (!this.historyPanel.hidden) this.renderHistory();
        this.updateExpressionPreview();
        this.updateDisplay();
        this.saveState();
    }

    formatForDisplay(raw) {
        return formatGrouped(raw, this.format);
    }

    /**
     * Format number for display with high precision
     */
    formatNumber(number) {
        if (isNaN(number)) return '0';

        // Handle infinity
        if (!isFinite(number)) {
            return number > 0 ? 'Infinity' : '-Infinity';
        }

        const absNumber = Math.abs(number);

        if (absNumber === 0) return '0';

        // Use exponential notation only for extremely large or small numbers
        if (absNumber >= 1e21 || absNumber < 1e-15) {
            return number.toExponential(10).replace(/\.?0+e/, 'e');
        }

        // For normal range, show full number
        let str = number.toString();

        // JavaScript switched to exponential notation (e.g. 1e-7): write it out
        if (str.includes('e')) {
            str = Math.abs(number) >= 1
                ? number.toFixed(0)
                : number.toFixed(15).replace(/0+$/, '');
        }

        // For decimal numbers, maintain precision but limit display length
        if (str.includes('.')) {
            const wholePart = str.split('.')[0];

            // If the whole number is very long, truncate decimals
            if (wholePart.replace('-', '').length > 12) {
                str = wholePart;
            } else {
                const maxLength = 20;
                if (str.length > maxLength) {
                    const availableDecimals = maxLength - wholePart.length - 1;
                    str = availableDecimals > 0 ? number.toFixed(availableDecimals) : wholePart;
                }
                // Remove trailing zeros
                if (str.includes('.')) str = str.replace(/\.?0+$/, '');
            }
        }

        return str;
    }

    /**
     * Update calculator display
     */
    updateDisplay() {
        const current = this.formatForDisplay(this.currentOperand);
        this.currentOperandElement.textContent = current;
        this.currentOperandElement.classList.toggle('long', current.length > 10 && current.length <= 20);
        this.currentOperandElement.classList.toggle('very-long', current.length > 20);
        if (current.length > 20) this.currentOperandElement.scrollLeft = this.currentOperandElement.scrollWidth;

        let upper = '';
        if (this.operation != null) {
            upper = `${this.formatForDisplay(this.previousOperand)} ${this.operation}`;
        } else if (this.lastExpression) {
            upper = `${this.exprToString(this.lastExpression)} =`;
        }
        this.previousOperandElement.textContent = upper;
        this.displayElement.classList.toggle('wide', current.length > 6 || upper.length > 21);

        this.memoryIndicator.classList.toggle('visible', this.memory !== 0);
        this.memoryIndicator.title = `Memory: ${this.formatForDisplay(this.formatNumber(this.memory))}`;

        const fmt = CALC_FORMATS[this.format];
        this.formatToggle.textContent = fmt.label;
        this.formatToggle.title = `Number format: ${fmt.label} (click to switch)`;
        if (this.decimalButton) this.decimalButton.textContent = fmt.decimal;
    }

    /* ---------- Storage ---------- */

    saveState() {
        this.edited = true;
        globalThis.chrome?.storage?.local.set({
            calculatorState: {
                previousOperand: this.previousOperand,
                currentOperand: this.currentOperand,
                operation: this.operation,
                shouldResetScreen: this.shouldResetScreen,
                waitingForOperand: this.waitingForOperand,
                lastOperation: this.lastOperation,
                lastOperand: this.lastOperand,
                lastExpression: this.lastExpression,
                memory: this.memory,
                percentRate: this.percentRate,
                format: this.format
            }
        });
    }

    saveHistory() {
        globalThis.chrome?.storage?.local.set({ calculatorHistory: this.history });
    }

    restoreState() {
        globalThis.chrome?.storage?.local.get(['calculatorState', 'calculatorHistory'], (result) => {
            const s = result.calculatorState;
            if (s && !this.edited) {
                this.previousOperand = s.previousOperand || '';
                this.currentOperand = s.currentOperand || '0';
                this.operation = s.operation || undefined;
                this.shouldResetScreen = !!s.shouldResetScreen;
                this.waitingForOperand = !!s.waitingForOperand;
                this.lastOperation = s.lastOperation || null;
                this.lastOperand = s.lastOperand ?? null;
                this.lastExpression = s.lastExpression || null;
                this.memory = Number(s.memory) || 0;
                this.percentRate = s.percentRate || '20';
                if (s.format && CALC_FORMATS[s.format]) this.format = s.format;
            }
            if (Array.isArray(result.calculatorHistory)) {
                this.history = result.calculatorHistory.slice(0, CALC_HISTORY_LIMIT);
                if (!this.historyPanel.hidden) this.renderHistory();
            }
            this.updateDisplay();
        });
    }
}

// Exported for tests (ignored in the browser)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { parseLocaleNumber, formatGrouped, evaluateExpression, cleanFloat, decimalOperation };
}
