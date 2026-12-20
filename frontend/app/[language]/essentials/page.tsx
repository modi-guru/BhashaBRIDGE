import Link from 'next/link';
import { notFound } from 'next/navigation';
import Shell from '../../../components/layout/Shell';
import LanguageEssentials from '../../../components/learning/LanguageEssentials';
import { languages } from '../../../config/languages';
export default async function Page({params}:{params:Promise<{language:string}>}) {
 const {language}=await params; const locale=languages.find(l=>l.id===language); if(!locale) notFound();
 return <Shell language={locale}><div className="bb-back"><Link href={`/${locale.id}`}>← Back to {locale.name}</Link></div><LanguageEssentials key={locale.id} language={locale}/></Shell>;
}
