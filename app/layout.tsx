import type { Metadata } from 'next';
import { Architects_Daughter } from 'next/font/google';
import './globals.css';

const architectsDaughter = Architects_Daughter({
	variable: '--font-architects-daughter',
	weight: '400',
	subsets: ['latin'],
	display: 'swap',
});

export const metadata: Metadata = {
	title: 'Infipedia - AI-Powered Encyclopedia',
	description:
		'An infinite, AI-generated encyclopedia where every word is a gateway to discovery. Powered by Gemini AI.',
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en" className={`dark ${architectsDaughter.variable}`} suppressHydrationWarning>
			<body className="font-sans antialiased">{children}</body>
		</html>
	);
}
