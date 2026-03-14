"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AppShell from "../../components/AppShell";
import { ReportPageContent, useAppData } from "../../components/ClientApp";

function ReportPageInner() {
  const searchParams = useSearchParams();
  const editId = searchParams.get("editId");

  const { data, setData, selectedTrip } = useAppData();

  if (!selectedTrip) {
    return (
      <AppShell title="清算を報告する" backHref="/" backLabel="トップに戻る">
        <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          旅行が見つかりません。
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="清算を報告する"
      selectedTripName={selectedTrip.name}
      selectedTripPeriod={`${selectedTrip.startDate} 〜 ${selectedTrip.endDate}`}
      backHref="/"
      backLabel="トップに戻る"
    >
      <ReportPageContent
        data={data}
        setData={setData}
        selectedTrip={selectedTrip}
        editId={editId}
      />
    </AppShell>
  );
}

export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="清算を報告する" backHref="/" backLabel="トップに戻る">
          <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            読み込み中...
          </div>
        </AppShell>
      }
    >
      <ReportPageInner />
    </Suspense>
  );
}