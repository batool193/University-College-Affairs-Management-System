import { getRequestTypeConfig } from "@/lib/requests";

interface RequestFieldsProps {
  type: string;
  fields: Record<string, string>;
}

export default function RequestFields({ type, fields }: RequestFieldsProps) {
  const config = getRequestTypeConfig(type);
  if (!config || config.fields.length === 0) return null;

  return (
    <div className="space-y-2 mt-4">
      {config.fields.map((f) => (
        <div key={f.key} className="flex items-start gap-2 text-sm">
          <span className="font-medium text-gray-700 shrink-0">{f.label.replace(" (اختياري)", "")}:</span>
          <span className="text-gray-900 whitespace-pre-wrap">{fields[f.key] || "—"}</span>
        </div>
      ))}
    </div>
  );
}
