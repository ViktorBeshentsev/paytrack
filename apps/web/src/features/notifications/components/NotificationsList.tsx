import { BellRing, CalendarClock, Hourglass, Wallet, type LucideIcon } from "lucide-react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { NotificationType } from "@paytrack/shared-schemas";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useMarkAllNotificationsRead } from "../hooks/useMarkAllNotificationsRead";
import { useMarkNotificationRead } from "../hooks/useMarkNotificationRead";
import type { Notification } from "../types";

/** Icon per notification type — the message copy itself is backend-authored
 * (see the `NotificationsService`/notification-templates on the API side),
 * so it can't be localized from the frontend; this just gives each type a
 * distinct at-a-glance visual. */
const NOTIFICATION_ICONS: Record<NotificationType, LucideIcon> = {
  renewal_upcoming: CalendarClock,
  renewal_today: BellRing,
  trial_ending: Hourglass,
  budget_exceeded: Wallet,
};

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
                  {notification.message}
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
