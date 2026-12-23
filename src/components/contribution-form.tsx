"use client";

import { useState, type FormEvent } from "react";

export function ContributionForm() {
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");
    setMessage("");
    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      const response = await fetch("/api/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(formData)),
      });
      const payload = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) throw new Error(payload.error ?? "Your contribution could not be submitted.");
      setStatus("success");
      setMessage(payload.message ?? "Thank you. Your contribution is in the review queue.");
      form.reset();
    } catch (caught) {
      setStatus("error");
      setMessage(caught instanceof Error ? caught.message : "Your contribution could not be submitted.");
    }
  }

  return (
    <form className="contribution-form" onSubmit={submit}>
      <label>Your name<input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>
      <label>Email address<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
      <label>What are you sharing?
        <select name="type" required defaultValue="">
          <option value="" disabled>Select a contribution type</option>
          <option value="study-material">Study material</option>
          <option value="past-question">Past examination question</option>
          <option value="campus-information">Campus information</option>
          <option value="notice">Notice or opportunity</option>
          <option value="correction">Correction or feedback</option>
        </select>
      </label>
      <label>Title<input name="title" required minLength={4} maxLength={120} /></label>
      <label>Details<textarea name="details" required minLength={20} maxLength={3000} rows={6} placeholder="Include relevant course, year, campus, and source details. Please only share content you have permission to contribute." /></label>
      <p className="form-note">Submissions are queued for editorial review and are not published automatically.</p>
      <button className="primary-button" disabled={status === "submitting"}>{status === "submitting" ? "Submitting..." : "Submit for review"}</button>
      {message && <p className={status === "error" ? "form-error" : "form-success"} role="status">{message}</p>}
    </form>
  );
}
