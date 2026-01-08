# Resumen Rápido - High Flyer Analysis

## ⚠️ ADVERTENCIA CRÍTICA

> **DOM DINÁMICO:** High Flyer regenera elementos constantemente. La extensión DEBE:
> - Re-consultar el DOM antes de cada operación (no guardar referencias)
> - Implementar reintentos para operaciones críticas
> - Usar cache con TTL corto (máx 500ms)
> - Ver [DYNAMIC_DOM.md](file:///d:/Trabajador/aviator-tracker-extension/high-flyer-analysis/DYNAMIC_DOM.md) para detalles

---

## 📁 Archivos Creados

1. **README.md** - Documentación completa del juego
2. **SELECTORS.md** - Comparación de selectores y adaptador
3. **GAME_MECHANICS.md** - Mecánicas y estados del juego
4. **IMPLEMENTATION_GUIDE.md** - Guía paso a paso para implementar
5. **DIAGNOSTIC_REPORT.md** - Diagnóstico de problemas actuales
6. **DYNAMIC_DOM.md** - ⚠️ Análisis de DOM dinámico y soluciones robustas
7. **QUICK_REFERENCE.md** - Este archivo
8. **screenshot_initial_state.png** - Captura del estado inicial
9. **recording_dom_analysis.webp** - Grabación del análisis DOM
10. **recording_detailed_analysis.webp** - Grabación del análisis detallado

---

## 🎯 Selectores Clave

### High Flyer (Pragmatic Play)

```javascript
// Panel 1
betInput: document.querySelectorAll('input.Ar_Av')[0]
confirmButton: document.querySelectorAll('button.tu_tv')[0]
autoCashoutInput: document.querySelectorAll('input.Ar_Av')[1]
autoCashoutToggle: document.querySelectorAll('input.Ay_cj')[0]

// Panel 2
betInput: document.querySelectorAll('input.Ar_Av')[2]
confirmButton: document.querySelectorAll('button.tu_tv')[1]
autoCashoutInput: document.querySelectorAll('input.Ar_Av')[3]
autoCashoutToggle: document.querySelectorAll('input.Ay_cj')[1]
```

---

## 🔄 Estados del Juego

1. **BETTING** → Botón dice "CONFIRM BET"
2. **CLOSING** → Mensaje "BETS CLOSED"
3. **FLYING** → Botón dice "CASH OUT"
4. **CRASHED** → Mensaje "FLEW OFF!" (multiplicador rojo)
5. **WAITING** → Transición entre rondas

---

## 🚀 Próximos Pasos

1. Actualizar `manifest.json` con dominios de Pragmatic Play
2. Implementar `game-detector.js` para detectar el juego
3. Implementar `selector-adapter.js` para selectores adaptativos
4. Actualizar `content.js` para usar el adaptador
5. Probar en High Flyer demo
6. Verificar compatibilidad con Aviator

---

## 📝 Notas Importantes

- **Iframe:** El juego carga en iframe, usar `all_frames: true`
- **URL del juego:** `https://prelive-gs1.pragmaticplaylive.net/api/crashGamesDemo?operatorGameId=2201`
- **Clases ofuscadas:** Las clases son estables pero ofuscadas (Ar_Av, tu_tv, etc.)
- **Doble panel:** High Flyer permite 2 apuestas simultáneas
- **Auto cashout nativo:** El juego tiene su propio sistema de auto cashout

---

## 🔍 Diferencias con Aviator

| Aspecto | High Flyer | Aviator |
|---------|------------|---------|
| Proveedor | Pragmatic Play | Spribe |
| Dominio | pragmaticplaylive.net | spribe.co |
| Clases CSS | Ar_Av, tu_tv, Ay_cj | (diferentes) |
| Mensajes | "FLEW OFF!" | (diferentes) |
| Estructura | Similar pero clases distintas | - |

---

## 📚 Ver Documentación Completa

- **README.md** - Para información detallada del juego
- **SELECTORS.md** - Para comparación completa de selectores
- **GAME_MECHANICS.md** - Para entender las mecánicas del juego
- **IMPLEMENTATION_GUIDE.md** - Para implementar el soporte
