import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import http from 'http';

// Database & Scheduler
import connectDB, { saveClusterDump } from './config/db.js';
import { initScheduler } from './services/scheduler.js';
import { initSocket } from './utils/socket.js';

// Middleware & Router
import apiRoutes from './routes/api.js';
import { errorHandler } from './middleware/errorHandler.js';

// Create Express app & HTTP Server
const app = express();
const httpServer = http.createServer(app);

// CORS configuration
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

// Initialize Real-time Socket.IO Server
initSocket(httpServer, frontendUrl);

// Establish Mongoose Database Connection
await connectDB();

// Fire up scheduled outreach tasks
initScheduler();

// Security Headers via Helmet
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Compression for optimized bundle transfer rates
app.use(compression());

// Logger
app.use(morgan('dev'));

// CORS configuration
app.use(cors({
  origin: [frontendUrl, 'http://localhost:5173'],
  credentials: true
}));

// Request Body Parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate Limiting (SaaS standard to prevent API abuse)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false
});
app.use('/api/', limiter);

// Serve uploads folder static assets (useful for looking up attachments)
const uploadDir = 'uploads/';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

// Route Mountings
app.use('/api', apiRoutes);

// Catch-all 404 Route for unmatched paths
app.use('*', (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Cannot ${req.method} ${req.originalUrl}. Route not registered.`
  });
});

// Central Error Middleware
app.use(errorHandler);

// Global Exception and Rejection Handling to prevent nodemon crashes permanently
process.on('uncaughtException', (err) => {
  console.error('[SERVER UNCAUGHT EXCEPTION]:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[SERVER UNHANDLED REJECTION]:', reason);
});

// Port configuration with fallback
let PORT = parseInt(process.env.PORT, 10) || 5000;
let server;

const startServer = (portToUse) => {
  server = httpServer.listen(portToUse, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${portToUse}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[Port Warning] Port ${portToUse} is in use. Trying port ${portToUse + 1}...`);
      startServer(portToUse + 1);
    } else {
      console.error('[SERVER ERROR]:', err);
    }
  });
};

startServer(PORT);

// Gracefully release port on nodemon restart / shutdown signals
const gracefulShutdown = async (signal) => {
  console.log(`[Server] Received ${signal}. Saving database state & closing HTTP server...`);
  await saveClusterDump();
  if (server) {
    server.close(() => {
      console.log('[Server] HTTP server closed cleanly.');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
};

process.once('SIGUSR2', async () => {
  console.log('[Server] Nodemon restart detected. Saving database state...');
  await saveClusterDump();
  if (server) {
    server.close(() => {
      console.log('[Server] Gracefully closed on nodemon restart.');
      process.kill(process.pid, 'SIGUSR2');
    });
  } else {
    process.kill(process.pid, 'SIGUSR2');
  }
});

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
