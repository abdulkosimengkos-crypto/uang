import { CREATOR_SOCIALS } from '../components/CreatorSignature';
import { PROFESSIONAL_MOTTO } from '../utils/notificationSound';

interface CertificateCanvasOptions {
  kind: 'pride' | 'birthday';
  username: string;
  photoDataUrl?: string | null;
  age?: number;
  birthDateFormatted?: string;
  memberLabel?: string;
  joinedAtFormatted?: string;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(' ');
  let line = '';
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function downloadCertificatePng(
  options: CertificateCanvasOptions
): Promise<void> {
  const width = 1200;
  const height = 820;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isBirthday = options.kind === 'birthday';
  const accentPrimary = isBirthday ? '#ea580c' : '#7c3aed';
  const accentSecondary = isBirthday ? '#7c3aed' : '#2563eb';

  // Background paper
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Subtle top banner gradient
  const grad = ctx.createLinearGradient(0, 0, width, 160);
  grad.addColorStop(0, isBirthday ? '#fff7ed' : '#f5f3ff');
  grad.addColorStop(1, isBirthday ? '#f5f3ff' : '#eff6ff');
  ctx.fillStyle = grad;
  ctx.fillRect(28, 28, width - 56, 170);

  // Outer & inner decorative borders
  ctx.strokeStyle = accentPrimary;
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Header label
  ctx.fillStyle = accentPrimary;
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    isBirthday
      ? 'KARTU UCAPAN SELAMAT ULANG TAHUN · MANAJEMEN KEHIDUPAN'
      : 'SERTIFIKAT APRESIASI DIRI · MANAJEMEN KEHIDUPAN',
    76,
    92
  );

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 40px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    isBirthday
      ? `Selamat Ulang Tahun${options.age ? ` ke-${options.age}` : ''}, ${options.username}!`
      : `Selamat, ${options.username}!`,
    76,
    148
  );

  // Circular user photo on top-right
  const avatarX = width - 154;
  const avatarY = 122;
  const avatarR = 54;
  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#ede9fe';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = accentPrimary;
  ctx.stroke();

  if (options.photoDataUrl) {
    const img = await loadImage(options.photoDataUrl);
    if (img) {
      ctx.clip();
      ctx.drawImage(
        img,
        avatarX - avatarR,
        avatarY - avatarR,
        avatarR * 2,
        avatarR * 2
      );
    }
  } else {
    ctx.fillStyle = accentPrimary;
    ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(options.username.slice(0, 2).toUpperCase(), avatarX, avatarY);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();

  // Main message box
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(76, 224, width - 152, 268);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(76, 224, width - 152, 268);

  ctx.fillStyle = accentSecondary;
  ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
  let nextY = 278;
  if (isBirthday) {
    nextY = wrapCanvasText(
      ctx,
      `Barakallahu fi umrik & Selamat Ulang Tahun${options.age ? ` yang ke-${options.age}` : ''}, ${options.username}!`,
      106,
      nextY,
      width - 212,
      38
    );
    ctx.fillStyle = '#334155';
    ctx.font = '21px "DM Sans", sans-serif';
    nextY = wrapCanvasText(
      ctx,
      'Semoga panjang umur, senantiasa diberi kesehatan, keberkahan rezeki, kelancaran dalam kuliah dan karier, serta ketenangan hati di setiap langkah menuju masa depan terbaik.',
      106,
      nextY + 14,
      width - 212,
      32
    );
    if (options.birthDateFormatted) {
      ctx.fillStyle = accentPrimary;
      ctx.font = 'bold 17px "JetBrains Mono", monospace';
      ctx.fillText(`Tanggal Lahir: ${options.birthDateFormatted}`, 106, 444);
    }
  } else {
    nextY = wrapCanvasText(
      ctx,
      `"Selamat Anda ${options.username}! Saya bangga dengan manajemen saya."`,
      106,
      nextY,
      width - 212,
      40
    );
    ctx.fillStyle = '#334155';
    ctx.font = '21px "DM Sans", sans-serif';
    wrapCanvasText(
      ctx,
      'Terus jaga kedisiplinan keuangan, jadwal ibadah, konsistensi kuliah, serta rencana induk hidup Anda setiap hari dengan penuh syukur dan tanggung jawab.',
      106,
      nextY + 20,
      width - 212,
      32
    );
  }

  // Member Tier, Join Date & Professional Principle Strip inside bottom of message box
  const memberText = options.memberLabel || 'Member';
  const joinedText = options.joinedAtFormatted || '-';
  ctx.fillStyle = '#4c1d95';
  ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `Jenis Member: ${memberText}   ·   Bergabung Sejak: ${joinedText}`,
    106,
    476
  );

  // Bottom signature & creator socials
  const dateLabel = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 17px "DM Sans", sans-serif';
  ctx.fillText(`Dicetak pada: ${dateLabel}`, 76, 548);
  ctx.fillText('Ikuti Media Sosial Pembuat Website (Gratis untuk semua):', 76, 582);

  ctx.fillStyle = '#1e293b';
  ctx.font = '16px "DM Sans", sans-serif';
  ctx.fillText(`• Instagram : ${CREATOR_SOCIALS.instagramHandle}`, 76, 616);
  ctx.fillText(`• TikTok    : ${CREATOR_SOCIALS.tiktokHandle}`, 76, 646);
  ctx.fillText(
    `• YouTube   : Abdul Kosim (${CREATOR_SOCIALS.youtubeUrl})`,
    76,
    676
  );

  ctx.fillStyle = accentPrimary;
  ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Prinsip Profesional: "${PROFESSIONAL_MOTTO}"`, 76, 718);

  // Signature graphic on bottom right
  const sigX = width - 360;
  const sigY = 548;
  ctx.fillStyle = '#64748b';
  ctx.font = '16px "DM Sans", sans-serif';
  ctx.fillText('Pembuat Website & Tanda Tangan,', sigX, sigY);

  ctx.save();
  ctx.translate(sigX, sigY + 18);
  ctx.strokeStyle = accentPrimary;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(10, 52);
  ctx.bezierCurveTo(22, 12, 38, 8, 42, 46);
  ctx.moveTo(18, 36);
  ctx.bezierCurveTo(32, 32, 52, 28, 64, 34);
  ctx.bezierCurveTo(72, 14, 68, 48, 80, 44);
  ctx.bezierCurveTo(92, 40, 102, 18, 108, 14);
  ctx.bezierCurveTo(108, 28, 104, 46, 118, 44);
  ctx.bezierCurveTo(132, 42, 148, 16, 156, 10);
  ctx.bezierCurveTo(154, 28, 150, 46, 162, 42);
  ctx.bezierCurveTo(174, 38, 188, 22, 200, 18);
  ctx.bezierCurveTo(186, 30, 174, 36, 170, 38);
  ctx.bezierCurveTo(186, 38, 204, 44, 226, 34);
  ctx.stroke();

  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(12, 62);
  ctx.bezierCurveTo(78, 56, 166, 56, 232, 60);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Abdul Kosim', sigX, 660);
  ctx.fillStyle = '#64748b';
  ctx.font = '14px "DM Sans", sans-serif';
  ctx.fillText('Founder · Manajemen Kehidupan', sigX, 684);

  // Trigger download
  const link = document.createElement('a');
  const safeName = options.username.replace(/[^a-zA-Z0-9_-]/g, '_');
  link.download = isBirthday
    ? `Ucapan_Ultah_${safeName}_Abdul_Kosim.png`
    : `Sertifikat_Manajemen_${safeName}_Abdul_Kosim.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
