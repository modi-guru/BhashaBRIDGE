import {notFound,redirect} from 'next/navigation';
import {languages} from '../../../config/languages';
export default async function Practice({params}:{params:Promise<{language:string}>}){const {language}=await params;if(!languages.some(l=>l.id===language))notFound();redirect(`/${language}`);}
