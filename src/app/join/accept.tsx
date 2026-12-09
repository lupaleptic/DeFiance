"use client";

import Link from "next/link";
import { useState } from "react";
import { GUEST_NAME } from "@/lib/me";

export function AcceptTerms() {
  const [read, setRead] = useState(false);
  return (
    <div className="border border-line bg-panel p-5 sm:p-7">
      <label className="flex items-start gap-3 text-sm text-ink/90">
        <input
          type="checkbox"
          checked={read}
          onChange={(e) => setRead(e.target.checked)}
          className="mt-1 accent-[#c056ff]"
        />
        <span>
          I have read and accept the{" "}
          <Link
            href="/terms"
            className="underline decoration-faint underline-offset-4 hover:text-ink"
          >
            terms and conditions
          </Link>
          {GUEST_NAME
            ? ", including what Validated means."
            : ", including who the Special Squad is and what Validated means."}
        </span>
      </label>
      <button
        type="button"
        disabled
        className="mt-5 w-full rounded-md bg-ink py-2.5 text-sm text-bg disabled:opacity-40 sm:w-auto sm:px-8"
      >
        {read ? "Sign-up opens soon" : "Accept to continue"}
      </button>
      <p className="mt-3 text-xs text-faint">
        Accounts open soon. Invite links start working then.
      </p>
    </div>
  );
}
