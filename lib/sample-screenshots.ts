export interface SampleScenario {
  id: 'linkedin' | 'gmail' | 'discord';
  title: string;
  subtitle: string;
  platform: 'linkedin' | 'gmail' | 'discord';
}

export const SAMPLE_SCENARIOS: SampleScenario[] = [
  {
    id: 'linkedin',
    title: 'NVIDIA Recruiter DM',
    subtitle: 'LinkedIn · Priority 5 test',
    platform: 'linkedin',
  },
  {
    id: 'gmail',
    title: 'Research Lab Inquiry',
    subtitle: 'Gmail · Priority 4 test',
    platform: 'gmail',
  },
  {
    id: 'discord',
    title: 'Hackathon Team Invite',
    subtitle: 'Discord · Priority 3 test',
    platform: 'discord',
  },
];

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + ' ';
    if (ctx.measureText(testLine).width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), x, cy);
      line = words[i] + ' ';
      cy += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, cy);
  return cy;
}

export function generateSampleScreenshotDataUrl(scenario: SampleScenario['id']): string {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (scenario === 'linkedin') {
    // LinkedIn DM background
    ctx.fillStyle = '#F3F2EF';
    ctx.fillRect(0, 0, 960, 540);

    // Top bar chrome
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 960, 56);
    ctx.fillStyle = '#0A66C2';
    ctx.fillRect(42, 14, 28, 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('in', 49, 34);
    ctx.fillStyle = '#666666';
    ctx.font = '14px sans-serif';
    ctx.fillText('Messaging  ·  Unread', 86, 33);

    // Message Card
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(110, 86, 740, 410);
    ctx.strokeStyle = '#E0DFDC';
    ctx.lineWidth = 2;
    ctx.strokeRect(110, 86, 740, 410);

    // Header
    ctx.fillStyle = '#0B0B0F';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Sarah Chen', 198, 142);
    ctx.fillStyle = '#565960';
    ctx.font = '16px sans-serif';
    ctx.fillText('University Recruiter at NVIDIA  ·  Santa Clara, CA', 198, 170);

    // Avatar circle
    ctx.fillStyle = '#1B48E8';
    ctx.beginPath();
    ctx.arc(158, 148, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('SC', 145, 154);

    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(130, 198, 700, 1.5);

    ctx.fillStyle = '#6B7280';
    ctx.font = '13px sans-serif';
    ctx.fillText('TODAY  ·  9:42 AM  ·  DIRECT INMAIL', 140, 232);

    ctx.fillStyle = '#111827';
    ctx.font = '19px sans-serif';
    const nextY = wrapText(
      ctx,
      'Hi! Our Systems & AI Infrastructure team loved your distributed cache project on GitHub. We have two Summer 2027 SWE Intern interview slots open this Friday before the shortlist closes.',
      140,
      276,
      670,
      30
    );
    wrapText(
      ctx,
      'Are you free Thursday at 2:00 PM PT for a quick 20-minute recruiter screen? Please reply before Wednesday 5 PM so I can hold the slot for you.',
      140,
      nextY + 46,
      670,
      30
    );

    ctx.fillStyle = '#0A66C2';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('Direct invite expires in 36 hours', 140, 456);
  } else if (scenario === 'gmail') {
    // Gmail UI
    ctx.fillStyle = '#F6F8FC';
    ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 960, 58);
    ctx.fillStyle = '#EA4335';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Gmail', 40, 36);
    ctx.fillStyle = '#5F6368';
    ctx.font = '14px sans-serif';
    ctx.fillText('Inbox  /  Starred  /  Research Opportunity', 120, 35);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(72, 86, 816, 412);
    ctx.strokeStyle = '#DADCE0';
    ctx.lineWidth = 2;
    ctx.strokeRect(72, 86, 816, 412);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 25px sans-serif';
    ctx.fillText('Undergraduate Research Assistant — Fall Vision Lab', 112, 138);

    ctx.fillStyle = '#12319E';
    ctx.beginPath();
    ctx.arc(134, 188, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('DO', 122, 193);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('Prof. David Okafor', 170, 184);
    ctx.fillStyle = '#4B5563';
    ctx.font = '15px sans-serif';
    ctx.fillText('Associate Professor, Stanford AI Lab  <d.okafor@stanford-lab.edu>', 170, 208);

    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(112, 232, 736, 1.5);

    ctx.fillStyle = '#1F2937';
    ctx.font = '19px sans-serif';
    const nextY = wrapText(
      ctx,
      'Hello — I read your benchmark write-up on multimodal latency quantization. My lab is onboarding one paid undergraduate researcher next Monday to co-author our ICML workshop submission.',
      112,
      278,
      730,
      30
    );
    wrapText(
      ctx,
      'If you are interested, please send your CV and a brief note on your PyTorch experience by Friday morning so we can schedule a lab walk-through.',
      112,
      nextY + 48,
      730,
      30
    );

    ctx.fillStyle = '#374151';
    ctx.font = '15px sans-serif';
    ctx.fillText('Best regards, David Okafor  ·  Stanford AI Lab', 112, 456);
  } else {
    // Discord UI
    ctx.fillStyle = '#313338';
    ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = '#2B2D31';
    ctx.fillRect(0, 0, 220, 540);
    ctx.fillStyle = '#949BA4';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('DIRECT MESSAGES', 24, 44);
    ctx.fillStyle = '#F2F3F5';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('@maya.builds', 24, 86);
    ctx.fillStyle = '#949BA4';
    ctx.font = '14px sans-serif';
    ctx.fillText('# hackathon-finals', 24, 122);

    ctx.fillStyle = '#313338';
    ctx.fillRect(220, 0, 740, 58);
    ctx.fillStyle = '#1E1F22';
    ctx.fillRect(220, 58, 740, 2);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Discord DM  ·  @maya.builds', 256, 36);

    ctx.fillStyle = '#8B5CF6';
    ctx.beginPath();
    ctx.arc(286, 134, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('MP', 274, 140);

    ctx.fillStyle = '#F2F3F5';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Maya Patel', 330, 128);
    ctx.fillStyle = '#949BA4';
    ctx.font = '14px sans-serif';
    ctx.fillText('Product Engineer @ Cronda  ·  Today at 11:18 PM', 446, 128);

    ctx.fillStyle = '#DBDEE1';
    ctx.font = '19px sans-serif';
    const nextY = wrapText(
      ctx,
      'yo! saw your demo clip in #show-and-tell — super clean UI. our 3-person team just lost our backend dev for the TreeHacks AI track this weekend.',
      330,
      174,
      580,
      30
    );
    wrapText(
      ctx,
      'down to hop in and wire the FastAPI + vision pipeline? we already have design + pitch deck locked. lmk tomorrow morning if you want the invite link!',
      330,
      nextY + 46,
      580,
      30
    );

    ctx.fillStyle = '#2B2D31';
    ctx.fillRect(330, 390, 560, 58);
    ctx.strokeStyle = '#3F4147';
    ctx.lineWidth = 2;
    ctx.strokeRect(330, 390, 560, 58);
    ctx.fillStyle = '#949BA4';
    ctx.font = '15px sans-serif';
    ctx.fillText('Message @maya.builds  ·  Discord Handle: maya.builds', 352, 424);
  }

  return canvas.toDataURL('image/png');
}
