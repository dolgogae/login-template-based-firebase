/**
 * Naver OAuth 프록시 Firebase Cloud Function
 *
 * GET /naverAuth/login    → Naver 인증 화면으로 redirect
 * GET /naverAuth/callback → Naver code를 받아 Firebase Custom Token 발급
 *
 * 환경변수 필요 (Firebase Functions 환경변수로 설정):
 *   NAVER_CLIENT_ID
 *   NAVER_CLIENT_SECRET
 *   SITE_URL                (웹 앱 URL, 예: https://your-app.com)
 *   MOBILE_SCHEME           (모바일 딥링크 스킴, 예: logintemplate)
 */

import { onRequest } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";

const NAVER_AUTH_URL = "https://nid.naver.com/oauth2.0/authorize";
const NAVER_TOKEN_URL = "https://nid.naver.com/oauth2.0/token";
const NAVER_USER_URL = "https://openapi.naver.com/v1/nid/me";

export const naverAuth = onRequest({ region: "us-central1" }, async (req, res) => {
  const pathname = req.path;

  // CORS preflight
  if (req.method === "OPTIONS") {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");
    res.status(204).send("");
    return;
  }

  const naverClientId = process.env.NAVER_CLIENT_ID!;
  const naverClientSecret = process.env.NAVER_CLIENT_SECRET!;
  const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";
  const mobileScheme = process.env.MOBILE_SCHEME ?? "logintemplate";

  const functionBaseUrl = `https://${req.hostname}/naverAuth`;
  const callbackUrl = `${functionBaseUrl}/callback`;

  // ── Step 1: 로그인 시작 (/login) ──────────────────────────────────
  if (pathname === "/login" || pathname.endsWith("/login")) {
    const platform = (req.query["platform"] as string) ?? "web";
    const redirectUri = req.query["redirect_uri"] as string | undefined;
    const state = Buffer.from(
      JSON.stringify({ platform, redirectUri, timestamp: Date.now() })
    ).toString("base64");

    const naverAuthUrl = new URL(NAVER_AUTH_URL);
    naverAuthUrl.searchParams.set("response_type", "code");
    naverAuthUrl.searchParams.set("client_id", naverClientId);
    naverAuthUrl.searchParams.set("redirect_uri", callbackUrl);
    naverAuthUrl.searchParams.set("state", state);

    res.redirect(302, naverAuthUrl.toString());
    return;
  }

  // ── Step 2: 콜백 처리 (/callback) ────────────────────────────────
  if (pathname === "/callback" || pathname.endsWith("/callback")) {
    const code = req.query["code"] as string | undefined;
    const stateParam = req.query["state"] as string | undefined;
    const error = req.query["error"] as string | undefined;

    if (error || !code) {
      res.redirect(302, `${siteUrl}/login?error=${encodeURIComponent(error ?? "naver_auth_failed")}`);
      return;
    }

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
      // fallback to web
    }

    // 2-1. Naver code → access_token 교환
    const tokenUrl = new URL(NAVER_TOKEN_URL);
    tokenUrl.searchParams.set("grant_type", "authorization_code");
    tokenUrl.searchParams.set("client_id", naverClientId);
    tokenUrl.searchParams.set("client_secret", naverClientSecret);
    tokenUrl.searchParams.set("code", code);
    tokenUrl.searchParams.set("state", stateParam ?? "");

    const tokenResponse = await fetch(tokenUrl.toString(), {
      headers: {
        "X-Naver-Client-Id": naverClientId,
        "X-Naver-Client-Secret": naverClientSecret,
      },
    });

    if (!tokenResponse.ok) {
      res.redirect(302, `${siteUrl}/login?error=naver_token_failed`);
      return;
    }

    const { access_token: naverAccessToken } = (await tokenResponse.json()) as {
      access_token: string;
    };

    // 2-2. Naver 사용자 정보 조회
    const userResponse = await fetch(NAVER_USER_URL, {
      headers: { Authorization: `Bearer ${naverAccessToken}` },
    });

    if (!userResponse.ok) {
      res.redirect(302, `${siteUrl}/login?error=naver_user_failed`);
      return;
    }

    const naverData = (await userResponse.json()) as {
      resultcode: string;
      message: string;
      response: {
        id: string;
        email?: string;
        name?: string;
        nickname?: string;
        profile_image?: string;
      };
    };

    if (naverData.resultcode !== "00") {
      res.redirect(302, `${siteUrl}/login?error=naver_user_failed`);
      return;
    }

    const naverUser = naverData.response;
    const email = naverUser.email ?? `naver_${naverUser.id}@noemail.local`;
    const displayName = naverUser.name ?? naverUser.nickname ?? "네이버 사용자";
    const photoURL = naverUser.profile_image;

    // 2-3. Firebase Admin으로 사용자 upsert
    const uid = `naver:${naverUser.id}`;

    try {
      await admin.auth().updateUser(uid, { email, displayName, ...(photoURL ? { photoURL } : {}) });
    } catch (updateError: unknown) {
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
    await admin.auth().setCustomUserClaims(uid, { provider: "naver", naver_id: naverUser.id });

    // 2-4. Firebase Custom Token 발급
    const customToken = await admin.auth().createCustomToken(uid, {
      provider: "naver",
    });

    // 2-5. 플랫폼에 따라 적절한 URL로 redirect
    if (platform === "mobile") {
      const deepLinkBase = redirectUri ?? `${mobileScheme}://auth/callback`;
      const mobileUrl = `${deepLinkBase}?customToken=${encodeURIComponent(customToken)}`;
      res.redirect(302, mobileUrl);
      return;
    }

    const webRedirectBase = redirectUri ?? `${siteUrl}/auth/confirm`;
    const webUrl = `${webRedirectBase}?customToken=${encodeURIComponent(customToken)}`;
    res.redirect(302, webUrl);
    return;
  }

  res.status(404).send("Not found");
});
