// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";
import { BookOpen, Clock, Github, Mail, MessageSquare, Send } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { links } from "@/config/links";
import { useT } from "@/i18n";
import { submitContactForm } from "@/lib/contact";
import { CONTACT_EMAIL } from "./LegalShell";
import { Container, Eyebrow, ExternalLink, buttonStyles } from "./Section";

const SUBJECTS = [
  { value: "technical", key: "subjectTechnical" },
  { value: "feature", key: "subjectFeature" },
  { value: "pricing", key: "subjectPricing" },
  { value: "partnership", key: "subjectPartnership" },
  { value: "other", key: "subjectOther" },
] as const;

type SubjectValue = (typeof SUBJECTS)[number]["value"];
type SubmitStatus = "idle" | "sending" | "success" | "error";

const fieldLabel = "text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase";
const selectClass =
  "flex min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base text-foreground shadow-sm transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm";

export function ContactPage() {
  const t = useT();
  const c = t.contact;
  const [name, setName] = useState("");
  const [church, setChurch] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState<SubjectValue>("technical");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<SubmitStatus>("idle");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    const option = SUBJECTS.find((entry) => entry.value === subject) ?? SUBJECTS[0];
    setStatus("sending");
    const success = await submitContactForm({
      name,
      church,
      email,
      subject: c[option.key],
      message,
    });
    if (success) {
      setName("");
      setChurch("");
      setEmail("");
      setSubject("technical");
      setMessage("");
      setStatus("success");
      return;
    }
    setStatus("error");
  };

  return (
    <>
      <header className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,var(--primary-tint),transparent_58%)]"
        />
        <Container className="relative pt-16 pb-12 md:pt-20 md:pb-16">
          <Eyebrow>{c.eyebrow}</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.04] font-medium tracking-tight text-balance text-foreground sm:text-5xl md:text-6xl">
            {c.title}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
            {c.body}
          </p>
        </Container>
      </header>

      <Container className="grid gap-10 py-14 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14 lg:py-20">
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-primary/20 bg-primary-tint text-primary">
              <Mail className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-2xl text-foreground">{c.emailTitle}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.emailBody}</p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-3 inline-flex break-all text-sm font-semibold text-primary transition-colors hover:text-primary-dark"
            >
              {CONTACT_EMAIL}
            </a>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-primary/20 bg-primary-tint text-primary">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-2xl text-foreground">{c.responseTitle}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.responseBody}</p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-primary/20 bg-primary-tint text-primary">
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-2xl text-foreground">{c.communityTitle}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.communityBody}</p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
              <ExternalLink href={links.blog} className={buttonStyles.link}>
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                {c.blogCta}
              </ExternalLink>
              <ExternalLink href={links.githubSuite} className={buttonStyles.link}>
                <Github className="h-4 w-4" aria-hidden="true" />
                {c.githubCta}
              </ExternalLink>
            </div>
          </section>
        </div>

        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-8">
          <h2 className="font-display text-3xl text-foreground">{c.formTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.formBody}</p>

          <form className="mt-6 grid gap-5" onSubmit={handleSubmit}>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="contact-name" className={fieldLabel}>
                  {c.nameLabel}
                </Label>
                <Input
                  id="contact-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={c.namePlaceholder}
                  className="min-h-11 bg-background px-3"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="contact-church" className={fieldLabel}>
                  {c.churchLabel}
                </Label>
                <Input
                  id="contact-church"
                  name="church"
                  type="text"
                  autoComplete="organization"
                  value={church}
                  onChange={(event) => setChurch(event.target.value)}
                  placeholder={c.churchPlaceholder}
                  className="min-h-11 bg-background px-3"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="contact-email" className={fieldLabel}>
                {c.emailLabel}
              </Label>
              <Input
                id="contact-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={c.emailPlaceholder}
                className="min-h-11 bg-background px-3"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="contact-subject" className={fieldLabel}>
                {c.subjectLabel}
              </Label>
              <select
                id="contact-subject"
                name="subject"
                value={subject}
                onChange={(event) => {
                  const next = SUBJECTS.find((entry) => entry.value === event.target.value);
                  if (next) setSubject(next.value);
                }}
                className={selectClass}
              >
                {SUBJECTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {c[option.key]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="contact-message" className={fieldLabel}>
                {c.messageLabel}
              </Label>
              <Textarea
                id="contact-message"
                name="message"
                rows={6}
                required
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={c.messagePlaceholder}
                className="min-h-32 bg-background px-3"
              />
            </div>

            <button
              type="submit"
              disabled={status === "sending"}
              className={`${buttonStyles.primary} w-full disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {status === "sending" ? c.sending : c.send}
            </button>

            {status === "success" ? (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-primary/25 bg-primary-tint/60 p-4 text-sm leading-relaxed text-foreground"
              >
                {c.successMessage}
              </div>
            ) : null}

            {status === "error" ? (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-xl border border-destructive/30 bg-card p-4 text-sm leading-relaxed text-destructive"
              >
                {c.errorMessage}
              </div>
            ) : null}

            <div className="flex flex-col gap-2 border-t border-border pt-5 text-xs leading-relaxed text-muted-foreground">
              <p>
                {c.privacyConsent}{" "}
                <Link to="/privacy" className="font-semibold text-primary hover:text-primary-dark">
                  {t.footer.privacy}
                </Link>
                .
              </p>
              <p>{c.formNote}</p>
            </div>
          </form>
        </section>
      </Container>
    </>
  );
}
