'use client';

import { SignInPage } from '@/components/ui/sign-in';

const HERO_IMAGE =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261029_050506_a830ff21-4c71-4272-bc39-b61cacb54463.png&w=1400&q=85';

export default function SignInPageDemo() {
  return <SignInPage heroImageSrc={HERO_IMAGE} testimonials={[]} />;
}
