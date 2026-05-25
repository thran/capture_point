import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import DateTime24Input from '@/components/DateTime24Input';
import dynamic from 'next/dynamic';
import GpxImportForm from '@/components/GpxImportForm';
const PointCreateForm = dynamic(() => import('@/components/PointCreateForm'), { ssr: false });
const PointEditForm = dynamic(() => import('@/components/PointEditForm'), { ssr: false });
import ToastForm from '@/components/ToastForm';
import { formatCzechDateTime, parseDateTimeLocalValue, toDateTimeLocalValue } from '@/lib/date-time';
import { prisma } from '@/lib/db';
import { randomToken } from '@/lib/session';

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
}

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

async function uniqueSlug(base: string, gameId: string) {
  let slug = base;
  let counter = 2;

  while (true) {
    const existing = await prisma.game.findUnique({ where: { slug } });
    if (!existing || existing.id === gameId) return slug;
    slug = `${base}-${counter}`;
    counter += 1;
  }
}

async function updateGame(formData: FormData) {
  'use server';

  const gameId = String(formData.get('gameId'));
  const originalSlug = String(formData.get('originalSlug'));
  const name = String(formData.get('name') || '').trim();
  const slug = await uniqueSlug(slugify(String(formData.get('slug') || name)), gameId);

  await prisma.game.update({
    where: { id: gameId },
    data: {
      name,
      slug,
      startsAt: parseDateTimeLocalValue(String(formData.get('startsAt'))),
      endsAt: parseDateTimeLocalValue(String(formData.get('endsAt'))),
      status: String(formData.get('status') || 'DRAFT'),
      testMode: formData.get('testMode') === 'on',
      showCaptureLinks: formData.get('showCaptureLinks') === 'on',
      hideScore: formData.get('hideScore') === 'on',
      fightTypes: String(formData.get('fightTypes') ?? '').trim(),
    },
  });

  revalidatePath('/admin');
  revalidatePath(`/admin/games/${originalSlug}`);
  revalidatePath(`/games/${originalSlug}`);

  if (slug !== originalSlug) redirect(`/admin/games/${slug}`);
  revalidatePath(`/admin/games/${slug}`);
}

async function updateMessage(formData: FormData) {
  'use server';
  const gameId = String(formData.get('gameId'));
  const slug = String(formData.get('slug'));
  await prisma.game.update({
    where: { id: gameId },
    data: { message: String(formData.get('message') ?? '').trim() },
  });
  revalidatePath(`/admin/games/${slug}`);
  revalidatePath(`/games/${slug}`);
}

async function createTeam(formData: FormData) {
  'use server';
  const gameId = String(formData.get('gameId'));
  const slug = String(formData.get('slug'));
  await prisma.team.create({
    data: {
      gameId,
      name: String(formData.get('name')),
      color: String(formData.get('color') || '#22c55e'),
      joinToken: randomToken(12),
    },
  });
  revalidatePath('/admin');
  revalidatePath(`/admin/games/${slug}`);
  revalidatePath(`/games/${slug}`);
}

async function updateTeam(formData: FormData) {
  'use server';
  const teamId = String(formData.get('teamId'));
  const slug = String(formData.get('slug'));
  await prisma.team.update({
    where: { id: teamId },
    data: {
      name: String(formData.get('name')),
      color: String(formData.get('color') || '#22c55e'),
    },
  });
  revalidatePath('/admin');
  revalidatePath(`/admin/games/${slug}`);
  revalidatePath(`/games/${slug}`);
}

async function createPoint(formData: FormData) {
  'use server';
  const gameId = String(formData.get('gameId'));
  const slug = String(formData.get('slug'));
  const description = String(formData.get('description') || '').trim() || null;
  await prisma.capturePoint.create({
    data: {
      gameId,
      name: String(formData.get('name')),
      description,
      code: randomToken(12),
      latitude: Number(formData.get('latitude')),
      longitude: Number(formData.get('longitude')),
      radiusMeters: Number(formData.get('radiusMeters') || 25),
      value: Number(formData.get('value') || 1),
    },
  });
  revalidatePath('/admin');
  revalidatePath(`/admin/games/${slug}`);
  revalidatePath(`/games/${slug}`);
}

async function importPoints(formData: FormData) {
  'use server';
  const gameId = String(formData.get('gameId'));
  const slug = String(formData.get('slug'));
  const radiusMeters = Number(formData.get('radiusMeters') || 25);
  const value = Number(formData.get('value') || 1);
  const points = JSON.parse(String(formData.get('points'))) as {
    name: string;
    description: string | null;
    latitude: number;
    longitude: number;
  }[];

  await prisma.capturePoint.createMany({
    data: points.map((p) => ({
      gameId,
      name: p.name,
      description: p.description ?? null,
      code: randomToken(12),
      latitude: p.latitude,
      longitude: p.longitude,
      radiusMeters,
      value,
    })),
  });

  revalidatePath('/admin');
  revalidatePath(`/admin/games/${slug}`);
  revalidatePath(`/games/${slug}`);
}

async function copyPointsFromGame(formData: FormData) {
  'use server';
  const gameId = String(formData.get('gameId'));
  const slug = String(formData.get('slug'));
  const sourceGameId = String(formData.get('sourceGameId'));
  if (!sourceGameId || sourceGameId === gameId) return;

  const sourcePoints = await prisma.capturePoint.findMany({ where: { gameId: sourceGameId } });
  const existingCodes = new Set(
    (await prisma.capturePoint.findMany({ where: { gameId }, select: { code: true } })).map((p) => p.code),
  );
  const newPoints = sourcePoints.filter((p) => !existingCodes.has(p.code));

  if (newPoints.length > 0) {
    await prisma.capturePoint.createMany({
      data: newPoints.map((p) => ({
        gameId,
        name: p.name,
        description: p.description,
        code: p.code,
        latitude: p.latitude,
        longitude: p.longitude,
        radiusMeters: p.radiusMeters,
        value: p.value,
      })),
    });
  }

  revalidatePath(`/admin/games/${slug}`);
  revalidatePath(`/games/${slug}`);
}

async function updatePoint(formData: FormData) {
  'use server';
  const pointId = String(formData.get('pointId'));
  const slug = String(formData.get('slug'));
  const description = String(formData.get('description') || '').trim() || null;
  await prisma.capturePoint.update({
    where: { id: pointId },
    data: {
      name: String(formData.get('name')),
      description,
      latitude: Number(formData.get('latitude')),
      longitude: Number(formData.get('longitude')),
      radiusMeters: Number(formData.get('radiusMeters') || 25),
      value: Number(formData.get('value') || 1),
    },
  });
  revalidatePath('/admin');
  revalidatePath(`/admin/games/${slug}`);
  revalidatePath(`/games/${slug}`);
}

async function createTriplet(formData: FormData) {
  'use server';
  const gameId = String(formData.get('gameId'));
  const slug = String(formData.get('slug'));
  await prisma.pointTriplet.create({
    data: {
      gameId,
      name: String(formData.get('name')),
      bonusPerMinute: Number(formData.get('bonusPerMinute') || 5),
    },
  });
  revalidatePath(`/admin/games/${slug}`);
}

async function updateTriplet(formData: FormData) {
  'use server';
  const tripletId = String(formData.get('tripletId'));
  const slug = String(formData.get('slug'));
  const pointIds = [
    String(formData.get('point1')),
    String(formData.get('point2')),
    String(formData.get('point3')),
  ].filter(Boolean);

  await prisma.pointTriplet.update({
    where: { id: tripletId },
    data: {
      name: String(formData.get('name')),
      bonusPerMinute: Number(formData.get('bonusPerMinute') || 5),
      points: { set: pointIds.map((id) => ({ id })) },
    },
  });
  revalidatePath(`/admin/games/${slug}`);
  revalidatePath(`/games/${slug}`);
}

async function createMoment(formData: FormData) {
  'use server';
  const gameId = String(formData.get('gameId'));
  const slug = String(formData.get('slug'));
  await prisma.scoringMoment.create({
    data: {
      gameId,
      name: String(formData.get('name')),
      scheduledAt: parseDateTimeLocalValue(String(formData.get('scheduledAt'))),
      multiplier: Number(formData.get('multiplier') || 1),
    },
  });
  revalidatePath(`/admin/games/${slug}`);
}


export default async function AdminGamePage({ params }: { params: { slug: string } }) {
  const game = await prisma.game.findUnique({
    where: { slug: params.slug },
    include: {
      teams: { orderBy: { createdAt: 'asc' } },
      points: { orderBy: { name: 'asc' } },
      triplets: { include: { points: { orderBy: { name: 'asc' } } }, orderBy: { createdAt: 'asc' } },
      moments: { include: { awards: { include: { team: true } } }, orderBy: { scheduledAt: 'asc' } },
    },
  });

  if (!game) notFound();

  const teamUrls = game.teams.map((team) => ({
    team,
    url: `${appUrl()}/games/${game.slug}/join/${team.joinToken}`,
  }));

  const otherGames = await prisma.game.findMany({
    where: { id: { not: game.id } },
    orderBy: { createdAt: 'desc' },
    select: { id: true, name: true },
  });

  const pointUrls = game.points.map((point) => ({
    point,
    url: `${appUrl()}/capture/${point.code}`,
  }));

  return (
    <div className="page grid">

      {/* Game details */}
      <header className="panel">
        <p className="muted"><Link href="/admin">← Zpět na seznam her</Link></p>
        <h1>Administrace: {game.name}</h1>
        <p className="muted">
          Veřejná mapa: <a href={`/games/${game.slug}`}>/games/{game.slug}</a> · Stav: {statusLabel(game.status)} · Čas: {formatCzechDateTime(game.startsAt)}–{formatCzechDateTime(game.endsAt)}
          {game.testMode ? ' · Testovací režim' : ''}
          {game.showCaptureLinks ? ' · Odkazy v mapě' : ''}
          {game.hideScore ? ' · Skryté skóre' : ''}
        </p>
        <p className="muted">
          Tisknout: <a href={`/admin/games/${game.slug}/print/points`} target="_blank">QR body</a> · <a href={`/admin/games/${game.slug}/print/teams`} target="_blank">QR týmy</a>
        </p>
      </header>

      <section className="panel">
        <h2>Zpráva hráčům</h2>
        <ToastForm action={updateMessage} message="Zpráva uložena" className="grid">
          <input type="hidden" name="gameId" value={game.id} />
          <input type="hidden" name="slug" value={game.slug} />
          <textarea
            name="message"
            placeholder="Prázdná zpráva = nic se nezobrazí. Vyplňte text a uložte pro zobrazení banneru na mapové stránce."
            defaultValue={game.message}
            rows={3}
          />
          <button>Uložit zprávu</button>
        </ToastForm>
      </section>

      <section className="panel">
        <h2>Upravit hru</h2>
        <ToastForm action={updateGame} message="Hra uložena" className="grid">
          <input type="hidden" name="gameId" value={game.id} />
          <input type="hidden" name="originalSlug" value={game.slug} />
          <input name="name" placeholder="Název hry" defaultValue={game.name} required />
          <input name="slug" placeholder="URL slug" defaultValue={game.slug} required />
          <label className="grid">
            <span>Začátek hry</span>
            <DateTime24Input name="startsAt" defaultValue={toDateTimeLocalValue(game.startsAt)} required />
          </label>
          <label className="grid">
            <span>Konec hry</span>
            <DateTime24Input name="endsAt" defaultValue={toDateTimeLocalValue(game.endsAt)} required />
          </label>
          <label className="grid">
            <span>Stav</span>
            <select name="status" defaultValue={game.status}>
              <option value="DRAFT">Příprava</option>
              <option value="ACTIVE">Aktivní</option>
              <option value="FINISHED">Ukončená</option>
            </select>
          </label>
          <label className="checkbox-row">
            <input name="testMode" type="checkbox" defaultChecked={game.testMode} />
            <span>Testovací režim – ignorovat GPS kontroly</span>
          </label>
          <label className="checkbox-row">
            <input name="showCaptureLinks" type="checkbox" defaultChecked={game.showCaptureLinks} />
            <span>Zobrazit odkaz na zabírání v mapě</span>
          </label>
          <label className="checkbox-row">
            <input name="hideScore" type="checkbox" defaultChecked={game.hideScore} />
            <span>Skrýt tabulku skóre na mapové stránce</span>
          </label>
          <label className="grid">
            <span>Druhy boje (oddělené čárkou)</span>
            <input name="fightTypes" placeholder="např. Nůžky, Kámen, Papír" defaultValue={game.fightTypes} />
          </label>
          <button>Uložit hru</button>
        </ToastForm>
      </section>

      {/* Points */}
      <section className="panel">
        <h2>Body</h2>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          {pointUrls.map(({ point, url }) => (
            <div key={point.id} className="panel grid">
              <h3>{point.name}</h3>
              <PointEditForm
                action={updatePoint}
                pointId={point.id}
                slug={game.slug}
                name={point.name}
                description={point.description}
                latitude={point.latitude}
                longitude={point.longitude}
                radiusMeters={point.radiusMeters}
                value={point.value}
              />
              <p className="muted" style={{ overflowWrap: 'anywhere', fontSize: '0.8rem' }}>{url}</p>
            </div>
          ))}
          {pointUrls.length === 0 && <p className="muted">Zatím není vytvořený žádný bod.</p>}
        </div>
      </section>

      {/* Triplets */}
      <section className="panel">
        <h2>Trojice bodů</h2>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          {game.triplets.map((triplet) => (
            <div key={triplet.id} className="panel grid">
              <h3>{triplet.name}</h3>
              <ToastForm action={updateTriplet} message="Trojice uložena" className="grid">
                <input type="hidden" name="tripletId" value={triplet.id} />
                <input type="hidden" name="slug" value={game.slug} />
                <input name="name" placeholder="Název trojice" defaultValue={triplet.name} required />
                <label className="grid">
                  <span>Bonus bodů / minuta</span>
                  <input name="bonusPerMinute" type="number" min={0} step={1} defaultValue={triplet.bonusPerMinute} required />
                </label>
                {[1, 2, 3].map((n) => (
                  <label key={n} className="grid">
                    <span>Bod {n}</span>
                    <select name={`point${n}`} defaultValue={triplet.points[n - 1]?.id ?? ''}>
                      <option value="">— nevybráno —</option>
                      {game.points.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                ))}
                <button>Uložit trojici</button>
              </ToastForm>
            </div>
          ))}
          <div className="panel grid">
            <h3>Nová trojice</h3>
            <ToastForm action={createTriplet} message="Trojice vytvořena" className="grid">
              <input type="hidden" name="gameId" value={game.id} />
              <input type="hidden" name="slug" value={game.slug} />
              <input name="name" placeholder="Název trojice" required />
              <label className="grid">
                <span>Bonus bodů / minuta</span>
                <input name="bonusPerMinute" type="number" min={0} step={1} defaultValue={5} required />
              </label>
              <button>Vytvořit trojici</button>
            </ToastForm>
          </div>
        </div>
      </section>

      {/* Moments */}
      <section className="panel">
        <h2>Okamžiky hodnocení</h2>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          {game.moments.map((moment) => (
            <div key={moment.id} className="panel grid">
              <h3>{moment.name}</h3>
              <p className="muted">{formatCzechDateTime(moment.scheduledAt)} · ×{moment.multiplier}</p>
              {moment.triggeredAt ? (
                <>
                  <p className="muted" style={{ fontSize: '0.85rem' }}>Spuštěno: {formatCzechDateTime(moment.triggeredAt)}</p>
                  <div className="list" style={{ fontSize: '0.85rem' }}>
                    {moment.awards.map((award) => (
                      <div className="row" key={award.id}>
                        <strong style={{ color: award.team.color }}>{award.team.name}</strong>
                        <span>+{Math.round(award.points * 10) / 10} bodů</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="muted" style={{ fontSize: '0.85rem' }}>
                  Automaticky spustí se v {formatCzechDateTime(moment.scheduledAt)}
                </p>
              )}
            </div>
          ))}
          <div className="panel grid">
            <h3>Nový okamžik</h3>
            <ToastForm action={createMoment} message="Okamžik vytvořen" className="grid">
              <input type="hidden" name="gameId" value={game.id} />
              <input type="hidden" name="slug" value={game.slug} />
              <input name="name" placeholder="Název okamžiku" required />
              <label className="grid">
                <span>Čas hodnocení</span>
                <DateTime24Input name="scheduledAt" defaultValue="" required />
              </label>
              <label className="grid">
                <span>Multiplikátor</span>
                <input name="multiplier" type="number" min={0} step={0.1} defaultValue={1} required />
              </label>
              <button>Vytvořit okamžik</button>
            </ToastForm>
          </div>
        </div>
      </section>

      {/* Teams */}
      <section className="panel">
        <h2>Týmy</h2>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          {teamUrls.map(({ team, url }) => (
            <div key={team.id} className="panel grid">
              <h3 style={{ color: team.color }}>{team.name}</h3>
              <ToastForm action={updateTeam} message="Tým uložen" className="grid">
                <input type="hidden" name="teamId" value={team.id} />
                <input type="hidden" name="slug" value={game.slug} />
                <input name="name" placeholder="Název týmu" defaultValue={team.name} required />
                <input name="color" type="color" defaultValue={team.color} />
                <button>Uložit tým</button>
              </ToastForm>
              <p className="muted" style={{ overflowWrap: 'anywhere', fontSize: '0.8rem' }}>{url}</p>
            </div>
          ))}
          {teamUrls.length === 0 && <p className="muted">Zatím není vytvořený žádný tým.</p>}
        </div>
        <div className="panel grid" style={{ marginTop: '1rem' }}>
          <h3>Nový tým</h3>
          <ToastForm action={createTeam} message="Tým vytvořen" className="grid">
            <input type="hidden" name="gameId" value={game.id} />
            <input type="hidden" name="slug" value={game.slug} />
            <input name="name" placeholder="Název týmu" required />
            <input name="color" type="color" defaultValue="#22c55e" />
            <button>Vytvořit tým</button>
          </ToastForm>
        </div>
      </section>

      {/* New point */}
      <section className="panel">
        <h2>Přidat body</h2>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          <div className="panel grid">
            <h3>Nový bod</h3>
            <PointCreateForm
              action={createPoint}
              gameId={game.id}
              slug={game.slug}
              existingPoints={game.points.map((point) => ({
                id: point.id,
                name: point.name,
                latitude: point.latitude,
                longitude: point.longitude,
              }))}
              defaultRadius={25}
              defaultValue={1}
            />
          </div>

          <div className="panel grid">
            <h3>Import z GPX</h3>
            <GpxImportForm action={importPoints} gameId={game.id} slug={game.slug} />
          </div>

          {otherGames.length > 0 && (
            <div className="panel grid">
              <h3>Kopie z jiné hry</h3>
              <ToastForm action={copyPointsFromGame} message="Body zkopírovány" className="grid">
                <input type="hidden" name="gameId" value={game.id} />
                <input type="hidden" name="slug" value={game.slug} />
                <label className="grid">
                  <span>Zdrojová hra</span>
                  <select name="sourceGameId">
                    {otherGames.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </label>
                <button>Zkopírovat body</button>
              </ToastForm>
              <p className="muted" style={{ fontSize: '0.85rem' }}>Zkopíruje body ze zvolené hry se stejnými kódy – QR kódy budou fungovat pro obě hry.</p>
            </div>
          )}
        </div>
      </section>

    </div>
  );
}
