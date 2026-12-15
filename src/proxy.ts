import { NextResponse, type NextRequest } from 'next/server';

// Optimistic check only: no cookie means definitely signed out. Real validation
// happens in requireUser() in every page and Server Action.
export function proxy(request: NextRequest) {
	if (!request.cookies.has('session')) {
		return NextResponse.redirect(new URL('/login', request.url));
	}
	return NextResponse.next();
}

export const config = {
	matcher: ['/((?!login|register|forgot|reset|_next|favicon|icon|apple-icon|manifest|robots).*)']
};
