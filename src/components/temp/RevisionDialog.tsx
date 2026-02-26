import { useState, useRef } from 'react';
import { Loader2, Upload, FileText, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useCompanyDocuments } from '@/hooks/useCompanyDocuments';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface RevisionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  domain: string;
  fieldKey: string;
  displayName: string;
}

export function RevisionDialog({ open, onOpenChange, domain, fieldKey, displayName }: RevisionDialogProps) {
  const { user, company } = useAuth();
  const { toast } = useToast();
  const { uploadDocument } = useCompanyDocuments();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [thoughts, setThoughts] = useState('');
  const [revisionRequest, setRevisionRequest] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) setSelectedFile(file);
  };

  const handleSubmit = async () => {
    if (!user?.id || !company?.id) return;
    if (!thoughts && !revisionRequest && !selectedFile) {
      toast({ title: 'Please provide at least some feedback or a document', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      let documentId: string | null = null;

      // Upload document first if provided
      if (selectedFile) {
        const result = await uploadDocument.mutateAsync({
          file: selectedFile,
          name: selectedFile.name,
          description: `Revision document for ${displayName}`,
          category: 'other',
          l2FieldKey: fieldKey,
          l2Domain: domain,
        });
        documentId = result?.id || null;
      }

      // Insert revision request
      const { error } = await supabase.from('l2_revision_requests').insert({
        company_id: company.id,
        submitted_by: user.id,
        domain,
        l2_field_key: fieldKey,
        thoughts: thoughts || null,
        revision_request: revisionRequest || null,
        document_id: documentId,
      });

      if (error) throw error;

      // Insert pool items for the next Abi re-run
      const poolItems: { company_id: string; domain: string; l2_field_key: string; content: string; source: string }[] = [];
      if (thoughts) {
        poolItems.push({ company_id: company.id, domain, l2_field_key: fieldKey, content: thoughts, source: 'revision' });
      }
      if (revisionRequest) {
        poolItems.push({ company_id: company.id, domain, l2_field_key: fieldKey, content: revisionRequest, source: 'revision' });
      }
      if (poolItems.length > 0) {
        await supabase.from('revision_pool_items' as any).insert(poolItems);
      }

      toast({ title: 'Revision request submitted' });
      setThoughts('');
      setRevisionRequest('');
      setSelectedFile(null);
      onOpenChange(false);
    } catch (err: any) {
      toast({ title: 'Failed to submit revision', description: err.message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Revision — {displayName}</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div className="space-y-2">
            <Label htmlFor="thoughts">Do you have any thoughts about this section?</Label>
            <Textarea
              id="thoughts"
              placeholder="Share your thoughts..."
              value={thoughts}
              onChange={(e) => setThoughts(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="revision">What would you like to revise/add?</Label>
            <Textarea
              id="revision"
              placeholder="Describe the revisions you'd like..."
              value={revisionRequest}
              onChange={(e) => setRevisionRequest(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label>Do you have any relevant documentation?</Label>
            {selectedFile ? (
              <div className="flex items-center gap-2 p-3 border rounded-md bg-muted/30">
                <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm truncate flex-1">{selectedFile.name}</span>
                <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => setSelectedFile(null)}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ) : (
              <div
                className="border-2 border-dashed rounded-md p-6 text-center cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
              >
                <Upload className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Drop a file here or <span className="text-primary underline">browse</span>
                </p>
              </div>
            )}
            <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Submitting...</> : 'Submit Revision'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
