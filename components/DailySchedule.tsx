import { getArabicDayLabel } from "@/lib/constants";

interface ScheduleItem {
  day: string;
  course: string;
  teacher: string;
  time: string;
  room: string;
}

interface DailyScheduleProps {
  schedule: ScheduleItem[];
  day: string;
}

export default function DailySchedule({ schedule, day }: DailyScheduleProps) {
  const today = schedule.filter((item) => item.day === day);

  if (today.length === 0)
    return <p className="text-gray-600">لا يوجد محاضرات لهذا اليوم.</p>;

  return (
    <div className="space-y-4">
      {today.map((item, index) => (
        <div
          key={index}
          className="bg-white border rounded-lg shadow p-4"
        >
          <h3 className="text-lg font-semibold text-blue-900">{getArabicDayLabel(item.day)}</h3>

          <p><span className="font-medium">المادة:</span> {item.course}</p>
          <p><span className="font-medium">الدكتور:</span> {item.teacher}</p>
          <p><span className="font-medium">الوقت:</span> {item.time}</p>
          <p><span className="font-medium">القاعة:</span> {item.room}</p>
        </div>
      ))}
    </div>
  );
}
