"use client";

import AppShell from "../../../components/AppShell";
import {
  TripDetailContent,
  deleteRecordWithPassword,
  exportSplitCsvFiles,
  useAppData,
} from "../../../components/ClientApp";

export default function TripDetailPage({
  params,
}: {
  params: { tripId: string };
}) {
  const { data, setData, selectedTrip, setSelectedTripId, tripRecords, balances, transfers } =
    useAppData();

  const trip = data.trips.find((item) => item.id === params.tripId) ?? selectedTrip;

  if (!trip) {
    return (
      <AppShell title="旅行詳細" backHref="/" backLabel="トップに戻る">
        <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          旅行が見つかりません。
        </div>
      </AppShell>
    );
  }

  if (selectedTrip?.id !== trip.id) {
    setSelectedTripId(trip.id);
  }

  return (
    <AppShell
      title="現在の清算"
      selectedTripName={trip.name}
      selectedTripPeriod={`${trip.startDate} 〜 ${trip.endDate}`}
      backHref="/"
      backLabel="トップに戻る"
    >
      <TripDetailContent
        trip={trip}
        records={tripRecords}
        balances={balances}
        transfers={transfers}
        onExportSplitCsv={() => exportSplitCsvFiles({ data, trip, balances, transfers })}
        onDeleteRecord={(recordId) => deleteRecordWithPassword({ recordId, setData })}
      />
    </AppShell>
  );
}