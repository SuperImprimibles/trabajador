# DOM Dinámico en Juegos de Casino - Análisis y Soluciones

## 🎰 Problema Identificado

**Observación del Usuario:** Los botones y elementos del juego pueden **regenerarse dinámicamente** durante el ciclo del juego.

**Por qué es crítico:**
- En juegos de casino, el DOM se actualiza constantemente
- Los elementos pueden ser **destruidos y recreados** entre fases del juego
- Las referencias a elementos pueden volverse **obsoletas** (stale references)
- Los selectores que funcionan en un momento pueden fallar segundos después

---

## 🔍 Comportamiento Típico en Juegos de Casino

### Ciclo de Vida del DOM en High Flyer

```
FASE BETTING (5-10s)
├─ DOM: Botones "CONFIRM BET" creados
├─ Inputs habilitados
└─ Usuario puede interactuar

    ↓ [TRANSICIÓN]
    
FASE BETS CLOSED (1-2s)
├─ DOM: Botones pueden cambiar estado
├─ Inputs pueden deshabilitarse
└─ Mensaje "BETS CLOSED" aparece

    ↓ [TRANSICIÓN]
    
FASE FLYING (variable)
├─ DOM: Botones cambian a "CASH OUT"
├─ Multiplicador se actualiza constantemente
└─ Elementos pueden re-renderizarse

    ↓ [TRANSICIÓN]
    
FASE CRASHED (2-3s)
├─ DOM: Mensaje "FLEW OFF!" aparece
├─ Resultados se muestran
└─ Elementos pueden regenerarse

    ↓ [TRANSICIÓN]
    
FASE WAITING (1-3s)
├─ DOM: Limpieza y preparación
├─ Elementos pueden ser destruidos
└─ Nuevos elementos se crean

    ↓ [CICLO SE REPITE]
```

### Problemas Comunes

1. **Stale References (Referencias Obsoletas)**
   ```javascript
   // ❌ PROBLEMA
   const button = document.querySelector('button.tu_tv');
   // ... esperar 10 segundos ...
   button.click(); // ¡ERROR! El botón ya no existe en el DOM
   ```

2. **Elementos Recreados con Nuevas Instancias**
   ```javascript
   // ❌ PROBLEMA
   const input1 = document.querySelector('input.Ar_Av');
   input1.value = "0.50";
   // ... el juego regenera el DOM ...
   // input1 sigue existiendo en memoria pero ya no está en el DOM
   // El nuevo input en el DOM es una instancia diferente
   ```

3. **Event Listeners Perdidos**
   ```javascript
   // ❌ PROBLEMA
   const button = document.querySelector('button.tu_tv');
   button.addEventListener('click', handler);
   // ... el DOM se regenera ...
   // El nuevo botón NO tiene el event listener
   ```

---

## ✅ Soluciones Robustas

### Solución 1: **Query Just-In-Time (Consultar Justo Antes de Usar)**

**Principio:** Nunca guardar referencias a elementos. Siempre consultar el DOM justo antes de usar.

```javascript
// ❌ MAL - Guardar referencia
class BadApproach {
    constructor() {
        this.button = document.querySelector('button.tu_tv'); // Guardado una vez
    }
    
    clickButton() {
        this.button.click(); // Puede fallar si el botón fue recreado
    }
}

// ✅ BIEN - Query just-in-time
class GoodApproach {
    clickButton() {
        const button = document.querySelector('button.tu_tv'); // Consultar cada vez
        if (button && document.contains(button)) {
            button.click();
        }
    }
}
```

### Solución 2: **Validación de Referencias**

**Principio:** Si guardas referencias, valida que sigan en el DOM antes de usar.

```javascript
class SafeElementReference {
    constructor(selector) {
        this.selector = selector;
        this.cachedElement = null;
        this.cacheTime = 0;
        this.CACHE_DURATION = 1000; // 1 segundo
    }
    
    getElement() {
        const now = Date.now();
        
        // Si el cache es reciente y el elemento sigue en el DOM, usarlo
        if (this.cachedElement && 
            document.contains(this.cachedElement) && 
            (now - this.cacheTime) < this.CACHE_DURATION) {
            return this.cachedElement;
        }
        
        // Caso contrario, re-consultar
        this.cachedElement = document.querySelector(this.selector);
        this.cacheTime = now;
        return this.cachedElement;
    }
    
    click() {
        const element = this.getElement();
        if (element) {
            element.click();
            return true;
        }
        return false;
    }
    
    setValue(value) {
        const element = this.getElement();
        if (element) {
            element.value = value;
            element.dispatchEvent(new Event('input', { bubbles: true }));
            return true;
        }
        return false;
    }
}

// Uso
const betInput = new SafeElementReference('input.Ar_Av');
betInput.setValue('0.50'); // Siempre obtiene el elemento actual
```

### Solución 3: **MutationObserver para Detectar Regeneración**

**Principio:** Monitorear cuando el DOM cambia y actualizar referencias automáticamente.

```javascript
class DynamicElementManager {
    constructor() {
        this.elements = new Map();
        this.setupObserver();
    }
    
    setupObserver() {
        this.observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                // Detectar si elementos fueron removidos
                mutation.removedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        this.handleElementRemoved(node);
                    }
                });
                
                // Detectar si elementos fueron agregados
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        this.handleElementAdded(node);
                    }
                });
            });
        });
        
        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }
    
    handleElementRemoved(node) {
        // Marcar elementos como obsoletos
        this.elements.forEach((data, key) => {
            if (node.contains(data.element)) {
                data.stale = true;
                console.log(`[DOM] Elemento removido: ${key}`);
            }
        });
    }
    
    handleElementAdded(node) {
        // Re-descubrir elementos si fueron recreados
        this.elements.forEach((data, key) => {
            if (data.stale) {
                const newElement = document.querySelector(data.selector);
                if (newElement) {
                    data.element = newElement;
                    data.stale = false;
                    console.log(`[DOM] Elemento recreado: ${key}`);
                }
            }
        });
    }
    
    register(key, selector) {
        this.elements.set(key, {
            selector: selector,
            element: document.querySelector(selector),
            stale: false
        });
    }
    
    get(key) {
        const data = this.elements.get(key);
        if (!data) return null;
        
        // Si está marcado como obsoleto, re-consultar
        if (data.stale || !document.contains(data.element)) {
            data.element = document.querySelector(data.selector);
            data.stale = false;
        }
        
        return data.element;
    }
}

// Uso
const manager = new DynamicElementManager();
manager.register('betInput1', 'input.Ar_Av');
manager.register('confirmButton1', 'button.tu_tv');

// Siempre obtiene el elemento actual, incluso si fue recreado
const input = manager.get('betInput1');
if (input) input.value = '0.50';
```

### Solución 4: **Retry Pattern (Patrón de Reintentos)**

**Principio:** Si una operación falla, reintentar con elementos frescos.

```javascript
class RobustInteraction {
    async clickWithRetry(selector, maxRetries = 3) {
        for (let i = 0; i < maxRetries; i++) {
            const element = document.querySelector(selector);
            
            if (element && document.contains(element)) {
                try {
                    element.click();
                    console.log(`[CLICK] Éxito en intento ${i + 1}`);
                    return true;
                } catch (error) {
                    console.warn(`[CLICK] Error en intento ${i + 1}:`, error);
                }
            }
            
            // Esperar un poco antes de reintentar
            await this.sleep(200);
        }
        
        console.error(`[CLICK] Falló después de ${maxRetries} intentos`);
        return false;
    }
    
    async setValueWithRetry(selector, value, maxRetries = 3) {
        for (let i = 0; i < maxRetries; i++) {
            const element = document.querySelector(selector);
            
            if (element && document.contains(element)) {
                try {
                    element.value = value;
                    element.dispatchEvent(new Event('input', { bubbles: true }));
                    element.dispatchEvent(new Event('change', { bubbles: true }));
                    
                    // Verificar que el valor se estableció
                    if (element.value === value.toString()) {
                        console.log(`[SET] Éxito en intento ${i + 1}`);
                        return true;
                    }
                } catch (error) {
                    console.warn(`[SET] Error en intento ${i + 1}:`, error);
                }
            }
            
            await this.sleep(200);
        }
        
        console.error(`[SET] Falló después de ${maxRetries} intentos`);
        return false;
    }
    
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Uso
const interaction = new RobustInteraction();
await interaction.setValueWithRetry('input.Ar_Av', '0.50');
await interaction.clickWithRetry('button.tu_tv');
```

---

## 🎯 Solución Recomendada para la Extensión

### Implementación Híbrida

Combinar las mejores prácticas:

```javascript
class RobustGameInteraction {
    constructor() {
        this.gameType = this.detectGame();
        this.selectors = this.getSelectors();
        this.elementCache = new Map();
        this.CACHE_TTL = 500; // 500ms de cache
    }
    
    detectGame() {
        const url = window.location.href;
        if (url.includes('pragmaticplaylive.net')) return 'high-flyer';
        if (url.includes('spribe')) return 'aviator';
        return 'unknown';
    }
    
    getSelectors() {
        if (this.gameType === 'high-flyer') {
            return {
                betInputs: 'input.Ar_Av',
                confirmButtons: 'button.tu_tv.tu_tw',
                autoCashoutToggles: 'input.Ay_cj'
            };
        }
        // ... otros juegos
    }
    
    /**
     * Obtiene un elemento con cache temporal
     * @param {string} selector - Selector CSS
     * @param {number} index - Índice si hay múltiples elementos
     */
    getElement(selector, index = 0) {
        const cacheKey = `${selector}[${index}]`;
        const cached = this.elementCache.get(cacheKey);
        
        // Verificar si el cache es válido
        if (cached && 
            cached.timestamp > Date.now() - this.CACHE_TTL &&
            document.contains(cached.element)) {
            return cached.element;
        }
        
        // Re-consultar
        const elements = document.querySelectorAll(selector);
        const element = elements[index];
        
        if (element) {
            this.elementCache.set(cacheKey, {
                element: element,
                timestamp: Date.now()
            });
        }
        
        return element || null;
    }
    
    /**
     * Obtiene todos los inputs de High Flyer
     */
    getInputs() {
        if (this.gameType === 'high-flyer') {
            return {
                betInput1: this.getElement(this.selectors.betInputs, 0),
                cashoutInput1: this.getElement(this.selectors.betInputs, 1),
                betInput2: this.getElement(this.selectors.betInputs, 2),
                cashoutInput2: this.getElement(this.selectors.betInputs, 3)
            };
        }
        // ... otros juegos
    }
    
    /**
     * Aplica un valor a un input con reintentos
     */
    async applyValue(selector, index, value, maxRetries = 3) {
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            const element = this.getElement(selector, index);
            
            if (!element) {
                console.warn(`[APPLY] Intento ${attempt}: Elemento no encontrado`);
                await this.sleep(300);
                continue;
            }
            
            try {
                // Establecer valor usando el descriptor nativo
                const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
                    window.HTMLInputElement.prototype,
                    'value'
                ).set;
                
                nativeInputValueSetter.call(element, value.toString());
                
                // Disparar eventos
                element.dispatchEvent(new Event('input', { bubbles: true }));
                element.dispatchEvent(new Event('change', { bubbles: true }));
                
                // Verificar
                if (element.value === value.toString()) {
                    console.log(`[APPLY] ✅ Valor aplicado: ${value}`);
                    return true;
                }
            } catch (error) {
                console.warn(`[APPLY] Intento ${attempt} falló:`, error);
            }
            
            await this.sleep(300);
        }
        
        console.error(`[APPLY] ❌ Falló después de ${maxRetries} intentos`);
        return false;
    }
    
    /**
     * Hace clic en un botón con reintentos
     */
    async clickButton(selector, index, maxRetries = 3) {
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            const element = this.getElement(selector, index);
            
            if (!element) {
                console.warn(`[CLICK] Intento ${attempt}: Botón no encontrado`);
                await this.sleep(300);
                continue;
            }
            
            // Verificar que el botón esté en el estado correcto
            if (!element.innerText.includes('CONFIRM BET')) {
                console.warn(`[CLICK] Botón no está en estado CONFIRM BET: "${element.innerText}"`);
                return false;
            }
            
            try {
                element.click();
                console.log(`[CLICK] ✅ Clic ejecutado`);
                return true;
            } catch (error) {
                console.warn(`[CLICK] Intento ${attempt} falló:`, error);
            }
            
            await this.sleep(300);
        }
        
        console.error(`[CLICK] ❌ Falló después de ${maxRetries} intentos`);
        return false;
    }
    
    /**
     * Aplica una estrategia completa con manejo robusto
     */
    async applyStrategy(data) {
        console.log('%c[ESTRATEGIA] 🎯 Aplicando valores...', 'color: #6366f1; font-weight: bold');
        
        const results = {
            betInput1: false,
            cashoutInput1: false,
            betInput2: false,
            cashoutInput2: false,
            confirmButton1: false,
            confirmButton2: false
        };
        
        if (this.gameType === 'high-flyer') {
            // Aplicar valores con reintentos
            if (data.dual) {
                results.betInput1 = await this.applyValue(this.selectors.betInputs, 0, data.bet1.amount);
                results.cashoutInput1 = await this.applyValue(this.selectors.betInputs, 1, data.bet1.target);
                results.betInput2 = await this.applyValue(this.selectors.betInputs, 2, data.bet2.amount);
                results.cashoutInput2 = await this.applyValue(this.selectors.betInputs, 3, data.bet2.target);
            } else {
                results.betInput1 = await this.applyValue(this.selectors.betInputs, 0, data.amount);
                results.cashoutInput1 = await this.applyValue(this.selectors.betInputs, 1, data.target);
            }
            
            // Esperar un poco para que React/Vue procese los cambios
            await this.sleep(500);
            
            // Confirmar apuestas
            results.confirmButton1 = await this.clickButton(this.selectors.confirmButtons, 0);
            if (data.dual) {
                results.confirmButton2 = await this.clickButton(this.selectors.confirmButtons, 1);
            }
        }
        
        // Resumen
        const successCount = Object.values(results).filter(v => v).length;
        const totalCount = Object.values(results).filter(v => v !== false).length;
        
        console.log(`%c[ESTRATEGIA] Resultado: ${successCount}/${totalCount} operaciones exitosas`, 
                    successCount === totalCount ? 'color: #10b981' : 'color: #fbbf24');
        
        return results;
    }
    
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    /**
     * Limpia el cache (útil cuando se detecta cambio de fase)
     */
    clearCache() {
        this.elementCache.clear();
        console.log('[CACHE] Limpiado');
    }
}

// Uso en la extensión
window.robustInteraction = new RobustGameInteraction();

// Escuchar mensajes del sidepanel
chrome.runtime.onMessage.addListener(async (message) => {
    if (message.action === 'apply_strategy') {
        const results = await window.robustInteraction.applyStrategy(message.data);
        return results;
    }
});
```

---

## 📋 Checklist de Implementación

### Para la Extensión Actual

- [ ] Reemplazar referencias guardadas con queries just-in-time
- [ ] Implementar sistema de cache con TTL corto (500ms)
- [ ] Agregar validación `document.contains()` antes de usar elementos
- [ ] Implementar reintentos en operaciones críticas
- [ ] Limpiar cache al detectar cambio de fase del juego
- [ ] Agregar logs detallados para debugging
- [ ] Manejar errores de elementos obsoletos gracefully

---

## 🎓 Conclusión

**Tu observación es correcta:** Los juegos de casino regeneran el DOM constantemente.

**Solución:** La extensión debe:
1. ✅ **Nunca guardar referencias** a elementos por más de 500ms
2. ✅ **Re-consultar el DOM** justo antes de cada operación
3. ✅ **Implementar reintentos** para operaciones críticas
4. ✅ **Validar** que los elementos sigan en el DOM antes de usarlos
5. ✅ **Limpiar cache** cuando cambia la fase del juego

Esto hará que la extensión sea **robusta** frente a la regeneración dinámica del DOM.
