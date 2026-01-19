import { MetadataRoute } from 'next';

const baseUrl = process.env.NEXTAUTH_URL || 'https://local.appmeee.com:3000';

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
        sitemap: `${baseUrl}/sitemap.xml`,
    };
}
