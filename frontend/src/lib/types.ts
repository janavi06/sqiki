export type Doctor = {
  photoUrl?: string;
  sources?: { sourceName?: string; sourceUrl?: string }[];
  article?: { title: string; url: string; image?: string; summary?: string; category?: string };
  doctorId: string;
  doctorName: string;
  department: string;
  speciality: string;
  designation: string;
  hospital: string;
  experienceDisplay: string;
  experienceYears: number | null;
  expertise?: string;
  awards?: string;
  qualifications: { course: string; institution: string; year: string }[];
  branches: {
    roles?: {
      department: string;
      designation: string;
      speciality: string;
      workingAt: string;
      profileUrl: string | null;
      domesticContact: string | null;
      internationalContact: string | null;
    }[];
    designation?: string;
    domesticContact?: string;
    branchId: string;
    branchName: string;
    branchArea: string;
    city: string;
    state: string;
    domestic?: string;
    international?: string;
  }[];
  profileLinks: { url: string; branchIds: string[] }[];
};
export type Visitor = { full_name: string | null; phone_number: string };
