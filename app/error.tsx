"use client";
export default function ErrorView({ reset }: { reset: () => void }) {
  return (
    <main className="loading">
      <h1>Algo falló al abrir la guía</h1>
      <button className="primary" onClick={() => reset()}>
        Volver a intentar
      </button>
    </main>
  );
}
