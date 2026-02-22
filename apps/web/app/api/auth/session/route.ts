/**
 * Firebase 세션 쿠키 관리 API
 *
 * POST: ID 토큰으로 세션 쿠키 생성 (로그인)
 * DELETE: 세션 쿠키 삭제 (로그아웃)
 */

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSessionCookie } from "@/lib/firebase/admin";

export async function POST(request: Request) {
  const body = await request.json() as { idToken?: string };
  const { idToken } = body;

  if (!idToken) {
    return NextResponse.json({ error: "Missing idToken" }, { status: 400 });
  }

  try {
    const sessionCookie = await createSessionCookie(idToken);
    const cookieStore = await cookies();

    cookieStore.set("__session", sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 5, // 5 days
      path: "/",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Session creation error:", error);
    return NextResponse.json({ error: "Failed to create session" }, { status: 401 });
  }
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete("__session");
  return NextResponse.json({ success: true });
}
