/**
 * Aviator Tracker v3.0 - High Flyer Only
 * WebSocket-based detection with button calibration
 */

// ============================================
// 1. WEBSOCKET INTERCEPTION
// ============================================

(function () {
    'use strict';

    const OriginalWebSocket = window.WebSocket;

    window.WebSocket = function (...args) {
        const ws = new OriginalWebSocket(...args);

        console.log('%c🔌 WebSocket CREATED', 'background: #10b981; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px', {
            url: args[0],
            protocols: args[1]
        });

        // Interceptar mensajes
        ws.addEventListener('message', function (event) {
            console.log('%c📨 RAW WebSocket DATA', 'background: #6366f1; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px', {
                data: event.data,
                length: event.data.length,
                type: typeof event.data
            });

            try {
                const data = JSON.parse(event.data);

                console.log('%c📊 PARSED JSON', 'background: #8b5cf6; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px', data);

                // Enviar TODOS los datos al background para análisis
                chrome.runtime.sendMessage({
                    type: 'WEBSOCKET_DATA',
                    data: data,
                    timestamp: Date.now()
                }).catch((error) => {
                    console.warn('⚠️ Error sending to background:', error);
                });

            } catch (e) {
                // No es JSON, mostrar datos raw
                console.log('%c📨 NON-JSON DATA', 'background: #94a3b8; color: white; padding: 2px 5px; border-radius: 3px', event.data.substring(0, 200));
            }
        });

        // Log cuando se conecta
        ws.addEventListener('open', () => {
            console.log('%c✅ WebSocket CONNECTED', 'background: #10b981; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px');
        });

        // Log cuando se cierra
        ws.addEventListener('close', (e) => {
            console.log('%c🔴 WebSocket CLOSED', 'background: #ef4444; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px', {
                code: e.code,
                reason: e.reason
            });
        });

        // Log errores
        ws.addEventListener('error', (e) => {
            console.error('%c❌ WebSocket ERROR', 'background: #ef4444; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px', e);
        });

        return ws;
    };

    console.log('%c✅ WebSocket INTERCEPTION INSTALLED', 'background: #10b981; color: white; font-weight: bold; padding: 5px 10px; border-radius: 3px; font-size: 14px');
})();

// ============================================
// 1.5. DOM MULTIPLIER DETECTOR (FALLBACK)
// ============================================

class MultiplierDetector {
    constructor() {
        this.multiplierElement = null;
        this.balanceElement = null;
        this.lastValue = null;
        this.lastBalance = null;
        this.observer = null;
        this.balanceObserver = null;
        this.isSelecting = false;
        this.isSelectingBalance = false;
        this.isInIframe = window.self !== window.top;
        this.roundCounter = 0;

        // Solo cargar en el contexto principal o en el iframe del juego
        if (this.isInIframe) {
            console.log('%c🎮 Extension cargada en IFRAME', 'background: #f59e0b; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px', window.location.href);
        } else {
            console.log('%c🎮 Extension cargada en PÁGINA PRINCIPAL', 'background: #10b981; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px');
        }

        this.loadMultiplierElement();
        this.loadBalanceElement();
        this.loadRoundCounter();
        this.setupMessageListener();
    }

    loadMultiplierElement() {
        chrome.storage.local.get(['multiplierElement'], (result) => {
            if (result.multiplierElement) {
                this.multiplierElement = result.multiplierElement;

                // Notificar al SidePanel que hay elemento cargado
                chrome.runtime.sendMessage({
                    type: 'MULTIPLIER_ELEMENT_LOADED',
                    data: this.multiplierElement
                }).catch(() => { });

                // Esperar a que el DOM esté listo
                if (document.readyState === 'loading') {
                    document.addEventListener('DOMContentLoaded', () => {
                        this.tryStartMonitoring();
                    });
                } else {
                    // DOM ya está listo, intentar después de un delay
                    setTimeout(() => this.tryStartMonitoring(), 2000);
                }
            }
        });
    }

    loadBalanceElement() {
        chrome.storage.local.get(['balanceElement'], (result) => {
            if (result.balanceElement) {
                this.balanceElement = result.balanceElement;
                setTimeout(() => this.startBalanceMonitoring(), 2000);
            }
        });
    }

    loadRoundCounter() {
        chrome.storage.local.get(['roundCounter'], (result) => {
            this.roundCounter = result.roundCounter || 0;
        });
    }

    tryStartMonitoring(retries = 5) {
        if (!this.multiplierElement) return;

        const element = document.querySelector(this.multiplierElement.selector);

        if (element) {
            this.startMonitoring();
            console.log('✅ Elemento de multiplicador cargado y monitoreando');
        } else if (retries > 0) {
            console.log(`⏳ Esperando elemento de multiplicador... (${retries} intentos restantes)`);
            setTimeout(() => this.tryStartMonitoring(retries - 1), 1000);
        } else {
            console.warn('⚠️ Elemento de multiplicador no encontrado después de varios intentos');
            console.log('💡 Usa "Seleccionar Multiplicador" en el SidePanel para configurarlo');
        }
    }

    startSelection() {
        if (this.isSelecting) return;

        this.isSelecting = true;
        this.showSelectionOverlay();
    }

    showSelectionOverlay() {
        const overlay = document.createElement('div');
        overlay.id = 'multiplier-selector-overlay';
        overlay.innerHTML = `
            <div class="selector-modal">
                <h2>🎯 Seleccionar Multiplicador</h2>
                <p class="instruction">
                    Haz clic en el número grande del multiplicador<br>
                    (el que cambia mientras el avión vuela)
                </p>
                <button id="cancel-selector">Cancelar</button>
            </div>
        `;

        const style = document.createElement('style');
        style.textContent = `
            #multiplier-selector-overlay {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.3);
                z-index: 2147483647;
                cursor: crosshair;
                font-family: system-ui, sans-serif;
            }
            
            .selector-modal {
                position: fixed;
                top: 20px;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(30, 41, 59, 0.95);
                backdrop-filter: blur(10px);
                padding: 20px 30px;
                border-radius: 12px;
                text-align: center;
                max-width: 400px;
                box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
                border: 2px solid #6366f1;
            }
            
            .selector-modal h2 {
                margin: 0 0 10px 0;
                color: white;
                font-size: 18px;
            }
            
            .instruction {
                font-size: 14px;
                color: #e2e8f0;
                margin: 0 0 15px 0;
                line-height: 1.5;
            }
            
            #cancel-selector {
                background: #ef4444;
                color: white;
                border: none;
                padding: 8px 16px;
                border-radius: 6px;
                cursor: pointer;
                font-weight: 600;
                font-size: 13px;
            }
            
            #cancel-selector:hover {
                background: #dc2626;
            }
        `;

        document.head.appendChild(style);
        document.body.appendChild(overlay);

        overlay.addEventListener('click', (e) => this.handleSelection(e));
        document.getElementById('cancel-selector').addEventListener('click', (e) => {
            e.stopPropagation();
            this.cancelSelection();
        });
    }

    handleSelection(event) {
        if (event.target.closest('.selector-modal')) return;

        event.preventDefault();
        event.stopPropagation();

        let element = document.elementFromPoint(event.clientX, event.clientY);

        // Si es el overlay, intentar con el elemento debajo
        if (element && element.id === 'multiplier-selector-overlay') {
            const overlay = document.getElementById('multiplier-selector-overlay');
            overlay.style.pointerEvents = 'none';
            element = document.elementFromPoint(event.clientX, event.clientY);
            overlay.style.pointerEvents = 'auto';
        }

        if (!element) {
            this.showMessage('❌ No se pudo detectar el elemento', 'error');
            return;
        }

        // Si es un iframe, mostrar mensaje especial
        if (element.tagName === 'IFRAME') {
            this.showMessage('⚠️ Detectado iframe. Abre el juego en una pestaña nueva y vuelve a intentar', 'error');
            console.warn('No se puede seleccionar dentro de un iframe desde la página principal');
            console.log('💡 Solución: Abre el juego directamente en una pestaña nueva');
            this.cancelSelection();
            return;
        }

        console.log('%c✅ Elemento seleccionado', 'background: #10b981; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px');
        console.log('Tag:', element.tagName);
        console.log('Texto:', element.textContent.substring(0, 50));
        console.log('Clases:', element.className);

        // Buscar el elemento que realmente contiene el multiplicador
        let targetElement = this.findMultiplierElement(element);

        if (!targetElement) {
            this.showMessage('⚠️ No se encontró texto con multiplicador. Intenta de nuevo.', 'error');
            return;
        }

        // Guardar selector del elemento
        const selector = this.getBetterSelector(targetElement);

        this.multiplierElement = {
            selector: selector,
            tagName: targetElement.tagName,
            className: targetElement.className,
            id: targetElement.id,
            textSample: targetElement.textContent.substring(0, 30),
            isInIframe: this.isInIframe,
            iframeUrl: this.isInIframe ? window.location.href : null
        };

        console.log('%c📍 Selector generado:', 'background: #6366f1; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px', selector);
        console.log('Muestra de texto:', this.multiplierElement.textSample);

        chrome.storage.local.set({ multiplierElement: this.multiplierElement });

        document.getElementById('multiplier-selector-overlay').remove();
        this.isSelecting = false;

        // Intentar iniciar monitoreo inmediatamente
        setTimeout(() => {
            this.startMonitoring();
            this.showMessage('✅ Elemento seleccionado. Monitoreando...', 'success');
        }, 500);
    }

    findMultiplierElement(element) {
        // Buscar en el elemento y sus padres cercanos
        let current = element;
        let attempts = 0;

        while (current && attempts < 5) {
            const text = current.textContent;

            // Verificar si contiene un patrón de multiplicador
            if (text && text.match(/\d+\.?\d*\s*x/i)) {
                // Verificar que no sea un texto muy largo (probablemente no es el multiplicador)
                if (text.length < 100) {
                    console.log('✅ Encontrado elemento con multiplicador:', text.substring(0, 30));
                    return current;
                }
            }

            current = current.parentElement;
            attempts++;
        }

        // Si no encontramos nada, devolver el elemento original
        return element;
    }

    getBetterSelector(element) {
        // Intentar usar ID si existe
        if (element.id) {
            return `#${element.id}`;
        }

        // Construir selector más específico
        const path = [];
        let current = element;

        while (current && current.nodeType === Node.ELEMENT_NODE && path.length < 8) {
            let selector = current.nodeName.toLowerCase();

            // Agregar clases si existen
            if (current.className && typeof current.className === 'string') {
                const classes = current.className.trim().split(/\s+/).filter(c => c && !c.match(/^[0-9]/));
                if (classes.length > 0) {
                    selector += '.' + classes.slice(0, 3).join('.');
                }
            }

            // Agregar índice si hay hermanos del mismo tipo
            const siblings = current.parentNode ? Array.from(current.parentNode.children) : [];
            const sameType = siblings.filter(s => s.nodeName === current.nodeName);
            if (sameType.length > 1) {
                const index = sameType.indexOf(current);
                selector += `:nth-of-type(${index + 1})`;
            }

            path.unshift(selector);
            current = current.parentNode;
        }

        return path.join(' > ');
    }

    cancelSelection() {
        document.getElementById('multiplier-selector-overlay').remove();
        this.isSelecting = false;
    }

    startMonitoring() {
        if (!this.multiplierElement) return;

        const element = document.querySelector(this.multiplierElement.selector);
        if (!element) return;

        console.log('%c👁️ Monitoreando multiplicador', 'background: #6366f1; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px', element);
        console.log('Texto inicial:', element.textContent.substring(0, 30));

        // Desconectar observer anterior si existe
        if (this.observer) {
            this.observer.disconnect();
        }

        // Limpiar intervalo anterior
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }

        // Guardar referencia al elemento
        this.currentElement = element;

        // ESTRATEGIA 1: Monitorear el elemento directamente
        this.observer = new MutationObserver(() => {
            this.checkMultiplier();
        });

        this.observer.observe(element, {
            childList: true,
            characterData: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'data-value']
        });

        // ESTRATEGIA 2: Monitorear el contenedor padre (para detectar reemplazos)
        const parent = element.parentElement;
        if (parent) {
            this.parentObserver = new MutationObserver((mutations) => {
                // Verificar si el elemento fue reemplazado
                const stillExists = document.contains(this.currentElement);

                if (!stillExists) {
                    console.log('%c🔄 Elemento reemplazado, reconectando...', 'background: #f59e0b; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px');

                    // Buscar el nuevo elemento con el mismo selector
                    setTimeout(() => {
                        const newElement = document.querySelector(this.multiplierElement.selector);
                        if (newElement) {
                            this.currentElement = newElement;
                            this.startMonitoring(); // Reconectar
                        }
                    }, 100);
                }
            });

            this.parentObserver.observe(parent, {
                childList: true,
                subtree: true
            });
        }

        // ESTRATEGIA 3: Verificación periódica (backup)
        this.checkInterval = setInterval(() => {
            // Verificar que el elemento siga existiendo
            if (!document.contains(this.currentElement)) {
                console.log('%c⚠️ Elemento perdido, buscando de nuevo...', 'background: #ef4444; color: white; padding: 2px 5px; border-radius: 3px');

                const newElement = document.querySelector(this.multiplierElement.selector);
                if (newElement) {
                    this.currentElement = newElement;
                    this.startMonitoring(); // Reconectar
                }
            } else {
                this.checkMultiplier();
            }
        }, 500);

        // Verificación inicial
        this.checkMultiplier();
    }

    checkMultiplier() {
        if (!this.multiplierElement) return;

        const element = document.querySelector(this.multiplierElement.selector);
        if (!element) return;

        const text = element.textContent.trim();

        // Si el texto está vacío o es muy corto, salir
        if (!text || text.length < 1) return;

        // Intentar múltiples formatos - MEJORADO CON MÁS PATRONES
        const patterns = [
            /(\d+[,]\d+)x/i,             // 2,45x (europeo con x pegada)
            /(\d+[.]\d+)x/i,             // 2.45x (americano con x pegada)
            /(\d+[,]\d+)\s*x/i,          // 2,45 x (europeo con espacio)
            /(\d+[.]\d+)\s*x/i,          // 2.45 x (americano con espacio)
            /x\s*(\d+[,]\d+)/i,          // x 2,45 (europeo)
            /x\s*(\d+[.]\d+)/i,          // x 2.45 (americano)
            /(\d+[,]\d+)/,               // 2,45 (solo número europeo)
            /(\d+[.]\d+)/,               // 2.45 (solo número americano)
            /(\d+)x/i,                   // 2x (entero con x)
            /(\d+)/                      // 2 (solo entero)
        ];

        let value = null;

        for (const pattern of patterns) {
            const match = text.match(pattern);
            if (match) {
                // Reemplazar coma con punto para parseFloat
                const numStr = match[1].replace(',', '.');
                value = parseFloat(numStr);

                // Validar rango razonable para multiplicadores
                if (!isNaN(value) && value >= 1.0 && value < 1000) {
                    break;
                } else {
                    value = null; // Resetear si no es válido
                }
            }
        }

        // Solo procesar si encontramos un valor válido Y es diferente al último
        if (value !== null && value !== this.lastValue) {
            this.lastValue = value;

            // Incrementar contador de rondas
            this.roundCounter++;
            chrome.storage.local.set({ roundCounter: this.roundCounter });

            console.log('%c📊 Multiplicador detectado:', 'background: #8b5cf6; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px', value.toFixed(2) + 'x', '| Texto original:', text.substring(0, 20));
            console.log(`🔢 Ronda #${this.roundCounter}`);

            // Enviar al background
            chrome.runtime.sendMessage({
                type: 'WEBSOCKET_DATA',
                data: {
                    multiplier: value,
                    roundNumber: this.roundCounter
                },
                timestamp: Date.now()
            }).catch(() => { });

            // Enviar directamente al trigger
            if (window.sniperTrigger) {
                window.sniperTrigger.handleNewResult(value);
            }

            // FORZAR ACTUALIZACIÓN DEL BALANCE después de cada ronda
            // Esto asegura que el balance se actualice incluso si el MutationObserver no lo detecta
            setTimeout(() => {
                this.checkBalance();
            }, 500); // Delay de 500ms para dar tiempo a que el balance se actualice en el DOM
        }
    }

    startBalanceMonitoring() {
        if (!this.balanceElement) return;

        const element = document.querySelector(this.balanceElement.selector);
        if (!element) {
            console.warn('⚠️ Elemento de balance no encontrado');
            return;
        }

        console.log('%c💰 Monitoreando balance', 'background: #10b981; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px', element);

        this.balanceObserver = new MutationObserver(() => {
            this.checkBalance();
        });

        this.balanceObserver.observe(element, {
            childList: true,
            characterData: true,
            subtree: true
        });

        // Verificación inicial
        this.checkBalance();
    }

    checkBalance() {
        if (!this.balanceElement) return;

        const element = document.querySelector(this.balanceElement.selector);
        if (!element) return;

        const text = element.textContent.trim();

        // Extraer número del balance - MEJORADO para formato europeo
        // Formatos soportados:
        // €6.952,48 (europeo con punto como separador de miles y coma decimal)
        // €6952.48 (americano con punto decimal)
        // $1,234.56 (americano con coma como separador de miles)

        // Primero, extraer solo la parte numérica (con puntos, comas y dígitos)
        const numericMatch = text.match(/[\d.,]+/);
        if (numericMatch) {
            let numStr = numericMatch[0];

            // Detectar formato: si tiene coma después del último punto, es formato europeo
            // Ejemplo: 6.952,48 (europeo) vs 1,234.56 (americano)
            const lastComma = numStr.lastIndexOf(',');
            const lastDot = numStr.lastIndexOf('.');

            let balance;

            if (lastComma > lastDot) {
                // Formato EUROPEO: punto = separador de miles, coma = decimal
                // 6.952,48 → 6952.48
                numStr = numStr.replace(/\./g, '').replace(',', '.');
            } else {
                // Formato AMERICANO: coma = separador de miles, punto = decimal
                // 1,234.56 → 1234.56
                numStr = numStr.replace(/,/g, '');
            }

            balance = parseFloat(numStr);

            if (!isNaN(balance)) {
                const diff = this.lastBalance !== null ? balance - this.lastBalance : 0;
                const hasChanged = balance !== this.lastBalance;

                // Log solo si cambió
                if (hasChanged) {
                    console.log('%c💰 Balance:', 'background: #10b981; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px', balance.toFixed(2), diff !== 0 ? `(${diff > 0 ? '+' : ''}${diff.toFixed(2)})` : '');
                }

                // SIEMPRE enviar actualización al background (incluso si no cambió)
                // Esto asegura que el sidepanel siempre tenga el balance actual
                chrome.runtime.sendMessage({
                    type: 'BALANCE_UPDATE',
                    balance: balance,
                    diff: diff,
                    timestamp: Date.now(),
                    changed: hasChanged
                }).catch(() => { });

                this.lastBalance = balance;
            }
        }
    }

    showMessage(msg, type) {
        const div = document.createElement('div');
        div.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            background: ${type === 'success' ? '#10b981' : '#ef4444'};
            color: white;
            padding: 15px 25px;
            border-radius: 8px;
            z-index: 9999999;
            font-family: sans-serif;
            font-weight: bold;
        `;
        div.textContent = msg;
        document.body.appendChild(div);
        setTimeout(() => div.remove(), 3000);
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.action === 'select_multiplier_element') {
                this.startSelection();
                sendResponse({ success: true });
            }

            if (message.action === 'reset_multiplier_element') {
                this.multiplierElement = null;
                if (this.observer) this.observer.disconnect();
                if (this.parentObserver) this.parentObserver.disconnect();
                if (this.checkInterval) clearInterval(this.checkInterval);
                chrome.storage.local.remove('multiplierElement');
                sendResponse({ success: true });
            }

            if (message.action === 'select_balance_element') {
                this.startBalanceSelection();
                sendResponse({ success: true });
            }

            if (message.action === 'reset_balance_element') {
                this.balanceElement = null;
                if (this.balanceObserver) this.balanceObserver.disconnect();
                chrome.storage.local.remove('balanceElement');
                sendResponse({ success: true });
            }

            if (message.action === 'reset_round_counter') {
                this.roundCounter = 0;
                chrome.storage.local.set({ roundCounter: 0 });
                sendResponse({ success: true, counter: 0 });
            }

            if (message.action === 'get_round_counter') {
                sendResponse({ success: true, counter: this.roundCounter });
            }
        });
    }

    startBalanceSelection() {
        if (this.isSelectingBalance) return;

        this.isSelectingBalance = true;
        this.showBalanceSelectionOverlay();
    }

    showBalanceSelectionOverlay() {
        const overlay = document.createElement('div');
        overlay.id = 'balance-selector-overlay';
        overlay.innerHTML = `
            <div class="selector-modal">
                <h2>💰 Seleccionar Balance</h2>
                <p class="instruction">
                    Haz clic en el texto que muestra tu dinero actual<br>
                    (ejemplo: €100.00, $50.25, etc.)
                </p>
                <button id="cancel-balance-selector">Cancelar</button>
            </div>
        `;

        const style = document.createElement('style');
        style.textContent = `
            #balance-selector-overlay {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.3);
                z-index: 9999999;
                cursor: crosshair;
                font-family: system-ui, sans-serif;
            }
            
            .selector-modal {
                position: fixed;
                top: 20px;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(30, 41, 59, 0.95);
                backdrop-filter: blur(10px);
                padding: 20px 30px;
                border-radius: 12px;
                text-align: center;
                max-width: 400px;
                box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
                border: 2px solid #10b981;
            }
            
            .selector-modal h2 {
                margin: 0 0 10px 0;
                color: white;
                font-size: 18px;
            }
            
            .instruction {
                font-size: 14px;
                color: #e2e8f0;
                margin: 0 0 15px 0;
                line-height: 1.5;
            }
            
            #cancel-balance-selector {
                background: #ef4444;
                color: white;
                border: none;
                padding: 8px 16px;
                border-radius: 6px;
                cursor: pointer;
                font-weight: 600;
                font-size: 13px;
            }
            
            #cancel-balance-selector:hover {
                background: #dc2626;
            }
        `;

        document.head.appendChild(style);
        document.body.appendChild(overlay);

        overlay.addEventListener('click', (e) => this.handleBalanceSelection(e));
        document.getElementById('cancel-balance-selector').addEventListener('click', (e) => {
            e.stopPropagation();
            this.cancelBalanceSelection();
        });
    }

    handleBalanceSelection(event) {
        if (event.target.closest('.selector-modal')) return;

        event.preventDefault();
        event.stopPropagation();

        let element = document.elementFromPoint(event.clientX, event.clientY);

        if (element && element.id === 'balance-selector-overlay') {
            const overlay = document.getElementById('balance-selector-overlay');
            overlay.style.pointerEvents = 'none';
            element = document.elementFromPoint(event.clientX, event.clientY);
            overlay.style.pointerEvents = 'auto';
        }

        if (!element) {
            this.showMessage('❌ No se pudo detectar el elemento', 'error');
            return;
        }

        console.log('%c✅ Balance seleccionado', 'background: #10b981; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px');
        console.log('Texto:', element.textContent.substring(0, 50));

        const selector = this.getBetterSelector(element);

        this.balanceElement = {
            selector: selector,
            tagName: element.tagName,
            className: element.className,
            id: element.id,
            textSample: element.textContent.substring(0, 30)
        };

        console.log('Selector generado:', selector);

        chrome.storage.local.set({ balanceElement: this.balanceElement });

        document.getElementById('balance-selector-overlay').remove();
        this.isSelectingBalance = false;

        setTimeout(() => {
            this.startBalanceMonitoring();
            this.showMessage('✅ Balance seleccionado. Monitoreando...', 'success');
        }, 500);
    }

    cancelBalanceSelection() {
        document.getElementById('balance-selector-overlay').remove();
        this.isSelectingBalance = false;
    }
}

// ============================================
// 2. BUTTON CALIBRATION SYSTEM
// ============================================

class ButtonCalibrator {
    constructor() {
        this.calibrationData = null;
        this.isCalibrating = false;
        this.currentStep = 0;

        this.loadCalibration();
        this.setupMessageListener();
    }

    loadCalibration() {
        chrome.storage.local.get(['buttonCalibration'], (result) => {
            if (result.buttonCalibration) {
                this.calibrationData = result.buttonCalibration;
                console.log('✅ Calibración cargada');
            }
        });
    }

    startCalibration() {
        if (this.isCalibrating) return;

        this.isCalibrating = true;
        this.currentStep = 0;

        // Encontrar contenedor del juego
        this.gameContainer = this.findGameContainer();

        // Mostrar overlay
        this.showCalibrationOverlay();
    }

    findGameContainer() {
        // Buscar iframe o canvas del juego
        const selectors = [
            'iframe[src*="pragmatic"]',
            'canvas',
            'body'
        ];

        for (const selector of selectors) {
            const container = document.querySelector(selector);
            if (container) {
                console.log(`✅ Contenedor: ${selector}`);
                return container;
            }
        }

        return document.body;
    }

    showCalibrationOverlay() {
        const overlay = document.createElement('div');
        overlay.id = 'calibration-overlay';
        overlay.innerHTML = `
      <div class="calibration-modal">
        <h2>🎯 Calibración de Botones</h2>
        <p class="step">Paso <span id="step-num">1</span> de 2</p>
        <p class="instruction" id="instruction">
          Haz clic en el PRIMER botón de apuesta
        </p>
        <button id="cancel-cal">Cancelar</button>
      </div>
    `;

        const style = document.createElement('style');
        style.textContent = `
      #calibration-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.9);
        z-index: 2147483647;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: crosshair;
        font-family: system-ui, sans-serif;
      }
      
      .calibration-modal {
        background: white;
        padding: 30px;
        border-radius: 12px;
        text-align: center;
        max-width: 400px;
        pointer-events: none;
      }
      
      .calibration-modal h2 {
        margin: 0 0 15px 0;
        color: #1f2937;
      }
      
      .step {
        font-size: 14px;
        color: #6b7280;
        margin: 0 0 10px 0;
      }
      
      .instruction {
        font-size: 18px;
        color: #374151;
        margin: 0 0 20px 0;
        font-weight: 600;
      }
      
      #cancel-cal {
        background: #ef4444;
        color: white;
        border: none;
        padding: 10px 20px;
        border-radius: 6px;
        cursor: pointer;
        pointer-events: all;
        font-weight: 600;
      }
    `;

        document.head.appendChild(style);
        document.body.appendChild(overlay);

        overlay.addEventListener('click', (e) => this.handleClick(e));
        document.getElementById('cancel-cal').addEventListener('click', () => {
            this.cancelCalibration();
        });
    }

    handleClick(event) {
        // Ignorar clicks en el modal
        if (event.target.closest('.calibration-modal')) return;

        event.preventDefault();
        event.stopPropagation();

        const rect = this.gameContainer.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        const xPercent = (x / rect.width) * 100;
        const yPercent = (y / rect.height) * 100;

        // Calcular Offset relativo a la ventana para reconstruir coordenadas globales
        // Esto permite que el clicker externo funcione aunque se mueva la ventana
        const winOffsetX = event.screenX - window.screenX;
        const winOffsetY = event.screenY - window.screenY;

        if (this.currentStep === 0) {
            // PRIMER BOTÓN
            this.calibrationData = {
                button1: {
                    x: xPercent,
                    y: yPercent,
                    winOffsetX: winOffsetX,
                    winOffsetY: winOffsetY
                },
                button2: null,
                containerSelector: this.getContainerSelector()
            };

            console.log(`✅ Botón 1 calibrado: ${xPercent.toFixed(2)}%, ${yPercent.toFixed(2)}%`);
            console.log(`📏 Offset pantalla: ${winOffsetX}, ${winOffsetY}`);

            // Actualizar UI para el segundo paso
            this.currentStep = 1;
            const stepNum = document.getElementById('step-num');
            const instruction = document.getElementById('instruction');

            if (stepNum) stepNum.textContent = '2';
            if (instruction) instruction.textContent = 'Haz clic en el SEGUNDO botón de apuesta';

        } else if (this.currentStep === 1) {
            // SEGUNDO BOTÓN
            this.calibrationData.button2 = {
                x: xPercent,
                y: yPercent,
                winOffsetX: winOffsetX,
                winOffsetY: winOffsetY
            };

            console.log(`✅ Botón 2 calibrado: ${xPercent.toFixed(2)}%, ${yPercent.toFixed(2)}%`);

            // Finalizar calibración
            this.finishCalibration();
        }
    }

    getContainerSelector() {
        if (this.gameContainer.tagName === 'IFRAME') return 'iframe[src*="pragmatic"]';
        if (this.gameContainer.tagName === 'CANVAS') return 'canvas';
        return 'body';
    }

    finishCalibration() {
        this.calibrationData.timestamp = Date.now();

        chrome.storage.local.set({
            buttonCalibration: this.calibrationData
        });

        document.getElementById('calibration-overlay').remove();
        this.isCalibrating = false;

        chrome.runtime.sendMessage({
            type: 'CALIBRATION_COMPLETE',
            data: this.calibrationData
        });

        this.showMessage('✅ Calibración completada', 'success');
    }

    cancelCalibration() {
        document.getElementById('calibration-overlay').remove();
        this.isCalibrating = false;
        this.currentStep = 0;
    }

    async clickCalibratedButtons() {
        if (!this.calibrationData?.button1 || !this.calibrationData?.button2) {
            this.showMessage('❌ Debes calibrar los botones primero', 'error');
            return false;
        }

        // DELAY INICIAL AJUSTADO
        // Reducimos un poco para ganar margen de tiempo
        const initialDelay = 200 + Math.random() * 300; // 0.2s - 0.5s
        console.log(`⏳ Esperando delay inicial: ${initialDelay.toFixed(0)}ms`);
        await this.sleep(initialDelay);

        const container = document.querySelector(this.calibrationData.containerSelector);
        if (!container) {
            this.showMessage('❌ Contenedor no encontrado', 'error');
            return false;
        }

        const rect = container.getBoundingClientRect();

        // Botón 1
        const x1 = rect.left + (rect.width * this.calibrationData.button1.x / 100);
        const y1 = rect.top + (rect.height * this.calibrationData.button1.y / 100);

        let element1 = document.elementFromPoint(x1, y1);

        // REFINAMIENTO DE SELECCIÓN: Buscar el elemento interactivo real
        if (element1) {
            const interactive = this.findInteractiveElement(element1);
            if (interactive) {
                console.log('🎯 Elemento interactivo encontrado (btn1):', interactive);
                element1 = interactive;
            }
        }

        if (element1) {
            // INTEGRACIÓN CON CLICK MONITOR
            let clickId1 = null;
            if (window.clickMonitor) {
                try {
                    clickId1 = await window.clickMonitor.trackClick(element1, 'automatic');
                    console.log('🔍 Click Monitor tracking:', clickId1);
                } catch (error) {
                    console.error('❌ Error tracking click:', error);
                }
            } else {
                console.warn('⚠️ Click Monitor no inicializado');
            }

            // 1. INTENTO: EXTERNAL CLICKER (PYTHON)
            let externalClicked = false;
            if (this.calibrationData.button1.winOffsetX !== undefined && window.externalClicker) {
                const globalX = window.screenX + this.calibrationData.button1.winOffsetX;
                const globalY = window.screenY + this.calibrationData.button1.winOffsetY;
                console.log(`🔌 Intentando click externo en global: ${globalX}, ${globalY}`);
                externalClicked = await window.externalClicker.click(globalX, globalY);
            }

            // 2. FALLBACK: STEALTH CLICKER (JS)
            if (!externalClicked) {
                if (window.stealthClicker) {
                    await window.stealthClicker.click(element1);
                } else {
                    await this.humanClick(element1);
                }
            }

            console.log('✅ Clic en botón 1', clickId1 ? `(tracking: ${clickId1})` : '(sin tracking)');
        }

        // DELAY DISTRIBUIDO ESTRATÉGICO (Total ~3.0s ventana)
        // Delay aumentado para asegurar que el server acepte la segunda apuesta
        // Rango: 1500ms - 2200ms
        const humanDelay = 1500 + Math.random() * 700;
        console.log(`⏳ Esperando ${humanDelay.toFixed(0)}ms para siguiente click...`);
        await this.sleep(humanDelay);

        // Botón 2
        const x2 = rect.left + (rect.width * this.calibrationData.button2.x / 100);
        const y2 = rect.top + (rect.height * this.calibrationData.button2.y / 100);

        let element2 = document.elementFromPoint(x2, y2);

        // REFINAMIENTO DE SELECCIÓN
        if (element2) {
            const interactive = this.findInteractiveElement(element2);
            if (interactive) {
                console.log('🎯 Elemento interactivo encontrado (btn2):', interactive);
                element2 = interactive;
            }
        }

        if (element2) {
            // INTEGRACIÓN CON CLICK MONITOR
            let clickId2 = null;
            if (window.clickMonitor) {
                try {
                    clickId2 = await window.clickMonitor.trackClick(element2, 'automatic');
                    console.log('🔍 Click Monitor tracking:', clickId2);
                } catch (error) {
                    console.error('❌ Error tracking click:', error);
                }
            } else {
                console.warn('⚠️ Click Monitor no inicializado');
            }

            // 1. INTENTO: EXTERNAL CLICKER (PYTHON)
            let externalClicked2 = false;
            if (this.calibrationData.button2.winOffsetX !== undefined && window.externalClicker) {
                const globalX = window.screenX + this.calibrationData.button2.winOffsetX;
                const globalY = window.screenY + this.calibrationData.button2.winOffsetY;
                console.log(`🔌 Intentando click externo en global: ${globalX}, ${globalY}`);
                externalClicked2 = await window.externalClicker.click(globalX, globalY);
            }

            // 2. FALLBACK: STEALTH CLICKER (JS)
            if (!externalClicked2) {
                if (window.stealthClicker) {
                    await window.stealthClicker.click(element2);
                } else {
                    await this.humanClick(element2);
                }
            }

            console.log('✅ Clic en botón 2', clickId2 ? `(tracking: ${clickId2})` : '(sin tracking)');
        }

        return true;
    }

    findInteractiveElement(startElement) {
        let current = startElement;
        let depth = 0;

        while (current && depth < 5) {
            // 1. Es un botón explícito?
            if (current.tagName === 'BUTTON') return current;

            // 2. Tiene rol de botón?
            if (current.getAttribute('role') === 'button') return current;

            // 3. Tiene clases de botón?
            if (current.className && typeof current.className === 'string' &&
                (current.className.includes('btn') || current.className.includes('button'))) {
                return current;
            }

            // 4. Tiene handlers de React/Vue? (Check rápido)
            const keys = Object.keys(current);
            if (keys.some(k => k.startsWith('__reactProps') || k.startsWith('__reactEventHandlers') || k === '__vue__')) {
                // Si tiene props de click, es un buen candidato
                if (current.__vue__?.$listeners?.click ||
                    keys.some(k => current[k]?.onClick || current[k]?.children?.props?.onClick)) {
                    return current;
                }
            }

            current = current.parentElement;
            depth++;
        }

        return null; // Si no encuentra nada mejor, retorna null (se usará el original)
    }

    async humanClick(element) {
        // Calcular posición aleatoria dentro del elemento (más realista)
        const rect = element.getBoundingClientRect();
        const x = rect.left + (rect.width * (0.3 + Math.random() * 0.4));
        const y = rect.top + (rect.height * (0.3 + Math.random() * 0.4));

        // Crear opciones de evento completas
        const createEventOptions = (buttons = 0) => ({
            view: window,
            bubbles: true,
            cancelable: true,
            composed: true,
            clientX: x,
            clientY: y,
            screenX: window.screenX + x,
            screenY: window.screenY + y,
            button: 0,
            buttons: buttons,
            detail: 1
        });

        // 1. Mouseover/mouseenter (mouse entra al área)
        element.dispatchEvent(new MouseEvent('mouseover', createEventOptions(0)));
        element.dispatchEvent(new MouseEvent('mouseenter', createEventOptions(0)));

        // 2. Mousemove (movimiento dentro del elemento)
        element.dispatchEvent(new MouseEvent('mousemove', createEventOptions(0)));

        // Delay humano antes de presionar (30-60ms)
        await this.sleep(30 + Math.random() * 30);

        // 3. Mousedown (presionar botón)
        element.dispatchEvent(new MouseEvent('mousedown', createEventOptions(1)));

        // Delay mientras está presionado (50-100ms)
        await this.sleep(50 + Math.random() * 50);

        // 4. Focus si es un elemento interactivo
        if (element.tagName === 'BUTTON' || element.tagName === 'INPUT' || element.hasAttribute('tabindex')) {
            try {
                element.focus();
            } catch (e) { }
        }

        // 5. Mouseup (soltar botón)
        element.dispatchEvent(new MouseEvent('mouseup', createEventOptions(0)));

        // 6. Click (evento de clic completo)
        element.dispatchEvent(new MouseEvent('click', createEventOptions(0)));

        // 7. Click nativo como fallback
        try {
            element.click();
        } catch (e) { }

        // 8. Mouseleave/mouseout (mouse sale del área)
        await this.sleep(10 + Math.random() * 20);
        element.dispatchEvent(new MouseEvent('mouseleave', createEventOptions(0)));
        element.dispatchEvent(new MouseEvent('mouseout', createEventOptions(0)));

        console.log('%c✅ Click humano ejecutado', 'background: #10b981; color: white; padding: 2px 5px; border-radius: 3px', element);
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    showMessage(msg, type) {
        const div = document.createElement('div');
        div.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: ${type === 'success' ? '#10b981' : '#ef4444'};
      color: white;
      padding: 15px 25px;
      border-radius: 8px;
      z-index: 9999999;
      font-family: sans-serif;
      font-weight: bold;
    `;
        div.textContent = msg;
        document.body.appendChild(div);
        setTimeout(() => div.remove(), 3000);
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.action === 'start_calibration') {
                this.startCalibration();
                sendResponse({ success: true });
            }

            if (message.action === 'click_calibrated') {
                this.clickCalibratedButtons().then(success => {
                    sendResponse({ success });
                });
                return true;
            }

            if (message.action === 'reset_calibration') {
                this.calibrationData = null;
                chrome.storage.local.remove('buttonCalibration');
                sendResponse({ success: true });
            }
        });
    }
}

// ============================================
// 2.4. STEALTH CLICKER (ANTI-DETECTION)
// ============================================

class StealthClicker {
    constructor() {
        console.log('%c🥷 Stealth Clicker initialized', 'background: #000; color: #0f0; font-weight: bold; padding: 2px 5px; border-radius: 3px');
    }

    async click(element) {
        if (!element) return false;

        console.log('🥷 Intento de click sigiloso en:', element);

        // ESTRATEGIA 1: Búsqueda de Framework Handlers (React/Vue/Angular)
        // Esta es la más efectiva porque salta las protecciones del navegador
        if (this.tryFrameworkClick(element)) {
            console.log('✅ Click ejecutado vía Framework Hooks');
            return true;
        }

        // ESTRATEGIA 2: Simulación de Eventos Nativos Completa
        // Si no hay framework detectable, intentamos simular la interacción física
        console.log('⚠️ Framework hooks no encontrados, usando simulación biométrica...');
        await this.simulateHumanInteraction(element);
        return true;
    }

    tryFrameworkClick(element) {
        // 1. REACT
        const reactKeys = Object.keys(element).filter(key => key.startsWith('__reactProps') || key.startsWith('__reactEventHandlers'));
        if (reactKeys.length > 0) {
            try {
                const props = element[reactKeys[0]];
                if (props && typeof props.onClick === 'function') {
                    console.log('⚛️ React onClick detectado y ejecutado');

                    // Crear un evento sintético básico para pasar al handler
                    const fakeEvent = {
                        preventDefault: () => { },
                        stopPropagation: () => { },
                        target: element,
                        currentTarget: element,
                        isTrusted: true, // Engaño parcial
                        bubbles: true
                    };

                    props.onClick(fakeEvent);
                    return true;
                }

                // A veces está anidado en children o props.children
                if (props && props.children && typeof props.children.props?.onClick === 'function') {
                    console.log('⚛️ React onClick (nested) detectado y ejecutado');
                    props.children.props.onClick({});
                    return true;
                }
            } catch (e) {
                console.error('Error ejecutando React hook:', e);
            }
        }

        // 2. VUE
        if (element.__vue__) {
            try {
                console.log('🟢 Vue component detectado');
                element.__vue__.$emit('click');
                return true;
            } catch (e) { }
        }

        // 3. ANGULAR
        if (window.ng) {
            try {
                // Lógica de click Angular puede requerir zone.js
                const probe = window.ng.probe(element);
                if (probe && probe.componentInstance) {
                    console.log('🅰️ Angular component detectado');
                    // Invocamos click si existe en el componente
                    if (typeof probe.componentInstance.click === 'function') {
                        probe.componentInstance.click();
                        return true;
                    }
                }
            } catch (e) { }
        }

        // 4. JQUERY (Nuevo)
        if (window.jQuery) {
            try {
                const $el = window.jQuery(element);
                if ($el.length > 0) {
                    console.log('💲 jQuery detectado');
                    $el.trigger('click');
                    // También intentar mousedown/mouseup por si acaso
                    $el.trigger('mousedown');
                    $el.trigger('mouseup');
                    return true;
                }
            } catch (e) { }
        }

        return false;
    }

    async simulateHumanInteraction(element) {
        // Secuencia completa de eventos biométricos MEJORADA
        // Usamos Pointer Events que son más modernos y difíciles de distinguir
        const events = [
            { type: 'pointerover', bubbles: true, cancelable: true },
            { type: 'mouseover', bubbles: true, cancelable: true },
            { type: 'mouseenter', bubbles: false, cancelable: false },
            { type: 'pointerdown', bubbles: true, cancelable: true, button: 0 },
            { type: 'mousedown', bubbles: true, cancelable: true, button: 0 },
            { type: 'focus', bubbles: false, cancelable: false }, // Importante para activar elemento
            { type: 'pointerup', bubbles: true, cancelable: true, button: 0 },
            { type: 'mouseup', bubbles: true, cancelable: true, button: 0 },
            { type: 'click', bubbles: true, cancelable: true, button: 0 }
        ];

        const box = element.getBoundingClientRect();
        // Punto aleatorio dentro del elemento (centro + jitter)
        const x = box.left + (box.width / 2) + (Math.random() * 6 - 3);
        const y = box.top + (box.height / 2) + (Math.random() * 6 - 3);

        const options = {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            screenX: x + window.screenX,
            screenY: y + window.screenY,
            button: 0,
            buttons: 1,
            pressure: 0.5,
            pointerId: 1,
            pointerType: 'mouse',
            isPrimary: true,
            width: 1,
            height: 1
        };

        console.log('🖱️ Iniciando secuencia biométrica (v2 PointerEvents) en:', { x, y });

        for (const evt of events) {
            // Personalizar opciones según el evento
            const evtOptions = { ...options, ...evt };

            let eventObj;
            if (evt.type.startsWith('pointer')) {
                eventObj = new PointerEvent(evt.type, evtOptions);
            } else if (evt.type.startsWith('mouse') || evt.type === 'click') {
                eventObj = new MouseEvent(evt.type, evtOptions);
            } else {
                eventObj = new Event(evt.type, evtOptions);
            }

            // Disparar
            element.dispatchEvent(eventObj);

            // Si es mousedown, hacer la pausa de click
            if (evt.type === 'mousedown') {
                await new Promise(r => setTimeout(r, 60 + Math.random() * 40));
            }
            // Pequeña pausa entre eventos para realismo
            await new Promise(r => setTimeout(r, 2 + Math.random() * 3));
        }

        // Disparar click nativo como backup final
        if (element.click) {
            try { element.click(); } catch (e) { }
        }
    }
}

// Inicializar globalmente
window.stealthClicker = new StealthClicker();

// ============================================
// 2.4b. EXTERNAL CLICKER (PYTHON SERVER)
// ============================================

class ExternalClicker {
    constructor() {
        this.serverUrl = 'http://localhost:5000';
        this.enabled = true; // Por defecto activo si detecta el servidor
    }

    async checkServer() {
        try {
            const res = await fetch(`${this.serverUrl}/status`);
            return res.ok;
        } catch (e) {
            return false;
        }
    }

    async click(x, y) {
        // x e y deben ser coordenadas ABSOLUTAS DE PANTALLA
        try {
            console.log(`🔌 Enviando click externo a (${x}, ${y})`);
            const res = await fetch(`${this.serverUrl}/click`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ x: Math.round(x), y: Math.round(y) })
            });
            const data = await res.json();
            if (data.success) {
                console.log('✅ Click externo exitoso');
                return true;
            } else {
                console.error('❌ Error en click externo:', data.error);
                return false;
            }
        } catch (e) {
            console.error('❌ Fallo de conexión con servidor de clicks:', e);
            return false;
        }
    }
}

window.externalClicker = new ExternalClicker();
// ============================================
// 2.5. CLICK MONITOR & DIAGNOSTICS
// ============================================

class ClickMonitor {
    constructor() {
        this.clickHistory = [];
        this.reversions = [];
        this.maxHistorySize = 50;
        this.monitoringEnabled = true;

        // Configuración de monitoreo
        this.config = {
            checkDelay: 500,        // ms después del click para verificar
            reCheckDelay: 2000,     // ms para segunda verificación
            captureScreenshots: false // Deshabilitado por defecto
        };

        this.setupMessageListener();
        console.log('%c🔍 Click Monitor initialized', 'background: #3b82f6; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px');
    }

    /**
     * Capturar el estado del DOM antes del click
     */
    capturePreClickState(element) {
        const state = {
            timestamp: Date.now(),
            element: {
                tag: element.tagName,
                classes: element.className,
                id: element.id,
                text: element.textContent?.substring(0, 50),
                disabled: element.disabled,
                visible: this.isElementVisible(element)
            },
            inputs: this.captureInputStates(),
            buttons: this.captureButtonStates(),
            dom: {
                bodyClasses: document.body.className,
                activeElement: document.activeElement?.tagName
            }
        };

        return state;
    }

    /**
     * Capturar estado de los inputs de apuesta
     */
    captureInputStates() {
        const inputs = document.querySelectorAll('input[type="text"], input[type="number"]');
        const states = [];

        inputs.forEach((input, index) => {
            states.push({
                index,
                value: input.value,
                disabled: input.disabled,
                readonly: input.readOnly,
                classes: input.className
            });
        });

        return states;
    }

    /**
     * Capturar estado de los botones
     */
    captureButtonStates() {
        const buttons = document.querySelectorAll('button');
        const states = [];

        buttons.forEach((button, index) => {
            // Solo capturar botones relevantes (primeros 10)
            if (index < 10) {
                states.push({
                    index,
                    text: button.textContent?.substring(0, 30),
                    disabled: button.disabled,
                    classes: button.className
                });
            }
        });

        return states;
    }

    /**
     * Verificar si un elemento es visible
     */
    isElementVisible(element) {
        if (!element) return false;
        const style = window.getComputedStyle(element);
        return style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            style.opacity !== '0';
    }

    /**
     * Registrar un click y comenzar monitoreo
     */
    async trackClick(element, clickType = 'automatic') {
        if (!this.monitoringEnabled) return null;

        const clickId = `click_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

        // Capturar estado PRE-click
        const preState = this.capturePreClickState(element);

        const clickRecord = {
            id: clickId,
            type: clickType,
            timestamp: Date.now(),
            element: {
                tag: element.tagName,
                text: element.textContent?.substring(0, 50),
                selector: this.generateSelector(element)
            },
            preState,
            postState: null,
            reCheckState: null,
            events: [],
            reverted: false,
            revertedReason: null
        };

        // Agregar al historial
        this.clickHistory.push(clickRecord);
        if (this.clickHistory.length > this.maxHistorySize) {
            this.clickHistory.shift();
        }

        console.log(`%c🔍 Tracking click: ${clickId}`, 'background: #3b82f6; color: white; padding: 2px 5px; border-radius: 3px');

        // Programar verificaciones
        setTimeout(() => this.checkPostClickState(clickId), this.config.checkDelay);
        setTimeout(() => this.recheckState(clickId), this.config.reCheckDelay);

        return clickId;
    }

    /**
     * Verificar estado POST-click
     */
    checkPostClickState(clickId) {
        const record = this.clickHistory.find(r => r.id === clickId);
        if (!record) return;

        // Capturar estado POST-click
        record.postState = {
            timestamp: Date.now(),
            inputs: this.captureInputStates(),
            buttons: this.captureButtonStates()
        };

        // Analizar cambios
        this.analyzeChanges(record);
    }

    /**
     * Re-verificar estado (para detectar reversiones tardías)
     */
    recheckState(clickId) {
        const record = this.clickHistory.find(r => r.id === clickId);
        if (!record) return;

        record.reCheckState = {
            timestamp: Date.now(),
            inputs: this.captureInputStates(),
            buttons: this.captureButtonStates()
        };

        // Detectar reversión tardía
        this.detectLateReversion(record);
    }

    /**
     * Analizar cambios entre pre y post estado
     */
    analyzeChanges(record) {
        const changes = {
            inputsChanged: false,
            buttonsChanged: false,
            inputChanges: [],
            buttonChanges: []
        };

        // Comparar inputs
        record.preState.inputs.forEach((preInput, index) => {
            const postInput = record.postState.inputs[index];
            if (postInput && preInput.value !== postInput.value) {
                changes.inputsChanged = true;
                changes.inputChanges.push({
                    index,
                    before: preInput.value,
                    after: postInput.value
                });
            }
        });

        // Comparar botones
        record.preState.buttons.forEach((preButton, index) => {
            const postButton = record.postState.buttons[index];
            if (postButton && preButton.disabled !== postButton.disabled) {
                changes.buttonsChanged = true;
                changes.buttonChanges.push({
                    index,
                    text: preButton.text,
                    disabledBefore: preButton.disabled,
                    disabledAfter: postButton.disabled
                });
            }
        });

        record.changes = changes;

        // Log de cambios
        if (changes.inputsChanged || changes.buttonsChanged) {
            console.log(`%c✅ Changes detected after click`, 'background: #10b981; color: white; padding: 2px 5px; border-radius: 3px', changes);
        } else {
            console.log(`%c⚠️ NO changes detected after click`, 'background: #f59e0b; color: white; padding: 2px 5px; border-radius: 3px');
            record.reverted = true;
            record.revertedReason = 'No changes detected in DOM after click';
        }
    }

    /**
     * Detectar reversión tardía
     */
    detectLateReversion(record) {
        if (!record.postState || !record.reCheckState) return;

        // Comparar estado POST con RE-CHECK
        let reverted = false;
        const reasons = [];

        record.postState.inputs.forEach((postInput, index) => {
            const recheckInput = record.reCheckState.inputs[index];
            const preInput = record.preState.inputs[index];

            if (recheckInput && preInput) {
                // Si el valor volvió al estado original
                if (postInput.value !== preInput.value && recheckInput.value === preInput.value) {
                    reverted = true;
                    reasons.push(`Input ${index} reverted: "${postInput.value}" → "${recheckInput.value}"`);
                }
            }
        });

        if (reverted) {
            record.reverted = true;
            record.revertedReason = reasons.join('; ');
            this.reversions.push(record);

            console.log(`%c🔴 REVERSION DETECTED`, 'background: #ef4444; color: white; font-weight: bold; padding: 3px 8px; border-radius: 3px');
            console.log('Reason:', record.revertedReason);

            // Notificar al usuario
            this.notifyReversion(record);
        }
    }

    /**
     * Generar selector CSS para un elemento
     */
    generateSelector(element) {
        if (element.id) return `#${element.id}`;

        let selector = element.tagName.toLowerCase();
        if (element.className) {
            const classes = element.className.split(' ').filter(c => c).slice(0, 2);
            if (classes.length > 0) {
                selector += '.' + classes.join('.');
            }
        }

        return selector;
    }

    /**
     * Notificar reversión al usuario
     */
    notifyReversion(record) {
        chrome.runtime.sendMessage({
            type: 'CLICK_REVERTED',
            data: {
                clickId: record.id,
                reason: record.revertedReason,
                timestamp: record.timestamp
            }
        }).catch(() => { });
    }

    /**
     * Generar reporte de diagnóstico
     */
    generateReport() {
        const totalClicks = this.clickHistory.length;
        const revertedClicks = this.clickHistory.filter(r => r.reverted).length;
        const successRate = totalClicks > 0 ? ((totalClicks - revertedClicks) / totalClicks * 100).toFixed(1) : 0;

        const report = {
            summary: {
                totalClicks,
                successfulClicks: totalClicks - revertedClicks,
                revertedClicks,
                successRate: `${successRate}%`,
                generatedAt: new Date().toISOString()
            },
            reversions: this.reversions.map(r => ({
                id: r.id,
                timestamp: new Date(r.timestamp).toLocaleString(),
                element: r.element.text,
                reason: r.revertedReason,
                changes: r.changes
            })),
            recentClicks: this.clickHistory.slice(-10).map(r => ({
                id: r.id,
                timestamp: new Date(r.timestamp).toLocaleString(),
                type: r.type,
                reverted: r.reverted,
                element: r.element.text
            })),
            detectionPatterns: this.analyzeDetectionPatterns()
        };

        return report;
    }

    /**
     * Analizar patrones de detección
     */
    analyzeDetectionPatterns() {
        const patterns = {
            noChangesDetected: 0,
            lateReversion: 0,
            inputReverted: 0,
            buttonStateChanged: 0
        };

        this.reversions.forEach(r => {
            if (r.revertedReason?.includes('No changes detected')) {
                patterns.noChangesDetected++;
            }
            if (r.revertedReason?.includes('reverted')) {
                patterns.lateReversion++;
            }
            if (r.revertedReason?.includes('Input')) {
                patterns.inputReverted++;
            }
        });

        return patterns;
    }

    /**
     * Exportar reporte como JSON
     */
    exportReport() {
        const report = this.generateReport();
        const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `click-diagnostic-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);

        console.log('%c📊 Report exported', 'background: #10b981; color: white; padding: 2px 5px; border-radius: 3px');
    }

    /**
     * Mostrar reporte en consola
     */
    showReport() {
        const report = this.generateReport();

        console.log('%c═══════════════════════════════════════', 'color: #3b82f6; font-weight: bold');
        console.log('%c🔍 CLICK DIAGNOSTIC REPORT', 'background: #3b82f6; color: white; font-weight: bold; padding: 5px 10px; border-radius: 3px; font-size: 14px');
        console.log('%c═══════════════════════════════════════', 'color: #3b82f6; font-weight: bold');
        console.log('');

        console.log('%c📊 SUMMARY', 'background: #8b5cf6; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px');
        console.table(report.summary);
        console.log('');

        if (report.reversions.length > 0) {
            console.log('%c🔴 REVERSIONS DETECTED', 'background: #ef4444; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px');
            console.table(report.reversions);
            console.log('');
        }

        console.log('%c🎯 DETECTION PATTERNS', 'background: #f59e0b; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px');
        console.table(report.detectionPatterns);
        console.log('');

        console.log('%c📝 RECENT CLICKS (Last 10)', 'background: #6366f1; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px');
        console.table(report.recentClicks);
        console.log('');

        console.log('%c═══════════════════════════════════════', 'color: #3b82f6; font-weight: bold');

        return report;
    }

    /**
     * Obtener estado actual del monitor (para debugging)
     */
    getStatus() {
        const status = {
            enabled: this.monitoringEnabled,
            totalClicks: this.clickHistory.length,
            reversions: this.reversions.length,
            maxHistory: this.maxHistorySize,
            config: this.config
        };

        console.log('%c🔍 CLICK MONITOR STATUS', 'background: #3b82f6; color: white; font-weight: bold; padding: 5px 10px; border-radius: 3px; font-size: 14px');
        console.table(status);

        return status;
    }

    /**
     * Limpiar historial
     */
    clearHistory() {
        this.clickHistory = [];
        this.reversions = [];
        console.log('%c🗑️ Click history cleared', 'background: #6b7280; color: white; padding: 2px 5px; border-radius: 3px');
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.action === 'get_click_report') {
                const report = this.generateReport();
                sendResponse({ success: true, report });
            }

            if (message.action === 'show_click_report') {
                this.showReport();
                sendResponse({ success: true });
            }

            if (message.action === 'export_click_report') {
                this.exportReport();
                sendResponse({ success: true });
            }

            if (message.action === 'clear_click_history') {
                this.clearHistory();
                sendResponse({ success: true });
            }

            if (message.action === 'toggle_click_monitoring') {
                this.monitoringEnabled = message.enabled;
                console.log(`🔍 Click monitoring ${this.monitoringEnabled ? 'ENABLED' : 'DISABLED'}`);
                sendResponse({ success: true, enabled: this.monitoringEnabled });
            }
        });
    }
}

// ============================================
// 3. SNIPER TRIGGER SYSTEM
// ============================================

class SniperTrigger {
    constructor() {
        this.memory = {
            lastResult: null,
            waitingConfirmation: false,
            isActive: false,
            isLocked: false
        };

        this.setupMessageListener();
        this.loadState();
    }

    loadState() {
        chrome.storage.local.get(['sniperActive'], (result) => {
            this.memory.isActive = result.sniperActive || false;
        });
    }

    handleNewResult(multiplier) {
        console.log(`📊 Resultado: ${multiplier}x`);

        if (!this.memory.isActive || this.memory.isLocked) return;

        // Patrón de 2 pasos
        if (!this.memory.waitingConfirmation) {
            if (multiplier < 1.12) {
                console.log('🟡 Patrón: Bajo detectado');
                this.memory.waitingConfirmation = true;
            }
        } else {
            if (multiplier > 1.25) {
                console.log('🟢 Confirmación exitosa - EJECUTANDO');
                this.executeTrigger();
                this.memory.waitingConfirmation = false;
            } else {
                console.log('🔴 Confirmación fallida');
                this.memory.waitingConfirmation = false;
            }
        }
    }

    async executeTrigger() {
        const success = await window.buttonCalibrator.clickCalibratedButtons();

        if (success) {
            chrome.runtime.sendMessage({
                type: 'TRIGGER_EXECUTED',
                timestamp: Date.now()
            });
        }
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            // Recibir nuevos resultados del background
            if (message.type === 'NEW_RESULT') {
                this.handleNewResult(message.multiplier);
                sendResponse({ success: true });
            }

            if (message.action === 'toggle_sniper') {
                this.memory.isActive = message.enabled;
                chrome.storage.local.set({ sniperActive: message.enabled });
                console.log(`🎯 Sniper ${this.memory.isActive ? 'ACTIVADO' : 'DESACTIVADO'}`);
                sendResponse({ success: true });
            }

            if (message.action === 'execute_trigger') {
                this.executeTrigger();
                sendResponse({ success: true });
            }
        });
    }
}


// ============================================
// 3.5. ANTI-DIALOG BYPASS
// ============================================

class AntiDialogBypass {
    constructor() {
        this.keywords = ['sigues', 'minutos', 'continuar', 'aceptar', 'play', 'stay', 'session', 'inactividad'];
        this.lastDismissedAt = 0;
        this.setupObserver();
        console.log('%c🛡️ Anti-Dialog Bypass initialized', 'background: #f43f5e; color: white; font-weight: bold; padding: 2px 5px; border-radius: 3px');
    }

    setupObserver() {
        this.observer = new MutationObserver((mutations) => {
            this.handleMutations(mutations);
        });

        if (document.body) {
            this.observer.observe(document.body, {
                childList: true,
                subtree: true
            });
        } else {
            // Wait for body if not ready
            window.addEventListener('DOMContentLoaded', () => {
                this.observer.observe(document.body, {
                    childList: true,
                    subtree: true
                });
            });
        }
    }

    handleMutations(mutations) {
        // Throttle: Max 1 click every 2 seconds to avoid spamming
        if (Date.now() - this.lastDismissedAt < 2000) return;

        for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
                if (node.nodeType === 1) { // Element node
                    this.checkElement(node);
                }
            }
        }
    }

    checkElement(element) {
        // Ignore known non-visual tags to save perf
        if (['SCRIPT', 'STYLE', 'LINK', 'META'].includes(element.tagName)) return;

        // Check text content - optimization: check substring presence first
        const text = element.textContent?.toLowerCase() || '';

        // Quick fail if text is too short
        if (text.length < 5) return;

        const hasKeyword = this.keywords.some(kw => text.includes(kw));

        if (hasKeyword && this.isLikelyDialog(element)) {
            console.log('🛡️ Potential dialog detected:', element);
            // Small delay to ensure button is interactive
            setTimeout(() => this.attemptDismiss(element), 500);
        }
    }

    isLikelyDialog(element) {
        // Heuristic: check if it contains a button
        return element.querySelector('button') !== null;
    }

    async attemptDismiss(container) {
        // Find "Continue" or "OK" buttons
        const buttons = Array.from(container.querySelectorAll('button'));

        const verifyButton = buttons.find(btn => {
            const btnText = btn.textContent.toLowerCase();
            return btnText.includes('continuar') ||
                btnText.includes('aceptar') ||
                btnText.includes('si') ||
                btnText.includes('yes') ||
                btnText.includes('ok');
        });

        if (verifyButton) {
            console.log('%c🛡️ Dismissing dialog via button:', 'color: #f43f5e', verifyButton.textContent);

            // Use the existing stealth clicker if available, or native click
            if (window.stealthClicker) {
                const success = await window.stealthClicker.click(verifyButton);
                if (success) {
                    this.lastDismissedAt = Date.now();
                    return;
                }
            }

            // Fallback
            verifyButton.click();
            this.lastDismissedAt = Date.now();

            // Notify SidePanel
            chrome.runtime.sendMessage({
                type: 'DIALOG_CLOSED',
                timestamp: Date.now()
            }).catch(() => { });
        }
    }
}

// ============================================
// 4. INITIALIZATION
// ============================================

console.log('🎯 Aviator Tracker v3.0 - High Flyer');

window.clickMonitor = new ClickMonitor();
window.buttonCalibrator = new ButtonCalibrator();
window.sniperTrigger = new SniperTrigger();
window.multiplierDetector = new MultiplierDetector();
window.antiDialogBypass = new AntiDialogBypass();

console.log('✅ Extension initialized with Click Monitor');
