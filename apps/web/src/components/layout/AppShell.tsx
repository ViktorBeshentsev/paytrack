import type { PropsWithChildren } from "react";
import { Link } from "react-router-dom";
import { signOut } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { NotificationsBell } from "@/features/notifications/components/NotificationsBell";

/**
 * Shared header/layout for every protected route. Extracted from the
 * near-identical header markup that used to be duplicated across
 * DashboardPage/SubscriptionsListPage/SettingsPage so the notifications
 * bell and nav links are consistent everywhere, not just on the dashboard.
 */
export function AppShell({ children }: PropsWithChildren) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-8 py-4">
          <Link to="/" className="text-lg font-semibold text-slate-900">
            Paytrack
          </Link>
          <div className="flex items-center gap-4">
            <Link to="/subscriptions" className="text-sm font-medium text-slate-900 underline">
              Subscriptions
            </Link>
            <Link to="/settings" className="text-sm font-medium text-slate-900 underline">
              Settings
            </Link>
            <NotificationsBell />
            <Button variant="outline" onClick={() => signOut()}>
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-8">{children}</main>
    </div>
  );
}
