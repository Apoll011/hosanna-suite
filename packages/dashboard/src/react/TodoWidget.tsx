"use client";
import { useState } from "react";
import type { WidgetRendererProps } from "./Dashboard.js";
import { WidgetHeader } from "./WidgetPrimitives.js";

export type TodoItem = { id: string; title: string; done: boolean };

export type TodoWidgetLabels = {
  defaultTitle: string;
  rename: string;
  taskProgress: (completed: number, total: number) => string;
  titleLabel: string;
  saveTitle: string;
  taskPlaceholder: string;
  addTask: string;
  markDone: string;
  markUndone: string;
  deleteTask: string;
  noTasks: string;
  emptyHint: string;
};

export function readTodoItems(data: Record<string, unknown> | undefined): TodoItem[] {
  const items = data?.items;
  if (!Array.isArray(items)) return [];
  return items.filter(
    (item): item is TodoItem =>
      typeof item === "object" &&
      item !== null &&
      !Array.isArray(item) &&
      typeof (item as Record<string, unknown>).id === "string" &&
      typeof (item as Record<string, unknown>).title === "string" &&
      typeof (item as Record<string, unknown>).done === "boolean",
  );
}

function PlusIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function TodoWidget({
  instance,
  onUpdate,
  labels,
}: WidgetRendererProps & { labels: TodoWidgetLabels }) {
  const items = readTodoItems(instance.data);
  const [draft, setDraft] = useState("");
  const [titleDraft, setTitleDraft] = useState("");
  const [renaming, setRenaming] = useState(false);
  const title =
    typeof instance.config?.title === "string" && instance.config.title.trim()
      ? instance.config.title
      : labels.defaultTitle;
  const completedCount = items.filter((item) => item.done).length;
  const saveItems = (next: TodoItem[]) =>
    onUpdate?.({ data: { ...(instance.data ?? {}), items: next } });

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={title}
        action={
          <button
            type="button"
            className="min-h-9 rounded-md px-2 text-xs text-m3-primary hover:bg-m3-primary/10 focus-visible:outline-2 focus-visible:outline-m3-primary"
            onClick={() => {
              setTitleDraft(title);
              setRenaming(true);
            }}
          >
            {labels.rename}
          </button>
        }
      />
      {items.length > 0 ? (
        <div className="mb-2 flex items-center justify-between gap-3 text-xs text-m3-secondary">
          <span>{labels.taskProgress(completedCount, items.length)}</span>
          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-m3-hover" aria-hidden="true">
            <span
              className="block h-full rounded-full bg-m3-primary transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${(completedCount / items.length) * 100}%` }}
            />
          </span>
        </div>
      ) : null}
      {renaming ? (
        <form
          className="mb-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const nextTitle = titleDraft.trim();
            if (nextTitle) onUpdate?.({ config: { ...(instance.config ?? {}), title: nextTitle } });
            setRenaming(false);
          }}
        >
          <input
            aria-label={labels.titleLabel}
            className="min-h-10 min-w-0 flex-1 rounded-md border border-m3-border bg-m3-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-m3-primary"
            maxLength={80}
            value={titleDraft}
            onChange={(event) => setTitleDraft(event.target.value)}
          />
          <button
            type="submit"
            className="min-h-10 shrink-0 rounded-lg bg-m3-primary px-2.5 text-xs font-semibold text-m3-on-primary"
          >
            {labels.saveTitle}
          </button>
        </form>
      ) : null}
      <form
        className="mb-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const taskTitle = draft.trim();
          if (!taskTitle) return;
          saveItems([...items, { id: crypto.randomUUID(), title: taskTitle, done: false }]);
          setDraft("");
        }}
      >
        <input
          aria-label={labels.taskPlaceholder}
          className="min-h-10 min-w-0 flex-1 rounded-md border border-m3-border bg-m3-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-m3-primary"
          maxLength={300}
          placeholder={labels.taskPlaceholder}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button
          type="submit"
          aria-label={labels.addTask}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-m3-primary text-m3-on-primary"
        >
          <PlusIcon />
        </button>
      </form>
      {items.length > 0 ? (
        <ul className="min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto">
          {items.map((item) => (
            <li key={item.id} className="flex min-h-12 items-center gap-3 py-1.5">
              <button
                type="button"
                role="checkbox"
                aria-checked={item.done}
                aria-label={`${item.done ? labels.markUndone : labels.markDone}: ${item.title}`}
                className="planning-todo-checkbox group/check flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-m3-hover text-white transition-[background-color,transform] duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary active:scale-95 motion-reduce:transition-none"
                data-checked={item.done || undefined}
                onClick={() =>
                  saveItems(
                    items.map((entry) =>
                      entry.id === item.id ? { ...entry, done: !entry.done } : entry,
                    ),
                  )
                }
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="m6 12.5 4 4L18 8" />
                </svg>
              </button>
              <span
                className={`planning-todo-label relative min-w-0 flex-1 break-words text-sm ${item.done ? "text-m3-secondary" : "text-m3-text"}`}
                data-checked={item.done || undefined}
              >
                {item.title}
              </span>
              <button
                type="button"
                className="min-h-9 rounded-md px-2 text-xs text-m3-secondary hover:bg-m3-hover hover:text-m3-danger focus-visible:outline-2 focus-visible:outline-m3-primary"
                aria-label={`${labels.deleteTask}: ${item.title}`}
                onClick={() => saveItems(items.filter((entry) => entry.id !== item.id))}
              >
                {labels.deleteTask}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-m3-border bg-m3-sidebar/40 px-4 py-6 text-center">
          <p className="text-sm font-medium text-m3-text">{labels.noTasks}</p>
          <p className="mt-1 max-w-xs text-xs text-m3-secondary">{labels.emptyHint}</p>
        </div>
      )}
    </div>
  );
}
