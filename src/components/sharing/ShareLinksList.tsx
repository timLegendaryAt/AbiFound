import { useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { PageShareCard } from './PageShareCard';
import { useShareLinks, SharePageType } from '@/hooks/useShareLinks';

const PAGE_TYPES: SharePageType[] = ['dashboard', 'report', 'deck'];

export function ShareLinksList() {
  const {
    shareLinks,
    isLoading,
    createShareLink,
    updateShareLink,
    deleteShareLink,
    isCreating,
    isUpdating,
    isDeleting,
  } = useShareLinks();

  // Group tokens by page type, separating AbiVC tokens
  const { userTokensByPageType, abivcTokensByPageType } = useMemo(() => {
    const userTokens: Record<SharePageType, typeof shareLinks> = {
      dashboard: [],
      report: [],
      deck: [],
    };
    const abivcTokens: Record<SharePageType, typeof shareLinks> = {
      dashboard: [],
      report: [],
      deck: [],
    };

    shareLinks.forEach((link) => {
      if (link.source === 'abivc') {
        if (abivcTokens[link.page_type]) {
          abivcTokens[link.page_type].push(link);
        }
      } else {
        if (userTokens[link.page_type]) {
          userTokens[link.page_type].push(link);
        }
      }
    });

    return { 
      userTokensByPageType: userTokens, 
      abivcTokensByPageType: abivcTokens,
    };
  }, [shareLinks]);

  const handleToggleActive = (id: string, isActive: boolean) => {
    updateShareLink({ id, is_active: isActive });
  };

  const handleDelete = (id: string) => {
    deleteShareLink(id);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        {PAGE_TYPES.map((type) => (
          <Skeleton key={type} className="h-64 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {PAGE_TYPES.map((pageType) => (
        <PageShareCard
          key={pageType}
          pageType={pageType}
          userTokens={userTokensByPageType[pageType]}
          abivcToken={abivcTokensByPageType[pageType][0] || null}
          onCreateToken={createShareLink}
          onToggleActive={handleToggleActive}
          onDelete={handleDelete}
          isCreating={isCreating}
          isUpdating={isUpdating}
          isDeleting={isDeleting}
        />
      ))}
    </div>
  );
}
