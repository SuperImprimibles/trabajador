# High Flyer - Análisis Completo del Juego

## Información General

**Juego:** High Flyer  
**Proveedor:** Pragmatic Play  
**Tipo:** Crash Game (similar a Aviator)  
**URL del Juego:** `https://www.pragmaticplay.com/en/games/high-flyer/`  
**URL del Iframe:** `https://prelive-gs1.pragmaticplaylive.net/api/crashGamesDemo?operatorGameId=2201`

---

## Estructura del Juego

### Arquitectura
- El juego se carga dentro de un **iframe** en la página principal
- El iframe contiene toda la interfaz del juego
- La extensión debe inyectar scripts en el contexto del iframe (`prelive-gs1.pragmaticplaylive.net`)
- El juego parece estar construido con React (presencia de `div#root`)

### Paneles de Apuesta
High Flyer permite **dos apuestas simultáneas** con paneles independientes (izquierdo y derecho).

---

## Elementos Interactivos - Selectores CSS

### Panel de Apuesta 1 (Izquierdo)

| Elemento | Selector CSS | Índice | Descripción |
|----------|--------------|--------|-------------|
| **Input de Apuesta** | `input.Ar_Av` | `[0]` | Campo de texto para ingresar el monto de la apuesta |
| **Botón Principal** | `button.tu_tv.tu_tw` | `[0]` | Botón que alterna entre "CONFIRM BET" y "CASH OUT" |
| **Toggle Auto Cashout** | `input.Ay_cj` | `[0]` | Checkbox para activar/desactivar auto cashout |
| **Input Auto Cashout** | `input.Ar_Av` | `[1]` | Campo para el multiplicador de auto cashout (ej: 1.01x) |
| **Botones Apuesta Rápida** | `button.qp_qr` | `[0-3]` | Botones +1, +5, +25, +100 |

### Panel de Apuesta 2 (Derecho)

| Elemento | Selector CSS | Índice | Descripción |
|----------|--------------|--------|-------------|
| **Input de Apuesta** | `input.Ar_Av` | `[2]` | Campo de texto para ingresar el monto de la apuesta |
| **Botón Principal** | `button.tu_tv.tu_tw` | `[1]` | Botón que alterna entre "CONFIRM BET" y "CASH OUT" |
| **Toggle Auto Cashout** | `input.Ay_cj` | `[1]` | Checkbox para activar/desactivar auto cashout |
| **Input Auto Cashout** | `input.Ar_Av` | `[3]` | Campo para el multiplicador de auto cashout |
| **Botones Apuesta Rápida** | `button.qp_qr` | `[4-7]` | Botones +1, +5, +25, +100 |

### Elementos de Visualización

| Elemento | Selector CSS | Descripción |
|----------|--------------|-------------|
| **Multiplicador Central** | `.fD_fe` o similar | Muestra el multiplicador en tiempo real durante el vuelo |
| **Barra de Historial** | Contenedor inferior | Muestra los resultados de las rondas anteriores |
| **Mensaje de Estado** | Overlay central | Mensajes como "BETS CLOSED", "FLEW OFF!", "WAIT FOR NEXT GAME" |
| **Balance** | Inferior izquierdo | Muestra el balance actual del jugador |

### Atributos data-testid
Algunos elementos usan `data-testid` para mayor estabilidad:
- `full-screen-button`
- `history-button`

---

## Estados del Juego

### 1. Fase de Apuestas
**Identificación:**
- Mensaje visible: "NEXT GAME IN X s" (cuenta regresiva)
- Botones principales muestran: **"CONFIRM BET"**
- Color del botón: Verde
- Los inputs de apuesta están habilitados

**Acciones disponibles:**
- Ingresar monto de apuesta
- Activar/configurar auto cashout
- Confirmar apuesta

### 2. Fase de Vuelo
**Identificación:**
- El avión está volando
- Multiplicador visible en el centro (color blanco/azul)
- Para espectadores: "WAIT FOR NEXT GAME"
- Para jugadores activos: Botón cambia a "CASH OUT"

**Acciones disponibles:**
- Cash out manual (si hay apuesta activa)
- Auto cashout (si está configurado)

### 3. Fase de Crash
**Identificación:**
- Mensaje: **"FLEW OFF!"**
- Multiplicador cambia a color **rojo**
- Se muestra el multiplicador final

**Acciones disponibles:**
- Ninguna (fase de transición)

### 4. Fase de Espera
**Identificación:**
- Período entre el crash y la siguiente cuenta regresiva
- Mensaje: "WAIT FOR NEXT ROUND" o similar

**Acciones disponibles:**
- Preparar apuesta para la siguiente ronda

---

## Mapeo de Elementos JavaScript

```javascript
// Estructura para acceder a los elementos del juego
const gameElements = {
  betPanel1: {
    betInput: document.querySelectorAll('input.Ar_Av')[0],
    confirmButton: document.querySelectorAll('button.tu_tv')[0],
    autoCashoutToggle: document.querySelectorAll('input.Ay_cj')[0],
    autoCashoutInput: document.querySelectorAll('input.Ar_Av')[1],
    quickBetButtons: Array.from(document.querySelectorAll('button.qp_qr')).slice(0, 4)
  },
  betPanel2: {
    betInput: document.querySelectorAll('input.Ar_Av')[2],
    confirmButton: document.querySelectorAll('button.tu_tv')[1],
    autoCashoutToggle: document.querySelectorAll('input.Ay_cj')[1],
    autoCashoutInput: document.querySelectorAll('input.Ar_Av')[3],
    quickBetButtons: Array.from(document.querySelectorAll('button.qp_qr')).slice(4, 8)
  }
};
```

---

## Notas Técnicas para la Extensión

### Estabilidad de Selectores
- Las clases CSS como `Ar_Av`, `tu_tv`, `Ay_cj` parecen ser **ofuscadas** pero son **estables** durante la sesión
- Se recomienda usar selectores basados en clases + índices para mayor confiabilidad
- Preferir `data-testid` cuando esté disponible

### Detección de Estado del Juego
El estado del juego puede monitorearse observando:
1. **Texto del botón principal:** "CONFIRM BET" vs "CASH OUT"
2. **Mensajes de estado:** "BETS CLOSED", "FLEW OFF!", etc.
3. **Color del multiplicador:** Blanco/azul (volando) vs Rojo (crash)

### Inyección de Scripts
- La extensión debe inyectar scripts en el contexto del iframe
- Usar `manifest.json` con `all_frames: true` para acceder al iframe
- Verificar que el dominio sea `prelive-gs1.pragmaticplaylive.net` o similar

### Diferencias con Aviator (Spribe)
1. **Clases CSS diferentes:** High Flyer usa clases ofuscadas diferentes
2. **Estructura de paneles:** Similar pero con clases distintas
3. **Mensajes de estado:** Textos ligeramente diferentes
4. **URL del iframe:** Dominio completamente diferente

---

## Capturas de Pantalla

Ver archivos en esta carpeta:
- `screenshot_initial_state.png` - Estado inicial del juego
- `recording_dom_analysis.webp` - Grabación del análisis del DOM
- `recording_detailed_analysis.webp` - Grabación del análisis detallado

---

## Recomendaciones para Adaptación

### 1. Detección Dinámica de Inputs
Implementar un sistema que detecte automáticamente los inputs basándose en:
- Tipo de elemento (`input` con clase `Ar_Av`)
- Posición relativa dentro del panel
- Atributos como `placeholder` o valores por defecto

### 2. Estrategia de Selectores Robusta
```javascript
// Ejemplo de selector robusto
function getBetInputs() {
  const inputs = document.querySelectorAll('input.Ar_Av');
  return {
    panel1: {
      bet: inputs[0],
      autoCashout: inputs[1]
    },
    panel2: {
      bet: inputs[2],
      autoCashout: inputs[3]
    }
  };
}
```

### 3. Monitoreo de Estado
```javascript
// Detectar estado del juego
function getGameState() {
  const button = document.querySelector('button.tu_tv');
  const buttonText = button?.innerText;
  
  if (buttonText?.includes('CONFIRM BET')) return 'BETTING';
  if (buttonText?.includes('CASH OUT')) return 'FLYING';
  
  // Buscar mensajes de estado
  const statusMessages = Array.from(document.querySelectorAll('*'))
    .map(el => el.textContent)
    .filter(text => text.includes('FLEW OFF') || text.includes('BETS CLOSED'));
  
  if (statusMessages.some(msg => msg.includes('FLEW OFF'))) return 'CRASHED';
  if (statusMessages.some(msg => msg.includes('BETS CLOSED'))) return 'CLOSING';
  
  return 'WAITING';
}
```

### 4. Aplicación de Valores
```javascript
// Aplicar valores a los inputs
function applyBetValues(panel, betAmount, autoCashout) {
  const inputs = getBetInputs();
  const panelInputs = inputs[`panel${panel}`];
  
  // Aplicar monto de apuesta
  if (panelInputs.bet) {
    panelInputs.bet.value = betAmount;
    panelInputs.bet.dispatchEvent(new Event('input', { bubbles: true }));
    panelInputs.bet.dispatchEvent(new Event('change', { bubbles: true }));
  }
  
  // Aplicar auto cashout
  if (panelInputs.autoCashout && autoCashout) {
    panelInputs.autoCashout.value = autoCashout;
    panelInputs.autoCashout.dispatchEvent(new Event('input', { bubbles: true }));
    panelInputs.autoCashout.dispatchEvent(new Event('change', { bubbles: true }));
  }
}
```

### 5. Click en Botones
```javascript
// Click en botón de confirmación
function confirmBet(panel) {
  const buttons = document.querySelectorAll('button.tu_tv');
  const button = buttons[panel - 1];
  
  if (button && button.innerText.includes('CONFIRM BET')) {
    button.click();
    return true;
  }
  return false;
}
```

---

## Próximos Pasos

1. **Actualizar manifest.json** para incluir el dominio de High Flyer
2. **Crear detector de juego** que identifique si es Aviator o High Flyer
3. **Implementar selectores adaptativos** que funcionen con ambos juegos
4. **Probar la extensión** en ambos juegos
5. **Documentar comportamientos específicos** de cada juego

---

## Información de Contacto

Análisis realizado el: 2026-01-02  
Versión del documento: 1.0
