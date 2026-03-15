"use client";

import AppShell from "../../components/AppShell";
import { AdminPageContent, useAppData } from "../../components/ClientApp";

export default function AdminPage() {
  const { data, setData, selectedTripId, setSelectedTripId, isLoaded } = useAppData();
  const selectedTrip = data.trips.find((trip) => trip.id === selectedTripId);

  if (!isLoaded) {
    return (
      <AppShell title="管理画面" backHref="/" backLabel="トップへ">
        読み込み中...
      </AppShell>
    );
  }

  return (
    <AppShell
      title="管理画面"
      backHref="/"
      backLabel="トップへ"
      selectedTripName={selectedTrip?.name}
      selectedTripPeriod={
        selectedTrip ? `${selectedTrip.startDate} 〜 ${selectedTrip.endDate}` : undefined
      }
    >
      <AdminPageContent
        data={data}
        setData={setData}
        selectedTripId={selectedTripId}
        setSelectedTripId={setSelectedTripId}
      />
    </AppShell>
  );
}