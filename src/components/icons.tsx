import type { AccountKind } from "@/lib/types";

const paths: Record<AccountKind, React.ReactNode> = {
  website: <text x="0" y="15" fontSize="11" fontWeight="700" fill="currentColor">www.</text>,
  x: <path fill="currentColor" d="M14.6 3h2.6l-5.7 6.5L18.2 18h-5.2l-4.1-5.3L4.2 18H1.6l6.1-7L1.3 3h5.3l3.7 4.9L14.6 3Zm-.9 13.5h1.4L5.9 4.4H4.4l9.3 12.1Z" />,
  telegram: (
    <>
      <circle cx="10" cy="10" r="9" fill="currentColor" />
      <path fill="#111" d="m4.6 9.7 9.3-3.6c.4-.2.8.1.7.8l-1.6 7.5c-.1.5-.4.7-.9.4l-2.4-1.8-1.2 1.1c-.1.1-.3.2-.5.2l.2-2.5 4.5-4c.2-.2 0-.3-.3-.1L6.9 11.2 4.5 10.4c-.5-.2-.5-.5.1-.7Z" />
    </>
  ),
  discord: <path fill="currentColor" d="M16.3 4.4A15 15 0 0 0 12.6 3l-.5.9a14 14 0 0 0-4.2 0L7.4 3a15 15 0 0 0-3.7 1.4C1.3 8 .7 11.4 1 14.8a15 15 0 0 0 4.5 2.3l1-1.5-1.6-.8.4-.3a10.6 10.6 0 0 0 9.4 0l.4.3-1.6.8 1 1.5A15 15 0 0 0 19 14.8c.4-4-.6-7.3-2.7-10.4ZM7 12.7c-.9 0-1.6-.8-1.6-1.9S6.1 9 7 9s1.7.8 1.6 1.8c0 1.1-.7 1.9-1.6 1.9Zm6 0c-.9 0-1.6-.8-1.6-1.9S12.1 9 13 9s1.7.8 1.6 1.8c0 1.1-.7 1.9-1.6 1.9Z" />,
  youtube: (
    <>
      <rect x="1" y="4" width="18" height="12.5" rx="3" fill="currentColor" />
      <path fill="#111" d="M8.2 7.5v5.6l4.8-2.8-4.8-2.8Z" />
    </>
  ),
  reddit: (
    <>
      <circle cx="10" cy="10" r="9" fill="currentColor" />
      <path fill="#111" d="M15.6 10.1a1.3 1.3 0 0 0-2.2-.9 6.4 6.4 0 0 0-3.4-1.1l.6-2.7 1.9.4a.9.9 0 1 0 .1-.6l-2.2-.5a.3.3 0 0 0-.4.2l-.7 3.1a6.4 6.4 0 0 0-3.5 1.1 1.3 1.3 0 1 0-1.4 2.1v.4c0 2 2.3 3.6 5.2 3.6s5.2-1.6 5.2-3.6v-.4a1.3 1.3 0 0 0 .8-1.1ZM7 11a.9.9 0 1 1 1.8 0A.9.9 0 0 1 7 11Zm5.1 2.4a3.4 3.4 0 0 1-2.1.6 3.4 3.4 0 0 1-2.1-.6.2.2 0 0 1 .3-.3 2.9 2.9 0 0 0 1.8.5 2.9 2.9 0 0 0 1.8-.5.2.2 0 1 1 .3.3Zm-.2-1.5a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8Z" />
    </>
  ),
  github: <path fill="currentColor" d="M10 1a9 9 0 0 0-2.8 17.5c.4.1.6-.2.6-.4v-1.6c-2.5.5-3-1.1-3-1.1-.4-1-1-1.3-1-1.3-.8-.6.1-.6.1-.6.9.1 1.4 1 1.4 1 .8 1.4 2.1 1 2.6.7.1-.6.3-1 .6-1.2-2-.2-4.1-1-4.1-4.4 0-1 .4-1.8.9-2.4-.1-.2-.4-1.1.1-2.4 0 0 .8-.2 2.5.9a8.6 8.6 0 0 1 4.5 0c1.7-1.1 2.5-.9 2.5-.9.5 1.3.2 2.2.1 2.4.6.6.9 1.4.9 2.4 0 3.5-2.1 4.2-4.1 4.4.3.3.6.8.6 1.6v2.4c0 .2.2.5.6.4A9 9 0 0 0 10 1Z" />,
  docs: <path fill="currentColor" d="M5 1h7l4 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1Zm6.5 1.5V6h3.5L11.5 2.5ZM6.5 9v1.4h7V9h-7Zm0 3v1.4h7V12h-7Zm0 3v1.4h5V15h-5Z" />,
};

export function AccountIcon({ kind, className = "h-5 w-5" }: { kind: AccountKind; className?: string }) {
  return (
    <svg viewBox={kind === "website" ? "0 0 28 20" : "0 0 20 20"} className={kind === "website" ? "h-5 w-7" : className} aria-hidden>
      {paths[kind]}
    </svg>
  );
}

export const accountNames: Record<AccountKind, string> = {
  website: "Website",
  x: "X",
  telegram: "Telegram",
  discord: "Discord",
  youtube: "YouTube",
  reddit: "Reddit",
  github: "GitHub",
  docs: "Docs",
};
