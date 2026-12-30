
import CountUp from "@/components/CountUp";
import type { LucideIcon } from "lucide-react";

/** Plain numbers and taka amounts count up; other text ("Room 101") stays as it is. */
function StatValue({ value }: { value: string }) {
  const match = /^(৳?)(\d[\d,]*)$/.exec(value);
  if (!match) return value;
  return <CountUp value={Number(match[2].replaceAll(",", ""))} currency={match[1] !== ""} />;
}

interface StatCardProps {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
}

export default function StatCard({
  title,
  value,
  description,
  icon: Icon,
}: StatCardProps) {
  return (
    <div className="dashboard-card lift group p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">
          {title}
        </p>

        <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 motion-reduce:transform-none">
          <Icon size={21} />
        </div>
      </div>

      <h2 className="mt-4 text-3xl font-bold text-gray-900">
        <StatValue value={value} />
      </h2>

      <p className="mt-2 text-xs text-gray-500">
        {description}
      </p>
    </div>
  );
}
