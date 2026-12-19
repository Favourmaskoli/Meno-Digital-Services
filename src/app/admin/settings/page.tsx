import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionForm } from "@/components/forms";
import { requireRole } from "@/modules/auth/guards";
import { adminDefaultRubric } from "@/modules/projects/rubric";
import { saveDefaultRubric, saveSettings } from "@/modules/settings/actions";
import { getSettings } from "@/modules/settings/queries";

export default async function Page() {
  const user = await requireRole("ADMIN");
  const [settings, rubric] = await Promise.all([
    getSettings(),
    adminDefaultRubric(),
  ]);

  return (
    <DashboardShell title="Settings" name={user.name}>
      <Link href="/admin" className="text-sm underline">
        Back to courses
      </Link>

      <section className="panel space-y-3" data-settings>
        <h2 className="font-semibold">Student videos</h2>
        <p className="text-sm text-slate-600">
          Longer videos are rejected and removed from Mux. A new limit applies
          to new uploads only. Retention counts from the day a student&apos;s
          access to the course ends. Students with lifetime access are never
          deleted. Every admin is emailed about videos due within the warning
          period.
        </p>
        <ActionForm action={saveSettings} submit="Save settings">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field">
              <span>Weekly project video limit (minutes)</span>
              <input
                name="weeklyVideoMaxMinutes"
                type="number"
                min={1}
                max={120}
                defaultValue={settings.weeklyVideoMaxMinutes}
              />
            </label>
            <label className="field">
              <span>Grand Project video limit (minutes)</span>
              <input
                name="grandVideoMaxMinutes"
                type="number"
                min={1}
                max={180}
                defaultValue={settings.grandVideoMaxMinutes}
              />
            </label>
            <label className="field">
              <span>Keep student videos for (months after access ends)</span>
              <input
                name="videoRetentionMonths"
                type="number"
                min={1}
                max={120}
                defaultValue={settings.videoRetentionMonths}
              />
            </label>
            <label className="field">
              <span>Warn admins this many days before deleting</span>
              <input
                name="retentionWarningDays"
                type="number"
                min={1}
                max={365}
                defaultValue={settings.retentionWarningDays}
              />
            </label>
          </div>
        </ActionForm>
      </section>

      <section className="panel space-y-3" data-default-rubric>
        <h2 className="font-semibold">Default weekly project rubric</h2>
        <p className="text-sm text-slate-600">
          Used by every course that has not set its own rubric. The points must
          add up to 100. Marks already given keep their original wording.
        </p>
        <ActionForm action={saveDefaultRubric} submit="Save default rubric">
          {Array.from({ length: 10 }, (_, i) => rubric[i]).map((line, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-6">
              <label className="field sm:col-span-2">
                <span>Line {i + 1}</span>
                <input name={`name-${i}`} defaultValue={line?.name} />
              </label>
              <label className="field">
                <span>Points</span>
                <input
                  name={`points-${i}`}
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={line?.maxPoints}
                />
              </label>
              <label className="field sm:col-span-3">
                <span>What it looks for</span>
                <input
                  name={`description-${i}`}
                  defaultValue={line?.description}
                />
              </label>
            </div>
          ))}
        </ActionForm>
      </section>
    </DashboardShell>
  );
}
