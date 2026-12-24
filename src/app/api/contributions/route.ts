import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createContribution } from "@/lib/contribution-store";

export const runtime = "nodejs";

const allowedTypes = new Set(["study-material", "past-question", "campus-information", "notice", "correction"]);

type ContributionInput = {
  name: string;
  email: string;
  type: string;
  title: string;
  details: string;
};

function readText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "A contribution object is required." }, { status: 400 });
  }

  const input = body as Record<keyof ContributionInput, unknown>;
  const contribution: ContributionInput = {
    name: readText(input.name),
    email: readText(input.email),
    type: readText(input.type),
    title: readText(input.title),
    details: readText(input.details),
  };
  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contribution.email);

  if (contribution.name.length < 2 || contribution.name.length > 80) {
    return NextResponse.json({ error: "Name must be between 2 and 80 characters." }, { status: 400 });
  }
  if (!emailIsValid || contribution.email.length > 254) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (!allowedTypes.has(contribution.type)) {
    return NextResponse.json({ error: "Choose a valid contribution type." }, { status: 400 });
  }
  if (contribution.title.length < 4 || contribution.title.length > 120) {
    return NextResponse.json({ error: "Title must be between 4 and 120 characters." }, { status: 400 });
  }
  if (contribution.details.length < 20 || contribution.details.length > 3000) {
    return NextResponse.json({ error: "Details must be between 20 and 3000 characters." }, { status: 400 });
  }

  const record = {
    id: randomUUID(),
    ...contribution,
    status: "pending-review" as const,
    submittedAt: new Date().toISOString(),
  };

  try {
    await createContribution(record);
  } catch (error) {
    console.error("Could not save community contribution.", error);
    return NextResponse.json({ error: "We could not save your contribution. Please try again later." }, { status: 500 });
  }

  return NextResponse.json({ message: "Thanks for contributing. Your submission is queued for editorial review." }, { status: 201 });
}
