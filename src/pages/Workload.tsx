import { useState, useMemo } from 'react';
import { AppLayout } from '@/components/AppLayout';
import { useWorkloadAreas } from '@/hooks/useWorkloadAreas';
import { useAllAreaProjects } from '@/hooks/useAllAreaProjects';
import { useWorkloadProjects, WorkloadProject } from '@/hooks/useWorkloadProjects';
import { useAllProjectTasks } from '@/hooks/useWorkloadTasks';
import { useUnreadMentions } from '@/hooks/useUnreadMentions';
import { useUnreadAssignments } from '@/hooks/useUnreadAssignments';
import { useApprovalRequests } from '@/hooks/useApprovalRequests';
import { AreaList } from '@/components/workload/AreaList';
import { ProjectCard } from '@/components/workload/ProjectCard';
import { WorkloadOverview } from '@/components/workload/WorkloadOverview';
import { MyTasksView } from '@/components/workload/MyTasksView';
import { SearchResults } from '@/components/workload/SearchResults';
import { ApprovalsView } from '@/components/workload/ApprovalsView';
import { AddAreaDialog } from '@/components/workload/AddAreaDialog';
import { AddProjectDialog } from '@/components/workload/AddProjectDialog';
import { toast } from 'sonner';
import { Building2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

export default function Workload() {
  const { company, user } = useAuth();
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [showMyTasks, setShowMyTasks] = useState(false);
  const [showApprovals, setShowApprovals] = useState(false);
  const [showAddArea, setShowAddArea] = useState(false);
  const [showAddProject, setShowAddProject] = useState(false);
  const [addProjectAreaId, setAddProjectAreaId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const { areas, isLoading: areasLoading, createArea, updateArea, deleteArea } = useWorkloadAreas();
  const areaIds = areas.map((a) => a.id);
  const { projectsByArea } = useAllAreaProjects(areaIds);
  
  // Get all projects flat for task fetching
  const allProjects = Object.values(projectsByArea).flat();
  const projectIds = allProjects.map((p) => p.id);
  const { data: tasksByProject = {} } = useAllProjectTasks(projectIds);
  
  // Get unread mentions and assignments for indicators
 const { unreadTaskIds, hasUnreadMentions, markAllAsRead: markAllMentionsAsRead } = useUnreadMentions();
 const { hasUnreadAssignments, markAllAsRead: markAllAssignmentsAsRead } = useUnreadAssignments();
  const { pendingApprovals, deferredApprovals, resolvedApprovals, pendingCount: approvalsCount, isLoading: approvalsLoading, updateStatus } = useApprovalRequests();

  // Derived state for overview and search
  const showOverview = selectedProjectIds.length === 0 && !showMyTasks && !showApprovals;
  const isSearching = searchQuery.trim().length > 0;
  const selectedProjects = allProjects.filter((p) => selectedProjectIds.includes(p.id));
  const selectedAreaForProject = addProjectAreaId ? areas.find((a) => a.id === addProjectAreaId) : null;

  // Count incomplete tasks assigned to current user
  const myTasksCount = useMemo(() => {
    return Object.values(tasksByProject)
      .flat()
      .filter(task => task.assigned_to === user?.id && !task.completed)
      .length;
  }, [tasksByProject, user?.id]);

  // Use the hook for project mutations (we need any area_id for the hook, but mutations work globally)
  const { createProject, updateProject, deleteProject } = useWorkloadProjects(addProjectAreaId);

  // Navigate to a single project (exclusive selection)
  const handleSelectProject = (projectId: string) => {
    setShowMyTasks(false);
    setShowApprovals(false);
    setSelectedProjectIds(prev => {
      // If already selected, deselect (go to overview)
      if (prev.length === 1 && prev[0] === projectId) {
        return [];
      }
      // Otherwise, select only this project
      return [projectId];
    });
  };

  // Clear all to show overview
  const handleSelectOverview = () => {
    setSelectedProjectIds([]);
    setShowMyTasks(false);
    setShowApprovals(false);
   
   // Mark all mentions and assignments as read when viewing Overview
   markAllMentionsAsRead.mutate(undefined);
   markAllAssignmentsAsRead.mutate(undefined);
  };

  // Show My Tasks view
  const handleSelectMyTasks = () => {
    setSelectedProjectIds([]);
    setShowMyTasks(true);
    setShowApprovals(false);
  };

  const handleSelectApprovals = () => {
    setSelectedProjectIds([]);
    setShowMyTasks(false);
    setShowApprovals(true);
  };

  const handleAddArea = async (area: { name: string; color: string; isPrivate: boolean }) => {
    try {
      await createArea.mutateAsync({ name: area.name, color: area.color, is_private: area.isPrivate });
      toast.success('Area created');
    } catch (error) {
      toast.error('Failed to create area');
    }
  };

  const handleDeleteArea = async (areaId: string) => {
    try {
      await deleteArea.mutateAsync(areaId);
      // Clear selected projects that were in the deleted area
      const projectsInArea = projectsByArea[areaId] || [];
      const projectIdsInArea = projectsInArea.map((p) => p.id);
      if (projectIdsInArea.some((id) => selectedProjectIds.includes(id))) {
        setSelectedProjectIds((prev) => prev.filter((id) => !projectIdsInArea.includes(id)));
      }
      toast.success('Area deleted');
    } catch (error) {
      toast.error('Failed to delete area');
    }
  };

  const handleOpenAddProject = (areaId: string) => {
    setAddProjectAreaId(areaId);
    setShowAddProject(true);
  };

  const handleAddProject = async (project: { name: string }) => {
    if (!addProjectAreaId) return;
    try {
      await createProject.mutateAsync({
        area_id: addProjectAreaId,
        name: project.name,
      });
      toast.success('Project created');
    } catch (error) {
      toast.error('Failed to create project');
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await deleteProject.mutateAsync(projectId);
      // Remove from selected projects
      if (selectedProjectIds.includes(projectId)) {
        setSelectedProjectIds((prev) => prev.filter((id) => id !== projectId));
      }
      toast.success('Project deleted');
    } catch (error) {
      toast.error('Failed to delete project');
    }
  };

  const handleUpdateProject = async (projectId: string, updates: Partial<WorkloadProject>) => {
    try {
      await updateProject.mutateAsync({ id: projectId, ...updates });
    } catch (error) {
      toast.error('Failed to update project');
    }
  };

  const handleUpdateIcon = async (areaId: string, icon: string) => {
    try {
      await updateArea.mutateAsync({ id: areaId, icon });
    } catch (error) {
      toast.error('Failed to update area icon');
    }
  };

  const handleUpdateColor = async (areaId: string, color: string) => {
    try {
      await updateArea.mutateAsync({ id: areaId, color });
    } catch (error) {
      toast.error('Failed to update area color');
    }
  };

  if (!company) {
    return (
      <AppLayout>
        <div className="h-[calc(100vh-128px)] flex bg-background rounded-3xl border overflow-hidden">
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-muted-foreground">
            <Building2 className="h-16 w-16" />
            <div className="text-center">
              <h1 className="text-2xl font-semibold text-foreground mb-2">No Company</h1>
              <p className="text-sm">You need to be part of a company to use Workload</p>
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  if (areasLoading) {
    return (
      <AppLayout>
        <div className="h-[calc(100vh-128px)] flex bg-background rounded-3xl border overflow-hidden">
          <div className="flex-1 flex items-center justify-center">
            <div className="animate-pulse text-muted-foreground">Loading...</div>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="h-[calc(100vh-128px)] flex bg-background rounded-3xl border overflow-hidden">
        <AreaList
          areas={areas}
          projectsByArea={projectsByArea}
          tasksByProject={tasksByProject}
          selectedProjectIds={selectedProjectIds}
          showOverview={showOverview && !isSearching}
          showMyTasks={showMyTasks && !isSearching}
          showApprovals={showApprovals && !isSearching}
          myTasksCount={myTasksCount}
          approvalsCount={approvalsCount}
          unreadTaskIds={unreadTaskIds}
          hasUnreadMentions={hasUnreadMentions}
          hasUnreadAssignments={hasUnreadAssignments}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectProject={handleSelectProject}
          onSelectOverview={handleSelectOverview}
          onSelectMyTasks={handleSelectMyTasks}
          onSelectApprovals={handleSelectApprovals}
          onAddArea={() => setShowAddArea(true)}
          onAddProject={handleOpenAddProject}
          onDeleteArea={handleDeleteArea}
          onUpdateIcon={handleUpdateIcon}
          onUpdateColor={handleUpdateColor}
        />

        {isSearching ? (
          <SearchResults
            query={searchQuery}
            allProjects={allProjects}
            tasksByProject={tasksByProject}
            onSelectTask={(projectId) => {
              setSearchQuery('');
              handleSelectProject(projectId);
            }}
          />
        ) : showApprovals ? (
          <ApprovalsView
            pendingApprovals={pendingApprovals}
            deferredApprovals={deferredApprovals}
            resolvedApprovals={resolvedApprovals}
            isLoading={approvalsLoading}
            updateStatus={updateStatus}
          />
        ) : showMyTasks ? (
          <MyTasksView
            tasksByProject={tasksByProject}
            allProjects={allProjects}
            currentUserId={user?.id || ''}
            onSelectProject={handleSelectProject}
          />
        ) : showOverview ? (
          <WorkloadOverview
            areas={areas}
            projectsByArea={projectsByArea}
            tasksByProject={tasksByProject}
            unreadTaskIds={unreadTaskIds}
            currentUserId={user?.id}
            onSelectProject={handleSelectProject}
          />
        ) : (
          <div className="flex-1 flex flex-wrap overflow-auto">
            {selectedProjects.map((project) => (
              <div
                key={project.id}
                className="border-r border-b flex-shrink-0 h-full overflow-hidden w-full"
              >
                <ProjectCard
                  project={project}
                  allProjects={allProjects}
                  onDeleteProject={handleDeleteProject}
                  onUpdateProject={handleUpdateProject}
                  onClose={() => handleSelectProject(project.id)}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      <AddAreaDialog
        open={showAddArea}
        onOpenChange={setShowAddArea}
        onAdd={handleAddArea}
      />

      <AddProjectDialog
        open={showAddProject}
        onOpenChange={setShowAddProject}
        onAdd={handleAddProject}
        areaName={selectedAreaForProject?.name || ''}
      />
    </AppLayout>
  );
}
