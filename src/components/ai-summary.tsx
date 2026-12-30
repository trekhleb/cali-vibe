import { LuExternalLink } from "react-icons/lu";

/** An AI-written summary of a place, under a note that says what it is. */
export default function AiSummary({ text }: { text: string }) {
  return (
    <>
      <span className="inline-block mb-2 rounded border border-violet-200 bg-violet-100/60 px-1.5 py-0.5 text-[8px] font-medium text-violet-400 uppercase tracking-wide">AI-Generated Summary Based on Actual Location Metrics. Does not represent the views of local residents. For entertainment purposes only — not housing or relocation advice. <a href="https://github.com/trekhleb/cali-vibe/issues/new" target="_blank" rel="noopener noreferrer" className="underline"><LuExternalLink className="inline align-text-bottom" /> Report inaccuracy</a></span>
      <p>{text}</p>
    </>
  );
}
