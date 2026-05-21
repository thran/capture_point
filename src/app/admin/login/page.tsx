export default function AdminLoginPage({ searchParams }: { searchParams: { from?: string; error?: string } }) {
  return (
    <div className="page">
      <div className="panel" style={{ maxWidth: 360, margin: '4rem auto', padding: '1.5rem' }}>
        <h1 style={{ margin: '0 0 1rem' }}>Admin</h1>
        <form action="/api/admin/login" method="POST" className="grid" style={{ gap: '0.75rem' }}>
          {searchParams.from && <input type="hidden" name="from" value={searchParams.from} />}
          <input type="password" name="password" placeholder="Heslo" autoFocus style={{ width: '100%' }} />
          {searchParams.error && <p className="error" style={{ margin: 0 }}>Nesprávné heslo.</p>}
          <button type="submit">Přihlásit se</button>
        </form>
      </div>
    </div>
  );
}
