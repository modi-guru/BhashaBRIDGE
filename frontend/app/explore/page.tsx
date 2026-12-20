import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Shell from '../../components/layout/Shell';
import Artwork from '../../components/cultural/Artwork';
import { languages } from '../../config/languages';
export default function Explore(){return <Shell><section className="bb-hero"><h1>Find your next language.</h1><p>Choose a language. Discover a culture.</p></section><div className="bb-grid">{languages.map(l=><Link key={l.id} href={`/${l.id}`} className="bb-language" style={{background:l.bg,borderColor:l.border}}><Artwork language={l}/><strong style={{color:l.color}}>{l.native}</strong><h2>{l.name}</h2><div className="bb-card-bottom"><span>{l.region}</span><ArrowRight size={19} color={l.color}/></div></Link>)}</div></Shell>}
