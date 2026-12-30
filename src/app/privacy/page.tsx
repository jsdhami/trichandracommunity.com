import { InfoPage } from "@/components/info-page";

export const metadata = {
  title: "Privacy Policy | Tri-Chandra Community",
  description: "Privacy policy explaining how Tri-Chandra Community handles information, cookies, and third-party advertising.",
};

export default function PrivacyPage() {
  return (
    <InfoPage
      title="Privacy Policy"
      description="How Tri-Chandra Community collects, uses, and protects information when you visit or contact us."
    >
      <h2>Information you submit</h2>
      <p>
        When you use our contact and contribution form, we collect your name, email address, contribution type, title,
        and message details solely so our editorial team can review your submission and follow up with you if needed.
        Please do not include sensitive personal, financial, or confidential information in your message.
      </p>
      <h2>How information is stored and used</h2>
      <p>
        Submitted messages are stored securely in our application database for editorial review and are not displayed
        publicly without approval. We do not sell, rent, or trade your personal contact information to third parties.
        Authorized administrators authenticate via Google OAuth to manage site content and review submissions.
      </p>
      <h2>Cookies and third-party advertising (Google AdSense)</h2>
      <p>
        We use Google AdSense to display advertisements that help support the ongoing hosting and maintenance of this
        free academic resource hub. Third-party vendors, including Google, use cookies to serve ads based on a
        user&apos;s prior visits to this website or other websites on the internet.
      </p>
      <p>
        Google&apos;s use of advertising cookies enables it and its partners to serve ads to our visitors based on
        their visit to this site and/or other sites on the internet. You may opt out of personalized advertising by
        visiting{" "}
        <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">
          Google Ads Settings
        </a>
        . You can also opt out of some third-party vendors&apos; uses of cookies for personalized advertising by
        visiting{" "}
        <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">
          aboutads.info
        </a>
        .
      </p>
      <h2>External links</h2>
      <p>
        Our pages link to external websites such as official university notices, Google Drive previews, DOI research
        references, and community support links. We are not responsible for the privacy practices or content of
        external websites, and we encourage you to review their privacy policies.
      </p>
      <h2>Contact us</h2>
      <p>
        If you have questions about this Privacy Policy or would like to request the removal of information you
        submitted, please email{" "}
        <a href="mailto:trichandracommunity@gmail.com">trichandracommunity@gmail.com</a>.
      </p>
    </InfoPage>
  );
}
