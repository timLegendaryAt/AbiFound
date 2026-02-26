import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { Button } from '@/components/ui/button';
import { Bold, Italic, Underline as UnderlineIcon, Strikethrough, Link as LinkIcon, List, ListOrdered, Code, ArrowUp, Loader2, SmilePlus } from 'lucide-react';
import { useCallback, useImperativeHandle, forwardRef, useRef, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { EmojiPicker } from './EmojiPicker';

interface FirmMessageEditorProps {
  onSend: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  isSending?: boolean;
}

export interface FirmMessageEditorRef {
  clearContent: () => void;
}

export const FirmMessageEditor = forwardRef<FirmMessageEditorRef, FirmMessageEditorProps>(
  ({ onSend, placeholder = 'Type a message...', disabled, isSending }, ref) => {
    const sendRef = useRef<() => void>(() => {});
    const [emojiOpen, setEmojiOpen] = useState(false);

    const editor = useEditor({
      extensions: [
        StarterKit.configure({ heading: { levels: [1, 2] }, link: false, underline: false }),
        Underline,
        Link.configure({ openOnClick: false, HTMLAttributes: { class: 'text-primary underline' } }),
        Placeholder.configure({ placeholder: placeholder || 'Type a message...' }),
      ],
      editorProps: {
        attributes: {
          class: 'focus:outline-none min-h-[52px] max-h-[280px] overflow-y-auto px-4 pt-3 text-sm',
        },
        handleKeyDown: (_view, event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            sendRef.current();
            return true;
          }
          return false;
        },
      },
      content: '',
    }, [placeholder]);

    const handleSend = useCallback(() => {
      if (!editor) return;
      const text = editor.getText().trim();
      if (!text) return;
      onSend(editor.getHTML());
      editor.commands.clearContent();
    }, [editor, onSend]);

    sendRef.current = handleSend;

    useImperativeHandle(ref, () => ({
      clearContent: () => editor?.commands.clearContent(),
    }), [editor]);

    if (!editor) return null;

    const ToolBtn = ({ onClick, isActive, children, title }: { onClick: () => void; isActive?: boolean; children: React.ReactNode; title?: string }) => (
      <Button type="button" variant="ghost" size="sm" onClick={onClick}
        className={`h-7 w-7 p-0 rounded-full border-0 text-muted-foreground hover:bg-muted ${isActive ? 'bg-muted text-foreground' : ''}`}
        title={title} tabIndex={-1}>{children}</Button>
    );

    return (
      <div className="flex flex-col rounded-[16px] border border-input bg-card shadow-sm min-h-[96px] w-full min-w-0 overflow-hidden relative">
        <EditorContent editor={editor} />
        <div className="flex items-center justify-between px-3 py-2 mt-auto">
          <div className="flex items-center gap-0.5">
            <ToolBtn onClick={() => editor.chain().focus().toggleBold().run()} isActive={editor.isActive('bold')} title="Bold"><Bold className="h-[13px] w-[13px]" /></ToolBtn>
            <ToolBtn onClick={() => editor.chain().focus().toggleItalic().run()} isActive={editor.isActive('italic')} title="Italic"><Italic className="h-[13px] w-[13px]" /></ToolBtn>
            <ToolBtn onClick={() => editor.chain().focus().toggleUnderline().run()} isActive={editor.isActive('underline')} title="Underline"><UnderlineIcon className="h-[13px] w-[13px]" /></ToolBtn>
            <ToolBtn onClick={() => editor.chain().focus().toggleStrike().run()} isActive={editor.isActive('strike')} title="Strikethrough"><Strikethrough className="h-[13px] w-[13px]" /></ToolBtn>
            <div className="w-px h-4 bg-border mx-1" />
            <ToolBtn onClick={() => { const url = window.prompt('Enter URL'); if (url) editor.chain().focus().setLink({ href: url }).run(); }} isActive={editor.isActive('link')} title="Link"><LinkIcon className="h-[13px] w-[13px]" /></ToolBtn>
            <ToolBtn onClick={() => editor.chain().focus().toggleBulletList().run()} isActive={editor.isActive('bulletList')} title="Bullet List"><List className="h-[13px] w-[13px]" /></ToolBtn>
            <ToolBtn onClick={() => editor.chain().focus().toggleOrderedList().run()} isActive={editor.isActive('orderedList')} title="Ordered List"><ListOrdered className="h-[13px] w-[13px]" /></ToolBtn>
            <ToolBtn onClick={() => editor.chain().focus().toggleCode().run()} isActive={editor.isActive('code')} title="Code"><Code className="h-[13px] w-[13px]" /></ToolBtn>
            <div className="w-px h-4 bg-border mx-1" />
            <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
              <PopoverTrigger asChild>
                <Button type="button" variant="ghost" size="sm"
                  className={`h-7 w-7 p-0 rounded-full border-0 text-muted-foreground hover:bg-muted ${emojiOpen ? 'bg-muted text-foreground' : ''}`}
                  title="Emoji" tabIndex={-1}><SmilePlus className="h-[13px] w-[13px]" /></Button>
              </PopoverTrigger>
              <PopoverContent side="top" align="start" className="w-auto p-0" sideOffset={4}>
                <EmojiPicker onSelect={(emoji) => { editor?.commands.insertContent(emoji); setEmojiOpen(false); }} />
              </PopoverContent>
            </Popover>
          </div>
          <Button size="sm" onClick={handleSend} disabled={disabled || isSending} className="h-8 w-8 p-0 rounded-full">
            {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    );
  }
);

FirmMessageEditor.displayName = 'FirmMessageEditor';
