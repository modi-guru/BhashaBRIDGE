import Link from 'next/link';
import { Languages, Menu } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { languages, type Language } from '../../config/languages';
export default function Shell({children,language}: {children:ReactNode;language?:Language}) {
 return <div className="bb-shell" style={{'--bb-accent':language?.color??'#29382D','--bb-bg':language?.bg??'#FAFAF7','--bb-border':language?.border??'#E2E3DC'} as CSSProperties}>
 <header className="bb-header"><details className="bb-menu"><summary aria-label="Switch learning language"><Menu size={22}/></summary><nav aria-label="Learning languages">{languages.map(l=><Link key={l.id} href={`/${l.id}`} aria-current={language?.id===l.id?'page':undefined}><span style={{color:l.color}}>{l.native}</span> {l.name}</Link>)}</nav></details><Link href="/" className="bb-brand"><span className="bb-logo"><Languages size={25}/></span><span><strong>BhashaBridge</strong><small>Speak. Learn. Belong.</small></span></Link><Link className="bb-home" href="/explore">Home</Link></header>
 {children}<footer>{language?`Explore the language and culture of ${language.region}.`:'Made for a multilingual India.'}</footer></div>;
}
