const { verifyToken } = require('../utils/jwt');

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';

  if (!token) {
    return res.status(401).json({ status: 'Error', message: 'No token provided' });
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ status: 'Error', message: 'Invalid or expired token' });
  }

  req.user = decoded;
  next();
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(403).json({ status: 'Error', message: 'Access denied' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ status: 'Error', message: 'Insufficient permissions' });
    }
    next();
  };
}

module.exports = { authenticate, authorize };