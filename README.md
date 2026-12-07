# M45AI (PleyadesAI)

Bot simple de WhatsApp pensado para correr en un celular con Termux.
M45 es el codigo de las Pleyades en el catalogo Messier.

## Comandos

| Comando | Descripcion |
|---------|-------------|
| `/ping` | Comprueba que el bot esta vivo |
| `/menu` | Muestra los comandos disponibles |

## Instalacion en Termux

Instala Termux desde F-Droid (la version de Play Store esta desactualizada). Luego pega esto:

```bash
pkg install -y git && git clone https://github.com/imnotalexuno-maker/M45AI.git && cd M45AI && bash install.sh
```

El instalador hace todo: actualiza Termux, instala Node.js y Git, instala las dependencias y te pide tu numero para crear el `.env`. Al terminar:

```bash
npm start
```

<details>
<summary>Instalacion manual (si prefieres paso a paso)</summary>

```bash
pkg update && pkg upgrade
pkg install nodejs git
git clone https://github.com/imnotalexuno-maker/M45AI.git
cd M45AI
npm install
cp .env.example .env
nano .env        # escribe tu PHONE_NUMBER
npm start
```

</details>

Para que el bot siga vivo con la pantalla apagada, usa `termux-wake-lock` y quita el ahorro de bateria a Termux.

La primera vez aparece un **codigo de emparejamiento** en la terminal.
En WhatsApp: *Dispositivos vinculados > Vincular con numero de telefono* y escribe el codigo.

## Seguridad

- La carpeta `auth/` (sesion) y el archivo `.env` estan en `.gitignore`: nunca los subas.
- Usa un numero secundario para el bot, no tu cuenta principal.
- Si sospechas que la sesion se filtro, cierra el dispositivo vinculado desde WhatsApp y borra `auth/`.

## Agregar un comando

Edita `src/commands/index.js` y agrega un objeto con `name`, `description` y `run`.
