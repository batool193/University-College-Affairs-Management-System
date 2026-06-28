import { Notification } from "@/components/student/notification-bell";

export const mockNotifications: Notification[] = [
  {
    id: "1",
    title: "تم قبول طلبك",
    message: "تم قبول طلب وثيقة الدوام.",
    createdAt: "2024-01-01",
    read: false,
  },
  {
    id: "2",
    title: "طلب جديد",
    message: "تم استلام طلبك وسيتم مراجعته قريباً.",
    createdAt: "2024-01-02",
    read: true,
  },
];