import * as admin from "firebase-admin";

// Firebase Admin 초기화 (Cloud Functions 환경에서는 자격증명 자동 설정)
admin.initializeApp();

export { kakaoAuth } from "./kakao-auth";
export { naverAuth } from "./naver-auth";
