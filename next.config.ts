import type { NextConfig } from 'next';
import { withPayload } from '@payloadcms/next/withPayload';

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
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
