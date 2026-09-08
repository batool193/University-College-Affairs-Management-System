import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { getArabicDayLabel } from "@/lib/constants";
import { getAcademicYearLabel, getClassSectionLabel, getSpecializationLabel } from "@/lib/academic";

export interface TimetableEntry {
  id: string;
  dayOfWeek: string;
  dayName?: string;
  startTime: string;
  endTime: string;
  room?: string | null;
  courseName?: string | null;
  teacherName?: string | null;
  assistantName?: string | null;
  academicYear?: string | null;
  classSection?: string | null;
  specialization?: string | null;
  semester?: string | null;
}

const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday"] as const;

export interface TimetableColumns {
  teacher?: boolean;
  assistant?: boolean;
  room?: boolean;
  scope?: boolean;
}

export function Timetable({
  entries,
  view,
  selectedDay,
  columns = {},
  emptyMessage,
  renderActions,
}: {
  entries: TimetableEntry[];
  view: "week" | "day";
  selectedDay?: string;
  columns?: TimetableColumns;
  emptyMessage?: string;
  renderActions?: (entry: TimetableEntry) => React.ReactNode;
}) {
  if (entries.length === 0) {
    return <p className="text-gray-500 text-sm text-right">{emptyMessage ?? "لا توجد حصص لعرضها"}</p>;
  }

  if (view === "day") {
    const dayEntries = entries.filter((e) => e.dayOfWeek === selectedDay);
    if (dayEntries.length === 0) {
      return <p className="text-gray-500 text-sm text-right">لا توجد حصص في هذا اليوم</p>;
    }
    return <TimetableTable entries={dayEntries} columns={columns} renderActions={renderActions} />;
  }

  const byDay: Record<string, TimetableEntry[]> = {};
  for (const e of entries) (byDay[e.dayOfWeek] ??= []).push(e);
  const dayKeys = DAY_KEYS.filter((d) => byDay[d]?.length);

  return (
    <div className="space-y-6">
      {dayKeys.map((dk) => (
        <div key={dk} className="space-y-2">
          <h3 className="text-lg font-semibold text-blue-900 border-e-4 border-blue-600 pe-3">
            {getArabicDayLabel(dk)}
          </h3>
          <TimetableTable entries={byDay[dk]} columns={columns} renderActions={renderActions} />
        </div>
      ))}
    </div>
  );
}

function TimetableTable({
  entries,
  columns,
  renderActions,
}: {
  entries: TimetableEntry[];
  columns: TimetableColumns;
  renderActions?: (entry: TimetableEntry) => React.ReactNode;
}) {
  const sorted = [...entries].sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div className="overflow-x-auto rounded-lg border bg-white">
      <Table className="text-right">
        <TableHeader>
          <TableRow>
            <TableHead className="text-right">الوقت</TableHead>
            <TableHead className="text-right">المادة</TableHead>
            {columns.teacher && <TableHead className="text-right">الدكتور</TableHead>}
            {columns.assistant && <TableHead className="text-right">المعيد</TableHead>}
            {columns.room && <TableHead className="text-right">القاعة</TableHead>}
            {columns.scope && <TableHead className="text-right">النطاق</TableHead>}
            {renderActions && <TableHead className="text-right">إجراءات</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((e) => (
            <TableRow key={e.id}>
              <TableCell className="font-mono whitespace-nowrap">{e.startTime} – {e.endTime}</TableCell>
              <TableCell className="font-medium text-blue-800">{e.courseName ?? "—"}</TableCell>
              {columns.teacher && <TableCell>{e.teacherName ?? "—"}</TableCell>}
              {columns.assistant && (
                <TableCell>
                  {e.assistantName ? (
                    <span className="text-teal-700">{e.assistantName}</span>
                  ) : (
                    <span className="text-gray-400 text-xs">لا يوجد</span>
                  )}
                </TableCell>
              )}
              {columns.room && <TableCell>{e.room ?? "—"}</TableCell>}
              {columns.scope && (
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {e.academicYear && (
                      <Badge variant="secondary" className="text-xs">{getAcademicYearLabel(e.academicYear)}</Badge>
                    )}
                    {e.classSection && (
                      <Badge variant="secondary" className="text-xs">{getClassSectionLabel(e.classSection)}</Badge>
                    )}
                    {e.specialization && (
                      <Badge variant="outline" className="text-xs">{getSpecializationLabel(e.specialization)}</Badge>
                    )}
                  </div>
                </TableCell>
              )}
              {renderActions && <TableCell>{renderActions(e)}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
