import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/security/session';

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith('/api/admin')) {
    const cookieToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (cookieToken) {
      const claims = await verifySessionToken(cookieToken);
      if (claims?.role === 'admin') {
        return NextResponse.next();
      }
      if (claims) {
        return NextResponse.json(
          { ok: false, message: 'Admin privileges are required for this action.' },
          { status: 403 }
        );
      }
    }

    const authHeader = request.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ') && authHeader.length > 20) {
      // Cryptographic Firebase ID token verification runs inside each /api/admin handler via verifyAdminRequest()
      return NextResponse.next();
    }

    return NextResponse.json(
      { ok: false, message: 'Admin authentication required.' },
      { status: 401 }
    );
  }

  if (pathname.startsWith('/admin')) {
    const cookieToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const claims = await verifySessionToken(cookieToken);
    if (!claims) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    if (claims.role !== 'admin') {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith('/dashboard')) {
    const cookieToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const claims = await verifySessionToken(cookieToken);
    if (!claims) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/dashboard/:path*', '/api/admin/:path*'],
};
