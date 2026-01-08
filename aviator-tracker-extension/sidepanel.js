/**
 * SidePanel UI Controller
 */

class SidePanelController {
    constructor() {
        this.history = [];
        this.stats = {
            wins: 0,
            losses: 0,
            totalProfit: 0,
            systemBets: 0,
            systemWins: 0,
            systemLosses: 0
        };
        this.bypassStats = {
            count: 0,
            lastTime: null
        };
        this.calibrationData = null;
        this.sniperActive = false;
        this.currentPhase = 'unknown';
        this.pendingSystemBet = false;
        this.activeBetRound = false; // Tracks if the current round has an active system bet
        this.roundResult = null; // 'win' or 'loss' for the active bet

        this.init();
    }

    init() {
        this.loadData();
        this.setupEventListeners();
        this.setupMessageListener();
    }

    // ============================================
    // DATA LOADING
    // ============================================

    loadData() {
        chrome.storage.local.get([
            'gameHistory',
            'stats',
            'bypassStats',
            'buttonCalibration',
            'sniperActive'
        ], (result) => {
            if (result.gameHistory) {
                this.history = result.gameHistory;
            }
            if (result.stats) {
                this.stats = result.stats;
            }
            if (result.buttonCalibration) {
                this.calibrationData = result.buttonCalibration;
            }
            if (result.sniperActive !== undefined) {
                this.sniperActive = result.sniperActive;
            }
            if (result.bypassStats) {
                this.bypassStats = result.bypassStats;
            }

            this.render();
        });
    }

    // ============================================
    // EVENT LISTENERS
    // ============================================

    setupEventListeners() {
        // Calibración
        document.getElementById('btn-calibrate').addEventListener('click', () => {
            this.startCalibration();
        });

        document.getElementById('btn-reset-cal').addEventListener('click', () => {
            this.resetCalibration();
        });

        // Selección de multiplicador
        document.getElementById('btn-select-multiplier').addEventListener('click', () => {
            this.selectMultiplierElement();
        });

        document.getElementById('btn-reset-multiplier').addEventListener('click', () => {
            this.resetMultiplierElement();
        });

        // Balance
        document.getElementById('btn-select-balance').addEventListener('click', () => {
            this.selectBalanceElement();
        });

        document.getElementById('btn-reset-balance').addEventListener('click', () => {
            this.resetBalanceElement();
        });

        // Round Counter
        document.getElementById('btn-reset-all').addEventListener('click', () => {
            this.resetAll();
        });

        // History view
        // History view removed button
        /* 
        document.getElementById('btn-history').addEventListener('click', () => {
            this.showHistoryView();
        });
        */

        document.getElementById('btn-back-to-main-h').addEventListener('click', () => {
            this.hideHistoryView();
        });

        // ==========================================
        // BASE DE DATOS & EXPORTACIÓN
        // ==========================================
        document.getElementById('btn-show-db').addEventListener('click', () => {
            this.showDatabaseView();
        });

        document.getElementById('btn-back-to-main-db').addEventListener('click', () => {
            this.hideDatabaseView();
        });

        document.getElementById('btn-export-txt').addEventListener('click', () => {
            this.exportDatabaseTXT();
        });

        document.getElementById('btn-clear-db').addEventListener('click', () => {
            if (confirm('⚠️ ¿Estás seguro de borrar toda la base de datos histórica?')) {
                chrome.storage.local.set({ fullDatabase: [] }, () => {
                    this.loadDatabaseData(); // Recargar vista vacía
                });
            }
        });
        document.getElementById('pattern-info').addEventListener('mouseenter', () => {
            this.showTooltip('pattern-tooltip');
        });

        document.getElementById('pattern-info').addEventListener('mouseleave', () => {
            this.hideTooltip('pattern-tooltip');
        });

        document.getElementById('history-legend-icon').addEventListener('mouseenter', () => {
            this.showTooltip('history-legend-tooltip');
        });

        document.getElementById('history-legend-icon').addEventListener('mouseleave', () => {
            this.hideTooltip('history-legend-tooltip');
        });

        document.getElementById('multiplier-info').addEventListener('mouseenter', () => {
            this.showTooltip('multiplier-tooltip');
        });

        document.getElementById('multiplier-info').addEventListener('mouseleave', () => {
            this.hideTooltip('multiplier-tooltip');
        });

        // Sniper
        document.getElementById('btn-toggle-sniper').addEventListener('click', () => {
            this.toggleSniper();
        });

        document.getElementById('btn-test-click').addEventListener('click', () => {
            this.testClick();
        });

        // Sniper
        document.getElementById('btn-toggle-sniper').addEventListener('click', () => {
            this.toggleSniper();
        });

        document.getElementById('btn-test-click').addEventListener('click', () => {
            this.testClick();
        });

        // Click Diagnostics
        document.getElementById('btn-show-report').addEventListener('click', () => {
            this.showClickReport();
        });

        document.getElementById('btn-export-report').addEventListener('click', () => {
            this.exportClickReport();
        });

        document.getElementById('btn-clear-clicks').addEventListener('click', () => {
            this.clearClickHistory();
        });
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((message) => {
            if (message.type === 'UPDATE_HISTORY') {
                this.history = message.history;
                this.stats = message.stats;
                this.render();

                // Save to full database with bet result context
                if (message.lastResult) {
                    this.saveToDatabase(message.lastResult);
                }
            }

            if (message.type === 'PHASE_UPDATE') {
                this.currentPhase = message.phase;
                this.updatePhase();
            }

            if (message.type === 'CALIBRATION_UPDATE') {
                this.calibrationData = message.data;
                this.updateCalibrationStatus();
            }

            if (message.type === 'TRIGGER_EXECUTED') {
                this.showNotification('✅ Trigger ejecutado', 'success');
                this.recordSystemBet();
            }

            if (message.type === 'MULTIPLIER_ELEMENT_LOADED') {
                document.getElementById('multiplier-status').textContent = '✅ Seleccionado';
                document.getElementById('multiplier-status').style.color = '#10b981';
            }

            if (message.type === 'BALANCE_UPDATE') {
                this.updateBalance(message.balance, message.diff);
            }

        });
    }

    // ============================================
    // EVENT LISTENERS
    // ============================================

    setupEventListeners() {
        // Calibración
        document.getElementById('btn-calibrate').addEventListener('click', () => {
            this.startCalibration();
        });

        document.getElementById('btn-reset-cal').addEventListener('click', () => {
            this.resetCalibration();
        });

        // Selección de multiplicador
        document.getElementById('btn-select-multiplier').addEventListener('click', () => {
            this.selectMultiplierElement();
        });

        document.getElementById('btn-reset-multiplier').addEventListener('click', () => {
            this.resetMultiplierElement();
        });

        // Balance
        document.getElementById('btn-select-balance').addEventListener('click', () => {
            this.selectBalanceElement();
        });

        document.getElementById('btn-reset-balance').addEventListener('click', () => {
            this.resetBalanceElement();
        });

        // Round Counter
        document.getElementById('btn-reset-all').addEventListener('click', () => {
            this.resetAll();
        });

        // History view
        // History view removed button
        /* 
        document.getElementById('btn-history').addEventListener('click', () => {
            this.showHistoryView();
        });
        */

        document.getElementById('btn-back-to-main-h').addEventListener('click', () => {
            this.hideHistoryView();
        });

        // ==========================================
        // BASE DE DATOS & EXPORTACIÓN
        // ==========================================
        document.getElementById('btn-show-db').addEventListener('click', () => {
            this.showDatabaseView();
        });

        document.getElementById('btn-back-to-main-db').addEventListener('click', () => {
            this.hideDatabaseView();
        });

        document.getElementById('btn-export-txt').addEventListener('click', () => {
            this.exportDatabaseTXT();
        });

        document.getElementById('btn-clear-db').addEventListener('click', () => {
            if (confirm('⚠️ ¿Estás seguro de borrar toda la base de datos histórica?')) {
                chrome.storage.local.set({ fullDatabase: [] }, () => {
                    this.loadDatabaseData(); // Recargar vista vacía
                });
            }
        });
        document.getElementById('pattern-info').addEventListener('mouseenter', () => {
            this.showTooltip('pattern-tooltip');
        });

        document.getElementById('pattern-info').addEventListener('mouseleave', () => {
            this.hideTooltip('pattern-tooltip');
        });

        document.getElementById('history-legend-icon').addEventListener('mouseenter', () => {
            this.showTooltip('history-legend-tooltip');
        });

        document.getElementById('history-legend-icon').addEventListener('mouseleave', () => {
            this.hideTooltip('history-legend-tooltip');
        });

        document.getElementById('multiplier-info').addEventListener('mouseenter', () => {
            this.showTooltip('multiplier-tooltip');
        });

        document.getElementById('multiplier-info').addEventListener('mouseleave', () => {
            this.hideTooltip('multiplier-tooltip');
        });

        // Sniper
        document.getElementById('btn-toggle-sniper').addEventListener('click', () => {
            this.toggleSniper();
        });

        document.getElementById('btn-test-click').addEventListener('click', () => {
            this.testClick();
        });

        // Sniper
        document.getElementById('btn-toggle-sniper').addEventListener('click', () => {
            this.toggleSniper();
        });

        document.getElementById('btn-test-click').addEventListener('click', () => {
            this.testClick();
        });

        // Click Diagnostics
        document.getElementById('btn-show-report').addEventListener('click', () => {
            this.showClickReport();
        });

        document.getElementById('btn-export-report').addEventListener('click', () => {
            this.exportClickReport();
        });

        document.getElementById('btn-clear-clicks').addEventListener('click', () => {
            this.clearClickHistory();
        });
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((message) => {
            if (message.type === 'UPDATE_HISTORY') {
                this.history = message.history;
                this.stats = message.stats;
                this.render();

                // Save to full database with bet result context
                if (message.lastResult) {
                    this.saveToDatabase(message.lastResult);
                }
            }

            if (message.type === 'PHASE_UPDATE') {
                this.currentPhase = message.phase;
                this.updatePhase();
            }

            if (message.type === 'CALIBRATION_UPDATE') {
                this.calibrationData = message.data;
                this.updateCalibrationStatus();
            }

            if (message.type === 'TRIGGER_EXECUTED') {
                this.showNotification('✅ Trigger ejecutado', 'success');
                this.recordSystemBet();
            }

            if (message.type === 'MULTIPLIER_ELEMENT_LOADED') {
                document.getElementById('multiplier-status').textContent = '✅ Seleccionado';
                document.getElementById('multiplier-status').style.color = '#10b981';
            }

            if (message.type === 'BALANCE_UPDATE') {
                this.updateBalance(message.balance, message.diff);
            }

            if (message.type === 'WEBSOCKET_DATA' && message.data.roundNumber) {
                this.updateRoundCounter(message.data.roundNumber);
            }

            if (message.type === 'DIALOG_CLOSED') {
                this.bypassStats.count++;
                this.bypassStats.lastTime = message.timestamp;
                chrome.storage.local.set({ bypassStats: this.bypassStats });
                this.renderBypassStats();
            }

            // Click Monitor updates
            if (message.type === 'CLICK_REVERTED') {
                this.updateClickStats();
                this.showNotification('🔴 Click revertido detectado', 'error');
            }
        });

        // Actualizar estadísticas de clicks periódicamente
        setInterval(() => {
            this.updateClickStats();
        }, 2000);
    }

    // ============================================
    // RENDERING
    // ============================================

    render() {
        this.renderCurrentState();
        this.renderStats();
        this.renderHistory();
        this.updateCalibrationStatus();
        this.updateSniperButton();
        this.renderBypassStats(); // Call renderBypassStats here
    }

    renderCurrentState() {
        const last = this.history[0];

        if (last) {
            document.getElementById('last-result').textContent = `${parseFloat(last.multiplier).toFixed(2)}x`;
            document.getElementById('filters-status').innerHTML = this.getFiltersHTML(last.filters);
        } else {
            document.getElementById('last-result').textContent = '--';
            document.getElementById('filters-status').textContent = '⏳ Esperando datos...';
        }
    }

    renderStats() {
        document.getElementById('stat-bets').textContent = this.stats.systemBets || 0;
        document.getElementById('stat-system-wins').textContent = this.stats.systemWins || 0;
        document.getElementById('stat-system-losses').textContent = this.stats.systemLosses || 0;
    }

    renderHistory() {
        const container = document.getElementById('history-container');

        if (this.history.length === 0) {
            container.innerHTML = '<div class="history-empty">Esperando resultados...</div>';
            return;
        }

        const historyHTML = this.history
            .slice(0, 20)
            .map(r => {
                const color = this.getResultColor(r.multiplier);
                return `<span class="history-item" style="background: ${color}">${parseFloat(r.multiplier).toFixed(2)}x</span>`;
            })
            .join('');

        container.innerHTML = historyHTML;
    }

    updatePhase() {
        const phaseText = document.getElementById('phase-text');
        const statusDot = document.querySelector('.status-dot');

        const phaseMap = {
            'betting': { text: 'Apuestas', color: 'green' },
            'flying': { text: 'Volando', color: 'yellow' },
            'crashed': { text: 'Crashed', color: 'red' },
            'waiting': { text: 'Esperando', color: 'yellow' }
        };

        const phase = phaseMap[this.currentPhase] || { text: 'Desconocida', color: '' };

        phaseText.textContent = phase.text;
        statusDot.className = `status-dot ${phase.color}`;
    }

    updateCalibrationStatus() {
        const btn1Status = document.getElementById('btn1-status');
        const btn2Status = document.getElementById('btn2-status');

        if (this.calibrationData?.button1) {
            btn1Status.innerHTML = `✅ Calibrado (${this.calibrationData.button1.x.toFixed(1)}%, ${this.calibrationData.button1.y.toFixed(1)}%)`;
            btn1Status.style.color = '#10b981';
        } else {
            btn1Status.innerHTML = '❌ No calibrado';
            btn1Status.style.color = '#ef4444';
        }

        if (this.calibrationData?.button2) {
            btn2Status.innerHTML = `✅ Calibrado (${this.calibrationData.button2.x.toFixed(1)}%, ${this.calibrationData.button2.y.toFixed(1)}%)`;
            btn2Status.style.color = '#10b981';
        } else {
            btn2Status.innerHTML = '❌ No calibrado';
            btn2Status.style.color = '#ef4444';
        }
    }

    updateSniperButton() {
        const btn = document.getElementById('btn-toggle-sniper');
        const stateEl = document.getElementById('sniper-state');

        if (this.sniperActive) {
            btn.textContent = '🔴 Desactivar Sniper';
            btn.classList.add('active');
            stateEl.textContent = '🟢 Activo';
        } else {
            btn.textContent = '🟢 Activar Sniper';
            btn.classList.remove('active');
            stateEl.textContent = '🔴 Inactivo';
        }
    }

    renderBypassStats() {
        document.getElementById('bypass-total').textContent = this.bypassStats.count;
        if (this.bypassStats.lastTime) {
            document.getElementById('bypass-last-time').textContent = new Date(this.bypassStats.lastTime).toLocaleTimeString();
        }
    }

    // ============================================
    // HELPERS
    // ============================================

    getFiltersHTML(filters) {
        if (!filters) return '⏳ Analizando...';

        const passed = Object.values(filters).filter(v => v).length;
        const total = Object.keys(filters).length;

        if (passed === total) {
            return '<span style="color: #10b981">✅ Pasó todos los filtros</span>';
        } else if (passed > 0) {
            return `<span style="color: #f59e0b">⚠️ Pasó ${passed}/${total} filtros</span>`;
        } else {
            return '<span style="color: #ef4444">❌ No pasó filtros</span>';
        }
    }

    getResultColor(multiplier) {
        if (multiplier < 2) return '#3b82f6';      // Azul
        if (multiplier < 3) return '#a855f7';      // Morado
        if (multiplier < 10) return '#f59e0b';     // Naranja
        return '#ef4444';                          // Rojo
    }

    // ACTIONS
    // ============================================

    startCalibration() {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'start_calibration'
                }, (response) => {
                    if (chrome.runtime.lastError) {
                        this.showNotification('❌ Error: Asegúrate de estar en la página del juego', 'error');
                    }
                });
            }
        });
    }

    selectMultiplierElement() {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'select_multiplier_element'
                }, (response) => {
                    if (chrome.runtime.lastError) {
                        this.showNotification('❌ Error: Asegúrate de estar en la página del juego', 'error');
                    }
                });
            }
        });
    }

    resetMultiplierElement() {
        if (!confirm('¿Resetear la selección del multiplicador?')) return;

        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'reset_multiplier_element'
                });
            }
        });

        document.getElementById('multiplier-status').textContent = '❌ No seleccionado';
        document.getElementById('multiplier-status').style.color = '#ef4444';
        this.showNotification('✅ Selección reseteada', 'success');
    }

    selectBalanceElement() {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'select_balance_element'
                }, (response) => {
                    if (chrome.runtime.lastError) {
                        this.showNotification('❌ Error: Asegúrate de estar en la página del juego', 'error');
                    }
                });
            }
        });
    }

    resetBalanceElement() {
        if (!confirm('¿Resetear la selección del balance?')) return;

        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'reset_balance_element'
                });
            }
        });

        document.getElementById('balance-status').textContent = '❌ No seleccionado';
        document.getElementById('balance-status').style.color = '#ef4444';
        document.getElementById('balance-value').textContent = '--';
        document.getElementById('balance-change').textContent = '';
        this.showNotification('✅ Balance reseteado', 'success');
    }

    resetRoundCounter() {
        if (!confirm('¿Resetear el contador de rondas?')) return;

        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'reset_round_counter'
                }, (response) => {
                    if (response?.success) {
                        document.getElementById('round-number').textContent = '0';
                        this.showNotification('✅ Contador reseteado', 'success');
                    }
                });
            }
        });
    }

    updateBalance(balance, diff) {
        // Update main balance display
        document.getElementById('balance-value').textContent = `€${balance.toFixed(2)}`;

        // Update current state display
        const currentStateBalance = document.getElementById('current-balance-display');
        if (currentStateBalance) {
            currentStateBalance.textContent = `€${balance.toFixed(2)}`;
            currentStateBalance.style.color = '#10b981';
            currentStateBalance.style.fontWeight = 'bold';
        }

        document.getElementById('balance-status').textContent = '✅ Monitoreando';
        document.getElementById('balance-status').style.color = '#10b981';

        const changeEl = document.getElementById('balance-change');
        if (diff !== 0) {
            changeEl.textContent = `${diff > 0 ? '+' : ''}€${diff.toFixed(2)}`;
            changeEl.className = `balance-change ${diff > 0 ? 'positive' : 'negative'}`;

            // Auto-calcular win/loss
            if (diff > 0) {
                this.stats.wins++;
            } else if (diff < 0) {
                this.stats.losses++;
            }
            this.stats.totalProfit += diff;
            chrome.storage.local.set({ stats: this.stats });
            this.renderStats();
        } else {
            changeEl.textContent = '';
            changeEl.className = 'balance-change';
        }

        // Logic for System Stats
        if (this.pendingSystemBet) {
            if (diff > 0) {
                // Profit made after a bet -> System Win
                this.stats.systemWins = (this.stats.systemWins || 0) + 1;
                this.pendingSystemBet = false; // Bet resolved
                this.roundResult = 'win';
                this.saveStats();
                this.renderStats();
            }
            // Note: Loss is tricky to detect via balance update alone as it requires "absence of profit" 
            // when round ends. We handle "Loss" on Phase Change or Round End if pendingSystemBet is true.
        }
    }

    updateRoundCounter(roundNumber) {
        document.getElementById('round-number').textContent = roundNumber;
    }

    resetCalibration() {
        if (!confirm('¿Resetear la calibración de botones?')) return;

        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'reset_calibration'
                });
            }
        });

        this.calibrationData = null;
        this.updateCalibrationStatus();
        this.showNotification('✅ Calibración reseteada', 'success');
    }

    toggleSniper() {
        this.sniperActive = !this.sniperActive;

        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'toggle_sniper',
                    enabled: this.sniperActive
                });
            }
        });

        chrome.storage.local.set({ sniperActive: this.sniperActive });
        this.updateSniperButton();

        const msg = this.sniperActive ? '🟢 Sniper activado' : '🔴 Sniper desactivado';
        this.showNotification(msg, this.sniperActive ? 'success' : 'info');
    }

    testClick() {
        if (!this.calibrationData) {
            this.showNotification('❌ Debes calibrar los botones primero', 'error');
            return;
        }

        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'click_calibrated'
                }, (response) => {
                    if (response?.success) {
                        this.showNotification('✅ Clics ejecutados', 'success');
                    } else {
                        this.showNotification('❌ Error al ejecutar clics', 'error');
                    }
                });
            }
        });
    }

    resetAll() {
        if (!confirm('¿Reiniciar contador, historial y estadísticas? Esta acción no se puede deshacer.')) return;

        // Reset counter
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'reset_round_counter'
                });
            }
        });

        // Reset stats and history
        this.stats = {
            wins: 0,
            losses: 0,
            totalProfit: 0,
            systemBets: 0,
            systemWins: 0,
            systemLosses: 0
        };
        this.history = [];
        this.pendingSystemBet = false;
        this.bypassStats = { count: 0, lastTime: null }; // Reset bypass stats

        chrome.storage.local.set({
            stats: this.stats,
            gameHistory: this.history,
            roundCounter: 0,
            bypassStats: this.bypassStats
        });

        // Update UI
        document.getElementById('round-number').textContent = '0';
        this.render();
        this.showNotification('✅ Todo reiniciado correctamente', 'success');
    }

    exportHistory() {
        const data = {
            history: this.history,
            stats: this.stats,
            exportDate: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `aviator-history-${Date.now()}.json`;
        a.click();

        this.showNotification('✅ Historial exportado', 'success');
    }

    showNotification(message, type) {
        // Crear notificación temporal
        const notification = document.createElement('div');
        notification.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#6366f1'};
      color: white;
      padding: 12px 20px;
      border-radius: 8px;
      font-weight: 600;
      z-index: 10000;
      animation: slideIn 0.3s ease;
    `;
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    showHistoryView() {
        document.getElementById('history-view').classList.remove('hidden');
        this.renderFullHistory();
    }

    hideHistoryView() {
        document.getElementById('history-view').classList.add('hidden');
    }

    // ==========================================
    // MÉTODOS DE BASE DE DATOS
    // ==========================================

    showDatabaseView() {
        const dbView = document.getElementById('database-view');
        dbView.classList.remove('hidden');
        this.loadDatabaseData();

        // Scroll to the new section
        setTimeout(() => {
            dbView.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    }

    hideDatabaseView() {
        document.getElementById('database-view').classList.add('hidden');
    }

    loadDatabaseData() {
        const tbody = document.getElementById('database-table-body');
        tbody.innerHTML = '<tr><td colspan="3" class="history-empty">Cargando base de datos completa...</td></tr>';

        chrome.storage.local.get(['fullDatabase'], (result) => {
            const db = result.fullDatabase || [];
            document.getElementById('db-total-count').textContent = db.length;

            if (db.length === 0) {
                tbody.innerHTML = '<tr><td colspan="3" class="history-empty">No hay registros guardados.</td></tr>';
                return;
            }

            // Invertir para mostrar lo más reciente primero
            const descDb = [...db].reverse();

            // Renderizar (limitamos a últimos 500 para rendimiento en DOM)
            const maxView = 500;
            const itemsToShow = descDb.slice(0, maxView);

            tbody.innerHTML = itemsToShow.map(item => {
                const date = new Date(item.t);
                const fecha = date.toLocaleDateString();
                const hora = date.toLocaleTimeString();

                let colorClass = 'history-value-low';
                if (item.m >= 10) colorClass = 'history-value-huge';
                else if (item.m >= 2) colorClass = 'history-value-med';

                // Row background for system bets
                let rowStyle = '';
                if (item.bet === 'win') rowStyle = 'background: rgba(16, 185, 129, 0.2);'; // Greenish
                if (item.bet === 'loss') rowStyle = 'background: rgba(239, 68, 68, 0.2);'; // Reddish

                return `
                    <tr style="${rowStyle}">
                        <td>${fecha}</td>
                        <td>${hora}</td>
                        <td class="${colorClass}">${item.m.toFixed(2)}x</td>
                    </tr>
                `;
            }).join('');

            if (db.length > maxView) {
                tbody.innerHTML += `<tr><td colspan="3" style="text-align:center;color:#94a3b8;font-size:11px;">... Mostrando últimos 500 de ${db.length} registros ...</td></tr>`;
            }
        });
    }

    saveToDatabase(result) {
        chrome.storage.local.get(['fullDatabase'], (dbResult) => {
            let fullDb = dbResult.fullDatabase || [];

            // Determine bet status for this round
            let betStatus = null;
            if (this.activeBetRound) {
                betStatus = this.roundResult || 'loss'; // Default to loss if not explicitly won by now (crash)
            }

            fullDb.push({
                m: parseFloat(result.multiplier),
                t: result.timestamp || Date.now(),
                bet: betStatus
            });

            chrome.storage.local.set({ fullDatabase: fullDb });

            // Reset per-round bet tracking
            this.activeBetRound = false;
            this.roundResult = null;
        });
    }

    exportDatabaseTXT() {
        chrome.storage.local.get(['fullDatabase'], (result) => {
            const db = result.fullDatabase || [];

            if (db.length === 0) {
                this.showNotification('⚠️ La base de datos está vacía', 'error');
                return;
            }

            let txtContent = "==========================================\n";
            txtContent += "   AVIATOR TRACKER - BASE DE DATOS HISTÓRICA   \n";
            txtContent += "==========================================\n\n";
            txtContent += `Fecha Generación: ${new Date().toLocaleString()}\n`;
            txtContent += `Total Registros: ${db.length}\n\n`;
            txtContent += "------------------------------------------\n";
            txtContent += "ID    | FECHA      | HORA      | RESULTADO\n";
            txtContent += "------------------------------------------\n";

            // Recorrer normal (cronológico) o inverso. Preferible cronológico para BD.
            db.forEach((item, index) => {
                const date = new Date(item.t);
                const fecha = date.toLocaleDateString().padEnd(10);
                const hora = date.toLocaleTimeString().padEnd(9);
                const mult = item.m.toFixed(2) + "x";
                const id = (index + 1).toString().padEnd(5);

                txtContent += `${id} | ${fecha} | ${hora} | ${mult}\n`;
            });

            txtContent += "------------------------------------------\n";
            txtContent += "FIN DEL REPORTE\n";

            const blob = new Blob([txtContent], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Aviator_Database_${Date.now()}.txt`;
            a.click();

            this.showNotification('✅ Base de datos exportada a TXT', 'success');
        });
    }

    renderFullHistory() {
        const tbody = document.getElementById('history-table-body');

        if (this.history.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="history-empty">No hay datos en el historial</td></tr>';
            return;
        }

        tbody.innerHTML = this.history.map((item, index) => `
            <tr>
                <td>${index + 1}</td>
                <td style="color: ${this.getResultColor(item.multiplier)}">${parseFloat(item.multiplier).toFixed(2)}x</td>
                <td>${new Date(item.timestamp).toLocaleString()}</td>
                <td>${item.filters ? '✅' : '❌'}</td>
            </tr>
        `).join('');
    }

    showTooltip(id) {
        document.getElementById(id).classList.add('show');
    }

    hideTooltip(id) {
        document.getElementById(id).classList.remove('show');
    }

    // ============================================
    // CLICK DIAGNOSTICS
    // ============================================

    showClickReport() {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'show_click_report'
                }, (response) => {
                    if (response?.success) {
                        this.showNotification('📊 Reporte mostrado en consola', 'success');
                    } else {
                        this.showNotification('❌ Error al generar reporte', 'error');
                    }
                });
            }
        });
    }

    exportClickReport() {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'export_click_report'
                }, (response) => {
                    if (response?.success) {
                        this.showNotification('💾 Reporte exportado', 'success');
                    } else {
                        this.showNotification('❌ Error al exportar', 'error');
                    }
                });
            }
        });
    }

    clearClickHistory() {
        if (!confirm('¿Limpiar el historial de clicks? Esta acción no se puede deshacer.')) return;

        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'clear_click_history'
                }, (response) => {
                    if (response?.success) {
                        this.updateClickStats();
                        this.showNotification('🗑️ Historial limpiado', 'success');
                    }
                });
            }
        });
    }

    updateClickStats() {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'get_click_report'
                }, (response) => {
                    if (response?.success && response.report) {
                        const report = response.report;

                        document.getElementById('click-total').textContent = report.summary.totalClicks;
                        document.getElementById('click-reverted').textContent = report.summary.revertedClicks;
                        document.getElementById('click-success-rate').textContent = report.summary.successRate;

                        // Cambiar color según tasa de éxito
                        const rateEl = document.getElementById('click-success-rate');
                        const rate = parseFloat(report.summary.successRate);
                        if (rate >= 80) {
                            rateEl.style.color = '#10b981'; // Verde
                        } else if (rate >= 50) {
                            rateEl.style.color = '#f59e0b'; // Naranja
                        } else {
                            rateEl.style.color = '#ef4444'; // Rojo
                        }
                    }
                });
            }
        });
    }
}

// Monkey-patch updatePhase for this simple task to avoid huge replacings
// Methods added dynamically to avoid valid class syntax issues
SidePanelController.prototype.saveStats = function () {
    chrome.storage.local.set({ stats: this.stats });
};

SidePanelController.prototype.recordSystemBet = function () {
    this.stats.systemBets = (this.stats.systemBets || 0) + 1;
    this.pendingSystemBet = true;
    this.activeBetRound = true; // Mark this round as having a system bet
    this.roundResult = null;
    this.saveStats();
    this.renderStats();
};

// Monkey-patch updatePhase
SidePanelController.prototype._originalUpdatePhase = SidePanelController.prototype.updatePhase;
SidePanelController.prototype.updatePhase = function () {
    this._originalUpdatePhase.apply(this);

    // If phase changes to 'crashed' or 'waiting' and we still have a pending bet -> It's a loss
    if ((this.currentPhase === 'crashed' || this.currentPhase === 'waiting') && this.pendingSystemBet) {
        this.stats.systemLosses = (this.stats.systemLosses || 0) + 1;
        this.pendingSystemBet = false;
        this.roundResult = 'loss';
        this.saveStats();
        this.renderStats();
    }
};

// Additional listener for Trigger Executed (System Bet)
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'TRIGGER_EXECUTED' && window.sidePanelController) {
        window.sidePanelController.recordSystemBet();
    }
});

// ============================================
// UI HELPERS
// ============================================

window.toggleSection = function (id) {
    const content = document.getElementById(`content-${id}`);
    const chevron = document.getElementById(`chevron-${id}`);
    const section = document.getElementById(`section-${id}`);

    // Check current state
    const isHidden = content.classList.contains('hidden');

    if (isHidden) {
        // Expand
        content.classList.remove('hidden');
        section.classList.remove('collapsed');
        // Small timeout to allow transition to work after display block
        setTimeout(() => {
            content.style.maxHeight = '1000px';
            content.style.opacity = '1';
        }, 10);
    } else {
        // Collapse
        content.style.maxHeight = '0';
        content.style.opacity = '0';
        section.classList.add('collapsed');

        setTimeout(() => {
            content.classList.add('hidden');
        }, 300); // Match transition duration
    }
};

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    window.sidePanelController = new SidePanelController();
    // Load stats on initialization
    chrome.storage.local.get(['stats'], (result) => {
        if (window.sidePanelController) {
            window.sidePanelController.stats = result.stats || {
                wins: 0, losses: 0, totalProfit: 0,
                systemBets: 0, systemWins: 0, systemLosses: 0
            };
            window.sidePanelController.pendingSystemBet = false;
            window.sidePanelController.renderStats();
        }
    });

    // Initialize all sections as collapsed and attach listeners
    ['balance', 'sniper', 'clicks', 'bypass'].forEach(id => {
        const section = document.getElementById(`section-${id}`);
        const header = document.getElementById(`header-${id}`);

        if (section) {
            section.classList.add('collapsed');
        }

        if (header) {
            header.addEventListener('click', () => {
                window.toggleSection(id);
            });
        }
    });

    console.log('✅ SidePanel initialized');
});
