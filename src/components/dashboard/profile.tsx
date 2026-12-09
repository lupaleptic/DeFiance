"use client";

import { CopyButton } from "@/components/project/copy-button";
import { myName } from "@/lib/me";
import { Avatar, TIER_COLOR, useAvatars } from "./avatar";
import { useReferralLink } from "./overview";
import { rankLabel } from "@/lib/ranks";
import { changeMember, ROLE_NAMES, useMe, type TierLevel } from "./store";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export function Profile() {
  const me = useMe();
  const options = useAvatars();
  const link = useReferralLink();
  const chosen = options.find((o) => o.id === me.avatar);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Who you are on DeFiance */}
      <div className="flex min-w-0 flex-col items-center border border-line bg-panel p-8 text-center xl:col-span-4">
        <Avatar
          id={me.avatar}
          tier={me.tier}
          size={128}
          label={`#${me.number}`}
        />
        <div className="mt-6 text-2xl font-light uppercase tracking-wide">
          {myName(me.number)}
        </div>
        <div className="mt-1 text-sm text-muted">
          {rankLabel(me.tier)} DeFiant · {ROLE_NAMES[me.role]}
        </div>
        <div className="mt-1 text-xs text-faint">
          {chosen ? `Character: ${chosen.name}` : "No character picked yet"}
        </div>
        <dl className="mt-8 w-full divide-y divide-line border-t border-line text-left text-sm">
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-muted">Member since</dt>
            <dd>{day(me.joined)}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-muted">Shown publicly as</dt>
            <dd>{myName(me.number)}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-muted">Reputation</dt>
            <dd className="text-faint">Starts with accounts</dd>
          </div>
        </dl>
        <p className="mt-4 text-xs leading-relaxed text-faint">
          DeFiants never show names. Your number and character are all anyone
          sees.
        </p>
        <div className="mt-8 w-full border-t border-line pt-6 text-left">
          <div className="text-xs uppercase tracking-wider text-muted">
            Your referral link
          </div>
          <div className="mt-2 break-all font-mono text-sm text-ink/90">
            {link}
          </div>
          <CopyButton value={link} label="Copy link" className="mt-3" />
        </div>
      </div>

      {/* Characters */}
      <div className="min-w-0 border border-line bg-panel p-5 sm:p-8 xl:col-span-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-lg font-light uppercase tracking-wide">
            Pick your character
          </h2>
          {me.avatar && (
            <button
              type="button"
              onClick={() =>
                changeMember(
                  me.number,
                  { avatar: null },
                  "Removed their character",
                )
              }
              className="text-xs text-muted hover:text-ink"
            >
              Use no character
            </button>
          )}
        </div>
        <p className="mt-2 text-sm text-muted">
          Each rank has its own characters. You can use any from your rank or
          below.
        </p>

        <div className="mt-8 space-y-10">
          {([1, 2, 3] as TierLevel[]).map((tier) => {
            const locked = tier > me.tier;
            const list = options.filter((o) => o.tier === tier);
            return (
              <section key={tier}>
                <div className="mb-4 flex items-center gap-3">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: TIER_COLOR[tier] }}
                  />
                  <h3 className="text-sm uppercase tracking-wider">
                    {rankLabel(tier)}
                  </h3>
                  {locked && (
                    <span className="text-xs text-faint">
                      Unlocks at {rankLabel(tier)}
                    </span>
                  )}
                </div>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {list.map((o) => {
                    const active = me.avatar === o.id;
                    return (
                      <li key={o.id}>
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() =>
                            changeMember(
                              me.number,
                              { avatar: o.id },
                              `Picked ${o.name}`,
                            )
                          }
                          aria-pressed={active}
                          className={`flex w-full flex-col items-center gap-3 rounded-md border p-4 transition disabled:cursor-not-allowed disabled:opacity-35 ${
                            active
                              ? "border-ink bg-chip"
                              : "border-line hover:border-line-strong"
                          }`}
                        >
                          <Avatar
                            id={o.id}
                            tier={tier}
                            size={72}
                            label={
                              o.src ? undefined : String(o.id.split("-")[1])
                            }
                          />
                          <span className="text-xs text-ink/80">{o.name}</span>
                          <span className="text-[10px] uppercase tracking-wider text-faint">
                            {active ? "In use" : o.src ? "Pick" : "Art coming"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
