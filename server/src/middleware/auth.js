const jwt = require('jsonwebtoken');

const JWT_SECRET = () => process.env.JWT_SECRET || 'rustomjee_cambridge_smart_school_jwt_secret_change_in_prod';

function signToken(payload, expiresIn = '7d') {
  return jwt.sign(payload, JWT_SECRET(), { expiresIn });
}

function verifySchoolToken(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication token required' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET());
    req.auth = decoded;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    verifySchoolToken(req, res, () => {
      if (!req.auth || !allowedRoles.includes(req.auth.role)) {
        return res.status(403).json({ error: `Access denied. Required role: ${allowedRoles.join(' or ')}` });
      }
      return next();
    });
  };
}

module.exports = {
  signToken,
  verifySchoolToken,
  requireRole,
};
