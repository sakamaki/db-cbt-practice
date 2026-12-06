import type { Metadata } from "next";
import { FixedFrame } from "@/components/fixed-frame";
import "./globals.css";

export const metadata: Metadata = {
  title: "DB CBT 練習",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      <body className="font-sans antialiased">
        <FixedFrame>{children}</FixedFrame>
      </body>
    </html>
  );
}
