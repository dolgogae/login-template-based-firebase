"use client";

export function NaverButton() {
  const handleLogin = () => {
    const functionsUrl = process.env.NEXT_PUBLIC_FIREBASE_FUNCTIONS_URL;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const redirectUri = encodeURIComponent(`${siteUrl}/auth/confirm`);
    // Cloud Function으로 redirect → Naver 인증 후 /auth/confirm으로 돌아옴
    window.location.href = `${functionsUrl}/naverAuth/login?platform=web&redirect_uri=${redirectUri}`;
  };

  return (
    <button
      onClick={handleLogin}
      className="flex w-full items-center justify-center gap-3 rounded-lg bg-[#03C75A] px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-green-500"
    >
      <span className="text-lg font-bold leading-none">N</span>
      네이버로 계속하기
    </button>
  );
}
