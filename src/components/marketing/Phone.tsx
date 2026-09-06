import { timecode } from "./script";

/**
 * The product, as an object in the hero: a phone mid-recording. Real markup.
 * The viewfinder shows the same room as the plate behind it, which is what
 * makes it read as "recording this", not as a screenshot pasted on.
 */
export function Phone({ className = "" }: { className?: string }) {
  return (
    <div className={`phone ${className}`} aria-hidden="true">
      <div className="phone__body">
        <div className="phone__screen">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="phone__view" src="/walk/hero-far.jpg" alt="" width={1536} height={1024} />
          <div className="phone__top">
            <span className="phone__rec"><i /> REC</span>
            <span className="phone__tc">{timecode(47)}</span>
          </div>
          <div className="phone__caption">
            <span className="phone__label">Live transcript</span>
            <p>
              …there's mineral staining under the T and P discharge pipe and I just watched it drip
              <span className="phone__caret" />
            </p>
          </div>
          <div className="phone__shutter"><i /></div>
        </div>
      </div>
    </div>
  );
}
