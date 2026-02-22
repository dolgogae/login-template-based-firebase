import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/firebase/admin";

export default async function HomePage() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("__session")?.value;

  if (sessionCookie) {
    const decodedClaims = await verifySession(sessionCookie);
    if (decodedClaims) {
      redirect("/dashboard");
    }
  }

  redirect("/login");
}
