"use client";

import AppShell from "../components/AppShell";
import { TopPageContent, useAppData } from "../components/ClientApp";

export default function HomePage() {
  const { data, selectedTripId, setSelectedTripId, isLoaded } = useAppData();

  if (!isLoaded) {
    return <AppShell title="旅行清算アプリ">読み込み中...</AppShell>;
  }

  return (
    <AppShell title="旅行清算アプリ">
      <TopPageContent
        trips={data.trips}
        selectedTripId={selectedTripId}
        onSelectTrip={setSelectedTripId}
      />
    </AppShell>
  );
}