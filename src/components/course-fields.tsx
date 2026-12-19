import { levelLabels } from "@/modules/courses/format";

type Values = {
  title: string;
  summary: string;
  description: string;
  level: keyof typeof levelLabels;
  priceKobo: number;
  accessDays: number | null;
  durationWeeks: number;
  requireProjects: boolean;
  requireGrandProject: boolean;
  requireDefence: boolean;
};

export function CourseFields({ course }: { course?: Values }) {
  return (
    <>
      <label className="field">
        <span>Title</span>
        <input
          name="title"
          required
          defaultValue={course?.title}
          placeholder="SEO Mastery"
        />
      </label>
      <label className="field">
        <span>Short summary (shown on the course card)</span>
        <input
          name="summary"
          required
          defaultValue={course?.summary}
          placeholder="Rank higher on Google"
        />
      </label>
      <label className="field">
        <span>Full description</span>
        <textarea
          name="description"
          rows={5}
          defaultValue={course?.description}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field">
          <span>Course length in weeks (4, 6, 8, 12...)</span>
          <input
            name="durationWeeks"
            type="number"
            min={1}
            max={52}
            step={1}
            required
            list="duration-presets"
            defaultValue={course?.durationWeeks ?? 8}
          />
          <datalist id="duration-presets">
            {[4, 6, 8, 12].map((w) => (
              <option key={w} value={w} />
            ))}
          </datalist>
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input
            type="checkbox"
            name="requireProjects"
            defaultChecked={course?.requireProjects ?? true}
          />
          Students must pass the weekly projects to earn the certificate
        </label>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="requireGrandProject"
            defaultChecked={course?.requireGrandProject ?? false}
          />
          Students must pass the Grand Project to earn the certificate
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="requireDefence"
            defaultChecked={course?.requireDefence ?? false}
          />
          Students must also pass the Grand Project defence
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="field">
          <span>Price (₦)</span>
          <input
            name="price"
            type="number"
            min={1}
            step={1}
            required
            defaultValue={course ? course.priceKobo / 100 : undefined}
          />
        </label>
        <label className="field">
          <span>Level</span>
          <select name="level" defaultValue={course?.level ?? "BEGINNER"}>
            {Object.entries(levelLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Access in days (blank = lifetime)</span>
          <input
            name="accessDays"
            type="number"
            min={1}
            step={1}
            defaultValue={course?.accessDays ?? ""}
            placeholder="180"
          />
        </label>
      </div>
    </>
  );
}
