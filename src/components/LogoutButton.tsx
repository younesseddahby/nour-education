"use client";

import { useRouter } from "next/navigation";
import { Icon } from "./ui";

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-white px-3.5 py-1.5 text-sm font-medium text-ink-soft transition hover:border-ink/40 hover:text-ink"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/");
        router.refresh();
      }}
    >
      <Icon name="logout" className="h-4 w-4" />
      Déconnexion
    </button>
  );
}
