import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { SettingsLayout } from '@/components/SettingsLayout';
import { adminSections } from '@/config/adminSections';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Bot, Terminal, Construction, Sparkles, ArrowRight, CheckCircle2, Save, RotateCcw, Loader2, MessageSquareText, Trash2, Lightbulb } from 'lucide-react';
import { useAutomagicSettings, DEFAULT_AUTOMAGIC_PROMPT } from '@/hooks/useAutomagicSettings';

type TabType = 'overview' | 'automagic' | 'solutions' | 'commands';

export default function AdminSystems() {
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  
  // Design Guidelines state
  const { 
    systemPrompt: savedPrompt, 
    isLoading: isLoadingSettings,
    isLoadingDefault,
    saveGuidelines, 
    isSaving,
    resetToDefault,
    isResetting,
    defaultPrompt: savedDefaultPrompt,
    saveDefaultPrompt,
    isSavingDefault,
    clearDefaultPrompt,
    isClearingDefault,
  } = useAutomagicSettings();
  const [editedPrompt, setEditedPrompt] = useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Auto-populated prompt state
  const [editedDefaultPrompt, setEditedDefaultPrompt] = useState('');
  const [hasUnsavedDefaultChanges, setHasUnsavedDefaultChanges] = useState(false);

  // Sync edited prompt with saved prompt
  useEffect(() => {
    if (savedPrompt && !hasUnsavedChanges) {
      setEditedPrompt(savedPrompt);
    }
  }, [savedPrompt, hasUnsavedChanges]);

  // Sync default prompt
  useEffect(() => {
    if (!hasUnsavedDefaultChanges) {
      setEditedDefaultPrompt(savedDefaultPrompt);
    }
  }, [savedDefaultPrompt, hasUnsavedDefaultChanges]);

  const handlePromptChange = (value: string) => {
    setEditedPrompt(value);
    setHasUnsavedChanges(value !== savedPrompt);
  };

  const handleSave = () => {
    saveGuidelines(editedPrompt);
    setHasUnsavedChanges(false);
  };

  const handleReset = () => {
    setEditedPrompt(DEFAULT_AUTOMAGIC_PROMPT);
    resetToDefault();
    setHasUnsavedChanges(false);
  };

  const handleDefaultPromptChange = (value: string) => {
    setEditedDefaultPrompt(value);
    setHasUnsavedDefaultChanges(value !== savedDefaultPrompt);
  };

  const handleSaveDefaultPrompt = () => {
    saveDefaultPrompt(editedDefaultPrompt);
    setHasUnsavedDefaultChanges(false);
  };

  const handleClearDefaultPrompt = () => {
    setEditedDefaultPrompt('');
    clearDefaultPrompt();
    setHasUnsavedDefaultChanges(false);
  };

  const tabClass = (tab: TabType) =>
    cn(
      'text-sm transition-colors cursor-pointer hover:text-foreground',
      activeTab === tab
        ? 'text-foreground font-semibold'
        : 'text-muted-foreground font-normal'
    );

  return (
    <SettingsLayout sections={adminSections}>
      <div className="space-y-6">
        <div className="flex items-baseline gap-6">
          <h1 className="text-3xl font-bold">Systems</h1>
          <nav className="flex items-center gap-2 text-sm">
            <button
              className={tabClass('overview')}
              onClick={() => setActiveTab('overview')}
            >
              Overview
            </button>
            <span className="text-muted-foreground">/</span>
            <button
              className={tabClass('automagic')}
              onClick={() => setActiveTab('automagic')}
            >
              Automagic element
            </button>
            <span className="text-muted-foreground">/</span>
            <button
              className={tabClass('solutions')}
              onClick={() => setActiveTab('solutions')}
            >
              Solutions
            </button>
            <span className="text-muted-foreground">/</span>
            <button
              className={tabClass('commands')}
              onClick={() => setActiveTab('commands')}
            >
              System Commands
            </button>
          </nav>
        </div>

        <div className="mt-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <p className="text-muted-foreground">
                AI-powered systems for data visualization and automation.
              </p>
              
              <div className="grid gap-4 md:grid-cols-3">
                <Card 
                  className="cursor-pointer transition-colors hover:border-primary/50"
                  onClick={() => setActiveTab('automagic')}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                          <Sparkles className="h-4 w-4 text-primary" />
                        </div>
                        <CardTitle className="text-lg">Automagic</CardTitle>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                        <CheckCircle2 className="h-3 w-3" />
                        Active
                      </div>
                    </div>
                    <CardDescription>
                      AI-powered JSON rendering that automatically chooses the best visualization.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                      <span>Configure</span>
                      <ArrowRight className="h-3 w-3" />
                    </div>
                  </CardContent>
                </Card>

                <Card 
                  className="cursor-pointer transition-colors hover:border-primary/50 opacity-60"
                  onClick={() => setActiveTab('solutions')}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                          <Lightbulb className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <CardTitle className="text-lg">Solutions</CardTitle>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Construction className="h-3 w-3" />
                        Coming Soon
                      </div>
                    </div>
                    <CardDescription>
                      AI-driven workflow planning and partner matching from SSOT problem/solution data.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <span>View details</span>
                      <ArrowRight className="h-3 w-3" />
                    </div>
                  </CardContent>
                </Card>

                <Card 
                  className="cursor-pointer transition-colors hover:border-primary/50 opacity-60"
                  onClick={() => setActiveTab('commands')}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                          <Terminal className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <CardTitle className="text-lg">System Commands</CardTitle>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Construction className="h-3 w-3" />
                        Coming Soon
                      </div>
                    </div>
                    <CardDescription>
                      Configure automated responses and AI-driven workflows.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <span>View details</span>
                      <ArrowRight className="h-3 w-3" />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {activeTab === 'automagic' && (
            <div className="space-y-8">
              {/* Section 1: Design Guidelines */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Bot className="h-5 w-5" />
                        Design Guidelines (System Prompt)
                      </CardTitle>
                      <CardDescription className="mt-1.5">
                        Define the rules and preferences the Automagic agent follows when analyzing and redesigning data visualizations.
                      </CardDescription>
                    </div>
                    {hasUnsavedChanges && (
                      <span className="text-xs text-amber-600 dark:text-amber-400">
                        Unsaved changes
                      </span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {isLoadingSettings ? (
                    <div className="flex items-center justify-center h-[200px]">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <>
                      <Textarea
                        value={editedPrompt}
                        onChange={(e) => handlePromptChange(e.target.value)}
                        className="min-h-[250px] font-mono text-sm"
                        placeholder="Enter your design guidelines..."
                      />
                      <div className="flex items-center gap-2">
                        <Button onClick={handleSave} disabled={isSaving || !hasUnsavedChanges}>
                          {isSaving ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="mr-2 h-4 w-4" />
                          )}
                          Save Guidelines
                        </Button>
                        <Button 
                          variant="outline" 
                          onClick={handleReset} 
                          disabled={isResetting || editedPrompt === DEFAULT_AUTOMAGIC_PROMPT}
                        >
                          {isResetting ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <RotateCcw className="mr-2 h-4 w-4" />
                          )}
                          Reset to Default
                        </Button>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Section 2: Auto-Populated Prompt */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <MessageSquareText className="h-5 w-5" />
                        Auto-Populated Prompt
                      </CardTitle>
                      <CardDescription className="mt-1.5">
                        Default text that pre-fills the redesign prompt for users. Each user's last-used prompt per section will override this.
                      </CardDescription>
                    </div>
                    {hasUnsavedDefaultChanges && (
                      <span className="text-xs text-amber-600 dark:text-amber-400">
                        Unsaved changes
                      </span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {isLoadingDefault ? (
                    <div className="flex items-center justify-center h-[120px]">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <>
                      <Textarea
                        value={editedDefaultPrompt}
                        onChange={(e) => handleDefaultPromptChange(e.target.value)}
                        className="min-h-[120px] font-mono text-sm"
                        placeholder="e.g. Redesign this as an HTML section using our brand fonts and colors..."
                      />
                      <div className="flex items-center gap-2">
                        <Button onClick={handleSaveDefaultPrompt} disabled={isSavingDefault || !hasUnsavedDefaultChanges}>
                          {isSavingDefault ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="mr-2 h-4 w-4" />
                          )}
                          Save Prompt
                        </Button>
                        <Button 
                          variant="outline" 
                          onClick={handleClearDefaultPrompt} 
                          disabled={isClearingDefault || !editedDefaultPrompt}
                        >
                          {isClearingDefault ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="mr-2 h-4 w-4" />
                          )}
                          Clear
                        </Button>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'solutions' && (
            <Card className="border-dashed">
              <CardHeader className="text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <Lightbulb className="h-6 w-6 text-muted-foreground" />
                </div>
                <CardTitle className="flex items-center justify-center gap-2">
                  <Lightbulb className="h-5 w-5" />
                  Solutions — Coming Soon
                </CardTitle>
                <CardDescription className="max-w-lg mx-auto mt-2">
                  AI-driven problem/solution matching that draws from ingested SSOT data and the partner company ecosystem.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 max-w-lg mx-auto">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-dashed p-4 space-y-1">
                    <h4 className="text-sm font-semibold">Workflow Planning</h4>
                    <p className="text-xs text-muted-foreground">
                      AI analyzes ingested problems and generates actionable plans to address them.
                    </p>
                  </div>
                  <div className="rounded-lg border border-dashed p-4 space-y-1">
                    <h4 className="text-sm font-semibold">Partner Matching</h4>
                    <p className="text-xs text-muted-foreground">
                      AI matches companies to the best vendor/partner options from the partnership ecosystem.
                    </p>
                  </div>
                </div>
                <p className="text-center text-sm text-muted-foreground">
                  This feature is currently under development.
                </p>
              </CardContent>
            </Card>
          )}

          {activeTab === 'commands' && (
            <Card className="border-dashed">
              <CardHeader className="text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <Construction className="h-6 w-6 text-muted-foreground" />
                </div>
                <CardTitle className="flex items-center justify-center gap-2">
                  <Terminal className="h-5 w-5" />
                  Coming Soon
                </CardTitle>
                <CardDescription className="max-w-md mx-auto">
                  AI System Commands will allow you to configure automated responses
                  and AI-driven workflows for your platform.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-center">
                <p className="text-sm text-muted-foreground">
                  This feature is currently under development.
                </p>
              </CardContent>
            </Card>
          )}

        </div>
      </div>
    </SettingsLayout>
  );
}
