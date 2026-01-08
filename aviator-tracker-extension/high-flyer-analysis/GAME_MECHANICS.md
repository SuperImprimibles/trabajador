# Mecánicas del Juego High Flyer

## Ciclo de Juego

### Diagrama de Estados

```
┌─────────────────┐
│  FASE ESPERA    │
│  (Waiting)      │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ FASE APUESTAS   │◄─────┐
│  (Betting)      │      │
│ "CONFIRM BET"   │      │
└────────┬────────┘      │
         │               │
         ▼               │
┌─────────────────┐      │
│ APUESTAS        │      │
│ CERRADAS        │      │
│ "BETS CLOSED"   │      │
└────────┬────────┘      │
         │               │
         ▼               │
┌─────────────────┐      │
│  FASE VUELO     │      │
│   (Flying)      │      │
│  "CASH OUT"     │      │
└────────┬────────┘      │
         │               │
         ▼               │
┌─────────────────┐      │
│  FASE CRASH     │      │
│  (Crashed)      │      │
│  "FLEW OFF!"    │      │
└────────┬────────┘      │
         │               │
         └───────────────┘
```

---

## Detalles de Cada Fase

### 1. Fase de Espera (Waiting)
**Duración:** Variable (1-3 segundos típicamente)

**Características:**
- Transición entre el crash anterior y la nueva ronda
- No hay acciones disponibles
- Preparación del sistema para la siguiente ronda

**Elementos visibles:**
- Historial de multiplicadores anteriores
- Balance del jugador
- Paneles de apuesta deshabilitados

---

### 2. Fase de Apuestas (Betting)
**Duración:** 5-10 segundos (cuenta regresiva visible)

**Características:**
- Mensaje: "NEXT GAME IN X s"
- Botones verdes con texto "CONFIRM BET"
- Todos los inputs están habilitados

**Acciones del jugador:**
1. Ingresar monto de apuesta en Panel 1 y/o Panel 2
2. Configurar auto cashout (opcional)
   - Activar toggle
   - Ingresar multiplicador objetivo
3. Usar botones de apuesta rápida (+1, +5, +25, +100)
4. Confirmar apuesta antes de que termine la cuenta regresiva

**Comportamiento de la extensión:**
```javascript
// Detectar fase de apuestas
function isBettingPhase() {
  const button = document.querySelector('button.tu_tv');
  return button?.innerText?.includes('CONFIRM BET');
}

// Aplicar apuestas automáticamente
function applyBetsInBettingPhase(panel1Amount, panel2Amount, autoCashout) {
  if (!isBettingPhase()) {
    console.log('No está en fase de apuestas');
    return false;
  }
  
  // Aplicar valores
  // ... código de aplicación
  
  // Confirmar apuestas
  setTimeout(() => {
    confirmBet(1);
    confirmBet(2);
  }, 500); // Pequeño delay para asegurar que los valores se aplicaron
  
  return true;
}
```

---

### 3. Apuestas Cerradas (Bets Closed)
**Duración:** 1-2 segundos

**Características:**
- Mensaje: "BETS CLOSED"
- Transición entre fase de apuestas y vuelo
- Ya no se pueden hacer apuestas
- Los botones cambian de estado

**Acciones del jugador:**
- Ninguna (fase de transición)

**Comportamiento de la extensión:**
- Esperar a que inicie el vuelo
- Preparar listeners para el auto cashout

---

### 4. Fase de Vuelo (Flying)
**Duración:** Variable (puede ser < 1 segundo o varios minutos)

**Características:**
- El avión está volando
- Multiplicador aumenta en tiempo real
- Multiplicador visible en color blanco/azul
- Para jugadores con apuesta activa: Botón "CASH OUT" disponible
- Para espectadores: Mensaje "WAIT FOR NEXT GAME"

**Acciones del jugador:**
1. **Cash out manual:** Click en botón "CASH OUT"
2. **Cash out automático:** Se ejecuta cuando el multiplicador alcanza el valor configurado

**Comportamiento de la extensión:**
```javascript
// Monitorear multiplicador para auto cashout
function monitorMultiplier(targetMultiplier) {
  const observer = new MutationObserver(() => {
    const currentMultiplier = getCurrentMultiplier();
    
    if (currentMultiplier >= targetMultiplier) {
      executeCashout();
      observer.disconnect();
    }
  });
  
  const multiplierElement = document.querySelector('.fD_fe');
  if (multiplierElement) {
    observer.observe(multiplierElement, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }
}

function getCurrentMultiplier() {
  const element = document.querySelector('.fD_fe');
  if (!element) return 0;
  
  const text = element.innerText.trim();
  const match = text.match(/(\d+\.?\d*)x/);
  return match ? parseFloat(match[1]) : 0;
}

function executeCashout() {
  const buttons = document.querySelectorAll('button.tu_tv');
  buttons.forEach(button => {
    if (button.innerText.includes('CASH OUT')) {
      button.click();
    }
  });
}
```

---

### 5. Fase de Crash (Crashed)
**Duración:** 2-3 segundos

**Características:**
- Mensaje: **"FLEW OFF!"**
- Multiplicador final en color **rojo**
- Se muestra el resultado de la ronda
- Actualización del balance

**Acciones del jugador:**
- Ninguna (fase de resultados)

**Comportamiento de la extensión:**
- Registrar resultado de la ronda
- Actualizar historial
- Preparar para la siguiente ronda

```javascript
function onGameCrash() {
  const finalMultiplier = getCurrentMultiplier();
  
  // Registrar en historial
  saveToHistory({
    timestamp: Date.now(),
    multiplier: finalMultiplier,
    result: 'crashed'
  });
  
  // Preparar para siguiente ronda
  prepareForNextRound();
}
```

---

## Eventos del Juego

### Eventos que la extensión debe escuchar

1. **Inicio de fase de apuestas**
   - Trigger: Aparición de "NEXT GAME IN"
   - Acción: Aplicar apuestas configuradas

2. **Cierre de apuestas**
   - Trigger: Aparición de "BETS CLOSED"
   - Acción: Confirmar que las apuestas se aplicaron

3. **Inicio de vuelo**
   - Trigger: Multiplicador comienza a aumentar
   - Acción: Iniciar monitoreo para auto cashout

4. **Crash del juego**
   - Trigger: Aparición de "FLEW OFF!"
   - Acción: Registrar resultado, actualizar estadísticas

---

## Estrategias de Apuesta

### Martingala
```javascript
class MartingaleStrategy {
  constructor(baseAmount) {
    this.baseAmount = baseAmount;
    this.currentAmount = baseAmount;
    this.losses = 0;
  }
  
  onWin() {
    this.currentAmount = this.baseAmount;
    this.losses = 0;
  }
  
  onLoss() {
    this.losses++;
    this.currentAmount *= 2;
  }
  
  getBetAmount() {
    return this.currentAmount;
  }
}
```

### Anti-Martingala
```javascript
class AntiMartingaleStrategy {
  constructor(baseAmount) {
    this.baseAmount = baseAmount;
    this.currentAmount = baseAmount;
    this.wins = 0;
  }
  
  onWin() {
    this.wins++;
    this.currentAmount *= 2;
  }
  
  onLoss() {
    this.currentAmount = this.baseAmount;
    this.wins = 0;
  }
  
  getBetAmount() {
    return this.currentAmount;
  }
}
```

### Fibonacci
```javascript
class FibonacciStrategy {
  constructor(baseAmount) {
    this.baseAmount = baseAmount;
    this.sequence = [1, 1];
    this.currentIndex = 0;
  }
  
  onWin() {
    this.currentIndex = Math.max(0, this.currentIndex - 2);
  }
  
  onLoss() {
    this.currentIndex++;
    if (this.currentIndex >= this.sequence.length) {
      const next = this.sequence[this.sequence.length - 1] + 
                   this.sequence[this.sequence.length - 2];
      this.sequence.push(next);
    }
  }
  
  getBetAmount() {
    return this.baseAmount * this.sequence[this.currentIndex];
  }
}
```

---

## Timing y Sincronización

### Tiempos Críticos

| Acción | Tiempo Recomendado | Notas |
|--------|-------------------|-------|
| Aplicar valores a inputs | Inmediato | Al inicio de fase de apuestas |
| Confirmar apuesta | 500ms después de aplicar valores | Dar tiempo para que React actualice |
| Monitorear multiplicador | Cada 100ms | Durante fase de vuelo |
| Ejecutar cashout | Inmediato | Cuando se alcanza el objetivo |

### Ejemplo de Sincronización
```javascript
async function placeBetWithTiming(amount, autoCashout) {
  // 1. Esperar fase de apuestas
  await waitForBettingPhase();
  
  // 2. Aplicar valores
  applyBetValues(1, amount, autoCashout);
  
  // 3. Esperar que React actualice
  await sleep(500);
  
  // 4. Confirmar apuesta
  confirmBet(1);
  
  // 5. Esperar inicio de vuelo
  await waitForFlyingPhase();
  
  // 6. Monitorear para cashout
  if (autoCashout) {
    monitorMultiplier(autoCashout);
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function waitForBettingPhase() {
  return new Promise(resolve => {
    const interval = setInterval(() => {
      if (isBettingPhase()) {
        clearInterval(interval);
        resolve();
      }
    }, 100);
  });
}
```

---

## Consideraciones Especiales

### Doble Panel
- High Flyer permite **dos apuestas simultáneas**
- La extensión debe manejar ambos paneles independientemente
- Cada panel puede tener diferentes montos y auto cashout

### Auto Cashout Nativo
- High Flyer tiene su propio sistema de auto cashout
- La extensión puede usar el sistema nativo o implementar el suyo
- **Recomendación:** Usar el sistema nativo cuando sea posible

### Manejo de Errores
```javascript
function handleBettingError(error) {
  console.error('Error al aplicar apuesta:', error);
  
  // Notificar al usuario
  showNotification('Error al aplicar apuesta', 'error');
  
  // Registrar para debugging
  logError({
    type: 'betting_error',
    error: error.message,
    timestamp: Date.now(),
    gameState: getCurrentGameState()
  });
}
```
