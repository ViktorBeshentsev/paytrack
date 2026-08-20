import { useTranslation } from "react-i18next";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import i18n from "@/lib/i18n";
import { useProfile } from "../hooks/useProfile";
import { AvatarUploader } from "../components/AvatarUploader";

// Deliberately its own helper rather than `lib/format.ts`'s `formatDate`
// (which uses a short month) — this join-date display wants the fuller
// "August 17, 2026" style. Passing `i18n.language` (not `undefined`, which
// defers to the browser/OS locale) is what makes it follow the active UI
// language instead of ignoring it.
function formatJoinDate(iso: string): string {
  return new Date(iso).toLocaleDateString(i18n.language, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function ProfilePage() {
  const { t } = useTranslation("profile");
  const { data: profile, isLoading, isError } = useProfile();

  return (
    <AppShell>
      <div className="flex max-w-3xl flex-col gap-6">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <div className="flex flex-col gap-6 md:flex-row md:items-stretch">
          <Card className="md:max-w-md md:flex-1">
            <CardContent className="flex flex-col items-center gap-6 pt-6">
              {isLoading && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
              {isError && <p className="text-sm text-destructive">{t("error")}</p>}
              {profile && (
                <>
                  <AvatarUploader image={profile.image} name={profile.name} />
                  <div className="flex flex-col items-center gap-1 text-center">
                    <p className="text-lg font-medium text-foreground">{profile.name}</p>
                    <p className="text-sm text-muted-foreground">{profile.email}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {profile && (
            <Card className="md:max-w-md md:flex-1">
              <CardHeader>
                <CardTitle>{t("account.title")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">{t("account.joined")}</p>
                  <p className="text-foreground">{formatJoinDate(profile.createdAt)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t("account.activeSubscriptions")}</p>
                  <p className="text-foreground">{profile.activeSubscriptionCount}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t("account.estimatedTotalSpent")}</p>
                  <p className="text-2xl font-semibold text-foreground">
                    {formatCurrency(profile.estimatedTotalSpent, profile.baseCurrency)}
                  </p>
                  <p className="text-xs text-muted-foreground">{t("account.estimatedTotalSpentNote")}</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}
