"use client";

import { useRouter } from "next/navigation";
import AppShell from "../../../components/AppShell";
import { AdminEnterContent, useAppData } from "../../../components/ClientApp";

export default function AdminEnterPage() {
  const router = useRouter();
  const { setAdminAuthenticated } = useAppData();

  return (
    <AppShell title="管理画面確認" backHref="/" backLabel="トップに戻る">
      <AdminEnterContent
        onSuccess={() => {
          setAdminAuthenticated(true);
          router.push("/admin");
        }}
      />
    </AppShell>
  );
}