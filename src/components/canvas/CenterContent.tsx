interface CenterContentProps {
  companyName?: string;
  centerX: number;
  centerY: number;
  width?: number;
  height?: number;
}

export function CenterContent({
  companyName,
  centerX,
  centerY,
  width = 300,
  height = 100,
}: CenterContentProps) {
  return (
    <foreignObject
      x={centerX - width / 2}
      y={centerY - height / 2}
      width={width}
      height={height}
    >
      <div className="flex items-center justify-center h-full">
        <h1 className="text-xl font-bold text-foreground text-center leading-tight">
          {companyName || 'Company'}
        </h1>
      </div>
    </foreignObject>
  );
}
