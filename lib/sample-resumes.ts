export interface SampleProfileScenario {
  id: 'linkedin-student' | 'resume-swe';
  title: string;
  subtitle: string;
  defaultTargetRole: string;
}

export const SAMPLE_PROFILE_SCENARIOS: SampleProfileScenario[] = [
  {
    id: 'linkedin-student',
    title: 'LinkedIn Profile',
    subtitle: 'CS Junior · vague headline',
    defaultTargetRole: 'Software Engineer Intern',
  },
  {
    id: 'resume-swe',
    title: 'SWE Resume',
    subtitle: 'ML & Backend · draft',
    defaultTargetRole: 'ML Engineering Intern',
  },
];

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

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
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
  return cy + lineHeight;
}

export function generateSampleProfileDataUrl(id: SampleProfileScenario['id']): string {
  if (typeof document === 'undefined') return '';

  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (id === 'linkedin-student') {
    // Background
    ctx.fillStyle = '#f3f2ef';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top LinkedIn bar
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, 52);
    ctx.fillStyle = '#0a66c2';
    roundRect(ctx, 36, 12, 28, 28, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('in', 42, 32);

    ctx.fillStyle = '#eef3f8';
    roundRect(ctx, 78, 12, 260, 28, 6);
    ctx.fill();
    ctx.fillStyle = '#666666';
    ctx.font = '13px sans-serif';
    ctx.fillText('Search LinkedIn', 94, 30);

    // Profile card
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 80, 78, 840, 290, 12);
    ctx.fill();

    // Banner
    ctx.fillStyle = '#a0b4b7';
    roundRect(ctx, 80, 78, 840, 110, 12);
    ctx.fill();
    ctx.fillRect(80, 150, 840, 38);

    // Avatar
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(154, 188, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b5998';
    ctx.beginPath();
    ctx.arc(154, 188, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 32px sans-serif';
    ctx.fillText('AR', 132, 199);

    // Name & vague headline
    ctx.fillStyle = '#191919';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Alex Rivera', 108, 282);

    ctx.fillStyle = '#555555';
    ctx.font = '16px sans-serif';
    ctx.fillText('Aspiring Software Engineer | Passionate about Tech | Actively Seeking Opportunities', 108, 308);

    ctx.fillStyle = '#666666';
    ctx.font = '14px sans-serif';
    ctx.fillText('Davis, California  ·  114 connections  ·  UC Davis', 108, 336);

    ctx.fillStyle = '#0a66c2';
    ctx.font = '600 13px sans-serif';
    ctx.fillText('Open to work: Software Engineer, Full Stack Developer, Data Analyst, Anything Entry Level', 108, 358);

    // About Card
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 80, 386, 840, 112, 12);
    ctx.fill();
    ctx.fillStyle = '#191919';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('About', 108, 420);
    ctx.fillStyle = '#444444';
    ctx.font = '14.5px sans-serif';
    wrapText(
      ctx,
      'I am a hardworking Computer Science junior who loves coding and learning new things. I work well in teams and am looking for an internship where I can grow my skills and contribute.',
      108,
      448,
      780,
      22
    );

    // Experience Card
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 80, 514, 840, 96, 12);
    ctx.fill();
    ctx.fillStyle = '#191919';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Projects & Skills', 108, 548);
    ctx.fillStyle = '#444444';
    ctx.font = '14px sans-serif';
    ctx.fillText('• Todo List App — Built a website using HTML, CSS, JavaScript.', 108, 574);
    ctx.fillText('• Skills listed: Python, Java, Microsoft Word, Teamwork', 108, 596);
  } else {
    // SWE / ML Resume Screenshot
    ctx.fillStyle = '#e8ecf2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Paper sheet
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 130, 30, 740, 580, 8);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('JORDAN KIM', 180, 84);

    ctx.fillStyle = '#475569';
    ctx.font = '13px sans-serif';
    ctx.fillText('San Jose, CA  |  jordan.kim@email.com  |  github.com/jordankim-dev', 180, 108);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(180, 124);
    ctx.lineTo(820, 124);
    ctx.stroke();

    // Education
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('EDUCATION', 180, 150);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('B.S. Computer Science — San Jose State University (Expected May 2027)', 180, 174);
    ctx.fillStyle = '#475569';
    ctx.font = '13px sans-serif';
    ctx.fillText('GPA: 3.6/4.0  ·  Coursework: Data Structures, Operating Systems, Machine Learning', 180, 194);

    // Experience
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('EXPERIENCE', 180, 234);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Software Engineering Intern — ByteGrid Labs', 180, 258);
    ctx.fillStyle = '#64748b';
    ctx.font = '12.5px sans-serif';
    ctx.fillText('Summer 2026', 740, 258);
    ctx.fillStyle = '#334155';
    ctx.font = '13px sans-serif';
    wrapText(ctx, '• Helped the backend team fix bugs in Python APIs and worked on database queries.', 186, 282, 620, 19);
    wrapText(ctx, '• Participated in daily standups and attended code reviews with senior engineers.', 186, 306, 620, 19);
    wrapText(ctx, '• Built an internal dashboard script that made reports faster to run.', 186, 330, 620, 19);

    // Projects
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('PROJECTS', 180, 376);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Image Classifier Web App (PyTorch, Flask)', 180, 400);
    ctx.fillStyle = '#334155';
    ctx.font = '13px sans-serif';
    wrapText(ctx, '• Trained a CNN model on CIFAR-10 and deployed a simple demo page.', 186, 424, 620, 19);
    wrapText(ctx, '• Handled image uploads and returned predictions to users.', 186, 448, 620, 19);

    // Technical Skills
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('SKILLS', 180, 494);
    ctx.fillStyle = '#334155';
    ctx.font = '13px sans-serif';
    ctx.fillText('Languages: Python, Java, C++, SQL, JavaScript', 180, 518);
    ctx.fillText('Frameworks: Flask, React, PyTorch, Git', 180, 538);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'italic 12px sans-serif';
    ctx.fillText('References available upon request.', 180, 578);
  }

  return canvas.toDataURL('image/png');
}
