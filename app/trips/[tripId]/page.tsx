"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import AppShell from "../../../components/AppShell";
import { useAppData } from "../../../components/ClientApp";

export default function TripDetailPage() {
  const params = useParams<{ tripId: string }>();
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
    <AppShell title="旅行データを読み込み中">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <p className="text-sm text-slate-600">旅行を選択して清算画面へ移動しています...</p>
      </div>
    </AppShell>
  );
}