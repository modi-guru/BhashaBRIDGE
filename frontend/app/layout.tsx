import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {title:'BhashaBridge | Many Languages. One Connection.',description:'Learn India’s local languages through real conversations with your AI companion.'};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>}
