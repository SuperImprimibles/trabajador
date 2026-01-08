# Diagnóstico de Problemas - Aviator Tracker Extension

## 🔍 Análisis Realizado

Se ha realizado un análisis completo comparando:
1. Los selectores actuales de la extensión (`content.js`)
2. Los selectores reales de High Flyer (análisis DOM)
3. La estructura del juego High Flyer

---

## ❌ Problemas Identificados

> [!CAUTION]
> **PROBLEMA CRÍTICO ADICIONAL: DOM Dinámico**
> 
> Como juego de casino, High Flyer **regenera elementos del DOM constantemente** durante el ciclo del juego. Esto significa que:
> - Las referencias a elementos se vuelven **obsoletas** (stale) entre fases
> - Los botones e inputs pueden ser **destruidos y recreados** cada 10-30 segundos
> - La extensión debe **re-consultar el DOM** antes de cada operación
> - No se pueden guardar referencias a elementos por más de unos segundos
> 
> Ver [DYNAMIC_DOM.md](file:///d:/Trabajador/aviator-tracker-extension/high-flyer-analysis/DYNAMIC_DOM.md) para soluciones detalladas.

### 1. **SELECTORES INCORRECTOS PARA HIGH FLYER**

#### Problema Principal
La extensión está usando selectores que **NO EXISTEN** en High Flyer de Pragmatic Play.

#### Comparación de Selectores

| Elemento | Extensión Actual | High Flyer Real | Estado |
|----------|------------------|-----------------|--------|
| **Bet Input 1** | `.tW_uc:nth-of-type(1) input.tW_uf` | `input.Ar_Av[0]` | ❌ INCORRECTO |
| **Bet Input 2** | `.tW_uc:nth-of-type(2) input.tW_uf` | `input.Ar_Av[2]` | ❌ INCORRECTO |
| **Cashout Input 1** | `.AB_AC:nth-of-type(1) input[type="text"]` | `input.Ar_Av[1]` | ❌ INCORRECTO |
| **Cashout Input 2** | `.AB_AC:nth-of-type(2) input[type="text"]` | `input.Ar_Av[3]` | ❌ INCORRECTO |
| **Confirm Button 1** | `.AB_AC:nth-of-type(1) button` | `button.tu_tv.tu_tw[0]` | ❌ INCORRECTO |
| **Confirm Button 2** | `.AB_AC:nth-of-type(2) button` | `button.tu_tv.tu_tw[1]` | ❌ INCORRECTO |
| **History Container** | `.qv_qy` | `.yA_yB` o similar | ❌ INCORRECTO |

#### Selectores Correctos para High Flyer

```javascript
// SELECTORES CORRECTOS PARA HIGH FLYER
const HIGH_FLYER_SELECTORS = {
    // Inputs de apuesta (todos usan la misma clase)
    BET_INPUT_1: 'input.Ar_Av',  // índice [0]
    BET_INPUT_2: 'input.Ar_Av',  // índice [2]
    
    // Inputs de auto cashout (misma clase que bet inputs)
    CASHOUT_INPUT_1: 'input.Ar_Av',  // índice [1]
    CASHOUT_INPUT_2: 'input.Ar_Av',  // índice [3]
    
    // Botones de confirmación
    BET_BUTTON_1: 'button.tu_tv.tu_tw',  // índice [0]
    BET_BUTTON_2: 'button.tu_tv.tu_tw',  // índice [1]
    
    // Toggle de auto cashout
    AUTO_CASHOUT_TOGGLE_1: 'input.Ay_cj',  // índice [0]
    AUTO_CASHOUT_TOGGLE_2: 'input.Ay_cj',  // índice [1]
    
    // Botones de apuesta rápida
    QUICK_BET_BUTTONS: 'button.qp_qr',
    
    // Historial
    HISTORY_CONTAINER: '.yA_yB, [class*="history"]',
    HISTORY_ITEMS: '[class*="multiplier"], [class*="result"]'
};
```

---

### 2. **MÉTODO DE DESCUBRIMIENTO DINÁMICO INSUFICIENTE**

#### Problema
La función `discoverInputs()` (líneas 60-107) tiene una heurística que **NO FUNCIONA** para High Flyer:

```javascript
// Línea 77-78 - PROBLEMA
const looksLikeCashout = value.includes('.') && parseFloat(value) >= 1.0 && parseFloat(value) <= 100;
const looksLikeBet = parseFloat(value) > 0 && parseFloat(value) < 1000;
```

**Por qué falla:**
- En High Flyer, **TODOS** los inputs usan la misma clase `Ar_Av`
- Los valores por defecto pueden ser similares (ej: "0.10" para bet, "1.01" para cashout)
- La heurística basada en valores puede confundir los inputs

#### Solución Necesaria
Usar **índices fijos** en lugar de heurística:

```javascript
// CORRECTO para High Flyer
const allInputs = document.querySelectorAll('input.Ar_Av');
this.discoveredInputs = {
    betInput1: allInputs[0],      // Panel 1 - Bet
    cashoutInput1: allInputs[1],  // Panel 1 - Auto Cashout
    betInput2: allInputs[2],      // Panel 2 - Bet
    cashoutInput2: allInputs[3]   // Panel 2 - Auto Cashout
};
```

---

### 3. **MÉTODO DE CLIC POR COORDENADAS PROBLEMÁTICO**

#### Problema
Las coordenadas actuales (líneas 42-49) están **calibradas para Aviator**, no para High Flyer:

```javascript
// Líneas 42-49 - COORDENADAS INCORRECTAS
STACKED: {
    BET_1: { x: 24, y: 36 },
    BET_2: { x: 24, y: 72 }
},
SIDE_BY_SIDE: {
    BET_1: { x: 55.1, y: 72.8 },
    BET_2: { x: 89.9, y: 72.8 }
}
```

**Por qué es problemático:**
- High Flyer tiene un layout diferente
- Los botones están en posiciones distintas
- El juego se carga en un **iframe**, lo que puede afectar las coordenadas

#### Solución Necesaria
1. **Usar selectores CSS directos** en lugar de coordenadas
2. Si se requieren coordenadas, **calibrar específicamente para High Flyer**

---

### 4. **DETECCIÓN DE HISTORIAL FALLIDA**

#### Problema
El selector de historial (línea 21) no incluye las clases de High Flyer:

```javascript
// Línea 21 - INCOMPLETO
HISTORY_CONTAINER: '[data-testid="inline-recent-results"], .qv_qy, .h_history-list-wrapper, ...'
```

**Falta:**
- `.yA_yB` (clase real de High Flyer)
- Otros selectores específicos de Pragmatic Play

#### Impacto
- El `MutationObserver` no se conecta al historial
- No se detectan nuevos resultados
- El sistema Sniper **nunca se activa**

---

### 5. **FALTA DETECCIÓN DE JUEGO**

#### Problema
La extensión **NO DETECTA** qué juego está activo (Aviator vs High Flyer).

**Consecuencias:**
- Usa los mismos selectores para ambos juegos
- No adapta su comportamiento según el juego
- Falla silenciosamente en High Flyer

#### Solución Necesaria
Implementar detección de juego como se propone en `IMPLEMENTATION_GUIDE.md`:

```javascript
function detectGame() {
    const url = window.location.href;
    if (url.includes('pragmaticplaylive.net') || url.includes('pragmaticplay.com')) {
        return 'high-flyer';
    }
    if (url.includes('spribe') || url.includes('aviator')) {
        return 'aviator';
    }
    
    // Fallback por elementos
    if (document.querySelector('input.Ar_Av')) {
        return 'high-flyer';
    }
    
    return 'unknown';
}
```

---

## 📊 Resumen de Impacto

| Componente | Estado | Impacto |
|------------|--------|---------|
| **Detección de Inputs** | ❌ FALLA | Los inputs no se encuentran → No se pueden aplicar valores |
| **Detección de Botones** | ❌ FALLA | Los botones no se encuentran → No se pueden hacer clics |
| **Detección de Historial** | ❌ FALLA | El historial no se monitorea → Sniper nunca se activa |
| **Aplicación de Valores** | ⚠️ PARCIAL | Puede funcionar si se encuentran los inputs (pero no se encuentran) |
| **Sistema de Clic** | ⚠️ PROBLEMÁTICO | Coordenadas incorrectas para High Flyer |

---

## ✅ Soluciones Propuestas

### Solución 1: **Actualizar Selectores** (CRÍTICO)

```javascript
// Reemplazar líneas 8-26 en content.js
this.SELECTORS = {
    // Detectar juego primero
    GAME_TYPE: this.detectGame(),
    
    // High Flyer (Pragmatic Play)
    HIGH_FLYER: {
        BET_INPUTS: 'input.Ar_Av',
        BET_BUTTONS: 'button.tu_tv.tu_tw',
        AUTO_CASHOUT_TOGGLES: 'input.Ay_cj',
        QUICK_BET_BUTTONS: 'button.qp_qr',
        HISTORY_CONTAINER: '.yA_yB',
        MULTIPLIER: '.fD_fe'
    },
    
    // Aviator (Spribe) - mantener los actuales
    AVIATOR: {
        BET_INPUTS: '.tW_uc input.tW_uf',
        BET_BUTTONS: '.AB_AC button',
        // ... otros selectores de Aviator
    }
};
```

### Solución 2: **Implementar Detección de Juego** (CRÍTICO)

Agregar al inicio de la clase `SniperTrigger`:

```javascript
detectGame() {
    const url = window.location.href;
    
    if (url.includes('pragmaticplaylive.net') || url.includes('pragmaticplay.com')) {
        console.log('%c🎮 JUEGO DETECTADO: High Flyer (Pragmatic Play)', 'color: #10b981; font-weight: bold');
        return 'high-flyer';
    }
    
    if (url.includes('spribe') || url.includes('aviator')) {
        console.log('%c🎮 JUEGO DETECTADO: Aviator (Spribe)', 'color: #10b981; font-weight: bold');
        return 'aviator';
    }
    
    // Fallback: detectar por elementos DOM
    setTimeout(() => {
        if (document.querySelector('input.Ar_Av')) {
            console.log('%c🎮 JUEGO DETECTADO: High Flyer (por DOM)', 'color: #fbbf24; font-weight: bold');
            this.gameType = 'high-flyer';
        }
    }, 2000);
    
    return 'unknown';
}
```

### Solución 3: **Usar Índices en lugar de Heurística** (CRÍTICO)

Reemplazar `discoverInputs()` con:

```javascript
discoverInputs() {
    const gameType = this.SELECTORS.GAME_TYPE;
    
    if (gameType === 'high-flyer') {
        const allInputs = document.querySelectorAll('input.Ar_Av');
        
        this.discoveredInputs = {
            betInput1: allInputs[0],
            cashoutInput1: allInputs[1],
            betInput2: allInputs[2],
            cashoutInput2: allInputs[3]
        };
        
        console.log('%c[HIGH FLYER] Inputs descubiertos:', 'color: #10b981; font-weight: bold');
        console.log('  Bet 1:', this.discoveredInputs.betInput1 ? '✅' : '❌');
        console.log('  Cashout 1:', this.discoveredInputs.cashoutInput1 ? '✅' : '❌');
        console.log('  Bet 2:', this.discoveredInputs.betInput2 ? '✅' : '❌');
        console.log('  Cashout 2:', this.discoveredInputs.cashoutInput2 ? '✅' : '❌');
        
    } else {
        // Lógica para Aviator (mantener la actual)
        // ...
    }
    
    return this.discoveredInputs;
}
```

### Solución 4: **Usar Selectores CSS en lugar de Coordenadas** (RECOMENDADO)

Reemplazar `executeTriggers()` para usar selectores directos:

```javascript
executeTriggers() {
    if (!this.validateInputs()) {
        console.log('%c🚫 BLOQUEO: Montos de apuesta vacíos o en $0.', 'color: #ef4444');
        return;
    }
    
    // Obtener botones por selector CSS
    const buttons = document.querySelectorAll('button.tu_tv.tu_tw');
    const button1 = buttons[0];
    const button2 = buttons[1];
    
    if (!button1 || !button2) {
        this.showErrorMessage('No se encontraron los botones de confirmación');
        return;
    }
    
    // Verificar que los botones digan "CONFIRM BET"
    if (!button1.innerText.includes('CONFIRM BET') || !button2.innerText.includes('CONFIRM BET')) {
        console.warn('%c⚠️ Los botones no están en estado de confirmación', 'color: #fbbf24');
        return;
    }
    
    // Hacer clic directamente
    button1.click();
    button2.click();
    
    this.memory.consecutiveWins++;
    console.log(`%c🚀 APUESTA DUAL EJECUTADA (Racha: ${this.memory.consecutiveWins})`, 'background: #6366f1; color: #fff; padding: 3px');
}
```

---

## 🎯 Plan de Acción Recomendado

### Prioridad ALTA (Crítico para funcionalidad)

1. ✅ **Implementar detección de juego**
   - Agregar función `detectGame()`
   - Guardar tipo de juego en `this.gameType`

2. ✅ **Actualizar selectores para High Flyer**
   - Reemplazar selectores hardcodeados
   - Usar selectores específicos según el juego

3. ✅ **Corregir `discoverInputs()`**
   - Usar índices fijos para High Flyer
   - Mantener heurística solo para Aviator

4. ✅ **Actualizar selector de historial**
   - Agregar `.yA_yB` para High Flyer
   - Asegurar que el `MutationObserver` se conecte

### Prioridad MEDIA (Mejoras importantes)

5. ⚠️ **Reemplazar clics por coordenadas con selectores CSS**
   - Más confiable y mantenible
   - Funciona independientemente del layout

6. ⚠️ **Agregar validación de estado del botón**
   - Verificar que el botón diga "CONFIRM BET"
   - Evitar clics en momentos incorrectos

### Prioridad BAJA (Optimizaciones)

7. 📝 **Mejorar logs de debugging**
   - Indicar claramente qué juego está activo
   - Mostrar qué selectores se están usando

8. 📝 **Agregar tests de compatibilidad**
   - Verificar que funciona en ambos juegos
   - Documentar comportamientos específicos

---

## 🔧 Archivos a Modificar

1. **`content.js`** (CRÍTICO)
   - Agregar detección de juego
   - Actualizar selectores
   - Corregir `discoverInputs()`
   - Actualizar `executeTriggers()`

2. **`manifest.json`** (OPCIONAL)
   - Ya tiene `"matches": ["*://*/*"]` que incluye todos los dominios
   - Ya tiene `"all_frames": true` para iframes
   - ✅ No requiere cambios

---

## 📝 Notas Adicionales

### Por qué la extensión "parecía" funcionar antes

Si la extensión funcionaba con Aviator (Spribe), es porque:
- Los selectores están **calibrados para Aviator**
- Las coordenadas están **calibradas para Aviator**
- La estructura DOM de Aviator coincide con los selectores

### Por qué NO funciona con High Flyer

- **Diferentes clases CSS:** High Flyer usa `Ar_Av`, `tu_tv`, etc.
- **Diferente estructura:** Los inputs están organizados de forma distinta
- **Diferente proveedor:** Pragmatic Play vs Spribe tienen implementaciones completamente diferentes

---

## 🚀 Siguiente Paso

Implementar las soluciones propuestas en orden de prioridad, comenzando con:

1. Detección de juego
2. Actualización de selectores
3. Corrección de `discoverInputs()`

Una vez implementadas estas correcciones, la extensión debería funcionar correctamente con High Flyer.
