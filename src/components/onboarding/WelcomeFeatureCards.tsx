const features = [
  {
    title: 'Report',
    description:
      'You get an extensive analysis of how your startup is shaping up. In this view, you get to see what investors are looking for and how they may make decisions to move forward or not.',
    svg: (
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M24 6C14.059 6 6 14.059 6 24" stroke="hsl(var(--primary))" strokeWidth="1.5" strokeLinecap="round" opacity="0.3" />
        <path d="M6 24C6 33.941 14.059 42 24 42C33.941 42 42 33.941 42 24C42 14.059 33.941 6 24 6" stroke="hsl(var(--primary))" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M24 24L34 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="24" cy="24" r="2.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M14 34V28" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M20 34V24" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M26 34V30" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M32 34V26" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Deck',
    description:
      'Hosting your deck on Abi gives you a seamless way to share both the deck and report with investors. This allows investors to make faster decisions. We also encourage investors to share your deal with their network.',
    svg: (
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="10" y="14" width="28" height="20" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <rect x="7" y="17" width="28" height="20" rx="2" stroke="hsl(var(--primary))" strokeWidth="1.5" opacity="0.25" />
        <rect x="13" y="11" width="28" height="20" rx="2" stroke="hsl(var(--primary))" strokeWidth="1.5" opacity="0.15" />
        <path d="M18 22H30" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M18 26H26" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
        <path d="M18 30H22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.3" />
      </svg>
    ),
  },
  {
    title: 'Messages',
    description:
      'As investors see your report, they can choose to reach out directly. Abi messaging tracks interest levels, summaries and can help track relationship dynamics.',
    svg: (
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 12H32C33.1 12 34 12.9 34 14V28C34 29.1 33.1 30 32 30H18L12 36V30H10C8.9 30 8 29.1 8 28V14C8 12.9 8.9 12 10 12Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M20 20H38C39.1 20 40 20.9 40 22V36C40 37.1 39.1 38 38 38H36V42L30 38H20C18.9 38 18 37.1 18 36V32" stroke="hsl(var(--primary))" strokeWidth="1.5" strokeLinejoin="round" opacity="0.35" />
        <circle cx="16" cy="21" r="1.5" fill="currentColor" opacity="0.4" />
        <circle cx="21" cy="21" r="1.5" fill="currentColor" opacity="0.4" />
        <circle cx="26" cy="21" r="1.5" fill="currentColor" opacity="0.4" />
      </svg>
    ),
  },
];

export function WelcomeFeatureCards() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full">
      {features.map((f) => (
        <div key={f.title} className="space-y-3 text-center flex flex-col items-center">
          <div className="text-muted-foreground">{f.svg}</div>
          <h3 className="text-sm font-semibold text-foreground">{f.title}</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">{f.description}</p>
        </div>
      ))}
    </div>
  );
}
