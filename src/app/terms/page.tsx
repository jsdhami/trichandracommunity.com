import { InfoPage } from "@/components/info-page";

export const metadata = {
  title: "Terms of Use | Tri-Chandra Community",
  description: "Terms and guidelines for using and contributing to Tri-Chandra Community.",
};

export default function TermsPage() {
  return (
    <InfoPage
      title="Terms of Use"
      description="Guidelines for using Tri-Chandra Community and contributing academic resources responsibly."
    >
      <h2>Academic information and accuracy</h2>
      <p>
        Content on Tri-Chandra Community is provided for educational discovery and general guidance. While our
        editorial team reviews published pages for clarity and accuracy, university schedules, syllabi, eligibility
        rules, fees, and deadlines can change without notice. Always confirm official details with your campus
        administration or Tribhuvan University before making academic or financial decisions.
      </p>
      <h2>Contributions and copyright</h2>
      <p>
        By submitting study notes, articles, images, or other materials, you confirm that you created the content or
        have clear permission to share it. Do not submit copyrighted textbooks, commercial publications, pirated
        material, or confidential documents. Whenever you reference third-party research or official notices, please
        include the original source so proper attribution can be given.
      </p>
      <h2>Editorial review</h2>
      <p>
        All submissions may be reviewed, edited for formatting or clarity, or declined at the discretion of the
        editorial team. Submitting a resource does not guarantee publication. If you believe any content on this site
        is inaccurate or infringes your copyright, please contact us immediately for review and removal.
      </p>
      <h2>Acceptable use and external links</h2>
      <p>
        You agree to use this website lawfully and not to disrupt its availability, abuse forms, or attempt
        unauthorized access to administrative systems. Links to third-party websites are provided for convenience and
        do not constitute endorsement of external content.
      </p>
      <h2>Contact</h2>
      <p>
        For questions about these Terms of Use or copyright notices, contact{" "}
        <a href="mailto:trichandracommunity@gmail.com">trichandracommunity@gmail.com</a>.
      </p>
    </InfoPage>
  );
}
