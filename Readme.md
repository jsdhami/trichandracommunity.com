# Tri-Chandra Community

### The Academic Resource Hub for Tribhuvan University Students

**Learn. Explore. Research. Advance.**

Tri-Chandra Community is a comprehensive academic resource and information platform designed for students, researchers, teachers, and academic communities associated with **Tribhuvan University (TU), Nepal**.

The platform aims to centralize academic resources, campus information, study materials, past examination questions, university notices, scholarships, research opportunities, and educational articles in one accessible digital ecosystem.

Rather than navigating multiple websites and scattered social media posts, students can use Tri-Chandra Community to discover academic information, explore campuses and programmes, and access relevant educational resources.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Vision and Mission](#2-vision-and-mission)
3. [Objectives](#3-objectives)
4. [Target Audience](#4-target-audience)
5. [Core Features](#5-core-features)
6. [Campus Directory](#6-campus-directory)
7. [Academic Programme Directory](#7-academic-programme-directory)
8. [Study Materials and Resources](#8-study-materials-and-resources)
9. [Past Examination Questions](#9-past-examination-questions)
10. [Notices and Announcements](#10-notices-and-announcements)
11. [Scholarships and Opportunities](#11-scholarships-and-opportunities)
12. [Articles and Academic Publications](#12-articles-and-academic-publications)
13. [Search and Discovery](#13-search-and-discovery)
14. [User Roles and Administration](#14-user-roles-and-administration)
15. [Technology Stack](#15-technology-stack)
16. [System Architecture](#16-system-architecture)
17. [Database Design](#17-database-design)
18. [Project Structure](#18-project-structure)
19. [Design and User Experience](#19-design-and-user-experience)
20. [SEO and Digital Visibility](#20-seo-and-digital-visibility)
21. [Security and Data Management](#21-security-and-data-management)
22. [Monetization Strategy](#22-monetization-strategy)
23. [Installation and Local Development](#23-installation-and-local-development)
24. [Environment Configuration](#24-environment-configuration)
25. [Database Setup](#25-database-setup)
26. [Development Workflow](#26-development-workflow)
27. [Deployment](#27-deployment)
28. [Development Roadmap](#28-development-roadmap)
29. [Future Enhancements](#29-future-enhancements)
30. [Content and Copyright Policy](#30-content-and-copyright-policy)
31. [Contributing](#31-contributing)
32. [License](#32-license)
33. [Contact and Project Information](#33-contact-and-project-information)

---

## 1. Project Overview

| Attribute | Description |
|---|---|
| Project Name | Tri-Chandra Community |
| Website | `https://trichandracommunity.com` |
| Platform Type | Academic Information and Resource Platform |
| Primary Institution | Tribhuvan University, Nepal |
| Target Market | TU students and academic communities |
| Languages | English and Nepali |
| Frontend | Next.js |
| Backend | Next.js server-side architecture |
| Database | SQLite (`better-sqlite3`) |
| ORM | None; parameterized SQL with additive schema migrations |
| Authentication | Shared admin password and signed server-side session |
| File Storage | Google Drive API with independently authorized accounts |
| Hosting | Vercel or another suitable hosting provider |
| Source Code | GitHub |
| Project Status | Under Development |

Tri-Chandra Community will provide a centralized platform for discovering, organizing, publishing, and accessing academic information related to Tribhuvan University.

The platform will support both public visitors and authorized content administrators.

### Platform Philosophy

**One university. Multiple disciplines. Countless opportunities. One academic platform.**

---

## 2. Vision and Mission

### Vision

To become a comprehensive digital academic ecosystem for Tribhuvan University, connecting students with educational resources, campuses, academic programmes, research, and opportunities.

### Mission

- Centralize academic information related to Tribhuvan University.
- Improve access to educational resources.
- Promote academic collaboration and research.
- Make campus and programme information accessible.
- Connect students with scholarships, internships, and career opportunities.
- Support digital learning and academic development.
- Build an organized and reliable academic information ecosystem.

---

## 3. Objectives

Tri-Chandra Community aims to:

1. Establish a centralized academic resource repository for TU students.
2. Develop a searchable directory of constituent and affiliated campuses.
3. Organize academic programmes, faculties, departments, and subjects.
4. Provide access to study materials and past examination questions.
5. Publish verified university notices and academic announcements.
6. Share scholarship, fellowship, internship, and research opportunities.
7. Publish educational articles and academic guides.
8. Improve the discoverability of academic information through search engines.
9. Encourage student participation and academic contributions.
10. Develop a scalable platform that can accommodate future academic services.

---

## 4. Target Audience

The platform primarily serves:

- Bachelor's students (BA, BSc, BBS, BEd, BBA, BIM, and other programmes).
- Master's students (MA, MSc, MBS, MEd, and other programmes).
- MPhil and PhD scholars.
- Research students and early-career researchers.
- University teachers and academic professionals.
- Students preparing for university examinations.
- Students searching for scholarships and academic opportunities.
- Prospective students exploring TU campuses and programmes.

---

## 5. Core Features

The website will consist of the following major modules.

| Module | Description |
|---|---|
| Campus Directory | Discover TU constituent and affiliated campuses. |
| Academic Programmes | Explore faculties, programmes, and degrees. |
| Departments and Subjects | Browse departments and academic subjects. |
| Study Materials | Access notes, books, presentations, and PDFs. |
| Past Questions | Browse previous TU examination questions. |
| Notices | Read university and campus announcements. |
| Results | Access result-related information and official links. |
| Scholarships | Discover financial support opportunities. |
| Opportunities | Find internships, fellowships, and research opportunities. |
| Articles | Read academic and educational publications. |
| Search | Search across the platform. |
| Admin Dashboard | Manage the entire platform through a CMS. |

---

## 6. Campus Directory

The Campus Directory will serve as a central database of campuses affiliated with or operated by Tribhuvan University.

Students will be able to discover campuses and explore their academic offerings.

### Campus Categories

- Constituent campuses
- Community campuses
- Private affiliated campuses
- Other recognized TU-affiliated institutions, where applicable

### Campus Profile

Each campus will have a dedicated profile containing:

- Campus name
- Campus logo
- Campus photographs
- Campus description
- Campus identification information
- Campus category
- Province
- District
- Municipality
- Physical address
- Contact information
- Official website
- Official social media links
- Establishment information
- Faculties and institutes
- Available academic programmes
- Departments
- Academic facilities
- Laboratories
- Libraries
- Research centres
- Campus notices
- Related academic resources

### Campus Search and Filters

Users can discover campuses using:

- Campus name
- Province
- District
- Campus category
- Faculty or institute
- Academic programme
- Degree level
- Subject

### Campus Detail Page

Example:

`/campuses/tri-chandra-multiple-campus`

The campus page will display its profile, academic programmes, departments, notices, facilities, and related resources.

### Campus Data Verification

Campus information should come from official university or campus sources whenever possible. Administrators should review submitted updates before publication.

---

## 7. Academic Programme Directory

The Academic Programme Directory will organize TU academic programmes according to their institutional and academic hierarchy.

### Academic Hierarchy

**University → Faculty / Institute → Programme → Campus → Department → Year / Semester → Subject**

### Programme Information

Each programme may include:

- Programme name
- Degree level
- Faculty or institute
- Duration
- Annual or semester system
- Admission information
- Eligibility criteria
- Curriculum
- Syllabus
- Associated campuses
- Departments
- Subjects
- Examination resources

### Example Categories

- Science and Technology
- Humanities and Social Sciences
- Management
- Education
- Law
- Engineering
- Medicine
- Agriculture and Animal Science
- Forestry

These categories should follow the university's official institutional structure.

### Suggested Routes

- `/programs`
- `/programs/bsc`
- `/programs/bsc-physics`
- `/programs/msc-physics`

---

## 8. Study Materials and Resources

The Study Materials module will provide organized access to academic learning resources.

### Resource Types

- Lecture notes
- PDF documents
- Textbooks and legally distributable reading materials
- Presentation slides
- Laboratory manuals
- Practical reports and guidelines
- Syllabus documents
- Reference materials
- Educational videos
- Research papers and open-access publications

### Resource Metadata

Every resource should contain:

- Title
- Description
- Subject
- Programme
- Year or semester
- Campus, where relevant
- Faculty or institute
- Resource category
- File type
- File size
- Author or contributor
- Source
- Upload date
- Last updated date
- Download link
- Publication status

### Resource Filtering

Students should be able to filter resources by programme, subject, academic year, semester, and resource type.

### Suggested Routes

- `/study-materials`
- `/study-materials/[slug]`
- `/subjects/[slug]/resources`

---

## 9. Past Examination Questions

This module will organize previous Tribhuvan University examination questions.

### Features

- Year-wise question papers
- Subject-wise question papers
- Programme-wise question papers
- Faculty-wise organization
- Annual examination questions
- Semester examination questions
- Model questions
- Examination preparation resources

### Question Paper Metadata

- Question paper title
- Programme
- Subject
- Course code
- Academic year
- Examination year
- Examination type
- Full marks
- Examination duration
- PDF document
- Source
- Verification status

### Suggested Routes

- `/past-questions`
- `/past-questions/[slug]`
- `/past-questions/bsc`
- `/past-questions/bsc/physics`

The platform should clearly distinguish official question papers from community-submitted or model questions.

---

## 10. Notices and Announcements

The Notices module will centralize important academic announcements.

### Notice Categories

- Tribhuvan University notices
- Examination notices
- Admission notices
- Result announcements
- Academic calendar
- Scholarship announcements
- Faculty and institute notices
- Campus-specific notices
- Examination form deadlines
- Registration information
- Administrative announcements

### Notice Metadata

- Notice title
- Notice description
- Issuing authority
- Publication date
- Deadline
- Category
- Related campus
- Related faculty
- Original source URL
- Attached documents
- Verification status

### Notice Features

- Latest notices
- Important notices
- Deadline highlighting
- Category filters
- Search
- Source attribution
- Archived notices

The platform should link to the original official notice whenever available.

---

## 11. Scholarships and Opportunities

Tri-Chandra Community will help students discover educational, research, and professional opportunities.

### Scholarships

- Undergraduate scholarships
- Postgraduate scholarships
- Research scholarships
- Government scholarships
- International scholarships
- University scholarships
- Need-based financial support
- Merit-based scholarships

### Opportunities

- Research internships
- Academic fellowships
- Training programmes
- Workshops
- Conferences
- Research assistantships
- Graduate programmes
- International exchange programmes
- Volunteer opportunities
- Job opportunities relevant to graduates

### Opportunity Metadata

- Opportunity title
- Organization
- Country
- Location
- Eligibility
- Academic level
- Field of study
- Funding information
- Application deadline
- Required documents
- Application procedure
- Official application link
- Publication date
- Last updated date
- Verification status

### Suggested Routes

- `/scholarships`
- `/scholarships/[slug]`
- `/opportunities`
- `/opportunities/[slug]`

---

## 12. Articles and Academic Publications

The Articles module will provide educational and academic content.

### Article Categories

- Academic updates
- Examination preparation
- Research and innovation
- Science and technology
- Career guidance
- University information
- Educational resources
- Research methodology
- Student experiences
- Academic opportunities

### Article Features

- Rich-text editor
- Featured image
- Article categories
- Tags
- Author profile
- Publication date
- Updated date
- SEO title
- SEO description
- Social sharing metadata
- Related articles
- References and source links

### Article Publishing Workflow

1. Author creates a draft.
2. Editor reviews the content.
3. Administrator approves the article.
4. The article gets published.
5. Search engines can index the published page.

### Publishing Status

- Draft
- In Review
- Scheduled
- Published
- Archived

### Suggested Routes

- `/articles`
- `/articles/[slug]`
- `/categories/[slug]`

---

## 13. Search and Discovery

The search system will help users find academic information across the platform.

### Searchable Content

- Campuses
- Academic programmes
- Departments
- Subjects
- Study materials
- Past questions
- Notices
- Scholarships
- Opportunities
- Articles

### Search Features

- Global search
- Category filters
- Programme filters
- Subject filters
- Campus filters
- Date filters
- Relevance-based sorting
- Recent searches, if user accounts are introduced
- Search suggestions

The current implementation uses indexed SQLite fields and application-level search; a separate search service can be introduced if scale requires it.

---

## 14. User Roles and Administration

Tri-Chandra Community will use a role-based access control system.

### User Roles

| Role | Permissions |
|---|---|
| Super Admin | Full platform control and user management. |
| Administrator | Manage content, users, and platform settings. |
| Editor | Review, edit, approve, and publish content. |
| Author | Create and manage assigned articles. |
| Contributor | Submit resources and content for review. |

### Admin Dashboard

The administration dashboard will provide an overview of platform activity.

### Dashboard Modules

1. Overview
2. Campus Management
3. Programme Management
4. Faculty and Institute Management
5. Department Management
6. Subject Management
7. Study Material Management
8. Past Question Management
9. Notice Management
10. Scholarship Management
11. Opportunity Management
12. Article Management
13. Media Library
14. User Management
15. SEO Management
16. Website Settings
17. Audit Logs

### Content Management Features

Administrators should be able to:

- Create content.
- Edit existing content.
- Delete or archive content.
- Upload images and documents.
- Assign categories and tags.
- Manage publication status.
- Schedule publications.
- Review submissions.
- Manage featured content.
- Manage SEO metadata.

### Admin Route

`/admin`

All administrative operations must enforce server-side authentication and authorization.

---

## 15. Technology Stack

The current application uses the existing Next.js full-stack architecture.

### Frontend

| Technology | Purpose |
|---|---|
| Next.js | Full-stack React framework |
| React | User interface |
| TypeScript | Static typing |
| CSS | Responsive styling and design system |
| Lucide React | Icons |

### Backend

| Technology | Purpose |
|---|---|
| Next.js Route Handlers | API endpoints |
| Next.js Route Handlers | API endpoints and server-side mutations |
| Shared admin session | Authentication |
| Server-side validation | Input and upload validation |
| `googleapis` | Google OAuth and Drive API |

### Database and Storage

| Technology | Purpose |
|---|---|
| SQLite (`better-sqlite3`) | Application data and file metadata |
| Google Drive | Image and PDF object storage |
| AES-256-GCM | Encryption for OAuth refresh tokens at rest |

### Additional Tools

| Technology | Purpose |
|---|---|
| Git | Version control |
| GitHub | Source code hosting |
| Vercel | Deployment |
| TipTap | Rich-text editor |
| Google Drive viewer | Embedded PDF preview |
| Google Search Console | Search performance monitoring |

### Technology Selection Rationale

- Next.js supports frontend rendering and backend application logic in one project.
- TypeScript improves code reliability and maintainability.
- SQLite and additive migrations preserve the existing application data.
- Google Drive accounts are authorized independently and are never treated as pooled storage.
- The database stores file metadata and Drive references, not file binaries.
- A production deployment must provide persistent storage for the SQLite database and protect server-only OAuth secrets.

---

## 16. System Architecture

The current application follows a modular full-stack architecture.

```text
                    STUDENTS / VISITORS
                            |
                            v
                    NEXT.JS FRONTEND
                            |
                +-----------+-----------+
                |                       |
                v                       v
          PUBLIC PAGES             ADMIN PANEL
                |                       |
                +-----------+-----------+
                            |
                            v
                   NEXT.JS SERVER
                            |
              +-------------+-------------+
              |                           |
              v                           v
       ADMIN SESSION                API VALIDATION
              |                           |
              +-------------+-------------+
                            |
               +------------+------------+
               |                         |
               v                         v
        SQLITE METADATA          GOOGLE DRIVE API
        AND REFERENCES       account-specific files

                  |
                  v
             VERCEL HOSTING
```

### Architectural Principles

- Modular application design
- Reusable components
- Server-side data access
- Centralized validation
- Role-based authorization
- Secure file management
- Scalable database structure
- SEO-friendly page rendering

---

## 17. Database Design

The current application stores catalog data, submissions, Drive account metadata, and file references in SQLite. File contents remain in the Google Drive account recorded for each file.

### Core Database Models

| Model | Description |
|---|---|
| User | Registered users and administrators. |
| Role | User roles and permissions. |
| Campus | Campus information. |
| CampusType | Campus classification. |
| Faculty | University faculties. |
| Institute | University institutes. |
| Programme | Academic programmes. |
| CampusProgramme | Programmes offered by campuses. |
| Department | Academic departments. |
| Subject | Academic subjects. |
| AcademicLevel | Year or semester information. |
| Category | Content categories. |
| Tag | Content tags. |
| Article | Educational and academic articles. |
| StudyMaterial | Study resources and documents. |
| PastQuestion | Previous examination papers. |
| Notice | University and campus announcements. |
| Scholarship | Scholarship information. |
| Opportunity | Academic and professional opportunities. |
| Media | Uploaded images and documents. |
| AuditLog | Administrative activity records. |

### Academic Relationship Structure

```text
Tribhuvan University
        |
        +--- Faculty / Institute
        |         |
        |         +--- Programme
        |                 |
        |                 +--- Subject
        |                         |
        |                         +--- Study Materials
        |                         +--- Past Questions
        |
        +--- Campus
                  |
                  +--- Departments
                  |
                  +--- Offered Programmes
                  |
                  +--- Campus Notices
                  |
                  +--- Facilities
```

### Important Database Considerations

- Use unique slugs for public pages.
- Add indexes to frequently queried fields.
- Use relational constraints for academic entities.
- Store publication and update timestamps.
- Maintain source and verification metadata.
- Use soft deletion where appropriate.
- Track administrative changes through audit logs.
- Use pagination for large datasets.

The database should support many-to-many relationships between campuses and programmes because multiple campuses may offer the same programme.

---

## 18. Project Structure

Suggested application structure:

```text
tu-scholar/
│
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
│
├── public/
│   ├── images/
│   ├── icons/
│   └── fonts/
│
├── src/
│   │
│   ├── app/
│   │   │
│   │   ├── (public)/
│   │   │   ├── page.tsx
│   │   │   ├── campuses/
│   │   │   ├── programs/
│   │   │   ├── subjects/
│   │   │   ├── study-materials/
│   │   │   ├── past-questions/
│   │   │   ├── notices/
│   │   │   ├── results/
│   │   │   ├── scholarships/
│   │   │   ├── opportunities/
│   │   │   ├── articles/
│   │   │   ├── about/
│   │   │   └── contact/
│   │   │
│   │   ├── admin/
│   │   │   ├── login/
│   │   │   ├── dashboard/
│   │   │   ├── campuses/
│   │   │   ├── programs/
│   │   │   ├── faculties/
│   │   │   ├── departments/
│   │   │   ├── subjects/
│   │   │   ├── materials/
│   │   │   ├── questions/
│   │   │   ├── notices/
│   │   │   ├── scholarships/
│   │   │   ├── opportunities/
│   │   │   ├── articles/
│   │   │   ├── media/
│   │   │   ├── users/
│   │   │   └── settings/
│   │   │
│   │   ├── api/
│   │   ├── sitemap.ts
│   │   ├── robots.ts
│   │   ├── layout.tsx
│   │   └── globals.css
│   │
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── homepage/
│   │   ├── campuses/
│   │   ├── programs/
│   │   ├── articles/
│   │   ├── resources/
│   │   └── admin/
│   │
│   ├── lib/
│   │   ├── db.ts
│   │   ├── auth.ts
│   │   ├── permissions.ts
│   │   ├── storage.ts
│   │   ├── seo.ts
│   │   └── validation.ts
│   │
│   ├── actions/
│   ├── hooks/
│   ├── types/
│   └── middleware.ts
│
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
├── tsconfig.json
├── README.md
└── LICENSE
```

The structure may evolve as the application grows. Keep domain-specific logic modular and avoid placing all application functionality in a single component or route.

---

## 19. Design and User Experience

Tri-Chandra Community should offer a clean, professional, accessible, and responsive interface.

### Brand Identity

**Brand Name:** Tri-Chandra Community

**Tagline:** Learn. Explore. Research. Advance.

**Brand Positioning:** The Academic Resource Hub for Tribhuvan University Students.

### Suggested Colour Palette

| Colour | Hex Code | Usage |
|---|---|---|
| Navy Blue | `#142B4A` | Primary brand colour |
| Academic Blue | `#2563EB` | Primary actions and links |
| Gold | `#D9A441` | Accent colour |
| White | `#FFFFFF` | Main background |
| Light Grey | `#F5F7FA` | Secondary backgrounds |
| Dark Grey | `#1F2937` | Primary text |

### User Interface Requirements

- Responsive desktop, tablet, and mobile layouts.
- Simple navigation.
- Accessible typography.
- Consistent spacing.
- Reusable interface components.
- Clear content hierarchy.
- Fast-loading pages.
- Accessible forms and navigation.
- Meaningful loading and error states.

### Homepage Sections

1. Header and navigation.
2. Hero section with global search.
3. Latest university notices.
4. Explore campuses.
5. Popular academic programmes.
6. Study materials.
7. Past examination questions.
8. Latest scholarships.
9. Research and career opportunities.
10. Featured academic articles.
11. Footer with important links.

---

## 20. SEO and Digital Visibility

Search engine optimization will help students discover academic resources through Google and other search engines.

### SEO Implementation

- Next.js Metadata API.
- Dynamic page titles and descriptions.
- Canonical URLs.
- Open Graph metadata.
- Twitter/X card metadata.
- XML sitemap.
- Robots.txt.
- Structured data.
- Breadcrumb navigation.
- Optimized images.
- Semantic HTML.
- Internal linking.

### Structured Data

Where appropriate, implement:

- Article
- BlogPosting
- BreadcrumbList
- Organization
- EducationalOrganization, where the information and entity relationship support it.

### Search Engine Integration

- Google Search Console
- Google Analytics or a privacy-conscious analytics alternative
- Google AdSense, subject to approval and policy compliance

### SEO-Friendly URL Examples

```text
/campuses/tri-chandra-multiple-campus
/programs/bsc
/subjects/physics
/study-materials/quantum-mechanics-notes
/past-questions/bsc-physics-2082
/notices/tu-examination-notice
/scholarships/international-research-scholarship
/articles/how-to-write-a-research-paper
```

---

## 21. Security and Data Management

Security is essential because the platform will manage users, documents, administrative operations, and academic information.

### Authentication

- Secure login.
- Password hashing.
- Session management.
- Protected administrative routes.
- Secure password reset.
- Optional Google OAuth integration.

### Authorization

Use role-based access control (RBAC).

Every sensitive operation must verify the user's permissions on the server.

### Input Validation

Use Zod to validate:

- Form submissions.
- API requests.
- File metadata.
- User information.
- Content creation and updates.

### File Security

- Restrict allowed file types.
- Validate file size.
- Validate MIME type.
- Generate unique filenames.
- Restrict upload permissions.
- Avoid exposing storage service secrets.
- Record file metadata.
- Scan uploaded files when suitable infrastructure becomes available.

### Database Security

- Keep database credentials server-side.
- Use environment variables.
- Apply appropriate access policies.
- Use database backups.
- Protect administrative operations.
- Maintain audit logs.

### Privacy

- Collect only necessary user information.
- Explain how user information is used.
- Protect personal information.
- Provide an appropriate privacy policy.
- Establish a data retention policy.

---

## 22. Monetization Strategy

Tri-Chandra Community may generate revenue through relevant educational services and partnerships while maintaining the usefulness and credibility of the platform.

### Potential Revenue Streams

1. Google AdSense and other suitable advertising networks.
2. Sponsored educational content.
3. Monthly institutional partnerships.
4. Educational platform partnerships.
5. University and college promotional campaigns.
6. Sponsored workshops and training programmes.
7. Relevant educational product promotions.
8. Premium academic services in the future.

### Partnership Opportunities

Potential partners include:

- Educational consultancies.
- Training institutes.
- Online learning platforms.
- Test preparation centres.
- Academic publishers.
- Research organizations.
- Student-focused technology services.

### Advertising Principles

- Clearly label sponsored content.
- Maintain editorial independence.
- Avoid misleading educational claims.
- Protect student privacy.
- Keep advertisements relevant to the audience.
- Avoid intrusive advertising.

Monetization should follow the applicable advertising platform policies and hosting provider terms.

---

## 23. Installation and Local Development

### Prerequisites

Install the following tools:

- Node.js (LTS version)
- npm
- Code editor such as Visual Studio Code

### Install Dependencies

```bash
npm install
```

### Configure Environment Variables

Copy `.env.example` to `.env.local` and set a strong admin password and session secret:

```bash
cp .env.example .env.local
```

The SQLite database and additive schema migrations are initialized automatically when the app starts. Google Drive credentials are optional for browsing the site; configure them as described in the **CMS and Google Drive** section to enable real uploads and account connections.

### Start Development Server

```bash
npm run dev
```

Open:

`http://localhost:3000`

---

## 24. Environment Configuration

Set these server-only variables in `.env.local` as needed:

```env
# Admin authentication
# The single Google account with full owner permissions
ADMIN_SUPERADMIN_EMAIL=owner@example.com
ADMIN_SESSION_SECRET=
# Deprecated bootstrap list for existing installs
ADMIN_GOOGLE_EMAILS=

# Google OAuth for admin sign-in and Drive storage
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/api/admin/drive/callback
GOOGLE_ADMIN_REDIRECT_URI=http://localhost:3000/api/admin/auth/google/callback
GOOGLE_TOKEN_ENCRYPTION_KEY=

# Optional absolute SQLite path
# DATABASE_PATH=
```

### Important Security Rules

- Never commit `.env.local`.
- Never expose Google OAuth secrets, the token-encryption key, or refresh tokens to client-side code.
- Set `ADMIN_SUPERADMIN_EMAIL` to the one verified Google account that owns the site. Admin sign-in is Google-only; there is no shared-password login.
- Remove any old `ADMIN_PASSWORD` entry from `.env.local`; password-based admin login and sessions are no longer supported.
- The owner can add and disable Google editor accounts in `/admin`. Editors can manage content, images, and PDFs, but cannot connect or configure Drive storage or manage other editors.
- `ADMIN_GOOGLE_EMAILS` is a deprecated migration setting: if `ADMIN_SUPERADMIN_EMAIL` is unset, its first valid address becomes the owner; remaining addresses are imported once as editors. Before removing the legacy setting, set `ADMIN_SUPERADMIN_EMAIL` to that owner address, then manage editor access in the dashboard.
- Register both callback URLs with the Google OAuth web client.
- Use a unique admin session secret with at least 32 characters.
- Back up the encryption key securely; losing it requires reconnecting each Drive account.
- Configure production secrets through the hosting provider's environment settings.

---

## 25. Database Setup

The application uses SQLite through `better-sqlite3`. Tables and additive migrations are initialized by `src/lib/database.ts` on first database access. The default database path is `.local-data/trichandra.sqlite`; set `DATABASE_PATH` to an absolute path to use a different persistent location.

### Database Design Principles

- Maintain normalized relational data.
- Use foreign keys.
- Define unique constraints.
- Add appropriate indexes.
- Avoid unnecessary duplication.
- Track creation and modification timestamps.
- Use migrations to manage schema changes.

---

## 26. Development Workflow

The project will follow a structured development process.

### Development Stages

**Stage 1: Foundation**

- Initialize Next.js.
- Configure TypeScript.
- Establish the responsive CSS design system.
- Establish the design system.
- Create shared layout components.
- Build navigation and footer.

**Stage 2: Public Website**

- Develop homepage.
- Develop campus directory.
- Develop academic programme directory.
- Develop study material pages.
- Develop past question pages.
- Develop notice and opportunity pages.

**Stage 3: Backend and Database**

- Initialize SQLite and its additive schema migrations.
- Define and index database tables.
- Implement parameterized database queries.
- Develop server-side validation.
- Implement API endpoints.

**Stage 4: Authentication and Administration**

- Configure the shared admin session.
- Develop admin dashboard.
- Implement content management.
- Implement account-authorized Google Drive media uploads.

**Stage 5: Search and SEO**

- Implement global search.
- Add filters and pagination.
- Configure metadata.
- Generate sitemap.
- Add structured data.

**Stage 6: Testing and Deployment**

- Test user workflows.
- Test administrative permissions.
- Test file uploads.
- Test responsive layouts.
- Review security.
- Deploy the production application.

---

## 27. Deployment

Deploy to a Node.js host with persistent local storage, or adapt the database layer before using a serverless host. The SQLite database must remain writable and persistent across restarts.

### Deployment Steps

1. Push the project to GitHub.
2. Select a Node.js host with persistent storage for the SQLite database.
3. Configure the production environment variables, including admin session settings and Google OAuth credentials.
4. Configure the exact HTTPS Google OAuth callback URL.
5. Deploy the application with `npm run build` and `npm run start`.
6. Confirm the database path is persistent and backed up.
7. Test admin login, OAuth connection, uploads, previews, replacement, and deletion.
8. Connect the custom domain.
9. Configure Google Search Console.

### Production Environment

```text
Source Repository
       |
       v
Persistent Node.js Host
       |
       +--- Next.js Frontend
       |
       +--- Server-side Application
       |
       +--- API Routes
       |
       +--- SQLite database on persistent storage
       |
       +--- Google Drive API / independently authorized accounts
```

### Hosting Considerations

SQLite is intended for local development or a single persistent application server. Do not deploy this database to ephemeral storage or assume it is shared between serverless instances. Google Drive accounts remain separate and subject to their own quotas and policies.

Before commercial monetization, select a hosting plan that explicitly supports commercial use. Review current hosting and Google API terms, pricing, and usage limits.

The custom domain `trichandracommunity.com` also requires domain registration and renewal.

---

## 28. Development Roadmap

The following roadmap prioritizes a usable academic platform before introducing advanced services.

| Phase | Development | Priority |
|---|---|---|
| Phase 1 | Project setup and design system | High |
| Phase 2 | Homepage and public navigation | High |
| Phase 3 | Campus Directory | High |
| Phase 4 | Programme and Subject Directory | High |
| Phase 5 | Admin Dashboard and Authentication | High |
| Phase 6 | Study Materials and Past Questions | High |
| Phase 7 | Notices and Announcements | High |
| Phase 8 | Articles and Content Management | High |
| Phase 9 | Scholarships and Opportunities | Medium |
| Phase 10 | Search and SEO | High |
| Phase 11 | Analytics and Monetization | Medium |
| Phase 12 | Advanced student services | Future |

### Minimum Viable Product (MVP)

The first public release should include:

- Homepage
- Campus Directory
- Campus Profile Pages
- Academic Programme Directory
- Subject Directory
- Study Materials
- Past Examination Questions
- TU Notices
- Articles
- Admin Dashboard
- Authentication
- PDF and image uploads
- Search and filtering
- Basic SEO

---

## 29. Future Enhancements

After establishing the core platform, Tri-Chandra Community may introduce additional features.

### Student Accounts

- Student registration.
- Personal dashboard.
- Saved resources.
- Bookmarked articles.
- Saved campuses and programmes.
- Personalized notifications.

### Campus Representative System

Allow authorized campus representatives to submit:

- Campus profile updates.
- Department information.
- Programme updates.
- Campus notices.
- Academic events.

All submissions should pass an editorial review process.

### Academic Community

- Student discussion forums.
- Research collaboration spaces.
- Academic question and answer sections.
- Student project showcases.
- Researcher profiles.
- Academic event announcements.

### Learning Management Features

- Online quizzes.
- Practice examinations.
- MCQ repositories.
- Progress tracking.
- Subject-based learning modules.
- Interactive learning resources.

### Advanced Research Features

- Research paper directory.
- Conference database.
- Research funding opportunities.
- Research project directory.
- Academic publication profiles.
- Research collaboration announcements.

### Mobile Application

A future mobile application may provide:

- Mobile access to resources.
- Push notifications.
- Bookmarks.
- Personalized content.
- Offline document access.

---

## 30. Content and Copyright Policy

Tri-Chandra Community aims to maintain accurate, credible, and responsible academic information.

### Content Guidelines

- Prefer official university and campus sources.
- Verify important academic announcements.
- Include original source links.
- Clearly identify community-submitted content.
- Display publication and update dates.
- Correct inaccurate information promptly.
- Respect the intellectual property rights of authors and publishers.

### Copyright

The platform should only host materials it has permission to distribute, materials supplied by authorized contributors, and resources whose licences permit redistribution.

For third-party resources, link to the original source whenever possible.

Do not distribute copyrighted textbooks, commercial publications, or examination materials without appropriate authorization.

### Editorial Standards

All published content should be:

- Relevant to the TU academic community.
- Factually checked.
- Properly attributed.
- Written in clear language.
- Free from misleading claims.
- Reviewed according to the publication workflow.

---

## 31. Contributing

Contributions from developers, students, researchers, teachers, and academic communities are welcome.

### Contribution Areas

- Frontend development.
- Backend development.
- UI/UX design.
- Database architecture.
- Campus information collection.
- Academic resource organization.
- Content writing.
- Documentation.
- Testing.
- SEO.
- Research and educational content.

### Development Contribution Workflow

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Test your implementation.
5. Commit your changes.
6. Push the branch.
7. Submit a pull request.

Example:

```bash
git checkout -b feature/campus-directory

git add .

git commit -m "Add campus directory module"

git push origin feature/campus-directory
```

### Contribution Principles

- Follow the existing code structure.
- Write readable and maintainable code.
- Use TypeScript.
- Validate server-side inputs.
- Respect role-based permissions.
- Document significant changes.
- Avoid committing sensitive credentials.

---

## 32. License

The project license will be specified in the repository's `LICENSE` file.

Until the project owner selects and publishes a license, the source code and project assets remain subject to their applicable copyright and ownership rights.

---

## 33. Contact and Project Information

**Project:** Tri-Chandra Community

**Website:** https://trichandracommunity.com

**Platform:** Academic Resource Hub for Tribhuvan University Students

**Primary Audience:** Tribhuvan University Academic Community

**Project Focus:** Academic Information, Campus Discovery, Educational Resources, Research, and Opportunities.

For technical contributions, academic collaboration, content submissions, or institutional partnerships, use the official contact channels published on the website.

---

## Final Note

Tri-Chandra Community aims to build more than an educational website. It seeks to establish a connected academic ecosystem where students can discover campuses, explore programmes, access learning resources, follow university announcements, and pursue research and career opportunities.

By bringing scattered academic information into one organized platform, Tri-Chandra Community will contribute to a more accessible, informed, and connected Tribhuvan University community.

**Tri-Chandra Community — Learn. Explore. Research. Advance.**

---

## Current Implementation

The application includes a responsive public site, search, community contribution intake, a password-protected editorial review queue, and an integrated academic CMS. CMS records support drafts, publication, scheduling, archiving, search, pagination, academic metadata, tags, references, SEO fields, and multi-account Google Drive attachments. The TipTap editor supports text formatting, responsive tables, LaTeX and mhchem equations, syntax-highlighted code, Mermaid diagrams, accessible/resizable images and galleries, and numbered or author-year citations. Public article pages include a table of contents, reading time, references, and related articles; PDFs use Google Drive's embedded viewer for preview, zoom, and page navigation.

### Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The public site and CMS can be explored without Google OAuth credentials. Configure Google Drive to enable account connections and real uploads, previews, replacement, and deletion from the admin file library.

### Current API

- `GET /api/search?q=<query>` searches the sample catalog. An optional `section` parameter limits results to a directory.
- `POST /api/contributions` validates and queues a contribution for editorial review. The JSON body accepts `name`, `email`, `type`, `title`, and `details`.
- `GET /api/admin/session`, `POST /api/admin/session`, and `DELETE /api/admin/session` report, create, and clear the admin session.
- `GET` and `POST /api/admin/editors` list and add Google editor accounts; `DELETE /api/admin/editors/<id>` disables an editor. These endpoints are owner-only.
- `GET /api/admin/contributions` lists the review queue; `PATCH /api/admin/contributions` accepts `{ "id": "...", "status": "accepted" | "declined" }`.
- `GET /api/admin/content?section=<section>` lists catalog entries; `POST /api/admin/content` creates one; `PATCH` and `DELETE /api/admin/content/<section>/<slug>` update or remove an entry.
- `GET /api/admin/files` lists and filters media and returns storage statistics; `POST /api/admin/files/upload` uploads images or PDFs as multipart form data.
- `PATCH`, `PUT`, and `DELETE /api/admin/files/<id>` update metadata, replace file contents, and safely delete unused files. Image downloads are available through the media endpoints; PDF downloads are blocked. Public PDFs preview through `GET /api/files/<id>/preview`; private PDFs use the admin-authenticated `GET /api/admin/files/<id>/preview`.
- `POST /api/admin/drive/connect` begins the Google OAuth flow; `GET /api/admin/drive/callback` completes it. `GET /api/admin/drive/accounts` reports account status and quota; `PATCH` and `DELETE /api/admin/drive/accounts/<id>` update allocation settings or disconnect an account without deleting its Drive files. Drive-management endpoints are owner-only.
- `GET /api/admin/auth/google` begins Google sign-in; `GET /api/admin/auth/google/callback` verifies the identity and grants owner or editor access according to the current account records.

Open `/admin` to review submissions. Configure `ADMIN_SESSION_SECRET`, `ADMIN_SUPERADMIN_EMAIL`, and the Google OAuth settings in `.env.local` (see `.env.example`). Admin sign-in is Google-only. The owner can add editors by Google email from the dashboard; each editor signs in with that verified Google account. Editors can create, read, update, and delete catalog posts and upload/manage images and PDFs. Only the owner can connect, configure, or disconnect Google Drive accounts and create or remove editor access. The dashboard's community submission decisions remain editorial notes and do not publish content automatically.

### CMS and Google Drive

Use the content library in `/admin` to select a section and create or edit records. Scheduled content is promoted when the database is accessed after its scheduled time. Public listing pages support search and section-specific academic filters; draft and archived content remains private.

In Google Cloud Console, create or select a project, enable the Google Drive API, and create an OAuth client ID for a **Web application**. Add the exact callback URI below to the OAuth client’s authorized redirect URIs. Configure the OAuth consent screen and add authorized test users while the app is in testing; publishing the OAuth app may require Google verification, depending on requested scopes and account policies.

Copy `.env.example` to `.env.local`, configure the existing admin password and session secret, then set these server-only values:

```env
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/api/admin/drive/callback
GOOGLE_ADMIN_REDIRECT_URI=http://localhost:3000/api/admin/auth/google/callback
GOOGLE_TOKEN_ENCRYPTION_KEY=
ADMIN_SUPERADMIN_EMAIL=owner@example.com
```

Add both callback URLs to the authorized redirect URIs of the Google OAuth web client. The verified email in `ADMIN_SUPERADMIN_EMAIL` receives owner access; editors are added individually in the dashboard and may sign in only when their verified Google email matches an active editor account. The Google identity flow requests only `openid`, `email`, and `profile`; it does not grant Drive access. For old deployments, if `ADMIN_SUPERADMIN_EMAIL` is unset, the first valid email in `ADMIN_GOOGLE_EMAILS` becomes the owner and remaining addresses are imported once as editors. Before removing `ADMIN_GOOGLE_EMAILS`, set `ADMIN_SUPERADMIN_EMAIL` to the first legacy address so owner access is retained. Generate the encryption key with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Back up this key securely: changing or losing it makes saved refresh tokens unreadable, so each Drive account must be reauthorized. Never use a `NEXT_PUBLIC_*` variable for OAuth secrets or token-encryption keys. Restart the server after changing environment values.

Sign in to `/admin` and choose **Connect first account**. Google OAuth requests the minimal Drive scopes needed to manage files created by this app and read the account’s storage quota. The authenticated connect endpoint sets a short-lived, HTTP-only `SameSite=Lax` state cookie for Google's top-level callback; the callback verifies it against the one-time server-side OAuth state and clears it after use. The app stores only encrypted refresh tokens; Google passwords and access tokens are never stored in the browser or database. Additional authorized accounts can be connected independently, prioritized, disabled for new uploads, reauthorized, or disconnected. The first upload automatically creates `Tri-Chandra Community/Images/` or `Documents/` category folders and a `Thumbnails/` folder in that account. The root folder name can be changed per account.

Uploads are validated against file signatures, MIME types, extensions, and size limits (12 MB for images, 50 MB for PDFs). Images receive an optimized WebP thumbnail. Duplicate SHA-256 files are reused. The allocator checks each enabled account’s latest `about.get` quota, then tries accounts in priority order with bounded retries when an account is full or temporarily unavailable. Google accounts remain separate; this application does not pool their storage or use account rotation to evade quotas. Google documents that Workspace quota values can represent an organization-wide pooled quota, so the dashboard shows account-level values and does not sum available capacity. Google remains authoritative and may reject an upload even when a quota snapshot previously showed space.

Public images are delivered through the website’s same-origin media API. Public PDFs use the Google Drive viewer; before redirecting, the server applies and verifies Google Drive’s no-download restriction. The site rejects PDF download requests, while the embedded viewer provides Drive’s native zoom and page navigation controls. If Google Drive cannot enforce the restriction or the file is unavailable, the preview fails closed. Private PDFs are previewed only through an admin-authenticated endpoint and are never given public Drive permissions. Google Drive’s own account and sharing policies still apply to embedded previews.

Disconnecting a Drive account revokes its stored refresh token but does not delete files from Google Drive. Disconnected accounts disappear from the active account list; their metadata remains internally so existing file references are preserved. To reconnect, use **Connect account** and authorize it again. Reauthorizing the same email restores that account’s file mapping; its files remain inaccessible until then. The dashboard warns when files are used by published content. Only the configured owner can manage Drive connections and editor accounts; active editors have content and media permissions, and disabling an editor invalidates their existing sessions.

The current local database has no media files to migrate. Databases containing legacy Cloudflare-backed files keep their metadata and content references; those files are marked for re-upload to Google Drive and are not deleted from the former provider automatically. Replace each legacy item from the file manager before publishing or deleting it. Existing deployed Cloudflare credentials are not used by this application.

The catalog, contribution submissions, and review decisions are stored in `.local-data/trichandra.sqlite`. Existing catalog rows are preserved by additive migrations, and starter entries are initialized on first run. Optionally set `DATABASE_PATH` to an absolute path. SQLite is suitable for local development or a single persistent server; it is not shared storage for a serverless deployment.

Admin access has one environment-configured owner and database-managed Google editor accounts. Editors share the same content/media permissions; granular per-editor permissions and built-in login rate limiting are not provided. Before a public production deployment, add rate limiting and monitoring and choose persistent storage appropriate to the hosting environment. Starter catalog entries are examples; verify and source real university information before publication.
"# trichandracommunity.com" 
"# trichandracommunity.com" 
