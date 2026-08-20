import { useEffect } from "react";
import { Route, Routes } from "react-router-dom";
import i18n from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { useSession } from "@/lib/auth-client";
import { LoginPage } from "@/features/auth/LoginPage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { ProtectedRoute } from "@/features/auth/ProtectedRoute";
import { DashboardPage } from "@/routes/DashboardPage";
import { SubscriptionsListPage } from "@/features/subscriptions/pages/SubscriptionsListPage";
import { SubscriptionNewPage } from "@/features/subscriptions/pages/SubscriptionNewPage";
import { SubscriptionDetailPage } from "@/features/subscriptions/pages/SubscriptionDetailPage";
import { SettingsPage } from "@/features/settings/pages/SettingsPage";
import { ProfilePage } from "@/features/profile/pages/ProfilePage";
import { ChangelogPage } from "@/features/changelog/pages/ChangelogPage";

export function App() {
  // Mounted for every route (unlike AppShell, which only wraps protected
  // pages) so the persisted/system theme is applied to the <html> element
  // on unauthenticated pages (login/register) too, not just once a
  // protected page happens to render.
  useTheme();

  // Same "runs on every route" reasoning as `useTheme()` above. Before a
  // session loads (or on /login, /register), `i18next-browser-languagedetector`'s
  // browser-language guess (set up in `src/lib/i18n.ts`) stays in effect;
  // once an authenticated user's session resolves, their saved `language`
  // preference takes over.
  const { data: session } = useSession();
  const sessionLanguage = (session?.user as { language?: string } | undefined)?.language;
  useEffect(() => {
    if (sessionLanguage) {
      void i18n.changeLanguage(sessionLanguage);
    }
  }, [sessionLanguage]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/subscriptions"
        element={
          <ProtectedRoute>
            <SubscriptionsListPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/subscriptions/new"
        element={
          <ProtectedRoute>
            <SubscriptionNewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/subscriptions/:id"
        element={
          <ProtectedRoute>
            <SubscriptionDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/changelog"
        element={
          <ProtectedRoute>
            <ChangelogPage />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
