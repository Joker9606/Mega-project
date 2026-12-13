# Smart Neighborhood Help Network

A React and TypeScript web app for residents to find local service professionals, request bookings, and manage their profiles. Professionals have a separate dashboard. The project also includes location tools and a standalone project presentation.

## Current capabilities

- Resident and worker sign-in and registration, including Google sign-in.
- Service directory, provider profiles, booking requests, booking history, and worker job management.
- Booking state transitions for request, provider acceptance, work in progress, completion, and cancellation. Accepted and in-progress worker jobs restore after reload.
- Booking and complaint listeners scoped to the signed-in resident or provider. Public provider listings are separated from private worker account documents; directory profiles omit phone, email, and precise coordinates.
- Firestore rules in `firestore.rules` constrain profile ownership, booking participants and transitions, complaints, and emergency writes.
- Worker availability and profile management, completed-job records, one-time feedback for completed bookings, and complaint reporting.
- Firebase Authentication and Firestore integration with browser storage fallbacks.
- Device location, address lookup, live map, and nearby professional discovery.
- Privacy, terms, payment, and safety disclosures in the in-app information center.
- Contact form that opens an email draft, FAQ, and responsive landing page.
- Project presentation page at `/presentation.html`.

The project remains a marketplace prototype. Emergency dispatch is unavailable; the emergency page directs users in India to 112. Payments are not processed; payment methods and amounts are records only. Provider identity and background checks are not connected; no provider is independently verified by this app. Newsletter signup is unavailable. The contact form opens an email draft and does not send it automatically. Demo content and existing browser-stored profiles may still be present.

## Requirements

- Node.js 18 or later
- npm

## Run locally

```bash
npm install
npm run dev
```

Vite serves the site at `http://localhost:3000`.

## Build and preview

```bash
npm run build
npm run preview
```

## Firebase configuration

Copy `.env.example` to `.env.local` and set the `VITE_FIREBASE_*` values for your Firebase project. Vite embeds these values in the client bundle, so they are public configuration, not a place for server secrets. Configure Firebase Authentication providers before using a real deployment. The source currently also has fallback Firebase project values; remove or replace those before deploying to a different project.

Review `firestore.rules` against your Firebase project and test them in a non-production project before deployment. `firebase.json` points Firebase CLI at this rules file. Deploy with `firebase deploy --only firestore:rules` after installing/configuring Firebase CLI and selecting the intended project. The frontend booking and complaint listeners require the matching rules to be deployed.

## Generate the presentation download

The presentation page downloads the generated PowerPoint from `public/`. Generate or refresh it with:

```bash
npm run generate-ppt
```

The generated file is `public/Smart_Neighborhood_Help_Network_Presentation_v2.pptx` and is served at `/Smart_Neighborhood_Help_Network_Presentation_v2.pptx`.

## Main source areas

```text
src/
  components/
    auth/       Authentication forms and profile menu
    booking/    Booking and booking history screens
    common/     Shared UI and location controls
    location/   Maps, live location and location widgets
    modals/     Service, profile, complaint and emergency dialogs
    sections/   Landing page sections and footer
    worker/     Worker dashboard and reporting
  context/      Auth, network and live-location state
  data/         Demo service and professional data
  firebase/     Firebase configuration and data services
  services/     Location/geocoding helpers
  types/        Shared TypeScript types
```

## Production features still requiring integration or operations

The following pieces require provider credentials, trusted operations, legal review, or server-side work. The current UI intentionally does not claim that they are active:

1. **Payment provider:** secure checkout, payment intents, refunds, disputes, and receipts, implemented with a trusted server integration.
2. **Identity and background screening:** provider/vendor integration, consent, protected evidence storage, human review, renewal, appeals, and revocation. Never store identity numbers in public directory documents.
3. **Emergency operations:** staffed dispatch, verified responders, alert delivery, acknowledgements, escalation, and accurate service-area coverage. The emergency button must remain clearly unavailable until this is operational.
4. **Notifications and communications:** transactional booking updates, SMS/email delivery, newsletter signup, and delivery/error state handling with user consent.
5. **Privacy rights:** production legal terms, consent and retention controls, data export, account deletion, and server-side cleanup across Firebase Auth and Firestore.
6. **Operations and moderation:** complaint review queue, admin access via trusted server claims, incident escalation, customer support ownership, audit trail, and service provider onboarding review.
7. **Production operations:** server-side validation, abuse/rate limiting, backups, monitoring, accessibility review, and deployment checks.

© 2026 Smart Neighborhood Help Network.
