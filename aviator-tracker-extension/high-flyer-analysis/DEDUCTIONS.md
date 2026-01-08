# Análisis Técnico y Deducciones: High Flyer (Pragmatic Play)

Tras un análisis exhaustivo de la página y el juego, estas son las deducciones clave para adaptar la extensión:

## 1. Arquitectura del Juego
- **Motor:** Pragmatic Play Live (Crash Engine).
- **Integración:** El juego reside en un iframe (`id="iframe"`) que apunta a un subdominio de `pragmaticplaylive.net`.
- **Deducción:** La extensión debe inyectar scripts tanto en la página principal como, críticamente, dentro del iframe del juego para tener acceso directo al DOM.

## 2. Identificación de Selectores Críticos

### Paneles de Apuesta
Existen dos paneles (`.tW_ug`) que funcionan de forma independiente.
- **Botón de Acción:** `button.tu_tv.tu_tw`. Este botón es polimórfico:
    - **Estado "Waiting":** Muestra "CONFIRM BET".
    - **Estado "In Play":** Muestra "CASHOUT".
    - **Acción:** Un clic simple activa la apuesta o el cobro.
- **Input de Monto:** `input.Ar_Av.tW_uf`. 
    - **Nota:** Hay dos inputs con la misma clase. Se deben seleccionar por índice (0 para el panel de arriba/izquierdo, 1 para el de abajo/derecho).

### Auto Cashout
- **Activador:** `input.Ay_cj`. Es un checkbox/toggle.
- **Valor:** `input.Ar_Av` (sin la clase `.tW_uf`).
- **Deducción:** A diferencia de Aviator, aquí el Auto Cashout tiene un interruptor explícito que debe ser activado antes de que el valor del multiplicador tenga efecto.

### Historial de Resultados
- **Elementos:** `.Au_cl`.
- **Deducción:** Los resultados aparecen en una barra horizontal. El valor más reciente suele ser el primero en el DOM dentro de su contenedor. Los colores indican la magnitud (ej. azul < 2x, morado >= 2x).

## 3. Estados del Juego
El estado se puede monitorear mediante el texto en el contenedor `.sU_tc` o por el texto del botón principal:
1. **PERÍODO DE APUESTAS:** Botón dice "CONFIRM BET". Pantalla central dice "WAIT FOR NEXT GAME".
2. **APUESTAS CERRADAS:** Pantalla central dice "BETS CLOSED". El avión está a punto de despegar.
3. **EN VUELO:** El multiplicador aumenta en el centro. El botón dice "CASHOUT".
4. **CRASH (FLEW OFF):** Pantalla dice "FLEW OFF". Se genera un nuevo registro en el historial.

## 4. Estrategia de Adaptación de la Extensión

### Sincronización de Entradas
Actualmente la extensión busca selectores específicos de Aviator. Para High Flyer, debemos:
- Implementar una detección de "Modo de Juego" basada en la URL o elementos del DOM.
- Utilizar los selectores `.Ar_Av.tW_uf` para los montos y `.tu_tv.tu_tw` para los botones.

### Manejo de Coordenadas (Clicks por Porcentaje)
Si se desea mantener el sistema de clicks por porcentaje:
- El botón de "CONFIRM BET" ocupa aproximadamente el 40% del ancho del panel de control central-derecho.
- Las coordenadas deben ajustarse ya que el layout de High Flyer es más "limpio" y espaciado que el de Aviator.

## 5. Riesgos y Observaciones
- **Nombres de Clases Ofuscados:** Las clases como `.tu_tv` parecen ser generadas dinámicamente o abreviadas. Existe el riesgo de que cambien en una actualización. Se recomienda usar selectores más robustos combinando jerarquía (ej. `.tW_ug button`).
- **Canvas:** El juego es mayoritariamente Canvas, por lo que la lectura de datos debe ser estrictamente a través de los elementos de UI superpuestos que sí están en el DOM.
