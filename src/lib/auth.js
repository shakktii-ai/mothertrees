import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { connectDB } from './db.js';
import User from '../models/User.js';

export {
  hashPassword,
  verifyPassword,
  buildTreeScopeFilter,
  buildRangeOrDistrictFilter,
  buildDistrictScopeFilter,
  canApproveUser,
} from './rbac.js';

const COOKIE_NAME = 'mts_session';
const DEFAULT_DEV_SECRET = 'dev-only-mother-tree-seed-secret-change-in-prod';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET || DEFAULT_DEV_SECRET;
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user) {
  return new SignJWT({
    sub: String(user._id),
    role: user.role,
    email: user.email,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecret());
}

export async function verifySessionToken(token) {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return payload;
  } catch {
    return null;
  }
}

export function setSessionCookie(response, token) {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(response) {
  response.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload?.sub) return null;

  await connectDB();
  const user = await User.findById(payload.sub).lean();
  if (!user) return null;
  return user;
}

/**
 * Server-side auth & RBAC guard for API route handlers.
 */
export async function requireAuth({ requireApproved = true, allowedRoles = null } = {}) {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
    };
  }

  if (user.status === 'REJECTED' || user.status === 'INACTIVE') {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: `Account is ${user.status.toLowerCase()}. Contact your supervisor.` },
        { status: 403 }
      ),
    };
  }

  if (requireApproved && user.status !== 'APPROVED') {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Account pending approval. Read-only dashboard access only.' },
        { status: 403 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Insufficient role permissions for this action.' },
        { status: 403 }
      ),
    };
  }

  return { user, errorResponse: null };
}
