import { ActionButton, ActionForm } from "@/components/forms";
import {
  LessonMediaManager,
  ResourcesManager,
  addModuleResource,
  type EditorImage,
  type EditorResource,
} from "@/components/lesson-media-manager";
import { isStorageConfigured } from "@/modules/storage/client";
import { LessonVideosManager } from "@/components/lesson-videos-manager";
import { setPreview } from "@/modules/lessons/actions";
import { providerOptions } from "@/modules/videos/providers";
import { playbackFor } from "@/modules/videos/queries";
import {
  addLesson,
  addModule,
  deleteLesson,
  deleteModule,
  moveLesson,
  moveModule,
  renameModule,
  updateLesson,
} from "@/modules/courses/actions";

type Lesson = {
  id: string;
  title: string;
  description: string;
  required: boolean;
  isPreview: boolean;
  images: EditorImage[];
  resources: EditorResource[];
  videos: {
    id: string;
    title: string;
    description: string;
    required: boolean;
    provider: "MUX" | "NEON";
    errorMessage: string;
    status: "NONE" | "UPLOADING" | "PROCESSING" | "READY" | "ERRORED";
    durationSeconds: number | null;
    providerData: unknown;
  }[];
};
type Module = {
  id: string;
  title: string;
  weekNumber: number | null;
  resources: EditorResource[];
  lessons: Lesson[];
};

const small = "btn btn-outline btn-small";

function LessonFields({ lesson }: { lesson?: Lesson }) {
  return (
    <>
      <label className="field">
        <span>Lesson title</span>
        <input name="title" required defaultValue={lesson?.title} />
      </label>
      <label className="field">
        <span>Notes or description (shown only to enrolled students)</span>
        <textarea
          name="description"
          rows={3}
          defaultValue={lesson?.description}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="required"
          defaultChecked={lesson?.required ?? true}
        />
        Required for the certificate
      </label>
    </>
  );
}

export function CurriculumEditor({
  courseId,
  modules,
  isAdmin = false,
  weeks,
}: {
  weeks: number;
  courseId: string;
  modules: Module[];
  isAdmin?: boolean;
}) {
  const providers = providerOptions();
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Modules and lessons</h2>
      {modules.length === 0 && (
        <p className="text-slate-600">
          No modules yet. Add the first one below.
        </p>
      )}
      {modules.map((module, m) => (
        <div
          key={module.id}
          className="panel space-y-4"
          data-module={module.title}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">
              Module {m + 1}: {module.title}
              {module.weekNumber && (
                <span className="ml-2 text-sm font-normal text-slate-600">
                  Week {module.weekNumber}
                </span>
              )}
            </h3>
            <div className="flex gap-2">
              {m > 0 && (
                <ActionButton
                  className={small}
                  label={`Move ${module.title} up`}
                  action={moveModule.bind(null, module.id, -1)}
                >
                  Move up
                </ActionButton>
              )}
              {m < modules.length - 1 && (
                <ActionButton
                  className={small}
                  label={`Move ${module.title} down`}
                  action={moveModule.bind(null, module.id, 1)}
                >
                  Move down
                </ActionButton>
              )}
              <ActionButton
                className={small}
                label={`Delete ${module.title}`}
                confirm={`Delete "${module.title}" and all its lessons? This can't be undone.`}
                action={deleteModule.bind(null, module.id)}
              >
                Delete
              </ActionButton>
            </div>
          </div>
          <details>
            <summary className="cursor-pointer text-sm text-slate-600">
              Rename module or set its week
            </summary>
            <ActionForm
              action={renameModule.bind(null, module.id)}
              submit="Save name"
              className="mt-3 space-y-3"
            >
              <label className="field">
                <span>Module title</span>
                <input name="title" required defaultValue={module.title} />
              </label>
              <label className="field max-w-60">
                <span>Week of the course</span>
                <select
                  name="weekNumber"
                  defaultValue={module.weekNumber ?? ""}
                >
                  <option value="">No week</option>
                  {Array.from({ length: weeks }, (_, i) => (
                    <option key={i} value={i + 1}>
                      Week {i + 1}
                    </option>
                  ))}
                </select>
              </label>
            </ActionForm>
          </details>
          <ol className="divide-y divide-slate-200 border-y border-slate-200">
            {module.lessons.map((lesson, l) => (
              <li key={lesson.id} className="py-3" data-lesson={lesson.title}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {l + 1}. {lesson.title}
                    {!lesson.required && (
                      <span className="ml-2 text-sm text-slate-500">
                        (optional)
                      </span>
                    )}
                  </span>
                  <div className="flex gap-2">
                    {l > 0 && (
                      <ActionButton
                        className={small}
                        label={`Move ${lesson.title} up`}
                        action={moveLesson.bind(null, lesson.id, -1)}
                      >
                        Up
                      </ActionButton>
                    )}
                    {l < module.lessons.length - 1 && (
                      <ActionButton
                        className={small}
                        label={`Move ${lesson.title} down`}
                        action={moveLesson.bind(null, lesson.id, 1)}
                      >
                        Down
                      </ActionButton>
                    )}
                    <ActionButton
                      className={small}
                      label={`Delete ${lesson.title}`}
                      confirm={`Delete "${lesson.title}"? This can't be undone.`}
                      action={deleteLesson.bind(null, lesson.id)}
                    >
                      Delete
                    </ActionButton>
                  </div>
                </div>
                <div className="mt-2 space-y-2">
                  <LessonVideosManager
                    lessonId={lesson.id}
                    providers={providers}
                    videos={lesson.videos.map((v) => ({
                      id: v.id,
                      title: v.title,
                      description: v.description,
                      required: v.required,
                      provider: v.provider,
                      errorMessage: v.errorMessage,
                      status: v.status,
                      durationSeconds: v.durationSeconds,
                      source: playbackFor(v),
                    }))}
                  />
                  {isAdmin ? (
                    <ActionButton
                      className={small}
                      action={setPreview.bind(
                        null,
                        lesson.id,
                        !lesson.isPreview,
                      )}
                    >
                      {lesson.isPreview
                        ? "Stop free preview"
                        : "Make free preview"}
                    </ActionButton>
                  ) : (
                    lesson.isPreview && (
                      <p className="text-sm text-slate-600">
                        Free preview: anyone can watch this.
                      </p>
                    )
                  )}
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-slate-600">
                    Images and resources
                  </summary>
                  <div className="mt-2">
                    <LessonMediaManager
                      lessonId={lesson.id}
                      images={lesson.images}
                      resources={lesson.resources}
                      storageReady={isStorageConfigured()}
                    />
                  </div>
                </details>
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-slate-600">
                    Edit lesson
                  </summary>
                  <ActionForm
                    action={updateLesson.bind(null, lesson.id)}
                    submit="Save lesson"
                    className="mt-3 space-y-3"
                  >
                    <LessonFields lesson={lesson} />
                  </ActionForm>
                </details>
              </li>
            ))}
          </ol>
          <details>
            <summary className="cursor-pointer text-sm font-medium">
              Module resources
            </summary>
            <div className="mt-2">
              <ResourcesManager
                resources={module.resources}
                add={addModuleResource.bind(null, module.id)}
                scope={`module-${module.id}`}
              />
            </div>
          </details>
          <details>
            <summary className="cursor-pointer text-sm font-medium">
              Add a lesson
            </summary>
            <ActionForm
              action={addLesson.bind(null, module.id)}
              submit="Add lesson"
              className="mt-3 space-y-3"
            >
              <LessonFields />
            </ActionForm>
          </details>
        </div>
      ))}
      <ActionForm
        action={addModule.bind(null, courseId)}
        submit="Add module"
        className="panel space-y-3"
      >
        <label className="field">
          <span>New module title</span>
          <input name="title" required placeholder="Keyword research" />
        </label>
      </ActionForm>
    </section>
  );
}
