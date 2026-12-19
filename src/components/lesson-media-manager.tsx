import { ActionButton, ActionForm } from "@/components/forms";
import {
  addLessonImage,
  deleteLessonImage,
  moveLessonImage,
  updateLessonImage,
} from "@/modules/media/actions";
import {
  addLessonResource,
  addModuleResource,
  deleteResource,
  moveResource,
  updateResource,
} from "@/modules/resources/actions";
import { resourceTypeLabels } from "@/modules/resources/url";
import { mediaUrl } from "@/modules/storage/images";
import type { ActionState } from "@/modules/courses/actions";

const small = "btn btn-outline btn-small";

export type EditorImage = {
  id: string;
  storageKey: string;
  altText: string;
  caption: string;
  placement: "TOP" | "BOTTOM" | "LEFT" | "RIGHT";
};
export type EditorResource = {
  id: string;
  type: keyof typeof resourceTypeLabels;
  title: string;
  description: string;
  url: string;
  thumbnailKey: string | null;
};

const placements = [
  ["TOP", "Above the lesson text"],
  ["BOTTOM", "Below the lesson text"],
  ["LEFT", "Left of the text"],
  ["RIGHT", "Right of the text"],
] as const;

function ImageFields({ image }: { image?: EditorImage }) {
  return (
    <>
      <label className="field">
        <span>
          {image
            ? "Replace image (optional)"
            : "Image (JPG, PNG, GIF or WebP, up to 5 MB)"}
        </span>
        <input
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          required={!image}
        />
      </label>
      <label className="field">
        <span>
          Alt text (describes the image for people who can&apos;t see it)
        </span>
        <input name="altText" required defaultValue={image?.altText} />
      </label>
      <label className="field">
        <span>Caption (optional)</span>
        <input name="caption" defaultValue={image?.caption} />
      </label>
      <label className="field">
        <span>Position</span>
        <select name="placement" defaultValue={image?.placement ?? "TOP"}>
          {placements.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

function ResourceFields({ resource }: { resource?: EditorResource }) {
  return (
    <>
      <label className="field">
        <span>Kind</span>
        <select name="type" defaultValue={resource?.type ?? "ARTICLE"}>
          {Object.entries(resourceTypeLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Title</span>
        <input name="title" required defaultValue={resource?.title} />
      </label>
      <label className="field">
        <span>Link (https://...)</span>
        <input name="url" type="url" required defaultValue={resource?.url} />
      </label>
      <label className="field">
        <span>Short description (optional)</span>
        <input name="description" defaultValue={resource?.description} />
      </label>
      <label className="field">
        <span>Thumbnail (optional, up to 1 MB)</span>
        <input
          name="thumbnail"
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
        />
      </label>
      {resource?.thumbnailKey && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="removeThumbnail" /> Remove current
          thumbnail
        </label>
      )}
    </>
  );
}

export function ResourcesManager({
  resources,
  add,
  scope,
}: {
  resources: EditorResource[];
  add: (state: ActionState, form: FormData) => Promise<ActionState>;
  scope: string;
}) {
  return (
    <div className="space-y-2" data-resources={scope}>
      <p className="text-sm font-medium">External resources</p>
      {resources.length === 0 && (
        <p className="text-sm text-slate-600">None yet.</p>
      )}
      {resources.map((r, i) => (
        <div
          key={r.id}
          className="rounded border border-slate-200 p-2"
          data-resource={r.title}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm">
              {r.title}{" "}
              <span className="text-slate-500">
                ({resourceTypeLabels[r.type]})
              </span>
            </span>
            <div className="flex gap-2">
              {i > 0 && (
                <ActionButton
                  className={small}
                  label={`Move ${r.title} up`}
                  action={moveResource.bind(null, r.id, -1)}
                >
                  Up
                </ActionButton>
              )}
              {i < resources.length - 1 && (
                <ActionButton
                  className={small}
                  label={`Move ${r.title} down`}
                  action={moveResource.bind(null, r.id, 1)}
                >
                  Down
                </ActionButton>
              )}
              <ActionButton
                className={small}
                label={`Delete resource ${r.title}`}
                confirm={`Delete "${r.title}"?`}
                action={deleteResource.bind(null, r.id)}
              >
                Delete
              </ActionButton>
            </div>
          </div>
          <details className="mt-1">
            <summary className="cursor-pointer text-sm text-slate-600">
              Edit resource
            </summary>
            <ActionForm
              action={updateResource.bind(null, r.id)}
              submit="Save resource"
              className="mt-2 space-y-3"
            >
              <ResourceFields resource={r} />
            </ActionForm>
          </details>
        </div>
      ))}
      <details>
        <summary className="cursor-pointer text-sm font-medium">
          Add a resource
        </summary>
        <ActionForm
          action={add}
          submit="Add resource"
          className="mt-2 space-y-3"
        >
          <ResourceFields />
        </ActionForm>
      </details>
    </div>
  );
}

export function LessonMediaManager({
  lessonId,
  images,
  resources,
  storageReady,
}: {
  lessonId: string;
  images: EditorImage[];
  resources: EditorResource[];
  storageReady: boolean;
}) {
  return (
    <div className="space-y-3" data-lesson-media={lessonId}>
      <div className="space-y-2">
        <p className="text-sm font-medium">Lesson images</p>
        {images.map((img, i) => (
          <div
            key={img.id}
            className="flex flex-wrap items-start gap-3 rounded border border-slate-200 p-2"
            data-image={img.altText}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mediaUrl(img.storageKey)}
              alt={img.altText}
              className="h-16 w-24 rounded object-cover"
            />
            <div className="min-w-0 flex-1 text-sm">
              <p>{img.caption || img.altText}</p>
              <p className="text-slate-500">
                {placements.find((p) => p[0] === img.placement)?.[1]}
              </p>
              <details className="mt-1">
                <summary className="cursor-pointer text-slate-600">
                  Edit image
                </summary>
                <ActionForm
                  action={updateLessonImage.bind(null, img.id)}
                  submit="Save image"
                  className="mt-2 space-y-3"
                >
                  <ImageFields image={img} />
                </ActionForm>
              </details>
            </div>
            <div className="flex gap-2">
              {i > 0 && (
                <ActionButton
                  className={small}
                  label={`Move image ${img.altText} up`}
                  action={moveLessonImage.bind(null, img.id, -1)}
                >
                  Up
                </ActionButton>
              )}
              {i < images.length - 1 && (
                <ActionButton
                  className={small}
                  label={`Move image ${img.altText} down`}
                  action={moveLessonImage.bind(null, img.id, 1)}
                >
                  Down
                </ActionButton>
              )}
              <ActionButton
                className={small}
                label={`Delete image ${img.altText}`}
                confirm="Delete this image?"
                action={deleteLessonImage.bind(null, img.id)}
              >
                Delete
              </ActionButton>
            </div>
          </div>
        ))}
        {storageReady ? (
          <details>
            <summary className="cursor-pointer text-sm font-medium">
              Add an image
            </summary>
            <ActionForm
              action={addLessonImage.bind(null, lessonId)}
              submit="Add image"
              className="mt-2 space-y-3"
            >
              <ImageFields />
            </ActionForm>
          </details>
        ) : (
          <p className="text-sm text-slate-600">
            Image uploads are off until file storage is set up (see the README).
          </p>
        )}
      </div>
      <ResourcesManager
        resources={resources}
        add={addLessonResource.bind(null, lessonId)}
        scope={`lesson-${lessonId}`}
      />
    </div>
  );
}

export { addModuleResource };
