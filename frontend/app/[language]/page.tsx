import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Shell from "../../components/layout/Shell";
import Artwork from "../../components/cultural/Artwork";
import LearningPaths from "../../components/learning/LearningPaths";
import Conversation from "../../components/conversation/Conversation";
import { languages } from "../../config/languages";

export default async function Regional({ params }: {
  params: Promise<{ language: string }>;
}) {
  const { language } = await params;
  const locale = languages.find(item => item.id === language);
  if (!locale) notFound();

  return (
    <Shell language={locale}>
      <div className="bb-back">
        <Link href="/explore"><ArrowLeft size={16} /> All languages</Link>
        <span>{locale.region} edition</span>
      </div>
      <section className="bb-hero">
        <Artwork language={locale} />
        <div className="bb-greeting" lang={locale.id}>{locale.greeting}</div>
        <h1>Feel at home in {locale.region}.</h1>
        <p>Learn {locale.name}. Connect with people. Live with confidence.</p>
        <span className="bb-pill">हिंदी / English → {locale.native}</span>
      </section>
      <LearningPaths language={locale} />
      <section id="real-conversations"><Conversation key={locale.id} language={locale} /></section>
    </Shell>
  );
}
