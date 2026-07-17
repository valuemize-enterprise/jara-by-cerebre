import Link from "next/link";
import { AssemblyMark } from "@/components/ui/AssemblyMark";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-ink-800 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute inset-0 bg-grid-fade" />
        <Link href="/" className="relative z-10 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brass">
            <span className="font-display text-[13px] font-bold text-ink-900">J</span>
          </div>
          <span className="font-display text-[15px] font-semibold text-white">
            JARA <span className="font-normal text-white/50">by Cerebre</span>
          </span>
        </Link>

        <div className="relative z-10">
          <AssemblyMark className="w-full max-w-sm" />
        </div>

        <blockquote className="relative z-10 max-w-sm text-[14.5px] leading-relaxed text-white/60">
          &ldquo;Every send is composed from approved blocks, checked against
          your brand, and logged the moment it leaves.&rdquo;
        </blockquote>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center bg-paper px-6 py-16">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-900">
                <span className="font-display text-[13px] font-bold text-brass">J</span>
              </div>
              <span className="font-display text-[15px] font-semibold text-ink-900">
                JARA <span className="font-normal text-mist-500">by Cerebre</span>
              </span>
            </Link>
          </div>

          <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
            Sign in
          </h1>
          <p className="mt-2 text-[13.5px] text-mist-700">
            Welcome back — pick up right where your team left off.
          </p>

          <div className="mt-8">
            <LoginForm />
          </div>
        </div>
      </div>
    </main>
  );
}
