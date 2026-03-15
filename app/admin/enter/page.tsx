"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import AppShell from "../../../components/AppShell";

export default function AdminEnterPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin");
  }, [router]);

  return (
    <AppShell title="管理画面へ移動中">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <p className="text-sm text-slate-600">管理画面へ移動しています...</p>
      </div>
    </AppShell>
  );
}