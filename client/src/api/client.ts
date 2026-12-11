import type { DocumentDetail, DocumentLists, Permission, Share, User } from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : options.body
          ? { "Content-Type": "application/json" }
          : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code ?? "REQUEST_FAILED",
      payload?.error?.message ?? "Request failed. Please try again.",
    );
  }
  return payload.data as T;
}

export const api = {
  auth: {
    users: () => request<User[]>("/api/auth/users"),
    me: () => request<User>("/api/auth/me"),
    login: (email: string, password: string) =>
      request<User>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    switch: (userId: string) =>
      request<User>("/api/auth/switch", { method: "POST", body: JSON.stringify({ userId }) }),
    logout: () => request<void>("/api/auth/logout", { method: "POST" }),
  },
  documents: {
    list: (query = "") => request<DocumentLists>(`/api/documents?q=${encodeURIComponent(query)}`),
    get: (id: string) => request<DocumentDetail>(`/api/documents/${id}`),
    create: (title?: string) =>
      request<DocumentDetail>("/api/documents", {
        method: "POST",
        body: JSON.stringify({ title }),
      }),
    update: (id: string, input: { title?: string; contentHtml?: string }, keepalive = false) =>
      request<DocumentDetail>(`/api/documents/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
        keepalive,
      }),
    delete: (id: string) => request<void>(`/api/documents/${id}`, { method: "DELETE" }),
    import: (file: File) => {
      const body = new FormData();
      body.append("file", file);
      return request<DocumentDetail>("/api/documents/import", { method: "POST", body });
    },
  },
  shares: {
    list: (documentId: string) => request<Share[]>(`/api/documents/${documentId}/shares`),
    create: (documentId: string, email: string, permission: Permission) =>
      request<Share[]>(`/api/documents/${documentId}/shares`, {
        method: "POST",
        body: JSON.stringify({ email, permission }),
      }),
    update: (documentId: string, userId: string, permission: Permission) =>
      request<Share[]>(`/api/documents/${documentId}/shares/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ permission }),
      }),
    remove: (documentId: string, userId: string) =>
      request<void>(`/api/documents/${documentId}/shares/${userId}`, { method: "DELETE" }),
  },
};
