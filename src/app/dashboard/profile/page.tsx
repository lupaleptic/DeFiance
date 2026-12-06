import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { Profile } from "@/components/dashboard/profile";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <>
      <PageHeader eyebrow="Account" title="Profile & avatar" />
      <Profile />
    </>
  );
}
