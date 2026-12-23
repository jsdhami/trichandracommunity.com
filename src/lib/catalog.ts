export type CatalogItem = {
  slug: string;
  title: string;
  summary: string;
  category: string;
  detail: string;
  updated: string;
};

export type CatalogSection = {
  title: string;
  description: string;
  items: CatalogItem[];
};

const item = (
  slug: string,
  title: string,
  summary: string,
  category: string,
  detail: string,
): CatalogItem => ({ slug, title, summary, category, detail, updated: "Updated recently" });

export const catalog: Record<string, CatalogSection> = {
  campuses: {
    title: "Campus directory",
    description: "Explore constituent and affiliated campuses across Tribhuvan University.",
    items: [
      item("tri-chandra-multiple-campus", "Tri-Chandra Multiple Campus", "Ghantaghar, Kathmandu · Constituent campus", "Campus", "One of Nepal's historic higher-education campuses, located in the heart of Kathmandu."),
      item("pulchowk-campus", "Pulchowk Campus", "Pulchowk, Lalitpur · Constituent campus", "Campus", "An engineering campus of Tribhuvan University based in Lalitpur."),
      item("patan-multiple-campus", "Patan Multiple Campus", "Patan Dhoka, Lalitpur · Constituent campus", "Campus", "A constituent campus serving students in the Kathmandu Valley."),
      item("maitri-campus", "Maitri Campus", "Kathmandu · Affiliated campus", "Campus", "An affiliated campus offering undergraduate academic programmes."),
    ],
  },
  programmes: {
    title: "Academic programmes",
    description: "Browse programmes and find the right academic path for your interests.",
    items: [
      item("bsc-csit", "BSc. Computer Science and Information Technology", "4 years · Institute of Science and Technology", "Bachelor's degree", "A four-year programme covering computer science, information technology, software development, and systems."),
      item("bachelor-of-business-studies", "Bachelor of Business Studies", "4 years · Faculty of Management", "Bachelor's degree", "An undergraduate programme focused on business, management, and organizational studies."),
      item("be-computer-engineering", "BE Computer Engineering", "4 years · Institute of Engineering", "Bachelor's degree", "An engineering programme combining computer hardware, software, and systems engineering."),
      item("bachelor-of-arts", "Bachelor of Arts", "4 years · Faculty of Humanities and Social Sciences", "Bachelor's degree", "A flexible undergraduate programme across humanities and social science disciplines."),
    ],
  },
  "study-materials": {
    title: "Study materials",
    description: "Find learning notes and study guides shared with the TU academic community.",
    items: [
      item("introduction-to-calculus", "Introduction to Calculus", "BSc CSIT · First semester · Study notes", "Study notes", "A study guide covering functions, limits, differentiation, and introductory integration."),
      item("digital-logic-design", "Digital Logic Design", "BE Computer · Second semester · Study notes", "Study notes", "Notes on number systems, Boolean algebra, logic gates, and combinational circuits."),
      item("microeconomics-complete-notes", "Microeconomics — Complete Notes", "BBS · First year · Study notes", "Study notes", "An introductory overview of consumer behaviour, markets, production, and pricing."),
    ],
  },
  "past-questions": {
    title: "Past examination questions",
    description: "Use previous examination papers to guide your revision and preparation.",
    items: [
      item("bsc-csit-mathematics-2080", "BSc CSIT Mathematics I — 2080", "BSc CSIT · First semester · Examination paper", "Past paper", "A previous first-semester mathematics examination paper for revision."),
      item("bbs-accounting-2079", "BBS Financial Accounting — 2079", "BBS · First year · Examination paper", "Past paper", "A previous financial accounting examination paper for revision."),
      item("be-computer-digital-logic-2080", "BE Computer Digital Logic — 2080", "BE Computer · Second semester · Examination paper", "Past paper", "A previous digital logic examination paper for practice."),
    ],
  },
  notices: {
    title: "University notices",
    description: "Keep up with academic announcements and important university updates.",
    items: [
      item("bsc-csit-examination-schedule", "Verify the current examination schedule", "Examinations · Student information", "Examination guidance", "Check your campus and the official university notice for confirmed examination dates and instructions."),
      item("semester-examination-form", "Confirm examination form deadlines", "Examinations · Student information", "Student reminder", "Students should verify current deadlines and eligibility through their campus administration."),
      item("tu-scholarship-applications", "Check official scholarship announcements", "Scholarships · Student opportunities", "Scholarship guidance", "Review official announcements for current scholarship eligibility, application requirements, and deadlines."),
    ],
  },
  scholarships: {
    title: "Scholarships",
    description: "Discover funding opportunities and check their requirements at the official source.",
    items: [
      item("tu-merit-scholarship", "TU merit scholarship information", "Undergraduate · Merit-based", "Scholarship", "Contact your campus administration to confirm current availability, criteria, and deadlines."),
      item("research-support-opportunity", "Student research support", "Research · Undergraduate and graduate", "Research support", "Ask the relevant department about active research support and application requirements."),
      item("international-study-funding", "International study funding resources", "Study abroad · Funding information", "Funding", "Explore official university and programme sources for current international funding calls."),
    ],
  },
  opportunities: {
    title: "Opportunities",
    description: "Explore research, internship, and career opportunities for students.",
    items: [
      item("student-research-opportunities", "Student research opportunities", "Research · Students and early-career researchers", "Research", "Check university departments and research centres for current calls and participation requirements."),
      item("campus-internship-resources", "Internship search resources", "Career · Internship guidance", "Career", "Start with your campus career services and verify internship details with the organization."),
      item("academic-workshops", "Academic workshops and training", "Learning · Skills development", "Workshop", "Look for workshops announced by departments, campuses, and verified academic partners."),
    ],
  },
  articles: {
    title: "Articles and guides",
    description: "Read practical academic guides and stories from the student community.",
    items: [
      item("how-to-plan-exam-revision", "How to plan your exam revision", "Study skills · 6 minute read", "Study skills", "Build a practical revision plan by breaking subjects into small, scheduled topics and reviewing actively."),
      item("getting-started-with-academic-research", "Getting started with academic research", "Research · 8 minute read", "Research", "A beginner-friendly overview of choosing a question, finding sources, and recording citations."),
      item("make-the-most-of-campus-life", "Making the most of campus life", "Student life · 5 minute read", "Student life", "Find academic support, meet your campus community, and make time for learning beyond lectures."),
    ],
  },
};

export function getCatalogItems(section?: string) {
  if (section) return catalog[section]?.items ?? [];
  return Object.entries(catalog).flatMap(([key, value]) =>
    value.items.map((entry) => ({ ...entry, section: key })),
  );
}

export function getCatalogItemsWithSection() {
  return Object.entries(catalog).flatMap(([section, content]) =>
    content.items.map((entry) => ({ ...entry, section })),
  );
}

export function getCatalogItem(section: string, slug: string) {
  return catalog[section]?.items.find((entry) => entry.slug === slug);
}
