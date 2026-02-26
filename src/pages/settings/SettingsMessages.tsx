import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Mail, MessageSquare, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';

function normalizeSubject(subject: string | null): string {
  if (!subject) return '';
  return subject.replace(/^(Re:\s*|Fwd:\s*)+/i, '').trim().toLowerCase();
}

function groupThreadsBySubject(threads: ThreadConversation[]): ThreadConversation[] {
  const groups = new Map<string, ThreadConversation[]>();

  for (const thread of threads) {
    const key = normalizeSubject(thread.email_subject || thread.title) || thread.id;
    const existing = groups.get(key);
    if (existing) {
      existing.push(thread);
    } else {
      groups.set(key, [thread]);
    }
  }

  return Array.from(groups.values()).map(convs => {
    // Sort conversations by updated_at descending to pick newest for display
    convs.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
    const newest = convs[0];

    // Merge all messages and sort chronologically
    const allMessages = convs.flatMap(c => c.messages)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

    // Merge and deduplicate participants
    const allParticipants = Array.from(new Set(
      convs.flatMap(c => c.thread_participants || [])
    ));

    return {
      id: newest.id,
      email_subject: (newest.email_subject || '').replace(/^(Re:\s*|Fwd:\s*)+/i, '').trim() || newest.email_subject,
      title: newest.title,
      updated_at: newest.updated_at,
      external_source: newest.external_source,
      messages: allMessages,
      thread_participants: allParticipants,
    };
  }).sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
}

interface EmailMessage {
  id: string;
  content: string;
  is_external: boolean;
  external_sender_name: string | null;
  external_sender_email: string | null;
  created_at: string;
  message_type: string | null;
}

interface ThreadConversation {
  id: string;
  email_subject: string | null;
  title: string | null;
  updated_at: string;
  external_source: string | null;
  messages: EmailMessage[];
  thread_participants: string[];
}

export default function SettingsMessages() {
  const { user } = useAuth();
  const [emailThreads, setEmailThreads] = useState<ThreadConversation[]>([]);
  const [mainThreads, setMainThreads] = useState<ThreadConversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchThreads = async () => {
      try {
        const { data: participations } = await supabase
          .from('conversation_participants')
          .select('conversation_id')
          .eq('user_id', user.id);

        if (!participations || participations.length === 0) {
          setEmailThreads([]);
          setMainThreads([]);
          setLoading(false);
          return;
        }

        const convIds = participations.map(p => p.conversation_id);

        // Fetch all external conversations the user participates in
        const { data: conversations } = await supabase
          .from('conversations')
          .select('id, email_subject, title, updated_at, external_source, thread_participants')
          .eq('type', 'external')
          .in('id', convIds)
          .order('updated_at', { ascending: false });

        if (!conversations || conversations.length === 0) {
          setEmailThreads([]);
          setMainThreads([]);
          setLoading(false);
          return;
        }

        // Fetch messages for each conversation
        const threadsWithMessages = await Promise.all(
          conversations.map(async (conv) => {
            const { data: messages } = await supabase
              .from('messages')
              .select('id, content, is_external, external_sender_name, external_sender_email, created_at, message_type')
              .eq('conversation_id', conv.id)
              .order('created_at', { ascending: true });

            return {
              ...conv,
              messages: (messages || []) as EmailMessage[],
            };
          })
        );

        setEmailThreads(groupThreadsBySubject(threadsWithMessages.filter(t => t.external_source === 'email')));
        setMainThreads(threadsWithMessages.filter(t => t.external_source !== 'email'));
      } catch (err) {
        console.error('Error fetching threads:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchThreads();
  }, [user]);

  const renderThreadList = (threads: ThreadConversation[], emptyIcon: React.ReactNode, emptyText: string) => {
    if (threads.length === 0) {
      return (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            {emptyIcon}
            <p className="text-sm">{emptyText}</p>
          </CardContent>
        </Card>
      );
    }

    return (
      <Accordion type="single" collapsible className="space-y-2">
        {threads.map(thread => {
          const lastExternal = [...thread.messages].reverse().find(m => m.is_external);
          const msgCount = thread.messages.length;

          return (
            <AccordionItem key={thread.id} value={thread.id} className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex flex-col items-start gap-1 text-left flex-1 mr-4">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">
                      {thread.email_subject || thread.title || '(No subject)'}
                    </span>
                    <Badge variant="secondary" className="text-xs">
                      {msgCount} {msgCount === 1 ? 'message' : 'messages'}
                    </Badge>
                  </div>
                  {thread.thread_participants && thread.thread_participants.length > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Users className="h-3 w-3 shrink-0" />
                      <span className="truncate">{thread.thread_participants.join(', ')}</span>
                    </div>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {lastExternal?.external_sender_name || lastExternal?.external_sender_email || 'Unknown'} · {format(new Date(thread.updated_at), 'MMM d, yyyy h:mm a')}
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="max-h-96 overflow-y-auto">
                  <div className="space-y-3 py-2">
                    {thread.messages.map(msg => (
                      <div
                        key={msg.id}
                        className={`rounded-lg p-3 text-sm ${
                          msg.is_external
                            ? 'bg-muted/50 border'
                            : 'bg-primary/5 border border-primary/20'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-xs">
                            {msg.is_external
                              ? msg.external_sender_name || msg.external_sender_email || 'External'
                              : 'Abi'}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(msg.created_at), 'MMM d, h:mm a')}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap text-foreground/80">{msg.content}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Messages</h2>
          <p className="text-sm text-muted-foreground">External conversations and email threads.</p>
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Messages</h2>
        <p className="text-sm text-muted-foreground">External conversations and email threads.</p>
      </div>

      <Tabs defaultValue="main">
        <TabsList>
          <TabsTrigger value="main" className="gap-1.5">
            <MessageSquare className="h-4 w-4" />
            Main
          </TabsTrigger>
          <TabsTrigger value="emails" className="gap-1.5">
            <Mail className="h-4 w-4" />
            Emails
          </TabsTrigger>
        </TabsList>
        <TabsContent value="main">
          {renderThreadList(
            mainThreads,
            <MessageSquare className="h-10 w-10 mb-3 opacity-40" />,
            'No external conversations yet.'
          )}
        </TabsContent>
        <TabsContent value="emails">
          {renderThreadList(
            emailThreads,
            <Mail className="h-10 w-10 mb-3 opacity-40" />,
            'No email conversations yet.'
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
