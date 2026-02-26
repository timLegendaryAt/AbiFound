import { polarToCartesian } from '@/components/canvas/radialUtils';

const SIZE = 300;
const CX = SIZE / 2;
const CY = SIZE / 2;
const INNER_R = 45;
const MID_R = 80;
const OUTER_R = 115;
const LABEL_R = 135;

const DOMAINS = ['Market', 'Product', 'Finance', 'People', 'Strategy'];
const SLICE_ANGLE = 360 / DOMAINS.length;

const DOTS: { angle: number; radius: number; color: string; delay: number }[] = [
  { angle: 15, radius: 60, color: 'hsl(var(--primary))', delay: 0.1 },
  { angle: 50, radius: 95, color: 'hsl(var(--primary))', delay: 0.25 },
  { angle: 85, radius: 70, color: 'hsl(45 93% 47%)', delay: 0.4 },
  { angle: 120, radius: 105, color: 'hsl(var(--primary))', delay: 0.15 },
  { angle: 160, radius: 55, color: 'hsl(45 93% 47%)', delay: 0.55 },
  { angle: 195, radius: 90, color: 'hsl(0 84% 60%)', delay: 0.7 },
  { angle: 230, radius: 75, color: 'hsl(var(--primary))', delay: 0.35 },
  { angle: 260, radius: 100, color: 'hsl(45 93% 47%)', delay: 0.5 },
  { angle: 290, radius: 60, color: 'hsl(var(--primary))', delay: 0.6 },
  { angle: 330, radius: 85, color: 'hsl(var(--primary))', delay: 0.2 },
  { angle: 345, radius: 108, color: 'hsl(45 93% 47%)', delay: 0.45 },
];

export function CanvasPreviewGraphic() {
  return (
    <svg
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="mx-auto"
      aria-hidden="true"
    >
      <style>{`
        @keyframes dotIn {
          0% { opacity: 0; transform: scale(0.5); }
          100% { opacity: 1; transform: scale(1); }
        }
      `}</style>

      {/* Concentric rings */}
      <circle cx={CX} cy={CY} r={OUTER_R} fill="none" stroke="hsl(var(--border))" strokeWidth={0.75} opacity={0.5} />
      <circle cx={CX} cy={CY} r={MID_R} fill="none" stroke="hsl(var(--border))" strokeWidth={0.5} opacity={0.3} strokeDasharray="4 4" />
      <circle cx={CX} cy={CY} r={INNER_R} fill="none" stroke="hsl(var(--border))" strokeWidth={0.75} opacity={0.5} />

      {/* Radial dividers */}
      {DOMAINS.map((_, i) => {
        const angle = i * SLICE_ANGLE;
        const inner = polarToCartesian(CX, CY, INNER_R, angle);
        const outer = polarToCartesian(CX, CY, OUTER_R, angle);
        return (
          <line
            key={`div-${i}`}
            x1={inner.x} y1={inner.y}
            x2={outer.x} y2={outer.y}
            stroke="hsl(var(--border))"
            strokeWidth={0.5}
            opacity={0.35}
          />
        );
      })}

      {/* Domain labels */}
      {DOMAINS.map((label, i) => {
        const angle = i * SLICE_ANGLE + SLICE_ANGLE / 2;
        const pos = polarToCartesian(CX, CY, LABEL_R, angle);
        return (
          <text
            key={label}
            x={pos.x}
            y={pos.y}
            textAnchor="middle"
            dominantBaseline="central"
            fill="hsl(var(--muted-foreground))"
            fontSize={10}
            fontWeight={300}
            opacity={0.6}
          >
            {label}
          </text>
        );
      })}

      {/* Center label */}
      <text
        x={CX}
        y={CY}
        textAnchor="middle"
        dominantBaseline="central"
        fill="hsl(var(--foreground))"
        fontSize={11}
        fontWeight={500}
        opacity={0.7}
      >
        Company
      </text>

      {/* Datapoint dots */}
      {DOTS.map((dot, i) => {
        const pos = polarToCartesian(CX, CY, dot.radius, dot.angle);
        return (
          <circle
            key={`dot-${i}`}
            cx={pos.x}
            cy={pos.y}
            r={3.5}
            fill={dot.color}
            opacity={0}
            style={{
              animation: `dotIn 0.5s ease-out ${dot.delay}s forwards`,
              transformOrigin: `${pos.x}px ${pos.y}px`,
            }}
          />
        );
      })}
    </svg>
  );
}
