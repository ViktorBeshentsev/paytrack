import { Menu } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Popover } from "@/components/ui/popover";
import { signOut } from "@/lib/auth-client";
import { LanguageSwitcher } from "./LanguageSwitcher";

/**
 * Holds the nav items that don't need to live directly in the header:
 * Subscriptions/Settings links and Sign out. Reuses the same `Popover`
 * primitive as `NotificationsBell` rather than a bespoke dropdown.
 */
export function BurgerMenu() {
  const { t } = useTranslation("common");

  return (
    <Popover
      trigger={
        <span
          className="flex h-9 w-9 items-center justify-center rounded-md border border-input bg-card text-muted-foreground hover:bg-muted"
          aria-label={t("nav.menu")}
        >
          <Menu className="h-4 w-4" />
        </span>
      }
    >
      <div className="flex flex-col py-1">
        {/* Mirrors the header's LanguageSwitcher, hidden here above sm since
            that's exactly where AppShell.tsx's own copy takes over — see
            that file's comment on why it doesn't fit the header on mobile. */}
        <div className="border-b border-border px-4 py-2 sm:hidden">
          <LanguageSwitcher />
        </div>
        <Link
          to="/subscriptions"
          className="px-4 py-2 text-left text-sm text-foreground hover:bg-muted"
        >
          {t("nav.subscriptions")}
        </Link>
        <Link to="/settings" className="px-4 py-2 text-left text-sm text-foreground hover:bg-muted">
          {t("nav.settings")}
        </Link>
        <button
          type="button"
          onClick={() => signOut()}
          className="px-4 py-2 text-left text-sm text-foreground hover:bg-muted"
        >
          {t("nav.signOut")}
        </button>
        {/* Header hides the version below sm (AppShell.tsx) to save space —
            shown here instead so it's still visible on mobile. */}
        <Link
          to="/changelog"
          className="border-t border-border px-4 py-2 text-xs text-muted-foreground hover:bg-muted sm:hidden"
        >
          v{__APP_VERSION__}
        </Link>
      </div>
    </Popover>
  );
}
