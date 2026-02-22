"use client";

/**
 * Kakao / Naver Firebase Custom Token 처리 페이지
 *
 * Cloud Function이 OAuth 완료 후 이 페이지로 customToken을 redirect합니다.
 * signInWithCustomToken → ID 토큰 발급 → 세션 쿠키 생성 → 대시보드로 이동
 */

import { useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getFirebaseApp } from "@/lib/firebase/client";
import { getAuth, signInWithCustomToken } from "firebase/auth";

function AuthConfirmContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const customToken = searchParams.get("customToken");
    const error = searchParams.get("error");

    if (error) {
      router.replace(`/login?error=${encodeURIComponent(error)}`);
      return;
    }

    if (!customToken) {
      router.replace("/login?error=auth_failed");
      return;
    }

    const auth = getAuth(getFirebaseApp());

    signInWithCustomToken(auth, customToken)
      .then(async (result) => {
        const idToken = await result.user.getIdToken();

        await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        });

        router.replace("/dashboard");
      })
      .catch((err) => {
        console.error("Custom token sign-in error:", err);
        router.replace("/login?error=auth_failed");
      });
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-gray-900 mx-auto" />
        <p className="text-sm text-gray-500">로그인 처리 중...</p>
      </div>
    </main>
  );
}

export default function AuthConfirmPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-gray-50">
          <p className="text-sm text-gray-500">로딩 중...</p>
        </main>
      }
    >
      <AuthConfirmContent />
    </Suspense>
  );
}
