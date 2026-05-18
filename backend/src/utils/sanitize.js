/**
 * Strip any HTML tags from a string input to prevent XSS.
 * All queries go through Prisma (parameterized), so SQL injection is not a concern here.
 */
function sanitizeString(value) {
  if (typeof value !== 'string') return value;
  return value.replace(/<[^>]*>/g, '').trim();
}

function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      result[key] = sanitizeString(value);
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      result[key] = sanitizeObject(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

function sanitizeMiddleware(req, _res, next) {
  if (req.body) req.body = sanitizeObject(req.body);
  next();
}

module.exports = { sanitizeString, sanitizeObject, sanitizeMiddleware };
