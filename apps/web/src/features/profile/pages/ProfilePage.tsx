import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useProfile } from "../hooks/useProfile";
import { AvatarUploader } from "../components/AvatarUploader";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(value);
}

export function ProfilePage() {
  const { data: profile, isLoading, isError } = useProfile();

  return (
    <AppShell>
      <div className="flex max-w-3xl flex-col gap-6">
        <h1 className="text-2xl font-semibold">Profile</h1>
        <div className="flex flex-col gap-6 md:flex-row md:items-stretch">
          <Card className="md:max-w-md md:flex-1">
            <CardContent className="flex flex-col items-center gap-6 pt-6">
              {isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
              {isError && (
                <p className="text-sm text-destructive">Failed to load profile. Please try refreshing.</p>
              )}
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
                <CardTitle>Account</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Joined</p>
                  <p className="text-foreground">{formatDate(profile.createdAt)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Active subscriptions</p>
                  <p className="text-foreground">{profile.activeSubscriptionCount}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Estimated total spent since joining</p>
                  <p className="text-2xl font-semibold text-foreground">
                    {formatCurrency(profile.estimatedTotalSpent, profile.baseCurrency)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Projected from your current active subscriptions' monthly cost — not a record of
                    actual past payments.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}
