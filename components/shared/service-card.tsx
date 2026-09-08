import type { LucideIcon } from "lucide-react";

/** A single feature/service card used in the landing page services grid. */
export function ServiceCard({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-brand-gray/60 p-6 text-right transition-all hover:shadow-md hover:border-brand-brown/50">
      <div className="w-11 h-11 rounded-lg bg-brand-navy text-brand-beige flex items-center justify-center mb-4">
        <Icon size={22} />
      </div>
      <h3 className="font-semibold text-brand-navy mb-2">{title}</h3>
      <p className="text-sm text-gray-600 leading-relaxed">{description}</p>
    </div>
  );
}
