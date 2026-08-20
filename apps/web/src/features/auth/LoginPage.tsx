import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { signIn } from "@/lib/auth-client";
import { translateErrorMessage } from "@/lib/translate-error-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function LoginPage() {
  const { t } = useTranslation("auth");
  const { t: tValidation } = useTranslation("validation");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const { error: signInError } = await signIn.email({ email, password });
    if (signInError) {
      setSubmitting(false);
      setError(
        translateErrorMessage(signInError.message, tValidation) ??
          tValidation("genericSignInFailed"),
      );
      return;
    }
    // A client-side `navigate("/")` here races the shared session store:
    // ProtectedRoute can mount and read a stale "no session" cache before
    // the store finishes refreshing after this sign-in, bouncing straight
    // back to /login. A full navigation sidesteps the race entirely — the
    // next page load fetches the session fresh, with the new cookie set.
    window.location.assign("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{t("loginTitle")}</CardTitle>
          <CardDescription>{t("loginDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
            <Input
              type="email"
              placeholder={t("emailPlaceholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              type="password"
              placeholder={t("passwordPlaceholder")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={submitting}>
              {submitting ? t("signingIn") : t("signIn")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                signIn.social({ provider: "google", callbackURL: `${window.location.origin}/` })
              }
            >
              {t("continueWithGoogle")}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            {t("noAccount")}{" "}
            <Link to="/register" className="font-medium text-foreground underline">
              {t("register")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
