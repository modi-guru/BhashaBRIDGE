import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Shell from '../components/layout/Shell';
import Artwork from '../components/cultural/Artwork';
export default function Home(){return <Shell><section className="bb-hero bb-main"><Artwork/><small className="bb-eyebrow">LANGUAGE WITHOUT BOUNDARIES</small><h1>Many languages.<br/>One connection.</h1><p>Learn local languages through real conversations. Feel at home anywhere in India.</p><Link className="bb-cta" href="/explore">Start exploring <ArrowRight size={18}/></Link></section></Shell>}
