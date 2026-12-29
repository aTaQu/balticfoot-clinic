import type { NextConfig } from 'next';
import { withPayload } from '@payloadcms/next/withPayload';

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  // Vilnius renamed this service (2026-12-29); links shared before that keep
  // working. Matched by host, not by clinic profile: redirects are fixed at build
  // time, when the profile isn't known, and Šiauliai still uses the old address.
  redirects: async () => {
    const vilnius = { type: 'host' as const, value: '(?:www\\.)?podotorium\\.lt' };
    return [
      {
        source: '/rezervacija',
        has: [vilnius, { type: 'query' as const, key: 'service', value: 'iaugusio-nago-gydymas' }],
        destination: '/rezervacija?service=iaugusio-nago-tvarkymas',
        statusCode: 301,
      },
      {
        source: '/paslaugos/iaugusio-nago-gydymas',
        has: [vilnius],
        destination: '/paslaugos/iaugusio-nago-tvarkymas',
        statusCode: 301,
      },
    ];
  },
  rewrites: async () => ({
    // TEMPORARY (added 2026-12-22, remove any time after 2027-01): the booking
    // widget used to POST JSON to `/api/bookings`, which is Payload's endpoint
    // again. A page opened before that deploy still posts there, so send it on.
    // Logged-out JSON requests only: the admin always has the session cookie.
    beforeFiles: [
      {
        source: '/api/bookings',
        has: [{ type: 'header', key: 'content-type', value: 'application/json.*' }],
        missing: [{ type: 'cookie', key: 'payload-token' }],
        destination: '/api/booking-requests',
      },
    ],
    afterFiles: [],
    fallback: [],
  }),
};

export default withPayload(nextConfig);
