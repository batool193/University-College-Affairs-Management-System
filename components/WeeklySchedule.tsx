import { getArabicDayLabel } from "@/lib/constants";

interface ScheduleItem {
  day: string;
  course: string;
  teacher: string;
  time: string;
  room: string;
}

interface WeeklyScheduleProps {
  schedule: ScheduleItem[];
}

export default function WeeklySchedule({ schedule }: WeeklyScheduleProps) {
  return (
    <div className="space-y-4">
      {schedule.map((item, index) => (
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
