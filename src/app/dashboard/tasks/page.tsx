import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { TaskCenter } from "@/components/dashboard/task-center";

export const metadata: Metadata = { title: "Task center" };

export default function TasksPage() {
  return (
    <>
      <PageHeader eyebrow="Your work" title="Task center">
        Every project in one place. Pending ones still need you; completed ones are done until something new is added. Spot a
        problem? Flag a risk on any project.
      </PageHeader>
      <Suspense>
        <TaskCenter />
      </Suspense>
    </>
  );
}
