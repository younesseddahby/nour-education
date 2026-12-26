"use client";

import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="hover:underline"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/");
        router.refresh();
      }}
    >
      Déconnexion
    </button>
  );
}

export function DemoButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        const res = await fetch("/api/demo", { method: "POST" });
        if (res.ok) {
          router.push("/app");
          router.refresh();
        }
      }}
    >
      Essayer la démo (sans inscription)
    </button>
  );
}

export function DemoStudentButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        const res = await fetch("/api/demo/eleve", { method: "POST" });
        if (res.ok) {
          router.push("/espace-eleve");
          router.refresh();
        }
      }}
    >
      Essayer l&apos;espace élève (démo)
    </button>
  );
}
