"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  updateMyProfile,
  updateMyEmergencyContact,
} from "@/app/(employee)/app/actions";

export function ProfileForm({
  preferredName,
  mobile,
}: {
  preferredName: string;
  mobile: string;
}) {
  const [pn, setPn] = useState(preferredName);
  const [mob, setMob] = useState(mobile);
  const [pending, start] = useTransition();
  const router = useRouter();

  const save = () =>
    start(async () => {
      const res = await updateMyProfile({ preferredName: pn, mobile: mob });
      if (res.error) toast.error(res.error);
      else {
        toast.success("Details saved");
        router.refresh();
      }
    });

  const dirty = pn !== preferredName || mob !== mobile;

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="pn">Preferred name</Label>
        <Input id="pn" value={pn} onChange={(e) => setPn(e.target.value)} placeholder="What should we call you?" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="mob">Mobile</Label>
        <Input id="mob" type="tel" value={mob} onChange={(e) => setMob(e.target.value)} placeholder="04xx xxx xxx" />
      </div>
      <Button onClick={save} disabled={pending || !dirty} className="w-full">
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
        <Input id="ecn" value={n} onChange={(e) => setN(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="ecp">Phone</Label>
          <Input id="ecp" type="tel" value={p} onChange={(e) => setP(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ecr">Relationship</Label>
          <Input id="ecr" value={r} onChange={(e) => setR(e.target.value)} placeholder="e.g. Partner" />
        </div>
      </div>
      <Button onClick={save} disabled={pending || !dirty} className="w-full">
        Save emergency contact
      </Button>
    </div>
  );
}
