import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys'
import pino from 'pino'
import { commandMap } from './commands/index.js'

const prefix = process.env.PREFIX || '/'
const phoneNumber = (process.env.PHONE_NUMBER || '').replace(/\D/g, '')
const logger = pino({ level: 'silent' })

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth')
  const { version } = await fetchLatestBaileysVersion()

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false,
    browser: ['PleyadesAI', 'Chrome', '1.0.0'],
  })

  // Primera vez: vincular con codigo de emparejamiento (sin QR)
  if (!sock.authState.creds.registered) {
    if (!phoneNumber) {
      console.error('Falta PHONE_NUMBER en el archivo .env')
      process.exit(1)
    }
    setTimeout(async () => {
      const code = await sock.requestPairingCode(phoneNumber)
      console.log(`\nCodigo de emparejamiento: ${code}`)
      console.log('WhatsApp > Dispositivos vinculados > Vincular con numero de telefono\n')
    }, 3000)
  }

  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') console.log('Bot conectado ✅')
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      if (code === DisconnectReason.loggedOut) {
        console.log('Sesion cerrada. Borra la carpeta auth/ y vuelve a vincular.')
      } else {
        console.log('Conexion perdida, reconectando...')
        start()
      }
    }
  })

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue

      const text =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        ''
      if (!text.startsWith(prefix)) continue

      const [name] = text.slice(prefix.length).trim().split(/\s+/)
      const command = commandMap.get(name.toLowerCase())
      if (!command) continue

      try {
        const reply = await command.run({ sock, msg, text })
        if (reply) {
          await sock.sendMessage(msg.key.remoteJid, { text: reply }, { quoted: msg })
        }
      } catch (err) {
        console.error(`Error en /${name}:`, err.message)
      }
    }
  })
}

start()
