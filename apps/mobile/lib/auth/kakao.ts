/**
 * Kakao OAuth - Firebase Cloud Function 프록시를 통해 처리
 * 브라우저로 Kakao 인증 → 딥링크로 앱으로 돌아옴 → Firebase Custom Token으로 세션 처리
 */

import * as WebBrowser from "expo-web-browser";
import { getAuth, signInWithCustomToken } from "firebase/auth";
import { getFirebaseApp } from "../firebase/client";

WebBrowser.maybeCompleteAuthSession();

export async function signInWithKakao() {
  const functionsUrl = process.env.EXPO_PUBLIC_FIREBASE_FUNCTIONS_URL;
  const redirectScheme = process.env.EXPO_PUBLIC_APP_SCHEME ?? "logintemplate";

  // Cloud Function 로그인 URL (platform=mobile 파라미터로 딥링크 redirect 요청)
  const kakaoLoginUrl = `${functionsUrl}/kakaoAuth/login?platform=mobile&redirect_uri=${redirectScheme}://auth/callback`;

  // 인앱 브라우저로 Kakao 인증 페이지 열기
  const result = await WebBrowser.openAuthSessionAsync(
    kakaoLoginUrl,
    `${redirectScheme}://auth/callback`
  );

  if (result.type === "success" && result.url) {
    // Cloud Function이 redirect한 URL에서 customToken 추출
    const url = new URL(result.url);
    const customToken = url.searchParams.get("customToken");

    if (customToken) {
      const auth = getAuth(getFirebaseApp());
      await signInWithCustomToken(auth, customToken);
    }
  }
}
