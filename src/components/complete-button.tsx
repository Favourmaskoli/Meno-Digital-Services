import { ActionButton } from "@/components/forms";
import { setLessonComplete } from "@/modules/lessons/actions";

export function CompleteButton({
  lessonId,
  done,
}: {
  lessonId: string;
  done: boolean;
}) {
  return (
    <ActionButton
      className={done ? "btn btn-outline" : "btn btn-primary"}
      action={setLessonComplete.bind(null, lessonId, !done)}
    >
      {done ? "Completed. Mark as not done" : "Mark as complete"}
    </ActionButton>
  );
}
