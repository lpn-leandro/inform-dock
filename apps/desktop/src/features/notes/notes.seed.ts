import type { Task } from "./notes.types";

export function seedNotes(now = Date.now()): Task[] {
  return [
    {
      id: "seed-1",
      title: "Revisar as notas da semana",
      done: false,
      createdAt: now - 3000,
    },
    {
      id: "seed-2",
      title: "Organizar referências do projeto",
      done: false,
      createdAt: now - 2000,
    },
    {
      id: "seed-3",
      title: "Validar o protótipo do painel lateral",
      done: true,
      createdAt: now - 1000,
    },
  ];
}
