export interface User {
  id: string;
  email: string;
  name: string;
  roleTitle: string;
  avatarColor: string;
}
export type AccessRole = "owner" | "editor" | "viewer";
export type Permission = "editor" | "viewer";
export interface DocumentListItem {
  id: string;
  title: string;
  contentPreview: string;
  owner: User;
  accessRole: AccessRole;
  permission: "Can edit" | "View only" | null;
  shareCount: number;
  createdAt: string;
  updatedAt: string;
}
export interface DocumentLists {
  owned: DocumentListItem[];
  sharedWithMe: DocumentListItem[];
}
export interface Share {
  userId: string;
  email: string;
  name: string;
  avatarColor: string;
  permission: Permission;
}
export interface DocumentDetail extends DocumentListItem {
  contentHtml: string;
  shares: Share[];
}
