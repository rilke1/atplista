"use client";

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, Dot } from "recharts";
import { RatingHistory } from "@/lib/types";

interface Props {
  data: RatingHistory[];
  initialRating: number;
}

function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs shadow-sm">
      <div className="font-bold text-gray-900">{Math.round(d.rating)}</div>
      <div className="text-gray-400">{new Date(d.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</div>
    </div>
  );
}

export default function RatingChart({ data, initialRating }: Props) {
  const chartData = [
    { matchIndex: 0, rating: initialRating, date: data[0]?.date },
    ...data.map((h, i) => ({ matchIndex: i + 1, rating: h.rating, date: h.date })),
  ];

  const ratings = chartData.map((d) => d.rating);
  const min = Math.floor(Math.min(...ratings) / 50) * 50 - 50;
  const max = Math.ceil(Math.max(...ratings) / 50) * 50 + 50;

  return (
    <ResponsiveContainer width="100%" height={180}>
      <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
        <XAxis dataKey="matchIndex" hide />
        <YAxis domain={[min, max]} hide />
        <Tooltip content={<CustomTooltip />} />
        <ReferenceLine y={initialRating} stroke="#e5e7eb" strokeDasharray="4 4" />
        <Line
          type="monotone"
          dataKey="rating"
          stroke="#16a34a"
          strokeWidth={2}
          dot={<Dot r={3} fill="#16a34a" strokeWidth={0} />}
          activeDot={{ r: 5, fill: "#16a34a" }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
