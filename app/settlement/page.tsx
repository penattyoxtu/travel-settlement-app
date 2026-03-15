"use client";

import AppShell from "../../components/AppShell";
import { SettlementPageContent, useAppData } from "../../components/ClientApp";

export default function SettlementPage() {
  const { data, selectedTripId, isLoaded } = useAppData();
  const selectedTrip = data.trips.find((trip) => trip.id === selectedTripId);

  if (!isLoaded) {
    return (
      <AppShell title="清算結果" backHref="/" backLabel="トップへ">
        読み込み中...
      </AppShell>
    );
  }

  return (
    <AppShell
      title="清算結果"
      backHref="/"
      backLabel="トップへ"
      selectedTripName={selectedTrip?.name}
      selectedTripPeriod={
        selectedTrip ? `${selectedTrip.startDate} 〜 ${selectedTrip.endDate}` : undefined
      }
    >
      <SettlementPageContent data={data} selectedTripId={selectedTripId} />
    </AppShell>
  );
}