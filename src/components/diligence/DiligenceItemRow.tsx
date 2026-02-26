import { useState, useRef } from 'react';
import { Check, ChevronDown, ChevronRight, FileText, MessageSquare, Link2, Upload, X, AlertTriangle, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import type { DiligenceItem, DiligenceItemStatus, ItemSeverity } from '@/hooks/useDiligencePlans';

interface DiligenceItemRowProps {
  item: DiligenceItem;
  onStatusChange: (status: DiligenceItemStatus) => void;
  onNotesChange: (notes: string) => void;
  onResponseSubmit?: (response: string, completed: boolean) => void;
  onAttachmentUpload?: (file: File) => void;
  onAttachmentRemove?: (url: string) => void;
  onLinkDocument?: () => void;
  isUpdating?: boolean;
  isUploading?: boolean;
}

const statusConfig: Record<DiligenceItemStatus, { label: string; color: string }> = {
  not_started: { label: 'Not Started', color: 'bg-muted text-muted-foreground' },
  in_progress: { label: 'In Progress', color: 'bg-blue-500/10 text-blue-500' },
  submitted: { label: 'Submitted', color: 'bg-yellow-500/10 text-yellow-500' },
  approved: { label: 'Approved', color: 'bg-green-500/10 text-green-500' },
  rejected: { label: 'Rejected', color: 'bg-destructive/10 text-destructive' },
};

const categoryConfig: Record<string, { label: string; color: string }> = {
  learning: { label: 'Research', color: 'bg-blue-500/10 text-blue-500' },
  meetings: { label: 'Meetings', color: 'bg-purple-500/10 text-purple-500' },
  materials: { label: 'Materials', color: 'bg-green-500/10 text-green-500' },
  red_flags: { label: 'Risk Items', color: 'bg-red-500/10 text-red-500' },
  // Legacy categories
  legal: { label: 'Legal', color: 'bg-purple-500/10 text-purple-500' },
  financial: { label: 'Financial', color: 'bg-green-500/10 text-green-500' },
  technical: { label: 'Technical', color: 'bg-blue-500/10 text-blue-500' },
  team: { label: 'Team', color: 'bg-orange-500/10 text-orange-500' },
  other: { label: 'Other', color: 'bg-muted text-muted-foreground' },
};

const severityConfig: Record<ItemSeverity, { label: string; dotColor: string }> = {
  low: { label: 'Low', dotColor: 'bg-muted-foreground' },
  medium: { label: 'Medium', dotColor: 'bg-yellow-500' },
  high: { label: 'High', dotColor: 'bg-destructive' },
};

export function DiligenceItemRow({
  item,
  onStatusChange,
  onNotesChange,
  onResponseSubmit,
  onAttachmentUpload,
  onAttachmentRemove,
  onLinkDocument,
  isUpdating,
  isUploading,
}: DiligenceItemRowProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [notes, setNotes] = useState(item.notes || '');
  const [founderResponse, setFounderResponse] = useState(item.founder_response || '');
  const [hasUnsavedNotes, setHasUnsavedNotes] = useState(false);
  const [hasUnsavedResponse, setHasUnsavedResponse] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleNotesChange = (value: string) => {
    setNotes(value);
    setHasUnsavedNotes(value !== (item.notes || ''));
  };

  const handleSaveNotes = () => {
    onNotesChange(notes);
    setHasUnsavedNotes(false);
  };

  const handleResponseChange = (value: string) => {
    setFounderResponse(value);
    setHasUnsavedResponse(value !== (item.founder_response || ''));
  };

  const handleSubmitResponse = (markComplete: boolean) => {
    if (onResponseSubmit) {
      onResponseSubmit(founderResponse, markComplete);
      setHasUnsavedResponse(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onAttachmentUpload) {
      onAttachmentUpload(file);
    }
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const isComplete = item.status === 'approved' || item.status === 'submitted';
  const status = statusConfig[item.status];
  const category = item.category ? categoryConfig[item.category] || categoryConfig.other : null;
  const severity = severityConfig[item.severity] || severityConfig.medium;
  const attachmentUrls = item.attachment_urls || [];

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div
        className={cn(
          'border rounded-lg transition-colors',
          isComplete && 'bg-muted/30',
          isOpen && 'border-primary/50'
        )}
      >
        <CollapsibleTrigger asChild>
          <div className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/50">
            <div
              className={cn(
                'h-5 w-5 rounded border flex items-center justify-center shrink-0',
                isComplete && 'bg-green-500 border-green-500'
              )}
            >
              {isComplete && <Check className="h-3 w-3 text-white" />}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Severity indicator */}
                <div 
                  className={cn('h-2 w-2 rounded-full shrink-0', severity.dotColor)} 
                  title={`${severity.label} priority`}
                />
                
                <span className={cn('font-medium', isComplete && 'line-through text-muted-foreground')}>
                  {item.title}
                </span>
                
                {/* Required badge */}
                {item.required && (
                  <Badge variant="outline" className="text-xs border-destructive/50 text-destructive">
                    Required
                  </Badge>
                )}
                
                {/* Category badge */}
                {category && (
                  <Badge variant="secondary" className={cn('text-xs', category.color)}>
                    {category.label}
                  </Badge>
                )}
              </div>
              {item.description && (
                <p className="text-sm text-muted-foreground truncate">{item.description}</p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Attachment count */}
              {attachmentUrls.length > 0 && (
                <Badge variant="outline" className="text-xs">
                  <FileText className="h-3 w-3 mr-1" />
                  {attachmentUrls.length}
                </Badge>
              )}
              {/* Document link count */}
              {item.document_ids.length > 0 && (
                <Badge variant="outline" className="text-xs">
                  <Link2 className="h-3 w-3 mr-1" />
                  {item.document_ids.length}
                </Badge>
              )}
              {/* Notes indicator */}
              {(item.notes || item.founder_response) && (
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
              )}
              {/* Status badge */}
              <Badge variant="secondary" className={cn('text-xs', status.color)}>
                {status.label}
              </Badge>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
          </div>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div className="px-3 pb-3 pt-0 border-t space-y-4">
            {/* Status and Due Date row */}
            <div className="grid grid-cols-2 gap-3 pt-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Status</label>
                <Select
                  value={item.status}
                  onValueChange={(value) => onStatusChange(value as DiligenceItemStatus)}
                  disabled={isUpdating}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="not_started">Not Started</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="submitted">Submitted</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Due Date</label>
                <div className="mt-1 text-sm py-2">
                  {item.due_date ? format(new Date(item.due_date), 'MMM d, yyyy') : 'No due date'}
                </div>
              </div>
            </div>

            {/* Founder Response section */}
            <div>
              <label className="text-xs font-medium text-muted-foreground">Your Response</label>
              <Textarea
                value={founderResponse}
                onChange={(e) => handleResponseChange(e.target.value)}
                placeholder="Add your response to this request..."
                className="mt-1 min-h-[100px]"
              />
              {(hasUnsavedResponse || founderResponse) && (
                <div className="flex gap-2 justify-end mt-2">
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => handleSubmitResponse(false)} 
                    disabled={isUpdating}
                  >
                    Save Draft
                  </Button>
                  <Button 
                    size="sm" 
                    onClick={() => handleSubmitResponse(true)} 
                    disabled={isUpdating}
                  >
                    {isUpdating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Mark Complete & Submit
                  </Button>
                </div>
              )}
            </div>

            {/* Attachments section */}
            <div>
              <label className="text-xs font-medium text-muted-foreground">Attachments</label>
              <div className="mt-2 space-y-2">
                {attachmentUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {attachmentUrls.map((url, index) => {
                      const fileName = url.split('/').pop() || `File ${index + 1}`;
                      return (
                        <div key={url} className="flex items-center gap-1 bg-muted px-2 py-1 rounded text-sm">
                          <FileText className="h-3 w-3" />
                          <a 
                            href={url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="hover:underline max-w-[150px] truncate"
                          >
                            {fileName}
                          </a>
                          {onAttachmentRemove && (
                            <button 
                              onClick={() => onAttachmentRemove(url)}
                              className="text-muted-foreground hover:text-destructive ml-1"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                
                {onAttachmentUpload && (
                  <div className="flex gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      onChange={handleFileSelect}
                    />
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                    >
                      {isUploading ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <Upload className="h-4 w-4 mr-2" />
                      )}
                      Upload File
                    </Button>
                    {onLinkDocument && (
                      <Button variant="outline" size="sm" onClick={onLinkDocument}>
                        <Link2 className="h-4 w-4 mr-2" />
                        Link Document
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Internal Notes section */}
            <div>
              <label className="text-xs font-medium text-muted-foreground">Internal Notes (not shared)</label>
              <Textarea
                value={notes}
                onChange={(e) => handleNotesChange(e.target.value)}
                placeholder="Add private notes..."
                className="mt-1 min-h-[60px]"
              />
              {hasUnsavedNotes && (
                <div className="flex justify-end mt-2">
                  <Button size="sm" variant="outline" onClick={handleSaveNotes} disabled={isUpdating}>
                    Save Notes
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}
