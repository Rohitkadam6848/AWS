import http from 'node:http';
import { createApp } from './app.js';
import { config } from './config/env.js';
import { seedDatabase } from './db/seedData.js';
import { attachSocketServer } from './realtime/socketServer.js';

seedDatabase(false);
const app = createApp();
const httpServer = http.createServer(app);
attachSocketServer(httpServer);

httpServer.listen(config.port, () => {
  console.log(`FeastSave API & Socket.IO listening on http://localhost:${config.port}/api/v1`);
});
