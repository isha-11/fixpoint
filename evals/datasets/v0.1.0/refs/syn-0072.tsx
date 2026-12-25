import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const projects = [
  "Website relaunch",
  "Mobile app v3",
  "Brand refresh",
  "Q1 campaigns",
  "Help centre",
];

export default function DeleteProject() {
  return (
    <div className="min-h-screen bg-background p-10 text-foreground">
      <h1 className="mb-6 text-2xl font-semibold">Projects</h1>
      <ul className="grid max-w-xl gap-2">
        {projects.map((p) => (
          <li key={p} className="rounded-lg border px-4 py-3">
            {p}
          </li>
        ))}
      </ul>
      <AlertDialog defaultOpen>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “Brand refresh”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the project, its 48 tasks and all attached files. This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive">Delete project</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
