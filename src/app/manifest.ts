import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
	return {
		name: 'Thai order',
		short_name: 'Thai order',
		description: 'One group order from Pie-Nong-Thai.',
		start_url: '/',
		display: 'standalone',
		background_color: '#f3f0e8',
		theme_color: '#f3f0e8',
		icons: [
			{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
			{ src: '/apple-icon', sizes: '180x180', type: 'image/png' }
		]
	};
}
