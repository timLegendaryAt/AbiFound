import { polarToCartesian, getMidAngle } from './radialUtils';

interface DomainLabelProps {
  displayName: string;
  startAngle: number;
  endAngle: number;
  outerRadius: number;
  centerX: number;
  centerY: number;
}

export function DomainLabel({
  displayName,
  startAngle,
  endAngle,
  outerRadius,
  centerX,
  centerY,
}: DomainLabelProps) {
  // Position label at the midpoint of the section arc, well outside for larger text
  const midAngle = getMidAngle(startAngle, endAngle);
  const labelRadius = outerRadius + 80;
  const { x, y } = polarToCartesian(centerX, centerY, labelRadius, midAngle);

  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="middle"
      className="fill-muted-foreground font-normal pointer-events-none"
      style={{ fontSize: 28, opacity: 0.6 }}
    >
      {displayName}
    </text>
  );
}
