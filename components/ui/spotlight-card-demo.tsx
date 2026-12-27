'use client';

import { Link2, ScanSearch, Sparkles } from 'lucide-react';
import { GlowCard } from '@/components/ui/spotlight-card';

export function Default() {
  return (
    <div className="min-h-screen w-full bg-[#09152a] p-8 flex flex-wrap items-center justify-center gap-6">
      <GlowCard glowColor="blue" className="p-5 flex flex-col justify-between text-white">
        <ScanSearch className="size-6 text-[#8fe6f4]" strokeWidth={1.7} />
        <div>
          <h3 className="text-lg font-medium m-0">Screenshot Scan</h3>
          <p className="text-xs text-white/65 mt-1 m-0">
            Ingest LinkedIn, Gmail, and Discord screenshots instantly.
          </p>
        </div>
      </GlowCard>

      <GlowCard glowColor="cyan" className="p-5 flex flex-col justify-between text-white">
        <Link2 className="size-6 text-[#2fe0d0]" strokeWidth={1.7} />
        <div>
          <h3 className="text-lg font-medium m-0">Shadow Links</h3>
          <p className="text-xs text-white/65 mt-1 m-0">
            Resolve probable work emails and cross-platform handles.
          </p>
        </div>
      </GlowCard>

      <GlowCard glowColor="purple" className="p-5 flex flex-col justify-between text-white">
        <Sparkles className="size-6 text-[#a5b4fc]" strokeWidth={1.7} />
        <div>
          <h3 className="text-lg font-medium m-0">High-EQ Replies</h3>
          <p className="text-xs text-white/65 mt-1 m-0">
            Draft platform-native responses tailored to urgency.
          </p>
        </div>
      </GlowCard>
    </div>
  );
}

export default Default;
