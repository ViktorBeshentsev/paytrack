import { Route, Routes } from "react-router-dom";
import { useTheme } from "@/lib/theme";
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
