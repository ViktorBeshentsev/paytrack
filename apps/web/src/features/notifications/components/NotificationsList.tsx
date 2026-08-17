import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useMarkAllNotificationsRead } from "../hooks/useMarkAllNotificationsRead";
import { useMarkNotificationRead } from "../hooks/useMarkNotificationRead";
import type { Notification } from "../types";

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
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <span className="text-sm font-semibold text-slate-900">Notifications</span>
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
        {isLoading && <p className="p-4 text-sm text-slate-500">Loading...</p>}
        {!isLoading && isError && (
          <p className="p-4 text-sm text-red-600">Failed to load notifications.</p>
        )}
        {!isLoading && !isError && notifications.length === 0 && (
          <p className="p-4 text-sm text-slate-500">You&apos;re all caught up.</p>
        )}
        {notifications.map((notification) => (
          <button
            key={notification.id}
            type="button"
            disabled={Boolean(notification.readAt) || markAsRead.isPending}
            onClick={() => markAsRead.mutate(notification.id)}
            className={cn(
              "flex w-full flex-col gap-1 border-b border-slate-50 px-4 py-3 text-left text-sm transition-colors last:border-b-0 hover:bg-slate-50 disabled:cursor-default",
              !notification.readAt && "bg-slate-50/60",
            )}
          >
            <span className="flex items-start gap-2">
              {!notification.readAt && (
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-900" />
              )}
              <span className={notification.readAt ? "text-slate-500" : "text-slate-900"}>
                {notification.message}
              </span>
            </span>
            <span className="pl-3.5 text-xs text-slate-400">
              {formatRelativeTime(notification.createdAt)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
