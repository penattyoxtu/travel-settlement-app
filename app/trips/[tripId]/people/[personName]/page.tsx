"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import AppShell from "../../../../../components/AppShell";
import { useAppData } from "../../../../../components/ClientApp";

export default function PersonDetailPage() {
  const params = useParams<{ tripId: string; personName: string }>();
  const router = useRouter();
  const { setSelectedTripId } = useAppData();

  const tripId =
    typeof params?.tripId === "string" ? params.tripId : "";

  useEffect(() => {
    if (!tripId) {
      router.replace("/");
      return;
    }

    setSelectedTripId(tripId);
    router.replace("/settlement");
  }, [tripId, router, setSelectedTripId]);

  return (
    <AppShell title="清算画面へ移動中">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <p className="text-sm text-slate-600">選択中の旅行を読み込んでいます...</p>
      </div>
    </AppShell>
  );
}