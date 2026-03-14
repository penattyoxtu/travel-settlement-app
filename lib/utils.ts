import { BalanceRow, ExpenseRecord, TransferRow, Trip } from "./types";

export function nowString() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = `${d.getMonth() + 1}`.padStart(2, "0");
  const dd = `${d.getDate()}`.padStart(2, "0");
  const hh = `${d.getHours()}`.padStart(2, "0");
  const mi = `${d.getMinutes()}`.padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

export function toMillisYen(value: number) {
  return Math.round(value * 1000);
}

export function fromMillisYen(value: number) {
  return value / 1000;
}

export function computeEqualShares(totalAmount: number, participants: string[]) {
  if (participants.length === 0) return {};
  const totalMillis = toMillisYen(totalAmount);
  const base = Math.floor(totalMillis / participants.length);
  const remainder = totalMillis - base * participants.length;

  const result: Record<string, number> = {};
  participants.forEach((name, index) => {
    const mills = base + (index < remainder ? 1 : 0);
    result[name] = fromMillisYen(mills);
  });
  return result;
}

export function sumShares(shares: Record<string, number>) {
  return Object.values(shares).reduce((sum, value) => sum + value, 0);
}

export function priorityRank(trip: Trip, name: string) {
  const index = trip.priorities.indexOf(name);
  return index === -1 ? 9999 : index;
}

export function plannerRank(trip: Trip, name: string) {
  const index = trip.planners.indexOf(name);
  return index === -1 ? 9999 : index;
}

export function computeBalances(trip: Trip, records: ExpenseRecord[]): BalanceRow[] {
  const balanceMap = new Map<string, number>();
  trip.members.forEach((name) => balanceMap.set(name, 0));

  for (const record of records) {
    balanceMap.set(record.paidBy, (balanceMap.get(record.paidBy) ?? 0) + record.totalAmount);
    for (const [name, amount] of Object.entries(record.shares)) {
      balanceMap.set(name, (balanceMap.get(name) ?? 0) - amount);
    }
  }

  const exactRows: BalanceRow[] = trip.members.map((name) => ({
    name,
    exact: Number((balanceMap.get(name) ?? 0).toFixed(3)),
    rounded: 0,
  }));

  // まず通常の四捨五入で整数化
  const roundedMap = new Map<string, number>();
  for (const row of exactRows) {
    roundedMap.set(row.name, Math.round(row.exact));
  }

  // 合計が0になるように調整
  let roundedSum = Array.from(roundedMap.values()).reduce((a, b) => a + b, 0);

  if (roundedSum !== 0) {
    if (roundedSum > 0) {
      // 合計がプラスなら、誰かのroundedを1減らす必要がある
      const candidates = exactRows
        .map((row) => ({
          name: row.name,
          diff: (roundedMap.get(row.name) ?? 0) - row.exact,
          isPlanner: trip.planners.includes(row.name),
          priority: priorityRank(trip, row.name),
          plannerPriority: plannerRank(trip, row.name),
        }))
        .sort((a, b) => {
          // 「減らしても影響が小さい人」から調整
          if (a.isPlanner !== b.isPlanner) return a.isPlanner ? 1 : -1;
          if (a.plannerPriority !== b.plannerPriority) return b.plannerPriority - a.plannerPriority;
          if (a.priority !== b.priority) return b.priority - a.priority;
          return b.diff - a.diff;
        });

      let remain = roundedSum;
      let index = 0;
      while (remain > 0 && candidates.length > 0) {
        const target = candidates[index % candidates.length];
        roundedMap.set(target.name, (roundedMap.get(target.name) ?? 0) - 1);
        remain -= 1;
        index += 1;
      }
    } else {
      // 合計がマイナスなら、誰かのroundedを1増やす必要がある
      const candidates = exactRows
        .map((row) => ({
          name: row.name,
          diff: row.exact - (roundedMap.get(row.name) ?? 0),
          isPlanner: trip.planners.includes(row.name),
          priority: priorityRank(trip, row.name),
          plannerPriority: plannerRank(trip, row.name),
        }))
        .sort((a, b) => {
          // 「増やしても影響が小さい人」から調整
          if (a.isPlanner !== b.isPlanner) return a.isPlanner ? -1 : 1;
          if (a.plannerPriority !== b.plannerPriority) return a.plannerPriority - b.plannerPriority;
          if (a.priority !== b.priority) return a.priority - b.priority;
          return b.diff - a.diff;
        });

      let remain = Math.abs(roundedSum);
      let index = 0;
      while (remain > 0 && candidates.length > 0) {
        const target = candidates[index % candidates.length];
        roundedMap.set(target.name, (roundedMap.get(target.name) ?? 0) + 1);
        remain -= 1;
        index += 1;
      }
    }
  }

  return exactRows
    .map((row) => ({
      ...row,
      rounded: roundedMap.get(row.name) ?? 0,
    }))
    .sort((a, b) => {
      if ((b.rounded >= 0 ? 0 : 1) !== (a.rounded >= 0 ? 0 : 1)) {
        return (b.rounded >= 0 ? 0 : 1) - (a.rounded >= 0 ? 0 : 1);
      }
      if (priorityRank(trip, a.name) !== priorityRank(trip, b.name)) {
        return priorityRank(trip, a.name) - priorityRank(trip, b.name);
      }
      return a.name.localeCompare(b.name, "ja");
    });
}

export function computeTransfers(trip: Trip, balances: BalanceRow[]): TransferRow[] {
  const creditors = balances
    .filter((row) => row.rounded > 0)
    .map((row) => ({
      name: row.name,
      amount: row.rounded,
      isPlanner: trip.planners.includes(row.name),
      priority: priorityRank(trip, row.name),
      plannerPriority: plannerRank(trip, row.name),
    }))
    .sort((a, b) => {
      if (b.amount !== a.amount) return b.amount - a.amount;
      if (a.isPlanner !== b.isPlanner) return a.isPlanner ? -1 : 1;
      if (a.plannerPriority !== b.plannerPriority) return a.plannerPriority - b.plannerPriority;
      return a.priority - b.priority;
    });

  const debtors = balances
    .filter((row) => row.rounded < 0)
    .map((row) => ({
      name: row.name,
      amount: Math.abs(row.rounded),
      isPlanner: trip.planners.includes(row.name),
      priority: priorityRank(trip, row.name),
      plannerPriority: plannerRank(trip, row.name),
    }))
    .sort((a, b) => {
      if (b.amount !== a.amount) return b.amount - a.amount;
      if (a.isPlanner !== b.isPlanner) return a.isPlanner ? 1 : -1;
      if (a.plannerPriority !== b.plannerPriority) return b.plannerPriority - a.plannerPriority;
      return b.priority - a.priority;
    });

  const result: TransferRow[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amount = Math.min(debtor.amount, creditor.amount);

    if (amount > 0) {
      result.push({
        from: debtor.name,
        to: creditor.name,
        amount,
      });
    }

    debtor.amount -= amount;
    creditor.amount -= amount;

    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  return result;
}

export function downloadTextFile(filename: string, content: string, mime = "text/csv;charset=utf-8;") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function csvEscape(value: string | number) {
  const s = String(value);
  return `"${s.replaceAll(`"`, `""`)}"`;
}