import Link from 'next/link';

export const dynamic = 'force-dynamic';
import { redirect } from 'next/navigation';
import DateTime24Input from '@/components/DateTime24Input';
import { formatCzechDateTime, parseDateTimeLocalValue, toDateTimeLocalValue } from '@/lib/date-time';
import { prisma } from '@/lib/db';

function slugify(value: string) {
  const slug = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || `hra-${Date.now()}`;
}

async function uniqueSlug(base: string) {
  let slug = base;
  let counter = 2;

  while (await prisma.game.findUnique({ where: { slug } })) {
    slug = `${base}-${counter}`;
    counter += 1;
  }

  return slug;
}

async function createGame(formData: FormData) {
  'use server';

  const name = String(formData.get('name') || '').trim();
  const requestedSlug = String(formData.get('slug') || '').trim();
  const slug = await uniqueSlug(slugify(requestedSlug || name));
  const startsAt = parseDateTimeLocalValue(String(formData.get('startsAt')));
  const endsAt = parseDateTimeLocalValue(String(formData.get('endsAt')));
  const status = String(formData.get('status') || 'DRAFT');

  await prisma.game.create({
    data: {
      name,
      slug,
      startsAt,
      endsAt,
      status,
      testMode: formData.get('testMode') === 'on',
    },
  });

  redirect(`/admin/games/${slug}`);
}

function statusLabel(status: string) {
  switch (status) {
    case 'ACTIVE':
      return 'Aktivní';
    case 'DRAFT':
      return 'Příprava';
    case 'FINISHED':
      return 'Ukončená';
    default:
      return status;
  }
}

export default async function AdminPage() {
  const games = await prisma.game.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { teams: true, points: true, captures: true } } },
  });

  const now = new Date();
  const defaultStart = toDateTimeLocalValue(now);
  const defaultEnd = toDateTimeLocalValue(new Date(now.getTime() + 4 * 60 * 60 * 1000));

  return (
    <div className="page grid">
      <header className="panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0 }}>Administrace her</h1>
          <p className="muted">Vytváření a správa her, týmů, bodů a QR kódů.</p>
        </div>
        <form action="/api/admin/logout" method="POST">
          <button type="submit">Odhlásit se</button>
        </form>
      </header>

      <section className="panel">
        <h2>Vytvořit novou hru</h2>
        <form action={createGame} className="grid">
          <input name="name" placeholder="Název hry" required />
          <input name="slug" placeholder="URL slug, nepovinné" />
          <label className="grid">
            <span>Začátek hry</span>
            <DateTime24Input name="startsAt" defaultValue={defaultStart} required />
          </label>
          <label className="grid">
            <span>Konec hry</span>
            <DateTime24Input name="endsAt" defaultValue={defaultEnd} required />
          </label>
          <label className="grid">
            <span>Stav</span>
            <select name="status" defaultValue="DRAFT">
              <option value="DRAFT">Příprava</option>
              <option value="ACTIVE">Aktivní</option>
              <option value="FINISHED">Ukončená</option>
            </select>
          </label>
          <label className="checkbox-row">
            <input name="testMode" type="checkbox" />
            <span>Testovací režim – ignorovat GPS kontroly</span>
          </label>
          <button>Vytvořit hru</button>
        </form>
      </section>

      <section className="panel">
        <h2>Seznam her</h2>
        <div className="list">
          {games.map((game) => (
            <div className="row" key={game.id}>
              <span>
                <strong>{game.name}</strong>
                <br />
                <span className="muted">
                  /games/{game.slug} · {statusLabel(game.status)} · {formatCzechDateTime(game.startsAt)}–{formatCzechDateTime(game.endsAt)} · {game.testMode ? 'testovací režim · ' : ''}týmy: {game._count.teams} · body: {game._count.points} · zabrání: {game._count.captures}
                </span>
              </span>
              <span style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <Link className="badge" href={`/games/${game.slug}`}>Mapa</Link>
                <Link className="badge" href={`/admin/games/${game.slug}`}>Upravit</Link>
              </span>
            </div>
          ))}
          {games.length === 0 && <p className="muted">Zatím není vytvořená žádná hra.</p>}
        </div>
      </section>
    </div>
  );
}
