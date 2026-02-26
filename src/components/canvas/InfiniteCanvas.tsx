import { useState, Children, cloneElement, isValidElement, useCallback, useRef } from 'react';
import { TransformWrapper, TransformComponent, useTransformEffect, useControls } from 'react-zoom-pan-pinch';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
interface InfiniteCanvasProps {
  children?: React.ReactNode;
}

// Canvas dimensions - large enough for future expansion
const CANVAS_SIZE = 10000;
const CENTER = CANVAS_SIZE / 2;
interface CanvasInfoButtonProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onScaleChange?: (scale: number) => void;
}
function CanvasInfoButton({
  isOpen,
  onOpenChange,
  onScaleChange
}: CanvasInfoButtonProps) {
  const [scale, setScale] = useState(1);
  const [positionX, setPositionX] = useState(0);
  const [positionY, setPositionY] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  useTransformEffect(({
    state,
    instance
  }) => {
    setScale(state.scale);
    setPositionX(state.positionX);
    setPositionY(state.positionY);
    onScaleChange?.(state.scale);

    // Get viewport dimensions from the wrapper element
    const wrapperComponent = instance.wrapperComponent;
    if (wrapperComponent) {
      setViewportWidth(wrapperComponent.clientWidth);
      setViewportHeight(wrapperComponent.clientHeight);
    }
  });

  // Calculate the canvas coordinates at the center of the viewport
  const viewportCenterCanvasX = (viewportWidth / 2 - positionX) / scale;
  const viewportCenterCanvasY = (viewportHeight / 2 - positionY) / scale;

  // Convert to logical coordinates where (5000, 5000) is (0, 0)
  const logicalX = Math.round(viewportCenterCanvasX - CENTER);
  const logicalY = Math.round(CENTER - viewportCenterCanvasY);
  const zoomPercent = Math.round(scale * 100);
  return <div className="fixed bottom-[56px] left-4 z-50 mr-0 ml-[3px] pb-[5px]">
      <button onClick={() => onOpenChange(!isOpen)} className={`h-9 w-9 rounded-full flex items-center justify-center text-muted-foreground transition-all ${isOpen ? 'opacity-70 bg-muted' : 'opacity-40 hover:opacity-60'}`}>
        <Info className="h-3.5 w-3.5" />
      </button>
      
      {isOpen && <Card className="absolute bottom-8 left-0 w-56 p-3 shadow-lg">
          {/* Scoring Zones */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-semibold text-foreground">Scoring Zones</h4>
            <div className="space-y-0.5 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{
              backgroundColor: 'hsl(var(--primary))'
            }} />
                <span>High (7-10): Strong performance</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{
              backgroundColor: 'hsl(45 93% 47%)'
            }} />
                <span>Medium (4-6): Needs attention</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{
              backgroundColor: 'hsl(0 84% 60%)'
            }} />
                <span>Low (0-3): Critical issues</span>
              </div>
            </div>
          </div>
          
          <Separator className="my-2.5" />
          
          {/* Position */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-semibold text-foreground">Position</h4>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Zoom:</span>
                <span className="font-medium">{zoomPercent}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">X:</span>
                <span className="font-medium">{logicalX}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Y:</span>
                <span className="font-medium">{logicalY}</span>
              </div>
            </div>
          </div>
          
          <Separator className="my-2.5" />
          
          {/* Controls */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-semibold text-foreground">Controls</h4>
            <div className="space-y-0.5 text-xs text-muted-foreground">
              <div>Scroll: Zoom in/out</div>
              <div>Pinch: Zoom in/out</div>
              <div>Drag: Pan canvas</div>
            </div>
          </div>
        </Card>}
    </div>;
}
export function InfiniteCanvas({
  children
}: InfiniteCanvasProps) {
  // Origin at true center for consistent coordinate system
  const ORIGIN_Y = CENTER;

  // Lifted state for sharing with children (e.g., RadialBusinessDisplay)
  const [showGuides, setShowGuides] = useState(false);
  const [canvasScale, setCanvasScale] = useState(0.5);

  // Zoom-out callback ref, populated by CanvasZoomController
  const zoomOutRef = useRef<(targetScale: number) => void>();
  const centerOnRef = useRef<(canvasX: number, canvasY: number) => void>();

  const onRequestZoomOut = useCallback((targetScale: number) => {
    zoomOutRef.current?.(targetScale);
  }, []);

  const onRequestCenterOn = useCallback((canvasX: number, canvasY: number) => {
    centerOnRef.current?.(canvasX, canvasY);
  }, []);

  // Clone children and inject showGuides + scale + zoomOut props
  const childrenWithProps = Children.map(children, child => {
    if (isValidElement(child)) {
      return cloneElement(child, {
        showGuides,
        canvasScale,
        onRequestZoomOut,
        onRequestCenterOn,
      } as React.Attributes);
    }
    return child;
  });
  return <div className="fixed inset-0 overflow-hidden touch-none cursor-grab active:cursor-grabbing z-0">
      <TransformWrapper initialScale={0.5} minScale={0.1} maxScale={10} centerOnInit={true} limitToBounds={false} panning={{
      velocityDisabled: true
    }} wheel={{
      disabled: false
    }} pinch={{
      disabled: false
    }} doubleClick={{
      disabled: true
    }}>
        <CanvasZoomController zoomOutRef={zoomOutRef} centerOnRef={centerOnRef} />
        <CanvasInfoButton isOpen={showGuides} onOpenChange={setShowGuides} onScaleChange={setCanvasScale} />
        <TransformComponent wrapperStyle={{
        width: '100%',
        height: '100%'
      }} contentStyle={{
        width: CANVAS_SIZE,
        height: CANVAS_SIZE
      }}>
          <div className="relative" style={{
          width: CANVAS_SIZE,
          height: CANVAS_SIZE
        }}>
            {/* Children positioned at canvas center */}
            <div className="absolute" style={{
            left: CENTER,
            top: ORIGIN_Y,
            transform: 'translate(-50%, -50%)'
          }}>
              {childrenWithProps}
            </div>
          </div>
        </TransformComponent>
      </TransformWrapper>
    </div>;
}

// Inner component that bridges useControls to the zoom-out and center-on refs
function CanvasZoomController({ zoomOutRef, centerOnRef }: {
  zoomOutRef: React.MutableRefObject<((targetScale: number) => void) | undefined>;
  centerOnRef: React.MutableRefObject<((canvasX: number, canvasY: number) => void) | undefined>;
}) {
  const { setTransform } = useControls();
  const stateRef = useRef({ positionX: 0, positionY: 0, scale: 0.5 });

  useTransformEffect(({ state }) => {
    stateRef.current = { positionX: state.positionX, positionY: state.positionY, scale: state.scale };
  });

  zoomOutRef.current = (targetScale: number) => {
    const { positionX, positionY, scale } = stateRef.current;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const centerCanvasX = (vw / 2 - positionX) / scale;
    const centerCanvasY = (vh / 2 - positionY) / scale;
    const newX = vw / 2 - centerCanvasX * targetScale;
    const newY = vh / 2 - centerCanvasY * targetScale;
    setTransform(newX, newY, targetScale, 300, 'easeOut');
  };

  centerOnRef.current = (canvasX: number, canvasY: number) => {
    const { scale } = stateRef.current;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const newX = vw / 2 - canvasX * scale;
    const newY = vh / 2 - canvasY * scale;
    setTransform(newX, newY, scale, 300, 'easeOut');
  };

  return null;
}