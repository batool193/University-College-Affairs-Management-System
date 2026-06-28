interface RequestFieldsProps {
  type: string;
  fields: Record<string, string>;
}

export default function RequestFields({ type, fields }: RequestFieldsProps) {
  const row = "flex items-center gap-2 text-sm";
  const label = "font-medium text-gray-700";
  const value = "text-gray-900";

  return (
    <div className="space-y-2 mt-4">

      {/* ─────────────────────────────── */}
      {/* الوثائق الرسمية */}
      {/* ─────────────────────────────── */}

      {(type === "وثيقة الدوام" ||
        type === "حياة جامعية" ||
        type === "وثيقة الترفع") && (
        <>
          <div className={row}><span className={label}>اسم الطالب:</span><span className={value}>{fields.studentName}</span></div>
          <div className={row}><span className={label}>اسم الأب:</span><span className={value}>{fields.fatherName}</span></div>
          <div className={row}><span className={label}>الرقم الجامعي:</span><span className={value}>{fields.studentId}</span></div>
          <div className={row}><span className={label}>السنة الحالية:</span><span className={value}>{fields.currentYear}</span></div>
          <div className={row}><span className={label}>القسم (اختياري):</span><span className={value}>{fields.department || "—"}</span></div>
        </>
      )}

      {(type === "إشعار التخرج" || type === "مصدقة التخرج") && (
        <>
          <div className={row}><span className={label}>اسم الطالب:</span><span className={value}>{fields.studentName}</span></div>
          <div className={row}><span className={label}>اسم الأب:</span><span className={value}>{fields.fatherName}</span></div>
          <div className={row}><span className={label}>الرقم الجامعي:</span><span className={value}>{fields.studentId}</span></div>
        </>
      )}

      {/* ─────────────────────────────── */}
      {/* الطلبات الأكاديمية */}
      {/* ─────────────────────────────── */}

      {/* طلب اعتراض */}
      {type === "طلب اعتراض" && (
        <>
          <div className={row}><span className={label}>اسم الطالب:</span><span className={value}>{fields.studentName}</span></div>
          <div className={row}><span className={label}>اسم الأب:</span><span className={value}>{fields.fatherName}</span></div>
          <div className={row}><span className={label}>الرقم الجامعي:</span><span className={value}>{fields.studentId}</span></div>

          <div className={row}><span className={label}>اسم المادة:</span><span className={value}>{fields.courseName}</span></div>
          <div className={row}><span className={label}>نوع المادة:</span><span className={value}>{fields.courseType}</span></div>

          <div className={row}><span className={label}>السنة الحالية:</span><span className={value}>{fields.currentYear}</span></div>
          <div className={row}><span className={label}>القسم (اختياري):</span><span className={value}>{fields.department || "—"}</span></div>

          <div className={row}><span className={label}>الفصل الذي قُدمت فيه المادة:</span><span className={value}>{fields.semester}</span></div>
          <div className={row}><span className={label}>سبب الاعتراض:</span><span className={value}>{fields.reason}</span></div>
        </>
      )}

      {/* طلب شطب قيد */}
      {type === "طلب شطب قيد" && (
        <>
          <div className={row}><span className={label}>اسم الطالب:</span><span className={value}>{fields.studentName}</span></div>
          <div className={row}><span className={label}>اسم الأب:</span><span className={value}>{fields.fatherName}</span></div>
          <div className={row}><span className={label}>الرقم الجامعي:</span><span className={value}>{fields.studentId}</span></div>
          <div className={row}><span className={label}>السنة الحالية:</span><span className={value}>{fields.currentYear}</span></div>
          <div className={row}><span className={label}>القسم (اختياري):</span><span className={value}>{fields.department || "—"}</span></div>
        </>
      )}
      {/* طلب إيقاف تسجيل */}
      {type === "طلب إيقاف تسجيل" && (
        <>
          <div className={row}><span className={label}>اسم الطالب:</span><span className={value}>{fields.studentName}</span></div>
          <div className={row}><span className={label}>اسم الأب:</span><span className={value}>{fields.fatherName}</span></div>
          <div className={row}><span className={label}>الرقم الجامعي:</span><span className={value}>{fields.studentId}</span></div>

          <div className={row}><span className={label}>السنة الحالية:</span><span className={value}>{fields.currentYear}</span></div>
          <div className={row}><span className={label}>القسم (اختياري):</span><span className={value}>{fields.department || "—"}</span></div>

          <div className={row}><span className={label}>الفصل الحالي:</span><span className={value}>{fields.currentSemester}</span></div>
          <div className={row}><span className={label}>عدد الفصول المطلوب إيقافها:</span><span className={value}>{fields.stopCount}</span></div>
        </>
      )}

      {/* طلب عام */}
      {type === "طلب عام" && (
        <>
          <div className={row}><span className={label}>اسم الطالب:</span><span className={value}>{fields.studentName}</span></div>
          <div className={row}><span className={label}>اسم الأب:</span><span className={value}>{fields.fatherName}</span></div>
          <div className={row}><span className={label}>الرقم الجامعي:</span><span className={value}>{fields.studentId}</span></div>

          <div className={row}><span className={label}>السنة الحالية:</span><span className={value}>{fields.currentYear}</span></div>
          <div className={row}><span className={label}>القسم (اختياري):</span><span className={value}>{fields.department || "—"}</span></div>

          <div className={row}><span className={label}>وصف الطلب:</span><span className={value}>{fields.description}</span></div>
        </>
      )}

    </div>
  );
}