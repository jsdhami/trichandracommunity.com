import { InfoPage } from "@/components/info-page";
import Link from "next/link";

export const metadata = {
  title: "About | Tri-Chandra Community",
  description: "Learn about Tri-Chandra Community, an independent academic resource hub for Tribhuvan University students.",
};

export default function AboutPage() {
  return (
    <InfoPage
      title="About the community"
      description="An independent academic resource hub built to help Tribhuvan University students learn, explore, and succeed."
    >
      <h2>Learn. Explore. Research. Advance.</h2>
      <p>
        Tri-Chandra Community is an independent academic discovery platform created for students, educators, and
        researchers connected with Tribhuvan University. It brings together campus profiles, course and programme
        guides, curated study notes, past examination questions, university notices, scholarships, opportunities,
        and practical academic articles in one organized, easy-to-navigate hub.
      </p>
      <h2>Our mission</h2>
      <p>
        Finding reliable academic information across multiple university offices, departments, and campuses can be
        time-consuming. Our mission is to make well-structured learning resources and guidance freely accessible in
        clear language, helping students focus on understanding their subjects, preparing effectively for
        examinations, and discovering research and career pathways.
      </p>
      <h2>Editorial standards and review</h2>
      <p>
        Every submission sent by students or educators is reviewed by our editorial team before it is published. We
        do not auto-publish user submissions. While we strive to keep all guides and notices accurate and current,
        students should always verify official examination schedules, admission deadlines, eligibility criteria, and
        fees directly with their campus administration or official Tribhuvan University publications.
      </p>
      <h2>Get involved</h2>
      <p>
        If you have original study notes, a past examination paper you are permitted to share, a campus update, or a
        correction to an existing page, we welcome your contribution through our contact page.
      </p>
      <Link className="primary-button inline-button" href="/contact">Contact &amp; contribute</Link>
    </InfoPage>
  );
}
