/**
 * Global error handling middleware
 * Catches errors from routes and returns appropriate HTTP responses
 */

/**
 * Error handler middleware
 * @param {Error} err - Error object
 * @param {Request} req - Express request
 * @param {Response} res - Express response
 * @param {Function} next - Next middleware function
 */
export function errorHandler(err, req, res, next) {
  // Log error for debugging
  console.error('Error:', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });

  // Default error response
  let statusCode = 500;
  let message = 'Internal server error';

  // Handle specific error types
  if (err.message.includes('not found')) {
    statusCode = 404;
    message = err.message;
  } else if (err.message.includes('validation') || 
             err.message.includes('required') ||
             err.message.includes('invalid') ||
             err.message.includes('cannot') ||
             err.message.includes('must') ||
             err.message.includes('exceeds')) {
    statusCode = 400;
    message = err.message;
  } else if (err.message.includes('already exists') ||
             err.message.includes('duplicate')) {
    statusCode = 409;
    message = err.message;
  } else if (err.message.includes('unauthorized') ||
             err.message.includes('authentication') ||
             err.message.includes('token')) {
    statusCode = 401;
    message = err.message;
  } else if (err.message.includes('forbidden') ||
             err.message.includes('permission')) {
    statusCode = 403;
    message = err.message;
  } else if (err.message.includes('rate limit')) {
    statusCode = 429;
    message = err.message;
  } else if (err.message.includes('unavailable') ||
             err.message.includes('provider')) {
    statusCode = 502;
    message = err.message;
  } else if (err.message.includes('timeout') ||
             err.message.includes('connection')) {
    statusCode = 503;
    message = 'Service temporarily unavailable';
  }

  // Send error response
  res.status(statusCode).json({
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
}

/**
 * Async route handler wrapper
 * Catches async errors and passes them to error handler
 * @param {Function} fn - Async route handler function
 * @returns {Function} - Wrapped route handler
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
