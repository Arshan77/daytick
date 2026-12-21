import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/LoginForm";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ registered?: string; deleted?: string }> }) {
  if (await getSession()) redirect("/today");
  const sp = await searchParams;
  return (
    <AuthShell mode="login">
      <LoginForm registered={sp.registered === "1"} deleted={sp.deleted === "1"} />
    </AuthShell>
  );
}
