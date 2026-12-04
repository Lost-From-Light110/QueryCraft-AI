import 'dotenv/config';
import dns from 'node:dns';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { connectAppDb, getAppDbStatus, closeAllConnections } from './config/db.js';
import { sessionMiddleware } from './middleware/sessionMiddleware.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import connectionRoutes from './routes/connectionRoutes.js';
import schemaRoutes from './routes/schemaRoutes.js';
import queryRoutes from './routes/queryRoutes.js';

// Optional: override Node's DNS resolvers (needed when the OS-provided resolver list
// is unusable by Node, which breaks mongodb+srv:// SRV lookups).
if (process.env.DNS_SERVERS?.trim()) {
  const servers = process.env.DNS_SERVERS.split(',').map((s) => s.trim()).filter(Boolean);
  try {
    dns.setServers(servers);
    console.log(`[DNS] Using custom DNS servers: ${servers.join(', ')}`);
  } catch (err) {
    console.warn(`[DNS] Invalid DNS_SERVERS value ignored: ${err.message}`);
  }
}

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Core middleware
app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use('/api', apiRateLimiter);
app.use('/api', sessionMiddleware);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'QueryCraft AI API',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      appDb: getAppDbStatus(),
    },
  });
});

// API Routes
app.use('/api/database', connectionRoutes);
app.use('/api/database', schemaRoutes);
app.use('/api/query', queryRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Start server
let server;
async function startServer() {
  await connectAppDb();
  server = app.listen(PORT, () => {
    console.log(`[Server] QueryCraft AI backend listening on http://localhost:${PORT}`);
  });
}

async function shutdown(signal) {
  console.log(`\n[Server] Received ${signal}. Closing connections...`);
  await closeAllConnections();
  if (server) {
    server.close(() => {
      console.log('[Server] HTTP server closed.');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
