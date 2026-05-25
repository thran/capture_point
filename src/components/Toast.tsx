export default function Toast({ message }: { message: string }) {
  return (
    <div style={{
      position: 'fixed',
      bottom: '1.5rem',
      left: '50%',
      transform: 'translateX(-50%)',
      background: '#1e293b',
      color: '#fff',
      padding: '0.4rem 1rem',
      borderRadius: '0.4rem',
      fontSize: '0.875rem',
      zIndex: 9999,
      pointerEvents: 'none',
      whiteSpace: 'nowrap',
    }}>
      {message}
    </div>
  );
}
