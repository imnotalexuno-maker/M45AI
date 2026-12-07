import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  Browsers,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys'
import pino from 'pino'
import fs from 'node:fs'
import { commandMap } from './commands/index.js'

const prefix = process.env.PREFIX || '/'
// Se usa el numero EXACTAMENTE como esta en .env (solo digitos).
// Para Mexico algunas cuentas se registraron como 52 + 10 digitos y otras como
// 521 + 10 digitos; WhatsApp rechaza el codigo si no coincide con la cuenta.
const phoneNumber = (process.env.PHONE_NUMBER || '').replace(/\D/g, '')
const logger = pino({ level: 'silent' })

async function start() {
  // Si quedo una sesion a medias de un intento fallido, se borra: reusarla
  // hace que WhatsApp responda "Connection Failure" (401) al instante.
  try {
    const credsPath = 'auth/creds.json'
    if (fs.existsSync(credsPath)) {
      const creds = JSON.parse(fs.readFileSync(credsPath, 'utf8'))
      if (!creds.registered) {
        fs.rmSync('auth', { recursive: true, force: true })
        console.log('Sesion incompleta anterior borrada.')
      }
    }
  } catch {
    fs.rmSync('auth', { recursive: true, force: true })
  }

  const { state, saveCreds } = await useMultiFileAuthState('auth')
  const { version, isLatest, error } = await fetchLatestBaileysVersion()
  console.log(
    `Version de WhatsApp Web: ${version.join('.')}` +
      (isLatest ? ' (actualizada)' : ` (NO se pudo actualizar${error ? ': ' + error.message : ''})`)
  )

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false,
    // Valor recomendado por Baileys para vincular con codigo de emparejamiento
    browser: Browsers.ubuntu('Chrome'),
    connectTimeoutMs: 60_000,
    keepAliveIntervalMs: 30_000,
  })

  const registered = sock.authState.creds.registered

  // Primera vez: vincular con codigo de emparejamiento (sin QR).
  // Se pide UN solo codigo por ejecucion: si se pidieran varios, solo el
  // ultimo seria valido y el de la pantalla fallaria con "No se pudo vincular".
  if (!registered) {
    if (!phoneNumber) {
      console.error('Falta PHONE_NUMBER en el archivo .env')
      process.exit(1)
    }
    console.log(`Vinculando el numero: ${phoneNumber}`)
    setTimeout(async () => {
      try {
        const raw = await sock.requestPairingCode(phoneNumber)
        const code = raw.match(/.{1,4}/g).join('-')
        console.log(`\nCodigo de emparejamiento: ${code}`)
        console.log('Escribelo en WhatsApp en menos de 1 minuto:')
        console.log('Dispositivos vinculados > Vincular con numero de telefono\n')
      } catch (err) {
        console.error('No se pudo pedir el codigo:', err.message)
        process.exit(1)
      }
    }, 3000)
  }

  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') console.log('Bot conectado ✅')
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      console.log(`Motivo del cierre: ${lastDisconnect?.error?.message || 'desconocido'}`)
      if (code === DisconnectReason.loggedOut) {
        console.log('Sesion cerrada. Borra la carpeta auth/ y vuelve a vincular.')
        process.exit(1)
      }
      // 515 = reinicio normal justo despues de vincular
      if (!registered && code !== DisconnectReason.restartRequired) {
        console.log(`Vinculacion fallida (codigo ${code}). Borra auth/ y ejecuta npm start otra vez.`)
        process.exit(1)
      }
      console.log(`Conexion cerrada (codigo ${code}), reconectando...`)
      setTimeout(start, 2000)
    }
  })

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    // 'notify' = mensajes nuevos; 'append' llega cuando escribes desde el mismo
    // numero del bot (se filtra por antiguedad para no repetir historial).
    if (type !== 'notify' && type !== 'append') return
    for (const msg of messages) {
      if (!msg.message) continue

      // Solo chats privados: se ignoran grupos, estados, canales y difusiones
      const jid = msg.key.remoteJid || ''
      if (!jid.endsWith('@s.whatsapp.net') && !jid.endsWith('@lid')) continue

      // Ignora mensajes viejos (historial al conectar)
      const ts = Number(msg.messageTimestamp || 0)
      if (ts && Date.now() / 1000 - ts > 30) continue

      // Texto sin caracteres invisibles que algunos teclados agregan
      const text = (
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        ''
      )
        .replace(/[​-‏‪-‮⁠﻿]/g, '')
        .trim()
      if (process.env.DEBUG) {
        console.log(`[msg] de=${jid} fromMe=${msg.key.fromMe} tipo=${type} texto="${text}"`)
      }
      if (!text.startsWith(prefix)) {
        if (process.env.DEBUG) console.log(`[skip] no empieza con el prefijo "${prefix}"`)
        continue
      }

      const [name] = text.slice(prefix.length).trim().split(/\s+/)
      const command = commandMap.get(name.toLowerCase())
      if (!command) {
        if (process.env.DEBUG) console.log(`[skip] comando desconocido: "${name}"`)
        continue
      }

      // Si el contacto viene como @lid y hay numero real disponible, responde a ese
      const target =
        jid.endsWith('@lid') && msg.key.remoteJidAlt ? msg.key.remoteJidAlt : jid

      console.log(`Comando ${prefix}${name} en ${jid}`)
      try {
        const reply = await command.run({ sock, msg, text })
        if (reply) {
          await sock.sendMessage(target, { text: reply }, { quoted: msg })
          console.log(`Respondido a ${target}`)
        }
      } catch (err) {
        console.error(`Error en ${prefix}${name}:`, err.message)
      }
    }
  })
}

start()
