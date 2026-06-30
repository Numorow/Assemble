"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  updateMyProfile,
  updateMyEmergencyContact,
} from "@/app/(employee)/app/actions";

export function ProfileForm({
  fullName,
  preferredName,
  mobile,
}: {
  fullName: string;
  preferredName: string;
  mobile: string;
}) {
  const [fn, setFn] = useState(fullName);
  const [pn, setPn] = useState(preferredName);
  const [mob, setMob] = useState(mobile);
  const [pending, start] = useTransition();
  const router = useRouter();

  // Re-sync from props after a server refresh so the dirty check stays accurate.
  useEffect(() => {
    setFn(fullName);
    setPn(preferredName);
    setMob(mobile);
  }, [fullName, preferredName, mobile]);

  const save = () =>
    start(async () => {
      const res = await updateMyProfile({
        fullName: fn,
        preferredName: pn,
        mobile: mob,
      });
      if (res.error) toast.error(res.error);
      else {
        toast.success("Details saved");
        router.refresh();
      }
    });

  const dirty = fn !== fullName || pn !== preferredName || mob !== mobile;

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="fn">Full name</Label>
        <Input
          id="fn"
          value={fn}
          maxLength={100}
          onChange={(e) => setFn(e.target.value)}
          placeholder="Your full name"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pn">Preferred name</Label>
        <Input
          id="pn"
          value={pn}
          maxLength={100}
          onChange={(e) => setPn(e.target.value)}
          placeholder="What should we call you?"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="mob">Mobile</Label>
        <Input
          id="mob"
          type="tel"
          value={mob}
          maxLength={20}
          onChange={(e) => setMob(e.target.value)}
          placeholder="04xx xxx xxx"
        />
      </div>
      <Button onClick={save} disabled={pending || !dirty} className="w-full">
        {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Save details
      </Button>
    </div>
  );
}

export function EmergencyContactForm({
  name,
  phone,
  relationship,
}: {
  name: string;
  phone: string;
  relationship: string;
}) {
  const [n, setN] = useState(name);
  const [p, setP] = useState(phone);
  const [r, setR] = useState(relationship);
  const [pending, start] = useTransition();
  const router = useRouter();

  // Re-sync from props after a server refresh so the dirty check stays accurate.
  useEffect(() => {
    setN(name);
    setP(phone);
    setR(relationship);
  }, [name, phone, relationship]);

  const save = () =>
    start(async () => {
      const res = await updateMyEmergencyContact({ name: n, phone: p, relationship: r });
      if (res.error) toast.error(res.error);
      else {
        toast.success("Emergency contact saved");
        router.refresh();
      }
    });

  const dirty = n !== name || p !== phone || r !== relationship;

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="ecn">Contact name</Label>
        <Input
          id="ecn"
          value={n}
          maxLength={100}
          onChange={(e) => setN(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="ecp">Phone</Label>
          <Input
            id="ecp"
            type="tel"
            value={p}
            maxLength={20}
            onChange={(e) => setP(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ecr">Relationship</Label>
          <Input
            id="ecr"
            value={r}
            maxLength={50}
            onChange={(e) => setR(e.target.value)}
            placeholder="e.g. Partner"
          />
        </div>
      </div>
      <Button onClick={save} disabled={pending || !dirty} className="w-full">
        {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Save emergency contact
      </Button>
    </div>
  );
}
