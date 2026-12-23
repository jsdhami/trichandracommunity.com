import { InfoPage } from "@/components/info-page";
import Link from "next/link";

export default function AboutPage() {
  return (
    <InfoPage title="About the community" description="A shared place to explore academic information for Tribhuvan University students.">
      <h2>Learn. Explore. Research. Advance.</h2>
      <p>Tri-Chandra Community is an independent academic discovery project for students and the wider Tribhuvan University community. It brings campus profiles, programme guides, study resources, notices, and opportunities together in one place.</p>
      <h2>Community-led and reviewed</h2>
      <p>Students and educators can suggest corrections or share resources. Contributions are queued for editorial review and are not published automatically. Please verify time-sensitive details with the relevant campus or official university source.</p>
      <Link className="primary-button inline-button" href="/contribute">Contribute information</Link>
    </InfoPage>
  );
}
