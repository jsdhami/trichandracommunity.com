import { InfoPage } from "@/components/info-page";

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy" description="How this MVP handles information you choose to submit.">
      <h2>Information submitted through this site</h2>
      <p>The contribution form collects your name, email address, contribution type, title, and details so a submission can be reviewed and followed up. Do not include sensitive personal information.</p>
      <h2>Storage and publication</h2>
      <p>In this local MVP, submissions are stored in a server-side SQLite database and are not displayed publicly. The project does not currently provide student accounts or an automated publishing workflow. A production deployment must configure persistent database backups, appropriate access controls, a retention period, and a contact process.</p>
      <h2>Questions</h2>
      <p>For privacy questions about this project, contact <a href="mailto:hello@trichandracommunity.com">hello@trichandracommunity.com</a>.</p>
    </InfoPage>
  );
}
