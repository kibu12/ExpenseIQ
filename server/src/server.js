import 'dotenv/config'
import app from './app.js'
import { connectDB, disconnectDB } from './config/db.js'
import { validateEnvironment } from './config/env.js'

async function startServer() {
  let server

  try {
    const config = validateEnvironment()
    await connectDB(config.mongodbUri)

    server = app.listen(config.port, process.env.HOST, () => {
      console.log(`ExpenseIQ API running on port ${config.port}`)
    })

    const shutdown = () => {
      server.close(async () => {
        await disconnectDB()
      })
    }
    process.once('SIGINT', shutdown)
    process.once('SIGTERM', shutdown)
  } catch (error) {
    console.error(`ExpenseIQ API startup failed: ${error.message}`)
    process.exitCode = 1
    await disconnectDB()
  }
}

startServer()
