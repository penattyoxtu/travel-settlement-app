"use client";

import { useParams } from "next/navigation";
import AppShell from "../../../../../components/AppShell";
import { PersonDetailContent, useAppData } from "../../../../../components/ClientApp";

export default function PersonDetailPage() {
  const params = useParams<{ tripId: string; personName: string }>();
  const { data, selectedTrip, setSelectedTripId, tripRecords, balances } = useAppData();

  const tripId = params?.tripId;
  const rawPersonName = params?.personName;
  const decodedPersonName = rawPersonName ? decodeURIComponent(rawPersonName) : "";

  const trip = data.trips.find((item) => item.id === tripId) ?? selectedTrip;

  if (!trip) {
    return (
      <AppShell title="個人詳細" backHref="/" backLabel="トップに戻る">
        <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          旅行が見つかりません。
        </div>
      </AppShell>
    );
  }

  if (selectedTrip?.id !== trip.id) {
    setSelectedTripId(trip.id);
  }

  const balance = balances.find((row) => row.name === decodedPersonName);

  return (
    <AppShell
      title="個人詳細"
      selectedTripName={trip.name}
      selectedTripPeriod={`${trip.startDate} 〜 ${trip.endDate}`}
      backHref={`/trips/${trip.id}`}
      backLabel="旅行詳細へ戻る"
    >
      <PersonDetailContent
        personName={decodedPersonName}
        balance={balance}
        records={tripRecords}
      />
    </AppShell>
  );
}