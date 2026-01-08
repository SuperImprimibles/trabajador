# Selectores CSS - High Flyer vs Aviator

## Comparación de Selectores

### Inputs de Apuesta

| Elemento | High Flyer | Aviator (Spribe) |
|----------|------------|------------------|
| Input Apuesta Panel 1 | `input.Ar_Av[0]` | `input.bet-input[0]` o similar |
| Input Apuesta Panel 2 | `input.Ar_Av[2]` | `input.bet-input[1]` o similar |
| Input Auto Cashout Panel 1 | `input.Ar_Av[1]` | Selector específico de Aviator |
| Input Auto Cashout Panel 2 | `input.Ar_Av[3]` | Selector específico de Aviator |

### Botones

| Elemento | High Flyer | Aviator (Spribe) |
|----------|------------|------------------|
| Botón Confirmar Panel 1 | `button.tu_tv.tu_tw[0]` | Selector específico de Aviator |
| Botón Confirmar Panel 2 | `button.tu_tv.tu_tw[1]` | Selector específico de Aviator |
| Botones Apuesta Rápida | `button.qp_qr` | Selector específico de Aviator |
| Toggle Auto Cashout | `input.Ay_cj` | Selector específico de Aviator |

---

## Selector Map para High Flyer

```javascript
const HIGH_FLYER_SELECTORS = {
  // Inputs
  betInputs: 'input.Ar_Av',
  autoCashoutToggles: 'input.Ay_cj',
  
  // Botones
  confirmButtons: 'button.tu_tv.tu_tw',
  quickBetButtons: 'button.qp_qr',
  
  // Visualización
  multiplier: '.fD_fe',
  statusMessage: '.mR_mV + div',
  
  // Historial
  historyBar: '.yA_yB',
  
  // Índices para paneles
  panel1: {
    betInput: 0,
    autoCashoutToggle: 0,
    autoCashoutInput: 1,
    confirmButton: 0,
    quickBetButtons: [0, 1, 2, 3]
  },
  panel2: {
    betInput: 2,
    autoCashoutToggle: 1,
    autoCashoutInput: 3,
    confirmButton: 1,
    quickBetButtons: [4, 5, 6, 7]
  }
};
```

---

## Función de Detección de Juego

```javascript
/**
 * Detecta qué juego está activo (Aviator o High Flyer)
 * @returns {string} 'aviator' | 'high-flyer' | 'unknown'
 */
function detectGame() {
  // Verificar por URL
  const url = window.location.href;
  if (url.includes('pragmaticplaylive.net') || url.includes('pragmaticplay.com')) {
    return 'high-flyer';
  }
  if (url.includes('spribe') || url.includes('aviator')) {
    return 'aviator';
  }
  
  // Verificar por elementos únicos
  if (document.querySelector('input.Ar_Av')) {
    return 'high-flyer';
  }
  
  // Verificar selectores de Aviator
  // (agregar selectores específicos de Aviator aquí)
  
  return 'unknown';
}
```

---

## Clase Adaptadora de Selectores

```javascript
class GameSelectorAdapter {
  constructor() {
    this.game = this.detectGame();
    this.selectors = this.getSelectorsForGame();
  }
  
  detectGame() {
    const url = window.location.href;
    if (url.includes('pragmaticplaylive.net') || url.includes('pragmaticplay.com')) {
      return 'high-flyer';
    }
    if (url.includes('spribe') || url.includes('aviator')) {
      return 'aviator';
    }
    
    // Fallback: detectar por elementos
    if (document.querySelector('input.Ar_Av')) {
      return 'high-flyer';
    }
    
    return 'aviator'; // Default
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
          autoCashoutToggleIndex: 0
        },
        panel2: {
          betInputIndex: 2,
          autoCashoutInputIndex: 3,
          confirmButtonIndex: 1,
          autoCashoutToggleIndex: 1
        }
      };
    } else {
      // Selectores de Aviator (agregar los correctos)
      return {
        betInputs: 'input.bet-input', // Placeholder
        confirmButtons: 'button.confirm-bet', // Placeholder
        // ... otros selectores de Aviator
      };
    }
  }
  
  getBetInput(panel) {
    const inputs = document.querySelectorAll(this.selectors.betInputs);
    const index = this.selectors[`panel${panel}`].betInputIndex;
    return inputs[index];
  }
  
  getConfirmButton(panel) {
    const buttons = document.querySelectorAll(this.selectors.confirmButtons);
    const index = this.selectors[`panel${panel}`].confirmButtonIndex;
    return buttons[index];
  }
  
  getAutoCashoutInput(panel) {
    const inputs = document.querySelectorAll(this.selectors.betInputs);
    const index = this.selectors[`panel${panel}`].autoCashoutInputIndex;
    return inputs[index];
  }
  
  getAutoCashoutToggle(panel) {
    const toggles = document.querySelectorAll(this.selectors.autoCashoutToggles);
    const index = this.selectors[`panel${panel}`].autoCashoutToggleIndex;
    return toggles[index];
  }
}

// Uso
const adapter = new GameSelectorAdapter();
console.log('Juego detectado:', adapter.game);

// Obtener elementos
const betInput1 = adapter.getBetInput(1);
const confirmButton1 = adapter.getConfirmButton(1);
```

---

## Estrategia de Migración

### Paso 1: Actualizar manifest.json
```json
{
  "content_scripts": [
    {
      "matches": [
        "*://*.spribe.co/*",
        "*://*.pragmaticplaylive.net/*",
        "*://*.pragmaticplay.com/*"
      ],
      "js": ["content.js"],
      "all_frames": true
    }
  ]
}
```

### Paso 2: Implementar Detección Automática
- Usar `GameSelectorAdapter` en el content script
- Detectar automáticamente el juego al cargar
- Aplicar los selectores correspondientes

### Paso 3: Probar en Ambos Juegos
- Verificar que la extensión funcione en Aviator
- Verificar que la extensión funcione en High Flyer
- Documentar cualquier comportamiento diferente

### Paso 4: Manejo de Errores
```javascript
function safeGetElement(selector, index = 0) {
  try {
    const elements = document.querySelectorAll(selector);
    if (elements.length > index) {
      return elements[index];
    }
    console.warn(`Elemento no encontrado: ${selector}[${index}]`);
    return null;
  } catch (error) {
    console.error(`Error al buscar elemento: ${selector}`, error);
    return null;
  }
}
```

---

## Testing Checklist

- [ ] Detección de juego funciona correctamente
- [ ] Inputs de apuesta se identifican correctamente en High Flyer
- [ ] Inputs de apuesta se identifican correctamente en Aviator
- [ ] Botones de confirmación funcionan en ambos juegos
- [ ] Auto cashout funciona en ambos juegos
- [ ] Botones de apuesta rápida funcionan
- [ ] La extensión no rompe ninguno de los dos juegos
- [ ] Mensajes de error claros cuando algo falla
