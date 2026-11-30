import { Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, Lightbulb } from "lucide-react";
import { PDF_TOOL_GUIDES, type PdfToolSlug } from "@/config/pdfToolGuides";

interface PdfToolGuideProps {
  slug: PdfToolSlug;
}

export function PdfToolGuide({ slug }: PdfToolGuideProps) {
  const guide = PDF_TOOL_GUIDES[slug];

  return (
    <section
      aria-labelledby="tool-guide-heading"
      className="space-y-8 border-t border-border/60 pt-8 pb-4"
    >
      {/* 3 Feature Highlight Cards */}
      <div className="grid gap-4 md:grid-cols-3 stagger-list">
        {guide.highlights.map((item) => (
          <div
            key={item.title}
            className="interactive-lift space-y-1.5 rounded-xl border border-border bg-card p-4 shadow-xs hover:border-primary/35"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              {item.title}
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {item.description}
            </p>
          </div>
        ))}
      </div>

      {/* Overview Paragraph */}
      <p className="max-w-4xl text-sm leading-relaxed text-muted-foreground sm:text-base">
        {guide.overview}
      </p>

      {/* How-To Numbered Steps */}
      <div className="space-y-3">
        <div className="space-y-1">
          <h2 id="tool-guide-heading" className="text-lg font-semibold text-foreground">
            {guide.howToTitle}
          </h2>
          <p className="text-sm text-muted-foreground">{guide.howToIntro}</p>
        </div>

        <ol className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
          {guide.steps.map((step, index) => (
            <li key={step.title} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                {index + 1}
              </span>
              <div className="text-sm leading-relaxed">
                <strong className="font-semibold text-foreground">{step.title}:</strong>{" "}
                <span className="text-muted-foreground">{step.description}</span>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Common Use Cases Grid */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">{guide.useCasesTitle}</h2>
        <div className="grid gap-4 sm:grid-cols-2 stagger-list">
          {guide.useCases.map((useCase) => (
            <div
              key={useCase.title}
              className="interactive-lift space-y-1 rounded-xl border border-border bg-card p-4 hover:border-primary/35"
            >
              <h3 className="text-sm font-semibold text-foreground">{useCase.title}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {useCase.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Pro Tips */}
      <div className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <Lightbulb className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          {guide.proTipsTitle}
        </h2>
        <ul className="space-y-2.5">
          {guide.proTips.map((tip) => (
            <li key={tip.title} className="flex items-start gap-2.5 text-sm leading-relaxed">
              <ArrowRight
                className="mt-1 h-3.5 w-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div>
                <strong className="font-semibold text-foreground">{tip.title}:</strong>{" "}
                <span className="text-muted-foreground">{tip.description}</span>
                {tip.link && (
                  <>
                    {" "}
                    <Link data-cuelume-navigate=""
                      to={tip.link.to}
                      className="font-medium text-primary underline underline-offset-4 hover:opacity-80"
                    >
                      {tip.link.label}
                    </Link>
                    .
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
