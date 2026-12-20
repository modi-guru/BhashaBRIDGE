import type { Entry } from './vocabulary';
export type Rating = 'forgot'|'hard'|'easy';
export type Review = { count: number; streak: number; next: number; firstDay: string };
export type Progress = Record<string, Review>;
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
export function rate(previous: Review|undefined, rating: Rating, now=Date.now()): Review {
 const streak = rating==='easy' ? (previous?.streak ?? 0)+1 : 0;
 const minutes = rating==='forgot' ? 10 : rating==='hard' ? 1440 : [1,3,7,14,30][Math.min(streak-1,4)]*1440;
 return {count:(previous?.count??0)+1,streak,next:now+minutes*60000,firstDay:previous?.firstDay??dayKey(new Date(now))};
}
export function dailyQueue(entries: Entry[], progress: Progress, now=Date.now()): Entry[] {
 const due = entries.filter(e=>progress[e.id] && progress[e.id].next<=now).sort((a,b)=>progress[a.id].next-progress[b.id].next);
 const used = entries.filter(e=>progress[e.id]?.firstDay===dayKey(new Date(now))).length;
 const fresh = entries.filter(e=>!progress[e.id]);
 for(let i=fresh.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [fresh[i],fresh[j]]=[fresh[j],fresh[i]];}
 return [...due,...fresh.slice(0,Math.max(0,10-used))];
}
