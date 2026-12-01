import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { parseSkillTags, type ResumeData } from "@/lib/documentBuilder";

export function ResumePreview({ data }: { data: ResumeData }) {
  const skills = parseSkillTags(data.skills);
  const isEditorial = data.template === "editorial";
  const isCompact = data.template === "compact";

  const renderLines = (text: string) =>
    text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

  return (
    <article
      className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5"
      style={{
        fontFamily: isEditorial ? 'Georgia, "Times New Roman", serif' : '"Space Grotesk", sans-serif',
      }}
    >
      {/* Header */}
      <header
        className="border-b-2 pb-4"
        style={{ borderColor: data.accentColor }}
      >
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {data.fullName || "Your Name"}
        </h2>
        {data.headline && (
          <p className="mt-0.5 text-sm sm:text-base font-semibold" style={{ color: data.accentColor }}>
            {data.headline}
          </p>
        )}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          {data.email && (
            <span className="inline-flex items-center gap-1">
              <Mail className="h-3 w-3" style={{ color: data.accentColor }} />
              {data.email}
            </span>
          )}
          {data.phone && (
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3 w-3" style={{ color: data.accentColor }} />
              {data.phone}
            </span>
          )}
          {data.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" style={{ color: data.accentColor }} />
              {data.location}
            </span>
          )}
          {data.website && (
            <span className="inline-flex items-center gap-1">
              <Globe className="h-3 w-3" style={{ color: data.accentColor }} />
              {data.website}
            </span>
          )}
        </div>
      </header>

      <div className={isCompact ? "grid gap-6 md:grid-cols-[1.65fr_1fr]" : "space-y-5"}>
        <div className="space-y-5">
          {data.summary && (
            <section className="space-y-1.5">
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: data.accentColor }}
              >
                Summary
              </h3>
              <p className="text-xs sm:text-[13px] leading-relaxed text-slate-700">
                {data.summary}
              </p>
            </section>
          )}

          {data.experiences.length > 0 && (
            <section className="space-y-3">
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: data.accentColor }}
              >
                Experience
              </h3>
              <div className="space-y-4">
                {data.experiences.map((exp) => {
                  const bullets = renderLines(exp.highlights);
                  return (
                    <div key={exp.id} className="break-avoid space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-1">
                        <h4 className="text-sm font-bold text-slate-900">
                          {exp.role || "Role"}
                          {exp.company ? (
                            <span className="font-medium text-slate-600"> · {exp.company}</span>
                          ) : null}
                        </h4>
                        <span className="text-[11px] font-medium text-slate-500">
                          {exp.period}
                        </span>
                      </div>
                      {exp.location && (
                        <p className="text-[11px] text-slate-500">{exp.location}</p>
                      )}
                      {bullets.length > 0 && (
                        <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed text-slate-700">
                          {bullets.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {!isCompact && data.projects.length > 0 && (
            <section className="space-y-2.5">
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: data.accentColor }}
              >
                Selected Projects
              </h3>
              <div className="space-y-2">
                {data.projects.map((proj) => (
                  <div key={proj.id} className="break-avoid text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-bold text-slate-900">{proj.name}</span>
                      {proj.link && <span className="font-mono text-[11px] text-slate-500">{proj.link}</span>}
                    </div>
                    {proj.summary && <p className="text-slate-700 leading-relaxed">{proj.summary}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="space-y-5">
          {skills.length > 0 && (
            <section className="space-y-2">
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: data.accentColor }}
              >
                Skills
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((skill, idx) => (
                  <span
                    key={`${skill}-${idx}`}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-800"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </section>
          )}

          {data.education.length > 0 && (
            <section className="space-y-2.5">
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: data.accentColor }}
              >
                Education
              </h3>
              <div className="space-y-2.5">
                {data.education.map((edu) => (
                  <div key={edu.id} className="break-avoid">
                    <div className="flex flex-wrap items-baseline justify-between gap-1">
                      <p className="text-xs font-bold text-slate-900">{edu.degree}</p>
                      <span className="text-[11px] text-slate-500">{edu.period}</span>
                    </div>
                    <p className="text-xs text-slate-700">{edu.school}</p>
                    {edu.details && <p className="text-[11px] text-slate-500">{edu.details}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}

          {isCompact && data.projects.length > 0 && (
            <section className="space-y-2.5">
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: data.accentColor }}
              >
                Projects
              </h3>
              <div className="space-y-2">
                {data.projects.map((proj) => (
                  <div key={proj.id} className="break-avoid text-xs">
                    <p className="font-bold text-slate-900">{proj.name}</p>
                    {proj.link && <p className="font-mono text-[10px] text-slate-500">{proj.link}</p>}
                    {proj.summary && <p className="text-slate-700 leading-relaxed">{proj.summary}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </article>
  );
}
