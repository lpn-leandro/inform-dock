import { invoke } from "@tauri-apps/api/core";
import { giveawaysPayloadSchema } from "./giveaways.schema";
import type { GiveawaysPayload } from "./giveaways.types";

export const giveawaysApi = {
  async fetch(): Promise<GiveawaysPayload> {
    const raw = await invoke<unknown>("giveaways_fetch");
    return giveawaysPayloadSchema.parse(raw);
  },

  open(url: string): Promise<void> {
    return invoke("open_external", { url });
  },
};
