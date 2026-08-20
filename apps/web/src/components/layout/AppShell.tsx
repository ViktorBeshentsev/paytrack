import type { PropsWithChildren } from "react";
import { Link } from "react-router-dom";
import { Moon, Sun, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSession } from "@/lib/auth-client";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { NotificationsBell } from "@/features/notifications/components/NotificationsBell";
import { BurgerMenu } from "./BurgerMenu";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

/** Small round avatar in the header, linking to the profile page. */
function HeaderAvatar() {
  const { t } = useTranslation("common");
  const { data: session } = useSession();
  const image = session?.user?.image;
  const name = session?.user?.name;

  return (
    <Link
      to="/profile"
      className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-muted-foreground"
      aria-label={t("nav.profile")}
    >
      {image ? (
        <img src={image} alt="" className="h-full w-full object-cover" />
      ) : name ? (
        <span className="text-sm font-medium">{name.charAt(0).toUpperCase()}</span>
      ) : (
        <User className="h-4 w-4" />
      )}
    </Link>
  );
}

/**
 * Shared header/layout for every protected route. Extracted from the
 * near-identical header markup that used to be duplicated across
 * DashboardPage/SubscriptionsListPage/SettingsPage so the notifications
 * bell and nav links are consistent everywhere, not just on the dashboard.
 *
 * The header itself only holds Notifications/Theme/Profile/Burger — nav
 * links and Sign out live inside `BurgerMenu` instead.
 */
export function AppShell({ children }: PropsWithChildren) {
  const { t } = useTranslation("common");
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-10">
          <div className="flex items-center gap-2">
            <Link to="/" className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <Logo size={24} />
              Paytrack
            </Link>
            <Link
              to="/changelog"
              className="hidden text-xs text-muted-foreground hover:underline sm:inline"
            >
              v{__APP_VERSION__}
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <NotificationsBell />
            {/* Hidden below sm — the header's icon cluster doesn't have room
                for a text-labeled select at narrow widths (confirmed via a
                real overflow: it pushed BurgerMenu out of its clickable
                area on mobile). Shown inside BurgerMenu instead, same
                pattern already used for the version link below. */}
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? t("nav.switchToLightTheme") : t("nav.switchToDarkTheme")}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <HeaderAvatar />
            <BurgerMenu />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4 sm:p-10">{children}</main>
    </div>
  );
}
