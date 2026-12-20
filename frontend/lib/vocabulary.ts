export type Bilingual = { english: string; hindi: string };
export type Entry = { id: string; language: string; category: string; type: 'word'|'phrase'; native_text: string; pronunciation: Bilingual; meaning: Bilingual };
export type Category = { id: string; title: string; count: number };
export type Catalog = { total_entries: number; categories: Category[] };
export const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
export async function vocabularyFetch<T>(path: string, signal?: AbortSignal): Promise<T> {
 const response = await fetch(`${API}${path}`, {signal});
 if (!response.ok) throw new Error(`Vocabulary request failed (${response.status})`);
 return response.json() as Promise<T>;
}
