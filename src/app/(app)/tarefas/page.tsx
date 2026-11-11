import { eq } from "drizzle-orm";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { TASK_PRIORITIES, TASK_TYPES } from "@/domain/labels";
import { dateBr } from "@/lib/format";
import { readSession } from "@/lib/session";
import { createTask, toggleTask } from "@/server/actions";

export default async function TarefasPage({ searchParams }: { searchParams: Promise<{ visao?: string }> }) {
  const { visao = "lista" } = await searchParams;
  const session = await readSession();
  const rows = await db().select().from(tasks).where(eq(tasks.organizationId, session!.organizationId));
  return (
    <div>
      <PageHeader title="Tarefas" description="Lista, quadro por status e calendário pelo vencimento. Google Agenda fica como conexão opcional." />
      <div className="mb-3 flex gap-2 text-sm">
        {["lista", "quadro", "calendario"].map((item) => <a key={item} className={`rounded-full px-3 py-1 ${visao === item ? "bg-pine text-white" : "bg-paper"}`} href={`/tarefas?visao=${item}`}>{item}</a>)}
      </div>
      <form action={createTask} className="mb-4 flex flex-wrap gap-2">
        <input name="title" required placeholder="Título" className="rounded-xl border border-line px-3 py-2" />
        <select name="type" className="rounded-xl border border-line px-3 py-2">{TASK_TYPES.map((type) => <option key={type}>{type}</option>)}</select>
        <select name="priority" className="rounded-xl border border-line px-3 py-2">{TASK_PRIORITIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
        <button className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white">Criar</button>
      </form>
      {visao === "calendario" ? (
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => {
            const monthKey = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()).slice(0, 7);
            return (
              <Card key={day}>
                <p className="text-xs text-muted">{day}</p>
                {rows.filter((task) => {
                  if (!task.dueDate) return false;
                  const iso = new Date(task.dueDate).toISOString();
                  return iso.slice(0, 7) === monthKey && Number(iso.slice(8, 10)) === day;
                }).map((task) => <p key={task.id} className="text-xs">{task.title}</p>)}
              </Card>
            );
          })}
        </div>
      ) : visao !== "quadro" ? rows.map((task) => (
        <Card key={task.id} className="mb-2">
          <div className="flex items-center justify-between">
            <div><p className={`font-semibold ${task.done ? "line-through" : ""}`}>{task.title}</p><p className="text-sm text-muted">{task.type} · {task.priority} · {dateBr(task.dueDate)}</p></div>
            <form action={toggleTask}><input type="hidden" name="id" value={task.id} /><input type="hidden" name="done" value={String(task.done)} /><button className="text-sm font-semibold text-leaf">{task.done ? "Reabrir" : "Concluir"}</button></form>
          </div>
        </Card>
      )) : (
        <div className="grid gap-3 md:grid-cols-2">
          <Card><h2 className="font-semibold">Em aberto</h2>{rows.filter((task) => !task.done).map((task) => <p key={task.id}>{task.title}</p>)}</Card>
          <Card><h2 className="font-semibold">Concluídas</h2>{rows.filter((task) => task.done).map((task) => <p key={task.id}>{task.title}</p>)}</Card>
        </div>
      )}
    </div>
  );
}
