"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ADMIN_PASSWORD,
  DELETE_PASSWORD,
  EDIT_PASSWORD,
  SELECTED_TRIP_STORAGE_KEY,
  STORAGE_KEY,
  initialData,
} from "../lib/constants";
import { supabase } from "../lib/supabase";
import {
  AppData,
  BalanceRow,
  ExpenseRecord,
  SplitType,
  TransferRow,
  Trip,
  TripStatus,
} from "../lib/types";
import {
  computeBalances,
  computeEqualShares,
  computeTransfers,
  nowString,
  sumShares,
} from "../lib/utils";

type UseAppDataReturn = {
  data: AppData;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
  selectedTripId: string;
  setSelectedTripId: React.Dispatch<React.SetStateAction<string>>;
  isLoaded: boolean;
};

type TopPageContentProps = {
  trips: Trip[];
  selectedTripId: string;
  onSelectTrip: (tripId: string) => void;
};

type SettlementPageContentProps = {
  data: AppData;
  selectedTripId: string;
};

type ReportPageContentProps = {
  data: AppData;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
  selectedTripId: string;
};

type AdminPageContentProps = {
  data: AppData;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
  selectedTripId: string;
  setSelectedTripId: React.Dispatch<React.SetStateAction<string>>;
};

type PaymentRow = {
  id: string;
  trip_id: string;
  input_by: string | null;
  paid_by: string | null;
  title: string | null;
  split_type: SplitType | null;
  participants: string[] | null;
  shares: unknown;
  total_amount: number | null;
  created_at_text: string | null;
};

type TripRow = {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  planners: string[] | null;
  members: string[] | null;
  priorities: string[] | null;
  status: TripStatus | null;
};

type PersonRow = {
  name: string;
};

type ReportForm = {
  id: string;
  inputBy: string;
  paidBy: string;
  title: string;
  splitType: SplitType;
  participants: string[];
  totalAmount: number;
  shares: Record<string, number>;
  createdAt: string;
};

type TripBasicForm = {
  name: string;
  startDate: string;
  endDate: string;
};

function safeArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter(Boolean);
}

function uniqueNames(list: string[]) {
  return Array.from(new Set(list)).sort((a, b) => a.localeCompare(b, "ja"));
}

function normalizeShares(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  const result: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const num = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isNaN(num) && Number.isFinite(num) && num >= 0) {
      result[key] = num;
    }
  }
  return result;
}

function sortRecordsDesc(records: ExpenseRecord[]) {
  return [...records].sort((a, b) => {
    const aTime = new Date(a.createdAt.replace(" ", "T")).getTime();
    const bTime = new Date(b.createdAt.replace(" ", "T")).getTime();
    return bTime - aTime;
  });
}

function sanitizeTrip(trip: Trip, allPeople: string[]): Trip {
  const members = trip.members.filter((name) => allPeople.includes(name));
  const planners = trip.planners.filter((name) => members.includes(name));
  const priorityBase = trip.priorities.filter((name) => members.includes(name));
  const missing = members.filter((name) => !priorityBase.includes(name));

  return {
    ...trip,
    members,
    planners,
    priorities: [...priorityBase, ...missing],
    status: trip.status === "終了" ? "終了" : "進行中",
  };
}

function sanitizeRecord(record: ExpenseRecord, trips: Trip[]): ExpenseRecord | null {
  const trip = trips.find((t) => t.id === record.tripId);
  if (!trip) return null;

  const participants = record.participants.filter((name) => trip.members.includes(name));
  const shares = Object.fromEntries(
    Object.entries(normalizeShares(record.shares)).filter(([name]) => trip.members.includes(name)),
  );

  const normalizedParticipants =
    participants.length > 0 ? participants : Object.keys(shares).filter((name) => trip.members.includes(name));

  return {
    ...record,
    inputBy: trip.members.includes(record.inputBy) ? record.inputBy : trip.members[0] ?? "",
    paidBy: trip.members.includes(record.paidBy) ? record.paidBy : trip.members[0] ?? "",
    participants: normalizedParticipants,
    shares,
    totalAmount: Number(record.totalAmount ?? 0),
    createdAt: record.createdAt || nowString(),
  };
}

function normalizeAppDataShape(input: AppData): AppData {
  const basePeople = uniqueNames(input.people);
  const trips = input.trips.map((trip) => sanitizeTrip(trip, basePeople));
  const validTripIds = new Set(trips.map((trip) => trip.id));

  const normalizedRecords = sortRecordsDesc(
    input.records
      .filter((record) => validTripIds.has(record.tripId))
      .map((record) => sanitizeRecord(record, trips))
      .filter((record): record is ExpenseRecord => record !== null),
  );

  const peopleFromTrips = trips.flatMap((trip) => [
    ...trip.members,
    ...trip.planners,
    ...trip.priorities,
  ]);

  const peopleFromRecords = normalizedRecords.flatMap((record) => [
    record.inputBy,
    record.paidBy,
    ...record.participants,
    ...Object.keys(record.shares),
  ]);

  const people = uniqueNames([...basePeople, ...peopleFromTrips, ...peopleFromRecords]);

  const reSanitizedTrips = trips.map((trip) => sanitizeTrip(trip, people));

  return {
    people,
    trips: reSanitizedTrips,
    records: normalizedRecords,
  };
}

function buildAppDataFromSupabase(
  peopleRows: PersonRow[],
  tripRows: TripRow[],
  paymentRows: PaymentRow[],
): AppData {
  const people = uniqueNames(
    peopleRows.map((row) => row.name).filter((name): name is string => Boolean(name)),
  );

  const trips: Trip[] = tripRows.map((row) => ({
    id: row.id,
    name: row.name ?? "",
    startDate: row.start_date ?? "",
    endDate: row.end_date ?? "",
    planners: safeArray(row.planners),
    members: safeArray(row.members),
    priorities: safeArray(row.priorities),
    status: row.status === "終了" ? "終了" : "進行中",
  }));

  const records: ExpenseRecord[] = paymentRows.map((row) => ({
    id: row.id,
    tripId: row.trip_id,
    inputBy: row.input_by ?? "",
    paidBy: row.paid_by ?? "",
    title: row.title ?? "",
    splitType: row.split_type === "custom" ? "custom" : "equal",
    participants: safeArray(row.participants),
    shares: normalizeShares(row.shares),
    totalAmount: Number(row.total_amount ?? 0),
    createdAt: row.created_at_text ?? nowString(),
  }));

  return normalizeAppDataShape({
    people,
    trips,
    records,
  });
}

function readCachedAppData(): AppData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizeAppDataShape(JSON.parse(raw) as AppData);
  } catch {
    return null;
  }
}

function writeCachedAppData(data: AppData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    //
  }
}

function readSelectedTripId() {
  try {
    return localStorage.getItem(SELECTED_TRIP_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeSelectedTripId(tripId: string) {
  try {
    localStorage.setItem(SELECTED_TRIP_STORAGE_KEY, tripId);
  } catch {
    //
  }
}

function resolveSelectedTripId(data: AppData, previousId: string) {
  if (data.trips.some((trip) => trip.id === previousId)) return previousId;
  return data.trips[0]?.id ?? "";
}

function upsertRecord(records: ExpenseRecord[], nextRecord: ExpenseRecord) {
  const next = records.some((record) => record.id === nextRecord.id)
    ? records.map((record) => (record.id === nextRecord.id ? nextRecord : record))
    : [nextRecord, ...records];

  return sortRecordsDesc(next);
}

function removeRecord(records: ExpenseRecord[], recordId: string) {
  return records.filter((record) => record.id !== recordId);
}

function replaceTrip(trips: Trip[], nextTrip: Trip) {
  return trips.map((trip) => (trip.id === nextTrip.id ? nextTrip : trip));
}

function makeEmptyReportForm(trip?: Trip): ReportForm {
  const defaultMember = trip?.members[0] ?? "";
  return {
    id: "",
    inputBy: defaultMember,
    paidBy: defaultMember,
    title: "",
    splitType: "equal",
    participants: trip?.members ?? [],
    totalAmount: 0,
    shares: {},
    createdAt: nowString(),
  };
}

function makeTripBasicForm(trip?: Trip): TripBasicForm {
  return {
    name: trip?.name ?? "",
    startDate: trip?.startDate ?? "",
    endDate: trip?.endDate ?? "",
  };
}

function tripPeriodText(trip?: Trip) {
  if (!trip) return "";
  if (!trip.startDate && !trip.endDate) return "";
  return `${trip.startDate} 〜 ${trip.endDate}`;
}

function getErrorDetail(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "object" && error !== null) {
    const maybeMessage = (error as { message?: unknown }).message;
    if (typeof maybeMessage === "string" && maybeMessage.trim()) {
      return maybeMessage;
    }

    try {
      return JSON.stringify(error);
    } catch {
      return "不明なエラー";
    }
  }

  if (typeof error === "string" && error.trim()) {
    return error;
  }

  return "不明なエラー";
}

export function useAppData(): UseAppDataReturn {
  const [data, setData] = useState<AppData>(initialData);
  const [selectedTripId, setSelectedTripId] = useState("");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let alive = true;

    const load = async () => {
      const cache = readCachedAppData();
      const fallback = normalizeAppDataShape(cache ?? initialData);
      const prevTripId = readSelectedTripId();

      if (!supabase) {
        if (!alive) return;
        setData(fallback);
        setSelectedTripId(resolveSelectedTripId(fallback, prevTripId));
        writeCachedAppData(fallback);
        setIsLoaded(true);
        return;
      }

      try {
        const [peopleRes, tripsRes, paymentsRes] = await Promise.all([
          supabase.from("people").select("name").order("name", { ascending: true }),
          supabase
            .from("trips")
            .select("id, name, start_date, end_date, planners, members, priorities, status")
            .order("start_date", { ascending: false }),
          supabase
            .from("payments")
            .select(
              "id, trip_id, input_by, paid_by, title, split_type, participants, shares, total_amount, created_at_text",
            ),
        ]);

        if (peopleRes.error || tripsRes.error || paymentsRes.error) {
          throw new Error(
            peopleRes.error?.message ||
              tripsRes.error?.message ||
              paymentsRes.error?.message ||
              "Supabase read failed",
          );
        }

        const built = buildAppDataFromSupabase(
          (peopleRes.data ?? []) as PersonRow[],
          (tripsRes.data ?? []) as TripRow[],
          (paymentsRes.data ?? []) as PaymentRow[],
        );

        if (!alive) return;
        setData(built);
        setSelectedTripId(resolveSelectedTripId(built, prevTripId));
        writeCachedAppData(built);
      } catch {
        if (!alive) return;
        setData(fallback);
        setSelectedTripId(resolveSelectedTripId(fallback, prevTripId));
        writeCachedAppData(fallback);
      } finally {
        if (alive) setIsLoaded(true);
      }
    };

    void load();

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    writeCachedAppData(normalizeAppDataShape(data));
  }, [data, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    writeSelectedTripId(selectedTripId);
  }, [selectedTripId, isLoaded]);

  return {
    data,
    setData,
    selectedTripId,
    setSelectedTripId,
    isLoaded,
  };
}

export function TopPageContent({
  trips,
  selectedTripId,
  onSelectTrip,
}: TopPageContentProps) {
  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-3 text-sm font-semibold text-slate-900">旅行を選択</div>

        <div className="space-y-3">
          {trips.map((trip) => {
            const selected = trip.id === selectedTripId;
            return (
              <button
                key={trip.id}
                type="button"
                onClick={() => onSelectTrip(trip.id)}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  selected
                    ? "border-lime-500 bg-lime-50"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900">{trip.name}</div>
                    <div className="mt-1 text-sm text-slate-600">{tripPeriodText(trip)}</div>
                    <div className="mt-1 text-xs text-slate-500">
                      メンバー: {trip.members.join("、")}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      trip.status === "進行中"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {trip.status}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3">
        <Link
          href="/settlement"
          className="rounded-2xl bg-slate-900 px-4 py-4 text-center font-semibold text-white"
        >
          清算を見る
        </Link>
        <Link
          href="/report"
          className="rounded-2xl bg-lime-500 px-4 py-4 text-center font-semibold text-white"
        >
          支払いを登録する
        </Link>
        <Link
          href="/admin"
          className="rounded-2xl bg-white px-4 py-4 text-center font-semibold text-slate-900 ring-1 ring-slate-200"
        >
          管理画面
        </Link>
      </section>
    </div>
  );
}

export function SettlementPageContent({
  data,
  selectedTripId,
}: SettlementPageContentProps) {
  const selectedTrip = data.trips.find((trip) => trip.id === selectedTripId);

  if (!selectedTrip) {
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        旅行が見つかりません。
      </div>
    );
  }

  const records = sortRecordsDesc(data.records.filter((record) => record.tripId === selectedTrip.id));
  const balances: BalanceRow[] = computeBalances(selectedTrip, records);
  const transfers: TransferRow[] = computeTransfers(selectedTrip, balances);

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-3 text-lg font-bold text-slate-900">残高</div>
        <div className="space-y-2">
          {balances.map((row) => (
            <div
              key={row.name}
              className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3"
            >
              <div className="font-medium text-slate-900">{row.name}</div>
              <div
                className={`font-bold ${
                  row.rounded >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {row.rounded >= 0 ? "+" : ""}
                {row.rounded}円
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-3 text-lg font-bold text-slate-900">清算方法</div>
        {transfers.length === 0 ? (
          <div className="text-sm text-slate-600">清算はありません。</div>
        ) : (
          <div className="space-y-2">
            {transfers.map((row, index) => (
              <div
                key={`${row.from}-${row.to}-${index}`}
                className="rounded-2xl bg-lime-50 px-4 py-3 text-sm text-slate-800"
              >
                <span className="font-semibold">{row.from}</span> →{" "}
                <span className="font-semibold">{row.to}</span> に{" "}
                <span className="font-bold">{row.amount}円</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-3 text-lg font-bold text-slate-900">支払い履歴</div>
        <div className="space-y-3">
          {records.map((record) => (
            <div key={record.id} className="rounded-2xl border border-slate-200 p-4">
              <div className="font-semibold text-slate-900">{record.title}</div>
              <div className="mt-1 text-sm text-slate-600">
                支払者: {record.paidBy} / 入力者: {record.inputBy}
              </div>
              <div className="mt-1 text-sm text-slate-600">
                合計: {record.totalAmount}円 / 作成日時: {record.createdAt}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ReportPageContent({
  data,
  setData,
  selectedTripId,
}: ReportPageContentProps) {
  const selectedTrip = useMemo(
    () => data.trips.find((trip) => trip.id === selectedTripId),
    [data.trips, selectedTripId],
  );

  const [form, setForm] = useState<ReportForm>(() => makeEmptyReportForm(selectedTrip));
  const [editingId, setEditingId] = useState("");
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setForm(makeEmptyReportForm(selectedTrip));
    setEditingId("");
    setMessage("");
    setErrorMessage("");
  }, [selectedTripId, selectedTrip]);

  if (!selectedTrip) {
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        旅行が見つかりません。
      </div>
    );
  }

  const tripRecords = sortRecordsDesc(
    data.records.filter((record) => record.tripId === selectedTrip.id),
  );

  const activeParticipants = form.participants;
  const computedEqualShares = computeEqualShares(form.totalAmount, activeParticipants);
  const currentShares = form.splitType === "equal" ? computedEqualShares : form.shares;
  const customShareTotal = sumShares(currentShares);

  const validateForm = () => {
    if (!form.inputBy) return "入力者を選択してください。";
    if (!form.paidBy) return "支払者を選択してください。";
    if (!form.title.trim()) return "項目名を入力してください。";
    if (form.totalAmount <= 0) return "合計金額を入力してください。";
    if (form.participants.length === 0) return "参加者を1人以上選択してください。";
    if (form.splitType === "custom") {
      if (Math.abs(customShareTotal - form.totalAmount) > 0.01) {
        return "個別負担額の合計を合計金額と一致させてください。";
      }
    }
    return "";
  };

  const resetForm = () => {
    setForm(makeEmptyReportForm(selectedTrip));
    setEditingId("");
  };

  const handleToggleParticipant = (member: string) => {
    setForm((prev) => {
      const exists = prev.participants.includes(member);
      const nextParticipants = exists
        ? prev.participants.filter((name) => name !== member)
        : [...prev.participants, member];

      const nextShares = { ...prev.shares };
      if (!exists && nextShares[member] == null) nextShares[member] = 0;
      if (exists) delete nextShares[member];

      return {
        ...prev,
        participants: nextParticipants,
        shares: nextShares,
      };
    });
  };

  const startEdit = (record: ExpenseRecord) => {
    const password = window.prompt("編集パスワードを入力してください");
    if (password !== EDIT_PASSWORD) {
      window.alert("パスワードが違います。");
      return;
    }

    setEditingId(record.id);
    setForm({
      id: record.id,
      inputBy: record.inputBy,
      paidBy: record.paidBy,
      title: record.title,
      splitType: record.splitType,
      participants: record.participants,
      totalAmount: record.totalAmount,
      shares: record.shares,
      createdAt: record.createdAt,
    });
    setMessage("");
    setErrorMessage("");
  };

  const deleteRecordWithPassword = async (recordId: string) => {
    const password = window.prompt("削除パスワードを入力してください");
    if (password !== DELETE_PASSWORD) {
      window.alert("パスワードが違います。");
      return;
    }

    try {
      if (supabase) {
        const { error } = await supabase.from("payments").delete().eq("id", recordId);
        if (error) throw error;
      }

      setData((prev) =>
        normalizeAppDataShape({
          ...prev,
          records: removeRecord(prev.records, recordId),
        }),
      );

      setMessage("削除しました。");
      setErrorMessage("");

      if (editingId === recordId) {
        resetForm();
      }
    } catch (error) {
  const detail = getErrorDetail(error);
  console.error("支払い削除エラー:", error);
  setErrorMessage(`削除に失敗しました。詳細: ${detail}`);
  setMessage("");
}
  };

  const save = async () => {
    setMessage("");
    setErrorMessage("");

    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const nextRecord: ExpenseRecord = {
      id: editingId || crypto.randomUUID(),
      tripId: selectedTrip.id,
      inputBy: form.inputBy,
      paidBy: form.paidBy,
      title: form.title.trim(),
      splitType: form.splitType,
      participants: form.participants,
      shares: currentShares,
      totalAmount: form.totalAmount,
      createdAt: form.createdAt || nowString(),
    };

    const payload = {
      id: nextRecord.id,
      trip_id: nextRecord.tripId,
      input_by: nextRecord.inputBy,
      paid_by: nextRecord.paidBy,
      title: nextRecord.title,
      split_type: nextRecord.splitType,
      participants: nextRecord.participants,
      shares: nextRecord.shares,
      total_amount: nextRecord.totalAmount,
      created_at_text: nextRecord.createdAt,
    };

    try {
      if (supabase) {
        const { error } = await supabase.from("payments").upsert(payload);
        if (error) throw error;
      }

      setData((prev) =>
        normalizeAppDataShape({
          ...prev,
          records: upsertRecord(prev.records, nextRecord),
        }),
      );

      setMessage(editingId ? "更新しました。" : "保存しました。");
      setErrorMessage("");
      resetForm();
    } catch (error) {
  const detail = getErrorDetail(error);
  console.error("支払い保存エラー:", error);
  setErrorMessage(`保存に失敗しました。詳細: ${detail}`);
  setMessage("");
}
  };

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-4 text-lg font-bold text-slate-900">
          {editingId ? "支払い編集" : "支払い登録"}
        </div>

        <div className="space-y-4">
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">入力者</div>
            <select
              value={form.inputBy}
              onChange={(e) => setForm((prev) => ({ ...prev, inputBy: e.target.value }))}
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
            >
              <option value="">選択してください</option>
              {selectedTrip.members.map((member) => (
                <option key={member} value={member}>
                  {member}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">支払者</div>
            <select
              value={form.paidBy}
              onChange={(e) => setForm((prev) => ({ ...prev, paidBy: e.target.value }))}
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
            >
              <option value="">選択してください</option>
              {selectedTrip.members.map((member) => (
                <option key={member} value={member}>
                  {member}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">項目名</div>
            <input
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              placeholder="例: 夜ごはん代"
            />
          </div>

          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">合計金額</div>
            <input
              type="number"
              value={form.totalAmount || ""}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  totalAmount: Number(e.target.value || 0),
                }))
              }
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              placeholder="0"
            />
          </div>

          <div>
            <div className="mb-2 text-sm font-medium text-slate-700">割り勘方法</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, splitType: "equal" }))}
                className={`rounded-2xl px-4 py-3 font-medium ${
                  form.splitType === "equal"
                    ? "bg-lime-500 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                均等
              </button>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, splitType: "custom" }))}
                className={`rounded-2xl px-4 py-3 font-medium ${
                  form.splitType === "custom"
                    ? "bg-lime-500 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                個別
              </button>
            </div>
          </div>

          <div>
            <div className="mb-2 text-sm font-medium text-slate-700">参加者</div>
            <div className="grid grid-cols-2 gap-2">
              {selectedTrip.members.map((member) => {
                const active = form.participants.includes(member);
                return (
                  <button
                    key={member}
                    type="button"
                    onClick={() => handleToggleParticipant(member)}
                    className={`rounded-2xl px-4 py-3 text-sm font-medium ${
                      active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {member}
                  </button>
                );
              })}
            </div>
          </div>

          {form.splitType === "custom" && (
            <div>
              <div className="mb-2 text-sm font-medium text-slate-700">個別負担額</div>
              <div className="space-y-2">
                {form.participants.map((member) => (
                  <div key={member} className="flex items-center gap-3">
                    <div className="w-20 text-sm font-medium text-slate-700">{member}</div>
                    <input
                      type="number"
                      value={form.shares[member] ?? ""}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          shares: {
                            ...prev.shares,
                            [member]: Number(e.target.value || 0),
                          },
                        }))
                      }
                      className="flex-1 rounded-2xl border border-slate-300 px-4 py-3"
                    />
                    <div className="text-sm text-slate-500">円</div>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-sm text-slate-600">
                合計: {customShareTotal}円 / 入力合計: {form.totalAmount}円
              </div>
            </div>
          )}

          {form.splitType === "equal" && (
            <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
              {form.participants.length === 0 ? (
                <div>参加者を選択してください。</div>
              ) : (
                <div className="space-y-1">
                  {Object.entries(computedEqualShares).map(([name, amount]) => (
                    <div key={name} className="flex justify-between">
                      <span>{name}</span>
                      <span>{amount}円</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {message && <div className="text-sm font-medium text-emerald-700">{message}</div>}
          {errorMessage && <div className="text-sm font-medium text-rose-700">{errorMessage}</div>}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void save()}
              className="rounded-2xl bg-lime-500 px-4 py-3 font-semibold text-white"
            >
              {editingId ? "更新する" : "保存する"}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-2xl bg-slate-100 px-4 py-3 font-semibold text-slate-700"
            >
              入力を戻す
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-3 text-lg font-bold text-slate-900">登録済み支払い</div>
        <div className="space-y-3">
          {tripRecords.map((record) => (
            <div key={record.id} className="rounded-2xl border border-slate-200 p-4">
              <div className="font-semibold text-slate-900">{record.title}</div>
              <div className="mt-1 text-sm text-slate-600">
                {record.totalAmount}円 / 支払者: {record.paidBy}
              </div>
              <div className="mt-1 text-sm text-slate-600">作成日時: {record.createdAt}</div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(record)}
                  className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white"
                >
                  編集
                </button>
                <button
                  type="button"
                  onClick={() => void deleteRecordWithPassword(record.id)}
                  className="rounded-xl bg-rose-100 px-3 py-2 text-sm font-medium text-rose-700"
                >
                  削除
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminPageContent({
  data,
  setData,
  selectedTripId,
  setSelectedTripId,
}: AdminPageContentProps) {
  const [isAuthed, setIsAuthed] = useState(false);
  const [newPerson, setNewPerson] = useState("");
  const [newTripName, setNewTripName] = useState("");
  const [newTripStartDate, setNewTripStartDate] = useState("");
  const [newTripEndDate, setNewTripEndDate] = useState("");
  const [tripBasicForm, setTripBasicForm] = useState<TripBasicForm>({ name: "", startDate: "", endDate: "" });
  const [basicSaving, setBasicSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const selectedTrip = data.trips.find((trip) => trip.id === selectedTripId);

  useEffect(() => {
    setTripBasicForm(makeTripBasicForm(selectedTrip));
  }, [selectedTrip]);

  const authenticate = () => {
  const password = window.prompt("管理者パスワードを入力してください");
  if (password === ADMIN_PASSWORD) {
    setIsAuthed(true);
    return;
  }
  window.alert("パスワードが違います。");
};

  const applyState = (updater: (prev: AppData) => AppData) => {
    setData((prev) => normalizeAppDataShape(updater(prev)));
  };

  const addPerson = async () => {
    setMessage("");
    setErrorMessage("");

    const name = newPerson.trim();
    if (!name) {
      setErrorMessage("名前を入力してください。");
      return;
    }
    if (data.people.includes(name)) {
      setErrorMessage("その名前はすでに存在します。");
      return;
    }

    try {
      if (supabase) {
        const { error } = await supabase.from("people").insert({ name });
        if (error) throw error;
      }

      applyState((prev) => ({
        ...prev,
        people: [...prev.people, name],
      }));

      setNewPerson("");
      setMessage("メンバーを追加しました。");
    } catch (error) {
      const detail = getErrorDetail(error);
      console.error("メンバー追加エラー:", error);
      setErrorMessage(`メンバー追加に失敗しました。詳細: ${detail}`);
    }
  };

  const addTrip = async () => {
  setMessage("");
  setErrorMessage("");

  if (!newTripName.trim()) {
    setErrorMessage("旅行名を入力してください。");
    return;
  }

  if (!newTripStartDate) {
    setErrorMessage("開始日を入力してください。");
    return;
  }

  if (!newTripEndDate) {
    setErrorMessage("終了日を入力してください。");
    return;
  }

  const newTrip: Trip = {
    id: crypto.randomUUID(),
    name: newTripName.trim(),
    startDate: newTripStartDate,
    endDate: newTripEndDate,
    planners: [],
    members: [],
    priorities: [],
    status: "進行中",
  };

  try {
    if (supabase) {
      const { error } = await supabase.from("trips").insert({
        id: newTrip.id,
        name: newTrip.name,
        start_date: newTrip.startDate,
        end_date: newTrip.endDate,
        planners: newTrip.planners,
        members: newTrip.members,
        priorities: newTrip.priorities,
        status: newTrip.status,
      });
      if (error) throw error;
    }

    applyState((prev) => ({
      ...prev,
      trips: [newTrip, ...prev.trips],
    }));

    setSelectedTripId(newTrip.id);
    setNewTripName("");
    setNewTripStartDate("");
    setNewTripEndDate("");
    setMessage("旅行を追加しました。");
    } catch (error) {
    const detail = getErrorDetail(error);
    console.error("旅行追加エラー:", error);
    setErrorMessage(`旅行追加に失敗しました。詳細: ${detail}`);
  }
};

  const updateTrip = async (nextTrip: Trip) => {
    setMessage("");
    setErrorMessage("");

    const normalizedTrip = normalizeAppDataShape({
      people: data.people,
      trips: [nextTrip],
      records: [],
    }).trips[0];

    try {
      if (supabase) {
        const { error } = await supabase
          .from("trips")
          .update({
            name: normalizedTrip.name,
            start_date: normalizedTrip.startDate || null,
            end_date: normalizedTrip.endDate || null,
            planners: normalizedTrip.planners,
            members: normalizedTrip.members,
            priorities: normalizedTrip.priorities,
            status: normalizedTrip.status,
          })
          .eq("id", normalizedTrip.id);

        if (error) throw error;
      }

      applyState((prev) => ({
        ...prev,
        trips: replaceTrip(prev.trips, normalizedTrip),
      }));

      setMessage("旅行情報を更新しました。");
      } catch (error) {
      const detail = getErrorDetail(error);
      console.error("旅行情報更新エラー:", error);
      setErrorMessage(`旅行情報の更新に失敗しました。詳細: ${detail}`);
  }
  };

  const saveTripBasicInfo = async () => {
    if (!selectedTrip) return;

    setBasicSaving(true);
    setMessage("");
    setErrorMessage("");

    try {
      await updateTrip({
        ...selectedTrip,
        name: tripBasicForm.name.trim() || selectedTrip.name,
        startDate: tripBasicForm.startDate,
        endDate: tripBasicForm.endDate,
      });
    } finally {
      setBasicSaving(false);
    }
  };

  const resetTripBasicInfo = () => {
    setTripBasicForm(makeTripBasicForm(selectedTrip));
  };

  const toggleTripMember = async (member: string) => {
    if (!selectedTrip) return;

    const exists = selectedTrip.members.includes(member);
    const nextMembers = exists
      ? selectedTrip.members.filter((name) => name !== member)
      : [...selectedTrip.members, member];

    const nextTrip: Trip = {
      ...selectedTrip,
      members: nextMembers,
      planners: selectedTrip.planners.filter((name) => nextMembers.includes(name)),
      priorities: [
        ...selectedTrip.priorities.filter((name) => nextMembers.includes(name)),
        ...nextMembers.filter((name) => !selectedTrip.priorities.includes(name)),
      ],
    };

    await updateTrip(nextTrip);
  };

  const togglePlanner = async (member: string) => {
    if (!selectedTrip || !selectedTrip.members.includes(member)) return;

    const exists = selectedTrip.planners.includes(member);
    const nextTrip: Trip = {
      ...selectedTrip,
      planners: exists
        ? selectedTrip.planners.filter((name) => name !== member)
        : [...selectedTrip.planners, member],
    };

    await updateTrip(nextTrip);
  };

  const movePriority = async (member: string, direction: "up" | "down") => {
    if (!selectedTrip) return;

    const list = [...selectedTrip.priorities];
    const index = list.indexOf(member);
    if (index === -1) return;

    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= list.length) return;

    [list[index], list[swapIndex]] = [list[swapIndex], list[index]];

    await updateTrip({
      ...selectedTrip,
      priorities: list,
    });
  };

  const updateTripStatus = async (status: TripStatus) => {
    if (!selectedTrip) return;
    await updateTrip({
      ...selectedTrip,
      status,
    });
  };

  if (!isAuthed) {
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <button
          type="button"
          onClick={authenticate}
          className="w-full rounded-2xl bg-slate-900 px-4 py-4 font-semibold text-white"
        >
          管理画面に入る
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-3 text-lg font-bold text-slate-900">メンバー追加</div>
        <div className="flex gap-2">
          <input
            value={newPerson}
            onChange={(e) => setNewPerson(e.target.value)}
            className="flex-1 rounded-2xl border border-slate-300 px-4 py-3"
            placeholder="名前"
          />
          <button
            type="button"
            onClick={() => void addPerson()}
            className="rounded-2xl bg-lime-500 px-4 py-3 font-semibold text-white"
          >
            追加
          </button>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-3 text-lg font-bold text-slate-900">旅行追加</div>
        <div className="space-y-3">
          <input
            value={newTripName}
            onChange={(e) => setNewTripName(e.target.value)}
            className="w-full rounded-2xl border border-slate-300 px-4 py-3"
            placeholder="旅行名"
          />
          <input
            type="date"
            value={newTripStartDate}
            onChange={(e) => setNewTripStartDate(e.target.value)}
            className="w-full rounded-2xl border border-slate-300 px-4 py-3"
          />
          <input
            type="date"
            value={newTripEndDate}
            onChange={(e) => setNewTripEndDate(e.target.value)}
            className="w-full rounded-2xl border border-slate-300 px-4 py-3"
          />
          <button
            type="button"
            onClick={() => void addTrip()}
            className="w-full rounded-2xl bg-slate-900 px-4 py-3 font-semibold text-white"
          >
            旅行を追加
          </button>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-3 text-lg font-bold text-slate-900">旅行選択</div>
        <select
          value={selectedTripId}
          onChange={(e) => setSelectedTripId(e.target.value)}
          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
        >
          {data.trips.map((trip) => (
            <option key={trip.id} value={trip.id}>
              {trip.name}
            </option>
          ))}
        </select>
      </section>

      {selectedTrip && (
        <>
          <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="mb-3 text-lg font-bold text-slate-900">旅行基本情報</div>

            <div className="space-y-3">
              <div>
                <div className="mb-1 text-sm font-medium text-slate-700">旅行名</div>
                <input
                  value={tripBasicForm.name}
                  onChange={(e) =>
                    setTripBasicForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                />
              </div>

              <div>
                <div className="mb-1 text-sm font-medium text-slate-700">開始日</div>
                <input
                  type="date"
                  value={tripBasicForm.startDate}
                  onChange={(e) =>
                    setTripBasicForm((prev) => ({ ...prev, startDate: e.target.value }))
                  }
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                />
              </div>

              <div>
                <div className="mb-1 text-sm font-medium text-slate-700">終了日</div>
                <input
                  type="date"
                  value={tripBasicForm.endDate}
                  onChange={(e) =>
                    setTripBasicForm((prev) => ({ ...prev, endDate: e.target.value }))
                  }
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void saveTripBasicInfo()}
                  disabled={basicSaving}
                  className="rounded-2xl bg-lime-500 px-4 py-3 font-semibold text-white disabled:opacity-60"
                >
                  {basicSaving ? "保存中..." : "基本情報を保存"}
                </button>
                <button
                  type="button"
                  onClick={resetTripBasicInfo}
                  disabled={basicSaving}
                  className="rounded-2xl bg-slate-100 px-4 py-3 font-semibold text-slate-700 disabled:opacity-60"
                >
                  リセット
                </button>
              </div>

              <div>
                <div className="mb-2 text-sm font-medium text-slate-700">状態</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void updateTripStatus("進行中")}
                    className={`rounded-2xl px-4 py-3 font-medium ${
                      selectedTrip.status === "進行中"
                        ? "bg-emerald-500 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    進行中
                  </button>
                  <button
                    type="button"
                    onClick={() => void updateTripStatus("終了")}
                    className={`rounded-2xl px-4 py-3 font-medium ${
                      selectedTrip.status === "終了"
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    終了
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="mb-3 text-lg font-bold text-slate-900">メンバー設定</div>
            <div className="grid grid-cols-2 gap-2">
              {data.people.map((person) => {
                const active = selectedTrip.members.includes(person);
                return (
                  <button
                    key={person}
                    type="button"
                    onClick={() => void toggleTripMember(person)}
                    className={`rounded-2xl px-4 py-3 text-sm font-medium ${
                      active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {person}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="mb-3 text-lg font-bold text-slate-900">計画者設定</div>
            <div className="grid grid-cols-2 gap-2">
              {selectedTrip.members.map((member) => {
                const active = selectedTrip.planners.includes(member);
                return (
                  <button
                    key={member}
                    type="button"
                    onClick={() => void togglePlanner(member)}
                    className={`rounded-2xl px-4 py-3 text-sm font-medium ${
                      active ? "bg-lime-500 text-white" : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {member}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="mb-3 text-lg font-bold text-slate-900">優先順位</div>
            <div className="space-y-2">
              {selectedTrip.priorities.map((member, index) => (
                <div
                  key={member}
                  className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3"
                >
                  <div className="font-medium text-slate-900">
                    {index + 1}. {member}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void movePriority(member, "up")}
                      className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => void movePriority(member, "down")}
                      className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200"
                    >
                      ↓
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {message && (
        <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {message}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {errorMessage}
        </div>
      )}
    </div>
  );
}