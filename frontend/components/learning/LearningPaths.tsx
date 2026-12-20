'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Language } from '../../config/languages';
import { vocabularyFetch, type Catalog } from '../../lib/vocabulary';
import styles from './essentials.module.css';
export default function LearningPaths({language}:{language:Language}) {
 const [count,setCount]=useState<number|null>(null);
 useEffect(()=>{const c=new AbortController(); vocabularyFetch<Catalog>(`/languages/${language.id}/vocabulary/categories`,c.signal).then(x=>setCount(x.total_entries)).catch(()=>{});return()=>c.abort();},[language.id]);
 return <section className={styles.root}><h2>Choose how you want to learn</h2><div className={styles.grid}><Link className={styles.tile} href={`/${language.id}/essentials`}><strong>Language Essentials</strong><span>Learn common words, phrases and pronunciation.</span><small>{count===null?'Explore vocabulary':`${count} words and phrases`}</small><b>Start learning →</b></Link><a className={styles.tile} href="#real-conversations"><strong>Real Conversations</strong><span>Practise speaking through AI-powered role-play.</span><small>5 real-life scenarios</small><b>Start practising →</b></a></div></section>;
}
