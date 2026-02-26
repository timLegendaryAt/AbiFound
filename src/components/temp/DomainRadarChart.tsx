// Domain radar chart showing L2 datapoint scores
// This file can be deleted when removing the Temp page

import { useMemo } from 'react';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';
import type { L2DatapointWithDrivers } from './reportHelpers';
import { formatFieldLabel } from './reportHelpers';
interface DomainRadarChartProps {
  l2Datapoints: L2DatapointWithDrivers[];
  overallScore?: number | null;
}
export function DomainRadarChart({
  l2Datapoints,
  overallScore
}: DomainRadarChartProps) {
  // Build data for radar chart
  const chartData = useMemo(() => {
    return l2Datapoints.filter(dp => dp.primaryScore !== null).map(dp => ({
      subject: formatFieldLabel(dp.field_key, dp.display_name),
      score: dp.primaryScore ?? 0,
      description: dp.primaryDescription || '',
      fullMark: 10
    }));
  }, [l2Datapoints]);
  if (chartData.length < 3) {
    return null; // Need at least 3 points for a polygon
  }
  return <div className="w-full py-8">
      {/* Radar Chart with Labels */}
      <div className="relative mx-auto" style={{
      maxWidth: 700
    }}>
        <div className="h-[400px]">
          <ResponsiveContainer>
            <RadarChart data={chartData} outerRadius="70%">
              <PolarGrid stroke="hsl(var(--border))" />
              <PolarAngleAxis dataKey="subject" tick={false} />
              <PolarRadiusAxis domain={[0, 10]} tick={false} axisLine={false} />
              <Radar dataKey="score" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0} strokeWidth={2} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Center Overall Score */}
        {overallScore !== null && overallScore !== undefined && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
            <span className="text-4xl font-bold text-primary">
              {overallScore}
            </span>
            <p className="text-sm text-muted-foreground">Overall Score</p>
          </div>}

        {/* Custom Labels Around Chart */}
        {chartData.map((item, index) => {
        const position = calculateLabelPosition(index, chartData.length);
        return <div key={item.subject} className="absolute text-center pointer-events-none" style={{
          ...position,
          maxWidth: 150
        }}>
              <p className="font-semibold text-sm text-foreground">{item.subject}</p>
              <p className="text-2xl font-bold text-foreground">{item.score}</p>
              {item.description && <p className="text-xs text-muted-foreground line-clamp-2">
                  {item.description}
                </p>}
            </div>;
      })}
      </div>
    </div>;
}

// Calculate label position around the chart
function calculateLabelPosition(index: number, total: number) {
  const angle = index / total * 2 * Math.PI - Math.PI / 2;
  const radius = 48; // percentage from center

  const x = 50 + radius * Math.cos(angle);
  const y = 50 + radius * Math.sin(angle);
  return {
    left: `${x}%`,
    top: `${y}%`,
    transform: 'translate(-50%, -50%)'
  };
}