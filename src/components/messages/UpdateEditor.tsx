import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Calendar } from '@/components/ui/calendar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { MentionInput } from '@/components/mentions/MentionInput';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Link2, Send, Clock, ArrowLeft, ImagePlus, X, Tag, Flag } from 'lucide-react';
import { AddLinkDialog } from './AddLinkDialog';
import type { Update, UpdateTag, UpdatePriority } from '@/hooks/useUpdates';
import { UPDATE_TAGS, UPDATE_PRIORITIES, useUpdates } from '@/hooks/useUpdates';
import { useAuth } from '@/contexts/AuthContext';

interface UpdateEditorProps {
  update?: Update | null;
  onSave: (
    title: string,
    content: string,
    tag: UpdateTag,
    priority: UpdatePriority,
    scheduledFor?: Date,
    imageUrl?: string | null
  ) => Promise<void>;
  onBack?: () => void;
  loading?: boolean;
}

export function UpdateEditor({ update, onSave, onBack, loading }: UpdateEditorProps) {
  const { user, profileAvatarUrl } = useAuth();
  const { uploadUpdateImage } = useUpdates();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tag, setTag] = useState<UpdateTag>('milestone');
  const [priority, setPriority] = useState<UpdatePriority>('medium');
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [scheduledDate, setScheduledDate] = useState<Date | undefined>();
  const [showScheduler, setShowScheduler] = useState(false);
  const [saving, setSaving] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const userInitials = user?.user_metadata?.full_name
    ?.split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || user?.email?.[0]?.toUpperCase() || '?';

  useEffect(() => {
    if (update) {
      setTitle(update.title);
      setContent(update.content);
      setTag(update.tag || 'milestone');
      setPriority(update.priority || 'medium');
      if (update.scheduled_for) {
        setScheduledDate(new Date(update.scheduled_for));
      }
      if (update.image_url) {
        setImagePreview(update.image_url);
      }
    } else {
      setTitle('');
      setContent('');
      setTag('milestone');
      setPriority('medium');
      setScheduledDate(undefined);
      setImagePreview(null);
      setImageFile(null);
    }
  }, [update]);

  const handleInsertLink = (markdown: string) => {
    setContent((prev) => prev + (prev ? ' ' : '') + markdown);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveImage = () => {
    if (imagePreview && imageFile) {
      URL.revokeObjectURL(imagePreview);
    }
    setImagePreview(null);
    setImageFile(null);
  };

  const handleSend = async () => {
    if (!title.trim() || !content.trim()) return;
    setSaving(true);

    let uploadedUrl: string | null | undefined;
    if (imageFile) {
      uploadedUrl = await uploadUpdateImage(imageFile);
    } else if (imagePreview && !imageFile) {
      // Existing image URL (editing)
      uploadedUrl = imagePreview;
    }

    await onSave(title, content, tag, priority, undefined, uploadedUrl);
    setSaving(false);
    setTitle('');
    setContent('');
    setTag('milestone');
    setPriority('medium');
    handleRemoveImage();
  };

  const handleSchedule = async () => {
    if (!title.trim() || !content.trim() || !scheduledDate) return;
    setSaving(true);

    let uploadedUrl: string | null | undefined;
    if (imageFile) {
      uploadedUrl = await uploadUpdateImage(imageFile);
    } else if (imagePreview && !imageFile) {
      uploadedUrl = imagePreview;
    }

    await onSave(title, content, tag, priority, scheduledDate, uploadedUrl);
    setSaving(false);
    setTitle('');
    setContent('');
    setTag('milestone');
    setPriority('medium');
    setScheduledDate(undefined);
    setShowScheduler(false);
    handleRemoveImage();
  };

  const isEditing = !!update;
  const canSave = title.trim() && content.trim();

  return (
    <div className="h-full flex flex-col">
      {/* Back button for mobile */}
      {onBack && (
        <div className="p-3 border-b lg:hidden">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Composer card */}
      <div className="flex-1 overflow-auto p-4">
        <div className="rounded-xl border bg-card shadow-sm max-w-2xl mx-auto">
          {/* Avatar + Title row */}
          <div className="flex items-start gap-3 p-4 pb-0">
            <Avatar className="h-10 w-10 shrink-0 mt-0.5">
              <AvatarImage src={profileAvatarUrl || undefined} />
              <AvatarFallback className="bg-primary/10 text-primary text-sm font-medium">
                {userInitials}
              </AvatarFallback>
            </Avatar>
            <Input
              placeholder="What's happening?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={loading || saving}
              className="border-0 shadow-none focus-visible:ring-0 text-lg font-semibold placeholder:text-muted-foreground/60 px-0 h-auto py-1"
            />
          </div>

          {/* Content area */}
          <div className="px-4 pl-[4.25rem]">
            <MentionInput
              placeholder="Share your update..."
              value={content}
              onChange={setContent}
              className="border-0 shadow-none focus-visible:ring-0 min-h-[100px] px-0 resize-none"
            />
          </div>

          {/* Image preview */}
          {imagePreview && (
            <div className="px-4 pl-[4.25rem] pb-2">
              <div className="relative inline-block rounded-xl overflow-hidden border bg-muted max-w-sm">
                <img
                  src={imagePreview}
                  alt="Upload preview"
                  className="max-h-60 w-auto object-cover rounded-xl"
                />
                <Button
                  variant="secondary"
                  size="icon"
                  className="absolute top-2 right-2 h-7 w-7 rounded-full bg-background/80 backdrop-blur-sm hover:bg-background"
                  onClick={handleRemoveImage}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* Divider */}
          <div className="mx-4 ml-[4.25rem] border-t my-2" />

          {/* Bottom toolbar */}
          <div className="flex items-center justify-between gap-2 px-4 pb-3 flex-wrap">
            {/* Left side: tools */}
            <div className="flex items-center gap-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageSelect}
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-primary"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading || saving}
              >
                <ImagePlus className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-primary"
                onClick={() => setShowLinkDialog(true)}
                disabled={loading || saving}
              >
                <Link2 className="h-4 w-4" />
              </Button>

              <div className="h-4 w-px bg-border mx-1" />

              <Select value={tag} onValueChange={(v) => setTag(v as UpdateTag)} disabled={loading || saving}>
                <SelectTrigger className="h-7 w-auto gap-1 border-0 shadow-none px-2 text-xs text-muted-foreground hover:text-foreground focus:ring-0">
                  <Tag className="h-3 w-3" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UPDATE_TAGS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={priority} onValueChange={(v) => setPriority(v as UpdatePriority)} disabled={loading || saving}>
                <SelectTrigger className="h-7 w-auto gap-1 border-0 shadow-none px-2 text-xs text-muted-foreground hover:text-foreground focus:ring-0">
                  <Flag className="h-3 w-3" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UPDATE_PRIORITIES.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Right side: actions */}
            <div className="flex items-center gap-2">
              <Popover open={showScheduler} onOpenChange={setShowScheduler}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!canSave || loading || saving}
                    className="gap-1.5 h-8"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    Schedule
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 bg-popover" align="end">
                  <div className="p-3 border-b">
                    <p className="text-sm font-medium">Schedule for later</p>
                  </div>
                  <Calendar
                    mode="single"
                    selected={scheduledDate}
                    onSelect={setScheduledDate}
                    disabled={(date) => date < new Date()}
                    initialFocus
                  />
                  <div className="p-3 border-t flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setShowScheduler(false)}>
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSchedule}
                      disabled={!scheduledDate || saving}
                    >
                      {saving ? 'Scheduling...' : 'Confirm'}
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>

              <Button
                onClick={handleSend}
                disabled={!canSave || loading || saving}
                size="sm"
                className="gap-1.5 h-8"
              >
                <Send className="h-3.5 w-3.5" />
                {saving ? 'Posting...' : isEditing ? 'Update' : 'Post'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <AddLinkDialog
        open={showLinkDialog}
        onOpenChange={setShowLinkDialog}
        onInsert={handleInsertLink}
      />
    </div>
  );
}
