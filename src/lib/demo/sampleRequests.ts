export interface SampleRequestOption {
  id: string;
  label: string;
  summary: string;
  projectName: string;
  request: string;
}

export const SAMPLE_REQUESTS: ReadonlyArray<SampleRequestOption> = [
  {
    id: "ecommerce",
    label: "E-commerce",
    summary: "Vague storefront with payments, speed & ASAP deadline",
    projectName: "E-Commerce Storefront",
    request:
      "Build a modern online shopping website. Users should be able to register, browse products, purchase items and track orders. Payments must be secure. The website should be fast and mobile-friendly. Deliver it ASAP.",
  },
  {
    id: "hospital",
    label: "Hospital management",
    summary: "Patient booking, prescriptions, privacy & backups",
    projectName: "Hospital Management System",
    request:
      "We need a hospital management system for patient registration, doctor appointment scheduling, and digital prescriptions. Doctors should access patient history quickly. Data must be private and backed up regularly. Need reporting for clinic admins.",
  },
  {
    id: "mobile-app",
    label: "Mobile app",
    summary: "Workout tracker with offline sync & vague UX goals",
    projectName: "Fitness Companion App",
    request:
      "Create a sleek mobile app for tracking daily workouts and water intake. It should have a great UI, work offline seamlessly, and sync fast when online. Make it affordable and user-friendly.",
  },
  {
    id: "contradictory",
    label: "Contradictory requirements",
    summary: "Conflicting offline-only, cloud sync & login rules",
    projectName: "Offline-Only Real-Time Chat",
    request:
      "Build a team messaging app that must work 100% offline with zero internet or server connectivity, while also providing real-time cloud synchronization and instant push notifications across all remote devices. The app must require no user accounts or login, yet enforce role-based access control per named employee.",
  },
];
