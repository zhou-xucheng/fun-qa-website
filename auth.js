import { SignJWT, jwtVerify } from 'jose';

const configuredSecret = process.env.JWT_SECRET;
if (!configuredSecret && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET is required in production');
}
if (!configuredSecret) {
  console.warn('[security] JWT_SECRET 未配置，当前仅使用开发环境临时密钥');
}
const SECRET = new TextEncoder().encode(configuredSecret || 'development-only-change-me');
const EXPIRES = process.env.JWT_EXPIRES_IN || '7d';

export async function signToken(payload) {
  return new SignJWT(payload).setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt().setExpirationTime(EXPIRES).sign(SECRET);
}

export async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return payload;
  } catch { return null; }
}

export async function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ success: false, message: '请先登录' });
  const payload = await verifyToken(auth.slice(7));
  if (!payload) return res.status(401).json({ success: false, message: '登录已过期' });
  req.auth = payload;
  next();
}

// 可选认证：有token就解析，没有也继续
export async function optionalAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    const payload = await verifyToken(auth.slice(7));
    if (payload) req.auth = payload;
  }
  next();
}
