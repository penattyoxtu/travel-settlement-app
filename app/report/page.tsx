"use client";

import AppShell from "../../components/AppShell";
import { ReportPageContent, useAppData } from "../../components/ClientApp";

export default function ReportPage() {
  const { data, setData, selectedTripId, isLoaded } = useAppData();
  const selectedTrip = data.trips.find((trip) => trip.id === selectedTripId);

  if (!isLoaded) {
    return (
      <AppShell title="支払い登録" backHref="/" backLabel="トップへ">
        読み込み中...
      </AppShell>
    );
  }

  return (
    <AppShell
      title="支払い登録"
      backHref="/"
      backLabel="トップへ"
      selectedTripName={selectedTrip?.name}
      selectedTripPeriod={
        selectedTrip ? `${selectedTrip.startDate} 〜 ${selectedTrip.endDate}` : undefined
      }
    >
      <ReportPageContent
        data={data}
        setData={setData}
        selectedTripId={selectedTripId}
      />
    </AppShell>
  );
}