const http = require('http');
const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/prisma');
const { initChatSocket } = require('./socket/chat.socket');

async function startServer() {
  try {
    await prisma.$connect();
    console.log('Connected to MySQL via Prisma');

    const server = http.createServer(app);
    const io = initChatSocket(server);

    server.listen(env.port, () => {
      console.log(`Server is running at http://localhost:${env.port}`);
      console.log(`Socket.IO Chat ready at ws://localhost:${env.port}`);
      console.log(`Swagger Docs available at http://localhost:${env.port}/api-docs`);
    });

    const shutdown = async () => {
      console.log('Shutting down server...');
      io.close();
      server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error('Failed to start server:', error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

startServer();
