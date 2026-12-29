export interface UserAccount {
  id: string;
  username: string;
  full_name: string;
  email: string;
  role: string;
  organization: string;
  status: string;
  can_access_pii: number;
  permissions_json: string;
  delegation_valid_from: string;
  delegation_valid_to: string;
}

export type NavSection =
  | 'dashboard'
  | 'sites'
  | 'patients'
  | 'followups'
  | 'queries'
  | 'safety'
  | 'devices'
  | 'monitoring'
  | 'deviations'
  | 'documents'
  | 'locks'
  | 'reports'
  | 'audit'
  | 'phase0';

export interface NavFilter {
  tab?: string;
  status?: string;
  search?: string;
  participantId?: string;
  visitId?: string;
}
