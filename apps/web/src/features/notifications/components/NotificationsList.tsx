import { BellRing, CalendarClock, Hourglass, Wallet, type LucideIcon } from "lucide-react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { NotificationType } from "@paytrack/shared-schemas";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/format";
import { useMarkAllNotificationsRead } from "../hooks/useMarkAllNotificationsRead";
import { useMarkNotificationRead } from "../hooks/useMarkNotificationRead";
import type { Notification } from "../types";

/** Icon per notification type — purely visual, independent of message text. */
const NOTIFICATION_ICONS: Record<NotificationType, LucideIcon> = {
  renewal_upcoming: CalendarClock,
  renewal_today: BellRing,
  trial_ending: Hourglass,
  budget_exceeded: Wallet,
};

/**
 * Renders a translated sentence from the notification's structured
 * `metadata` (captured at creation time server-side — see
 * `apps/api/src/notifications/{reminder-generation,budget-check}.processor.ts`)
 * instead of the backend's English `message`, which can't be localized
 * since it's a pre-rendered string. Falls back to `message` for rows
 * created before `metadata` existed (always null for those).
 */
function translateNotification(notification: Notification, t: TFunction<"notifications">): string {
  const meta = notification.metadata;
  if (!meta) return notification.message;

  switch (notification.type) {
    case "renewal_today":
      return t("renewalToday", {
        name: String(meta.name),
        price: formatCurrency(Number(meta.price), String(meta.currency)),
      });
    case "renewal_upcoming":
      return t("renewalUpcoming", {
        name: String(meta.name),
        count: Number(meta.days),
        price: formatCurrency(Number(meta.price), String(meta.currency)),
      });
    case "trial_ending":
      return Number(meta.days) === 0
        ? t("trialEndingToday", { name: String(meta.name) })
        : t("trialEnding", { name: String(meta.name), count: Number(meta.days) });
    case "budget_exceeded":
      return t("budgetExceeded", {
        spend: formatCurrency(Number(meta.spend), String(meta.currency)),
        budget: formatCurrency(Number(meta.budget), String(meta.currency)),
      });
    default:
      return notification.message;
  }
}

function formatRelativeTime(iso: string, t: TFunction<"notifications">): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.round(diffMs / 60_000);
  if (diffMinutes < 1) return t("justNow");
  if (diffMinutes < 60) return t("minutesAgo", { minutes: diffMinutes });
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return t("hoursAgo", { hours: diffHours });
  const diffDays = Math.round(diffHours / 24);
  return t("daysAgo", { days: diffDays });
}

export interface NotificationsListProps {
  notifications: Notification[];
  isLoading: boolean;
  isError?: boolean;
}

export function NotificationsList({ notifications, isLoading, isError }: NotificationsListProps) {
  const { t } = useTranslation("notifications");
  const markAsRead = useMarkNotificationRead();
  const markAllAsRead = useMarkAllNotificationsRead();
  const hasUnread = notifications.some((n) => !n.readAt);

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="text-sm font-semibold text-foreground">{t("title")}</span>
        <Button
          variant="ghost"
          size="sm"
          disabled={!hasUnread || markAllAsRead.isPending}
          onClick={() => markAllAsRead.mutate()}
        >
          {t("markAllAsRead")}
        </Button>
      </div>

      <div className="max-h-96 overflow-y-auto">
        {isLoading && <p className="p-4 text-sm text-muted-foreground">{t("loading")}</p>}
        {!isLoading && isError && (
          <p className="p-4 text-sm text-destructive">{t("loadError")}</p>
        )}
        {!isLoading && !isError && notifications.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground">{t("empty")}</p>
        )}
        {notifications.map((notification) => {
          const Icon = NOTIFICATION_ICONS[notification.type];
          return (
            <button
              key={notification.id}
              type="button"
              disabled={Boolean(notification.readAt) || markAsRead.isPending}
              onClick={() => markAsRead.mutate(notification.id)}
              className={cn(
                "flex w-full flex-col gap-1 border-b border-border px-4 py-3 text-left text-sm transition-colors last:border-b-0 hover:bg-muted disabled:cursor-default",
                !notification.readAt && "bg-muted/60",
              )}
            >
              <span className="flex items-start gap-2">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                {!notification.readAt && (
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                )}
                <span className={notification.readAt ? "text-muted-foreground" : "text-foreground"}>
                  {translateNotification(notification, t)}
                </span>
              </span>
              <span className="pl-6 text-xs text-muted-foreground">
                {formatRelativeTime(notification.createdAt, t)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
