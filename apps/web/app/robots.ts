import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: [
                    '/api/',
                    '/app/',        // Authenticated app routes
                    '/dashboard/',
                    '/admin/',
                    '/auth/',       // Auth pages (signin, signup, reset)
                    '/_next/',      // Next.js internals
                ],
            },
        ],
        sitemap: 'https://appmeee.com/sitemap.xml',
    };
}
