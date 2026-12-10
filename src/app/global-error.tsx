"use client";

import "./globals.css";
import "./theme-palettes.css";
import "./surface-system.css";
import "./responsive-system.css";
import { AppErrorFallback } from "@/components/layout/feedback/AppErrorFallback";
import { DEFAULT_UI_STYLE, THEME_BOOTSTRAP_SCRIPT } from "@/components/layout/theme/theme-contract";

export default function GlobalError({
 error,
 retry,
 reset,
}: {
 error: Error & { digest?: string };
 retry?: () => void;
 reset: () => void;
}) {
 const handleRetry = () => {
  if (retry) {
   retry();
   return;
  }
  reset();
 };

 return (
  <html
   lang="vi"
   data-theme="light"
   data-theme-mode="system"
   data-palette="editorial"
   data-ui-style={DEFAULT_UI_STYLE}
   suppressHydrationWarning
   className="font-sans"
  >
   <head>
    <title>Không thể tải trang này</title>
    <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
   </head>
   <body className="antialiased">
    <AppErrorFallback
     fullScreen
     title="Không thể tải trang này"
     description="Đã có sự cố xảy ra khi tải nội dung. Hãy thử tải lại hoặc quay về trang trước."
     retryLabel="Tải lại"
     backLabel="Quay lại"
     homeLabel="Về trang chủ"
     digestText={error.digest ? `Mã lỗi: ${error.digest}` : undefined}
     onRetry={handleRetry}
    />
   </body>
  </html>
 );
}
