import { ProfileCard } from '@/components/ui/profile-card';

const apps = [
  { name: 'LinkedIn', role: 'Recruiter DMs · Tone Preset Ready' },
  { name: 'Gmail', role: 'Research & referrals · Tone Preset Ready' },
  { name: 'Discord', role: 'Hackathon pings · Off' },
];

export default function ProfileCardFullAndCompactDemo() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[var(--color-canvas)] p-6">
      <div className="flex w-full max-w-sm flex-col gap-3">
        <ProfileCard
          name="Alex Rivera"
          role="alex@university.edu · Google"
          bio="Glint is actively scoring urgency, resolving shadow links, and tuning replies across your selected platforms."
          stats={[
            { label: 'Platforms', value: '2/3' },
            { label: 'Scans', value: 14 },
            { label: 'Urgent', value: 4 },
          ]}
          secondaryAction={
            <button
              type="button"
              className="inline-flex h-9 items-center justify-center rounded-full border border-[var(--color-line)] bg-[var(--color-surface)] px-4 text-[13px] font-semibold text-[var(--color-ink)]"
            >
              Manage platforms
            </button>
          }
          primaryAction={
            <button
              type="button"
              className="inline-flex h-9 items-center justify-center rounded-full bg-[var(--color-accent)] px-4 text-[13px] font-semibold text-[var(--color-accent-ink)]"
            >
              Log out
            </button>
          }
        />
        {apps.map((app) => (
          <ProfileCard
            key={app.name}
            name={app.name}
            role={app.role}
            variant="compact"
          />
        ))}
      </div>
    </div>
  );
}
