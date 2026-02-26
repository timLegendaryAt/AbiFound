import { AppLayout } from '@/components/AppLayout';
import { InfiniteCanvas } from '@/components/canvas/InfiniteCanvas';
import { RadialBusinessDisplay } from '@/components/canvas/RadialBusinessDisplay';

export default function Dashboard() {
  return (
    <AppLayout>
      <InfiniteCanvas>
        <RadialBusinessDisplay />
      </InfiniteCanvas>
    </AppLayout>
  );
}
