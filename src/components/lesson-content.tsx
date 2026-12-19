import { resourceTypeLabels } from "@/modules/resources/url";
import { mediaUrl } from "@/modules/storage/images";

type Image = {
  id: string;
  storageKey: string;
  altText: string;
  caption: string;
  placement: "TOP" | "BOTTOM" | "LEFT" | "RIGHT";
};

function Figure({ image, className }: { image: Image; className: string }) {
  return (
    <figure className={className} data-lesson-image={image.placement}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={mediaUrl(image.storageKey)}
        alt={image.altText}
        className="h-auto w-full rounded-lg"
        loading="lazy"
      />
      {image.caption && (
        <figcaption className="mt-1 text-sm text-slate-600">
          {image.caption}
        </figcaption>
      )}
    </figure>
  );
}

/** Lesson text with its images. Side images sit beside the text on wide screens and stack on phones. */
export function LessonBody({
  description,
  images,
}: {
  description: string;
  images: Image[];
}) {
  const at = (p: Image["placement"]) => images.filter((i) => i.placement === p);
  if (!description && images.length === 0) return null;
  return (
    <div className="flow-root space-y-4">
      {at("TOP").map((i) => (
        <Figure key={i.id} image={i} className="max-w-2xl" />
      ))}
      <div className="flow-root">
        {at("LEFT").map((i) => (
          <Figure
            key={i.id}
            image={i}
            className="mb-3 md:float-left md:mr-5 md:w-1/3"
          />
        ))}
        {at("RIGHT").map((i) => (
          <Figure
            key={i.id}
            image={i}
            className="mb-3 md:float-right md:ml-5 md:w-1/3"
          />
        ))}
        {description && <p className="whitespace-pre-line">{description}</p>}
      </div>
      {at("BOTTOM").map((i) => (
        <Figure key={i.id} image={i} className="max-w-2xl" />
      ))}
    </div>
  );
}

type Resource = {
  id: string;
  type: keyof typeof resourceTypeLabels;
  title: string;
  description: string;
  url: string;
  thumbnailKey: string | null;
};

/** Links to other websites, clearly labelled as external. */
export function ResourceList({
  resources,
  heading = "Further learning",
}: {
  resources: Resource[];
  heading?: string;
}) {
  if (resources.length === 0) return null;
  return (
    <section className="panel space-y-3" data-further-learning>
      <h2 className="font-semibold">{heading}</h2>
      <p className="text-sm text-slate-600">
        These links open other websites in a new tab. They are optional.
      </p>
      <ul className="space-y-3">
        {resources.map((r) => (
          <li key={r.id} className="flex gap-3">
            {r.thumbnailKey && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mediaUrl(r.thumbnailKey)}
                alt=""
                className="h-14 w-20 rounded object-cover"
                loading="lazy"
              />
            )}
            <div className="min-w-0">
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-brand underline"
              >
                {r.title}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <p className="text-sm text-slate-600">
                {resourceTypeLabels[r.type]}
                {r.description && `. ${r.description}`}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
