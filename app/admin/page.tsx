"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "../../components/AppShell";
import { AdminPageContent, useAppData } from "../../components/ClientApp";

export default function AdminPage() {
  const router = useRouter();
  const {
    data,
    setData,
    selectedTrip,
    setSelectedTripId,
    isAdminAuthenticated,
  } = useAppData();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!isAdminAuthenticated()) {
      router.push("/admin/enter");
      return;
    }
    setChecked(true);
  }, [isAdminAuthenticated, router]);

  if (!checked || !selectedTrip) {
    return (
      <AppShell title="管理画面" backHref="/" backLabel="トップに戻る">
        <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          読み込み中...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="管理画面"
      selectedTripName={selectedTrip.name}
      selectedTripPeriod={`${selectedTrip.startDate} 〜 ${selectedTrip.endDate}`}
      backHref="/"
      backLabel="トップに戻る"
    >
      <AdminPageContent
        data={data}
        setData={setData}
        selectedTrip={selectedTrip}
        setSelectedTripId={setSelectedTripId}
      />
    </AppShell>
  );
}