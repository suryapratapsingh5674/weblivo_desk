import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  try {
    await connectDB(env.mongodbUri);
    console.log('[DB] Connected to MongoDB');

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`[API] Weblivo Desk server listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('[Startup Error]', err.message);
    process.exit(1);
  }
}

startServer();
