# Apple 로그인 설정 가이드

Apple 로그인은 **Apple Developer Program 계정** ($99/년)이 필요합니다.
웹은 Firebase Console + Apple Developer 설정이 필요하고, 모바일(iOS)은 `expo-apple-authentication` 라이브러리를 사용합니다.

---

## 1. Apple Developer에서 App ID 설정

### 1-1. App ID 생성 (모바일 앱이 있는 경우)

1. [Apple Developer](https://developer.apple.com) → **Certificates, Identifiers & Profiles**
2. 좌측 **Identifiers** → **+** 버튼
3. **App IDs** 선택 → **Continue**
4. **App** 선택 → **Continue**
5. **Description**: 앱 이름 입력
6. **Bundle ID**: `com.yourcompany.yourapp` 입력 (Explicit)
7. **Capabilities** 목록에서 **Sign In with Apple** 체크
8. **Continue** → **Register**

---

## 2. Apple Developer에서 Services ID 생성 (웹 앱)

웹에서 Apple 로그인을 사용하려면 Services ID가 필요합니다.

### 2-1. Services ID 생성

1. **Identifiers** → **+** 버튼
2. **Services IDs** 선택 → **Continue**
3. **Description**: `My App Web` (설명용)
4. **Identifier**: `com.yourcompany.yourapp.web` (App ID와 **다른** 값으로 설정)
5. **Continue** → **Register**

### 2-2. Services ID에 Sign In with Apple 설정

1. 생성된 Services ID 클릭
2. **Sign In with Apple** 체크 → **Configure** 클릭
3. **Primary App ID**: 위에서 만든 App ID 선택
4. **Domains and Subdomains**: Firebase Auth 도메인 입력
   ```
   your-project.firebaseapp.com
   ```
5. **Return URLs**: Firebase Auth 콜백 URL 입력
   ```
   https://your-project.firebaseapp.com/__/auth/handler
   ```
6. **Save** → **Done** → **Save**

---

## 3. Apple Developer에서 Private Key 생성

Firebase가 Apple과 통신하는 데 사용하는 키입니다.

1. 좌측 **Keys** → **+** 버튼
2. **Key Name**: `Firebase Sign In with Apple` (설명용)
3. **Sign In with Apple** 체크 → **Configure**
4. **Primary App ID**: 위에서 만든 App ID 선택 → **Save**
5. **Continue** → **Register**
6. **Download** 클릭 → `.p8` 파일 저장 (다시 다운로드 불가)
7. **Key ID** 기록

---

## 4. Firebase Console에서 Apple 로그인 활성화

1. [Firebase Console](https://console.firebase.google.com) → 프로젝트 선택
2. **Authentication** → **Sign-in method** → **Apple** 클릭
3. **사용 설정** 토글 ON
4. **OAuth 코드 흐름 구성** 섹션에서:
   - **Services ID**: `com.yourcompany.yourapp.web` (위에서 생성)
   - **Apple Team ID**: Apple Developer 우측 상단 계정명 옆 Team ID (10자리)
   - **Key ID**: 위에서 생성한 Key ID
   - **Private Key**: `.p8` 파일 내용 붙여넣기 (`-----BEGIN PRIVATE KEY-----` 포함)
5. **저장**

---

## 5. 환경변수 설정

**`apps/web/.env.local`**:
```bash
NEXT_PUBLIC_AUTH_APPLE_ENABLED=true
```

**`apps/mobile/.env`**:
```bash
EXPO_PUBLIC_AUTH_APPLE_ENABLED=true
```

> Apple 로그인은 Firebase 설정 자체로 동작하므로 별도의 API 키 환경변수가 없습니다.

---

## 6. iOS 앱 설정 (`app.json`)

`apps/mobile/app.json`에 Sign In with Apple capability가 설정되어 있는지 확인합니다:

```json
{
  "expo": {
    "ios": {
      "bundleIdentifier": "com.yourcompany.yourapp",
      "usesAppleSignIn": true
    },
    "plugins": [
      "expo-apple-authentication"
    ]
  }
}
```

---

## 동작 방식

### 웹

```
Apple 로그인 버튼 클릭
  → signInWithPopup(OAuthProvider('apple.com'))
  → Apple 로그인 팝업
  → result.user.getIdToken()
  → POST /api/auth/session { idToken }
  → Firebase Admin createSessionCookie(__session 쿠키 설정)
  → /dashboard로 이동
```

### 모바일 (iOS 전용)

```
Apple 로그인 버튼 클릭 (iOS에서만 표시)
  → expo-apple-authentication signInAsync()
  → identityToken 획득
  → OAuthProvider('apple.com').credential({ idToken: identityToken })
  → signInWithCredential(auth, credential)
  → Firebase 세션 자동 관리 (AsyncStorage)
```

> Apple 로그인 버튼은 iOS에서만 표시됩니다. Android에서는 자동으로 숨겨집니다.

---

## 주의사항

- **Sign In with Apple은 App Store 필수**: iOS 앱에서 다른 소셜 로그인(Google 등)을 제공한다면, Apple 로그인도 반드시 함께 제공해야 합니다 (App Store 정책).
- `.p8` 파일은 Apple Developer에서 한 번만 다운로드 가능합니다. 분실 시 새 키를 생성해야 합니다.
- Services ID (`Identifier`)는 Bundle ID와 **다른 값**을 사용해야 합니다.
