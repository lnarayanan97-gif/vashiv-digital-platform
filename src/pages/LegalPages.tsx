import React from 'react';
import { Link } from 'react-router-dom';
import { useSEO } from '../hooks/useSEO.ts';
import { useAppCatalog } from '../context/AppCatalogContext.tsx';

const LegalShell: React.FC<{
  title: string;
  subtitle: string;
  updated?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, updated = 'Effective December 2026', children }) => (
  <div className="mx-auto max-w-[900px] px-4 py-14 sm:px-6 lg:px-8">
    <p className="text-xs font-medium text-emerald-300">Vashiv Digital · Legal &amp; Support</p>
    <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-white">{title}</h1>
    <p className="mt-3 text-base text-[#A7B3C5]">{subtitle}</p>
    <p className="mt-2 text-xs text-[#A7B3C5]/80">{updated}</p>
    <div className="mt-10 space-y-8 border-t border-white/[0.08] pt-8 text-sm text-[#A7B3C5] leading-relaxed">
      {children}
    </div>
  </div>
);

const Section: React.FC<{ heading: string; children: React.ReactNode }> = ({ heading, children }) => (
  <section className="space-y-3">
    <h2 className="font-display text-xl font-bold text-white">{heading}</h2>
    {children}
  </section>
);

export const PrivacyPolicyPage: React.FC = () => {
  useSEO({
    title: 'Privacy Policy',
    description:
      'Official website privacy policy for Vashiv Digital detailing how enquiries and basic technical information are handled.',
    canonicalPath: '/privacy',
  });

  return (
    <LegalShell
      title="Privacy Policy"
      subtitle="How Vashiv Digital handles information submitted through vashivdigital.online."
    >
      <Section heading="1. Scope">
        <p>
          This Privacy Policy applies to the official website of Vashiv Digital
          (https://www.vashivdigital.online/), operated by independent developer Lakshmi Narayanan .N.
          For policies governing specific Android applications, please review our{' '}
          <Link to="/app-privacy" className="text-emerald-300 underline hover:text-emerald-200">
            App Privacy Policy
          </Link>
          .
        </p>
      </Section>

      <Section heading="2. Information You Provide">
        <p>
          When you submit a business enquiry through our Contact page, we collect your name, email
          address, selected project type, message content, and your privacy consent confirmation.
          We use this information solely to evaluate and respond to your enquiry.
        </p>
      </Section>

      <Section heading="3. How We Protect Data">
        <p>
          We do not sell, rent, or trade personal enquiry information to third parties. Access to
          stored enquiries is restricted to authenticated administrators using server-side
          verification. Standard server-side validation and rate limiting are applied to protect
          forms from misuse.
        </p>
      </Section>

      <Section heading="4. Cookies &amp; Local Storage">
        <p>
          This website does not deploy invasive third-party advertising trackers. When installed as
          a Progressive Web App, your browser may cache static website assets and public app
          catalog information locally to support faster loading and offline viewing.
        </p>
      </Section>

      <Section heading="5. Your Rights &amp; Data Requests">
        <p>
          You may request access to, correction of, or deletion of any enquiry you have submitted
          to Vashiv Digital by reaching out via our{' '}
          <Link to="/contact" className="text-emerald-300 underline hover:text-emerald-200">
            Contact page
          </Link>
          .
        </p>
      </Section>

      <Section heading="6. Policy Updates">
        <p>
          This policy may be updated periodically as new services or applications are introduced.
          Continued use of the website reflects acceptance of the updated terms.
        </p>
      </Section>
    </LegalShell>
  );
};

export const TermsPage: React.FC = () => {
  useSEO({
    title: 'Terms of Use',
    description:
      'Terms and conditions governing use of the Vashiv Digital website, product information, and official Android APK downloads.',
    canonicalPath: '/terms',
  });

  return (
    <LegalShell
      title="Terms of Use"
      subtitle="Clear guidelines for browsing vashivdigital.online and accessing official Vashiv Digital releases."
    >
      <Section heading="1. Acceptance of Terms">
        <p>
          By accessing https://www.vashivdigital.online/, you agree to these Terms of Use. If you
          disagree with any part of these terms, please refrain from using the site.
        </p>
      </Section>

      <Section heading="2. Product Information &amp; Release Statuses">
        <p>
          Applications showcased on Vashiv Digital may be listed as Coming Soon, In Development,
          Testing, Available on Google Play, or Official APK Available. Feature descriptions reflect
          active development scope and verified capabilities; unreleased products are subject to
          refinement prior to public launch.
        </p>
      </Section>

      <Section heading="3. Official Downloads &amp; Checksums">
        <p>
          Official Android APK packages are provided only when explicitly published in the Download
          Centre with verified publisher details. Users who choose to install APKs outside Google
          Play are responsible for verifying the published SHA-256 checksum and reviewing Android
          system prompts before installation.
        </p>
      </Section>

      <Section heading="4. Intellectual Property">
        <p>
          The Vashiv Digital name, logo, original application designs, copy, and software products
          remain the intellectual property of Vashiv Digital / Lakshmi Narayanan .N unless
          otherwise stated. Unauthorized redistribution or cloning is prohibited.
        </p>
      </Section>

      <Section heading="5. Limitation of Liability">
        <p>
          While Vashiv Digital takes care to keep website information accurate and software
          dependable, the site and its informational previews are provided on an &ldquo;as is&rdquo;
          basis to the maximum extent permitted by applicable law.
        </p>
      </Section>

      <Section heading="6. Contact">
        <p>
          Questions regarding these terms may be submitted via our{' '}
          <Link to="/contact" className="text-emerald-300 underline hover:text-emerald-200">
            Contact page
          </Link>
          .
        </p>
      </Section>
    </LegalShell>
  );
};

export const AppPrivacyPage: React.FC = () => {
  const { apps } = useAppCatalog();

  useSEO({
    title: 'Android App Privacy Policy',
    description:
      'Google Play–ready privacy policy for Android applications published by Vashiv Digital covering local-first storage, permissions, and data deletion requests.',
    canonicalPath: '/app-privacy',
  });

  return (
    <LegalShell
      title="Android App Privacy Policy"
      subtitle="Publisher privacy disclosures for Android applications developed and published by Vashiv Digital (Lakshmi Narayanan .N)."
    >
      <Section heading="1. Covered Applications">
        <p>
          This policy applies to Android applications published under the Vashiv Digital developer
          brand, including{' '}
          {apps.length > 0
            ? apps.map((a) => a.name).join(', ')
            : 'Family Ledger, Vayora, Explore Tenkasi, Skill Bridge, and Namma Ooru'}
          , as well as future applications referencing this page from their Google Play listing.
        </p>
      </Section>

      <Section heading="2. Data Collection Principles">
        <p>
          Vashiv Digital follows a data-minimization approach. We only request device permissions
          or process information necessary for the functionality of the specific application you
          choose to use.
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <span className="text-white font-medium">Offline-first apps</span> (such as Family
            Ledger and offline regional discovery guides) prioritize storing user records locally on
            your device via Android SQLite / Room storage where applicable.
          </li>
          <li>
            <span className="text-white font-medium">Connected apps</span> may interact with
            dedicated REST APIs or independent cloud backends (such as Cloudflare Workers, D1, and
            R2 where implemented for Vayora) solely to deliver requested content and features.
          </li>
          <li>We do not sell personal user data to data brokers or unauthorized third parties.</li>
        </ul>
      </Section>

      <Section heading="3. Permissions">
        <p>
          Specific Android runtime permissions (such as internet access for updates, storage access
          for PDF export in career tools, or optional location for maps) are requested in context
          and can be revoked at any time from Android Settings.
        </p>
      </Section>

      <Section heading="4. Children's Privacy">
        <p>
          Unless explicitly labelled otherwise, Vashiv Digital applications are intended for general
          audiences and do not knowingly collect personal information from children under 13 without
          verifiable parental consent.
        </p>
      </Section>

      <Section heading="5. Security &amp; Data Deletion">
        <p>
          Network transmissions for connected features use encrypted HTTPS connections. Users of
          offline-first apps may clear local app data directly inside Android Settings or by
          uninstalling the app. For any server-stored account or enquiry deletion request, please
          contact us through{' '}
          <Link to="/app-support" className="text-emerald-300 underline hover:text-emerald-200">
            App Support
          </Link>{' '}
          or the{' '}
          <Link to="/contact" className="text-emerald-300 underline hover:text-emerald-200">
            Contact page
          </Link>
          .
        </p>
      </Section>
    </LegalShell>
  );
};

export const AppSupportPage: React.FC = () => {
  const { apps, publicConfig } = useAppCatalog();

  useSEO({
    title: 'App Support & Help Centre',
    description:
      'Support, bug reporting, APK verification guidance, and user assistance for Vashiv Digital Android applications.',
    canonicalPath: '/app-support',
  });

  return (
    <LegalShell
      title="App Support"
      subtitle="Official assistance and issue reporting for Android applications published by Vashiv Digital."
    >
      <Section heading="How to Get Help">
        <p>
          If you experience an issue with any Vashiv Digital application, need help verifying an
          official APK download, or wish to request a feature or data deletion, submit a message
          through our{' '}
          <Link to="/contact" className="text-emerald-300 underline hover:text-emerald-200">
            Contact Form
          </Link>{' '}
          selecting the relevant service or partnership option.
        </p>
        {publicConfig.contactEmail && (
          <p>
            Official support email:{' '}
            <a
              href={`mailto:${publicConfig.contactEmail}`}
              className="text-emerald-300 underline hover:text-emerald-200"
            >
              {publicConfig.contactEmail}
            </a>
          </p>
        )}
      </Section>

      <Section heading="Helpful Details to Include">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Application name and installed version number.</li>
          <li>Your Android device model and Android OS version.</li>
          <li>A brief summary of what happened and steps to reproduce the issue.</li>
        </ul>
      </Section>

      <Section heading="Current Application Statuses">
        <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
          {apps.map((app) => (
            <div key={app.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <Link to={`/apps/${app.slug}`} className="font-medium text-white hover:text-emerald-300">
                {app.name}
              </Link>
              <span className="text-xs text-[#A7B3C5]">
                {app.releaseStatus} · {app.version}
              </span>
            </div>
          ))}
        </div>
      </Section>

      <Section heading="Verify Official Releases">
        <p>
          Always download Vashiv Digital Android apps from our verified Google Play Store links or
          the official{' '}
          <Link to="/downloads" className="text-emerald-300 underline hover:text-emerald-200">
            Download Centre
          </Link>
          . Compare the SHA-256 checksum on the Download Centre before installing any APK package.
        </p>
      </Section>
    </LegalShell>
  );
};
