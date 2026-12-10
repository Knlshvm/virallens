export default async function Home() {
  const response = await fetch("http://localhost:4000/health", {
    cache: "no-store",
  });

  const data = await response.json();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center">
      <h1 className="text-4xl font-bold">ViralLens</h1>

      <p className="mt-4 text-lg">Chat with your documents. Get answers with evidence.</p>

      <div className="mt-8 rounded-lg border p-4">
        <p>Backend status: {data.status}</p>
        <p>{data.message}</p>
      </div>
    </main>
  );
}
