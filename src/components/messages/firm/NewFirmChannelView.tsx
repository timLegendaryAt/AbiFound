import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft } from "lucide-react";
import { useFirmChannels, ChannelType } from "@/hooks/useFirmChannels";
import { RelationshipContactPicker, ContactSelection } from "./RelationshipContactPicker";

interface NewFirmChannelViewProps {
  channelType: 'channel' | 'dm';
  onBack: () => void;
  onChannelCreated: (channelId: string) => void;
}

export function NewFirmChannelView({ channelType, onBack, onChannelCreated }: NewFirmChannelViewProps) {
  const [name, setName] = useState("");
  const [selectedContact, setSelectedContact] = useState<ContactSelection | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const { createChannel, channels } = useFirmChannels();

  const isChannel = channelType === 'channel';
  const title = isChannel ? 'New Channel' : 'New Direct Message';
  const placeholder = 'e.g., general, announcements';

  const handleContactSelect = (contact: ContactSelection) => {
    setSelectedContact(contact);
  };

  const handleCreate = async () => {
    if (isChannel && !name.trim()) return;
    if (!isChannel && !selectedContact) return;

    // Duplicate DM prevention
    if (!isChannel && selectedContact) {
      const existing = channels.find((ch) => {
        if (ch.type !== 'dm') return false;
        if (selectedContact.source === 'team' && selectedContact.userId) {
          return ch.related_user_id === selectedContact.userId;
        }
        return ch.name === selectedContact.name;
      });
      if (existing) {
        onChannelCreated(existing.id);
        return;
      }
    }

    setIsCreating(true);
    try {
      const channelData: {
        name: string;
        type: ChannelType;
        participants: string[];
        related_user_id?: string;
      } = {
        name: isChannel ? name.trim() : selectedContact!.name,
        type: channelType as ChannelType,
        participants: [],
      };

      // For team members, add them as participant and set related_user_id
      if (!isChannel && selectedContact?.source === 'team' && selectedContact.userId) {
        channelData.participants = [selectedContact.userId];
        channelData.related_user_id = selectedContact.userId;
      }

      const newChannel = await createChannel.mutateAsync(channelData);
      onChannelCreated(newChannel.id);
    } catch (error) {
      console.error("Failed to create channel:", error);
    } finally {
      setIsCreating(false);
    }
  };

  const canCreate = isChannel ? !!name.trim() : !!selectedContact;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 p-4 border-b">
        <Button variant="ghost" size="icon" onClick={onBack} className="rounded-full">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-xl font-semibold">{title}</h1>
      </div>

      <div className="flex-1 p-6">
        <Card>
          <CardHeader>
            <CardTitle>{isChannel ? 'Create a Channel' : 'Start a Conversation'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>{isChannel ? 'Channel Name' : 'Select Contact'}</Label>
              {isChannel ? (
                <Input
                  placeholder={placeholder}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && name.trim()) handleCreate(); }}
                />
              ) : (
                <RelationshipContactPicker
                  onSelect={handleContactSelect}
                  selectedContact={selectedContact}
                />
              )}
            </div>
            <div className="flex justify-end">
              <Button onClick={handleCreate} disabled={!canCreate || isCreating} className="rounded-full">
                {isCreating ? 'Creating...' : 'Create'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
