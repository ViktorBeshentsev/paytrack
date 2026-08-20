import { BellRing, CalendarClock, Hourglass, Wallet, type LucideIcon } from "lucide-react";
import type { NotificationType } from "@paytrack/shared-schemas";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useMarkAllNotificationsRead } from "../hooks/useMarkAllNotificationsRead";
import { useMarkNotificationRead } from "../hooks/useMarkNotificationRead";
import type { Notification } from "../types";

/** Icon per notification type — the message copy itself is backend-authored,
 * this just gives each type a distinct at-a-glance visual. */
const NOTIFICATION_ICONS: Record<NotificationType, LucideIcon> = {
  renewal_upcoming: CalendarClock,
  renewal_today: BellRing,
  trial_ending: Hourglass,
  budget_exceeded: Wallet,
};

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.round(diffMs / 60_000);
  if (diffMinutes < 1) return "just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays}d ago`;
}

export interface NotificationsListProps {
  notifications: Notification[];
  isLoading: boolean;
  isError?: boolean;
}

export function NotificationsList({ notifications, isLoading, isError }: NotificationsListProps) {
  const markAsRead = useMarkNotificationRead();
  const markAllAsRead = useMarkAllNotificationsRead();
  const hasUnread = notifications.some((n) => !n.readAt);

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="text-sm font-semibold text-foreground">Notifications</span>
        <Button
          variant="ghost"
          size="sm"
          disabled={!hasUnread || markAllAsRead.isPending}
          onClick={() => markAllAsRead.mutate()}
        >
          Mark all as read
        </Button>
      </div>

      <div className="max-h-96 overflow-y-auto">
        {isLoading && <p className="p-4 text-sm text-muted-foreground">Loading...</p>}
        {!isLoading && isError && (
          <p className="p-4 text-sm text-destructive">Failed to load notifications.</p>
        )}
        {!isLoading && !isError && notifications.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground">You&apos;re all caught up.</p>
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
                {formatRelativeTime(notification.createdAt)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
