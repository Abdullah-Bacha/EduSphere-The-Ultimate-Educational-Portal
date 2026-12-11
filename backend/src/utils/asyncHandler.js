// Express 4 does not forward rejected promises to the error handler.
// Wrap async route handlers with this so thrown errors reach errorHandler.
export const asyncHandler = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);
