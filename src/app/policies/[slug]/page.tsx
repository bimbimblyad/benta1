import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import { getPolicy, POLICY_SLUGS } from '@/lib/policies';

export function generateStaticParams() {
  return POLICY_SLUGS.map((slug) => ({ slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const policy = getPolicy(params.slug);
  return { title: policy ? `${policy.title} — e-benTAU` : 'Policy not found — e-benTAU' };
}

/** Render **bold** spans without pulling in a markdown dependency. */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <strong key={index} className="font-semibold text-[#0c1f13]">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <React.Fragment key={index}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export default function PolicyPage({ params }: { params: { slug: string } }) {
  const policy = getPolicy(params.slug);
  if (!policy) notFound();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <nav className="flex items-center gap-1.5 text-xs text-[#4b7a5e] mb-6">
        <Link href="/" className="hover:text-[#16a34a]">Home</Link>
        <ChevronRight className="w-3 h-3" />
        <Link href="/policies" className="hover:text-[#16a34a]">Policies</Link>
        <ChevronRight className="w-3 h-3" />
        <span className="text-[#0c1f13] font-medium">{policy.title}</span>
      </nav>

      <header className="mb-8">
        <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-[#dcfce7] text-[#15803d] mb-4">
          <ShieldCheck className="w-4 h-4" />
          Official e-benTAU Policy
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-black text-[#0c1f13] leading-tight">
          {policy.title}
        </h1>
      </header>

      <article className="space-y-4">
        {policy.blocks.map((block, index) => {
          if (block.type === 'heading') {
            return block.level === 2 ? (
              <h2 key={index} className="font-display text-xl font-bold text-[#0c1f13] pt-4">
                {block.text}
              </h2>
            ) : (
              <h3 key={index} className="font-semibold text-base text-[#15803d] pt-2">
                {block.text}
              </h3>
            );
          }

          if (block.type === 'bullets') {
            return (
              <ul key={index} className="list-disc pl-5 space-y-1.5 text-sm text-[#4b7a5e]">
                {block.items.map((item, i) => (
                  <li key={i}><RichText text={item} /></li>
                ))}
              </ul>
            );
          }

          if (block.type === 'ordered') {
            return (
              <ol key={index} className="list-decimal pl-5 space-y-1.5 text-sm text-[#4b7a5e]">
                {block.items.map((item, i) => (
                  <li key={i}><RichText text={item} /></li>
                ))}
              </ol>
            );
          }

          return (
            <p key={index} className="text-sm text-[#4b7a5e] leading-relaxed">
              <RichText text={block.text} />
            </p>
          );
        })}
      </article>

      <footer className="mt-10 pt-6 border-t border-[#bbf7d0] text-xs text-[#4b7a5e]">
        Questions? Contact the OSAS e-benTAU administrators. See also{' '}
        <Link href="/policies" className="text-[#16a34a] font-semibold hover:underline">
          all platform policies
        </Link>
        .
      </footer>
    </div>
  );
}
