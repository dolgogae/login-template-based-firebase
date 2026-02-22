import { NextResponse, type NextRequest } from "next/server";

/**
 * Firebase 세션 쿠키 기반 인증 미들웨어
 *
 * 미들웨어는 Edge Runtime에서 동작하므로 firebase-admin을 직접 사용할 수 없습니다.
 * 쿠키 존재 여부로 빠른 체크를 하고, 실제 토큰 검증은 서버 컴포넌트/페이지에서 수행합니다.
 */
export async function middleware(request: NextRequest) {
  const sessionCookie = request.cookies.get("__session")?.value;
  const pathname = request.nextUrl.pathname;

  // 보호된 경로 접근 시 비로그인 → 로그인 페이지로
  if (!sessionCookie && pathname.startsWith("/dashboard")) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 이미 로그인된 상태에서 로그인 페이지 접근 → 대시보드로
  if (sessionCookie && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * 다음 경로를 제외한 모든 요청에 미들웨어 적용:
     * - _next/static (정적 파일)
     * - _next/image (이미지 최적화)
     * - favicon.ico
     * - api/auth/* (세션 생성/삭제 API)
     * - auth/confirm (Kakao/Naver 커스텀 토큰 처리 페이지)
     */
    "/((?!_next/static|_next/image|favicon.ico|api/auth|auth/confirm).*)",
  ],
};
