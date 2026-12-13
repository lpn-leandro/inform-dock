import { invoke } from "@tauri-apps/api/core";
import { updateCheckSchema } from "./updates.schema";
import type { UpdateCheck } from "./updates.types";

export const updatesApi = {
  async check(): Promise<UpdateCheck> {
    const raw = await invoke<unknown>("check_update");
    return updateCheckSchema.parse(raw);
  },

  install(): Promise<void> {
    return invoke("install_update");
  },

  devRebuild(): Promise<void> {
    return invoke("dev_rebuild");
  },
};
