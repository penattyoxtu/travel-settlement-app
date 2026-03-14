"use client";

import Link from "next/link";

type Props = {
  title: string;
  children: React.ReactNode;
  selectedTripName?: string;
  selectedTripPeriod?: string;
  backHref?: string;
  backLabel?: string;
};

export default function AppShell({
  title,
  children,
  selectedTripName,
  selectedTripPeriod,
  backHref,
  backLabel,
}: Props) {
  return (
    <main className="min-h-screen bg-lime-50 text-slate-800">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-5 py-8">
        <header className="mb-6">
          <div className="mb-3 inline-flex rounded-full bg-lime-100 px-3 py-1 text-sm font-medium text-lime-800">
            Travel Settlement
          </div>
          <h1 className="text-3xl font-bold leading-tight text-slate-900">{title}</h1>

          {selectedTripName && (
            <div className="mt-4 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-200">
              <div className="text-xs font-medium text-slate-500">現在選択中の旅行</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">{selectedTripName}</div>
              {selectedTripPeriod && (
                <div className="mt-1 text-xs text-slate-600">{selectedTripPeriod}</div>
              )}
            </div>
          )}

          {backHref && (
            <Link
              href={backHref}
              className="mt-4 inline-flex w-fit rounded-full bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
            >
              ← {backLabel ?? "戻る"}
            </Link>
          )}
        </header>

        {children}

        <footer className="mt-auto pt-8 text-center text-xs text-slate-500">
          localStorage に自動保存されます
        </footer>
      </div>
    </main>
  );
}