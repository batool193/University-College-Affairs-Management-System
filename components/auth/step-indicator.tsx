export function StepIndicator({ current, total = 3 }: { current: number; total?: number }) {
  return (
    <div className="flex justify-center gap-2 mb-6" role="img" aria-label={`الخطوة ${current} من ${total}`}>
      {Array.from({ length: total }, (_, i) => i + 1).map((step) => (
        <span
          key={step}
          className={`w-8 h-8 rounded-full text-sm font-bold flex items-center justify-center ${
            step === current
              ? "bg-blue-600 text-white"
              : step < current
              ? "bg-blue-200 text-blue-700"
              : "bg-gray-200 text-gray-500"
          }`}
        >
          {step}
        </span>
      ))}
    </div>
  );
}
