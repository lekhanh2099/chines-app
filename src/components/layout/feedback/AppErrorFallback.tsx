"use client";

import { AlertTriangle, ArrowLeft, Home, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/actions/button";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { cn } from "@/lib/utils";

type AppErrorFallbackProps = {
 title: string;
 description: string;
 retryLabel: string;
 backLabel: string;
 homeLabel: string;
 digestText?: string;
 fullScreen?: boolean;
 onRetry: () => void;
 onBack?: () => void;
 onHome?: () => void;
};

export function AppErrorFallback({
 title,
 description,
 retryLabel,
 backLabel,
 homeLabel,
 digestText,
 fullScreen = false,
 onRetry,
 onBack,
 onHome,
}: AppErrorFallbackProps) {
 const handleBack = () => {
  if (onBack) {
   onBack();
   return;
  }

  if (typeof window !== "undefined") {
   if (window.history.length > 1) {
    window.history.back();
    return;
   }
   window.location.assign("/");
  }
 };

 const handleHome = () => {
  if (onHome) {
   onHome();
   return;
  }

  if (typeof window !== "undefined") {
   window.location.assign("/");
  }
 };

 return (
  <div
   className={cn(
    "flex w-full items-center justify-center px-4 py-10",
    fullScreen ? "min-h-dvh bg-background text-foreground" : "min-h-[60vh]",
   )}
  >
   <Card role="alert" variant="elevated" padding="lg" className="w-full max-w-md">
    <div className="flex flex-col items-center gap-4 text-center">
     <IconTile tone="warning" size="lg">
      <AlertTriangle />
     </IconTile>

     <div className="grid gap-1.5">
      <Typography as="h1" variant="sectionTitle" tone="default" weight="bold">
       {title}
      </Typography>
      <Typography as="p" variant="bodySmall" tone="secondary">
       {description}
      </Typography>
      {digestText ? (
       <Typography as="p" variant="caption" tone="muted">
        {digestText}
       </Typography>
      ) : null}
     </div>

     <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
      <Button variant="default" size="sm" onClick={onRetry}>
       <RotateCcw />
       {retryLabel}
      </Button>
      <Button variant="outline" size="sm" onClick={handleBack}>
       <ArrowLeft />
       {backLabel}
      </Button>
      <Button variant="ghost" size="sm" onClick={handleHome}>
       <Home />
       {homeLabel}
      </Button>
     </div>
    </div>
   </Card>
  </div>
 );
}
