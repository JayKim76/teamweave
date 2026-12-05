import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "팀위브 (TeamWeave) | AI-Native 올인원 협업 SaaS",
  description:
    "메신저·업무 피드·칸반·위키·OKR을 하나로. 대화에서 AI가 자동으로 업무를 뽑아내고 OKR까지 연결하는 올인원 협업툴",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
