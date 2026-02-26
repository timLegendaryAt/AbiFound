import { useRef, useEffect, useCallback, useState } from 'react';
import { RelationshipDetailPopover } from './RelationshipDetailPopover';
import type { Relationship, RelationshipType } from '@/hooks/useRelationships';
import { Button } from '@/components/ui/button';
import { RotateCcw } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

interface RelationshipCanvasProps {
  relationships: Relationship[];
  onEdit: (relationship: Relationship) => void;
  onDelete: (id: string) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onUpdatePriority: (id: string, priority: number) => void;
  searchQuery: string;
}

const TYPE_ORDER: RelationshipType[] = ['investor', 'firm', 'founder', 'vendor', 'other'];

const TYPE_COLORS: Record<RelationshipType, string> = {
  investor: '#22c55e',
  firm: '#3b82f6',
  founder: '#8b5cf6',
  vendor: '#f97316',
  other: '#6b7280',
};

const TYPE_LABELS: Record<RelationshipType, string> = {
  investor: 'Investors',
  firm: 'Firms',
  founder: 'Founders',
  vendor: 'Vendors',
  other: 'Other',
};

const PRIORITY_COUNT = 9;
const DOT_RADIUS = 16;

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash);
}

function getRelPosition(
  rel: Relationship,
  centerX: number,
  centerY: number,
  maxRadius: number,
  typeIndex: number,
  totalTypes: number
) {
  const priority = rel.priority ?? 5;
  const radius = maxRadius * (0.15 + (priority - 1) / (PRIORITY_COUNT - 1) * 0.75);
  const wedgeAngle = (2 * Math.PI) / totalTypes;
  const wedgeStart = typeIndex * wedgeAngle - Math.PI / 2;
  const hash = hashString(rel.id);
  const spread = 0.7;
  const offset = ((hash % 1000) / 1000 - 0.5) * spread * wedgeAngle;
  const angle = wedgeStart + wedgeAngle / 2 + offset;
  return {
    x: centerX + Math.cos(angle) * radius,
    y: centerY + Math.sin(angle) * radius,
  };
}

function priorityFromRadius(dist: number, maxRadius: number): number {
  const t = (dist / maxRadius - 0.15) / 0.75;
  const p = Math.round(t * (PRIORITY_COUNT - 1) + 1);
  return Math.max(1, Math.min(PRIORITY_COUNT, p));
}

export function RelationshipCanvas({
  relationships,
  onEdit,
  onDelete,
  onUpdateNotes,
  onUpdatePriority,
  searchQuery,
}: RelationshipCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedRelationship, setSelectedRelationship] = useState<Relationship | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0 });
  const panOrigin = useRef({ x: 0, y: 0 });
  const logoRef = useRef<HTMLImageElement | null>(null);
  const [logoLoaded, setLogoLoaded] = useState(false);
  const { company } = useAuth();

  // Load company logo
  useEffect(() => {
    if (!company?.id) return;
    let cancelled = false;

    const loadLogo = async () => {
      const { data } = await supabase
        .from('companies')
        .select('logo_light_url, logo_dark_url')
        .eq('id', company.id)
        .single();

      if (cancelled || !data) return;

      const isDark = document.documentElement.classList.contains('dark');
      const logoUrl = isDark ? data.logo_dark_url : data.logo_light_url;
      if (!logoUrl) return;

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (!cancelled) {
          logoRef.current = img;
          setLogoLoaded(true);
        }
      };
      img.src = logoUrl;
    };

    loadLogo();
    return () => { cancelled = true; };
  }, [company?.id]);

  const filtered = relationships.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      r.company?.toLowerCase().includes(q) ||
      r.email?.toLowerCase().includes(q)
    );
  });

  const grouped = TYPE_ORDER.map((type) => ({
    type,
    items: filtered.filter((r) => r.type === type),
  }));

  const getCanvasMetrics = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return { w: 0, h: 0, cx: 0, cy: 0, maxR: 0 };
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.min(cx, cy) * 0.85;
    return { w, h, cx, cy, maxR };
  }, []);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = rect.height;
    const cx = w / 2 + pan.x;
    const cy = h / 2 + pan.y;
    const maxR = Math.min(w, h) * 0.42 * zoom;

    // Get computed styles for theming
    const rootStyle = getComputedStyle(document.documentElement);
    const bgColor = rootStyle.getPropertyValue('--background').trim();
    const borderColor = rootStyle.getPropertyValue('--border').trim();
    const fgColor = rootStyle.getPropertyValue('--foreground').trim();
    const mutedFgColor = rootStyle.getPropertyValue('--muted-foreground').trim();

    // Clear
    ctx.clearRect(0, 0, w, h);

    // Draw concentric priority rings
    for (let i = 1; i <= PRIORITY_COUNT; i++) {
      const r = maxR * (0.15 + (i - 1) / (PRIORITY_COUNT - 1) * 0.75);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, 2 * Math.PI);
      ctx.strokeStyle = `hsl(${borderColor} / 0.3)`;
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }

    // Draw wedge dividers
    const wedgeAngle = (2 * Math.PI) / TYPE_ORDER.length;
    const outerR = maxR * 0.95;
    const innerR = maxR * 0.1;
    for (let i = 0; i < TYPE_ORDER.length; i++) {
      const angle = i * wedgeAngle - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
      ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
      ctx.strokeStyle = `hsl(${borderColor} / 0.25)`;
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }

    // Type labels at outer edge
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < TYPE_ORDER.length; i++) {
      const type = TYPE_ORDER[i];
      const mid = i * wedgeAngle + wedgeAngle / 2 - Math.PI / 2;
      const labelR = maxR * 0.98;
      const lx = cx + Math.cos(mid) * labelR;
      const ly = cy + Math.sin(mid) * labelR;
      const count = grouped[i].items.length;
      ctx.font = `600 ${Math.max(10, 11 * zoom)}px system-ui, sans-serif`;
      ctx.fillStyle = TYPE_COLORS[type];
      ctx.fillText(`${TYPE_LABELS[type]} (${count})`, lx, ly);
    }

    // Priority labels along bottom-right axis
    ctx.font = `${Math.max(8, 9 * zoom)}px system-ui, sans-serif`;
    ctx.fillStyle = `hsl(${mutedFgColor} / 0.5)`;
    for (let i = 1; i <= PRIORITY_COUNT; i++) {
      const r = maxR * (0.15 + (i - 1) / (PRIORITY_COUNT - 1) * 0.75);
      const angle = Math.PI / 4; // 45 degrees
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      ctx.fillText(`${i}`, px + 8, py + 8);
    }

    // Center circle
    const centerR = maxR * 0.15;
    ctx.beginPath();
    ctx.arc(cx, cy, centerR, 0, 2 * Math.PI);
    ctx.fillStyle = `hsl(${bgColor})`;
    ctx.fill();
    ctx.strokeStyle = `hsl(${borderColor})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Draw logo or company name in center
    if (logoRef.current && logoLoaded) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, centerR - 4, 0, 2 * Math.PI);
      ctx.clip();
      const logoSize = (centerR - 4) * 2;
      ctx.drawImage(logoRef.current, cx - logoSize / 2, cy - logoSize / 2, logoSize, logoSize);
      ctx.restore();
    } else {
      ctx.fillStyle = `hsl(${fgColor})`;
      ctx.font = `600 ${Math.max(12, 13 * zoom)}px system-ui, sans-serif`;
      ctx.fillText(company?.name ?? 'My Network', cx, cy);
    }

    // Contact count below center
    ctx.fillStyle = `hsl(${mutedFgColor})`;
    ctx.font = `${Math.max(10, 11 * zoom)}px system-ui, sans-serif`;
    ctx.fillText(`${filtered.length} contacts`, cx, cy + centerR + 14 * zoom);

    // Draw contacts
    for (let ti = 0; ti < TYPE_ORDER.length; ti++) {
      const type = TYPE_ORDER[ti];
      const items = grouped[ti].items;
      for (const rel of items) {
        let px: number, py: number;
        const isDragging = dragId === rel.id && dragPos;

        if (isDragging) {
          px = dragPos!.x;
          py = dragPos!.y;
        } else {
          const pos = getRelPosition(rel, cx, cy, maxR, ti, TYPE_ORDER.length);
          px = pos.x;
          py = pos.y;
        }

        const isHovered = hoveredId === rel.id;
        const isSelected = selectedRelationship?.id === rel.id;
        const dotR = (isHovered || isSelected || isDragging ? DOT_RADIUS + 3 : DOT_RADIUS) * zoom;

        // Dot
        ctx.beginPath();
        ctx.arc(px, py, dotR, 0, 2 * Math.PI);
        ctx.fillStyle = TYPE_COLORS[type];
        ctx.globalAlpha = isHovered || isSelected || isDragging ? 1 : 0.8;
        ctx.fill();
        ctx.globalAlpha = 1;

        // Border
        ctx.strokeStyle = isSelected ? `hsl(${fgColor})` : `hsl(${bgColor})`;
        ctx.lineWidth = isSelected ? 2 : 1.5;
        ctx.stroke();

        // Initials
        const initials = rel.name
          .split(' ')
          .map((n) => n[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);
        ctx.fillStyle = '#ffffff';
        ctx.font = `600 ${Math.max(8, 9 * zoom)}px system-ui, sans-serif`;
        ctx.fillText(initials, px, py + 1);

        // Hover/drag label
        if ((isHovered || isDragging) && !isSelected) {
          const label = rel.name + (rel.company ? ` · ${rel.company}` : '');
          ctx.fillStyle = `hsl(${fgColor})`;
          ctx.font = `500 ${Math.max(10, 11 * zoom)}px system-ui, sans-serif`;
          ctx.fillText(label, px, py - dotR - 8 * zoom);

          // Priority label while dragging
          if (isDragging) {
            const dist = Math.sqrt((dragPos!.x - cx) ** 2 + (dragPos!.y - cy) ** 2);
            const newPriority = priorityFromRadius(dist, maxR);
            ctx.fillStyle = TYPE_COLORS[type];
            ctx.font = `700 ${Math.max(11, 12 * zoom)}px system-ui, sans-serif`;
            ctx.fillText(`Priority: ${newPriority}`, px, py + dotR + 14 * zoom);
          }
        }
      }
    }
  }, [filtered, grouped, pan, zoom, hoveredId, dragId, dragPos, selectedRelationship, logoLoaded, company]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => drawCanvas());
    observer.observe(container);
    return () => observer.disconnect();
  }, [drawCanvas]);

  const screenToCanvas = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const findRelAtPos = useCallback(
    (x: number, y: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const cx = rect.width / 2 + pan.x;
      const cy = rect.height / 2 + pan.y;
      const maxR = Math.min(rect.width, rect.height) * 0.42 * zoom;

      for (let ti = 0; ti < TYPE_ORDER.length; ti++) {
        const items = grouped[ti].items;
        for (const rel of items) {
          const pos = getRelPosition(rel, cx, cy, maxR, ti, TYPE_ORDER.length);
          const dist = Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2);
          if (dist <= DOT_RADIUS * zoom + 4) return rel;
        }
      }
      return null;
    },
    [grouped, pan, zoom]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      const pos = screenToCanvas(e.clientX, e.clientY);
      const rel = findRelAtPos(pos.x, pos.y);
      if (rel) {
        setDragId(rel.id);
        setDragPos(pos);
      } else {
        setIsPanning(true);
        panStart.current = { x: e.clientX, y: e.clientY };
        panOrigin.current = { ...pan };
      }
    },
    [findRelAtPos, screenToCanvas, pan]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      const pos = screenToCanvas(e.clientX, e.clientY);

      if (dragId) {
        setDragPos(pos);
        return;
      }

      if (isPanning) {
        setPan({
          x: panOrigin.current.x + (e.clientX - panStart.current.x),
          y: panOrigin.current.y + (e.clientY - panStart.current.y),
        });
        return;
      }

      const rel = findRelAtPos(pos.x, pos.y);
      setHoveredId(rel?.id ?? null);
      if (canvasRef.current) {
        canvasRef.current.style.cursor = rel ? 'grab' : 'default';
      }
    },
    [dragId, isPanning, findRelAtPos, screenToCanvas]
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent) => {
      if (dragId && dragPos) {
        const canvas = canvasRef.current;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          const cx = rect.width / 2 + pan.x;
          const cy = rect.height / 2 + pan.y;
          const maxR = Math.min(rect.width, rect.height) * 0.42 * zoom;
          const dist = Math.sqrt((dragPos.x - cx) ** 2 + (dragPos.y - cy) ** 2);
          const newPriority = priorityFromRadius(dist, maxR);
          const rel = filtered.find((r) => r.id === dragId);
          if (rel && (rel.priority ?? 5) !== newPriority) {
            onUpdatePriority(dragId, newPriority);
          }
        }
        setDragId(null);
        setDragPos(null);
        return;
      }

      if (isPanning) {
        setIsPanning(false);
        return;
      }

      // Click to select
      const pos = screenToCanvas(e.clientX, e.clientY);
      const rel = findRelAtPos(pos.x, pos.y);
      if (rel) {
        setSelectedRelationship((prev) => (prev?.id === rel.id ? null : rel));
      } else {
        setSelectedRelationship(null);
      }
    },
    [dragId, dragPos, isPanning, findRelAtPos, screenToCanvas, filtered, onUpdatePriority, pan, zoom]
  );

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((z) => Math.max(0.4, Math.min(3, z - e.deltaY * 0.001)));
  }, []);

  const resetView = () => {
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[500px]">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          setHoveredId(null);
          if (isPanning) setIsPanning(false);
          if (dragId) {
            setDragId(null);
            setDragPos(null);
          }
        }}
        onWheel={handleWheel}
      />

      {/* Reset view button */}
      <Button
        variant="outline"
        size="sm"
        onClick={resetView}
        className="absolute top-3 right-3 gap-1.5 opacity-70 hover:opacity-100"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reset View
      </Button>

      {/* Instructions hint */}
      <p className="absolute bottom-3 left-3 text-xs text-muted-foreground opacity-60">
        Drag relationships toward center for higher priority. Click to view details.
      </p>

      {/* Detail popover */}
      {selectedRelationship && (
        <RelationshipDetailPopover
          relationship={selectedRelationship}
          onClose={() => setSelectedRelationship(null)}
          onEdit={onEdit}
          onDelete={onDelete}
          onUpdateNotes={onUpdateNotes}
        />
      )}
    </div>
  );
}
