# Kakao 로그인 설정 가이드

> Firebase Auth는 Kakao를 기본 지원하지 않아 **Cloud Function 프록시** 방식을 사용합니다.
> `docs/cloud-functions.md`에서 동작 원리를 확인하세요.

---

## 1. Kakao Developers 앱 생성

1. [https://developers.kakao.com](https://developers.kakao.com) 에 접속합니다.
2. 우측 상단 **로그인** → Kakao 계정으로 로그인합니다.
3. **내 애플리케이션** → **애플리케이션 추가하기**
4. **앱 이름**, **사업자명** 입력 → **저장**

---

## 2. 플랫폼 등록

### 웹 플랫폼 (웹 앱 사용 시)

1. 생성한 앱 클릭 → **앱 설정** → **플랫폼**
2. **Web 플랫폼 등록** → **사이트 도메인** 입력:
   - 개발: `http://localhost:3000`
   - 프로덕션: `https://your-domain.com`
3. **저장**

### Android / iOS 플랫폼 (모바일 앱 사용 시)

같은 플랫폼 설정 페이지에서:

**Android**:
- **패키지명**: `com.yourcompany.yourapp` (app.json의 `android.package`)
- **마켓 URL**: 선택 입력

**iOS**:
- **번들 ID**: `com.yourcompany.yourapp` (app.json의 `ios.bundleIdentifier`)

---

## 3. 카카오 로그인 활성화

1. **앱 설정** → **카카오 로그인**
2. **활성화 설정** → **ON**
3. **Redirect URI** 추가:

   **개발 (로컬 에뮬레이터)**:
   ```
   http://localhost:5001/[your-project-id]/us-central1/kakaoAuth/callback
   ```

   **프로덕션**:
   ```
   https://us-central1-[your-project-id].cloudfunctions.net/kakaoAuth/callback
   ```

   > Firebase 콘솔에서 Cloud Function의 실제 URL을 확인하세요.
   > **Functions** → 함수 목록 → `kakaoAuth` 트리거 URL

4. **저장**

---

## 4. REST API 키 확인

1. **앱 설정** → **앱 키**
2. **REST API 키** 복사

---

## 5. 동의항목 설정

1. **앱 설정** → **카카오 로그인** → **동의항목**
2. 최소 다음 항목을 필수 동의로 설정:
   - **닉네임** (필수)
   - **프로필 사진** (선택)
   - **카카오계정(이메일)** (선택 → 가능하면 설정)

> Kakao는 이메일을 필수 제공 항목으로 설정하려면 비즈니스 앱으로 전환해야 합니다.
> 개인 앱에서는 이메일이 선택 동의입니다.

---

## 6. 환경변수 설정

**`functions/.env`** (Cloud Functions용):
```bash
KAKAO_REST_API_KEY=your-kakao-rest-api-key
KAKAO_CLIENT_SECRET=your-kakao-client-secret   # 선택 (보안 강화 시)
SITE_URL=https://your-domain.com
MOBILE_SCHEME=yourappscheme
```

> `functions/.env`는 로컬 에뮬레이터 전용입니다.
> 프로덕션에서는 Firebase Console의 **Functions → Configuration**에서 환경변수를 설정합니다.

**`apps/web/.env.local`**:
```bash
NEXT_PUBLIC_AUTH_KAKAO_ENABLED=true
NEXT_PUBLIC_FIREBASE_FUNCTIONS_URL=http://localhost:5001/[your-project-id]/us-central1
# 프로덕션: https://us-central1-[your-project-id].cloudfunctions.net
```

**`apps/mobile/.env`**:
```bash
EXPO_PUBLIC_AUTH_KAKAO_ENABLED=true
EXPO_PUBLIC_FIREBASE_FUNCTIONS_URL=http://localhost:5001/[your-project-id]/us-central1
```

---

## 7. Cloud Functions 환경변수 설정 (프로덕션)

Firebase Console에서 설정:

1. [Firebase Console](https://console.firebase.google.com) → **Functions**
2. 함수 목록에서 **kakaoAuth** → 상세 보기
3. 또는 CLI로 설정:

```bash
firebase functions:config:set \
  kakao.rest_api_key="your-kakao-rest-api-key" \
  kakao.client_secret="your-kakao-client-secret" \
  app.site_url="https://your-domain.com" \
  app.mobile_scheme="yourappscheme"
```

> Firebase Functions v2를 사용하는 경우 `.env.production` 파일을 사용할 수도 있습니다.
> `functions/.env.production` 파일을 만들고 `firebase deploy`시 자동으로 업로드됩니다.

---

## 8. 비즈니스 채널 연결 (선택)

이메일, 생년월일, 성별 등 추가 정보가 필요한 경우:
- **앱 설정** → **비즈니스** → 비즈니스 인증 후 추가 동의항목 활성화 가능

---

## 동작 방식

```
로그인 버튼 클릭
  → Cloud Function (/kakaoAuth/login)
  → 카카오 OAuth 동의 화면
  → 사용자 동의
  → Cloud Function (/kakaoAuth/callback)
      1) code → access_token 교환
      2) 사용자 정보 조회
      3) Firebase 사용자 생성/갱신 (uid: "kakao:{kakao_id}")
      4) Firebase Custom Token 발급
  → redirect (/auth/confirm?customToken=...)
  → signInWithCustomToken(auth, customToken)
  → Firebase 세션 완료
```

자세한 내용: [docs/cloud-functions.md](../cloud-functions.md)
