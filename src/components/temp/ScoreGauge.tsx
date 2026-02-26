// Circular score gauge using Recharts RadialBarChart
// This file can be deleted when removing the Temp page

import { RadialBarChart, RadialBar, PolarAngleAxis } from 'recharts';

interface ScoreGaugeProps {
  score: number;    // 0-10 scale
  size?: number;    // Default 100px
}

function getScoreColor(score: number): string {
  if (score >= 7) return 'hsl(var(--primary))';
  if (score >= 4) return 'hsl(45 93% 47%)'; // amber
  return 'hsl(0 84% 60%)'; // red
}

export function ScoreGauge({ score, size = 100 }: ScoreGaugeProps) {
  const percentage = (score / 10) * 100;
  const fillColor = getScoreColor(score);
  
  const data = [
    { value: percentage, fill: fillColor }
  ];

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <RadialBarChart
        width={size}
        height={size}
        cx={size / 2}
        cy={size / 2}
        innerRadius={size * 0.35}
        outerRadius={size * 0.45}
        barSize={size * 0.08}
        data={data}
        startAngle={90}
        endAngle={-270}
      >
        <PolarAngleAxis
          type="number"
          domain={[0, 100]}
          angleAxisId={0}
          tick={false}
        />
        {/* Background track */}
        <RadialBar
          background={{ fill: 'hsl(var(--muted))' }}
          dataKey="value"
          cornerRadius={size * 0.04}
          angleAxisId={0}
          isAnimationActive={true}
          animationDuration={800}
        />
      </RadialBarChart>
      
      {/* Centered score number */}
      <div 
        className="absolute inset-0 flex flex-col items-center justify-center"
        style={{ pointerEvents: 'none' }}
      >
        <span 
          className="font-bold text-foreground leading-none"
          style={{ fontSize: size * 0.28 }}
        >
          {score % 1 === 0 ? score : score.toFixed(1)}
        </span>
        <span 
          className="text-muted-foreground leading-none"
          style={{ fontSize: size * 0.1 }}
        >
          out of 10
        </span>
      </div>
    </div>
  );
}
