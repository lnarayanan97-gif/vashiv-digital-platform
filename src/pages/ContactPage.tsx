import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Mail, MessageSquare } from 'lucide-react';
import { useAppCatalog } from '../context/AppCatalogContext.tsx';
import { useSEO } from '../hooks/useSEO.ts';
import { SERVICES_LIST } from '../data/content.ts';

const PROJECT_TYPES = [
  ...SERVICES_LIST.map((s) => s.title),
  'Android App Partnership / Inquiry',
  'General Business Enquiry',
];

export const ContactPage: React.FC = () => {
  const { publicConfig } = useAppCatalog();
  const [searchParams] = useSearchParams();
  const preselected = searchParams.get('service') || '';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [projectType, setProjectType] = useState(
    PROJECT_TYPES.includes(preselected) ? preselected : 'Android App Development'
  );
  const [message, setMessage] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    if (preselected && PROJECT_TYPES.includes(preselected)) {
      setProjectType(preselected);
    }
  }, [preselected]);

  useSEO({
    title: 'Contact Vashiv Digital',
    description:
      'Start a project or send a business enquiry to Vashiv Digital for Android app development, software engineering, or website projects.',
    canonicalPath: '/contact',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 15) {
      setError('Please describe your enquiry in at least 15 characters.');
      return;
    }
    if (!privacyConsent) {
      setError('Please accept the privacy consent checkbox to submit your enquiry.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          projectType,
          message: message.trim(),
          privacyConsent,
          website: honeypot,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; enquiryId?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit enquiry. Please try again.');
      }
      setSubmittedId(data.enquiryId || 'received');
      setName('');
      setEmail('');
      setMessage('');
      setPrivacyConsent(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send enquiry right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappHref = publicConfig.whatsappNumber
    ? `https://wa.me/${publicConfig.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
        'Hello Vashiv Digital, I would like to discuss a project enquiry.'
      )}`
    : null;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-sm font-medium text-emerald-300">Business Enquiries</p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
              Contact Vashiv Digital
            </h1>
            <p className="mt-4 text-base text-[#A7B3C5] leading-relaxed">
              Share details about your Android application concept, website, software requirement, or
              product support question. Enquiries are stored securely for direct review by the Vashiv
              Digital team.
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">Official Channels</h2>

            {publicConfig.contactEmail ? (
              <a
                href={`mailto:${publicConfig.contactEmail}`}
                className="flex items-center gap-3 text-sm text-emerald-300 hover:text-emerald-200 transition-colors break-all"
              >
                <Mail className="h-4 w-4 shrink-0" />
                {publicConfig.contactEmail}
              </a>
            ) : (
              <p className="text-sm text-[#A7B3C5]">
                Direct business email is not publicly exposed here until configured by the site
                administrator. Please use the enquiry form on this page.
              </p>
            )}

            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors"
              >
                <MessageSquare className="h-4 w-4" />
                Message on WhatsApp
              </a>
            )}

            {(publicConfig.social.github ||
              publicConfig.social.linkedin ||
              publicConfig.social.x ||
              publicConfig.social.youtube) && (
              <div className="pt-4 border-t border-white/[0.06]">
                <p className="text-xs font-medium text-white mb-2">Verified Social Profiles</p>
                <div className="flex flex-wrap gap-4 text-sm text-[#A7B3C5]">
                  {publicConfig.social.github && (
                    <a href={publicConfig.social.github} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                      GitHub
                    </a>
                  )}
                  {publicConfig.social.linkedin && (
                    <a href={publicConfig.social.linkedin} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                      LinkedIn
                    </a>
                  )}
                  {publicConfig.social.x && (
                    <a href={publicConfig.social.x} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                      X
                    </a>
                  )}
                  {publicConfig.social.youtube && (
                    <a href={publicConfig.social.youtube} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                      YouTube
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          <p className="text-xs text-[#A7B3C5] leading-relaxed">
            Looking for help with a specific Android app? Visit{' '}
            <Link to="/app-support" className="text-emerald-300 underline hover:text-emerald-200">
              App Support
            </Link>
            .
          </p>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-6 sm:p-8">
            {submittedId ? (
              <div className="py-10 text-center space-y-4">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                <h2 className="font-display text-2xl font-bold text-white">Enquiry Submitted</h2>
                <p className="mx-auto max-w-md text-sm text-[#A7B3C5] leading-relaxed">
                  Thank you for contacting Vashiv Digital. Your project enquiry has been logged safely
                  for review.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedId(null)}
                  className="mt-2 rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/[0.07] cursor-pointer"
                >
                  Send another enquiry
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
                <h2 className="font-display text-2xl font-bold text-white">Send a Project Enquiry</h2>

                {/* Honeypot anti-spam field */}
                <input
                  type="text"
                  name="website"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden="true"
                />

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-medium text-white mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-lg border border-white/10 bg-[#071426] px-3.5 py-2.5 text-sm text-white placeholder:text-[#A7B3C5]/50 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-medium text-white mb-1.5">
                      Email Address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-white/10 bg-[#071426] px-3.5 py-2.5 text-sm text-white placeholder:text-[#A7B3C5]/50 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-project-type" className="block text-xs font-medium text-white mb-1.5">
                    Project / Service Type
                  </label>
                  <select
                    id="contact-project-type"
                    value={projectType}
                    onChange={(e) => setProjectType(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#071426] px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  >
                    {PROJECT_TYPES.map((type) => (
                      <option key={type} value={type} className="bg-[#071426] text-white">
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-medium text-white mb-1.5">
                    Project Details / Message
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Briefly describe your idea, target platform, and goals..."
                    className="w-full rounded-lg border border-white/10 bg-[#071426] px-3.5 py-2.5 text-sm text-white placeholder:text-[#A7B3C5]/50 focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <label className="flex items-start gap-3 text-xs text-[#A7B3C5] leading-relaxed cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privacyConsent}
                    onChange={(e) => setPrivacyConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#071426] accent-emerald-500"
                  />
                  <span>
                    I consent to Vashiv Digital storing this enquiry to respond to my request in
                    accordance with the{' '}
                    <Link to="/privacy" className="text-emerald-300 underline hover:text-emerald-200">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>

                {error && (
                  <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full sm:w-auto items-center justify-center rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-[#05121F] transition-colors hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Enquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
