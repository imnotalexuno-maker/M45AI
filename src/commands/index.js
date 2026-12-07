// Cada comando es un objeto { name, description, run }.
// Para agregar uno nuevo: crea el objeto y agregalo a la lista de abajo.

const prefix = process.env.PREFIX || '/'
const botName = process.env.BOT_NAME || 'PleyadesAI'

const commands = [
  {
    name: 'ping',
    description: 'Comprueba que el bot esta vivo',
    run: async () => 'pong 🏓',
  },
  {
    name: 'menu',
    description: 'Muestra los comandos disponibles',
    run: async () => {
      const lista = commands
        .map((c) => `${prefix}${c.name} - ${c.description}`)
        .join('\n')
      return `✨ *${botName}* ✨\n\n${lista}`
    },
  },
]

export const commandMap = new Map(commands.map((c) => [c.name, c]))
