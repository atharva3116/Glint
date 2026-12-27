"use client";

import { AgentDock } from "@/components/ui/agent-dock";

const avatarSrc =
  "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261029_050506_a830ff21-4c71-4272-bc39-b61cacb54463.png&w=200&q=85";

export default function AgentDockDemo() {
  return (
    <div className="flex min-h-[360px] w-full items-center justify-center bg-white p-8">
      <AgentDock
        agentName="Glint"
        avatarSrc={avatarSrc}
        className="w-full max-w-md"
        idleStatus="Your social radar"
        onMessageSubmit={async () => {
          await new Promise((resolve) => setTimeout(resolve, 1200));
        }}
        workingStatus="Analyzing signal..."
      />
    </div>
  );
}
