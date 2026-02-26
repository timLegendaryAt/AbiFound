import { polarToCartesian } from './radialUtils';

interface DomainSectionProps {
  startAngle: number;
  endAngle: number;
  innerRadius: number;
  outerRadius: number;
  centerX: number;
  centerY: number;
  color?: string;
  isFirst?: boolean;
}

export function DomainSection({
  startAngle,
  innerRadius,
  outerRadius,
  centerX,
  centerY,
}: DomainSectionProps) {
  // Draw separator line from inner to outer radius at startAngle
  const lineStart = polarToCartesian(centerX, centerY, innerRadius, startAngle);
  const lineEnd = polarToCartesian(centerX, centerY, outerRadius, startAngle);

  return (
    <g className="domain-section">
      {/* Section divider line */}
      <line
        x1={lineStart.x}
        y1={lineStart.y}
        x2={lineEnd.x}
        y2={lineEnd.y}
        stroke="hsl(var(--foreground))"
        strokeWidth={2}
        strokeOpacity={0.6}
      />
    </g>
  );
}
