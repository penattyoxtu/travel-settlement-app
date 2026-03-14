"use client";

import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import Link from "next/link";
import {
  ADMIN_AUTH_KEY,
  ADMIN_PASSWORD,
  DELETE_PASSWORD,
  EDIT_PASSWORD,
  STORAGE_KEY,
  initialData,
} from "../lib/constants";
import {
  computeBalances,
  computeEqualShares,
  computeTransfers,
  csvEscape,
  downloadTextFile,
  nowString,
  sumShares,
} from "../lib/utils";
import { AppData, BalanceRow, ExpenseRecord, SplitType, TransferRow, Trip } from "../lib/types";
type ReportFormState = {
  inputBy: string;
  paidBy: string;
  title: string;
  splitType: SplitType;
  participantMode: "all" | "custom";
  participants: string[];
  totalAmount: string;
  customShares: Record<string, string>;
};

function createDefaultReportForm(trip: Trip | null): ReportFormState {
  const firstMember = trip?.members[0] ?? "";
  return {
    inputBy: firstMember,
    paidBy: firstMember,
    title: "",
    splitType: "equal",
    participantMode: "all",
    participants: trip?.members ?? [],
    totalAmount: "",
    customShares: {},
  };
}

export function useAppData() {
  const [data, setData] = useState<AppData>(initialData);
  const [selectedTripId, setSelectedTripId] = useState<string>(initialData.trips[0]?.id ?? "");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as AppData;
        setData(parsed);
        if (parsed.trips.length > 0) {
          setSelectedTripId(parsed.trips[0].id);
        }
      } catch {
        setData(initialData);
      }
    }
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data, isLoaded]);

  const selectedTrip = useMemo(() => {
    return data.trips.find((trip) => trip.id === selectedTripId) ?? data.trips[0] ?? null;
  }, [data.trips, selectedTripId]);

  const tripRecords = useMemo(() => {
    if (!selectedTrip) return [];
    return data.records
      .filter((record) => record.tripId === selectedTrip.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.records, selectedTrip]);

  const balances = useMemo<BalanceRow[]>(() => {
    if (!selectedTrip) return [];
    return computeBalances(selectedTrip, tripRecords);
  }, [selectedTrip, tripRecords]);

  const transfers = useMemo<TransferRow[]>(() => {
    if (!selectedTrip) return [];
    return computeTransfers(selectedTrip, balances);
  }, [selectedTrip, balances]);

  const setAdminAuthenticated = (value: boolean) => {
    localStorage.setItem(ADMIN_AUTH_KEY, value ? "true" : "false");
  };

  const isAdminAuthenticated = () => {
    return localStorage.getItem(ADMIN_AUTH_KEY) === "true";
  };

  return {
    data,
    setData,
    selectedTrip,
    selectedTripId,
    setSelectedTripId,
    tripRecords,
    balances,
    transfers,
    isLoaded,
    isAdminAuthenticated,
    setAdminAuthenticated,
  };
}

export function TopPageContent({
  trips,
  selectedTripId,
  onSelectTrip,
}: {
  trips: Trip[];
  selectedTripId: string;
  onSelectTrip: (tripId: string) => void;
}) {
  return (
    <section className="space-y-6">
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="text-sm leading-6 text-slate-600">
          旅行ごとの立替や割り勘を記録して、
          <br />
          今だれがだれにいくら払うべきかを分かりやすく確認できます。
        </div>
      </div>

      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="text-sm font-semibold text-slate-900">旅行を選ぶ</div>
        <div className="mt-3 space-y-2">
          {trips.map((trip) => (
            <button
              key={trip.id}
              onClick={() => onSelectTrip(trip.id)}
              className={`w-full rounded-2xl px-4 py-3 text-left text-sm transition ${
                selectedTripId === trip.id
                  ? "bg-lime-100 text-lime-900 ring-1 ring-lime-300"
                  : "bg-slate-50 text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
              }`}
            >
              <div className="font-semibold">{trip.name}</div>
              <div className="mt-1 text-xs opacity-80">
                {trip.startDate} 〜 {trip.endDate}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4">
        <Link
          href="/report"
          className="rounded-3xl bg-white px-5 py-4 text-left shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
        >
          <div className="text-lg font-semibold text-slate-900">清算を報告する</div>
          <div className="mt-1 text-sm text-slate-600">
            支払者・対象者・金額を入力して記録します
          </div>
        </Link>

        <Link
          href={`/trips/${selectedTripId}`}
          className="rounded-3xl bg-white px-5 py-4 text-left shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
        >
          <div className="text-lg font-semibold text-slate-900">現在の清算を確認する</div>
          <div className="mt-1 text-sm text-slate-600">
            参加者ごとの収支や、最終送金案を確認します
          </div>
        </Link>

        <Link
          href="/admin/enter"
          className="rounded-3xl bg-white px-5 py-4 text-left shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
        >
          <div className="text-lg font-semibold text-slate-900">管理画面</div>
          <div className="mt-1 text-sm text-slate-600">
            旅行作成、参加メンバー、優先順位、計画者を設定します
          </div>
        </Link>
      </div>
    </section>
  );
}

export function TripDetailContent({
  trip,
  records,
  balances,
  transfers,
  onExportSplitCsv,
  onDeleteRecord,
}: {
  trip: Trip;
  records: ExpenseRecord[];
  balances: BalanceRow[];
  transfers: TransferRow[];
  onExportSplitCsv: () => void;
  onDeleteRecord: (recordId: string) => void;
}) {
  return (
    <section className="space-y-4">
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">参加者ごとの現在収支</h2>
          <button
            onClick={onExportSplitCsv}
            className="rounded-2xl bg-lime-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-lime-700"
          >
            CSV分割出力
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {balances.map((person) => (
            <Link
              key={person.name}
              href={`/trips/${trip.id}/people/${encodeURIComponent(person.name)}`}
              className="block rounded-2xl bg-slate-50 px-4 py-3 transition hover:bg-slate-100"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{person.name}</div>
                  <div className="mt-1 text-xs text-slate-500">
                    厳密値 {person.exact.toFixed(3)}円
                  </div>
                </div>

                <div
                  className={`text-sm font-bold ${
                    person.rounded >= 0 ? "text-lime-700" : "text-rose-600"
                  }`}
                >
                  {person.rounded >= 0 ? "受取 " : "支払 "}
                  {person.rounded >= 0 ? "+" : ""}
                  {person.rounded.toLocaleString()}円
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">最終送金案</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          送金回数をなるべく少なくし、同条件では計画者・優先順位を反映した案です。
        </p>

        <div className="mt-4 space-y-3">
          {transfers.length === 0 && (
            <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              送金は不要です。
            </div>
          )}

          {transfers.map((transfer, index) => (
            <div
              key={`${transfer.from}-${transfer.to}-${index}`}
              className="rounded-2xl bg-slate-50 px-4 py-3"
            >
              <div className="text-sm font-semibold text-slate-900">
                {transfer.from} → {transfer.to}
              </div>
              <div className="mt-1 text-sm text-slate-600">
                {transfer.amount.toLocaleString()}円を振り込む
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">履歴</h2>
        <div className="mt-4 space-y-3">
          {records.length === 0 && (
            <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              履歴はまだありません。
            </div>
          )}

          {records.map((record) => (
            <div key={record.id} className="rounded-2xl bg-slate-50 px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{record.title}</div>
                  <div className="mt-1 text-xs text-slate-500">{record.createdAt}</div>
                </div>

                <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
                  {record.splitType === "equal" ? "割り勘" : "個別"}
                </span>
              </div>

              <div className="mt-3 space-y-1 text-sm text-slate-600">
                <p>入力者: {record.inputBy}</p>
                <p>支払者: {record.paidBy}</p>
                <p>対象者: {record.participants.join("、")}</p>
                <p>合計金額: {record.totalAmount.toLocaleString()}円</p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <Link
                  href={`/report?editId=${record.id}`}
                  className="rounded-2xl bg-white px-4 py-3 text-center text-sm font-semibold text-slate-900 ring-1 ring-slate-200 transition hover:bg-slate-100"
                >
                  編集
                </Link>
                <button
                  onClick={() => onDeleteRecord(record.id)}
                  className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-rose-600 ring-1 ring-slate-200 transition hover:bg-rose-50"
                >
                  削除
                </button>
              </div>

              <div className="mt-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                <div className="text-xs font-medium text-slate-500">負担明細</div>
                <div className="mt-2 space-y-1 text-sm text-slate-600">
                  {Object.entries(record.shares).map(([name, amount]) => (
                    <div key={name} className="flex justify-between gap-3">
                      <span>{name}</span>
                      <span>{amount.toLocaleString()}円</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">計算確認</h2>
        <div className="mt-3 space-y-2 text-sm text-slate-600">
          <p>
            全履歴合計: {records.reduce((sum, record) => sum + record.totalAmount, 0).toLocaleString()}円
          </p>
          <p>収支合計: {balances.reduce((sum, row) => sum + row.exact, 0).toFixed(3)}円</p>
          <p>丸め後収支合計: {balances.reduce((sum, row) => sum + row.rounded, 0)}円</p>
          <p>
            送金案合計: {transfers.reduce((sum, row) => sum + row.amount, 0).toLocaleString()}円
          </p>
        </div>
      </div>
    </section>
  );
}

export function PersonDetailContent({
  personName,
  balance,
  records,
}: {
  personName: string;
  balance?: BalanceRow;
  records: ExpenseRecord[];
}) {
  const relatedRecords = records.filter(
    (record) => record.paidBy === personName || record.participants.includes(personName)
  );

  return (
    <section className="space-y-4">
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">{personName} の詳細</h2>
        <div className="mt-4 space-y-2 text-sm text-slate-600">
          <p>厳密差額: {balance?.exact.toFixed(3) ?? "0.000"}円</p>
          <p>最終差額: {balance?.rounded ?? 0}円</p>
        </div>
      </div>

      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">関連履歴</h2>
        <div className="mt-4 space-y-3">
          {relatedRecords.length === 0 && (
            <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              関連履歴はありません。
            </div>
          )}

          {relatedRecords.map((record) => {
            const ownShare = record.shares[personName] ?? 0;
            const isPayer = record.paidBy === personName;
            return (
              <div key={record.id} className="rounded-2xl bg-slate-50 px-4 py-4">
                <div className="text-sm font-semibold text-slate-900">{record.title}</div>
                <div className="mt-1 text-xs text-slate-500">{record.createdAt}</div>
                <div className="mt-3 space-y-1 text-sm text-slate-600">
                  <p>支払者: {record.paidBy}</p>
                  <p>自分の負担額: {ownShare.toLocaleString()}円</p>
                  <p>立替: {isPayer ? "あり" : "なし"}</p>
                  <p>対象者: {record.participants.join("、")}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function ReportPageContent({
  data,
  setData,
  selectedTrip,
  editId,
}: {
  data: AppData;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
  selectedTrip: Trip;
  editId?: string | null;
}) {
  const [form, setForm] = useState<ReportFormState>(createDefaultReportForm(selectedTrip));
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);

  useEffect(() => {
    setForm(createDefaultReportForm(selectedTrip));
    setEditingRecordId(null);
  }, [selectedTrip.id]);

  useEffect(() => {
    if (!editId) return;
    const target = data.records.find((record) => record.id === editId);
    if (!target) return;

    const password = prompt("編集用パスワードを入力してください。");
    if (password !== EDIT_PASSWORD) {
      alert("パスワードが違います。");
      return;
    }

    setEditingRecordId(target.id);
    setForm({
      inputBy: target.inputBy,
      paidBy: target.paidBy,
      title: target.title,
      splitType: target.splitType,
      participantMode:
        target.participants.length === selectedTrip.members.length ? "all" : "custom",
      participants: target.participants,
      totalAmount: String(target.totalAmount),
      customShares: Object.fromEntries(
        Object.entries(target.shares).map(([k, v]) => [k, String(v)])
      ),
    });
  }, [editId, data.records, selectedTrip.members.length]);

  const activeParticipants =
    form.participantMode === "all" ? selectedTrip.members : form.participants;

  const customShareTotal = Object.values(form.customShares).reduce((sum, raw) => {
    const n = Number(raw || 0);
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);

  const toggleParticipant = (name: string) => {
    setForm((prev) => ({
      ...prev,
      participants: prev.participants.includes(name)
        ? prev.participants.filter((item) => item !== name)
        : [...prev.participants, name],
    }));
  };

  const reset = () => {
    setForm(createDefaultReportForm(selectedTrip));
    setEditingRecordId(null);
  };

  const save = () => {
    if (!form.inputBy) return alert("入力者を選んでください。");
    if (!form.paidBy) return alert("支払者を選んでください。");
    if (!form.title.trim()) return alert("清算内容を入力してください。");
    if (activeParticipants.length === 0) return alert("対象者を1人以上選んでください。");
    if (!activeParticipants.includes(form.paidBy)) {
      return alert("支払者は対象者に含めてください。");
    }

    let shares: Record<string, number> = {};
    let totalAmount = 0;

    if (form.splitType === "equal") {
      const total = Number(form.totalAmount);
      if (!Number.isFinite(total) || total <= 0) {
        return alert("支払総額を正しく入力してください。");
      }
      shares = computeEqualShares(total, activeParticipants);
      totalAmount = Number(sumShares(shares).toFixed(3));
    } else {
      shares = {};
      for (const name of activeParticipants) {
        const amount = Number(form.customShares[name] || 0);
        if (!Number.isFinite(amount) || amount < 0) {
          return alert(`${name} の金額を正しく入力してください。`);
        }
        shares[name] = Number(amount.toFixed(3));
      }
      totalAmount = Number(sumShares(shares).toFixed(3));
      if (totalAmount <= 0) return alert("個別金額の合計が0円です。");
      const ok = confirm(`個別金額の合計は ${totalAmount.toLocaleString()}円 です。登録しますか？`);
      if (!ok) return;
    }

    const record: ExpenseRecord = {
      id: editingRecordId ?? `record-${Date.now()}`,
      tripId: selectedTrip.id,
      inputBy: form.inputBy,
      paidBy: form.paidBy,
      title: form.title.trim(),
      splitType: form.splitType,
      participants: [...activeParticipants],
      shares,
      totalAmount,
      createdAt: nowString(),
    };

    setData((prev) => {
      const withoutOld = editingRecordId
        ? prev.records.filter((item) => item.id !== editingRecordId)
        : prev.records;

      return {
        ...prev,
        records: [...withoutOld, record],
      };
    });

    alert(editingRecordId ? "編集を保存しました。" : "清算記録を保存しました。");
    reset();
  };

  return (
    <section className="space-y-4">
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">
          {editingRecordId ? "清算記録を編集" : "清算を報告する"}
        </h2>

        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">だれが入力するか</label>
            <select
              value={form.inputBy}
              onChange={(e) => setForm((prev) => ({ ...prev, inputBy: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
            >
              {selectedTrip.members.map((member) => (
                <option key={member} value={member}>
                  {member}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">支払者</label>
            <select
              value={form.paidBy}
              onChange={(e) => setForm((prev) => ({ ...prev, paidBy: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
            >
              {selectedTrip.members.map((member) => (
                <option key={member} value={member}>
                  {member}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">清算内容</label>
            <input
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="例: 夜ごはん代"
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">対象者</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    participantMode: "all",
                    participants: selectedTrip.members,
                  }))
                }
                className={`rounded-2xl px-4 py-3 text-sm font-semibold ${
                  form.participantMode === "all"
                    ? "bg-lime-600 text-white"
                    : "bg-white text-slate-900 ring-1 ring-slate-200"
                }`}
              >
                全員
              </button>
              <button
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    participantMode: "custom",
                    participants:
                      prev.participants.length > 0
                        ? prev.participants
                        : [prev.paidBy || selectedTrip.members[0] || ""],
                  }))
                }
                className={`rounded-2xl px-4 py-3 text-sm font-semibold ${
                  form.participantMode === "custom"
                    ? "bg-lime-600 text-white"
                    : "bg-white text-slate-900 ring-1 ring-slate-200"
                }`}
              >
                個別
              </button>
            </div>

            {form.participantMode === "custom" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {selectedTrip.members.map((member) => (
                  <label
                    key={member}
                    className="flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={form.participants.includes(member)}
                      onChange={() => toggleParticipant(member)}
                    />
                    <span>{member}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">清算方法</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setForm((prev) => ({ ...prev, splitType: "equal" }))}
                className={`rounded-2xl px-4 py-3 text-sm font-semibold ${
                  form.splitType === "equal"
                    ? "bg-lime-600 text-white"
                    : "bg-white text-slate-900 ring-1 ring-slate-200"
                }`}
              >
                割り勘
              </button>
              <button
                onClick={() => setForm((prev) => ({ ...prev, splitType: "custom" }))}
                className={`rounded-2xl px-4 py-3 text-sm font-semibold ${
                  form.splitType === "custom"
                    ? "bg-lime-600 text-white"
                    : "bg-white text-slate-900 ring-1 ring-slate-200"
                }`}
              >
                個別入力
              </button>
            </div>
          </div>

          {form.splitType === "equal" && (
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">実際に支払った金額</label>
              <input
                value={form.totalAmount}
                onChange={(e) => setForm((prev) => ({ ...prev, totalAmount: e.target.value }))}
                inputMode="decimal"
                placeholder="例: 8400"
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
              />
            </div>
          )}

          {form.splitType === "custom" && (
            <div>
              <div className="mb-2 block text-sm font-medium text-slate-700">対象者ごとの金額</div>
              <div className="space-y-2">
                {activeParticipants.map((member) => (
                  <div key={member} className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3">
                    <div className="min-w-20 text-sm font-medium text-slate-800">{member}</div>
                    <input
                      value={form.customShares[member] ?? ""}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          customShares: {
                            ...prev.customShares,
                            [member]: e.target.value,
                          },
                        }))
                      }
                      inputMode="decimal"
                      placeholder="金額"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none"
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2 text-sm font-medium text-slate-700">
                自動計算合計: {customShareTotal.toLocaleString()}円
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={save}
              className="rounded-2xl bg-lime-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-lime-700"
            >
              {editingRecordId ? "編集を保存" : "記録を保存"}
            </button>
            <button
              onClick={reset}
              className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 ring-1 ring-slate-200 transition hover:bg-slate-50"
            >
              入力をリセット
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function AdminEnterContent({
  onSuccess,
}: {
  onSuccess: () => void;
}) {
  const [password, setPassword] = useState("");

  const handleEnter = () => {
    if (password === ADMIN_PASSWORD) {
      onSuccess();
      alert("管理画面を開けます。");
      return;
    }
    alert("パスワードが違います。");
  };

  return (
    <section className="space-y-4">
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">管理画面の確認</h2>
        <p className="mt-2 text-sm text-slate-600">
          管理画面を開くにはパスワードが必要です。
        </p>

        <div className="mt-4 space-y-3">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="パスワードを入力"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
          />
          <button
            onClick={handleEnter}
            className="w-full rounded-2xl bg-lime-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-lime-700"
          >
            管理画面へ進む
          </button>
        </div>
      </div>
    </section>
  );
}

export function AdminPageContent({
  data,
  setData,
  selectedTrip,
  setSelectedTripId,
}: {
  data: AppData;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
  selectedTrip: Trip;
  setSelectedTripId: (tripId: string) => void;
}) {
  const [newPersonName, setNewPersonName] = useState("");
  const [newTripName, setNewTripName] = useState("");
  const [newTripStart, setNewTripStart] = useState("");
  const [newTripEnd, setNewTripEnd] = useState("");

  const addPerson = () => {
    const name = newPersonName.trim();
    if (!name) return;
    if (data.people.includes(name)) {
      alert("その名前はすでに存在します。");
      return;
    }
    setData((prev) => ({
      ...prev,
      people: [...prev.people, name],
    }));
    setNewPersonName("");
  };

  const addTrip = () => {
    const name = newTripName.trim();
    if (!name || !newTripStart || !newTripEnd) {
      alert("旅行名・開始日・終了日を入力してください。");
      return;
    }
    const id = `trip-${Date.now()}`;
    const trip: Trip = {
      id,
      name,
      startDate: newTripStart,
      endDate: newTripEnd,
      planners: [],
      members: [],
      priorities: [],
      status: "進行中",
    };
    setData((prev) => ({
      ...prev,
      trips: [trip, ...prev.trips],
    }));
    setSelectedTripId(id);
    setNewTripName("");
    setNewTripStart("");
    setNewTripEnd("");
  };

  const updateTrip = (updater: (trip: Trip) => Trip) => {
    setData((prev) => ({
      ...prev,
      trips: prev.trips.map((trip) => (trip.id === selectedTrip.id ? updater(trip) : trip)),
    }));
  };

  const toggleTripMember = (name: string) => {
    updateTrip((trip) => {
      const has = trip.members.includes(name);
      const nextMembers = has ? trip.members.filter((item) => item !== name) : [...trip.members, name];
      const nextPlanners = trip.planners.filter((item) => nextMembers.includes(item));
      const nextPriorities = [
        ...trip.priorities.filter((item) => nextMembers.includes(item)),
        ...nextMembers.filter((item) => !trip.priorities.includes(item)),
      ];
      return {
        ...trip,
        members: nextMembers,
        planners: nextPlanners,
        priorities: nextPriorities,
      };
    });
  };

  const togglePlanner = (name: string) => {
    updateTrip((trip) => {
      if (!trip.members.includes(name)) return trip;
      const has = trip.planners.includes(name);
      return {
        ...trip,
        planners: has ? trip.planners.filter((item) => item !== name) : [...trip.planners, name],
      };
    });
  };

  const movePriority = (name: string, direction: "up" | "down") => {
    updateTrip((trip) => {
      const index = trip.priorities.indexOf(name);
      if (index === -1) return trip;
      const next = [...trip.priorities];
      const swapIndex = direction === "up" ? index - 1 : index + 1;
      if (swapIndex < 0 || swapIndex >= next.length) return trip;
      [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
      return { ...trip, priorities: next };
    });
  };

  return (
    <section className="space-y-4">
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">旅行管理</h2>
        <div className="mt-4 space-y-2">
          <input
            value={newTripName}
            onChange={(e) => setNewTripName(e.target.value)}
            placeholder="新しい旅行名"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={newTripStart}
              onChange={(e) => setNewTripStart(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
            />
            <input
              type="date"
              value={newTripEnd}
              onChange={(e) => setNewTripEnd(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
            />
          </div>
          <button
            onClick={addTrip}
            className="w-full rounded-2xl bg-lime-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-lime-700"
          >
            ＋ 新しい旅行を作成する
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {data.trips.map((trip) => (
          <div key={trip.id} className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{trip.name}</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {trip.startDate} 〜 {trip.endDate}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  trip.status === "進行中"
                    ? "bg-lime-100 text-lime-800"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {trip.status}
              </span>
            </div>

            <div className="mt-4 space-y-2 text-sm text-slate-600">
              <p>参加メンバー: {trip.members.join("、") || "未設定"}</p>
              <p>計画者: {trip.planners.join("、") || "未設定"}</p>
              <p>優先順位: {trip.priorities.join(" → ") || "未設定"}</p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                onClick={() => setSelectedTripId(trip.id)}
                className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 ring-1 ring-slate-200 transition hover:bg-slate-50"
              >
                この旅行を選択
              </button>
              <button
                onClick={() =>
                  setData((prev) => ({
                    ...prev,
                    trips: prev.trips.map((current) =>
                      current.id !== trip.id
                        ? current
                        : {
                            ...current,
                            status: current.status === "進行中" ? "終了" : "進行中",
                          }
                    ),
                  }))
                }
                className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 ring-1 ring-slate-200 transition hover:bg-slate-50"
              >
                状態切替
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">メンバー管理</h2>
        <div className="mt-4 flex gap-2">
          <input
            value={newPersonName}
            onChange={(e) => setNewPersonName(e.target.value)}
            placeholder="新しいメンバー名"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
          />
          <button
            onClick={addPerson}
            className="rounded-2xl bg-lime-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-lime-700"
          >
            追加
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {data.people.map((person) => (
            <span
              key={person}
              className="rounded-full bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700"
            >
              {person}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">選択中旅行の設定</h2>
        <p className="mt-2 text-sm text-slate-600">現在: {selectedTrip.name}</p>

        <div className="mt-4">
          <div className="mb-2 text-sm font-medium text-slate-700">参加メンバー</div>
          <div className="grid grid-cols-2 gap-2">
            {data.people.map((person) => (
              <label
                key={person}
                className="flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={selectedTrip.members.includes(person)}
                  onChange={() => toggleTripMember(person)}
                />
                <span>{person}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 text-sm font-medium text-slate-700">計画者</div>
          <div className="grid grid-cols-2 gap-2">
            {selectedTrip.members.map((person) => (
              <label
                key={person}
                className="flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={selectedTrip.planners.includes(person)}
                  onChange={() => togglePlanner(person)}
                />
                <span>{person}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 text-sm font-medium text-slate-700">優先順位</div>
          <div className="space-y-2">
            {selectedTrip.priorities.map((person, index) => (
              <div
                key={person}
                className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3"
              >
                <div className="text-sm font-medium text-slate-800">
                  {index + 1}. {person}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => movePriority(person, "up")}
                    className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200"
                  >
                    ↑
                  </button>
                  <button
                    onClick={() => movePriority(person, "down")}
                    className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200"
                  >
                    ↓
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function exportSplitCsvFiles({
  data,
  trip,
  balances,
  transfers,
}: {
  data: AppData;
  trip: Trip;
  balances: BalanceRow[];
  transfers: TransferRow[];
}) {
  const tripRecords = data.records.filter((record) => record.tripId === trip.id);

  const tripsCsv = [
    ["id", "旅行名", "開始日", "終了日", "計画者", "参加メンバー", "優先順位", "状態"]
      .map(csvEscape)
      .join(","),
    ...data.trips.map((item) =>
      [
        item.id,
        item.name,
        item.startDate,
        item.endDate,
        item.planners.join(" / "),
        item.members.join(" / "),
        item.priorities.join(" / "),
        item.status,
      ]
        .map(csvEscape)
        .join(",")
    ),
  ].join("\n");

  const recordsCsv = [
    ["id", "tripId", "入力者", "支払者", "内容", "割り勘種別", "対象者", "合計金額", "作成日時"]
      .map(csvEscape)
      .join(","),
    ...tripRecords.map((record) =>
      [
        record.id,
        record.tripId,
        record.inputBy,
        record.paidBy,
        record.title,
        record.splitType,
        record.participants.join(" / "),
        record.totalAmount,
        record.createdAt,
      ]
        .map(csvEscape)
        .join(",")
    ),
  ].join("\n");

  const sharesCsv = [
    ["recordId", "tripId", "対象者", "負担額"].map(csvEscape).join(","),
    ...tripRecords.flatMap((record) =>
      Object.entries(record.shares).map(([name, amount]) =>
        [record.id, record.tripId, name, amount].map(csvEscape).join(",")
      )
    ),
  ].join("\n");

  const balancesCsv = [
    ["名前", "厳密差額", "最終差額(円)"].map(csvEscape).join(","),
    ...balances.map((row) => [row.name, row.exact, row.rounded].map(csvEscape).join(",")),
  ].join("\n");

  const transfersCsv = [
    ["送金者", "受取者", "金額"].map(csvEscape).join(","),
    ...transfers.map((row) => [row.from, row.to, row.amount].map(csvEscape).join(",")),
  ].join("\n");

  downloadTextFile(`trips-${trip.id}.csv`, tripsCsv);
  downloadTextFile(`records-${trip.id}.csv`, recordsCsv);
  downloadTextFile(`shares-${trip.id}.csv`, sharesCsv);
  downloadTextFile(`balances-${trip.id}.csv`, balancesCsv);
  downloadTextFile(`transfers-${trip.id}.csv`, transfersCsv);
}

export function deleteRecordWithPassword({
  recordId,
  setData,
}: {
  recordId: string;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
}) {
  const password = prompt("削除用パスワードを入力してください。");
  if (password !== DELETE_PASSWORD) {
    alert("パスワードが違います。");
    return;
  }

  if (!confirm("この履歴を削除しますか？")) return;

  setData((prev) => ({
    ...prev,
    records: prev.records.filter((item) => item.id !== recordId),
  }));
}