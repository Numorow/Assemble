import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/** Avatar with an online-presence ring: green glow when online, faded amber
 *  ring when offline. Wraps the base Avatar primitives so it drops in
 *  anywhere an Avatar is already used. */
export function PresenceAvatar({
  online,
  name,
  avatarUrl,
  initials,
  className,
}: {
  online: boolean;
  name: string;
  avatarUrl: string | null;
  initials: string;
  className?: string;
}) {
  return (
    <Avatar
      className={cn(
        "ring-2 ring-offset-2 ring-offset-background transition-all",
        online ? "glow-success ring-success" : "opacity-50 ring-warning",
        className,
      )}
    >
      {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
      <AvatarFallback>{initials}</AvatarFallback>
    </Avatar>
  );
}
