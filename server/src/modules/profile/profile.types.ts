export type ContractTypeValue =
  | "CDI"
  | "CDD"
  | "FREELANCE"
  | "INTERNSHIP"
  | "APPRENTICESHIP"
  | "TEMPORARY"
  | "OTHER";
export type RemotePreferenceValue = "ONSITE" | "HYBRID" | "REMOTE" | "UNSPECIFIED";

export type ProfilePreferences = {
  preferredLocations: string[];
  contractTypes: ContractTypeValue[];
  salaryMin: number | null;
  remotePreference: RemotePreferenceValue | null;
  keywords: string[];
};

export type ProfilePreferenceUpdate = {
  preferredLocations?: string[] | undefined;
  contractTypes?: ContractTypeValue[] | undefined;
  salaryMin?: number | null | undefined;
  remotePreference?: RemotePreferenceValue | null | undefined;
  keywords?: string[] | undefined;
};

export type ProfileRecord = {
  id: string;
  email: string;
  name: string;
  location: string | null;
  role: string;
  createdAt: Date;
  updatedAt: Date;
  skills: Array<{ id: string; name: string }>;
  preferences: ProfilePreferences;
};

export type ProfileUpdate = {
  name?: string | undefined;
  location?: string | null | undefined;
  skills?: string[] | undefined;
  preferences?: ProfilePreferenceUpdate | undefined;
};

export interface ProfileRepository {
  findByUserId(userId: string): Promise<ProfileRecord | null>;
  update(userId: string, data: ProfileUpdate): Promise<ProfileRecord | null>;
}
