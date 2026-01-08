# Guía de Implementación - Soporte para High Flyer

## Resumen Ejecutivo

Esta guía proporciona los pasos necesarios para adaptar la extensión Aviator Tracker para que funcione con el juego High Flyer de Pragmatic Play, manteniendo la compatibilidad con Aviator de Spribe.

---

## Cambios Necesarios

### 1. Actualizar manifest.json

**Archivo:** `manifest.json`

**Cambios:**
- Agregar dominios de Pragmatic Play a `content_scripts.matches`
- Asegurar que `all_frames: true` esté configurado para acceder al iframe

```json
{
  "content_scripts": [
    {
      "matches": [
        "*://*.spribe.co/*",
        "*://*.aviator.com/*",
        "*://*.pragmaticplaylive.net/*",
        "*://*.pragmaticplay.com/*"
      ],
      "js": ["content.js"],
      "css": ["styles.css"],
      "all_frames": true,
      "run_at": "document_end"
    }
  ],
  "permissions": [
    "storage",
    "activeTab"
  ]
}
```

---

### 2. Crear Sistema de Detección de Juego

**Nuevo archivo:** `src/game-detector.js`

```javascript
/**
 * Detecta qué juego está activo
 * @returns {Object} { game: 'aviator' | 'high-flyer' | 'unknown', confidence: number }
 */
export function detectGame() {
  const url = window.location.href;
  
  // Detección por URL (más confiable)
  if (url.includes('pragmaticplaylive.net') || url.includes('pragmaticplay.com')) {
    return { game: 'high-flyer', confidence: 1.0 };
  }
  
  if (url.includes('spribe') || url.includes('aviator')) {
    return { game: 'aviator', confidence: 1.0 };
  }
  
  // Detección por elementos DOM (fallback)
  if (document.querySelector('input.Ar_Av')) {
    return { game: 'high-flyer', confidence: 0.9 };
  }
  
  // Agregar selectores específicos de Aviator aquí
  if (document.querySelector('[selector-aviator-especifico]')) {
    return { game: 'aviator', confidence: 0.9 };
  }
  
  return { game: 'unknown', confidence: 0 };
}

/**
 * Espera hasta que el juego sea detectado
 * @param {number} timeout - Tiempo máximo de espera en ms
 * @returns {Promise<Object>}
 */
export async function waitForGameDetection(timeout = 10000) {
  const startTime = Date.now();
  
  while (Date.now() - startTime < timeout) {
    const detection = detectGame();
    if (detection.game !== 'unknown') {
      return detection;
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  throw new Error('No se pudo detectar el juego');
}
```

---

### 3. Crear Adaptador de Selectores

**Nuevo archivo:** `src/selector-adapter.js`

```javascript
import { detectGame } from './game-detector.js';

export class SelectorAdapter {
  constructor() {
    const detection = detectGame();
    this.game = detection.game;
    this.selectors = this.getSelectorsForGame();
  }
  
  getSelectorsForGame() {
    if (this.game === 'high-flyer') {
      return {
        betInputs: 'input.Ar_Av',
        confirmButtons: 'button.tu_tv.tu_tw',
        autoCashoutToggles: 'input.Ay_cj',
        quickBetButtons: 'button.qp_qr',
        multiplier: '.fD_fe',
        
        panel1: {
          betInputIndex: 0,
          autoCashoutInputIndex: 1,
          confirmButtonIndex: 0,
          autoCashoutToggleIndex: 0,
          quickBetButtonsRange: [0, 4]
        },
        panel2: {
          betInputIndex: 2,
          autoCashoutInputIndex: 3,
          confirmButtonIndex: 1,
          autoCashoutToggleIndex: 1,
          quickBetButtonsRange: [4, 8]
        }
      };
    } else if (this.game === 'aviator') {
      // TODO: Agregar selectores de Aviator
      return {
        betInputs: '[selector-aviator]',
        confirmButtons: '[selector-aviator]',
        // ... otros selectores
      };
    }
    
    throw new Error(`Juego no soportado: ${this.game}`);
  }
  
  /**
   * Obtiene el input de apuesta para un panel
   * @param {number} panel - 1 o 2
   * @returns {HTMLInputElement|null}
   */
  getBetInput(panel) {
    const inputs = document.querySelectorAll(this.selectors.betInputs);
    const index = this.selectors[`panel${panel}`].betInputIndex;
    return inputs[index] || null;
  }
  
  /**
   * Obtiene el botón de confirmación para un panel
   * @param {number} panel - 1 o 2
   * @returns {HTMLButtonElement|null}
   */
  getConfirmButton(panel) {
    const buttons = document.querySelectorAll(this.selectors.confirmButtons);
    const index = this.selectors[`panel${panel}`].confirmButtonIndex;
    return buttons[index] || null;
  }
  
  /**
   * Obtiene el input de auto cashout para un panel
   * @param {number} panel - 1 o 2
   * @returns {HTMLInputElement|null}
   */
  getAutoCashoutInput(panel) {
    const inputs = document.querySelectorAll(this.selectors.betInputs);
    const index = this.selectors[`panel${panel}`].autoCashoutInputIndex;
    return inputs[index] || null;
  }
  
  /**
   * Obtiene el toggle de auto cashout para un panel
   * @param {number} panel - 1 o 2
   * @returns {HTMLInputElement|null}
   */
  getAutoCashoutToggle(panel) {
    const toggles = document.querySelectorAll(this.selectors.autoCashoutToggles);
    const index = this.selectors[`panel${panel}`].autoCashoutToggleIndex;
    return toggles[index] || null;
  }
  
  /**
   * Obtiene todos los inputs de un panel
   * @param {number} panel - 1 o 2
   * @returns {Object}
   */
  getPanelInputs(panel) {
    return {
      betInput: this.getBetInput(panel),
      autoCashoutInput: this.getAutoCashoutInput(panel),
      autoCashoutToggle: this.getAutoCashoutToggle(panel),
      confirmButton: this.getConfirmButton(panel)
    };
  }
}
```

---

### 4. Actualizar Content Script Principal

**Archivo:** `content.js`

```javascript
import { waitForGameDetection } from './src/game-detector.js';
import { SelectorAdapter } from './src/selector-adapter.js';

let adapter = null;

// Inicializar cuando el DOM esté listo
async function initialize() {
  try {
    // Detectar juego
    const detection = await waitForGameDetection();
    console.log(`Juego detectado: ${detection.game} (confianza: ${detection.confidence})`);
    
    // Crear adaptador
    adapter = new SelectorAdapter();
    
    // Inicializar extensión
    initializeExtension();
    
  } catch (error) {
    console.error('Error al inicializar extensión:', error);
    showErrorNotification('No se pudo detectar el juego');
  }
}

function initializeExtension() {
  // Cargar configuración guardada
  loadSettings();
  
  // Iniciar listeners
  setupGameStateListeners();
  
  // Mostrar UI de la extensión
  injectExtensionUI();
}

// Ejecutar cuando el documento esté listo
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  initialize();
}
```

---

### 5. Crear Módulo de Aplicación de Apuestas

**Nuevo archivo:** `src/bet-applier.js`

```javascript
export class BetApplier {
  constructor(adapter) {
    this.adapter = adapter;
  }
  
  /**
   * Aplica valores a un panel de apuesta
   * @param {number} panel - 1 o 2
   * @param {number} betAmount - Monto de la apuesta
   * @param {number|null} autoCashout - Multiplicador de auto cashout (opcional)
   * @returns {boolean} - true si se aplicó correctamente
   */
  async applyBet(panel, betAmount, autoCashout = null) {
    try {
      const inputs = this.adapter.getPanelInputs(panel);
      
      if (!inputs.betInput) {
        console.error(`No se encontró el input de apuesta para el panel ${panel}`);
        return false;
      }
      
      // Aplicar monto de apuesta
      this.setInputValue(inputs.betInput, betAmount);
      
      // Aplicar auto cashout si está especificado
      if (autoCashout && inputs.autoCashoutInput) {
        // Activar toggle si existe
        if (inputs.autoCashoutToggle && !inputs.autoCashoutToggle.checked) {
          inputs.autoCashoutToggle.click();
          await this.sleep(100);
        }
        
        this.setInputValue(inputs.autoCashoutInput, autoCashout);
      }
      
      return true;
      
    } catch (error) {
      console.error(`Error al aplicar apuesta en panel ${panel}:`, error);
      return false;
    }
  }
  
  /**
   * Confirma la apuesta en un panel
   * @param {number} panel - 1 o 2
   * @returns {boolean}
   */
  confirmBet(panel) {
    const button = this.adapter.getConfirmButton(panel);
    
    if (!button) {
      console.error(`No se encontró el botón de confirmación para el panel ${panel}`);
      return false;
    }
    
    if (!button.innerText.includes('CONFIRM BET')) {
      console.warn(`El botón no está en estado de confirmación: ${button.innerText}`);
      return false;
    }
    
    button.click();
    return true;
  }
  
  /**
   * Establece el valor de un input y dispara eventos necesarios
   * @param {HTMLInputElement} input
   * @param {string|number} value
   */
  setInputValue(input, value) {
    // Limpiar valor actual
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    
    // Establecer nuevo valor
    input.value = value.toString();
    
    // Disparar eventos para que React/Vue detecte el cambio
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(new Event('blur', { bubbles: true }));
  }
  
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

---

### 6. Crear Detector de Estado del Juego

**Nuevo archivo:** `src/game-state-detector.js`

```javascript
export class GameStateDetector {
  constructor(adapter) {
    this.adapter = adapter;
    this.currentState = 'unknown';
    this.listeners = [];
  }
  
  /**
   * Detecta el estado actual del juego
   * @returns {string} 'betting' | 'flying' | 'crashed' | 'waiting' | 'unknown'
   */
  detectState() {
    const button = this.adapter.getConfirmButton(1);
    
    if (!button) {
      return 'unknown';
    }
    
    const buttonText = button.innerText;
    
    // Fase de apuestas
    if (buttonText.includes('CONFIRM BET')) {
      return 'betting';
    }
    
    // Fase de vuelo
    if (buttonText.includes('CASH OUT')) {
      return 'flying';
    }
    
    // Buscar mensajes de estado
    const bodyText = document.body.innerText;
    
    if (bodyText.includes('FLEW OFF')) {
      return 'crashed';
    }
    
    if (bodyText.includes('BETS CLOSED')) {
      return 'closing';
    }
    
    return 'waiting';
  }
  
  /**
   * Inicia el monitoreo del estado del juego
   */
  startMonitoring() {
    setInterval(() => {
      const newState = this.detectState();
      
      if (newState !== this.currentState) {
        const oldState = this.currentState;
        this.currentState = newState;
        this.notifyListeners(oldState, newState);
      }
    }, 200);
  }
  
  /**
   * Registra un listener para cambios de estado
   * @param {Function} callback - (oldState, newState) => void
   */
  onStateChange(callback) {
    this.listeners.push(callback);
  }
  
  notifyListeners(oldState, newState) {
    this.listeners.forEach(callback => {
      try {
        callback(oldState, newState);
      } catch (error) {
        console.error('Error en listener de estado:', error);
      }
    });
  }
}
```

---

## Plan de Pruebas

### Checklist de Pruebas

#### Detección de Juego
- [ ] La extensión detecta correctamente High Flyer
- [ ] La extensión detecta correctamente Aviator
- [ ] La detección funciona en el iframe
- [ ] La detección funciona en la página principal

#### Selectores
- [ ] Se encuentran correctamente los inputs de apuesta (Panel 1 y 2)
- [ ] Se encuentran correctamente los botones de confirmación
- [ ] Se encuentran correctamente los inputs de auto cashout
- [ ] Se encuentran correctamente los toggles de auto cashout

#### Aplicación de Valores
- [ ] Los valores se aplican correctamente a los inputs de apuesta
- [ ] Los valores se aplican correctamente a los inputs de auto cashout
- [ ] Los eventos se disparan correctamente (React detecta los cambios)
- [ ] Los valores persisten después de aplicarlos

#### Confirmación de Apuestas
- [ ] El botón de confirmación se clickea correctamente
- [ ] La apuesta se registra en el juego
- [ ] Funciona en ambos paneles independientemente

#### Estados del Juego
- [ ] Se detecta correctamente la fase de apuestas
- [ ] Se detecta correctamente la fase de vuelo
- [ ] Se detecta correctamente la fase de crash
- [ ] Los listeners de cambio de estado funcionan

---

## Debugging

### Consola de Desarrollo

Agregar logs para debugging:

```javascript
// En content.js
window.AVIATOR_TRACKER_DEBUG = true;

function debugLog(...args) {
  if (window.AVIATOR_TRACKER_DEBUG) {
    console.log('[Aviator Tracker]', ...args);
  }
}

// Usar en el código
debugLog('Juego detectado:', detection.game);
debugLog('Aplicando apuesta:', { panel, betAmount, autoCashout });
```

### Panel de Información

Crear un panel de debugging en la UI:

```javascript
function showDebugPanel() {
  const panel = document.createElement('div');
  panel.style.cssText = `
    position: fixed;
    top: 10px;
    right: 10px;
    background: rgba(0,0,0,0.8);
    color: white;
    padding: 10px;
    border-radius: 5px;
    font-family: monospace;
    font-size: 12px;
    z-index: 999999;
  `;
  
  setInterval(() => {
    const state = gameStateDetector.detectState();
    const inputs = adapter.getPanelInputs(1);
    
    panel.innerHTML = `
      <strong>Debug Info</strong><br>
      Juego: ${adapter.game}<br>
      Estado: ${state}<br>
      Input 1: ${inputs.betInput ? '✓' : '✗'}<br>
      Botón 1: ${inputs.confirmButton ? '✓' : '✗'}<br>
    `;
  }, 500);
  
  document.body.appendChild(panel);
}
```

---

## Próximos Pasos

1. **Implementar los cambios** siguiendo esta guía
2. **Probar en High Flyer** en modo demo
3. **Probar en Aviator** para asegurar compatibilidad
4. **Ajustar selectores** si es necesario
5. **Documentar comportamientos** específicos encontrados
6. **Optimizar rendimiento** si hay problemas

---

## Recursos Adicionales

- **README.md** - Información general del juego
- **SELECTORS.md** - Comparación detallada de selectores
- **GAME_MECHANICS.md** - Mecánicas y estados del juego
- **Screenshots** - Capturas de pantalla del análisis
