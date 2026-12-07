#!/data/data/com.termux/files/usr/bin/bash
# Instalador de M45AI (PleyadesAI) para Termux.
# Uso: bash install.sh

set -e

echo "== M45AI: instalacion =="

# 1. Dependencias del sistema
echo "[1/4] Instalando Node.js y Git..."
pkg update -y
pkg upgrade -y
pkg install -y nodejs git

echo "Node: $(node -v) | npm: $(npm -v)"

# 2. Dependencias del bot
echo "[2/4] Instalando dependencias del bot..."
npm install --no-audit --no-fund

# 3. Configuracion (.env)
echo "[3/4] Configuracion"
if [ -f .env ]; then
  echo ".env ya existe, no lo toco."
else
  cp .env.example .env
  read -r -p "Numero del bot con codigo de pais, solo digitos (Mexico: 52 + 10 digitos; si falla prueba 521 + 10 digitos): " numero
  numero=$(echo "$numero" | tr -cd '0-9')
  if [ -z "$numero" ]; then
    echo "No escribiste numero. Edita .env a mano (nano .env) antes de iniciar."
  else
    sed -i "s/^PHONE_NUMBER=.*/PHONE_NUMBER=$numero/" .env
    echo "Numero guardado en .env"
  fi
fi
chmod 600 .env

# 4. Listo
echo "[4/4] Listo."
echo
echo "Para iniciar el bot:   npm start"
echo "La primera vez saldra un codigo de emparejamiento:"
echo "WhatsApp > Dispositivos vinculados > Vincular con numero de telefono"
echo
echo "Para que siga corriendo con la pantalla apagada:"
echo "  termux-wake-lock   (y desactiva el ahorro de bateria para Termux)"
