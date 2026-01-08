import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB, isDBConnected } from './config/db.js';
import { startLogCleanupScheduler } from './services/logCleanup.js';
import { rateLimiter, authRateLimiter } from './middleware/rateLimiter.js';
import authRoutes from './routes/auth.js';
import inventoryRoutes from './routes/inventory.js';
import issuedRoutes from './routes/issued.js';
import damagedRoutes from './routes/damaged.js';
import requestsRoutes from './routes/requests.js';
import studentsRoutes from './routes/students.js';
import logsRoutes from './routes/logs.js';
import feedbackRoutes from './routes/feedback.js';
import reportsRoutes from './routes/reports.js';
import notificationsRoutes from './routes/notifications.js';
import purchasesRoutes from './routes/purchases.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Apply global rate limiter (100 requests/minute per IP)
app.use(rateLimiter);

// Database connection check middleware
app.use((req, res, next) => {
  // Skip health check endpoint
  if (req.path === '/api/health') {
    return next();
  }
  
  // Check if database is connected
  if (!isDBConnected()) {
    return res.status(503).json({ 
      error: 'Database connection unavailable',
      message: 'The server is temporarily unable to handle your request. Please try again in a moment.',
      code: 'DB_UNAVAILABLE'
    });
  }
  next();
});

// Routes
app.use('/api/auth', authRateLimiter, authRoutes); // Stricter rate limit for auth
app.use('/api/inventory', inventoryRoutes);
app.use('/api/issued', issuedRoutes);
app.use('/api/damaged', damagedRoutes);
app.use('/api/requests', requestsRoutes);
app.use('/api/students', studentsRoutes);
app.use('/api/logs', logsRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/purchases', purchasesRoutes);

// Health check
app.get('/api/health', (req, res) => {
  const dbStatus = isDBConnected() ? 'connected' : 'disconnected';
  res.json({ 
    status: 'ok', 
    message: 'Sports Inventory API is running',
    database: dbStatus,
    timestamp: new Date().toISOString()
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error('Global error handler:', error);
  
  // Handle database connection errors
  if (error.code === 'DB_NOT_INITIALIZED' || error.code === 'DB_UNAVAILABLE') {
    return res.status(503).json({
      error: 'Database unavailable',
      message: 'The server is experiencing database connectivity issues. Please try again later.',
      code: error.code
    });
  }
  
  // Handle other errors
  res.status(500).json({
    error: error.message || 'Internal server error',
    code: error.code || 'INTERNAL_ERROR'
  });
});

// Graceful shutdown handler
process.on('SIGINT', async () => {
  console.log('\nReceived SIGINT, shutting down gracefully...');
  const { closeDB } = await import('./config/db.js');
  await closeDB();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\nReceived SIGTERM, shutting down gracefully...');
  const { closeDB } = await import('./config/db.js');
  await closeDB();
  process.exit(0);
});

// Start server
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Health check available at http://localhost:${PORT}/api/health`);
    
    // Start automatic log cleanup scheduler
    startLogCleanupScheduler();
  });
}).catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
