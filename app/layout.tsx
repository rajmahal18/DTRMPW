import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'DTR Generator',description:'Personal Civil Service Form 48 workspace'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
