export type ScreenLike = "home" | "settlement" | "report" | "admin";

export type SplitType = "equal" | "custom";
export type TripStatus = "進行中" | "終了";

export type Trip = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  planners: string[];
  members: string[];
  priorities: string[];
  status: TripStatus;
};

export type ExpenseRecord = {
  id: string;
  tripId: string;
  inputBy: string;
  paidBy: string;
  title: string;
  splitType: SplitType;
  participants: string[];
  shares: Record<string, number>;
  totalAmount: number;
  createdAt: string;
};

export type AppData = {
  people: string[];
  trips: Trip[];
  records: ExpenseRecord[];
};

export type BalanceRow = {
  name: string;
  exact: number;
  rounded: number;
};

export type TransferRow = {
  from: string;
  to: string;
  amount: number;
};