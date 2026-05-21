import QRCode from 'qrcode';
import { notFound } from 'next/navigation';
import PrintButton from '@/components/PrintButton';
import { prisma } from '@/lib/db';

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
}

export default async function PrintPointsPage({ params }: { params: { slug: string } }) {
  const game = await prisma.game.findUnique({
    where: { slug: params.slug },
    include: { points: { orderBy: { name: 'asc' } } },
  });

  if (!game) notFound();

  const pointsWithQr = await Promise.all(
    game.points.map(async (point) => ({
      point,
      qr: await QRCode.toDataURL(`${appUrl()}/capture/${point.code}`, { width: 260, margin: 1 }),
    })),
  );

  return (
    <>
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; font-family: system-ui, sans-serif; background: white; color: #0f172a; }
        .toolbar { padding: 1rem; display: flex; gap: 1rem; align-items: center; border-bottom: 1px solid #e2e8f0; }
        .toolbar button { padding: 0.5rem 1.2rem; border: 0; border-radius: 0.5rem; background: #16a34a; color: white; font: inherit; font-weight: 700; cursor: pointer; }
        .toolbar a { color: #64748b; text-decoration: none; font-size: 0.9rem; }
        h1 { margin: 0; font-size: 1.1rem; flex: 1; }
        .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; }
        .card { border: 1px solid #e2e8f0; padding: 1rem; display: flex; flex-direction: column; align-items: center; gap: 0.4rem; page-break-inside: avoid; break-inside: avoid; }
        .card img { display: block; width: 200px; height: 200px; }
        .card .name { font-size: 1.1rem; font-weight: 700; text-align: center; }
        .card .desc { font-size: 0.85rem; color: #64748b; text-align: center; }
        @media print {
          .toolbar { display: none; }
          .grid { grid-template-columns: repeat(3, 1fr); }
        }
      `}</style>

      <div className="toolbar">
        <h1>{game.name} – Body</h1>
        <a href={`/admin/games/${game.slug}`}>← Zpět</a>
        <PrintButton />
      </div>

      <div className="grid">
        {pointsWithQr.map(({ point, qr }) => (
          <div key={point.id} className="card">
            <img src={qr} alt={`QR bod ${point.name}`} width={200} height={200} />
            <div className="name">{point.name}</div>
            {point.description && <div className="desc">{point.description}</div>}
          </div>
        ))}
      </div>
    </>
  );
}
