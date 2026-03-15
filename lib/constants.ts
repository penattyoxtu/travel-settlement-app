import { AppData } from "./types";

export const STORAGE_KEY = "travel-settlement-app-v2";
export const ADMIN_AUTH_KEY = "travel-settlement-admin-auth";
export const SELECTED_TRIP_STORAGE_KEY = "travel-settlement-selected-trip-id";

export const EDIT_PASSWORD = "takedakouzi";
export const DELETE_PASSWORD = "hanada";
export const ADMIN_PASSWORD = "kaito";

export const initialData: AppData = {
  people: ["花田", "秋元", "飯田", "大野", "大橋", "どんちゃん", "北南", "なるちか", "山口"],
  trips: [
    {
      id: "trip-1",
      name: "2026年 夏旅行",
      startDate: "2026-08-10",
      endDate: "2026-08-12",
      planners: ["秋元", "花田"],
      members: ["秋元", "花田", "飯田", "大野"],
      priorities: ["秋元", "花田", "飯田", "大野"],
      status: "進行中",
    },
    {
      id: "trip-2",
      name: "2025年 冬旅行",
      startDate: "2025-12-20",
      endDate: "2025-12-22",
      planners: ["花田"],
      members: ["花田", "山口", "なるちか", "北南"],
      priorities: ["花田", "山口", "なるちか", "北南"],
      status: "終了",
    },
  ],
  records: [
    {
      id: "r1",
      tripId: "trip-1",
      inputBy: "花田",
      paidBy: "秋元",
      title: "レンタカー代",
      splitType: "equal",
      participants: ["秋元", "花田", "飯田", "大野"],
      shares: {
        秋元: 3200,
        花田: 3200,
        飯田: 3200,
        大野: 3200,
      },
      totalAmount: 12800,
      createdAt: "2026-08-10 13:20",
    },
    {
      id: "r2",
      tripId: "trip-1",
      inputBy: "花田",
      paidBy: "花田",
      title: "夜ごはん代",
      splitType: "equal",
      participants: ["秋元", "花田", "飯田", "大野"],
      shares: {
        秋元: 2100,
        花田: 2100,
        飯田: 2100,
        大野: 2100,
      },
      totalAmount: 8400,
      createdAt: "2026-08-10 20:15",
    },
    {
      id: "r3",
      tripId: "trip-1",
      inputBy: "花田",
      paidBy: "花田",
      title: "サービスエリア昼食",
      splitType: "custom",
      participants: ["花田", "飯田", "大野"],
      shares: {
        花田: 950,
        飯田: 1100,
        大野: 1100,
      },
      totalAmount: 3150,
      createdAt: "2026-08-10 12:05",
    },
    {
      id: "r4",
      tripId: "trip-2",
      inputBy: "山口",
      paidBy: "花田",
      title: "ホテル代",
      splitType: "equal",
      participants: ["花田", "山口", "なるちか", "北南"],
      shares: {
        花田: 4000,
        山口: 4000,
        なるちか: 4000,
        北南: 4000,
      },
      totalAmount: 16000,
      createdAt: "2025-12-20 18:30",
    },
    {
      id: "r5",
      tripId: "trip-2",
      inputBy: "花田",
      paidBy: "山口",
      title: "カフェ代",
      splitType: "custom",
      participants: ["花田", "山口", "なるちか"],
      shares: {
        花田: 800,
        山口: 750,
        なるちか: 800,
      },
      totalAmount: 2350,
      createdAt: "2025-12-20 10:40",
    },
  ],
};