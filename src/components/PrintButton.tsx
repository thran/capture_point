'use client';

export default function PrintButton() {
  return (
    <button onClick={() => window.print()}>Tisknout</button>
  );
}
