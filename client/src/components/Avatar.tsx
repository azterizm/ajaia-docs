import type { User } from "../api/types";

export function Avatar({
  user,
  size = "md",
}: {
  user: Pick<User, "name" | "avatarColor">;
  size?: "sm" | "md" | "lg";
}) {
  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2);
  return (
    <span
      className={`avatar avatar-${size}`}
      style={{ backgroundColor: user.avatarColor }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
