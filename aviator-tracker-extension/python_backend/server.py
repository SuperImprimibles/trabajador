from flask import Flask, request, jsonify
from flask_cors import CORS
import pyautogui
import time
import sys

# Configuración
app = Flask(__name__)
# CORS habilitado para todos los orígenes y con soporte para credenciales/headers
CORS(app, resources={r"/*": {"origins": "*"}})

# Deshabilitar fail-safe de esquina superior izquierda para evitar paradas accidentales
pyautogui.FAILSAFE = False

@app.after_request
def add_cors_headers(response):
    # Cabeceras críticas para permitir acceso desde HTTPS (Chrome Private Network Access)
    response.headers["Access-Control-Allow-Private-Network"] = "true"
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return response

@app.route('/status', methods=['GET'])
def status():
    return jsonify({"status": "running", "message": "Servidor de clicks activo 🚀"})

import random

@app.route('/click', methods=['POST'])
def click_handler():
    try:
        data = request.json
        base_x = data.get('x')
        base_y = data.get('y')
        
        if base_x is None or base_y is None:
            return jsonify({"error": "Faltan coordenadas (x, y)"}), 400

        # HUMANIZACIÓN CRÍTICA
        # 1. Jitter Espacial: Nunca clickear el mismo pixel exacto
        # Variación de +/- 3 a 7 pixeles
        x = base_x + random.randint(-4, 4)
        y = base_y + random.randint(-4, 4)

        print(f"🖱️ Click Humanoizado -> Base:({base_x},{base_y}) Real:({x},{y})")
        
        # 2. Movimiento No Lineal (simple)
        # Variable duration entre 0.2s y 0.45s (Más humano que 0.1, pero seguro para la ventana de tiempo)
        duration = random.uniform(0.2, 0.45)
        pyautogui.moveTo(x, y, duration=duration, tween=pyautogui.easeOutQuad) 
        
        # 3. Click Realista (Down -> Espera -> Up)
        # Los casinos detectan clicks que ocurren en 0ms (instantáneos)
        pyautogui.mouseDown()
        # Tiempo de presión entre 80ms y 180ms (típico humano real)
        time.sleep(random.uniform(0.08, 0.18)) 
        pyautogui.mouseUp()
        
        return jsonify({"success": True})

    except Exception as e:
        print(f"❌ Error al hacer click: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/calibrate', methods=['POST'])
def calibrate():
    """Retorna la posición actual del mouse para calibración"""
    x, y = pyautogui.position()
    return jsonify({"x": x, "y": y})

if __name__ == '__main__':
    print("==================================================")
    print("   🚀 AVIATOR TRACKER - SERVIDOR DE CLICKS EXTERNO")
    print("==================================================")
    print("1. Mantén esta ventana abierta.")
    print("2. El servidor escucha en http://localhost:5000")
    print("3. Minimiza esta ventana y vuelve al navegador.")
    print("==================================================")
    app.run(port=5000, debug=False)
