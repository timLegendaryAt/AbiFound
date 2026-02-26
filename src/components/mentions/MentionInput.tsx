import { useState, useRef, useEffect, useCallback, forwardRef, useMemo } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverAnchor,
} from '@/components/ui/popover';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { User, Users } from 'lucide-react';
import { useMentionSuggestions, MentionSuggestion, fetchMentionDataByTags } from './useMentionSuggestions';
import { cn } from '@/lib/utils';

interface MentionInputProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  className?: string;
  rows?: number;
}

/**
 * Serialize contentEditable DOM to plain text with //tag syntax
 */
function serializeToText(container: HTMLElement): string {
  let text = '';
  
  const walkNodes = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent || '';
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tag = el.dataset.mentionTag;
      
      if (tag) {
        // Add space after tag to ensure proper word boundary for regex extraction
        text += `//${tag} `;
      } else if (el.tagName === 'BR') {
        text += '\n';
      } else if (el.tagName === 'DIV' && text.length > 0 && !text.endsWith('\n')) {
        // DIVs in contentEditable often represent line breaks
        text += '\n';
        el.childNodes.forEach(walkNodes);
      } else {
        el.childNodes.forEach(walkNodes);
      }
    }
  };
  
  container.childNodes.forEach(walkNodes);
  return text;
}

/**
 * Create a chip element for a mention
 */
function createChipElement(tag: string, mentionData: Map<string, MentionSuggestion>): HTMLSpanElement {
  const data = mentionData.get(tag.toLowerCase());
  
  const chip = document.createElement('span');
  chip.contentEditable = 'false';
  chip.dataset.mentionTag = tag;
  chip.className = 'inline-flex items-center gap-1 bg-primary/10 text-primary border border-primary/30 rounded px-1 py-0.5 align-baseline mx-0.5 select-none';
  
  // Avatar or fallback
  if (data?.avatarUrl) {
    const img = document.createElement('img');
    img.src = data.avatarUrl;
    img.alt = '';
    img.className = 'h-4 w-4 rounded-full object-cover flex-shrink-0';
    chip.appendChild(img);
  } else {
    const fallback = document.createElement('span');
    fallback.className = 'h-4 w-4 rounded-full bg-muted flex items-center justify-center flex-shrink-0';
    fallback.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    chip.appendChild(fallback);
  }
  
  // Name
  const nameSpan = document.createElement('span');
  nameSpan.className = 'text-xs font-medium';
  nameSpan.textContent = data?.name || tag;
  chip.appendChild(nameSpan);
  
  return chip;
}

/**
 * Parse text with //tag patterns into DOM nodes
 */
function parseTextToNodes(text: string, mentionData: Map<string, MentionSuggestion>): Node[] {
  const nodes: Node[] = [];
  // Match //tag only when followed by whitespace, punctuation, or end of string
  const pattern = /(\/\/[a-z0-9_-]+)(?=[\s\.,!?;:\)\]\}]|$)/gi;
  let lastIndex = 0;
  
  const matches = [...text.matchAll(pattern)];
  
  for (const match of matches) {
    const matchIndex = match.index!;
    
    // Add text before match
    if (matchIndex > lastIndex) {
      const textBefore = text.slice(lastIndex, matchIndex);
      // Handle newlines
      const lines = textBefore.split('\n');
      lines.forEach((line, i) => {
        if (line) {
          nodes.push(document.createTextNode(line));
        }
        if (i < lines.length - 1) {
          nodes.push(document.createElement('br'));
        }
      });
    }
    
    // Add chip
    const tag = match[0].slice(2);
    nodes.push(createChipElement(tag, mentionData));
    
    lastIndex = matchIndex + match[0].length;
  }
  
  // Add remaining text
  if (lastIndex < text.length) {
    const remaining = text.slice(lastIndex);
    const lines = remaining.split('\n');
    lines.forEach((line, i) => {
      if (line) {
        nodes.push(document.createTextNode(line));
      }
      if (i < lines.length - 1) {
        nodes.push(document.createElement('br'));
      }
    });
  }
  
  return nodes;
}

/**
 * Get all mention tags from text
 */
function getMentionTags(text: string): string[] {
  // Match //tag only when followed by whitespace, punctuation, or end of string
  const matches = [...text.matchAll(/\/\/([a-z0-9_-]+)(?=[\s\.,!?;:\)\]\}]|$)/gi)];
  return matches.map(m => m[1].toLowerCase());
}

/**
 * Set cursor position after a node
 */
function setCursorAfter(node: Node) {
  const selection = window.getSelection();
  if (!selection) return;
  
  const range = document.createRange();
  range.setStartAfter(node);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

/**
 * Get text content before cursor in the current text node
 */
function getTextBeforeCursor(container: HTMLElement): { text: string; node: Text | null; offset: number } {
  const selection = window.getSelection();
  if (!selection || !selection.rangeCount) {
    return { text: '', node: null, offset: 0 };
  }
  
  const range = selection.getRangeAt(0);
  const node = range.startContainer;
  const offset = range.startOffset;
  
  if (node.nodeType === Node.TEXT_NODE) {
    return {
      text: (node.textContent || '').slice(0, offset),
      node: node as Text,
      offset,
    };
  }
  
  return { text: '', node: null, offset: 0 };
}

export const MentionInput = forwardRef<HTMLDivElement, MentionInputProps>(
  ({ value, onChange, onBlur, className, placeholder, rows = 3 }, ref) => {
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [mentionQuery, setMentionQuery] = useState('');
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [mentionData, setMentionData] = useState<Map<string, MentionSuggestion>>(new Map());
    const [isComposing, setIsComposing] = useState(false);
    
    const editorRef = useRef<HTMLDivElement | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const popoverContentRef = useRef<HTMLDivElement>(null);
    const lastValueRef = useRef<string>(value);
    const mentionStartRef = useRef<{ node: Text; offset: number } | null>(null);

    const { teamSuggestions, contactSuggestions, suggestions } = useMentionSuggestions(mentionQuery);

    // Combine refs
    const setRefs = useCallback(
      (node: HTMLDivElement | null) => {
        editorRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref]
    );

    // Fetch mention data for unknown tags
    useEffect(() => {
      if (!value) return;
      
      const tags = getMentionTags(value);
      const unknownTags = tags.filter(t => !mentionData.has(t));
      
      if (unknownTags.length > 0) {
        fetchMentionDataByTags(unknownTags).then(data => {
          if (data.length > 0) {
            setMentionData(prev => {
              const next = new Map(prev);
              data.forEach(d => next.set(d.tag.toLowerCase(), d));
              return next;
            });
          }
        });
      }
    }, [value]);

    // Sync external value to DOM (only when value changes externally)
    useEffect(() => {
      const editor = editorRef.current;
      if (!editor) return;
      
      // Skip if this change came from our own input
      if (lastValueRef.current === value) return;
      lastValueRef.current = value;
      
      // Clear and rebuild DOM
      editor.innerHTML = '';
      
      if (!value) {
        return;
      }
      
      const nodes = parseTextToNodes(value, mentionData);
      nodes.forEach(node => editor.appendChild(node));
    }, [value, mentionData]);

    // Handle input changes
    const handleInput = useCallback(() => {
      const editor = editorRef.current;
      if (!editor || isComposing) return;
      
      const serialized = serializeToText(editor);
      lastValueRef.current = serialized;
      onChange(serialized);
      
      // Check for // trigger
      const { text, node, offset } = getTextBeforeCursor(editor);
      const mentionMatch = text.match(/\/\/([a-z0-9_-]*)$/i);
      
      if (mentionMatch && node) {
        mentionStartRef.current = { node, offset: offset - mentionMatch[0].length };
        setMentionQuery(mentionMatch[1]);
        setShowSuggestions(true);
        setSelectedIndex(0);
      } else {
        setShowSuggestions(false);
        setMentionQuery('');
        mentionStartRef.current = null;
      }
    }, [onChange, isComposing]);

    // Handle keyboard navigation and atomic deletion
    const handleKeyDown = useCallback(
      (e: React.KeyboardEvent<HTMLDivElement>) => {
        const editor = editorRef.current;
        if (!editor) return;

        // Handle suggestion navigation
        if (showSuggestions && suggestions.length > 0) {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex((prev) => (prev + 1) % suggestions.length);
            return;
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
            return;
          } else if (e.key === 'Enter') {
            e.preventDefault();
            selectSuggestion(suggestions[selectedIndex]);
            return;
          } else if (e.key === 'Escape') {
            setShowSuggestions(false);
            return;
          }
        }

        // Handle Backspace - atomic chip deletion
        if (e.key === 'Backspace') {
          const selection = window.getSelection();
          if (!selection || !selection.isCollapsed) return;
          
          const range = selection.getRangeAt(0);
          const node = range.startContainer;
          const offset = range.startOffset;
          
          // If at start of a text node, check previous sibling
          if (offset === 0) {
            let prevNode: Node | null = null;
            
            if (node.nodeType === Node.TEXT_NODE) {
              prevNode = node.previousSibling;
            } else if (node.nodeType === Node.ELEMENT_NODE && node.childNodes.length > 0) {
              // Cursor might be at position 0 in the editor div
              prevNode = null;
            }
            
            if (prevNode && prevNode.nodeType === Node.ELEMENT_NODE) {
              const prevEl = prevNode as HTMLElement;
              if (prevEl.dataset.mentionTag) {
                e.preventDefault();
                prevEl.remove();
                handleInput();
                return;
              }
            }
          }
        }

        // Handle Delete key - atomic chip deletion
        if (e.key === 'Delete') {
          const selection = window.getSelection();
          if (!selection || !selection.isCollapsed) return;
          
          const range = selection.getRangeAt(0);
          const node = range.startContainer;
          const offset = range.startOffset;
          
          // If at end of a text node, check next sibling
          if (node.nodeType === Node.TEXT_NODE && offset === (node.textContent?.length || 0)) {
            const nextNode = node.nextSibling;
            if (nextNode && nextNode.nodeType === Node.ELEMENT_NODE) {
              const nextEl = nextNode as HTMLElement;
              if (nextEl.dataset.mentionTag) {
                e.preventDefault();
                nextEl.remove();
                handleInput();
                return;
              }
            }
          }
        }

        // Allow Enter for newlines
        if (e.key === 'Enter' && !showSuggestions) {
          e.preventDefault();
          document.execCommand('insertLineBreak');
          handleInput();
        }
      },
      [showSuggestions, suggestions, selectedIndex, handleInput]
    );

    // Select a suggestion and insert chip
    const selectSuggestion = useCallback(
      (suggestion: MentionSuggestion) => {
        const editor = editorRef.current;
        const mentionStart = mentionStartRef.current;
        
        if (!editor || !mentionStart) return;
        
        // Store the suggestion data
        setMentionData(prev => {
          const next = new Map(prev);
          next.set(suggestion.tag.toLowerCase(), suggestion);
          return next;
        });
        
        const { node, offset } = mentionStart;
        
        // Find current cursor position to know how much to delete
        const selection = window.getSelection();
        if (!selection || !selection.rangeCount) return;
        
        const currentRange = selection.getRangeAt(0);
        const currentOffset = currentRange.startOffset;
        
        // Delete the //query text
        const textContent = node.textContent || '';
        const beforeMention = textContent.slice(0, offset);
        const afterCursor = textContent.slice(currentOffset);
        
        // Create new text node with text before mention
        const beforeNode = document.createTextNode(beforeMention);
        
        // Create chip
        const chip = createChipElement(suggestion.tag, new Map([[suggestion.tag.toLowerCase(), suggestion]]));
        
        // Create text node after (with a zero-width space to ensure cursor can be placed)
        const afterNode = document.createTextNode(afterCursor || '\u200B');
        
        // Replace the original text node
        const parent = node.parentNode;
        if (parent) {
          parent.insertBefore(beforeNode, node);
          parent.insertBefore(chip, node);
          parent.insertBefore(afterNode, node);
          parent.removeChild(node);
          
          // Set cursor after the chip
          const range = document.createRange();
          range.setStart(afterNode, 0);
          range.collapse(true);
          selection.removeAllRanges();
          selection.addRange(range);
        }
        
        setShowSuggestions(false);
        setMentionQuery('');
        mentionStartRef.current = null;
        
        // Trigger onChange
        const serialized = serializeToText(editor);
        lastValueRef.current = serialized;
        onChange(serialized);
        
        // Keep focus
        editor.focus();
      },
      [onChange, mentionData]
    );

    // Handle paste - convert to plain text and parse mentions
    const handlePaste = useCallback(
      (e: React.ClipboardEvent<HTMLDivElement>) => {
        e.preventDefault();
        
        const text = e.clipboardData.getData('text/plain');
        
        // Insert as plain text at cursor
        const selection = window.getSelection();
        if (!selection || !selection.rangeCount) return;
        
        const range = selection.getRangeAt(0);
        range.deleteContents();
        
        const textNode = document.createTextNode(text);
        range.insertNode(textNode);
        
        // Move cursor to end of inserted text
        range.setStartAfter(textNode);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
        
        handleInput();
      },
      [handleInput]
    );

    // Close suggestions when clicking outside
    useEffect(() => {
      const handleClickOutside = (e: MouseEvent) => {
        const target = e.target as Node;
        const isInsideContainer = containerRef.current?.contains(target);
        const isInsidePopover = popoverContentRef.current?.contains(target);
        
        if (!isInsideContainer && !isInsidePopover) {
          setShowSuggestions(false);
        }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Handle blur - always propagate unless focus moved to popover
    // Force sync onChange before onBlur to prevent race condition with stale state
    const handleBlur = useCallback((e: React.FocusEvent) => {
      const relatedTarget = e.relatedTarget as HTMLElement | null;
      const isPopoverClick = popoverContentRef.current?.contains(relatedTarget);
      
      if (!isPopoverClick) {
        setShowSuggestions(false);
        
        // Ensure we serialize and call onChange before onBlur
        // This guarantees the parent has the latest value before save attempt
        const editor = editorRef.current;
        if (editor) {
          const serialized = serializeToText(editor);
          if (serialized !== lastValueRef.current) {
            lastValueRef.current = serialized;
            onChange(serialized);
          }
        }
        
        onBlur?.();
      }
    }, [onChange, onBlur]);

    // Calculate min height based on rows
    const minHeight = useMemo(() => {
      const lineHeight = 24; // approximate line height in pixels
      return rows * lineHeight;
    }, [rows]);

    return (
      <div ref={containerRef} className="relative">
        <Popover open={showSuggestions && suggestions.length > 0}>
          <PopoverAnchor asChild>
            <div
              ref={setRefs}
              contentEditable
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              onBlur={handleBlur}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={() => {
                setIsComposing(false);
                handleInput();
              }}
              data-placeholder={placeholder}
              style={{ minHeight }}
              className={cn(
                'min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm leading-normal font-sans ring-offset-background',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                'disabled:cursor-not-allowed disabled:opacity-50',
                'overflow-auto whitespace-pre-wrap break-words',
                'empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground empty:before:pointer-events-none',
                className
              )}
              suppressContentEditableWarning
            />
          </PopoverAnchor>
          <PopoverContent
            ref={popoverContentRef}
            className="w-64 p-0"
            align="start"
            side="bottom"
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            <Command>
              <CommandList>
                <CommandEmpty>No matches found</CommandEmpty>
                {teamSuggestions.length > 0 && (
                  <CommandGroup heading="Team Members">
                    {teamSuggestions.map((suggestion) => {
                      const globalIndex = suggestions.indexOf(suggestion);
                      return (
                        <CommandItem
                          key={suggestion.id}
                          value={`team-${suggestion.tag}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            selectSuggestion(suggestion);
                          }}
                          className={cn(
                            'flex items-center gap-2 cursor-pointer',
                            globalIndex === selectedIndex && 'bg-accent'
                          )}
                        >
                          <Avatar className="h-6 w-6">
                            <AvatarImage src={suggestion.avatarUrl || undefined} />
                            <AvatarFallback>
                              <Users className="h-3 w-3" />
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{suggestion.name}</p>
                          </div>
                          <span className="text-xs text-muted-foreground">//{suggestion.tag}</span>
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                )}
                {contactSuggestions.length > 0 && (
                  <CommandGroup heading="Contacts">
                    {contactSuggestions.map((suggestion) => {
                      const globalIndex = suggestions.indexOf(suggestion);
                      return (
                        <CommandItem
                          key={suggestion.id}
                          value={`contact-${suggestion.tag}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            selectSuggestion(suggestion);
                          }}
                          className={cn(
                            'flex items-center gap-2 cursor-pointer',
                            globalIndex === selectedIndex && 'bg-accent'
                          )}
                        >
                          <Avatar className="h-6 w-6">
                            <AvatarImage src={suggestion.avatarUrl || undefined} />
                            <AvatarFallback>
                              <User className="h-3 w-3" />
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{suggestion.name}</p>
                            {suggestion.subtitle && (
                              <p className="text-xs text-muted-foreground truncate">
                                {suggestion.subtitle}
                              </p>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground">//{suggestion.tag}</span>
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
    );
  }
);

MentionInput.displayName = 'MentionInput';
