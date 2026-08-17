import { Bell } from "lucide-react";
import { Popover } from "@/components/ui/popover";
import { useNotifications } from "../hooks/useNotifications";
import { NotificationsList } from "./NotificationsList";

export function NotificationsBell() {
  const { data: notifications, isLoading, isError } = useNotifications();
  const unreadCount = notifications?.filter((n) => !n.readAt).length ?? 0;

  return (
    <Popover
      trigger={
        <span
          className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-none text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </span>
      }
    >
      <NotificationsList
        notifications={notifications ?? []}
        isLoading={isLoading}
        isError={isError}
      />
    </Popover>
  );
}
