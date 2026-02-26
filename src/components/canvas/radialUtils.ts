// Radial canvas utility functions for polar coordinate calculations

/**
 * Convert polar coordinates to cartesian (SVG) coordinates
 * Angle 0 = top (12 o'clock), increases clockwise
 */
export function polarToCartesian(
  centerX: number,
  centerY: number,
  radius: number,
  angleInDegrees: number
): { x: number; y: number } {
  // Subtract 90 to make 0 degrees point up (12 o'clock position)
  const angleInRadians = (angleInDegrees - 90) * (Math.PI / 180);
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

/**
 * Get score-based color using design system tokens
 * Green (7-10), Amber (4-6), Red (0-3)
 */
export function getScoreColor(score: number): string {
  if (score >= 7) return 'hsl(var(--primary))';
  if (score >= 4) return 'hsl(45 93% 47%)';
  return 'hsl(0 84% 60%)';
}

/**
 * Get score-based CSS class for Tailwind styling
 */
export function getScoreColorClass(score: number): string {
  if (score >= 7) return 'fill-primary';
  if (score >= 4) return 'fill-amber-500';
  return 'fill-red-500';
}

/**
 * Create SVG arc path for a pie-slice section between two radii
 */
export function describeArc(
  centerX: number,
  centerY: number,
  innerRadius: number,
  outerRadius: number,
  startAngle: number,
  endAngle: number
): string {
  const start1 = polarToCartesian(centerX, centerY, outerRadius, startAngle);
  const end1 = polarToCartesian(centerX, centerY, outerRadius, endAngle);
  const start2 = polarToCartesian(centerX, centerY, innerRadius, endAngle);
  const end2 = polarToCartesian(centerX, centerY, innerRadius, startAngle);

  // Determine if arc should take the long way
  const largeArcFlag = endAngle - startAngle <= 180 ? 0 : 1;

  // Create path: outer arc -> line to inner -> inner arc (reversed) -> close
  const d = [
    'M', start1.x, start1.y,
    'A', outerRadius, outerRadius, 0, largeArcFlag, 1, end1.x, end1.y,
    'L', start2.x, start2.y,
    'A', innerRadius, innerRadius, 0, largeArcFlag, 0, end2.x, end2.y,
    'Z',
  ].join(' ');

  return d;
}

/**
 * Calculate the mid-angle of a section for label positioning
 */
export function getMidAngle(startAngle: number, endAngle: number): number {
  return (startAngle + endAngle) / 2;
}

/**
 * Determine if text should be flipped based on angle (for readability)
 * Text in the bottom half of the circle should be flipped
 */
export function shouldFlipText(angle: number): boolean {
  return angle > 90 && angle < 270;
}

/**
 * Get text rotation for domain labels following the arc
 */
export function getTextRotation(angle: number): number {
  // For angles in the bottom half, rotate 180 degrees for readability
  if (angle > 90 && angle < 270) {
    return angle + 180;
  }
  return angle;
}
