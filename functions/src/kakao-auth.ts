/**
 * Kakao OAuth 프록시 Firebase Cloud Function
 *
 * GET /kakaoAuth/login   → Kakao 인증 화면으로 redirect
 * GET /kakaoAuth/callback → Kakao code를 받아 Firebase Custom Token 발급
 *
 * 환경변수 필요 (Firebase Functions 환경변수로 설정):
 *   KAKAO_REST_API_KEY
 *   KAKAO_CLIENT_SECRET     (선택 - Client Secret 사용 시)
 *   SITE_URL                (웹 앱 URL, 예: https://your-app.com)
 *   MOBILE_SCHEME           (모바일 딥링크 스킴, 예: logintemplate)
 */

import { onRequest } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";

const KAKAO_AUTH_URL = "https://kauth.kakao.com/oauth/authorize";
const KAKAO_TOKEN_URL = "https://kauth.kakao.com/oauth/token";
const KAKAO_USER_URL = "https://kapi.kakao.com/v2/user/me";

export const kakaoAuth = onRequest({ region: "us-central1" }, async (req, res) => {
  const pathname = req.path;

  // CORS preflight
  if (req.method === "OPTIONS") {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");
    res.status(204).send("");
    return;
  }

  const kakaoClientId = process.env.KAKAO_REST_API_KEY!;
  const kakaoClientSecret = process.env.KAKAO_CLIENT_SECRET ?? "";
  const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";
  const mobileScheme = process.env.MOBILE_SCHEME ?? "logintemplate";

  // Cloud Function 자체 URL (콜백 URL로 사용)
  const functionBaseUrl = `https://${req.hostname}/kakaoAuth`;
  const callbackUrl = `${functionBaseUrl}/callback`;

  // ── Step 1: 로그인 시작 (/login) ──────────────────────────────────
  if (pathname === "/login" || pathname.endsWith("/login")) {
    const platform = (req.query["platform"] as string) ?? "web";
    const redirectUri = req.query["redirect_uri"] as string | undefined;
    const state = Buffer.from(
      JSON.stringify({ platform, redirectUri, timestamp: Date.now() })
    ).toString("base64");

    const kakaoAuthUrl = new URL(KAKAO_AUTH_URL);
    kakaoAuthUrl.searchParams.set("client_id", kakaoClientId);
    kakaoAuthUrl.searchParams.set("redirect_uri", callbackUrl);
    kakaoAuthUrl.searchParams.set("response_type", "code");
    kakaoAuthUrl.searchParams.set("scope", "account_email profile_nickname profile_image");
    kakaoAuthUrl.searchParams.set("state", state);

    res.redirect(302, kakaoAuthUrl.toString());
    return;
  }

  // ── Step 2: 콜백 처리 (/callback) ────────────────────────────────
  if (pathname === "/callback" || pathname.endsWith("/callback")) {
    const code = req.query["code"] as string | undefined;
    const stateParam = req.query["state"] as string | undefined;
    const error = req.query["error"] as string | undefined;

    if (error || !code) {
      res.redirect(302, `${siteUrl}/login?error=${encodeURIComponent(error ?? "kakao_auth_failed")}`);
      return;
    }

    // state에서 platform, redirectUri 추출
    let platform = "web";
    let redirectUri: string | undefined;
    try {
      const stateData = JSON.parse(Buffer.from(stateParam ?? "", "base64").toString()) as {
        platform?: string;
        redirectUri?: string;
      };
      platform = stateData.platform ?? "web";
      redirectUri = stateData.redirectUri;
    } catch {
      // state 파싱 실패 시 web으로 fallback
    }

    // 2-1. Kakao code → access_token 교환
    const tokenResponse = await fetch(KAKAO_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: kakaoClientId,
        client_secret: kakaoClientSecret,
        redirect_uri: callbackUrl,
        code,
      }),
    });

    if (!tokenResponse.ok) {
      const err = await tokenResponse.text();
      console.error("Kakao token error:", err);
      res.redirect(302, `${siteUrl}/login?error=kakao_token_failed`);
      return;
    }

    const { access_token: kakaoAccessToken } = (await tokenResponse.json()) as {
      access_token: string;
    };

    // 2-2. Kakao 사용자 정보 조회
    const userResponse = await fetch(KAKAO_USER_URL, {
      headers: { Authorization: `Bearer ${kakaoAccessToken}` },
    });

    if (!userResponse.ok) {
      res.redirect(302, `${siteUrl}/login?error=kakao_user_failed`);
      return;
    }

    const kakaoUser = (await userResponse.json()) as {
      id: number;
      kakao_account?: {
        email?: string;
        profile?: {
          nickname?: string;
          profile_image_url?: string;
        };
      };
    };

    // 이메일이 없는 경우 임시 이메일 생성
    const email = kakaoUser.kakao_account?.email ?? `kakao_${kakaoUser.id}@noemail.local`;
    const displayName = kakaoUser.kakao_account?.profile?.nickname ?? "카카오 사용자";
    const photoURL = kakaoUser.kakao_account?.profile?.profile_image_url;

    // 2-3. Firebase Admin으로 사용자 upsert
    const uid = `kakao:${kakaoUser.id}`;

    try {
      await admin.auth().updateUser(uid, { email, displayName, ...(photoURL ? { photoURL } : {}) });
    } catch (updateError: unknown) {
      // 사용자가 없으면 생성
      if ((updateError as { code?: string }).code === "auth/user-not-found") {
        await admin.auth().createUser({
          uid,
          email,
          displayName,
          ...(photoURL ? { photoURL } : {}),
          emailVerified: true,
        });
      } else {
        console.error("Firebase user upsert error:", updateError);
        res.redirect(302, `${siteUrl}/login?error=user_creation_failed`);
        return;
      }
    }

    // provider 정보를 custom claim으로 저장
    await admin.auth().setCustomUserClaims(uid, { provider: "kakao", kakao_id: kakaoUser.id });

    // 2-4. Firebase Custom Token 발급 (Supabase 매직링크 대신 사용)
    const customToken = await admin.auth().createCustomToken(uid, {
      provider: "kakao",
    });

    // 2-5. 플랫폼에 따라 적절한 URL로 redirect
    if (platform === "mobile") {
      const deepLinkBase = redirectUri ?? `${mobileScheme}://auth/callback`;
      const mobileUrl = `${deepLinkBase}?customToken=${encodeURIComponent(customToken)}`;
      res.redirect(302, mobileUrl);
      return;
    }

    // 웹: /auth/confirm 페이지로 customToken 전달
    const webRedirectBase = redirectUri ?? `${siteUrl}/auth/confirm`;
    const webUrl = `${webRedirectBase}?customToken=${encodeURIComponent(customToken)}`;
    res.redirect(302, webUrl);
    return;
  }

  res.status(404).send("Not found");
});
