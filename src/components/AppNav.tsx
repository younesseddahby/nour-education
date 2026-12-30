"use client";

/** Navigation back-office : sidebar blanche groupée (desktop) +
 *  barre horizontale défilante (mobile). État actif en teinte royale. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./ui";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  badge?: number;
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}

function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === "/app" : pathname.startsWith(href);
}

export function AppNav({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname() ?? "";
  return (
    <>
      {/* Desktop : groupes verticaux */}
      <nav className="hidden lg:block" aria-label="Back-office">
        {groups.map((group) => (
          <div key={group.label} className="mt-5 first:mt-0">
            <p className="px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
              {group.label}
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition ${
                        active
                          ? "bg-royal-soft font-semibold text-royal-deep"
                          : "font-medium text-ink-soft hover:bg-paper hover:text-ink"}`}>
                      <Icon name={item.icon} className={`h-[18px] w-[18px] ${active ? "text-royal" : "text-muted"}`} />
                      <span className="flex-1">{item.label}</span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="rounded-full bg-royal px-2 py-0.5 text-[11px] font-bold text-white">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Mobile : défilement horizontal */}
      <nav className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden"
        aria-label="Back-office">
        {groups.flatMap((g) => g.items).map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] transition ${
                active
                  ? "bg-ink font-semibold text-white"
                  : "border border-line-strong bg-white font-medium text-ink-soft"}`}>
              <Icon name={item.icon} className="h-4 w-4" />
              {item.label}
              {item.badge !== undefined && item.badge > 0 && (
                <span className={`rounded-full px-1.5 text-[11px] font-bold ${
                  active ? "bg-white text-ink" : "bg-royal text-white"}`}>
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
