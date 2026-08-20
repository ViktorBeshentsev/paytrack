import { useRef, useState } from "react";
import { User } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useUpdateAvatar } from "../hooks/useUpdateAvatar";

/** Matches the shared schema's cap (`packages/shared-schemas/src/users.ts`: `image` max 2,000,000 chars). */
const MAX_DATA_URI_LENGTH = 2_000_000;

function readFileAsDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function AvatarUploader({
  image,
  name,
  size = 96,
}: {
  image: string | null;
  name: string;
  size?: number;
}) {
  const { t } = useTranslation("profile");
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const mutation = useUpdateAvatar();

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;

    setError(null);
    const dataUri = await readFileAsDataUri(file);
    if (dataUri.length > MAX_DATA_URI_LENGTH) {
      setError(t("avatar.tooLarge"));
      return;
    }
    mutation.mutate(dataUri);
  }

  function handleRemove() {
    setError(null);
    mutation.mutate(null);
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="relative overflow-hidden rounded-full border border-border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ width: size, height: size }}
        aria-label={t("avatar.changeLabel")}
      >
        {image ? (
          <img src={image} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-muted-foreground">
            {name ? (
              <span className="text-lg font-medium">{name.charAt(0).toUpperCase()}</span>
            ) : (
              <User className="h-1/2 w-1/2" />
            )}
          </span>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
          {image ? t("avatar.change") : t("avatar.upload")}
        </Button>
        {image && (
          <Button type="button" variant="ghost" size="sm" onClick={handleRemove}>
            {t("avatar.remove")}
          </Button>
        )}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {mutation.isError && <p className="text-sm text-destructive">{t("avatar.error")}</p>}
    </div>
  );
}
