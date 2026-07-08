import dotenv from 'dotenv';
import http from 'http';
import app from './app.js';
import prisma from './config/db.js';
import { initializeSocket } from './utils/socket.js';

// Load environment variables from .env
dotenv.config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // 1. Test database connection before starting the server
    await prisma.$connect();
    console.log('✅ PostgreSQL Database connected successfully');

    // 2. Start HTTP server + Socket.IO
    const server = http.createServer(app);
    initializeSocket(server);

    server.listen(PORT, () => {
      console.log(`🚀 Server running in ${process.env.NODE_ENV || 'development'} mode on port http://localhost:${PORT}/`);
    });

  } catch (error) {
    console.error('❌ Failed to connect to the database:', error);
    // Exit the process with failure if DB is down
    process.exit(1); 
  }
};

// Handle unhandled promise rejections (e.g., random DB drops)
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection! 💥 Shutting down...');
  console.error(err.name, err.message);
  process.exit(1);
});

startServer();