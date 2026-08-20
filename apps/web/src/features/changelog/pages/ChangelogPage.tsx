import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppShell } from "@/components/layout/AppShell";
import { formatDate } from "@/lib/format";

export interface ChangelogPageProps {
  /**
   * Defaults to __CHANGELOG__, which is populated automatically — every
   * commit's message is recorded by .githooks/commit-msg (see
   * scripts/append-changelog.js), and injected here at build time
   * (vite.config.ts) the same way __APP_VERSION__ is. Nothing on this page
   * (or in CHANGELOG.json) needs hand-editing per release. Overridable via
   * this prop for tests, since Vite's `define` inlines __CHANGELOG__ as a
   * literal at build time — it can't be stubbed at runtime.
   */
  entries?: typeof __CHANGELOG__;
}

export function ChangelogPage({ entries = __CHANGELOG__ }: ChangelogPageProps) {
  const { t, i18n } = useTranslation("changelog");

  return (
    <AppShell>
      <div className="flex max-w-2xl flex-col gap-6">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <div className="flex flex-col gap-4">
            {entries.map((entry) => (
              <Card key={entry.version}>
                <CardHeader>
                  <CardTitle className="flex items-baseline justify-between gap-4 text-base">
                    <span>v{entry.version}</span>
                    <span className="text-sm font-normal text-muted-foreground">
                      {formatDate(entry.date)}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-foreground">
                    {entry.translations?.[i18n.language as "ru" | "uk"] ?? entry.message}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
