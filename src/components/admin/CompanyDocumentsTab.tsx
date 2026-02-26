import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { FileText, Download, ChevronDown, ChevronUp, RefreshCw, Loader2, Sparkles } from 'lucide-react';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface CompanyDocumentsTabProps {
  companyId: string;
}

const categoryConfig: Record<string, { label: string; color: string }> = {
  legal: { label: 'Legal', color: 'bg-purple-500/10 text-purple-500' },
  financial: { label: 'Financial', color: 'bg-green-500/10 text-green-500' },
  cap_table: { label: 'Cap Table', color: 'bg-blue-500/10 text-blue-500' },
  pitch: { label: 'Pitch', color: 'bg-orange-500/10 text-orange-500' },
  other: { label: 'Other', color: 'bg-muted text-muted-foreground' },
};

const statusConfig: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pending', color: 'bg-yellow-500/10 text-yellow-600' },
  processing: { label: 'Processing', color: 'bg-blue-500/10 text-blue-500' },
  completed: { label: 'Extracted', color: 'bg-green-500/10 text-green-500' },
  failed: { label: 'Failed', color: 'bg-destructive/10 text-destructive' },
};

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export function CompanyDocumentsTab({ companyId }: CompanyDocumentsTabProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [expandedDocs, setExpandedDocs] = useState<Set<string>>(new Set());

  const { data: documents = [], isLoading } = useQuery({
    queryKey: ['admin-company-documents', companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('company_documents')
        .select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!companyId,
  });

  const extractMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const { data, error } = await supabase.functions.invoke('extract-document-text', {
        body: { document_id: documentId, company_id: companyId },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-company-documents', companyId] });
      toast({ title: 'Extraction started' });
    },
    onError: (error) => {
      toast({ title: 'Extraction failed', description: error.message, variant: 'destructive' });
    },
  });

  const handleExtractAll = async () => {
    const pending = documents.filter((d: any) => d.extraction_status === 'pending' || d.extraction_status === 'failed');
    for (const doc of pending) {
      extractMutation.mutate(doc.id);
    }
  };

  const handleDownload = async (filePath: string, fileName: string) => {
    const { data, error } = await supabase.storage
      .from('company-documents')
      .createSignedUrl(filePath, 3600);
    if (error || !data?.signedUrl) {
      toast({ title: 'Download failed', variant: 'destructive' });
      return;
    }
    window.open(data.signedUrl, '_blank');
  };

  const toggleExpand = (id: string) => {
    setExpandedDocs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (isLoading) {
    return <div className="flex items-center justify-center py-12 text-muted-foreground">Loading documents...</div>;
  }

  if (documents.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <FileText className="h-10 w-10 mb-3 opacity-50" />
          <p>No documents uploaded for this company yet.</p>
        </CardContent>
      </Card>
    );
  }

  const pendingCount = documents.filter((d: any) => d.extraction_status === 'pending' || d.extraction_status === 'failed').length;

  return (
    <div className="space-y-4">
      {pendingCount > 0 && (
        <div className="flex justify-end">
          <Button onClick={handleExtractAll} variant="outline" className="gap-2" disabled={extractMutation.isPending}>
            <Sparkles className="h-4 w-4" />
            Extract All ({pendingCount})
          </Button>
        </div>
      )}

      {documents.map((doc: any) => {
        const category = categoryConfig[doc.category] || categoryConfig.other;
        const status = statusConfig[doc.extraction_status] || statusConfig.pending;
        const isExpanded = expandedDocs.has(doc.id);

        return (
          <Card key={doc.id}>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium truncate">{doc.name}</h3>
                    {doc.description && (
                      <p className="text-sm text-muted-foreground truncate">{doc.description}</p>
                    )}
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <Badge variant="secondary" className={cn('text-xs', category.color)}>
                        {category.label}
                      </Badge>
                      <Badge variant="secondary" className={cn('text-xs', status.color)}>
                        {status.label}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{formatFileSize(doc.file_size)}</span>
                      <span className="text-xs text-muted-foreground">•</span>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(doc.created_at), 'MMM d, yyyy')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDownload(doc.file_path, doc.name)}
                    title="Download"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => extractMutation.mutate(doc.id)}
                    disabled={extractMutation.isPending}
                    title="Re-extract"
                  >
                    <RefreshCw className={cn("h-4 w-4", extractMutation.isPending && "animate-spin")} />
                  </Button>
                </div>
              </div>

              {/* Extracted text collapsible */}
              {doc.extracted_text && (
                <Collapsible open={isExpanded} onOpenChange={() => toggleExpand(doc.id)}>
                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground w-full justify-start">
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      Extracted Text
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="mt-2 p-3 rounded-md bg-muted/50 text-sm whitespace-pre-wrap max-h-96 overflow-y-auto font-mono text-xs leading-relaxed">
                      {doc.extracted_text}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              )}

              {doc.extraction_status === 'processing' && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Extracting text...
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
