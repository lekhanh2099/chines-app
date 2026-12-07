"use client";

import { Bell, CircleCheck, TriangleAlert, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useSelector } from "@tanstack/react-store";

import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Spinner } from "@/components/ui/feedback/spinner";
import {
 BasePopover,
 BasePopoverPopup,
 BasePopoverPositioner,
} from "@/components/ui/overlays/base-popover";
import { Link } from "@/i18n/navigation";
import {
 appNotificationStatusSchema,
 appNotificationsStore,
 countUnreadAppNotifications,
 type AppNotification,
} from "@/stores/shell/app-notifications-store";

const status = appNotificationStatusSchema.enum;

/** Status of background work: found articles, translations, captions. Never a practice reminder. */
export function NotificationBell() {
 const t = useTranslations("Shell.header.notifications");
 const items = useSelector(appNotificationsStore, (state) => state.items);
 const unreadCount = countUnreadAppNotifications(items);
 const label = unreadCount > 0 ? t("openUnread", { count: unreadCount }) : t("open");

 return (
  <BasePopover.Root>
   <BasePopover.Trigger
    render={
     <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      className="relative"
     />
    }
   >
    <Bell />
    {unreadCount > 0 ? (
     <span aria-hidden="true" className="absolute -top-0.5 -right-1">
      <Badge variant="danger" size="sm">
       {unreadCount}
      </Badge>
     </span>
    ) : null}
   </BasePopover.Trigger>
   <BasePopover.Portal>
    <BasePopoverPositioner side="bottom" align="end" sideOffset={6} collisionPadding={8}>
     <BasePopoverPopup variant="profile" aria-label={t("title")}>
      <div className="flex min-w-0 items-center justify-between gap-2 px-2 py-1">
       <Typography as="h2" variant="cardTitle">
        {t("title")}
       </Typography>
       {unreadCount > 0 ? (
        <Button
         type="button"
         variant="ghost"
         size="toolbar"
         onClick={appNotificationsStore.actions.markAllRead}
        >
         {t("markAllRead")}
        </Button>
       ) : null}
      </div>
      {items.length > 0 ? (
       <ul className="grid min-w-0 gap-1">
        {items.map((item) => (
         <NotificationRow key={item.id} item={item} />
        ))}
       </ul>
      ) : (
       <div className="grid gap-1 px-2 py-6 text-center">
        <Typography as="p" variant="bodySmall">
         {t("emptyTitle")}
        </Typography>
        <Typography as="p" variant="caption" tone="muted">
         {t("emptyDescription")}
        </Typography>
       </div>
      )}
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </BasePopover.Portal>
  </BasePopover.Root>
 );
}

function NotificationRow({ item }: { item: AppNotification }) {
 const t = useTranslations("Shell.header.notifications");
 const format = useFormatter();
 const isRunning = item.status === status.running;
 const isError = item.status === status.error;

 return (
  <li
   className={`flex min-w-0 items-start gap-2.5 rounded-lg p-2 ${item.read || isRunning ? "" : "bg-bg-subtle"}`}
  >
   <IconTile tone={isRunning ? "info" : isError ? "warning" : "success"} size="sm">
    {isRunning ? (
     <Spinner />
    ) : isError ? (
     <TriangleAlert aria-hidden="true" />
    ) : (
     <CircleCheck aria-hidden="true" />
    )}
   </IconTile>
   <div className="grid min-w-0 flex-1 gap-0.5">
    <Typography as="p" variant="bodySmall" weight={item.read ? "normal" : "semibold"}>
     {item.title}
    </Typography>
    {item.detail ? (
     <Typography as="p" variant="caption" tone="secondary" className="break-words">
      {item.detail}
     </Typography>
    ) : null}
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     {isRunning ? (
      <Badge variant="info" size="sm" casing="natural">
       {t("running")}
      </Badge>
     ) : (
      <Typography as="time" variant="caption" tone="muted" dateTime={item.createdAt}>
       {format.dateTime(new Date(item.createdAt), { hour: "numeric", minute: "2-digit" })}
      </Typography>
     )}
     {item.action ? (
      <Button variant="outline" size="compact" asChild>
       <Link href={item.action.href} prefetch={false}>
        {item.action.label}
       </Link>
      </Button>
     ) : null}
    </div>
   </div>
   {isRunning ? null : (
    <Button
     type="button"
     variant="ghost"
     size="icon-xs"
     aria-label={t("dismiss")}
     title={t("dismiss")}
     onClick={() => appNotificationsStore.actions.dismiss(item.id)}
    >
     <X />
    </Button>
   )}
  </li>
 );
}
