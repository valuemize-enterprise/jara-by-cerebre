import { Badge } from "@/components/ui/Badge";
import { IconBell, IconSparkles } from "@/components/ui/icons";
import { signOut } from "@/auth";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function Topbar({
  workspaceName,
  tierName,
  userName,
  aiUsed,
  aiQuota,
}: {
  workspaceName: string;
  tierName: string;
  userName: string;
  aiUsed: number;
  aiQuota: number;
}) {
  return (
    <header className="flex h-16 flex-shrink-0 items-center justify-between border-b border-mist-300/25 bg-white/80 px-7 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <span className="font-display text-[15px] font-semibold text-ink-900">
          {workspaceName}
        </span>
        <Badge tone="brass">{tierName}</Badge>
      </div>

      <div className="flex items-center gap-5">
        <div className="flex items-center gap-2 rounded-full border border-mist-300/40 bg-paper-100 px-3.5 py-1.5">
          <IconSparkles className="h-3.5 w-3.5 text-brass-600" />
          <span className="font-mono text-[11.5px] text-ink-700">
            <span className="font-semibold text-ink-900">{aiUsed}</span>
            <span className="text-mist-500"> / {aiQuota} AI generations</span>
          </span>
        </div>

        <button className="relative flex h-9 w-9 items-center justify-center rounded-full text-mist-700 transition-colors hover:bg-paper-100 hover:text-ink-900">
          <IconBell className="h-[18px] w-[18px]" />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-brass" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-900 font-display text-[12px] font-semibold text-brass">
            {initials(userName) || "?"}
          </div>
          <form
            action={async () => {
              "use server";
              try {
                await signOut({ redirectTo: "/login" });
              } catch {
                // signOut redirects; if it fails, the page still works
              }
            }}
          >
            <button
              type="submit"
              className="text-[12.5px] font-medium text-mist-700 transition-colors hover:text-ink-900"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
