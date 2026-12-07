"use client";

import { useState, type ReactNode } from "react";
import type { QueueItem } from "@/lib/dashboard";
import { setCheck, useDashboard, type Check, type Verdict } from "./store";

const RESULT: Record<Verdict, { text: string; cls: string }> = {
  match: { text: "Matched", cls: "text-up" },
  confirmed: { text: "Confirmed", cls: "text-up" },
  mismatch: { text: "No match", cls: "text-down" },
  rejected: { text: "Marked wrong", cls: "text-down" },
  unsure: { text: "Couldn't tell", cls: "text-muted" },
};

export const host = (u: string) => {
  try {
    return new URL(u).host.replace(/^www\./, "");
  } catch {
    return u;
  }
};

const btn = "rounded-md px-3 py-1.5 text-xs";

/** A section of rows in the project page's tile style: title, how many are checked, a one-line how-to. */
function Section({ title, items, how, children }: { title: string; items: QueueItem[]; how: ReactNode; children: ReactNode }) {
  const { checks } = useDashboard();
  const done = items.filter((i) => checks[i.id]).length;
  return (
    <section className="border border-line bg-panel">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 px-5 pt-5 sm:px-7 sm:pt-7">
        <h3 className="text-lg font-light uppercase tracking-wide">{title}</h3>
        <span className={`text-xs ${done === items.length && items.length ? "text-up" : "text-muted"}`}>
          {done} / {items.length} checked
        </span>
      </div>
      <p className="px-5 pb-5 pt-2 text-xs leading-relaxed text-muted sm:px-7">{how}</p>
      {items.length ? (
        <ul className="divide-y divide-line border-t border-line">{children}</ul>
      ) : (
        <p className="border-t border-line px-5 py-5 text-sm text-muted sm:px-7">Nothing to check here.</p>
      )}
    </section>
  );
}

/** One row: what it is on the left, the value in the middle, the check on the right. */
function Row({ label, sub, children, actions, checked }: { label: string; sub?: ReactNode; children: ReactNode; actions: ReactNode; checked?: boolean }) {
  return (
    <li className={`grid grid-cols-1 gap-x-6 gap-y-3 px-5 py-4 sm:px-7 lg:grid-cols-[200px_minmax(0,1fr)_auto] lg:items-center ${checked ? "bg-bg/40" : ""}`}>
      <div className="min-w-0">
        <div className="text-sm text-ink/90">{label}</div>
        {sub && <div className="text-[11px] text-faint">{sub}</div>}
      </div>
      <div className="min-w-0">{children}</div>
      <div className="flex flex-wrap items-center gap-2 lg:justify-end">{actions}</div>
    </li>
  );
}

function Undo({ id }: { id: string }) {
  return (
    <button type="button" onClick={() => setCheck(id, null)} className="text-xs text-faint hover:text-ink">
      Undo
    </button>
  );
}

function ContractRow({ item, check }: { item: QueueItem; check?: Check }) {
  const [value, setValue] = useState("");
  const submit = () => {
    const entered = value.trim();
    if (!entered) return;
    const match = entered.toLowerCase() === item.value.toLowerCase();
    setCheck(item.id, { verdict: match ? "match" : "mismatch", at: new Date().toISOString(), entered });
  };
  const [chain, ...rest] = item.label.split(" · ");

  if (check) {
    return (
      <Row
        label={chain}
        sub={rest.join(" · ")}
        checked
        actions={
          <>
            <span className={`text-xs ${RESULT[check.verdict].cls}`}>{RESULT[check.verdict].text}</span>
            {item.explorerUrl && (
              <a href={item.explorerUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-muted hover:text-ink">
                Explorer ↗
              </a>
            )}
            <Undo id={item.id} />
          </>
        }
      >
        <div className="space-y-0.5 font-mono text-xs">
          <div className="break-all">
            <span className="text-faint">You found </span>
            <span className="text-ink/90">{check.entered}</span>
          </div>
          {check.verdict === "mismatch" && (
            <div className="break-all">
              <span className="text-faint">Collected </span>
              <span className="text-ink/90">{item.value}</span>
            </div>
          )}
        </div>
      </Row>
    );
  }

  return (
    <Row
      label={chain}
      sub={rest.join(" · ")}
      actions={
        <button type="button" onClick={submit} disabled={!value.trim()} className={`${btn} bg-ink text-bg hover:bg-ink/90 disabled:opacity-40`}>
          Submit
        </button>
      }
    >
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        placeholder="Paste the address you found"
        aria-label={`Address you found for ${item.label}`}
        spellCheck={false}
        autoComplete="off"
        className="w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink placeholder:text-faint focus:border-line-strong focus:outline-none"
      />
    </Row>
  );
}

/** Contracts, blind: paste what you found, then see whether it matches. */
export function ContractRows({ items, site }: { items: QueueItem[]; site?: string }) {
  const { checks } = useDashboard();
  return (
    <Section
      title="Contract addresses"
      items={items}
      how={
        <>
          Find each address on the project&apos;s official site or docs
          {site && (
            <>
              {" "}
              (
              <a href={site} target="_blank" rel="noopener noreferrer" className="text-[#d68cff] hover:underline">
                {host(site)} ↗
              </a>
              )
            </>
          )}{" "}
          and paste it. You only see ours after you submit. An address goes live once 5 DeFiants match it.
        </>
      }
    >
      {items.map((i) => (
        <ContractRow key={i.id} item={i} check={checks[i.id]} />
      ))}
    </Section>
  );
}

const PLATFORM: Record<string, string> = { website: "website", docs: "docs", x: "X", telegram: "Telegram", discord: "Discord", github: "GitHub", youtube: "YouTube" };

/** Social accounts: open the account, check the official website links to exactly it. */
export function AccountRows({ items }: { items: QueueItem[] }) {
  const { checks } = useDashboard();
  const site = items.find((i) => i.platform === "website")?.value ?? items[0]?.checkUrl;
  return (
    <Section
      title="Social accounts"
      items={items}
      how={
        <>
          Open each one and make sure it&apos;s the real account, not a lookalike. The official website
          {site && (
            <>
              {" "}
              (
              <a href={site} target="_blank" rel="noopener noreferrer" className="text-[#d68cff] hover:underline">
                {host(site)} ↗
              </a>
              )
            </>
          )}{" "}
          has to link to exactly that account. For the website itself, check it isn&apos;t a copy with a similar address.
        </>
      }
    >
      {items.map((item) => {
        const check = checks[item.id];
        const name = PLATFORM[item.platform ?? ""] ?? item.platform ?? "link";
        const verdict = (v: "confirmed" | "rejected" | "unsure") => setCheck(item.id, { verdict: v, at: new Date().toISOString() });
        return (
          <Row
            key={item.id}
            label={item.label}
            sub={item.sourceName && `from ${item.sourceName}`}
            checked={Boolean(check)}
            actions={
              check ? (
                <>
                  <span className={`text-xs ${RESULT[check.verdict].cls}`}>{RESULT[check.verdict].text}</span>
                  <Undo id={item.id} />
                </>
              ) : (
                <>
                  <button type="button" onClick={() => verdict("confirmed")} className={`${btn} border border-up/40 text-up hover:bg-up/10`}>
                    Confirm
                  </button>
                  <button type="button" onClick={() => verdict("rejected")} className={`${btn} border border-down/40 text-down hover:bg-down/10`}>
                    Wrong
                  </button>
                  <button type="button" onClick={() => verdict("unsure")} className={`${btn} bg-chip text-ink/70 hover:bg-line`}>
                    Can&apos;t tell
                  </button>
                </>
              )
            }
          >
            <a href={item.value} target="_blank" rel="noopener noreferrer" className="group block min-w-0" title={`Open on ${name}`}>
              <span className="block truncate text-sm text-ink group-hover:underline">{item.detail || host(item.value)} ↗</span>
              <span className="block truncate font-mono text-[11px] text-faint">{item.value}</span>
            </a>
          </Row>
        );
      })}
    </Section>
  );
}
