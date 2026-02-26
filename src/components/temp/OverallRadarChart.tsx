import { useMemo } from 'react';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';

interface DomainScore {
  domain: string;
  displayName: string;
  score: number;
  description: string | null;
}

interface OverallRadarChartProps {
  domains: DomainScore[];
}

export function OverallRadarChart({ domains }: OverallRadarChartProps) {
  const chartData = useMemo(() => {
    return domains.map(d => ({
      subject: d.displayName,
      score: d.score,
      description: d.description,
      fullMark: 10,
    }));
  }, [domains]);

  if (chartData.length < 3) return null;

  return (
    <div className="w-full py-32 sm:py-44">
      <div className="relative mx-auto" style={{ maxWidth: 750 }}>
        <div className="h-[520px]">
          <ResponsiveContainer>
            <RadarChart data={chartData} outerRadius="65%">
              <PolarGrid stroke="rgba(255,255,255,0.15)" />
              <PolarAngleAxis dataKey="subject" tick={false} />
              <PolarRadiusAxis domain={[0, 10]} tick={false} axisLine={false} />
              <Radar
                dataKey="score"
                stroke="hsl(var(--primary))"
                fill="hsl(var(--primary))"
                fillOpacity={0}
                strokeWidth={2}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Labels around the chart */}
        {chartData.map((item, index) => {
          const pos = calculateLabelPosition(index, chartData.length);
          return (
            <div
              key={item.subject}
              className="absolute text-center pointer-events-none"
              style={{ ...pos, maxWidth: 160 }}
            >
              <p className="font-semibold text-sm text-muted-foreground">{item.subject}</p>
              <p className="text-3xl font-bold text-foreground">{item.score}</p>
              {item.description && (
                <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function calculateLabelPosition(index: number, total: number) {
  const angle = (index / total) * 2 * Math.PI - Math.PI / 2;
  const radiusX = 48;
  const radiusY = 48 * (750 / 520);
  const x = 50 + radiusX * Math.cos(angle);
  const y = 50 + radiusY * Math.sin(angle);
  return {
    left: `${x}%`,
    top: `${y}%`,
    transform: 'translate(-50%, -50%)',
  };
}
