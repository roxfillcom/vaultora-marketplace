import { LoginClient } from "@/components/auth/LoginClient";

export default function LoginPage() {
  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );

  return (
    <div className="min-h-screen bg-[#070B14] flex items-center justify-center px-4 py-12">
      <LoginClient googleEnabled={googleEnabled} />
    </div>
  );
}
