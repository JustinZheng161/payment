import express from 'express';
import { env, validateEnv } from './config/env';
import { SecurityMiddleware } from './middleware/security.middleware';
import { Logger } from './logging/logger';
import paymentRoutes from './routes/payment.routes';

// Validate environment variables
validateEnv();

// Create Express application
const app = express();

// Trust proxy (for rate limiting and IP detection)
app.set('trust proxy', 1);

// Apply global middleware
app.use(SecurityMiddleware.enforceHttps());
app.use(SecurityMiddleware.configureHelmet());
app.use(SecurityMiddleware.configureCors());
app.use(express.json({ limit: '10kb' })); // Limit JSON payload size
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(SecurityMiddleware.securityHeaders());

// Apply routes
app.use('/api', paymentRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Payment Relay Platform API',
    version: '1.0.0',
    documentation: '/api/docs',
    health: '/api/health',
    timestamp: Date.now(),
    requestId: req.headers['x-request-id'] || ''
  });
});

// 404 handler
app.use((req, res) => {
  Logger.warn('Route not found', {
    method: req.method,
    path: req.originalUrl,
    ip: req.ip
  });

  res.status(404).json({
    success: false,
    error: 'Route not found',
    timestamp: Date.now(),
    requestId: req.headers['x-request-id'] || ''
  });
});

// Global error handler
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  Logger.error('Unhandled error', err, {
    method: req.method,
    path: req.originalUrl,
    ip: req.ip,
    requestId: req.headers['x-request-id']
  });

  // Don't leak error details in production
  const errorMessage = env.nodeEnv === 'production' 
    ? 'Internal server error' 
    : err.message;

  res.status(500).json({
    success: false,
    error: errorMessage,
    timestamp: Date.now(),
    requestId: req.headers['x-request-id'] || ''
  });
});

// Start server
const startServer = () => {
  try {
    const server = app.listen(env.port, env.host, () => {
      Logger.info(`Payment Relay Platform started`, {
        port: env.port,
        environment: env.nodeEnv,
        timestamp: new Date().toISOString()
      });

      console.log(`
🚀 Payment Relay Platform is running!
📍 Server: http://${env.host}:${env.port}
🔒 Environment: ${env.nodeEnv}
📋 API Documentation: http://localhost:${env.port}/api/docs
💊 Health Check: http://localhost:${env.port}/api/health
      `);
    });

    // Handle server errors
    server.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') {
        Logger.error(`Port ${env.port} is already in use`);
        process.exit(1);
      } else {
        Logger.error('Server error', error);
        throw error;
      }
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      Logger.info('SIGTERM received, shutting down gracefully');
      server.close(() => {
        Logger.info('Server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      Logger.info('SIGINT received, shutting down gracefully');
      server.close(() => {
        Logger.info('Server closed');
        process.exit(0);
      });
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason: Error) => {
      Logger.error('Unhandled Rejection', reason);
      process.exit(1);
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (error: Error) => {
      Logger.error('Uncaught Exception', error);
      process.exit(1);
    });

  } catch (error) {
    Logger.error('Failed to start server', error as Error);
    process.exit(1);
  }
};

// Start the server
startServer();

export default app;