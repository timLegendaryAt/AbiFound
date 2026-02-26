// Domain section with L2 datapoints
// This file can be deleted when removing the Temp page

import { Card, CardContent } from '@/components/ui/card';
import { L2DatapointCard } from './L2DatapointCard';
import { DomainScoreHeader } from './DomainScoreHeader';
import type { DomainSectionData } from './reportHelpers';
import { calculateDomainAverageScore } from './reportHelpers';
interface DomainSectionProps {
  section: DomainSectionData;
  defaultOpen?: boolean;
  id?: string;
}
export function DomainSection({
  section,
  id
}: DomainSectionProps) {
  const overallScore = calculateDomainAverageScore(section.l2Datapoints);
  const hasData = section.l2Datapoints.length > 0;
  return <Card id={id} className="overflow-hidden border-0 shadow-none bg-transparent scroll-mt-20">
      <CardContent className="pt-6 space-y-32">
        <h2 className="font-bold text-center mb-16 text-foreground py-[200px] text-8xl pt-[150px] pb-[50px]">
          {section.displayName}
        </h2>

        <div className="mb-16">
        <DomainScoreHeader l2Datapoints={section.l2Datapoints} domainScore={section.domainScore} domainScoreDescription={section.domainScoreDescription} domainContextFacts={section.domainContextFacts} overallScore={overallScore} domainDisplayName={section.displayName} />
        </div>

        {!hasData && <p className="text-sm text-muted-foreground text-center pb-4">
            No data yet
          </p>}
        
        {section.l2Datapoints.map((datapoint) => <L2DatapointCard key={datapoint.id} datapoint={datapoint} domain={section.domain} />)}
      </CardContent>
    </Card>;
}