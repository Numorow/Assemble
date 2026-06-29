"use client";

import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";

function icsStamp(iso: string): string {
  // YYYYMMDDTHHMMSSZ (UTC)
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function escapeText(s: string): string {
  return s.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
}

export function AddToCalendar({
  title,
  start,
  end,
  location,
  description,
}: {
  title: string;
  start: string;
  end: string;
  location?: string | null;
  description?: string | null;
}) {
  const download = () => {
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Assemble//Kyron//EN",
      "BEGIN:VEVENT",
      `UID:${start}-${title}@assemble.kyron`,
      `DTSTAMP:${icsStamp(new Date().toISOString())}`,
      `DTSTART:${icsStamp(start)}`,
      `DTEND:${icsStamp(end)}`,
      `SUMMARY:${escapeText(title)}`,
      location ? `LOCATION:${escapeText(location)}` : "",
      description ? `DESCRIPTION:${escapeText(description)}` : "",
      "END:VEVENT",
      "END:VCALENDAR",
    ].filter(Boolean);
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^\w]+/g, "-").toLowerCase()}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Button variant="outline" className="w-full" onClick={download}>
      <CalendarPlus className="mr-2 h-4 w-4" /> Add to calendar
    </Button>
  );
}
