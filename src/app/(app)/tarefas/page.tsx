import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tasks, users } from "@/db/schema";
import { TASK_PRIORITIES, TASK_TYPES } from "@/domain/labels";
import { readSession } from "@/lib/session";
import { createTask, toggleTask } from "@/server/actions";
import { Avatar } from "@/components/ui";

export default async function TarefasPage({ searchParams }: { searchParams: Promise<{ visao?: string; concluidas?: string }> }) {
  const { visao = "lista", concluidas } = await searchParams;
  const session = await readSession();
  const rows = await db().select().from(tasks).where(eq(tasks.organizationId, session!.organizationId));
  const people = await db().select().from(users).where(eq(users.organizationId, session!.organizationId));
  const visible = concluidas === "0" ? rows.filter((task) => !task.done) : rows;
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold">Your activities</h1>
        <div className="flex items-center gap-2 text-xs">
          <a className={`rounded-md border border-border px-2 py-1 ${visao === "lista" ? "bg-secondary" : ""}`} href="/tarefas?visao=lista">Lista</a>
          <a className={`rounded-md border border-border px-2 py-1 ${visao === "calendario" ? "bg-secondary" : ""}`} href="/tarefas?visao=calendario">Calendário</a>
          <a className={`rounded-md border border-border px-2 py-1 ${visao === "quadro" ? "bg-secondary" : ""}`} href="/tarefas?visao=quadro">Quadro</a>
          <a className="rounded-md border border-border px-2 py-1" href={concluidas === "0" ? "/tarefas" : "/tarefas?concluidas=0"}>Mostrar concluídas</a>
        </div>
      </div>
      <form action={createTask} className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <input name="title" required placeholder="Search tasks" className="h-8 rounded-md border border-border px-2 text-xs" />
        <select name="type" className="h-8 rounded-md border border-border px-2 text-xs">{TASK_TYPES.map((type) => <option key={type}>{type}</option>)}</select>
        <select name="priority" className="h-8 rounded-md border border-border px-2 text-xs">{TASK_PRIORITIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
        <button className="h-8 rounded-md bg-brand px-3 text-xs font-bold text-white">Create task +</button>
      </form>
      {visao === "calendario" ? (
        <div className="mt-3 grid grid-cols-7 gap-2">
          {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => (
            <div key={day} className="rounded-md border border-border p-2 text-xs"><p className="text-muted">{day}</p>{visible.filter((task) => task.dueDate && Number(String(task.dueDate).slice(8, 10)) === day).map((task) => <p key={task.id}>{task.title}</p>)}</div>
          ))}
        </div>
      ) : visao === "quadro" ? (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-border p-3"><h2 className="text-sm font-bold">Em aberto</h2>{visible.filter((task) => !task.done).map((task) => <p key={task.id} className="mt-2 text-sm">{task.title}</p>)}</div>
          <div className="rounded-md border border-border p-3"><h2 className="text-sm font-bold">Concluídas</h2>{rows.filter((task) => task.done).map((task) => <p key={task.id} className="mt-2 text-sm">{task.title}</p>)}</div>
        </div>
      ) : (
        <div className="table-wrap mt-3">
          <table className="data">
            <thead><tr><th></th><th>Done</th><th>Type</th><th>Tags</th><th>Status</th><th>Note</th><th>Assignee</th></tr></thead>
            <tbody>
              {visible.map((task) => {
                const owner = people.find((person) => person.id === task.assigneeUserId);
                return (
                  <tr key={task.id}>
                    <td><input type="checkbox" /></td>
                    <td>
                      <form action={toggleTask}>
                        <input type="hidden" name="id" value={task.id} />
                        <input type="hidden" name="done" value={String(task.done)} />
                        <button className={`h-4 w-4 rounded-full border ${task.done ? "bg-brand" : "border-border"}`} aria-label={task.done ? "Reabrir" : "Concluir"} />
                      </form>
                    </td>
                    <td>{task.type}</td>
                    <td>{(task.tags ?? []).join(", ") || "—"}</td>
                    <td>{task.done ? "Concluída" : task.priority}</td>
                    <td className="max-w-[180px] truncate">{task.note || task.title}</td>
                    <td>{owner ? <Avatar name={owner.name} /> : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
