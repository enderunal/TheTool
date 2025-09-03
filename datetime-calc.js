/**
 * Date/Time Calculator functionality
 * Handles date difference calculations and time duration add/subtract operations
 */

class DateTimeCalculator {
    constructor() {
        this.initializeElements();
        this.bindEvents();
        this.setDefaultValues();
    }

    /**
     * Initialize DOM elements
     */
    initializeElements() {
        // Mode selector buttons
        this.modeDifferenceBtn = document.getElementById('mode-difference');
        this.modeAddSubtractBtn = document.getElementById('mode-add-subtract');
        
        // Mode containers
        this.differenceMode = document.getElementById('difference-mode');
        this.addSubtractMode = document.getElementById('add-subtract-mode');
        
        // Date difference inputs
        this.fromDatetime = document.getElementById('from-datetime');
        this.toDatetime = document.getElementById('to-datetime');
        this.calculateDifferenceBtn = document.getElementById('calculate-difference');
        
        // Add/subtract inputs
        this.baseDatetime = document.getElementById('base-datetime');
        this.operation = document.getElementById('operation');
        this.durationDays = document.getElementById('duration-days');
        this.durationHours = document.getElementById('duration-hours');
        this.durationMinutes = document.getElementById('duration-minutes');
        this.durationSeconds = document.getElementById('duration-seconds');
        this.calculateResultBtn = document.getElementById('calculate-result');
        
        // Result displays
        this.calculationResult = document.getElementById('calculation-result');
        this.detailedBreakdown = document.getElementById('detailed-breakdown');
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        // Mode switching
        this.modeDifferenceBtn?.addEventListener('click', () => this.switchMode('difference'));
        this.modeAddSubtractBtn?.addEventListener('click', () => this.switchMode('add-subtract'));
        
        // Calculation buttons
        this.calculateDifferenceBtn?.addEventListener('click', () => this.calculateDateDifference());
        this.calculateResultBtn?.addEventListener('click', () => this.calculateAddSubtract());
        
        // Auto-calculate on input change for better UX
        [this.fromDatetime, this.toDatetime].forEach(input => {
            input?.addEventListener('change', () => {
                if (this.fromDatetime?.value && this.toDatetime?.value) {
                    this.calculateDateDifference();
                }
            });
        });
        
        [this.baseDatetime, this.operation, this.durationDays, this.durationHours, this.durationMinutes, this.durationSeconds].forEach(input => {
            input?.addEventListener('change', () => {
                if (this.baseDatetime?.value) {
                    this.calculateAddSubtract();
                }
            });
        });
    }

    /**
     * Set default values for inputs
     */
    setDefaultValues() {
        const now = new Date();
        const nowString = this.formatDateTimeLocal(now);
        
        // Set current time as default for base datetime
        if (this.baseDatetime) {
            this.baseDatetime.value = nowString;
        }
        
        // Set current time as 'from' and one hour later as 'to' for difference calculation
        if (this.fromDatetime) {
            this.fromDatetime.value = nowString;
        }
        
        if (this.toDatetime) {
            const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);
            this.toDatetime.value = this.formatDateTimeLocal(oneHourLater);
        }
    }

    /**
     * Format date for datetime-local input
     * @param {Date} date - Date object to format
     * @returns {string} Formatted date string
     */
    formatDateTimeLocal(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        
        return `${year}-${month}-${day}T${hours}:${minutes}`;
    }

    /**
     * Switch between calculation modes
     * @param {string} mode - Mode to switch to ('difference' or 'add-subtract')
     */
    switchMode(mode) {
        // Update button states
        this.modeDifferenceBtn?.classList.toggle('active', mode === 'difference');
        this.modeAddSubtractBtn?.classList.toggle('active', mode === 'add-subtract');
        
        // Show/hide mode containers
        this.differenceMode?.classList.toggle('active', mode === 'difference');
        this.addSubtractMode?.classList.toggle('active', mode === 'add-subtract');
        
        // Clear results when switching modes
        this.clearResults();
    }

    /**
     * Calculate difference between two dates
     */
    calculateDateDifference() {
        const fromValue = this.fromDatetime?.value;
        const toValue = this.toDatetime?.value;
        
        if (!fromValue || !toValue) {
            this.showError('Please select both from and to dates/times');
            return;
        }
        
        try {
            const fromDate = new Date(fromValue);
            const toDate = new Date(toValue);
            
            if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime())) {
                this.showError('Invalid date/time values');
                return;
            }
            
            const timeDiff = Math.abs(toDate.getTime() - fromDate.getTime());
            const isNegative = toDate.getTime() < fromDate.getTime();
            
            const breakdown = this.calculateTimeBreakdown(timeDiff);
            
            // Display main result
            const direction = isNegative ? 'earlier' : 'later';
            const mainResult = `${breakdown.totalDays} days, ${breakdown.hours} hours, ${breakdown.minutes} minutes, ${breakdown.seconds} seconds`;
            this.displayResult(`${mainResult} ${isNegative ? '(to date is ' + direction + ')' : ''}`);
            
            // Display detailed breakdown
            this.displayDetailedBreakdown(breakdown, fromDate, toDate, isNegative);
            
        } catch (error) {
            console.error('Error calculating date difference:', error);
            this.showError('Error calculating date difference');
        }
    }

    /**
     * Calculate add/subtract time operation
     */
    calculateAddSubtract() {
        const baseValue = this.baseDatetime?.value;
        const operation = this.operation?.value || 'add';
        
        if (!baseValue) {
            this.showError('Please select a base date/time');
            return;
        }
        
        try {
            const baseDate = new Date(baseValue);
            
            if (isNaN(baseDate.getTime())) {
                this.showError('Invalid base date/time');
                return;
            }
            
            // Get duration values
            const days = parseInt(this.durationDays?.value || '0');
            const hours = parseInt(this.durationHours?.value || '0');
            const minutes = parseInt(this.durationMinutes?.value || '0');
            const seconds = parseInt(this.durationSeconds?.value || '0');
            
            // Calculate total milliseconds to add/subtract
            const totalMs = (days * 24 * 60 * 60 * 1000) + 
                           (hours * 60 * 60 * 1000) + 
                           (minutes * 60 * 1000) + 
                           (seconds * 1000);
            
            // Apply operation
            const resultDate = new Date(baseDate.getTime() + (operation === 'add' ? totalMs : -totalMs));
            
            // Display result
            const formattedResult = this.formatDisplayDate(resultDate);
            this.displayResult(formattedResult);
            
            // Display detailed breakdown
            this.displayAddSubtractBreakdown(baseDate, resultDate, operation, { days, hours, minutes, seconds });
            
        } catch (error) {
            console.error('Error calculating add/subtract:', error);
            this.showError('Error calculating result');
        }
    }

    /**
     * Calculate time breakdown from milliseconds
     * @param {number} totalMs - Total milliseconds
     * @returns {Object} Time breakdown object
     */
    calculateTimeBreakdown(totalMs) {
        const totalSeconds = Math.floor(totalMs / 1000);
        const totalMinutes = Math.floor(totalSeconds / 60);
        const totalHours = Math.floor(totalMinutes / 60);
        const totalDays = Math.floor(totalHours / 24);
        const totalWeeks = Math.floor(totalDays / 7);
        const totalMonths = Math.floor(totalDays / 30.44); // Average month length
        const totalYears = Math.floor(totalDays / 365.25); // Account for leap years
        
        return {
            totalMs,
            totalSeconds,
            totalMinutes,
            totalHours,
            totalDays,
            totalWeeks,
            totalMonths,
            totalYears,
            years: Math.floor(totalDays / 365.25),
            months: Math.floor((totalDays % 365.25) / 30.44),
            weeks: Math.floor((totalDays % 30.44) / 7),
            days: Math.floor(totalDays % 7),
            hours: totalHours % 24,
            minutes: totalMinutes % 60,
            seconds: totalSeconds % 60,
            milliseconds: totalMs % 1000
        };
    }

    /**
     * Format date for display
     * @param {Date} date - Date to format
     * @returns {string} Formatted date string
     */
    formatDisplayDate(date) {
        const options = {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            weekday: 'long'
        };
        
        return date.toLocaleDateString('en-US', options);
    }

    /**
     * Display main calculation result
     * @param {string} result - Result text to display
     */
    displayResult(result) {
        if (this.calculationResult) {
            this.calculationResult.innerHTML = `<div class="result-text">${result}</div>`;
        }
    }

    /**
     * Display detailed breakdown for date difference
     * @param {Object} breakdown - Time breakdown object
     * @param {Date} fromDate - From date
     * @param {Date} toDate - To date
     * @param {boolean} isNegative - Whether the difference is negative
     */
    displayDetailedBreakdown(breakdown, fromDate, toDate, isNegative) {
        const html = `
            <div class="breakdown-section">
                <h5>Time Period:</h5>
                <p><strong>From:</strong> ${this.formatDisplayDate(fromDate)}</p>
                <p><strong>To:</strong> ${this.formatDisplayDate(toDate)}</p>
            </div>
            
            <div class="breakdown-section">
                <h5>Different Units:</h5>
                <div class="breakdown-grid">
                    <div class="breakdown-item">
                        <span class="breakdown-value">${breakdown.totalYears}</span>
                        <span class="breakdown-label">Years</span>
                    </div>
                    <div class="breakdown-item">
                        <span class="breakdown-value">${breakdown.totalMonths}</span>
                        <span class="breakdown-label">Months</span>
                    </div>
                    <div class="breakdown-item">
                        <span class="breakdown-value">${breakdown.totalWeeks}</span>
                        <span class="breakdown-label">Weeks</span>
                    </div>
                    <div class="breakdown-item">
                        <span class="breakdown-value">${breakdown.totalDays}</span>
                        <span class="breakdown-label">Days</span>
                    </div>
                    <div class="breakdown-item">
                        <span class="breakdown-value">${breakdown.totalHours}</span>
                        <span class="breakdown-label">Hours</span>
                    </div>
                    <div class="breakdown-item">
                        <span class="breakdown-value">${breakdown.totalMinutes}</span>
                        <span class="breakdown-label">Minutes</span>
                    </div>
                    <div class="breakdown-item">
                        <span class="breakdown-value">${breakdown.totalSeconds}</span>
                        <span class="breakdown-label">Seconds</span>
                    </div>
                </div>
            </div>
        `;
        
        if (this.detailedBreakdown) {
            this.detailedBreakdown.innerHTML = html;
        }
    }

    /**
     * Display detailed breakdown for add/subtract operation
     * @param {Date} baseDate - Base date
     * @param {Date} resultDate - Result date
     * @param {string} operation - Operation type ('add' or 'subtract')
     * @param {Object} duration - Duration object
     */
    displayAddSubtractBreakdown(baseDate, resultDate, operation, duration) {
        const html = `
            <div class="breakdown-section">
                <h5>Operation Details:</h5>
                <p><strong>Base Date:</strong> ${this.formatDisplayDate(baseDate)}</p>
                <p><strong>Operation:</strong> ${operation.charAt(0).toUpperCase() + operation.slice(1)}</p>
                <p><strong>Duration:</strong> ${duration.days}d ${duration.hours}h ${duration.minutes}m ${duration.seconds}s</p>
                <p><strong>Result:</strong> ${this.formatDisplayDate(resultDate)}</p>
            </div>
            
            <div class="breakdown-section">
                <h5>Time Difference:</h5>
                <p>The result is <strong>${Math.abs(resultDate.getTime() - baseDate.getTime()) / (1000 * 60 * 60 * 24)} days</strong> ${operation === 'add' ? 'after' : 'before'} the base date.</p>
            </div>
        `;
        
        if (this.detailedBreakdown) {
            this.detailedBreakdown.innerHTML = html;
        }
    }

    /**
     * Show error message
     * @param {string} message - Error message to display
     */
    showError(message) {
        if (this.calculationResult) {
            this.calculationResult.innerHTML = `<div class="error-text">${message}</div>`;
        }
        if (this.detailedBreakdown) {
            this.detailedBreakdown.innerHTML = '';
        }
    }

    /**
     * Clear all results
     */
    clearResults() {
        if (this.calculationResult) {
            this.calculationResult.innerHTML = '';
        }
        if (this.detailedBreakdown) {
            this.detailedBreakdown.innerHTML = '';
        }
    }
}

// Initialize Date/Time Calculator when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('datetime-calc')) {
        new DateTimeCalculator();
    }
});