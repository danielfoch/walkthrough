import { makeFixture } from "@/lib/dev/fixtures";
import { SEVERITY_META, formatInspectionDate, severityRank } from "@/lib/domain";
import { SEVERITIES, type Severity } from "@/lib/db/schema";

const DOT: Record<Severity, string> = {
  safety: "var(--color-sev-safety)",
  major: "var(--color-sev-major)",
  minor: "var(--color-sev-minor)",
  maintenance: "var(--color-sev-maintenance)",
  note: "var(--color-sev-note)",
};

/**
 * The top of the client's report, as the client sees it. Same data and the
 * same computation as the real /r/[slug] page (counts, priorities), rendered
 * small. Real markup, labelled as the sample it is.
 */
export function ReportPeek() {
  const { report, findingRows } = makeFixture();
  const counts = Object.fromEntries(SEVERITIES.map((s) => [s, 0])) as Record<Severity, number>;
  for (const f of findingRows) counts[f.severity] += 1;
  const actionable = counts.safety + counts.major;
  const priorities = [...findingRows]
    .filter((f) => f.severity === "safety" || f.severity === "major")
    .sort((a, b) => severityRank(a.severity) - severityRank(b.severity) || a.orderIndex - b.orderIndex)
    .slice(0, 3);

  return (
    <div className="peek">
      <div className="peek__chrome">
        <span className="peek__dots"><i /><i /><i /></span>
        <span className="peek__url">walkthrough…/r/k3x9…  ·  password protected</span>
      </div>
      <div className="peek__page">
        <p className="peek__kicker">Home inspection report · sample</p>
        <h3 className="peek__addr">42 Maple Street, Ottawa, ON</h3>
        <dl className="peek__meta">
          <div><dt>Inspected</dt><dd>{formatInspectionDate(report.inspectionDate)}</dd></div>
          <div><dt>Inspector</dt><dd>Northpoint Home Inspections</dd></div>
          <div><dt>Findings</dt><dd>{findingRows.length}</dd></div>
        </dl>

        <figure className="peek__cover" data-sc-parallax="-0.45">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/walk/cover.jpg" alt="" width={2400} height={1030} />
        </figure>

        <div className="peek__grid">
          <div>
            <p className="peek__headline">{report.analysis?.headline}</p>
            <p className="peek__body">{report.analysis?.overview}</p>
          </div>
          <aside className="peek__glance" data-sc-parallax="0.35">
            <p className="peek__label">At a glance</p>
            <p className="peek__big"><b>{actionable}</b> items need attention</p>
            <ul>
              {SEVERITIES.filter((s) => counts[s] > 0).map((s) => (
                <li key={s}><i style={{ background: DOT[s] }} /><span>{SEVERITY_META[s].label}</span><b>{counts[s]}</b></li>
              ))}
            </ul>
            <p className="peek__label" style={{ marginTop: "1rem" }}>Start here</p>
            <ol>
              {priorities.map((f) => (
                <li key={f.id}><i style={{ background: DOT[f.severity] }} />{f.title}</li>
              ))}
            </ol>
          </aside>
        </div>
      </div>
    </div>
  );
}
