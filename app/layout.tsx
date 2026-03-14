import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "旅行清算アプリ",
  description: "旅行ごとの立替・清算を管理するアプリ",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="bg-lime-50 text-slate-800">{children}</body>
    </html>
  );
}