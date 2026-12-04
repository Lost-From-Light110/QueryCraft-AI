import { maskMongoUri } from '../config/db.js';

/**
 * Handles unmatched API routes with a structured 404 response.
 */
export function notFoundHandler(req, res, next) {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found.`,
    },
  });
}

/**
 * Centralized Express error handler.
 * Sanitizes any accidental MongoDB URIs and hides internal stack traces in production.
 */
export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || err.status || 500;
  const rawMessage = err.message || 'Internal server error';
  const safeMessage = maskMongoUri(rawMessage);

  if (process.env.NODE_ENV !== 'test') {
    console.error(`[Error] ${statusCode} - ${safeMessage}`);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: err.code || (statusCode >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
      message:
        statusCode >= 500 && process.env.NODE_ENV === 'production'
          ? 'An unexpected server error occurred.'
          : safeMessage,
    },
  });
}
