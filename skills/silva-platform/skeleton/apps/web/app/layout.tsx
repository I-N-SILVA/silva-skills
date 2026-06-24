/**
 * TEMPLATE, thin Next.js root layout. The ONLY app-level wiring: a provider
 * that initializes Core (frontend services) once, and dev tooling. No
 * business logic here, ever.
 */
import type { ReactNode } from 'react';

// import { PlatformProvider } from '@yourorg/core/frontend';
// import { frontendConfig } from '../platform.frontend';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* <PlatformProvider config={frontendConfig}> */}
        {children}
        {/* </PlatformProvider> */}
      </body>
    </html>
  );
}
