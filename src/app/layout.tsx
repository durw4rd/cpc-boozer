import type { Metadata, Viewport } from 'next';
import { Anton, Geist } from 'next/font/google';
import './globals.css';

const anton = Anton({ weight: '400', subsets: ['latin'], variable: '--font-anton' });
const geist = Geist({ subsets: ['latin'], variable: '--font-geist' });

export const metadata: Metadata = {
	title: 'Pie-Nong-Thai order',
	description: 'One group order from Pie-Nong-Thai.',
	appleWebApp: { capable: true, title: 'Pie-Nong-Thai order', statusBarStyle: 'default' },
	robots: { index: false, follow: false }
};

export const viewport: Viewport = {
	width: 'device-width',
	initialScale: 1,
	viewportFit: 'cover',
	themeColor: '#f3f0e8'
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
	return (
		<html lang="en" className={`${anton.variable} ${geist.variable} antialiased`}>
			<body>
				<div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">{children}</div>
			</body>
		</html>
	);
}
