"use client";

import AppShell from "../components/AppShell";
import { TopPageContent, useAppData } from "../components/ClientApp";

export default function HomePage() {
  const { data, selectedTripId, setSelectedTripId } = useAppData();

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