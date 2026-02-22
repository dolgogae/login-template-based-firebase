# Google 로그인 설정 가이드

Firebase Auth는 Google 로그인을 기본 지원합니다.
Firebase Console에서 활성화하면 Google Cloud OAuth 클라이언트가 자동으로 생성됩니다.

---

## 1. Firebase Console에서 Google 로그인 활성화

1. [Firebase Console](https://console.firebase.google.com) → 프로젝트 선택
2. 좌측 메뉴 **Authentication** → **Sign-in method** 탭
3. **Google** 클릭 → **사용 설정** 토글 ON
4. **프로젝트 지원 이메일** 선택 (본인 이메일)
5. **저장**

---

## 2. Web 앱 설정

### Firebase 앱 등록 (최초 1회)

1. Firebase Console → **프로젝트 설정** (톱니바퀴 아이콘)
2. **내 앱** → **웹** (`</>`) 아이콘 클릭
3. 앱 닉네임 입력 (예: `my-app-web`) → **앱 등록**
4. 표시된 `firebaseConfig` 값을 복사합니다:
   ```js
   const firebaseConfig = {
     apiKey: "...",
     authDomain: "...",
     projectId: "...",
     storageBucket: "...",
     messagingSenderId: "...",
     appId: "..."
   };
   ```

### 승인된 도메인 추가

Firebase Console → **Authentication** → **Settings** → **승인된 도메인**:
- 로컬: `localhost` (기본 포함)
- 프로덕션: 배포 도메인 추가 (예: `your-domain.com`)

### 환경변수 설정

`apps/web/.env.local`:
```bash
NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789:web:abc...

NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

---

## 3. Android 앱 설정

### Firebase 앱 등록

1. Firebase Console → **프로젝트 설정** → **내 앱** → **Android** 아이콘
2. **Android 패키지 이름** 입력 (예: `com.yourcompany.yourapp`)
   - `apps/mobile/app.json`의 `android.package` 값과 동일해야 합니다
3. **앱 닉네임** 입력 (선택)
4. **디버그 서명 인증서 SHA-1** 입력 (Google 로그인에 필수)

### SHA-1 지문 확인

```bash
# 디버그 키스토어 (개발용)
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android

# 릴리즈 키스토어 (프로덕션용)
keytool -list -v -keystore /path/to/release.keystore -alias your-alias
```

출력에서 `SHA1:` 값을 복사해서 Firebase Console에 입력합니다.

> **중요**: EAS Build를 사용한다면 `eas credentials` 명령으로 EAS의 키스토어 SHA-1도 추가해야 합니다.

5. **앱 등록** 클릭
6. `google-services.json` 다운로드 → `apps/mobile/google-services.json`에 저장

### 환경변수 설정

`apps/mobile/.env`:
```bash
EXPO_PUBLIC_FIREBASE_API_KEY=AIza...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
EXPO_PUBLIC_FIREBASE_APP_ID=1:123456789:android:abc...

EXPO_PUBLIC_AUTH_GOOGLE_ENABLED=true
EXPO_PUBLIC_APP_SCHEME=yourappscheme
```

---

## 4. iOS 앱 설정

### Firebase 앱 등록

1. Firebase Console → **프로젝트 설정** → **내 앱** → **Apple** 아이콘
2. **Apple 번들 ID** 입력 (예: `com.yourcompany.yourapp`)
   - `apps/mobile/app.json`의 `ios.bundleIdentifier` 값과 동일해야 합니다
3. **앱 닉네임** 입력 (선택)
4. **앱 등록** 클릭
5. `GoogleService-Info.plist` 다운로드 → `apps/mobile/GoogleService-Info.plist`에 저장

> iOS는 `EXPO_PUBLIC_FIREBASE_APP_ID`를 iOS 앱의 App ID로 설정합니다.
> Android와 iOS를 모두 지원한다면 별도의 env var가 필요합니다. (`apps/mobile/.env` 참고)

---

## 5. Google Cloud Console 추가 설정 (선택)

Firebase Console이 자동으로 OAuth 2.0 클라이언트를 생성하지만, 필요시 직접 확인하거나 수정할 수 있습니다.

1. [Google Cloud Console](https://console.cloud.google.com) → Firebase 프로젝트 선택
2. **API 및 서비스** → **사용자 인증 정보**
3. OAuth 2.0 클라이언트 목록에서 Firebase가 생성한 클라이언트 확인

---

## 동작 방식

### 웹

```
Google 로그인 버튼 클릭
  → signInWithPopup(GoogleAuthProvider)
  → Google 계정 선택 팝업
  → result.user.getIdToken()
  → POST /api/auth/session { idToken }
  → Firebase Admin createSessionCookie(__session 쿠키 설정)
  → /dashboard로 이동
```

### 모바일

```
Google 로그인 버튼 클릭
  → expo-auth-session으로 Google OAuth
  → id_token 획득
  → GoogleAuthProvider.credential(id_token)
  → signInWithCredential(auth, credential)
  → Firebase 세션 자동 관리 (AsyncStorage)
```
