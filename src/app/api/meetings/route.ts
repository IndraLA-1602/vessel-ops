import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createMeetingMinutes, listMeetingMinutes } from "@/lib/db";
import { MeetingMinutesInput } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const yearParam = searchParams.get("year");
  const monthParam = searchParams.get("month");

  const year = yearParam && yearParam !== "all" ? Number(yearParam) : undefined;
  const month = monthParam && monthParam !== "all" ? Number(monthParam) : undefined;

  const items = listMeetingMinutes(year, month);
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["admin", "operator"]);
  if ("error" in auth) return auth.error;

  try {
    const body = (await req.json()) as Partial<MeetingMinutesInput>;
    if (!body.title?.trim()) {
      return NextResponse.json({ error: "Judul rapat wajib diisi." }, { status: 400 });
    }
    const created = createMeetingMinutes({
      review_year: Number(body.review_year) || 2026,
      review_month: Number(body.review_month) || 11,
      shipping_line: body.shipping_line?.trim() || "NYK LINE",
      company_name: body.company_name?.trim() || body.shipping_line?.trim() || "NYK Line Indonesia",
      title: body.title.trim(),
      meeting_date: body.meeting_date?.trim() || new Date().toISOString().slice(0, 10),
      meeting_day_label: body.meeting_day_label?.trim() || "",
      start_time: body.start_time?.trim() || "14:00 WIB",
      end_time: body.end_time?.trim() || "16:00 WIB",
      location: body.location?.trim() || "Limousin Meeting Room, Branch Jakarta",
      discussion_topic: body.discussion_topic?.trim() || body.title.trim(),
      attendees: Array.isArray(body.attendees) ? body.attendees : [],
      sections: Array.isArray(body.sections) ? body.sections : [],
      doc_photos: Array.isArray(body.doc_photos) ? body.doc_photos : [],
      attachment_photos: Array.isArray(body.attachment_photos) ? body.attachment_photos : [],
      status: body.status === "DRAFT" ? "DRAFT" : "FINAL",
    });
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat notulensi rapat." },
      { status: 500 }
    );
  }
}
