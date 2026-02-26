import { FileText, Download, Trash2, MoreVertical, File, FileSpreadsheet, FileImage } from 'lucide-react';
import { format } from 'date-fns';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { CompanyDocument, DocumentCategory } from '@/hooks/useCompanyDocuments';

interface DocumentCardProps {
  document: CompanyDocument;
  onDownload: () => void;
  onDelete: () => void;
  isDeleting?: boolean;
}

const categoryConfig: Record<DocumentCategory, { label: string; color: string }> = {
  legal: { label: 'Legal', color: 'bg-purple-500/10 text-purple-500' },
  financial: { label: 'Financial', color: 'bg-green-500/10 text-green-500' },
  cap_table: { label: 'Cap Table', color: 'bg-blue-500/10 text-blue-500' },
  pitch: { label: 'Pitch', color: 'bg-orange-500/10 text-orange-500' },
  other: { label: 'Other', color: 'bg-muted text-muted-foreground' },
};

function getFileIcon(mimeType: string) {
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel') || mimeType.includes('csv')) {
    return FileSpreadsheet;
  }
  if (mimeType.includes('image')) {
    return FileImage;
  }
  if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('text')) {
    return FileText;
  }
  return File;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export function DocumentCard({ document, onDownload, onDelete, isDeleting }: DocumentCardProps) {
  const FileIcon = getFileIcon(document.file_type);
  const category = categoryConfig[document.category] || categoryConfig.other;

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
            <FileIcon className="h-5 w-5 text-muted-foreground" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-medium truncate" title={document.name}>
                  {document.name}
                </h3>
                {document.description && (
                  <p className="text-sm text-muted-foreground truncate">{document.description}</p>
                )}
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="shrink-0">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={onDownload}>
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={onDelete}
                    className="text-destructive"
                    disabled={isDeleting}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <Badge variant="secondary" className={cn('text-xs', category.color)}>
                {category.label}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {formatFileSize(document.file_size)}
              </span>
              <span className="text-xs text-muted-foreground">•</span>
              <span className="text-xs text-muted-foreground">
                {format(new Date(document.created_at), 'MMM d, yyyy')}
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
