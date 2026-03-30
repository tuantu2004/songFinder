const BASE_URL = typeof window !== "undefined"
  ? "http://localhost:3000"
  : "http://192.168.1.6:3000";

export async function searchByLyrics(text) {
  if (!text || text.trim().length < 2) return [];
  const res  = await fetch(`${BASE_URL}/identify`, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify({ text }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Identify thất bại");
  return data.results || [];
}