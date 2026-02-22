import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { getFirebaseApp } from "../lib/firebase/client";

export function useSession() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const auth = getAuth(getFirebaseApp());

    // Firebase Auth 상태 변경 구독 (Supabase의 onAuthStateChange와 동일한 역할)
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser: User | null) => {
      setUser(firebaseUser);
      setIsLoading(false);
    });

    return unsubscribe;
  }, []);

  // Supabase의 session 객체와 유사한 형태로 반환 (기존 코드 호환성)
  return { user, isLoading, session: user ? { user } : null };
}
