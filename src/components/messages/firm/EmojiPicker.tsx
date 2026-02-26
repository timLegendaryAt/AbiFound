import { useState, useRef } from "react";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";

interface EmojiItem {
  emoji: string;
  name: string;
  category: string;
}

const EMOJI_DATA: EmojiItem[] = [
  { emoji: "👍", name: "thumbs up", category: "Frequently Used" },
  { emoji: "❤️", name: "red heart", category: "Frequently Used" },
  { emoji: "😂", name: "face with tears of joy", category: "Frequently Used" },
  { emoji: "🔥", name: "fire", category: "Frequently Used" },
  { emoji: "👀", name: "eyes", category: "Frequently Used" },
  { emoji: "✅", name: "check mark", category: "Frequently Used" },
  { emoji: "🎉", name: "party popper", category: "Frequently Used" },
  { emoji: "🙌", name: "raising hands", category: "Frequently Used" },
  { emoji: "💯", name: "hundred points", category: "Frequently Used" },
  { emoji: "🚀", name: "rocket", category: "Frequently Used" },
  { emoji: "😀", name: "grinning face", category: "Smileys" },
  { emoji: "😄", name: "grinning face with smiling eyes", category: "Smileys" },
  { emoji: "😊", name: "smiling face with smiling eyes", category: "Smileys" },
  { emoji: "😍", name: "smiling face with heart eyes", category: "Smileys" },
  { emoji: "🥰", name: "smiling face with hearts", category: "Smileys" },
  { emoji: "😎", name: "smiling face with sunglasses", category: "Smileys" },
  { emoji: "🤔", name: "thinking face", category: "Smileys" },
  { emoji: "😅", name: "grinning face with sweat", category: "Smileys" },
  { emoji: "😭", name: "loudly crying face", category: "Smileys" },
  { emoji: "🥺", name: "pleading face", category: "Smileys" },
  { emoji: "😤", name: "face with steam from nose", category: "Smileys" },
  { emoji: "🙄", name: "face with rolling eyes", category: "Smileys" },
  { emoji: "😬", name: "grimacing face", category: "Smileys" },
  { emoji: "🤯", name: "exploding head", category: "Smileys" },
  { emoji: "🥳", name: "partying face", category: "Smileys" },
  { emoji: "👋", name: "waving hand", category: "Gestures" },
  { emoji: "👌", name: "ok hand", category: "Gestures" },
  { emoji: "✌️", name: "victory hand", category: "Gestures" },
  { emoji: "🤞", name: "crossed fingers", category: "Gestures" },
  { emoji: "💪", name: "flexed biceps", category: "Gestures" },
  { emoji: "🙏", name: "folded hands", category: "Gestures" },
  { emoji: "👏", name: "clapping hands", category: "Gestures" },
  { emoji: "🤝", name: "handshake", category: "Gestures" },
  { emoji: "❤️", name: "red heart", category: "Hearts" },
  { emoji: "🧡", name: "orange heart", category: "Hearts" },
  { emoji: "💛", name: "yellow heart", category: "Hearts" },
  { emoji: "💚", name: "green heart", category: "Hearts" },
  { emoji: "💙", name: "blue heart", category: "Hearts" },
  { emoji: "💜", name: "purple heart", category: "Hearts" },
  { emoji: "💔", name: "broken heart", category: "Hearts" },
  { emoji: "⭐", name: "star", category: "Symbols" },
  { emoji: "✨", name: "sparkles", category: "Symbols" },
  { emoji: "⚡", name: "high voltage", category: "Symbols" },
  { emoji: "💥", name: "collision", category: "Symbols" },
  { emoji: "💡", name: "light bulb", category: "Symbols" },
  { emoji: "🔔", name: "bell", category: "Symbols" },
  { emoji: "❌", name: "cross mark", category: "Symbols" },
  { emoji: "❓", name: "question mark", category: "Symbols" },
  { emoji: "🏆", name: "trophy", category: "Objects" },
  { emoji: "🎯", name: "bullseye", category: "Objects" },
  { emoji: "💰", name: "money bag", category: "Objects" },
  { emoji: "📈", name: "chart increasing", category: "Objects" },
  { emoji: "📊", name: "bar chart", category: "Objects" },
  { emoji: "💼", name: "briefcase", category: "Objects" },
  { emoji: "📱", name: "mobile phone", category: "Objects" },
  { emoji: "💻", name: "laptop", category: "Objects" },
];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
}

export function EmojiPicker({ onSelect }: EmojiPickerProps) {
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = search
    ? EMOJI_DATA.filter(e => e.name.includes(search.toLowerCase()) || e.emoji.includes(search))
    : EMOJI_DATA;

  const categories = Array.from(new Set(filtered.map(e => e.category)));

  return (
    <div className="w-72 flex flex-col">
      <div className="p-2 border-b">
        <Input
          ref={inputRef}
          placeholder="Search emoji..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="h-7 text-xs rounded-full"
          autoFocus
        />
      </div>
      <ScrollArea className="h-56">
        <div className="p-2">
          {categories.map(category => (
            <div key={category}>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide px-1 py-1.5">{category}</p>
              <div className="grid grid-cols-8 gap-0.5">
                {filtered.filter(e => e.category === category).map(item => (
                  <button
                    key={item.emoji + item.name}
                    onClick={() => onSelect(item.emoji)}
                    className="h-8 w-8 flex items-center justify-center rounded-md hover:bg-muted text-lg transition-colors"
                    title={item.name}
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
