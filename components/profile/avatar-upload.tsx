"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { createClient } from "@/lib/supabase/client";
import { setMyAvatarUrl } from "@/app/(employee)/app/actions";
import { cn } from "@/lib/utils";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Avatar with a camera badge that uploads a new photo to the public `avatars`
 * bucket and saves the URL to profiles.avatar_url. Shared by the employee
 * profile and the admin account page. Reuses the document-manager upload flow.
 *
 * `persistUrl` overrides how the uploaded URL is saved — the admin employee
 * page passes a bound super-admin action so photos can be set for other crew
 * (uploads land in the target user's folder via `userId`).
 */
export function AvatarUpload({
  userId,
  avatarUrl,
  name,
  initials,
  className,
  persistUrl,
}: {
  userId: string;
  avatarUrl: string | null;
  name: string;
  initials: string;
  className?: string;
  persistUrl?: (url: string) => Promise<{ ok?: boolean; error?: string }>;
}) {
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const supabase = createClient();

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Image too large (max 5MB)");
      return;
    }
    start(() => upload(file));
  };

  const upload = async (file: File) => {
    const ext =
      (file.name.split(".").pop() || "jpg").replace(/[^a-zA-Z0-9]+/g, "").toLowerCase() ||
      "jpg";
    const path = `${userId}/avatar-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("avatars")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) {
      toast.error(upErr.message);
      return;
    }
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    const res = await (persistUrl ?? setMyAvatarUrl)(data.publicUrl);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Photo updated");
    router.refresh();
  };

  return (
    <div className={cn("relative h-14 w-14 shrink-0", className)}>
      <Avatar className="h-14 w-14">
        {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
        <AvatarFallback className="text-lg">{initials}</AvatarFallback>
      </Avatar>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onPick}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={pending}
        aria-label="Change photo"
        title="Change photo"
        className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border bg-card text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
      >
        {pending ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <Camera className="h-3 w-3" />
        )}
      </button>
    </div>
  );
}
