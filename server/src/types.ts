import type { PublicUser } from "./db/schema";

export interface SessionUser extends PublicUser {}
export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}
