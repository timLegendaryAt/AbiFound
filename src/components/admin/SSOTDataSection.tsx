// Admin SSOT Data Section - uses schema-viewer style layout with hierarchical display
import { Button } from '@/components/ui/button';
import { RefreshCw, Database } from 'lucide-react';
import { useSSOTCompanyData, useSSOTContextFacts, useSSOTSchema } from '@/hooks/useSSOTData';
import { SSOTDataViewer } from './SSOTDataViewer';

interface SSOTDataSectionProps {
  companyId: string | undefined;
}

export function SSOTDataSection({ companyId }: SSOTDataSectionProps) {
  const { data: companyData, isLoading, refetch } = useSSOTCompanyData(companyId);
  const { data: contextFacts } = useSSOTContextFacts(companyId);
  const { data: schema } = useSSOTSchema();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Database className="h-5 w-5" />
            SSOT Analysis Data
          </h2>
          <p className="text-sm text-muted-foreground">
            Structured data from AbiCore analysis
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isLoading}
          className="gap-2"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Data Viewer */}
      <SSOTDataViewer 
        companyData={companyData || []}
        contextFacts={contextFacts}
        schema={schema}
        isLoading={isLoading}
        companyId={companyId}
        onDeleted={() => refetch()}
      />
    </div>
  );
}
